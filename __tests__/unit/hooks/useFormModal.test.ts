import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('react', async () => {
  const actual = await vi.importActual('react');
  return {
    ...actual,
    useState: vi.fn(),
    useCallback: vi.fn((fn) => fn),
    useEffect: vi.fn(),
  };
});

import { useState, useEffect } from 'react';

const mockSetLoading = vi.fn();
const mockSetError = vi.fn();

describe('useFormModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useState).mockImplementation((initial) => {
      if (typeof initial === 'boolean') {
        return [false, mockSetLoading] as const;
      }
      return [null, mockSetError] as [string | null, typeof mockSetError];
    });
  });

  describe('hook structure', () => {
    it('should export useFormModal function', async () => {
      const hookModule = await import('@/hooks/useFormModal');
      expect(hookModule.useFormModal).toBeDefined();
      expect(typeof hookModule.useFormModal).toBe('function');
    });

    it('should return expected interface', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();

      expect(result).toHaveProperty('loading');
      expect(result).toHaveProperty('error');
      expect(result).toHaveProperty('setError');
      expect(result).toHaveProperty('clearError');
      expect(result).toHaveProperty('handleSubmit');
      expect(typeof result.setError).toBe('function');
      expect(typeof result.clearError).toBe('function');
      expect(typeof result.handleSubmit).toBe('function');
    });
  });

  describe('setError', () => {
    it('should be the setState function from useState', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();

      expect(result.setError).toBe(mockSetError);
    });
  });

  describe('clearError', () => {
    it('should call setError with null when invoked', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();

      result.clearError();

      expect(mockSetError).toHaveBeenCalledWith(null);
    });
  });

  describe('handleSubmit', () => {
    it('should return a function', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();

      const submitHandler = result.handleSubmit(async () => {});

      expect(typeof submitHandler).toBe('function');
    });

    it('should prevent default on form event', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();
      const mockEvent = { preventDefault: vi.fn() };
      const asyncFn = vi.fn().mockResolvedValue(undefined);

      await result.handleSubmit(asyncFn)(mockEvent as unknown as React.FormEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should set loading to true then false', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();
      const mockEvent = { preventDefault: vi.fn() };
      const asyncFn = vi.fn().mockResolvedValue(undefined);

      await result.handleSubmit(asyncFn)(mockEvent as unknown as React.FormEvent);

      expect(mockSetLoading).toHaveBeenNthCalledWith(1, true);
      expect(mockSetLoading).toHaveBeenNthCalledWith(2, false);
    });

    it('should clear error before executing', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();
      const mockEvent = { preventDefault: vi.fn() };
      const asyncFn = vi.fn().mockResolvedValue(undefined);

      await result.handleSubmit(asyncFn)(mockEvent as unknown as React.FormEvent);

      expect(mockSetError).toHaveBeenCalledWith(null);
    });

    it('should execute provided async function', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();
      const mockEvent = { preventDefault: vi.fn() };
      const asyncFn = vi.fn().mockResolvedValue(undefined);

      await result.handleSubmit(asyncFn)(mockEvent as unknown as React.FormEvent);

      expect(asyncFn).toHaveBeenCalled();
    });

    it('should set error message when Error is thrown', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();
      const mockEvent = { preventDefault: vi.fn() };
      const asyncFn = vi.fn().mockRejectedValue(new Error('Test error'));

      await result.handleSubmit(asyncFn)(mockEvent as unknown as React.FormEvent);

      expect(mockSetError).toHaveBeenCalledWith('Test error');
    });

    it('should set generic error message for non-Error throws', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();
      const mockEvent = { preventDefault: vi.fn() };
      const asyncFn = vi.fn().mockRejectedValue('string error');

      await result.handleSubmit(asyncFn)(mockEvent as unknown as React.FormEvent);

      expect(mockSetError).toHaveBeenCalledWith('An error occurred');
    });

    it('should set loading to false even when error occurs', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const result = useFormModal();
      const mockEvent = { preventDefault: vi.fn() };
      const asyncFn = vi.fn().mockRejectedValue(new Error('Test error'));

      await result.handleSubmit(asyncFn)(mockEvent as unknown as React.FormEvent);

      // Last call should be false (in finally block)
      expect(mockSetLoading).toHaveBeenLastCalledWith(false);
    });
  });

  describe('resetOnChange', () => {
    it('should register useEffect with resetOnChange dependencies', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');
      const deps = [true, 'test'];

      useFormModal({ resetOnChange: deps });

      expect(useEffect).toHaveBeenCalled();
    });

    it('should call useEffect without deps when resetOnChange is not provided', async () => {
      const { useFormModal } = await import('@/hooks/useFormModal');

      useFormModal();

      expect(useEffect).toHaveBeenCalled();
    });
  });
});
