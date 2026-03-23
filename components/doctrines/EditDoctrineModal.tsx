'use client';

import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { usePortaledModalForm } from '@/hooks/usePortaledModalForm';
import type { Doctrine } from '@/types';

interface EditDoctrineModalProps {
  doctrine: Doctrine;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const DOCTRINE_NAME_OPTIONS = ['Tech 1', 'Tech 2', 'Polarized', 'Other'] as const;

export function EditDoctrineModal({
  doctrine,
  isOpen,
  onClose,
  onSuccess,
}: EditDoctrineModalProps) {
  const { formProps, submitButtonProps } = usePortaledModalForm('edit-doctrine-modal');

  const extractVariant = (doctrineName: string) => {
    const match = doctrineName.match(/\(([^)]+)\)/);
    if (match) {
      const variant = match[1];
      if (['Tech 1', 'Tech 2', 'Polarized'].includes(variant)) {
        return variant;
      }
      return 'Other';
    }
    return '';
  };

  const extractCustomName = (doctrineName: string) => {
    const match = doctrineName.match(/\(([^)]+)\)/);
    if (match) {
      const variant = match[1];
      if (!['Tech 1', 'Tech 2', 'Polarized'].includes(variant)) {
        return variant;
      }
    }
    return '';
  };

  const [name, setName] = useState(extractVariant(doctrine.name));
  const [customName, setCustomName] = useState(extractCustomName(doctrine.name));
  const [notes, setNotes] = useState(doctrine.notes || '');
  const [isActive, setIsActive] = useState(doctrine.is_active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(extractVariant(doctrine.name));
      setCustomName(extractCustomName(doctrine.name));
      setNotes(doctrine.notes || '');
      setIsActive(doctrine.is_active);
      setError(null);
    }
  }, [isOpen, doctrine]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name) {
      setError('Doctrine type is required');
      return;
    }

    const finalName = name === 'Other' ? customName.trim() : name;

    if (!finalName) {
      setError('Please enter a doctrine name');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/doctrines?id=${doctrine.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: finalName,
          notes: notes.trim() || null,
          is_active: isActive,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to update doctrine');
      }

      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update doctrine');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form {...formProps} onSubmit={handleSubmit}>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Edit Doctrine"
        footer={
          <ModalFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button {...submitButtonProps} disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </ModalFooter>
        }
      >
        <ErrorAlert message={error} className="mb-4" />

        <div className="space-y-4">
          {/* Ship Info (read-only) */}
          <div>
            <label className="block text-sm font-medium text-foreground-muted mb-1">Ship</label>
            <p className="text-foreground">{doctrine.ship_name}</p>
          </div>

          {/* Doctrine Type */}
          <Select
            label="Doctrine Type *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          >
            <option value="">Select type...</option>
            {DOCTRINE_NAME_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>

          {/* Custom Name Input - Show when "Other" is selected */}
          {name === 'Other' && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Custom Type Name <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g., Faction, Officer Fit, Budget..."
                required
                className="w-full px-3 py-2 bg-input-bg border border-input-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Usage instructions, special considerations, etc..."
              rows={4}
              className="w-full px-3 py-2 bg-input-bg border border-input-border rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Active Status */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-input-border bg-input-bg text-primary focus:ring-2 focus:ring-primary"
            />
            <label htmlFor="isActive" className="text-sm text-foreground">
              Active (visible to users)
            </label>
          </div>
        </div>
      </Modal>
    </form>
  );
}
