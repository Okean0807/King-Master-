import {
  SKILL_LABELS,
  SKILL_ORDER,
  SOCIAL_ESTATE_LABELS,
  TRAITS_CONFIG,
  VILLAGER_NEEDS_RULES,
  VILLAGER_ROLES,
  VILLAGER_ROLE_ORDER,
  type VillagerRoleId,
} from '../data/villagersConfig';
import { getRetainerVillagers, getRetinueCapacity } from '../sim/army';
import { canAssignVillagerRole } from '../sim/estates';
import { computeWorkSpeedMultiplier, type Villager } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';
import { EquipmentInspectorSection } from './EquipmentInspectorSection';
import { VillagerPortrait } from './VillagerPortrait';

function NeedMeter({
  label,
  value,
  barColor,
}: {
  readonly label: string;
  readonly value: number;
  readonly barColor: string;
}) {
  const rounded = Math.round(value);
  const critical = value < VILLAGER_NEEDS_RULES.criticalThreshold;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] leading-tight">
        <span className={critical ? 'text-[#e36d5b] font-semibold' : 'text-[#b7a587]'}>
          {label}
          {critical ? ' !' : ''}
        </span>
        <span
          className={`font-mono-num font-semibold ${
            critical ? 'text-[#e36d5b]' : 'text-[#e8dcc4]'
          }`}
        >
          {rounded}%
        </span>
      </div>
      <div className="h-1.5 w-full bg-[#130e0a] border border-[#322b24] rounded-[1px] overflow-hidden mt-0.5">
        <div
          className="h-full"
          style={{
            width: `${Math.max(3, rounded)}%`,
            backgroundColor: critical ? '#c84b3a' : barColor,
          }}
        />
      </div>
    </div>
  );
}

export function VillagerInspectorCard({ villager }: { readonly villager: Villager }) {
  const selectVillager = useGameStore((s) => s.selectVillager);
  const focusVillager = useGameStore((s) => s.focusVillager);
  const setVillagerRole = useGameStore((s) => s.setVillagerRole);
  const settlement = useGameStore((s) => s.settlement);

  const retinueFull =
    getRetainerVillagers(settlement.villagers).length >= getRetinueCapacity(settlement.buildings);
  const workPct = Math.round(computeWorkSpeedMultiplier(villager) * 100);

  return (
    <div
      className="pointer-events-auto w-full sm:w-[306px] max-w-md max-h-[48vh] sm:max-h-[55vh] overflow-y-auto iron-scroll panel-wood frame-iron frame-iron-rivets px-3 py-2.5"
      data-testid="villager-inspector"
    >
      {/* Header: Battle Brothers portrait in recessed iron-wood slot + identity */}
      <div className="flex items-start gap-2.5">
        <div className="inset-slot p-0.5 shrink-0">
          <VillagerPortrait villager={villager} size={54} className="rounded-[1px] block" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <div className="min-w-0">
              <div className="text-sm font-display font-bold text-[#f0e2c6] leading-tight truncate">
                {villager.name}
              </div>
              <div className="text-[11px] text-[#c89b4b] leading-snug">
                {SOCIAL_ESTATE_LABELS[villager.estate]} · {villager.age} г.
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Закрыть карточку жителя"
              onClick={() => selectVillager(null)}
              className="btn-iron min-w-[30px] min-h-[30px] flex items-center justify-center text-sm leading-none cursor-pointer shrink-0"
            >
              ×
            </button>
          </div>

          <div className="text-[11px] text-[#e8dcc4] mt-0.5 leading-tight truncate">
            {villager.activityLabel}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-[#b4a386] mt-0.5">
            <span>
              {villager.hasWarmClothes || villager.equipment.armor === 'gambeson'
                ? 'Тёплая одежда'
                : 'Без тёплой одежды'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-[#e8dcc4]">Труд {workPct}%</span>
          </div>
        </div>
      </div>

      <div className="divider-iron my-2" />

      {/* 4 Needs */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        <NeedMeter label="Сытость" value={villager.needs.hunger} barColor="#6f9e4c" />
        <NeedMeter label="Тепло" value={villager.needs.warmth} barColor="#df9c59" />
        <NeedMeter label="Бодрость" value={villager.needs.energy} barColor="#7aa7c7" />
        <NeedMeter label="Настрой" value={villager.needs.mood} barColor="#c89b4b" />
      </div>

      {/* 5 Skills (0-10) in recessed slots */}
      <div className="mt-2 grid grid-cols-5 gap-1 text-center">
        {SKILL_ORDER.map((skillId) => (
          <div key={skillId} title={SKILL_LABELS[skillId]} className="inset-slot py-1 px-0.5">
            <div className="text-[9px] text-[#a99878] truncate">
              {SKILL_LABELS[skillId].slice(0, 5)}
            </div>
            <div className="font-mono-num text-xs font-semibold text-[#e8dcc4]">
              {villager.skills[skillId]}
            </div>
          </div>
        ))}
      </div>

      {/* Traits */}
      <div className="mt-2 text-[11px] text-[#c5b596] leading-snug">
        <span className="text-[#9b8a6c]">Черты: </span>
        {villager.traits.map((t, i) => (
          <span key={t} title={TRAITS_CONFIG[t].shortEffect}>
            {i > 0 ? ', ' : ''}
            <span className="text-[#f0e2c6] font-medium">{TRAITS_CONFIG[t].label}</span>
          </span>
        ))}
      </div>

      <div className="divider-iron my-2" />

      {/* Quick role switcher + center camera */}
      <div className="flex items-center gap-1.5">
        {villager.isMercenary ? (
          <div className="flex-1 min-h-[36px] px-2.5 flex items-center rounded-[2px] border border-[#6e5630] bg-[#2a2013] text-xs font-semibold text-[#f0cf88]">
            Наёмный боец ({villager.mercenaryWagePerSeason} пф./сезон)
          </div>
        ) : (
          <select
            aria-label="Сменить роль жителя"
            data-testid="inspector-role-select"
            value={villager.role}
            onChange={(e) => setVillagerRole(villager.id, e.target.value as VillagerRoleId)}
            className="flex-1 min-h-[36px] px-2 rounded-[2px] border border-[#4d4843] border-t-[#6b645c] bg-[#221d19] text-xs font-medium text-[#e8dcc4] cursor-pointer focus:border-[#c89b4b] focus:outline-none"
          >
            {VILLAGER_ROLE_ORDER.map((roleId) => {
              const allowed =
                canAssignVillagerRole(villager.estate, roleId).ok &&
                !(roleId === 'retainer' && villager.role !== 'retainer' && retinueFull);
              return (
                <option key={roleId} value={roleId} disabled={!allowed}>
                  Роль: {VILLAGER_ROLES[roleId].label}{!allowed ? ' (недоступно)' : ''}
                </option>
              );
            })}
          </select>
        )}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Центрировать камеру на жителе"
          onClick={(e) => {
            focusVillager(villager.id);
            e.currentTarget.blur();
          }}
          className="btn-iron min-h-[36px] px-3 text-xs font-semibold cursor-pointer shrink-0"
        >
          Найти
        </button>
      </div>

      <div className="divider-iron my-2" />
      <EquipmentInspectorSection villager={villager} />
    </div>
  );
}
