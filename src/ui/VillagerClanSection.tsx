import {
  EYE_SHAPE_LABELS,
  FACE_SHAPE_LABELS,
  NOSE_TYPE_LABELS,
  RARE_GENETIC_TRAITS_CONFIG,
} from '../data/geneticsConfig';
import { SKILL_LABELS, SKILL_ORDER } from '../data/villagersConfig';
import { resolvePhenotypeFromGenes } from '../sim/genetics';
import type { Villager } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';

export function VillagerClanSection({ villager }: { readonly villager: Villager }) {
  const clans = useGameStore((s) => s.settlement.clans);
  const genealogy = useGameStore((s) => s.settlement.genealogy);
  const villagers = useGameStore((s) => s.settlement.villagers);
  const openFamilyTree = useGameStore((s) => s.openFamilyTree);

  const clan = villager.clanId && clans ? clans[villager.clanId] : null;
  const father = villager.fatherId && genealogy ? genealogy[villager.fatherId] : null;
  const mother = villager.motherId && genealogy ? genealogy[villager.motherId] : null;
  const spouse = villager.spouseId
    ? villagers.find((v) => v.id === villager.spouseId) ?? genealogy?.[villager.spouseId] ?? null
    : null;
  const phenotype = villager.genes ? resolvePhenotypeFromGenes(villager.genes) : null;
  const rareTraits = villager.genes?.rareTraits ?? [];
  const showBastardBadge = Boolean(villager.isBastard && !villager.isSecretBastard);
  const griefDays = villager.griefDaysLeft ?? 0;

  let bestAptitudeLabel: string | null = null;
  if (villager.genes) {
    let bestKey = SKILL_ORDER[0];
    for (const sk of SKILL_ORDER) {
      if (villager.genes.skillAptitudes[sk] > villager.genes.skillAptitudes[bestKey]) {
        bestKey = sk;
      }
    }
    if (villager.genes.skillAptitudes[bestKey] >= 2) {
      bestAptitudeLabel = `${SKILL_LABELS[bestKey]} (+${villager.genes.skillAptitudes[bestKey]})`;
    }
  }

  if (!clan && !father && !mother && !phenotype && !villager.spouseId && !showBastardBadge && griefDays <= 0) {
    return null;
  }

  return (
    <div className="inset-slot px-2 py-1.5 space-y-1" data-testid="villager-clan-box">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] uppercase tracking-wider text-[#a99878]">Род и предки</span>
        <div className="flex items-center gap-1 min-w-0">
          {showBastardBadge && (
            <span className="px-1 py-0.5 text-[9px] font-bold rounded-[2px] border border-[#8e3e33] bg-[#351b18] text-[#e89587] shrink-0">
              Бастард
            </span>
          )}
          {clan && (
            <span className="font-semibold text-[#f0cf88] truncate">
              {clan.name}
            </span>
          )}
        </div>
      </div>

      {clan && (
        <div className="text-[10px] text-[#cbb894] flex items-center justify-between gap-1">
          <span>Край: {clan.originRegion}</span>
          {bestAptitudeLabel && (
            <span className="text-[#9fd087] truncate" title="Скрытая семейная склонность">
              Задаток: {bestAptitudeLabel}
            </span>
          )}
        </div>
      )}

      {(father || mother) && (
        <div className="text-[10px] text-[#d5c3a1] leading-snug">
          Родители:{' '}
          <span className="text-[#f0e2c6]">
            {father?.name ?? 'неизвестен'}
          </span>
          {' и '}
          <span className="text-[#f0e2c6]">
            {mother?.name ?? 'неизвестна'}
          </span>
        </div>
      )}

      {villager.spouseId && (
        <div className="text-[10px] text-[#d5c3a1] leading-snug">
          Супруг(а): <span className="text-[#f0cf88]">{spouse?.name ?? 'член общины'}</span>
        </div>
      )}

      {griefDays > 0 && (
        <div className="text-[10px] font-semibold text-[#e3866c] leading-snug" data-testid="villager-grief-badge">
          Траур ({griefDays} дн.): −15 Настроя
        </div>
      )}

      {phenotype && (
        <div className="text-[9.5px] text-[#a99878] leading-snug">
          Черты: {FACE_SHAPE_LABELS[phenotype.faceShape]}, нос {NOSE_TYPE_LABELS[phenotype.noseType].toLowerCase()}, {EYE_SHAPE_LABELS[phenotype.eyeShape].toLowerCase()}
        </div>
      )}

      {rareTraits.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {rareTraits.map((rt) => (
            <span
              key={rt}
              title={RARE_GENETIC_TRAITS_CONFIG[rt].shortEffect}
              className="px-1.5 py-0.5 text-[9.5px] font-semibold rounded-[2px] border border-[#b89242] bg-[#362b16] text-[#f5d57a]"
            >
              ✦ {RARE_GENETIC_TRAITS_CONFIG[rt].label}
            </span>
          ))}
        </div>
      )}

      {clan && clan.chronicle.length > 0 && (
        <div className="border-t border-[#3b3024] pt-1 space-y-0.5 text-[9.5px] text-[#b4a17f]">
          {clan.chronicle.slice(-2).map((line, i) => (
            <div key={i} className="leading-snug">{line}</div>
          ))}
        </div>
      )}

      <button
        type="button"
        tabIndex={-1}
        data-testid="open-family-tree-btn"
        onClick={(e) => {
          openFamilyTree(villager.id);
          e.currentTarget.blur();
        }}
        className="w-full btn-iron min-h-[30px] px-2 text-[10.5px] font-semibold text-[#e8cf95] cursor-pointer"
      >
        🌳 Древо и летопись рода
      </button>
    </div>
  );
}
