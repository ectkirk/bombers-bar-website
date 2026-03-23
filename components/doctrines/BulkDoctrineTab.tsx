'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Check, X, Loader2, Trash2 } from 'lucide-react';
import {
  DOCTRINE_NAME_OPTIONS,
  buildDoctrinePayload,
  resolveDoctrineName,
  detectDoctrineType,
} from './doctrineUtils';
import type { ParsedFitting } from '@/types/api';

interface BulkDoctrineTabProps {
  onClose: () => void;
  onSuccess: () => void;
  onError: (error: string) => void;
}

export function BulkDoctrineTab({ onClose, onSuccess, onError }: BulkDoctrineTabProps) {
  const [motdText, setMotdText] = useState('');
  const [parsedFittings, setParsedFittings] = useState<ParsedFitting[]>([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  function parseMOTD(text: string): ParsedFitting[] {
    const fittings: ParsedFitting[] = [];
    const fittingRegex = /<a\s+href="(fitting:[^"]+)">([^<]+)<\/a>/gi;
    let match;

    while ((match = fittingRegex.exec(text)) !== null) {
      const fittingLink = match[1];
      const name = match[2];

      fittings.push({
        name,
        fittingLink,
        doctrineName: detectDoctrineType(name),
        status: 'pending',
      });
    }

    return fittings;
  }

  function handleParse() {
    if (!motdText.trim()) {
      onError('Please paste MOTD text');
      return;
    }

    const parsed = parseMOTD(motdText);
    if (parsed.length === 0) {
      onError('No fitting links found in the text');
      return;
    }

    setParsedFittings(parsed);
    onError('');
  }

  async function handleImportAll() {
    if (parsedFittings.length === 0) {
      onError('No fittings to import');
      return;
    }

    setBulkImporting(true);
    onError('');

    const updatedFittings = [...parsedFittings];

    for (let i = 0; i < updatedFittings.length; i++) {
      const fitting = updatedFittings[i];

      updatedFittings[i] = { ...fitting, status: 'importing' };
      setParsedFittings([...updatedFittings]);

      try {
        const eveFittingFormat = fitting.fittingLink.replace(
          /^fitting:(.+)$/,
          `<url=fitting:$1>${fitting.name}</url>`
        );

        const response = await fetch('/api/esi/fitting-import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fitting_text: eveFittingFormat }),
        });

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.error || 'Failed to import fitting');
        }

        updatedFittings[i] = {
          ...fitting,
          imported: data.fitting,
          status: 'imported',
        };
      } catch (err: unknown) {
        updatedFittings[i] = {
          ...fitting,
          status: 'error',
          error: err instanceof Error ? err.message : 'Import failed',
        };
      }

      setParsedFittings([...updatedFittings]);
    }

    setBulkImporting(false);
  }

  async function handleSaveAll() {
    const importedFittings = parsedFittings.filter((f) => f.status === 'imported' && f.imported);
    if (importedFittings.length === 0) {
      onError('No successfully imported fittings to save');
      return;
    }

    setBulkSaving(true);
    onError('');

    try {
      for (const fitting of importedFittings) {
        if (!fitting.imported || !fitting.doctrineName) continue;

        const finalName = resolveDoctrineName(fitting.doctrineName, fitting.customDoctrineName);
        if (!finalName) continue;

        const payload = buildDoctrinePayload(fitting.imported, finalName, null);

        const response = await fetch('/api/admin/doctrines', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await response.json();

        if (!data.success) {
          throw new Error(`Failed to save ${fitting.name}: ${data.error}`);
        }
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to save doctrines');
    } finally {
      setBulkSaving(false);
    }
  }

  function updateDoctrineName(index: number, name: string) {
    const updated = [...parsedFittings];
    updated[index] = { ...updated[index], doctrineName: name };
    setParsedFittings(updated);
  }

  function updateCustomDoctrineName(index: number, name: string) {
    const updated = [...parsedFittings];
    updated[index] = { ...updated[index], customDoctrineName: name };
    setParsedFittings(updated);
  }

  function removeFitting(index: number) {
    setParsedFittings(parsedFittings.filter((_, i) => i !== index));
  }

  function handleStartOver() {
    setParsedFittings([]);
    setMotdText('');
  }

  const allImported =
    parsedFittings.length > 0 &&
    parsedFittings.every((f) => f.status === 'imported' || f.status === 'error');
  const hasImported = parsedFittings.some((f) => f.status === 'imported');

  const savableFittingsCount = parsedFittings.filter((f) => {
    if (f.status !== 'imported' || !f.doctrineName) return false;
    if (f.doctrineName === 'Other') return !!f.customDoctrineName?.trim();
    return true;
  }).length;

  return (
    <div className="space-y-4">
      {parsedFittings.length === 0 && (
        <div>
          <label className="block text-sm font-medium text-foreground mb-2">
            Paste EVE MOTD Text
          </label>
          <textarea
            value={motdText}
            onChange={(e) => setMotdText(e.target.value)}
            placeholder="Paste the raw MOTD text from EVE (with HTML tags)"
            rows={12}
            className="w-full px-3 py-2 bg-input-bg border border-input-border rounded-md text-foreground font-mono text-xs focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <Button type="button" onClick={handleParse} className="mt-2">
            Parse Fittings
          </Button>
        </div>
      )}

      {parsedFittings.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-foreground">
              Found {parsedFittings.length} fittings
            </h3>
            {!allImported && (
              <Button type="button" onClick={handleImportAll} disabled={bulkImporting} size="sm">
                {bulkImporting ? 'Importing...' : 'Import All'}
              </Button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto border border-border rounded-md">
            <table className="w-full text-sm">
              <thead className="bg-background-secondary sticky top-0">
                <tr>
                  <th className="text-left p-2 text-foreground-muted font-medium">Status</th>
                  <th className="text-left p-2 text-foreground-muted font-medium">Name</th>
                  <th className="text-left p-2 text-foreground-muted font-medium">Ship</th>
                  <th className="text-left p-2 text-foreground-muted font-medium">Doctrine Type</th>
                  <th className="text-left p-2 text-foreground-muted font-medium w-12"></th>
                </tr>
              </thead>
              <tbody>
                {parsedFittings.map((fitting, index) => (
                  <tr key={index} className="border-t border-border">
                    <td className="p-2">
                      <FittingStatusIcon status={fitting.status} error={fitting.error} />
                    </td>
                    <td className="p-2 text-foreground">{fitting.name}</td>
                    <td className="p-2 text-foreground-muted">{fitting.imported?.ship_name || '-'}</td>
                    <td className="p-2">
                      <div className="flex flex-col gap-1">
                        <Select
                          value={fitting.doctrineName || ''}
                          onChange={(e) => updateDoctrineName(index, e.target.value)}
                          disabled={fitting.status === 'importing'}
                          className="h-auto px-2 py-1 rounded text-xs focus:ring-1"
                          fullWidth={false}
                        >
                          <option value="">Select...</option>
                          {DOCTRINE_NAME_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                        {fitting.doctrineName === 'Other' && (
                          <input
                            type="text"
                            value={fitting.customDoctrineName || ''}
                            onChange={(e) => updateCustomDoctrineName(index, e.target.value)}
                            placeholder="Custom type name..."
                            disabled={fitting.status === 'importing'}
                            className="px-2 py-1 bg-input-bg border border-input-border rounded text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                          />
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      {fitting.status === 'pending' && (
                        <button
                          onClick={() => removeFitting(index)}
                          className="text-foreground-muted hover:text-danger transition-colors"
                          title="Remove"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4 mt-4">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={bulkSaving || bulkImporting}
        >
          Cancel
        </Button>
        {parsedFittings.length > 0 && (
          <Button
            type="button"
            onClick={handleStartOver}
            variant="secondary"
            disabled={bulkSaving || bulkImporting}
          >
            Start Over
          </Button>
        )}
        {hasImported && (
          <Button type="button" onClick={handleSaveAll} disabled={bulkSaving}>
            {bulkSaving ? 'Saving...' : `Save ${savableFittingsCount} Doctrines`}
          </Button>
        )}
      </div>
    </div>
  );
}

function FittingStatusIcon({ status, error }: { status: string; error?: string }) {
  switch (status) {
    case 'pending':
      return <span className="text-foreground-muted">Pending</span>;
    case 'importing':
      return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
    case 'imported':
      return <Check className="h-4 w-4 text-success" />;
    case 'error':
      return (
        <div className="group relative">
          <X className="h-4 w-4 text-danger" />
          {error && (
            <div className="absolute left-0 top-6 z-10 hidden group-hover:block bg-background-secondary border border-border p-2 rounded text-xs text-danger whitespace-nowrap">
              {error}
            </div>
          )}
        </div>
      );
    default:
      return null;
  }
}
