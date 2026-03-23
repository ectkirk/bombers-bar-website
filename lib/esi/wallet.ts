import { ESI_BASE_URL, WALLET_DIVISION, esiGet } from './core';
import type { ESIWalletJournalEntry, ESIWalletTransaction } from '@/types/esi';

export async function getCharacterCorporation(characterId: number): Promise<number> {
  const url = `${ESI_BASE_URL}/characters/${characterId}`;
  const data = await esiGet<{ corporation_id: number }>(url);
  return data.corporation_id;
}

export async function getWalletJournal(
  accessToken: string,
  corporationId: number,
  division: number = WALLET_DIVISION,
  page: number | null = null
): Promise<ESIWalletJournalEntry[]> {
  const url = `${ESI_BASE_URL}/corporations/${corporationId}/wallets/${division}/journal`;

  const params: Record<string, string | number | boolean> = {};
  if (page && page > 1) {
    params.page = page;
  }

  return await esiGet<ESIWalletJournalEntry[]>(url, accessToken, params);
}

export async function getWalletTransactions(
  accessToken: string,
  corporationId: number,
  division: number = WALLET_DIVISION,
  fromId: number | null = null
): Promise<ESIWalletTransaction[]> {
  const url = `${ESI_BASE_URL}/corporations/${corporationId}/wallets/${division}/transactions`;

  const params: Record<string, string | number | boolean> = {};

  if (fromId) {
    params.from_id = fromId;
  }

  return await esiGet<ESIWalletTransaction[]>(url, accessToken, params);
}
