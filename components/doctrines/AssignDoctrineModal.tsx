'use client';

import { useState, useEffect, useCallback } from 'react';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { X } from 'lucide-react';
import Image from 'next/image';
import type { Doctrine } from '@/types';

interface AssignDoctrineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  fleetTypeId: number;
  fleetTypeName: string;
}

export function AssignDoctrineModal({
  isOpen,
  onClose,
  onSuccess,
  fleetTypeId,
  fleetTypeName,
}: AssignDoctrineModalProps) {
  const [availableDoctrines, setAvailableDoctrines] = useState<Doctrine[]>([]);
  const [selectedDoctrineIds, setSelectedDoctrineIds] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAvailableDoctrines = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const doctrinesResponse = await fetch('/api/admin/doctrines');
      const doctrinesData = await doctrinesResponse.json();

      if (!doctrinesData.success) {
        throw new Error(doctrinesData.error || 'Failed to load doctrines');
      }

      const assignedResponse = await fetch(
        `/api/admin/fleet-type-doctrines?fleet_type_id=${fleetTypeId}`
      );
      const assignedData = await assignedResponse.json();

      if (!assignedData.success) {
        throw new Error(assignedData.error || 'Failed to load assigned doctrines');
      }

      const assignedIds = new Set(assignedData.doctrines.map((d: Doctrine) => d.id));
      const available = doctrinesData.doctrines.filter((d: Doctrine) => !assignedIds.has(d.id));

      setAvailableDoctrines(available);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load doctrines');
    } finally {
      setLoading(false);
    }
  }, [fleetTypeId]);

  useEffect(() => {
    if (isOpen) {
      loadAvailableDoctrines();
      setSelectedDoctrineIds(new Set());
      setSearchQuery('');
      setError(null);
    }
  }, [isOpen, loadAvailableDoctrines]);

  function toggleDoctrine(doctrineId: number) {
    setSelectedDoctrineIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(doctrineId)) {
        newSet.delete(doctrineId);
      } else {
        newSet.add(doctrineId);
      }
      return newSet;
    });
  }

  async function handleAssign() {
    if (selectedDoctrineIds.size === 0) {
      setError('Please select at least one doctrine to assign');
      return;
    }

    setAssigning(true);
    setError(null);

    try {
      const assignments = Array.from(selectedDoctrineIds).map((doctrineId) =>
        fetch('/api/admin/fleet-type-doctrines', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fleet_type_id: fleetTypeId,
            doctrine_id: doctrineId,
          }),
        })
      );

      const results = await Promise.all(assignments);

      const failedResults = results.filter((r) => !r.ok);
      if (failedResults.length > 0) {
        throw new Error(`Failed to assign ${failedResults.length} doctrine(s)`);
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to assign doctrines');
    } finally {
      setAssigning(false);
    }
  }

  const filteredDoctrines = availableDoctrines.filter((doctrine) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      doctrine.name.toLowerCase().includes(query) ||
      doctrine.ship_name.toLowerCase().includes(query) ||
      doctrine.ship_group_name?.toLowerCase().includes(query)
    );
  });

  const groupedDoctrines: Record<string, Doctrine[]> = {};
  filteredDoctrines.forEach((doctrine) => {
    const groupName = doctrine.ship_group_name || 'Unknown';
    if (!groupedDoctrines[groupName]) {
      groupedDoctrines[groupName] = [];
    }
    groupedDoctrines[groupName].push(doctrine);
  });

  const sortedGroups = Object.entries(groupedDoctrines).sort(([a], [b]) => {
    if (a === 'Stealth Bomber') return -1;
    if (b === 'Stealth Bomber') return 1;
    return a.localeCompare(b);
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Assign Doctrines to ${fleetTypeName}`}
      size="lg"
      footer={
        <ModalFooter>
          <Button type="button" variant="secondary" onClick={onClose} disabled={assigning}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleAssign}
            disabled={assigning || selectedDoctrineIds.size === 0}
          >
            {assigning
              ? 'Assigning...'
              : `Assign ${selectedDoctrineIds.size > 0 ? selectedDoctrineIds.size : ''} Doctrine${selectedDoctrineIds.size !== 1 ? 's' : ''}`}
          </Button>
        </ModalFooter>
      }
    >
      <div className="space-y-4">
        <ErrorAlert message={error} />

        {/* Search */}
        <div className="relative">
          <Input
            type="text"
            placeholder="Search doctrines by name or ship..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground-muted hover:text-foreground transition-colors"
              aria-label="Clear search"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Selected Count */}
        {selectedDoctrineIds.size > 0 && (
          <div className="text-sm text-primary font-medium">
            {selectedDoctrineIds.size} doctrine{selectedDoctrineIds.size !== 1 ? 's' : ''} selected
          </div>
        )}

        {/* Doctrines List */}
        <div className="max-h-96 overflow-y-auto border border-border rounded-lg">
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="text-center">
                <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-primary border-r-transparent"></div>
                <p className="mt-2 text-sm text-foreground-muted">Loading doctrines...</p>
              </div>
            </div>
          ) : filteredDoctrines.length === 0 ? (
            <div className="text-center p-8">
              <p className="text-foreground-muted">
                {searchQuery
                  ? 'No doctrines match your search'
                  : 'No available doctrines to assign'}
              </p>
            </div>
          ) : (
            <div className="p-4 space-y-4">
              {sortedGroups.map(([groupName, doctrines]) => (
                <div key={groupName}>
                  <h4 className="text-sm font-semibold text-foreground-muted mb-2">
                    {groupName} ({doctrines.length})
                  </h4>
                  <div className="space-y-1">
                    {doctrines.map((doctrine) => {
                      const isSelected = selectedDoctrineIds.has(doctrine.id);
                      return (
                        <button
                          key={doctrine.id}
                          onClick={() => toggleDoctrine(doctrine.id)}
                          className={`w-full flex items-center gap-3 p-2 rounded-md transition-colors ${
                            isSelected
                              ? 'bg-primary/20 border border-primary'
                              : 'bg-surface hover:bg-surface-secondary border border-border'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                              isSelected
                                ? 'bg-primary border-primary'
                                : 'border-input-border bg-input-bg'
                            }`}
                          >
                            {isSelected && (
                              <svg
                                className="w-3 h-3 text-white"
                                fill="none"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="3"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path d="M5 13l4 4L19 7"></path>
                              </svg>
                            )}
                          </div>
                          <Image
                            src={`https://images.evetech.net/types/${doctrine.ship_type_id}/icon?size=64`}
                            alt={doctrine.ship_name}
                            width={24}
                            height={24}
                            className="rounded"
                          />
                          <div className="flex-1 text-left">
                            <div className="text-sm font-medium text-foreground">
                              {doctrine.name}
                            </div>
                            <div className="text-xs text-foreground-muted">
                              {doctrine.ship_name}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
