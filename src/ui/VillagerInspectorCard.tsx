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
import { computeWorkSpeedMultiplier, type Villager } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';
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
        <span className={critical ? 'text-[#f29b94] font-semibold' : 'text-[#b7a587]'}>
          {label}
          {critical ? ' !' : ''}
        </span>
        <span
          className={`font-mono-num font-semibold ${
            critical ? 'text-[#f29b94]' : 'text-[#efe4cd]'
          }`}
        >
          {rounded}%
        </span>
      </div>
      <div className="h-1.5 w-full bg-[#2b2219] rounded-[1px] overflow-hidden mt-0.5">
        <div
          className="h-full"
          style={{
            width: `${Math.max(3, rounded)}%`,
            backgroundColor: critical ? '#d9534f' : barColor,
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

  const workPct = Math.round(computeWorkSpeedMultiplier(villager) * 100);

  return (
    <div
      className="pointer-events-auto w-[290px] sm:w-[322px] max-w-[calc(100vw-20px)] max-h-[calc(100vh-74px)] overflow-y-auto bg-[#1b1510]/97 border border-[#6b563c] rounded px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.62)]"
      data-testid="villager-inspector"
    >
      {/* Header: Large Battle Brothers portrait + identity */}
      <div className="flex items-start gap-2.5">
        <VillagerPortrait
          villager={villager}
          size={62}
          className="rounded border border-[#5e4b36] shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <div className="min-w-0">
              <div className="text-sm font-display font-semibold text-[#f3e8d2] leading-tight truncate">
                {villager.name}
              </div>
              <div className="text-[11px] text-[#c79443] leading-snug">
                {SOCIAL_ESTATE_LABELS[villager.estate]} · {villager.age} г.
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Закрыть карточку жителя"
              onClick={() => selectVillager(null)}
              className="min-w-[38px] min-h-[38px] -mt-2 -mr-2 flex items-center justify-center text-[#baa98a] hover:text-[#f3e8d2] cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="text-[11px] text-[#d8c7a7] mt-0.5 leading-tight truncate">
            {villager.activityLabel}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-[#a79578] mt-0.5">
            <span>{villager.hasWarmClothes ? 'Тёплая одежда' : 'Без тёплой одежды'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">Труд {workPct}%</span>
          </div>
        </div>
      </div>

      {/* 4 Needs */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2 pt-1.5 border-t border-[#3b2f23]">
        <NeedMeter label="Сытость" value={villager.needs.hunger} barColor="#9ec26b" />
        <NeedMeter label="Тепло" value={villager.needs.warmth} barColor="#df9c59" />
        <NeedMeter label="Бодрость" value={villager.needs.energy} barColor="#7aa7c7" />
        <NeedMeter label="Настрой" value={villager.needs.mood} barColor="#d6b45a" />
      </div>

      {/* 5 Skills (0-10) */}
      <div className="mt-1.5 pt-1.5 border-t border-[#3b2f23]">
        <div className="grid grid-cols-5 gap-1 text-center">
          {SKILL_ORDER.map((skillId) => (
            <div
              key={skillId}
              title={SKILL_LABELS[skillId]}
              className="bg-[#231b14] border border-[#3a2f23] rounded py-0.5 px-0.5"
            >
              <div className="text-[9px] text-[#a99878] truncate">
                {SKILL_LABELS[skillId].slice(0, 5)}
              </div>
              <div className="font-mono-num text-xs font-semibold text-[#f3e8d2]">
                {villager.skills[skillId]}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Traits */}
      <div className="mt-1.5 text-[11px] text-[#cbbba0] leading-snug">
        <span className="text-[#9b8a6c]">Черты: </span>
        {villager.traits.map((t, i) => (
          <span key={t} title={TRAITS_CONFIG[t].shortEffect}>
            {i > 0 ? ', ' : ''}
            <span className="text-[#efe4cd] font-medium">{TRAITS_CONFIG[t].label}</span>
          </span>
        ))}
      </div>

      {/* Quick role switcher + center camera */}
      <div className="mt-2 pt-1.5 border-t border-[#3b2f23] flex items-center gap-1.5">
        <select
          aria-label="Сменить роль жителя"
          data-testid="inspector-role-select"
          value={villager.role}
          onChange={(e) => setVillagerRole(villager.id, e.target.value as VillagerRoleId)}
          className="flex-1 min-h-[38px] px-2 rounded border border-[#524130] bg-[#241c15] text-xs font-medium text-[#f3e8d2] cursor-pointer focus:border-[#c79443] focus:outline-none"
        >
          {VILLAGER_ROLE_ORDER.map((roleId) => (
            <option key={roleId} value={roleId}>
              Роль: {VILLAGER_ROLES[roleId].label}
            </option>
          ))}
        </select>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Центрировать камеру на жителе"
          onClick={(e) => {
            focusVillager(villager.id);
            e.currentTarget.blur();
          }}
          className="min-h-[40px] px-2.5 rounded border border-[#524130] bg-[#2a2118] hover:bg-[#382c20] text-xs font-semibold text-[#e8d5b3] cursor-pointer shrink-0"
        >
          Найти
        </button>
      </div>
    </div>
  );
}
