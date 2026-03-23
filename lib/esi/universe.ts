import { ESI_BASE_URL, esiGet, esiPost } from './core';
import { logger } from '../utils/logger';
import type { ESITypeInfo, ESIGroupInfo, ESIResolvedName, ESIResolvedIds } from '@/types/esi';

export async function getTypeInfo(
  typeId: number
): Promise<{ type_id: number; type_name: string; group_id: number; group_name: string }> {
  const typeInfo = await esiGet<ESITypeInfo>(`${ESI_BASE_URL}/universe/types/${typeId}`);

  const groupInfo = await esiGet<ESIGroupInfo>(
    `${ESI_BASE_URL}/universe/groups/${typeInfo.group_id}`
  );

  return {
    type_id: typeId,
    type_name: typeInfo.name,
    group_id: typeInfo.group_id,
    group_name: groupInfo.name,
  };
}

export async function resolveNames(ids: number[]): Promise<ESIResolvedName[]> {
  if (!ids || ids.length === 0) {
    return [];
  }

  const url = `${ESI_BASE_URL}/universe/names`;
  const CHUNK_SIZE = 1000;

  if (ids.length <= CHUNK_SIZE) {
    return await esiPost<ESIResolvedName[]>(url, ids, null);
  }

  logger.debug(`Resolving ${ids.length} IDs in ${Math.ceil(ids.length / CHUNK_SIZE)} chunks`, {
    module: 'ESI',
  });

  const allResults: ESIResolvedName[] = [];
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    const chunkResults = await esiPost<ESIResolvedName[]>(url, chunk, null);
    allResults.push(...chunkResults);
  }

  return allResults;
}

export async function resolveIds(names: string[]): Promise<ESIResolvedIds> {
  if (!names || names.length === 0) {
    return {};
  }

  const url = `${ESI_BASE_URL}/universe/ids`;
  const CHUNK_SIZE = 500;

  if (names.length <= CHUNK_SIZE) {
    return await esiPost<ESIResolvedIds>(url, names, null);
  }

  logger.debug(
    `Resolving ${names.length} names in ${Math.ceil(names.length / CHUNK_SIZE)} chunks`,
    { module: 'ESI' }
  );

  const mergedResults: ESIResolvedIds = {};
  for (let i = 0; i < names.length; i += CHUNK_SIZE) {
    const chunk = names.slice(i, i + CHUNK_SIZE);
    const chunkResults = await esiPost<ESIResolvedIds>(url, chunk, null);

    for (const [category, items] of Object.entries(chunkResults)) {
      const key = category as keyof ESIResolvedIds;
      if (!mergedResults[key]) {
        mergedResults[key] = [];
      }
      mergedResults[key]!.push(...(items as { id: number; name: string }[]));
    }
  }

  return mergedResults;
}
