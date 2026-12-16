import {
  GLOBAL_PRIORITIES,
  GLOBAL_PRIORITY_ORDER,
  SOCIAL_ESTATE_LABELS,
  VILLAGER_ROLES,
  VILLAGER_ROLE_ORDER,
  type VillagerRoleId,
} from '../data/villagersConfig';
import { BIOMES_CONFIG, DEFAULT_BIOME_ID } from '../data/biomesConfig';
import { getRetainerVillagers, getRetinueCapacity } from '../sim/army';
import { canAssignVillagerRole } from '../sim/estates';
import type { Villager } from '../sim/villagers';
import { FALLBACK_TASK_LABELS } from '../sim/workerAi';
import { useGameStore } from '../store/gameStore';
import { VillagerPortrait } from './VillagerPortrait';

function MiniNeedBar({
  shortLabel,
  label,
  value,
  color,
}: {
  readonly shortLabel: string;
  readonly label: string;
  readonly value: number;
  readonly color: string;
}) {
  const rounded = Math.round(value);
  const low = value < 25;
  return (
    <div
      className="flex flex-col gap-0.5 flex-1 min-w-[44px]"
      title={`${label}: ${rounded}%`}
    >
      <div className="flex items-center justify-between text-[9px] leading-none font-mono-num">
        <span className={low ? 'text-[#ff9c8a] font-semibold' : 'text-[#b7a587]'}>{shortLabel}</span>
        <span className={low ? 'text-[#ff9c8a] font-bold' : 'text-[#e8dcc4]'}>{rounded}%</span>
      </div>
      <div className="h-1.5 w-full bg-[#120d09] border border-[#322b24] rounded-[1px] overflow-hidden">
        <div
          className="h-full"
          style={{
            width: `${Math.max(4, rounded)}%`,
            backgroundColor: low ? '#c84b3a' : color,
          }}
        />
      </div>
    </div>
  );
}

function WarmCloakIcon({ active }: { readonly active: boolean }) {
  return (
    <span
      title={active ? 'Есть тёплая одежда (тулуп/плащ)' : 'Нет тёплой одежды'}
      aria-label={active ? 'Тёплая одежда надета' : 'Без тёплой одежды'}
      className={`inline-flex items-center justify-center w-5 h-5 rounded-[2px] border text-[10px] shrink-0 ${
        active
          ? 'bg-[#2c2115] border-[#8c6223] text-[#e5be75]'
          : 'bg-[#17110c] border-[#332c26] text-[#6a5d4b]'
      }`}
    >
      <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
        <path
          d="M5 3.2L8 4.4L11 3.2L13.5 6.5L12 13H4L2.5 6.5L5 3.2Z"
          fill="currentColor"
          fillOpacity={active ? 0.85 : 0.25}
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function VillagerRow({
  villager,
  isSelected,
  retinueFull,
  hasWater,
  onSelect,
  onRoleChange,
}: {
  readonly villager: Villager;
  readonly isSelected: boolean;
  readonly retinueFull: boolean;
  readonly hasWater: boolean;
  readonly onSelect: () => void;
  readonly onRoleChange: (role: VillagerRoleId) => void;
}) {
  return (
    <div
      data-testid={`villager-row-${villager.id}`}
      className={`inset-slot flex items-center gap-2 px-2 py-1.5 transition-colors ${
        isSelected
          ? '!border-[#c89b4b] bg-[#2a2015] shadow-[inset_0_0_10px_rgba(200,155,75,0.18)]'
          : 'hover:border-[#6b645c]'
      }`}
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={onSelect}
        aria-label={`Выбрать жителя ${villager.name}`}
        className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
      >
        <VillagerPortrait
          villager={villager}
          size={34}
          className="rounded-[2px] border border-[#4f4942] bg-[#140f0a] shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span className="font-display text-xs font-bold text-[#f0e2c6] leading-tight">
              {villager.name}
            </span>
            <span className="text-[10px] text-[#baa684] shrink-0">
              · {SOCIAL_ESTATE_LABELS[villager.estate]}
            </span>
            {villager.currentFallbackTask && (
              <span className="text-[10px] text-[#9de3ab]" data-testid={`villager-fallback-${villager.id}`}>
                · помогает: {FALLBACK_TASK_LABELS[villager.currentFallbackTask]}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 mt-1">
            <MiniNeedBar shortLabel="Сыт." label="Сытость" value={villager.needs.hunger} color="#6f9e4c" />
            <MiniNeedBar shortLabel="Тепло" label="Тепло" value={villager.needs.warmth} color="#df9c59" />
            <MiniNeedBar shortLabel="Бодр." label="Бодрость" value={villager.needs.energy} color="#7aa7c7" />
            <MiniNeedBar shortLabel="Настр." label="Настрой" value={villager.needs.mood} color="#c89b4b" />
          </div>
        </div>
      </button>

      <WarmCloakIcon active={villager.hasWarmClothes || villager.equipment.armor === 'gambeson'} />

      {villager.isMercenary ? (
        <span className="min-h-[34px] px-2 flex items-center rounded-[2px] border border-[#6e5630] bg-[#2a2013] text-[10px] font-semibold text-[#f0cf88] shrink-0">
          Наёмник
        </span>
      ) : (
        <select
          aria-label={`Роль для ${villager.name}`}
          data-testid={`role-select-${villager.id}`}
          value={villager.role}
          onChange={(e) => onRoleChange(e.target.value as VillagerRoleId)}
          className="min-h-[34px] max-w-[116px] px-1.5 rounded-[2px] border border-[#4d4843] border-t-[#6b645c] bg-[#221d19] text-[11px] font-medium text-[#e8dcc4] cursor-pointer focus:border-[#c89b4b] focus:outline-none"
        >
          {VILLAGER_ROLE_ORDER.map((roleId) => {
            const noRiverFisher = roleId === 'fisher' && !hasWater;
            const allowed =
              canAssignVillagerRole(villager.estate, roleId).ok &&
              !noRiverFisher &&
              !(roleId === 'retainer' && villager.role !== 'retainer' && retinueFull);
            return (
              <option key={roleId} value={roleId} disabled={!allowed}>
                {VILLAGER_ROLES[roleId].label}{noRiverFisher ? ' (Нет реки)' : ''}
              </option>
            );
          })}
        </select>
      )}
    </div>
  );
}

export function VillagersPanel() {
  const settlement = useGameStore((s) => s.settlement);
  const selectedVillagerId = useGameStore((s) => s.selectedVillagerId);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const focusVillager = useGameStore((s) => s.focusVillager);
  const setVillagerRole = useGameStore((s) => s.setVillagerRole);
  const setGlobalPriority = useGameStore((s) => s.setGlobalPriority);

  const warmCount = settlement.villagers.filter((v) => v.hasWarmClothes || v.equipment.armor === 'gambeson').length;
  const retinueFull = getRetainerVillagers(settlement.villagers).length >= getRetinueCapacity(settlement.buildings);
  const activePriority = GLOBAL_PRIORITIES[settlement.globalPriority];
  const biomeCfg = BIOMES_CONFIG[settlement.biomeId ?? DEFAULT_BIOME_ID];
  const hasWater = biomeCfg.hasRiver || biomeCfg.hasCoast;

  return (
    <section
      className="pointer-events-auto w-full sm:w-[404px] max-w-md max-h-[52vh] sm:max-h-[55vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
      aria-label="Жители поселения"
      data-testid="villagers-panel"
    >
      <div className="panel-wood-header flex items-center justify-between gap-2 px-3 py-1.5 shrink-0">
        <div>
          <h2 className="font-display text-xs sm:text-sm font-bold text-[#f0e2c6] leading-tight">
            Жители поселения
          </h2>
          <div className="text-[10px] sm:text-[11px] text-[#baa684] font-mono-num">
            {settlement.villagers.length} чел. · {warmCount} в тёплой одежде
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            data-testid="toggle-auto-help-workers"
            onClick={() => useGameStore.getState().toggleAutoHelpIdleWorkersAction()}
            className={`btn-iron px-2 py-1 text-[10px] font-semibold cursor-pointer ${settlement.autoHelpIdleWorkers !== false ? 'btn-iron-active' : ''}`}
            title="Автопомощь свободных работников"
          >
            Автопомощь: {settlement.autoHelpIdleWorkers !== false ? 'Вкл' : 'Выкл'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть панель жителей"
            onClick={closeMenu}
            className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-base leading-none cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>

      {/* Global village priority selector */}
      <div className="px-2.5 py-1.5 border-b border-[#3d3a37] bg-[#19130d] shrink-0">
        <div className="text-[10px] sm:text-[11px] font-semibold text-[#d8c7a7] mb-1">
          Глобальный приоритет деревни
        </div>
        <div
          className="grid grid-cols-3 gap-1"
          role="group"
          aria-label="Глобальный приоритет деревни"
        >
          {GLOBAL_PRIORITY_ORDER.map((id) => {
            const cfg = GLOBAL_PRIORITIES[id];
            const active = settlement.globalPriority === id;
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                aria-pressed={active}
                data-testid={`priority-btn-${id}`}
                onClick={(e) => {
                  setGlobalPriority(id);
                  e.currentTarget.blur();
                }}
                className={`btn-iron min-h-[34px] px-1.5 py-1 text-[10px] sm:text-[11px] font-semibold leading-tight cursor-pointer ${
                  active ? 'btn-iron-active' : ''
                }`}
              >
                {cfg.shortLabel}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-[#a89677] mt-1 leading-snug">
          {activePriority.description}
        </p>
      </div>

      {/* Scrollable roster of all villagers */}
      <div className="p-2 overflow-y-auto iron-scroll flex flex-col gap-1.5 min-h-0">
        {settlement.villagers.map((v) => (
          <VillagerRow
            key={v.id}
            villager={v}
            isSelected={selectedVillagerId === v.id}
            retinueFull={retinueFull}
            hasWater={hasWater}
            onSelect={() => focusVillager(v.id)}
            onRoleChange={(role) => setVillagerRole(v.id, role)}
          />
        ))}
      </div>
    </section>
  );
}
