'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { srpApi } from '@/lib/api/srp';
import { Button } from '@/components/ui/Button';
import { Check, X, DollarSign, RotateCcw } from 'lucide-react';
import { RejectModal } from './RejectModal';
import type { SRPRequest } from '@/types';

interface SRPActionButtonsProps {
  request: SRPRequest;
  onUpdate: () => void;
  onClose?: () => void;
}

export function SRPActionButtons({ request, onUpdate, onClose }: SRPActionButtonsProps) {
  const { hasRole } = useAuth();
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');

  const requiresPayoutInput = request.final_payout_amount === 0;
  const canManageStatus = hasRole(['admin', 'Council']);

  const approveMutation = useMutation({
    mutationFn: (amount?: number) => srpApi.approve(request.id, amount),
    onSuccess: () => {
      onUpdate();
      onClose?.();
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (reason: string) => srpApi.reject(request.id, reason),
    onSuccess: () => {
      onUpdate();
      setShowRejectModal(false);
      onClose?.();
    },
  });

  const markPaidMutation = useMutation({
    mutationFn: () => srpApi.markPaid(request.id),
    onSuccess: () => {
      onUpdate();
      onClose?.();
    },
  });

  const reopenMutation = useMutation({
    mutationFn: () => srpApi.reopen(request.id),
    onSuccess: () => {
      onUpdate();
      onClose?.();
    },
  });

  const handleReject = (reason: string) => {
    rejectMutation.mutate(reason);
  };

  const handleApprove = () => {
    if (requiresPayoutInput) {
      const amount = parseInt(payoutAmount, 10);
      if (isNaN(amount) || amount <= 0) {
        return;
      }
      approveMutation.mutate(amount);
    } else {
      approveMutation.mutate(undefined);
    }
  };

  if (request.status === 'pending') {
    return (
      <>
        <div className="flex gap-2 items-center">
          {requiresPayoutInput && (
            <input
              type="number"
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="Payout ISK"
              className="w-32 rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              min="1"
            />
          )}
          <Button
            variant="secondary"
            onClick={handleApprove}
            isLoading={approveMutation.isPending}
            disabled={rejectMutation.isPending || (requiresPayoutInput && !payoutAmount)}
            className="min-w-[100px]"
          >
            <Check size={16} className="mr-1" />
            Approve
          </Button>
          <Button
            variant="danger"
            onClick={() => setShowRejectModal(true)}
            isLoading={rejectMutation.isPending}
            disabled={approveMutation.isPending}
            className="min-w-[100px]"
          >
            <X size={16} className="mr-1" />
            Reject
          </Button>
        </div>

        <RejectModal
          isOpen={showRejectModal}
          onClose={() => setShowRejectModal(false)}
          onConfirm={handleReject}
          isLoading={rejectMutation.isPending}
          characterName={request.character_name}
          shipName={request.ship_name}
        />
      </>
    );
  }

  if (request.status === 'approved' && canManageStatus) {
    return (
      <Button
        variant="secondary"
        onClick={() => markPaidMutation.mutate()}
        isLoading={markPaidMutation.isPending}
        className="min-w-[120px]"
      >
        <DollarSign size={16} className="mr-1" />
        Mark as Paid
      </Button>
    );
  }

  if (request.status === 'denied' && canManageStatus) {
    return (
      <Button
        variant="secondary"
        onClick={() => reopenMutation.mutate()}
        isLoading={reopenMutation.isPending}
        className="min-w-[100px]"
      >
        <RotateCcw size={16} className="mr-1" />
        Reopen
      </Button>
    );
  }

  return null;
}
