import {
  findBanByName,
  findBanByEsiId,
  findBannedByNames,
  findBannedByEsiIds,
  findAllBans,
  upsertBan,
  removeBanByName,
  BanRow,
} from '@/lib/queries/bans';
import type { BanType, BanTypeOrAll, BanRecord, AddBanData } from '@/types/api';

export async function isBanned(
  idOrName: number | string,
  banType: BanType = 'bb'
): Promise<BanRecord | null> {
  if (typeof idOrName === 'number' || !isNaN(parseInt(String(idOrName)))) {
    const id = typeof idOrName === 'number' ? idOrName : parseInt(String(idOrName));
    const ban = await findBanByEsiId(id, banType);
    return ban ? toBanRecord(ban) : null;
  } else {
    const ban = await findBanByName(String(idOrName), banType);
    return ban ? toBanRecord(ban) : null;
  }
}

export async function areBanned(
  idsOrNames: Array<number | string>,
  banType: BanType = 'bb'
): Promise<Map<number | string, BanRecord>> {
  const ids: number[] = [];
  const names: string[] = [];

  for (const item of idsOrNames) {
    if (typeof item === 'number' || !isNaN(parseInt(String(item)))) {
      ids.push(typeof item === 'number' ? item : parseInt(String(item)));
    } else {
      names.push(String(item));
    }
  }

  const banMap = new Map<number | string, BanRecord>();

  if (ids.length > 0) {
    const idBans = await findBannedByEsiIds(ids, banType);
    for (const ban of idBans) {
      const record = toBanRecord(ban);
      if (ban.esi_id) {
        banMap.set(Number(ban.esi_id), record);
      }
      banMap.set(ban.name.toLowerCase(), record);
    }
  }

  if (names.length > 0) {
    const nameBans = await findBannedByNames(names, banType);
    for (const ban of nameBans) {
      const record = toBanRecord(ban);
      banMap.set(ban.name.toLowerCase(), record);
    }
  }

  return banMap;
}

export async function getAllBans(banType: BanTypeOrAll = 'bb'): Promise<BanRecord[]> {
  const bans = await findAllBans(banType);
  return bans.map(toBanRecord);
}

export async function addBan(banData: AddBanData): Promise<BanRecord> {
  const {
    name,
    esiId = null,
    type,
    bbBanned = false,
    xupBanned = false,
    hkBanned = false,
    bannedBy = null,
    reason = null,
    banDate = new Date(),
  } = banData;

  if (!name || !type) {
    throw new Error('Name and type are required');
  }

  const ban = await upsertBan({
    name,
    esi_id: esiId ?? undefined,
    type,
    bb_banned: bbBanned,
    xup_banned: xupBanned,
    hk_banned: hkBanned,
    banned_by: bannedBy,
    reason,
    ban_date: banDate,
  });

  return toBanRecord(ban);
}

export async function removeBan(name: string, banType: BanTypeOrAll = 'all'): Promise<boolean> {
  return removeBanByName(name, banType);
}

function toBanRecord(ban: BanRow): BanRecord {
  return {
    id: ban.id,
    name: ban.name,
    esi_id: ban.esi_id ? Number(ban.esi_id) : null,
    type: ban.type,
    bb_banned: ban.bb_banned ?? false,
    xup_banned: ban.xup_banned ?? false,
    hk_banned: ban.hk_banned ?? false,
    banned_by: ban.banned_by,
    reason: ban.reason,
    ban_date: ban.ban_date ?? new Date(),
    created_at: ban.created_at ?? new Date(),
    updated_at: ban.updated_at ?? new Date(),
  };
}
