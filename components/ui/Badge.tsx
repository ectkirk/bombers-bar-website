import { HTMLAttributes, forwardRef } from 'react';

import type { SRPStatus, FCRank } from '@/types';

import { cn } from '@/lib/utils/cn';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'secondary';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md' | 'lg';
  srpStatus?: SRPStatus;
  fcRank?: FCRank;
  denialReason?: string | null;
}

const STATUS_VARIANTS: Record<SRPStatus, BadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  denied: 'error',
  paid: 'info',
  cancelled: 'secondary',
};

const STATUS_LABELS: Record<SRPStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  denied: 'Rejected',
  paid: 'Paid',
  cancelled: 'Cancelled',
};

const RANK_VARIANTS: Record<FCRank, BadgeVariant> = {
  SFC: 'info',
  JFC: 'warning',
  FC: 'success',
  Support: 'secondary',
};

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  default: 'bg-background-tertiary text-foreground border-border',
  success: 'bg-green-100 text-green-800 border-green-300',
  warning: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  error: 'bg-red-100 text-red-800 border-red-300',
  info: 'bg-blue-100 text-blue-800 border-blue-300',
  secondary: 'bg-gray-100 text-gray-800 border-gray-300',
};

const SIZE_STYLES = {
  sm: 'text-xs px-2 py-0.5',
  md: 'text-sm px-2.5 py-1',
  lg: 'text-base px-3 py-1.5',
};

function getShortDenialReason(reason: string | null | undefined): string {
  if (!reason) return 'Manual';

  const lowerReason = reason.toLowerCase();

  if (lowerReason.includes('multiple killmail')) return 'Multiple';
  if (lowerReason.includes('ship type not approved')) return 'Ship Type';
  if (lowerReason.includes('older than')) return 'Too Old';
  if (lowerReason.includes('does not match killmail victim')) return 'Pilot Mismatch';

  return 'Manual';
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      children,
      className,
      variant = 'default',
      size = 'md',
      srpStatus,
      fcRank,
      denialReason,
      ...props
    },
    ref
  ) => {
    let autoVariant: BadgeVariant = variant;
    let displayContent = children;

    if (srpStatus) {
      autoVariant = STATUS_VARIANTS[srpStatus];
      displayContent =
        srpStatus === 'denied' && denialReason !== undefined
          ? getShortDenialReason(denialReason)
          : STATUS_LABELS[srpStatus];
    } else if (fcRank) {
      autoVariant = RANK_VARIANTS[fcRank];
      displayContent = fcRank;
    }

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-md font-medium border whitespace-nowrap',
          VARIANT_STYLES[autoVariant],
          SIZE_STYLES[size],
          className
        )}
        {...props}
      >
        {displayContent}
      </span>
    );
  }
);

Badge.displayName = 'Badge';
