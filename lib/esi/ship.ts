import { ESI_BASE_URL, DOGMA_ATTRIBUTES, DOGMA_EFFECTS, esiGet } from './core';
import { logger } from '../utils/logger';
import { STRATEGIC_CRUISER_GROUP_ID } from '../constants/eve';
import type {
  ESITypeInfo,
  ESIGroupInfo,
  ESIDogmaAttribute,
  ParsedShipInfo,
  CachedShipInfo,
  ExtendedCachedItemEffects,
  FittingModuleInput,
  ParsedFittingURL,
  CategorizedModule,
  CategorizedModules,
  ShipSlotSpecs,
  ParsedAndCategorizedFitting,
  DatabaseFormattedFitting,
} from '@/types/esi';

const shipInfoCache = new Map<number, CachedShipInfo>();
const SHIP_INFO_CACHE_DURATION = 24 * 60 * 60 * 1000;

const itemEffectsCache = new Map<number, ExtendedCachedItemEffects>();
const ITEM_EFFECTS_CACHE_DURATION = 24 * 60 * 60 * 1000;

function parseShipInfo(esiData: ESITypeInfo): ParsedShipInfo {
  const dogmaAttrs = esiData.dogma_attributes || [];

  const getAttribute = (attrId: number): number => {
    const attr = dogmaAttrs.find((a: ESIDogmaAttribute) => a.attribute_id === attrId);
    return attr ? Math.floor(attr.value) : 0;
  };

  return {
    type_id: esiData.type_id,
    name: esiData.name,
    description: esiData.description || '',
    group_id: esiData.group_id,
    mass: esiData.mass || 0,
    volume: esiData.volume || 0,
    capacity: esiData.capacity || 0,
    published: esiData.published || false,
    high_slots: getAttribute(DOGMA_ATTRIBUTES.HIGH_SLOTS),
    mid_slots: getAttribute(DOGMA_ATTRIBUTES.MID_SLOTS),
    low_slots: getAttribute(DOGMA_ATTRIBUTES.LOW_SLOTS),
    rig_slots:
      getAttribute(DOGMA_ATTRIBUTES.RIG_SLOTS) || getAttribute(DOGMA_ATTRIBUTES.RIG_SLOTS_ALT),
    subsystem_slots: getAttribute(DOGMA_ATTRIBUTES.SUBSYSTEM_SLOTS),
    launcher_hardpoints: getAttribute(DOGMA_ATTRIBUTES.LAUNCHER_HARDPOINTS),
    turret_hardpoints: getAttribute(DOGMA_ATTRIBUTES.TURRET_HARDPOINTS),
    cargo_capacity: getAttribute(DOGMA_ATTRIBUTES.CARGO_CAPACITY),
    dogma_attributes: dogmaAttrs,
    dogma_effects: esiData.dogma_effects || [],
  };
}

export async function getShipInfo(typeId: number): Promise<ParsedShipInfo> {
  const cached = shipInfoCache.get(typeId);
  if (cached && Date.now() - cached.timestamp < SHIP_INFO_CACHE_DURATION) {
    return cached.data;
  }

  try {
    const data = await esiGet<ESITypeInfo>(`${ESI_BASE_URL}/universe/types/${typeId}`);

    if (!data) {
      throw new Error('ESI returned empty response for ship info');
    }

    const shipInfo = parseShipInfo(data);

    shipInfoCache.set(typeId, {
      data: shipInfo,
      timestamp: Date.now(),
    });

    return shipInfo;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`Failed to fetch ship info for type ${typeId}`, error, { module: 'ESI' });
    throw error;
  }
}

export async function getGroupInfo(groupId: number): Promise<ESIGroupInfo> {
  try {
    const data = await esiGet<ESIGroupInfo>(`${ESI_BASE_URL}/universe/groups/${groupId}`);

    if (!data) {
      throw new Error('ESI returned empty response for group info');
    }

    return data;
  } catch {
    logger.debug(`Failed to fetch group info for ${groupId}`, { module: 'ESI' });
    return {
      name: 'Unknown Group',
      group_id: groupId,
      category_id: 0,
      published: false,
      types: [],
    };
  }
}

export async function getMultipleShipInfo(typeIds: number[]): Promise<ParsedShipInfo[]> {
  const promises = typeIds.map((id) => getShipInfo(id).catch(() => null));

  const results = await Promise.all(promises);
  return results.filter((r): r is ParsedShipInfo => r !== null);
}

export function parseFittingURL(fittingText: string): ParsedFittingURL {
  const urlMatch = fittingText.match(/<url=fitting:([^>]+)>([^<]+)<\/url>/);

  if (!urlMatch) {
    throw new Error('Invalid fitting format. Expected EVE fitting URL format.');
  }

  const fittingData = urlMatch[1];
  const fittingName = urlMatch[2];

  const parts = fittingData.split(':');

  if (parts.length < 2) {
    throw new Error('Invalid fitting data structure');
  }

  const shipTypeId = parseInt(parts[0]);

  if (isNaN(shipTypeId)) {
    throw new Error('Invalid ship type ID');
  }

  const modules: FittingModuleInput[] = [];
  for (let i = 1; i < parts.length; i++) {
    if (!parts[i] || parts[i] === '_') continue;

    const [rawTypeIdStr, quantityStr] = parts[i].split(';');
    let typeIdStr = rawTypeIdStr;

    if (typeIdStr.endsWith('_')) {
      typeIdStr = typeIdStr.slice(0, -1);
    }

    const typeId = parseInt(typeIdStr);
    const quantity = parseInt(quantityStr) || 1;

    if (!isNaN(typeId) && typeId > 0) {
      modules.push({ type_id: typeId, quantity });
    }
  }

  return {
    ship_type_id: shipTypeId,
    name: fittingName,
    modules,
  };
}

export function parseFitting(fittingText: string): ParsedFittingURL {
  if (fittingText.includes('<url=fitting:')) {
    return parseFittingURL(fittingText);
  }

  throw new Error('Unsupported fitting format. Please use EVE in-game fitting link.');
}

async function getItemEffects(typeId: number): Promise<number[]> {
  const cached = itemEffectsCache.get(typeId);
  if (cached && Date.now() - cached.timestamp < ITEM_EFFECTS_CACHE_DURATION) {
    return cached.effects;
  }

  try {
    const data = await esiGet<ESITypeInfo>(`${ESI_BASE_URL}/universe/types/${typeId}`);
    const effects = (data.dogma_effects || []).map((e) => e.effect_id);
    const attributes = data.dogma_attributes || [];

    itemEffectsCache.set(typeId, {
      effects,
      attributes,
      timestamp: Date.now(),
      name: data.name,
    });

    return effects;
  } catch {
    logger.debug(`Failed to fetch effects for type ${typeId}`, { module: 'ESI' });
    return [];
  }
}

type SlotType = 'high' | 'mid' | 'low' | 'rig' | 'subsystem' | 'drone' | 'cargo';

export async function determineSlotType(typeId: number): Promise<SlotType> {
  const effectIds = await getItemEffects(typeId);

  const cached = itemEffectsCache.get(typeId);
  const attributes = cached?.attributes || [];

  if (effectIds.includes(DOGMA_EFFECTS.SUB_SYSTEM)) return 'subsystem';

  if (effectIds.includes(DOGMA_EFFECTS.HIGH_SLOT)) return 'high';
  if (effectIds.includes(DOGMA_EFFECTS.MID_SLOT)) return 'mid';
  if (effectIds.includes(DOGMA_EFFECTS.LOW_SLOT)) return 'low';
  if (effectIds.includes(DOGMA_EFFECTS.RIG_SLOT)) return 'rig';

  if (effectIds.includes(DOGMA_EFFECTS.DRONE_SLOT)) return 'drone';
  if (attributes.some((a) => a.attribute_id === DOGMA_ATTRIBUTES.DRONE_BANDWIDTH_USED))
    return 'drone';

  return 'cargo';
}

async function getDroneBandwidthCost(typeId: number): Promise<number> {
  try {
    const data = await esiGet<ESITypeInfo>(`${ESI_BASE_URL}/universe/types/${typeId}`);
    const dogmaAttrs = data.dogma_attributes || [];
    const bandwidthAttr = dogmaAttrs.find(
      (a) => a.attribute_id === DOGMA_ATTRIBUTES.DRONE_BANDWIDTH_USED
    );
    return bandwidthAttr ? Math.floor(bandwidthAttr.value) : 0;
  } catch {
    return 0;
  }
}

export async function categorizeModules(
  modules: FittingModuleInput[],
  shipInfo: ParsedShipInfo | null = null
): Promise<CategorizedModules> {
  const categorized: CategorizedModules = {
    high: [],
    mid: [],
    low: [],
    rig: [],
    subsystem: [],
    drone: [],
    cargo: [],
  };

  const shipBandwidth =
    shipInfo?.dogma_attributes?.find((a) => a.attribute_id === DOGMA_ATTRIBUTES.DRONE_BANDWIDTH)
      ?.value || 0;

  const isStrategicCruiser = shipInfo?.group_id === STRATEGIC_CRUISER_GROUP_ID;

  let usedBandwidth = 0;

  for (const item of modules) {
    const slotType = await determineSlotType(item.type_id);

    let cached = itemEffectsCache.get(item.type_id);

    if (!cached) {
      await getItemEffects(item.type_id);
      cached = itemEffectsCache.get(item.type_id);
    }

    const name = cached ? cached.name : `Type ${item.type_id}`;

    if (slotType === 'drone') {
      if (isStrategicCruiser) {
        categorized.drone.push({
          type_id: item.type_id,
          type_name: name,
          quantity: item.quantity,
        });
      } else {
        const droneBandwidthCost = await getDroneBandwidthCost(item.type_id);
        let fittedCount = 0;
        let cargoCount = 0;

        for (let i = 0; i < item.quantity; i++) {
          if (usedBandwidth + droneBandwidthCost <= shipBandwidth) {
            fittedCount++;
            usedBandwidth += droneBandwidthCost;
          } else {
            cargoCount++;
          }
        }

        if (fittedCount > 0) {
          categorized.drone.push({
            type_id: item.type_id,
            type_name: name,
            quantity: fittedCount,
          });
        }

        if (cargoCount > 0) {
          categorized.cargo.push({
            type_id: item.type_id,
            type_name: name,
            quantity: cargoCount,
          });
        }
      }
    } else if (slotType === 'cargo') {
      categorized[slotType].push({
        type_id: item.type_id,
        type_name: name,
        quantity: item.quantity,
      });
    } else {
      for (let i = 0; i < item.quantity; i++) {
        categorized[slotType].push({
          type_id: item.type_id,
          type_name: name,
          quantity: 1,
        });
      }
    }
  }

  return categorized;
}

export async function parseAndCategorizeFitting(
  fittingText: string
): Promise<ParsedAndCategorizedFitting> {
  const parsed = parseFitting(fittingText);
  const shipInfo = await getShipInfo(parsed.ship_type_id);
  const categorized = await categorizeModules(parsed.modules, shipInfo);

  return {
    ship_type_id: parsed.ship_type_id,
    name: parsed.name,
    high_slot_modules: categorized.high,
    mid_slot_modules: categorized.mid,
    low_slot_modules: categorized.low,
    rig_modules: categorized.rig,
    subsystem_modules: categorized.subsystem,
    drone_bay: categorized.drone,
    cargo_items: categorized.cargo,
  };
}

export function formatForDatabase(
  categorized: ParsedAndCategorizedFitting,
  shipSpecs: ShipSlotSpecs
): DatabaseFormattedFitting {
  const padArray = (arr: CategorizedModule[], length: number): (CategorizedModule | null)[] => {
    const padded: (CategorizedModule | null)[] = [...arr];
    while (padded.length < length) {
      padded.push(null);
    }
    return padded.slice(0, length);
  };

  return {
    high_slot_modules: padArray(categorized.high_slot_modules || [], shipSpecs.high_slots || 8),
    mid_slot_modules: padArray(categorized.mid_slot_modules || [], shipSpecs.mid_slots || 8),
    low_slot_modules: padArray(categorized.low_slot_modules || [], shipSpecs.low_slots || 8),
    rig_modules: padArray(categorized.rig_modules || [], shipSpecs.rig_slots || 3),
    subsystem_modules: categorized.subsystem_modules || [],
    drone_bay: categorized.drone_bay || [],
    cargo_items: categorized.cargo_items || [],
  };
}
