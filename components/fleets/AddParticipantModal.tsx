'use client';

import { useState } from 'react';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { CheckCircle, XCircle } from 'lucide-react';
import { FLEET_ROLES } from '@/lib/constants/fleetRoles';
import { usePortaledModalForm } from '@/hooks/usePortaledModalForm';
import { useCharacterLookup } from '@/hooks/useCharacterLookup';
import { getErrorMessage } from '@/types/api';

interface AddParticipantModalProps {
  fleetId: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddParticipantModal({ fleetId, onClose, onSuccess }: AddParticipantModalProps) {
  const { formProps, submitButtonProps } = usePortaledModalForm('add-participant-modal');
  const characterLookup = useCharacterLookup();
  const [formData, setFormData] = useState({
    character_name: '',
    role: 'Hunter',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationStatus, setValidationStatus] = useState<'none' | 'valid' | 'invalid'>('none');
  const [validatedCharacterName, setValidatedCharacterName] = useState<string>('');

  const handleCheckESI = async () => {
    if (!formData.character_name.trim()) {
      setError('Please enter a character name');
      return;
    }

    characterLookup.clearError();
    setError(null);
    setValidationStatus('none');

    const char = await characterLookup.lookup(formData.character_name);
    if (char) {
      setValidationStatus('valid');
      setValidatedCharacterName(char.name);
      setError(null);
    } else {
      setValidationStatus('invalid');
    }
  };

  const combinedError = error || characterLookup.error;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (validationStatus !== 'valid') {
      setError('Please validate the character name using the "Check ESI" button first');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload = {
        fleet_id: fleetId,
        character_name: validatedCharacterName,
        role: formData.role,
      };

      const response = await fetch('/api/admin/fleet-participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to add participant');
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form {...formProps} onSubmit={handleSubmit}>
      <Modal
        isOpen
        onClose={onClose}
        title="Add Hunters or Support"
        footer={
          <ModalFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              {...submitButtonProps}
              variant="primary"
              isLoading={loading}
              disabled={validationStatus !== 'valid' || loading}
            >
              Add Hunters/Support
            </Button>
          </ModalFooter>
        }
      >
        <div className="space-y-4">
          {combinedError && (
            <div className="p-3 bg-error/10 border border-error rounded-lg">
              <p className="text-error text-sm">{combinedError}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-foreground-muted mb-2">
              Character Name *
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  type="text"
                  value={formData.character_name}
                  onChange={(e) => {
                    setFormData({ ...formData, character_name: e.target.value });
                    setValidationStatus('none');
                    setValidatedCharacterName('');
                  }}
                  placeholder="Character Name"
                  required
                  className={
                    validationStatus === 'valid'
                      ? 'pr-10 border-success'
                      : validationStatus === 'invalid'
                        ? 'pr-10 border-error'
                        : ''
                  }
                />
                {validationStatus === 'valid' && (
                  <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-success" />
                )}
                {validationStatus === 'invalid' && (
                  <XCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-error" />
                )}
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={handleCheckESI}
                isLoading={characterLookup.loading}
                disabled={!formData.character_name.trim() || characterLookup.loading}
              >
                Check ESI
              </Button>
            </div>
            {validationStatus === 'valid' && (
              <p className="mt-1 text-sm text-success">
                ✓ Character verified: {validatedCharacterName}
              </p>
            )}
          </div>

          <Select
            label="Role *"
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            required
          >
            {FLEET_ROLES.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </Select>
        </div>
      </Modal>
    </form>
  );
}
