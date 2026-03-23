'use client';

import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Copy, Check } from 'lucide-react';
import { generateMOTD, generateFleetSection } from '@/lib/motd/generator';
import { clientLogger } from '@/lib/utils/clientLogger';
import type { FleetManagement } from '@/types';

interface MOTDGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MOTDGenerator({ isOpen, onClose }: MOTDGeneratorProps) {
  const [fleets, setFleets] = useState<FleetManagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<'full' | 'fleets' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadUpcomingFleets();
    }
  }, [isOpen]);

  const loadUpcomingFleets = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/fleets?status=scheduled&limit=20');
      if (!response.ok) {
        throw new Error(`Failed to load fleets: ${response.status}`);
      }
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to load fleets');
      }
      const now = new Date();
      const upcoming = data.fleets
        .filter((f: FleetManagement) => new Date(f.scheduled_at) > now)
        .sort(
          (a: FleetManagement, b: FleetManagement) =>
            new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
        );
      setFleets(upcoming);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to load fleets';
      setError(errorMsg);
      clientLogger.error('Failed to load fleets', err, { component: 'MOTDGenerator' });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (type: 'full' | 'fleets') => {
    const text = type === 'full' ? generateMOTD(fleets) : generateFleetSection(fleets);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      clientLogger.error('Failed to copy to clipboard', err, { component: 'MOTDGenerator' });
    }
  };

  const fullMOTD = generateMOTD(fleets);
  const fleetSection = generateFleetSection(fleets);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="MOTD Generator"
      size="lg"
      footer={
        <ModalFooter>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </ModalFooter>
      }
    >
      <div className="space-y-6">
        {loading ? (
          <div className="text-center py-8">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            <p className="mt-4 text-foreground-muted">Loading fleets...</p>
          </div>
        ) : (
          <>
            {error && (
              <div className="p-3 bg-error/10 border border-error rounded-lg">
                <p className="text-error text-sm">{error}</p>
              </div>
            )}

            {/* Fleet Preview */}
            <div>
              <h3 className="text-sm font-medium text-foreground-muted mb-2">
                Upcoming Fleets ({fleets.length})
              </h3>
              <div className="bg-background-secondary rounded-lg p-4 max-h-32 overflow-y-auto">
                {fleets.length > 0 ? (
                  <ul className="space-y-1 text-sm">
                    {fleets.map((fleet) => {
                      const date = new Date(fleet.scheduled_at);
                      return (
                        <li key={fleet.id} className="text-foreground">
                          <span className="text-foreground-muted">
                            {date.getUTCDate()}/{date.getUTCMonth() + 1}{' '}
                            {date.toISOString().slice(11, 16)}
                          </span>{' '}
                          <span className="text-primary">{fleet.fleet_type_name}</span> w/{' '}
                          {fleet.fc_name}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-foreground-muted text-sm">No upcoming fleets scheduled</p>
                )}
              </div>
            </div>

            {/* Full MOTD */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-foreground-muted">Full MOTD</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard('full')}
                  className="gap-2"
                >
                  {copied === 'full' ? <Check size={16} /> : <Copy size={16} />}
                  {copied === 'full' ? 'Copied!' : 'Copy Full MOTD'}
                </Button>
              </div>
              <div className="bg-background-secondary rounded-lg p-4 max-h-48 overflow-y-auto">
                <pre className="text-xs text-foreground-muted whitespace-pre-wrap break-all font-mono">
                  {fullMOTD}
                </pre>
              </div>
            </div>

            {/* Fleet Section Only */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-foreground-muted">Fleet Section Only</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard('fleets')}
                  className="gap-2"
                >
                  {copied === 'fleets' ? <Check size={16} /> : <Copy size={16} />}
                  {copied === 'fleets' ? 'Copied!' : 'Copy Fleets Only'}
                </Button>
              </div>
              <div className="bg-background-secondary rounded-lg p-4">
                <pre className="text-xs text-foreground-muted whitespace-pre-wrap break-all font-mono">
                  {fleetSection}
                </pre>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
