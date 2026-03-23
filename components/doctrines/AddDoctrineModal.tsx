'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { IndividualDoctrineTab } from './IndividualDoctrineTab';
import { BulkDoctrineTab } from './BulkDoctrineTab';

interface AddDoctrineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type TabMode = 'individual' | 'bulk';

export function AddDoctrineModal({ isOpen, onClose, onSuccess }: AddDoctrineModalProps) {
  const [tab, setTab] = useState<TabMode>('individual');
  const [error, setError] = useState<string | null>(null);

  function handleClose() {
    setTab('individual');
    setError(null);
    onClose();
  }

  function handleTabChange(newTab: TabMode) {
    setTab(newTab);
    setError(null);
  }

  function handleError(message: string) {
    setError(message || null);
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Add Doctrine" size="xl">
      <div className="flex border-b border-border mb-4 -mt-2">
        <button
          onClick={() => handleTabChange('individual')}
          className={`px-4 py-2 font-medium text-sm transition-colors border-b-2 ${
            tab === 'individual'
              ? 'border-primary text-primary'
              : 'border-transparent text-foreground-muted hover:text-foreground'
          }`}
        >
          Individual
        </button>
        <button
          onClick={() => handleTabChange('bulk')}
          className={`px-4 py-2 font-medium text-sm transition-colors border-b-2 ${
            tab === 'bulk'
              ? 'border-primary text-primary'
              : 'border-transparent text-foreground-muted hover:text-foreground'
          }`}
        >
          Bulk
        </button>
      </div>

      <ErrorAlert message={error} className="mb-4" />

      <div className={tab !== 'individual' ? 'hidden' : ''}>
        <IndividualDoctrineTab onClose={handleClose} onSuccess={onSuccess} onError={handleError} />
      </div>
      <div className={tab !== 'bulk' ? 'hidden' : ''}>
        <BulkDoctrineTab onClose={handleClose} onSuccess={onSuccess} onError={handleError} />
      </div>
    </Modal>
  );
}
