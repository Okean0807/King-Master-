import type { MerchantChannelId } from './tradeConfig';
import type { SeasonId } from './worldConfig';

export type EquipmentSlot = 'weapon' | 'shield' | 'armor' | 'helmet';

export type EquipmentItemId =
  | 'spear'
  | 'sax'
  | 'sword'
  | 'ulfberht_blade'
  | 'bow'
  | 'roundShield'
  | 'gambeson'
  | 'chainmail'
  | 'helmet';

export type EquipmentStock = Record<EquipmentItemId, number>;

export interface VillagerEquipment {
  readonly weapon: EquipmentItemId | null;
  readonly shield: EquipmentItemId | null;
  readonly armor: EquipmentItemId | null;
  readonly helmet: EquipmentItemId | null;
}

export interface EquipmentCraftCost {
  readonly iron?: number;
  readonly logs?: number;
  readonly bones?: number;
  readonly charcoal?: number;
  readonly leather?: number;
  readonly cloth?: number;
}

export interface EquipmentItemConfig {
  readonly id: EquipmentItemId;
  readonly slot: EquipmentSlot;
  readonly label: string;
  readonly statSummary: string;
  readonly craftCost: EquipmentCraftCost;
  readonly craftDays: number;
  readonly buyPfennigs: number;
  readonly sellPfennigs: number;
  readonly weightKg: number;
  readonly damageBonus?: number;
  readonly ranged?: boolean;
  readonly shieldWallBonus?: boolean;
  readonly blockChancePct?: number;
  readonly armorPoints?: number;
  readonly keepsWarm?: boolean;
  readonly headCritReductionPct?: number;
  readonly soldByMerchants: boolean;
  readonly overlandStock: number;
  readonly riverStock: number;
}

export const EQUIPMENT_ORDER: readonly EquipmentItemId[] = [
  'spear',
  'sax',
  'sword',
  'ulfberht_blade',
  'bow',
  'roundShield',
  'gambeson',
  'chainmail',
  'helmet',
];

export const MERCHANT_EQUIPMENT_ORDER: readonly EquipmentItemId[] = [
  'spear',
  'roundShield',
  'gambeson',
  'helmet',
  'chainmail',
];

export const EQUIPMENT_SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'Оружие',
  shield: 'Щит',
  armor: 'Броня',
  helmet: 'Шлем',
};

export const EQUIPMENT_CONFIG: Record<EquipmentItemId, EquipmentItemConfig> = {
  spear: {
    id: 'spear',
    slot: 'weapon',
    label: 'Копьё',
    statSummary: 'Урон +8, бонус в стене щитов',
    craftCost: { iron: 0.8, logs: 1 },
    craftDays: 1,
    buyPfennigs: 18,
    sellPfennigs: 10,
    weightKg: 2.5,
    damageBonus: 8,
    shieldWallBonus: true,
    soldByMerchants: true,
    overlandStock: 3,
    riverStock: 8,
  },
  sax: {
    id: 'sax',
    slot: 'weapon',
    label: 'Скрамасакс / Топор',
    statSummary: 'Урон +14 в ближнем бою',
    craftCost: { iron: 1.5, bones: 0.5 },
    craftDays: 1.5,
    buyPfennigs: 35,
    sellPfennigs: 20,
    weightKg: 2,
    damageBonus: 14,
    soldByMerchants: false,
    overlandStock: 0,
    riverStock: 0,
  },
  sword: {
    id: 'sword',
    slot: 'weapon',
    label: 'Каролингский меч',
    statSummary: 'Урон +20 (элитное оружие)',
    craftCost: { iron: 2.5, charcoal: 15 },
    craftDays: 3,
    buyPfennigs: 95,
    sellPfennigs: 55,
    weightKg: 1.8,
    damageBonus: 20,
    soldByMerchants: false,
    overlandStock: 0,
    riverStock: 0,
  },
  ulfberht_blade: {
    id: 'ulfberht_blade',
    slot: 'weapon',
    label: 'Клинок Ulfberht',
    statSummary: 'Урон +30% (реликвия франкских кузнецов)',
    craftCost: { iron: 4, charcoal: 25 },
    craftDays: 5,
    buyPfennigs: 160,
    sellPfennigs: 95,
    weightKg: 1.5,
    damageBonus: 26,
    soldByMerchants: false,
    overlandStock: 0,
    riverStock: 0,
  },
  bow: {
    id: 'bow',
    slot: 'weapon',
    label: 'Лук / Дротики',
    statSummary: 'Дальний бой, урон +10',
    craftCost: { logs: 1, bones: 0.5 },
    craftDays: 1,
    buyPfennigs: 22,
    sellPfennigs: 12,
    weightKg: 1.5,
    damageBonus: 10,
    ranged: true,
    soldByMerchants: false,
    overlandStock: 0,
    riverStock: 0,
  },
  roundShield: {
    id: 'roundShield',
    slot: 'shield',
    label: 'Круглый щит',
    statSummary: 'Блок +35%',
    craftCost: { logs: 1, leather: 1, iron: 0.5 },
    craftDays: 1,
    buyPfennigs: 20,
    sellPfennigs: 11,
    weightKg: 4,
    blockChancePct: 35,
    soldByMerchants: true,
    overlandStock: 3,
    riverStock: 8,
  },
  gambeson: {
    id: 'gambeson',
    slot: 'armor',
    label: 'Стёганка / Кожанка',
    statSummary: 'Броня +25, согревает зимой',
    craftCost: { leather: 2, cloth: 2 },
    craftDays: 1.5,
    buyPfennigs: 30,
    sellPfennigs: 17,
    weightKg: 3.5,
    armorPoints: 25,
    keepsWarm: true,
    soldByMerchants: true,
    overlandStock: 2,
    riverStock: 6,
  },
  chainmail: {
    id: 'chainmail',
    slot: 'armor',
    label: 'Кольчуга',
    statSummary: 'Броня +75',
    craftCost: { iron: 8, charcoal: 40 },
    craftDays: 5,
    buyPfennigs: 140,
    sellPfennigs: 80,
    weightKg: 11,
    armorPoints: 75,
    soldByMerchants: true,
    overlandStock: 1,
    riverStock: 3,
  },
  helmet: {
    id: 'helmet',
    slot: 'helmet',
    label: 'Шпангенхельм',
    statSummary: '−60% крита в голову',
    craftCost: { iron: 2, leather: 1 },
    craftDays: 2,
    buyPfennigs: 55,
    sellPfennigs: 32,
    weightKg: 2.2,
    headCritReductionPct: 60,
    soldByMerchants: true,
    overlandStock: 1,
    riverStock: 4,
  },
};

export function createEmptyEquipmentStock(): EquipmentStock {
  return {
    spear: 0,
    sax: 0,
    sword: 0,
    ulfberht_blade: 0,
    bow: 0,
    roundShield: 0,
    gambeson: 0,
    chainmail: 0,
    helmet: 0,
  };
}

export function createEmptyVillagerEquipment(): VillagerEquipment {
  return { weapon: null, shield: null, armor: null, helmet: null };
}

export function getEquipmentTradePrices(
  itemId: EquipmentItemId,
  channel: MerchantChannelId,
  season: SeasonId,
): { readonly buyPfennigs: number; readonly sellPfennigs: number } {
  const cfg = EQUIPMENT_CONFIG[itemId];
  const markup = channel === 'river' ? 0 : season === 'winter' ? 0.25 : 0.15;
  if (markup <= 0) {
    return { buyPfennigs: cfg.buyPfennigs, sellPfennigs: cfg.sellPfennigs };
  }
  return {
    buyPfennigs: Math.round(cfg.buyPfennigs * (1 + markup)),
    sellPfennigs: Math.max(1, Math.round(cfg.sellPfennigs * (1 - markup * 0.45))),
  };
}

export function formatCraftCost(cost: EquipmentCraftCost): string {
  const parts: string[] = [];
  if (cost.iron) parts.push(`${cost.iron} кг жел.`);
  if (cost.logs) parts.push(`${cost.logs} брев.`);
  if (cost.bones) parts.push(`${cost.bones} кг кост.`);
  if (cost.charcoal) parts.push(`${cost.charcoal} кг угл.`);
  if (cost.leather) parts.push(`${cost.leather} кож.`);
  if (cost.cloth) parts.push(`${cost.cloth} м сукн.`);
  return parts.join(', ');
}
