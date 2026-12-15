import { useState } from 'react';
import {
  BACKGROUNDS_CONFIG,
  COMBAT_ABILITIES_CONFIG,
  INJURIES_CONFIG,
  MAX_PERKS_PER_VILLAGER,
  PERKS_CONFIG,
  type PerkId,
} from '../data/traitsPerksConfig';
import { getSelectablePerksForVillager } from '../sim/characterProgression';
import { getVillagerCombatAbility } from '../sim/combatAbilities';
import type { Villager } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';
import { VillagerClanSection } from './VillagerClanSection';

export function VillagerDossierSections({ villager }: { readonly villager: Villager }) {
  const settlement = useGameStore((s) => s.settlement);
  const chooseVillagerPerk = useGameStore((s) => s.chooseVillagerPerk);
  const [pickerOpen, setPickerOpen] = useState(false);

  const bg = villager.backgroundId ? BACKGROUNDS_CONFIG[villager.backgroundId] : null;
  const allPerks = villager.perks ?? [];
  const hasDeserter = allPerks.includes('deserter');
  const perks = allPerks.filter((pid) => PERKS_CONFIG[pid].branch !== 'stigma');
  const perkPoints = villager.perkPoints ?? 0;
  const injuries = villager.injuries ?? [];
  const selectablePerks = getSelectablePerksForVillager(villager);
  const isBannerBearer = settlement.squads.some((sq) => sq.bannerBearerId === villager.id);
  const abilityId = getVillagerCombatAbility(villager, isBannerBearer);
  const ability = abilityId ? COMBAT_ABILITIES_CONFIG[abilityId] : null;

  const handlePickPerk = (perkId: PerkId) => {
    const res = chooseVillagerPerk(villager.id, perkId);
    if (res.ok && perkPoints <= 1) setPickerOpen(false);
  };

  return (
    <div className="space-y-2 text-[11px]" data-testid="villager-dossier-sections">
      {/* Stigma: Deserter */}
      {hasDeserter && (
        <div
          className="inset-slot !border-[#b83b32] bg-[#3b1212]/90 px-2 py-1.5 space-y-0.5"
          data-testid="villager-stigma-deserter"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border border-[#e05246] bg-[#5c1816] text-[10px] font-bold uppercase tracking-wider text-[#ffd8d3]">
              Клеймо: Дезертир
            </span>
            <span className="font-mono-num text-[10px] font-semibold text-[#f3b6ad]">
              Побед: {villager.deserterWinsWithoutFlee ?? 0}/3
            </span>
          </div>
          <p className="text-[9.5px] text-[#f0c5be] leading-snug">
            −20 боевой морали, −50% жалованья, риск побега при Настрое &lt;25%. 3 победы без бегства снимут клеймо («Искупивший»).
          </p>
        </div>
      )}

      {/* Background & biography */}
      {bg && (
        <div className="inset-slot px-2 py-1.5 space-y-0.5" data-testid="villager-background-box">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] uppercase tracking-wider text-[#a99878]">Происхождение</span>
            <span className="font-semibold text-[#f0cf88] truncate">{bg.label}</span>
          </div>
          <p className="text-[10px] text-[#cbb894] leading-snug">{bg.shortBio}</p>
          {(villager.biography?.length ?? 0) > 1 && (
            <p className="text-[10px] text-[#9eb48c] leading-snug border-t border-[#3b3024] pt-0.5">
              {villager.biography![villager.biography!.length - 1]}
            </p>
          )}
        </div>
      )}

      {/* Clan & ancestors */}
      <VillagerClanSection villager={villager} />

      {/* Active combat ability */}
      <div className="inset-slot px-2 py-1.5 flex items-center justify-between gap-2" data-testid="villager-ability-box">
        <span className="text-[10px] text-[#a99878] shrink-0">Способность:</span>
        {ability ? (
          <span
            className="text-[10px] font-semibold text-[#f2d08a] text-right leading-tight"
            title={ability.description}
          >
            {ability.icon} {ability.label} (КД {ability.cooldownSec}с)
          </span>
        ) : (
          <span className="text-[10px] text-[#8d7d64] text-right">Бой ≥ 5 или Знаменосец</span>
        )}
      </div>

      {/* Perks & Picker */}
      <div className="inset-slot px-2 py-1.5 space-y-1.5" data-testid="villager-perks-box">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[#a99878]">
            Перки ({perks.length}/{MAX_PERKS_PER_VILLAGER})
          </span>
          {perkPoints > 0 && selectablePerks.length > 0 && (
            <button
              type="button"
              data-testid="villager-perk-picker-toggle"
              onClick={() => setPickerOpen((v) => !v)}
              className="btn-iron btn-iron-active px-2 py-0.5 text-[10px] font-bold cursor-pointer"
            >
              {pickerOpen ? 'Скрыть' : `+ Выбрать перк (${perkPoints})`}
            </button>
          )}
        </div>

        {perks.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {perks.map((pid) => {
              const cfg = PERKS_CONFIG[pid];
              return (
                <span
                  key={pid}
                  title={cfg.shortEffect}
                  data-testid={`villager-owned-perk-${pid}`}
                  className={`px-1.5 py-0.5 text-[10px] border rounded-[2px] ${
                    cfg.branch === 'combat'
                      ? 'bg-[#361c1a] border-[#8b463d] text-[#f4c0b4]'
                      : 'bg-[#1e2c1d] border-[#53784a] text-[#cbe4b8]'
                  }`}
                >
                  {cfg.label}
                </span>
              );
            })}
          </div>
        ) : (
          <div className="text-[10px] text-[#8f8067]">
            {perkPoints > 0 ? 'Есть нераспределённое очко перка!' : 'Открываются на ур. навыка 3 / 6 / 9.'}
          </div>
        )}

        {pickerOpen && selectablePerks.length > 0 && (
          <div className="border-t border-[#3b3024] pt-1.5 space-y-1" data-testid="villager-perk-picker-list">
            {selectablePerks.map((pid) => {
              const cfg = PERKS_CONFIG[pid];
              return (
                <button
                  key={pid}
                  type="button"
                  data-testid={`perk-pick-${pid}`}
                  onClick={() => handlePickPerk(pid)}
                  className="w-full btn-iron px-2 py-1 text-left cursor-pointer flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-[#f0e2c6]">
                    <span>{cfg.label}</span>
                    <span className={cfg.branch === 'combat' ? 'text-[#e58875]' : 'text-[#9fd087]'}>
                      {cfg.branch === 'combat' ? 'Боевой' : 'Мирный'}
                    </span>
                  </div>
                  <div className="text-[9px] text-[#b9a686] leading-tight">{cfg.shortEffect}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scars & Injuries */}
      {injuries.length > 0 && (
        <div className="inset-slot !border-[#7a372f] bg-[#2a1614]/85 px-2 py-1.5 space-y-1" data-testid="villager-injuries-box">
          <div className="text-[10px] uppercase tracking-wider text-[#e8907e] font-semibold">
            Шрамы и травмы ({injuries.length})
          </div>
          {injuries.map((inj) => {
            const cfg = INJURIES_CONFIG[inj.id];
            return (
              <div key={`${inj.id}-${inj.acquiredDay}`} className="text-[10px] leading-snug">
                <span className={cfg.isScar ? 'font-semibold text-[#f0c87e]' : 'font-semibold text-[#f29e8e]'}>
                  {cfg.label}
                </span>
                <span className="text-[#bda98c]">
                  {cfg.permanent ? ' · Навсегда' : ` · Заживёт через ${inj.remainingDays} дн.`}
                </span>
                <div className="text-[9px] text-[#c8b698]">{cfg.shortEffect}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
