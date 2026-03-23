'use client';

import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { usePortaledModalForm } from '@/hooks/usePortaledModalForm';
import { useCharacterLookup } from '@/hooks/useCharacterLookup';
import { getErrorMessage } from '@/types/api';
import type { FleetCommander } from '@/types';
import { X } from 'lucide-react';

interface FCModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  fc?: FleetCommander | null;
}

interface FCFormData {
  status: 'Active' | 'Inactive' | 'Banned';
  rank: 'SFC' | 'JFC' | 'FC' | 'Support';
  main_character_name: string;
  main_character_id: number;
  bb_corp_alt_name: string;
  bb_corp_alt_id: number;
  additional_alts: Array<{ character_id: number; character_name: string }>;
  notes: string;
  access_level: '' | 'FC' | 'OBomberCare' | 'Accountant' | 'Council' | 'Election Officer';
}

export function FCModal({ isOpen, onClose, onSuccess, fc }: FCModalProps) {
  const isEditMode = !!fc;
  const { formProps, submitButtonProps } = usePortaledModalForm('fc-modal');

  const mainLookup = useCharacterLookup();
  const bbCorpLookup = useCharacterLookup();
  const additionalLookup = useCharacterLookup();

  const [formData, setFormData] = useState<FCFormData>({
    status: 'Active',
    rank: 'FC',
    main_character_name: '',
    main_character_id: 0,
    bb_corp_alt_name: '',
    bb_corp_alt_id: 0,
    additional_alts: [],
    notes: '',
    access_level: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mainCharLookup, setMainCharLookup] = useState('');
  const [bbCorpAltLookup, setBBCorpAltLookup] = useState('');
  const [additionalAltLookup, setAdditionalAltLookup] = useState('');

  useEffect(() => {
    if (isOpen && fc) {
      setFormData({
        status: fc.status as FCFormData['status'],
        rank: fc.rank,
        main_character_name: fc.main_character_name,
        main_character_id: fc.main_character_id,
        bb_corp_alt_name: fc.bb_corp_alt_name || '',
        bb_corp_alt_id: fc.bb_corp_alt_id || 0,
        additional_alts: fc.additional_alts || [],
        notes: fc.notes || '',
        access_level: (fc.access_level || '') as FCFormData['access_level'],
      });
      setMainCharLookup(fc.main_character_name);
      setBBCorpAltLookup(fc.bb_corp_alt_name || '');
    } else if (isOpen && !fc) {
      setFormData({
        status: 'Active',
        rank: 'FC',
        main_character_name: '',
        main_character_id: 0,
        bb_corp_alt_name: '',
        bb_corp_alt_id: 0,
        additional_alts: [],
        notes: '',
        access_level: '',
      });
      setMainCharLookup('');
      setBBCorpAltLookup('');
    }
    setAdditionalAltLookup('');
    setError(null);
  }, [isOpen, fc]);

  const combinedError = error || mainLookup.error || bbCorpLookup.error || additionalLookup.error;

  async function handleMainCharacterLookup() {
    mainLookup.clearError();
    setError(null);

    const char = await mainLookup.lookup(mainCharLookup);
    if (char) {
      setFormData({
        ...formData,
        main_character_name: char.name,
        main_character_id: char.id,
      });
      setMainCharLookup(char.name);
    }
  }

  async function handleBBCorpAltLookup() {
    if (!bbCorpAltLookup.trim()) {
      setFormData({
        ...formData,
        bb_corp_alt_name: '',
        bb_corp_alt_id: 0,
      });
      setBBCorpAltLookup('');
      return;
    }

    bbCorpLookup.clearError();
    setError(null);

    const char = await bbCorpLookup.lookup(bbCorpAltLookup);
    if (char) {
      setFormData({
        ...formData,
        bb_corp_alt_name: char.name,
        bb_corp_alt_id: char.id,
      });
      setBBCorpAltLookup(char.name);
    }
  }

  async function handleAddAdditionalAlt() {
    if (!additionalAltLookup.trim()) return;

    additionalLookup.clearError();
    setError(null);

    const char = await additionalLookup.lookup(additionalAltLookup);
    if (char) {
      if (formData.additional_alts.some((alt) => alt.character_id === char.id)) {
        setError('This character is already in the additional alts list');
        return;
      }

      setFormData({
        ...formData,
        additional_alts: [
          ...formData.additional_alts,
          { character_id: char.id, character_name: char.name },
        ],
      });
      setAdditionalAltLookup('');
    }
  }

  function removeAdditionalAlt(characterId: number) {
    setFormData({
      ...formData,
      additional_alts: formData.additional_alts.filter((alt) => alt.character_id !== characterId),
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!formData.main_character_id || !formData.main_character_name) {
      setError('Main character is required');
      setLoading(false);
      return;
    }

    try {
      const payload = {
        status: formData.status,
        rank: formData.rank,
        main_character_id: formData.main_character_id,
        main_character_name: formData.main_character_name,
        bb_corp_alt_id: formData.bb_corp_alt_id || null,
        bb_corp_alt_name: formData.bb_corp_alt_name || null,
        additional_alts: formData.additional_alts,
        notes: formData.notes || null,
        access_level: formData.access_level || null,
        ...(isEditMode && { id: fc!.id }),
      };

      const response = await fetch('/api/admin/fcs', {
        method: isEditMode ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to save FC');
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to save FC'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form {...formProps} onSubmit={handleSubmit}>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={isEditMode ? 'Edit Fleet Commander' : 'Add Fleet Commander'}
        size="xl"
        footer={
          <ModalFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button {...submitButtonProps} isLoading={loading} disabled={loading}>
              {isEditMode ? 'Save Changes' : 'Add FC'}
            </Button>
          </ModalFooter>
        }
      >
        <ErrorAlert message={combinedError} className="mb-4" />

        <div className="space-y-4">
          {/* Status & Rank Row */}
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Status *"
              value={formData.status}
              onChange={(e) =>
                setFormData({ ...formData, status: e.target.value as typeof formData.status })
              }
              required
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Banned">Banned</option>
            </Select>

            <Select
              label="Rank *"
              value={formData.rank}
              onChange={(e) =>
                setFormData({ ...formData, rank: e.target.value as typeof formData.rank })
              }
              required
            >
              <option value="SFC">SFC</option>
              <option value="JFC">JFC</option>
              <option value="FC">FC</option>
              <option value="Support">Support</option>
            </Select>
          </div>

          {/* Main Character */}
          <div>
            <label className="mb-2 block text-sm font-medium text-foreground">
              Main Character <span className="text-error">*</span>
            </label>
            <div className="flex gap-2">
              <Input
                type="text"
                value={mainCharLookup}
                onChange={(e) => setMainCharLookup(e.target.value)}
                placeholder="Character name"
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleMainCharacterLookup();
                  }
                }}
              />
              <Button
                type="button"
                onClick={handleMainCharacterLookup}
                isLoading={mainLookup.loading}
                disabled={mainLookup.loading || !mainCharLookup.trim()}
              >
                Lookup
              </Button>
            </div>
            {formData.main_character_name && (
              <p className="mt-2 text-sm text-success">
                ✓ {formData.main_character_name} (ID: {formData.main_character_id})
              </p>
            )}
          </div>

          {/* BB Corp Alt */}
          <div>
            <label className="mb-2 block text-sm font-medium text-foreground">
              BB Corp Alt (Optional)
            </label>
            <div className="flex gap-2">
              <Input
                type="text"
                value={bbCorpAltLookup}
                onChange={(e) => setBBCorpAltLookup(e.target.value)}
                placeholder="Character name"
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleBBCorpAltLookup();
                  }
                }}
              />
              <Button
                type="button"
                onClick={handleBBCorpAltLookup}
                isLoading={bbCorpLookup.loading}
                disabled={bbCorpLookup.loading}
              >
                Lookup
              </Button>
            </div>
            {formData.bb_corp_alt_name && (
              <p className="mt-2 text-sm text-success">
                ✓ {formData.bb_corp_alt_name} (ID: {formData.bb_corp_alt_id})
              </p>
            )}
          </div>

          {/* Additional Alts */}
          <div>
            <label className="mb-2 block text-sm font-medium text-foreground">
              Additional Alts (Optional)
            </label>
            <div className="flex gap-2">
              <Input
                type="text"
                value={additionalAltLookup}
                onChange={(e) => setAdditionalAltLookup(e.target.value)}
                placeholder="Character name"
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddAdditionalAlt();
                  }
                }}
              />
              <Button
                type="button"
                onClick={handleAddAdditionalAlt}
                isLoading={additionalLookup.loading}
                disabled={additionalLookup.loading || !additionalAltLookup.trim()}
              >
                Add
              </Button>
            </div>
            {formData.additional_alts.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {formData.additional_alts.map((alt) => (
                  <span
                    key={alt.character_id}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-sm font-medium bg-secondary/20 text-foreground border border-secondary/30"
                  >
                    {alt.character_name}
                    <button
                      type="button"
                      onClick={() => removeAdditionalAlt(alt.character_id)}
                      className="ml-1 hover:text-error transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Access Level */}
          <div>
            <Select
              label="Access Level"
              value={formData.access_level}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  access_level: e.target.value as typeof formData.access_level,
                })
              }
            >
              <option value="">None</option>
              <option value="FC">FC</option>
              <option value="OBomberCare">OBomberCare</option>
              <option value="Accountant">Accountant</option>
              <option value="Council">Council</option>
              <option value="Election Officer">Election Officer</option>
            </Select>
          </div>

          {/* Notes */}
          <div>
            <label className="mb-2 block text-sm font-medium text-foreground">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any notes about this FC..."
              rows={4}
              className="flex w-full rounded-md border border-input-border bg-input-bg px-3 py-2 text-sm text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
            />
          </div>
        </div>
      </Modal>
    </form>
  );
}
