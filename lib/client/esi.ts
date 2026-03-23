import type { ESIResolvedIds, TypeInfoResponse } from '@/types/esi';

export async function resolveIds(names: string[]): Promise<ESIResolvedIds> {
  const response = await fetch('/api/esi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      operation: 'resolveIds',
      params: { names },
    }),
  });

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Failed to resolve names');
  }

  return data.data;
}

export async function getTypeInfo(typeId: number): Promise<TypeInfoResponse> {
  const response = await fetch('/api/esi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      operation: 'getTypeInfo',
      params: { typeId },
    }),
  });

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Failed to get type info');
  }

  return data.data;
}
