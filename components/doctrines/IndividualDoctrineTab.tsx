'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { FittingPreview } from './FittingPreview';
import {
  DOCTRINE_NAME_OPTIONS,
  buildDoctrinePayload,
  resolveDoctrineName,
  detectDoctrineType,
} from './doctrineUtils';
import type { FittingImport } from '@/types';

interface IndividualDoctrineTabProps {
  onClose: () => void;
  onSuccess: () => void;
  onError: (error: string) => void;
}

export function IndividualDoctrineTab({ onClose, onSuccess, onError }: IndividualDoctrineTabProps) {
  const [fittingText, setFittingText] = useState('');
  const [importedFitting, setImportedFitting] = useState<FittingImport | null>(null);
  const [doctrineName, setDoctrineName] = useState('');
  const [customDoctrineName, setCustomDoctrineName] = useState('');
  const [doctrineNotes, setDoctrineNotes] = useState('');
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleImport() {
    if (!fittingText.trim()) {
      onError('Please paste a fitting');
      return;
    }

    setImporting(true);
    onError('');

    try {
      const response = await fetch('/api/esi/fitting-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fitting_text: fittingText }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to import fitting');
      }

      setImportedFitting(data.fitting);
      setDoctrineName(detectDoctrineType(data.fitting.name));
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to import fitting');
    } finally {
      setImporting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!importedFitting) {
      onError('Please import a fitting first');
      return;
    }

    const finalName = resolveDoctrineName(doctrineName, customDoctrineName);
    if (!finalName) {
      onError('Please enter a doctrine name');
      return;
    }

    setSaving(true);
    onError('');

    try {
      const payload = buildDoctrinePayload(importedFitting, finalName, doctrineNotes || null);

      const response = await fetch('/api/admin/doctrines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to save doctrine');
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to save doctrine');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-2">
            Paste EVE Fitting <span className="text-error">*</span>
          </label>
          <textarea
            value={fittingText}
            onChange={(e) => setFittingText(e.target.value)}
            placeholder="Link fitting in chat, copy your message, paste here"
            rows={4}
            disabled={!!importedFitting}
            className="w-full px-3 py-2 bg-input-bg border border-input-border rounded-md text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          />
          {!importedFitting && (
            <Button type="button" onClick={handleImport} disabled={importing} className="mt-2">
              {importing ? 'Importing...' : 'Import Fitting'}
            </Button>
          )}
        </div>

        {importedFitting && (
          <>
            <FittingPreview fitting={importedFitting} />

            <Select
              label="Doctrine Type *"
              value={doctrineName}
              onChange={(e) => setDoctrineName(e.target.value)}
              required
            >
              <option value="">Select type...</option>
              {DOCTRINE_NAME_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>

            {doctrineName === 'Other' && (
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Custom Type Name <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  value={customDoctrineName}
                  onChange={(e) => setCustomDoctrineName(e.target.value)}
                  placeholder="e.g., Faction, Officer Fit, Budget..."
                  required
                  className="w-full px-3 py-2 bg-input-bg border border-input-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Notes (Optional)
              </label>
              <textarea
                value={doctrineNotes}
                onChange={(e) => setDoctrineNotes(e.target.value)}
                placeholder="Usage instructions, special considerations, etc..."
                rows={3}
                className="w-full px-3 py-2 bg-input-bg border border-input-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4 mt-4">
        <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        {importedFitting && (
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Doctrine'}
          </Button>
        )}
      </div>
    </form>
  );
}
