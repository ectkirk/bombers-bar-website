import { useState, useCallback } from 'react';
import { resolveIds } from '@/lib/client/esi';
import { getErrorMessage } from '@/types/api';
import type { CharacterLookup } from '@/types/api';

interface UseCharacterLookupReturn {
  lookup: (name: string) => Promise<CharacterLookup | null>;
  loading: boolean;
  error: string | null;
  clearError: () => void;
}

export function useCharacterLookup(): UseCharacterLookupReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const lookup = useCallback(async (name: string): Promise<CharacterLookup | null> => {
    const trimmed = name.trim();
    if (!trimmed) return null;

    setLoading(true);
    setError(null);

    try {
      const data = await resolveIds([trimmed]);

      if (!data.characters || data.characters.length === 0) {
        throw new Error(`Character "${trimmed}" not found`);
      }

      const character = data.characters[0];
      return { id: character.id, name: character.name };
    } catch (err: unknown) {
      const message = getErrorMessage(err, 'Failed to lookup character');
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { lookup, loading, error, clearError };
}
