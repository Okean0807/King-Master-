import {
  GLOBAL_PRIORITIES,
  GLOBAL_PRIORITY_ORDER,
  SOCIAL_ESTATE_LABELS,
  VILLAGER_ROLES,
  VILLAGER_ROLE_ORDER,
  type VillagerRoleId,
} from '../data/villagersConfig';
import type { Villager } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';
import { VillagerPortrait } from './VillagerPortrait';

function MiniNeedBar({
  label,
  value,
  color,
}: {
  readonly label: string;
  readonly value: number;
  readonly color: string;
}) {
  const low = value < 25;
  return (
    <div className="flex flex-col gap-0.5 flex-1 min-w-[28px]" title={`${label}: ${Math.round(value)}%`}>
      <div className="h-1.5 w-full bg-[#2a2118] rounded-[1px] overflow-hidden">
        <div
          className="h-full"
          style={{
            width: `${Math.max(4, Math.round(value))}%`,
            backgroundColor: low ? '#d9534f' : color,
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
      className={`inline-flex items-center justify-center w-5 h-5 rounded border text-[10px] shrink-0 ${
        active
          ? 'bg-[#31261a] border-[#8b6b3e] text-[#e8c682]'
          : 'bg-[#211a14] border-[#382d22] text-[#6d5e4a]'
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
  onSelect,
  onRoleChange,
}: {
  readonly villager: Villager;
  readonly isSelected: boolean;
  readonly onSelect: () => void;
  readonly onRoleChange: (role: VillagerRoleId) => void;
}) {
  return (
    <div
      data-testid={`villager-row-${villager.id}`}
      className={`flex items-center gap-2 px-2 py-1.5 rounded border transition-colors ${
        isSelected
          ? 'bg-[#31261a] border-[#c79443]'
          : 'bg-[#241c15] border-[#3d3124] hover:border-[#5e4c37]'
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
          className="rounded border border-[#4d3e2d] shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[#f3e8d2] truncate">
              {villager.name}
            </span>
            <span className="text-[10px] text-[#baa684] shrink-0">
              · {SOCIAL_ESTATE_LABELS[villager.estate]}
            </span>
          </div>
          <div className="flex items-center gap-1 mt-1">
            <MiniNeedBar label="Сытость" value={villager.needs.hunger} color="#9ec26b" />
            <MiniNeedBar label="Тепло" value={villager.needs.warmth} color="#df9c59" />
            <MiniNeedBar label="Бодрость" value={villager.needs.energy} color="#7aa7c7" />
            <MiniNeedBar label="Настрой" value={villager.needs.mood} color="#d6b45a" />
          </div>
        </div>
      </button>

      <WarmCloakIcon active={villager.hasWarmClothes} />

      <select
        aria-label={`Роль для ${villager.name}`}
        data-testid={`role-select-${villager.id}`}
        value={villager.role}
        onChange={(e) => onRoleChange(e.target.value as VillagerRoleId)}
        className="min-h-[36px] max-w-[116px] px-1.5 rounded border border-[#4f3f2f] bg-[#1a140f] text-[11px] font-medium text-[#efe4cd] cursor-pointer focus:border-[#c79443] focus:outline-none"
      >
        {VILLAGER_ROLE_ORDER.map((roleId) => (
          <option key={roleId} value={roleId}>
            {VILLAGER_ROLES[roleId].label}
          </option>
        ))}
      </select>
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

  const warmCount = settlement.villagers.filter((v) => v.hasWarmClothes).length;
  const activePriority = GLOBAL_PRIORITIES[settlement.globalPriority];

  return (
    <section
      className="pointer-events-auto w-full sm:w-[400px] max-w-md max-h-[52vh] sm:max-h-[55vh] flex flex-col bg-[#1b1510]/97 border border-[#5a4935] rounded shadow-[0_10px_28px_rgba(0,0,0,0.65)] overflow-hidden"
      aria-label="Жители поселения"
      data-testid="villagers-panel"
    >
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[#3c3024] shrink-0">
        <div>
          <h2 className="font-display text-xs sm:text-sm font-semibold text-[#f3e8d2] leading-tight">
            Жители поселения
          </h2>
          <div className="text-[10px] sm:text-[11px] text-[#baa684] font-mono-num">
            {settlement.villagers.length} чел. · {warmCount} в тёплой одежде
          </div>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть панель жителей"
          onClick={closeMenu}
          className="min-w-[36px] min-h-[36px] -my-0.5 -mr-0.5 flex items-center justify-center rounded border border-[#453829] bg-[#261e17] text-[#e8dac0] hover:bg-[#34291f] cursor-pointer"
        >
          ×
        </button>
      </div>

      {/* Global village priority selector */}
      <div className="px-2.5 py-1.5 border-b border-[#352a1f] bg-[#211913] shrink-0">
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
                className={`min-h-[34px] px-1.5 py-1 rounded border text-[10px] sm:text-[11px] font-semibold leading-tight transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#c79443] text-[#17110b] border-[#e6be76]'
                    : 'bg-[#292018] text-[#dfd1b5] border-[#463829] hover:bg-[#352a20]'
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

      {/* Scrollable roster of all 12 villagers */}
      <div className="p-2 overflow-y-auto flex flex-col gap-1.5 min-h-0">
        {settlement.villagers.map((v) => (
          <VillagerRow
            key={v.id}
            villager={v}
            isSelected={selectedVillagerId === v.id}
            onSelect={() => focusVillager(v.id)}
            onRoleChange={(role) => setVillagerRole(v.id, role)}
          />
        ))}
      </div>
    </section>
  );
}
