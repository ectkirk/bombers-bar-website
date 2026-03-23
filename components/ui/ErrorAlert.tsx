import { cn } from '@/lib/utils/cn';

interface ErrorAlertProps {
  message: string | null | undefined;
  className?: string;
}

export function ErrorAlert({ message, className }: ErrorAlertProps) {
  if (!message) return null;

  return (
    <div
      className={cn(
        'bg-danger/10 border border-danger text-danger px-4 py-3 rounded-lg text-sm',
        className
      )}
    >
      {message}
    </div>
  );
}
