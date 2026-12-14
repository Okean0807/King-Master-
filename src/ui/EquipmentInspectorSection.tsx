import { useState } from 'react';
import {
  EQUIPMENT_CONFIG,
  EQUIPMENT_ORDER,
  EQUIPMENT_SLOT_LABELS,
  type EquipmentItemId,
  type EquipmentSlot,
} from '../data/equipmentConfig';
import { ESTATES_CONFIG, ESTATE_PROMOTION_RULES } from '../data/estatesConfig';
import type { Villager } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';

const SLOT_ORDER: readonly EquipmentSlot[] = ['weapon', 'shield', 'armor', 'helmet'];

export function EquipmentInspectorSection({ villager }: { readonly villager: Villager }) {
  const settlement = useGameStore((s) => s.settlement);
  const equipVillager = useGameStore((s) => s.equipVillager);
  const unequipVillager = useGameStore((s) => s.unequipVillager);
  const promoteToMinisterial = useGameStore((s) => s.promoteToMinisterial);
  const [notice, setNotice] = useState<string | null>(null);

  const estateCfg = ESTATES_CONFIG[villager.estate];
  const canPromote =
    villager.estate === 'knecht' &&
    settlement.settlementTier >= ESTATE_PROMOTION_RULES.minTier;

  const handleSlotChange = (slot: EquipmentSlot, value: string) => {
    const res = value
      ? equipVillager(villager.id, value as EquipmentItemId)
      : unequipVillager(villager.id, slot);
    setNotice(!res.ok && res.reason ? res.reason : null);
  };

  return (
    <div className="space-y-2 text-xs">
      <div className="inset-slot p-2 space-y-1">
        <div className="text-[10px] text-[#c89b4b] font-semibold">
          Сословие: {estateCfg.label} ({estateCfg.historicalName})
        </div>
        <div className="text-[10px] text-[#e8dcc4] leading-snug">{estateCfg.shortBonus}</div>
        <div className="text-[10px] text-[#9b8a6c] leading-snug">{estateCfg.restrictionNote}</div>

        {canPromote && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="promote-ministerial-btn"
            onClick={(e) => {
              const res = promoteToMinisterial(villager.id);
              setNotice(
                res.ok
                  ? `${villager.name} возвышен в министериалы!`
                  : res.reason ?? null,
              );
              e.currentTarget.blur();
            }}
            className="btn-iron btn-iron-active w-full min-h-[34px] px-2 mt-1 text-[11px] font-bold cursor-pointer"
          >
            Возвысить в министериалы ({ESTATE_PROMOTION_RULES.costPfennigs} пф.)
          </button>
        )}
      </div>

      {notice && (
        <div className="text-[11px] text-[#e6be76]" data-testid="villager-equip-notice">
          {notice}
        </div>
      )}

      {!estateCfg.canEquipWeaponsArmor ? (
        <div
          className="inset-slot px-2 py-1.5 text-[11px] text-[#df9c59]"
          data-testid="knecht-equip-blocked"
        >
          Кнехтам запрещено носить оружие и броню.
        </div>
      ) : (
        <div className="space-y-1" data-testid="villager-equipment-slots">
          <div className="font-display text-[10px] font-bold uppercase tracking-wider text-[#c89b4b]">
            Экипировка дружины
          </div>
          {SLOT_ORDER.map((slotId) => {
            const slotLabel = EQUIPMENT_SLOT_LABELS[slotId];
            const currentId = villager.equipment[slotId];
            const options = EQUIPMENT_ORDER.filter((id) => {
              const cfg = EQUIPMENT_CONFIG[id];
              return cfg.slot === slotId && (id === currentId || (settlement.equipmentStock[id] ?? 0) > 0);
            });
            return (
              <label key={slotId} className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#b4a386] w-16 shrink-0">{slotLabel}</span>
                <select
                  aria-label={`${slotLabel} для ${villager.name}`}
                  data-testid={`equip-select-${slotId}`}
                  value={currentId ?? ''}
                  onChange={(e) => handleSlotChange(slotId, e.target.value)}
                  className="flex-1 min-h-[30px] px-1.5 rounded-[2px] border border-[#4d4843] bg-[#221d19] text-[11px] text-[#e8dcc4] cursor-pointer focus:border-[#c89b4b] focus:outline-none"
                >
                  <option value="">— Пусто —</option>
                  {options.map((id) => (
                    <option key={id} value={id}>
                      {EQUIPMENT_CONFIG[id].label} ({settlement.equipmentStock[id] ?? 0} шт.)
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
