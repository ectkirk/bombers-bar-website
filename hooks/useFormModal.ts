'use client';

import { useState, useCallback, useEffect } from 'react';

interface UseFormModalOptions {
  resetOnChange?: unknown[];
}

interface UseFormModalReturn {
  loading: boolean;
  error: string | null;
  setError: (error: string | null) => void;
  clearError: () => void;
  handleSubmit: (fn: () => Promise<void>) => (e: React.FormEvent) => Promise<void>;
}

export function useFormModal(options: UseFormModalOptions = {}): UseFormModalReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  useEffect(() => {
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, options.resetOnChange || []);

  const handleSubmit = useCallback(
    (fn: () => Promise<void>) => {
      return async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
          await fn();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
          setLoading(false);
        }
      };
    },
    []
  );

  return {
    loading,
    error,
    setError,
    clearError,
    handleSubmit,
  };
}
