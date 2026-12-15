import {
  EYE_SHAPE_LABELS,
  FACE_SHAPE_LABELS,
  NOSE_TYPE_LABELS,
  RARE_GENETIC_TRAITS_CONFIG,
} from '../data/geneticsConfig';
import type { DynastyMember } from '../sim/dynastyTypes';
import { resolvePhenotypeFromGenes } from '../sim/genetics';
import type { AncestorRecord } from '../sim/geneticsRegistry';
import type { SettlementState } from '../sim/settlement';
import type { Villager } from '../sim/villagers';
import { DynastyPortrait } from './DynastyPortrait';
import { VillagerPortrait } from './VillagerPortrait';

export interface TreePerson {
  readonly id: string;
  readonly name: string;
  readonly gender: 'male' | 'female';
  readonly clanId?: string;
  readonly birthYear: number;
  readonly deathYear: number | null;
  readonly deathCause: string | null;
  readonly nickname?: string | null;
  readonly parentIds: readonly string[];
  readonly spouseId?: string | null;
  readonly loverId?: string | null;
  readonly biologicalFatherId?: string;
  readonly isBastard?: boolean;
  readonly isSecretBastard?: boolean;
  readonly genes?: Villager['genes'];
  readonly living?: Villager;
  readonly dynasty?: DynastyMember;
}

export function buildTreePersonMap(settlement: SettlementState): Map<string, TreePerson> {
  const map = new Map<string, TreePerson>();
  const gen = settlement.genealogy ?? {};
  for (const rec of Object.values(gen) as AncestorRecord[]) {
    map.set(rec.id, {
      id: rec.id, name: rec.name, gender: rec.gender, clanId: rec.clanId,
      birthYear: rec.birthYear, deathYear: rec.deathYear, deathCause: rec.deathCause,
      nickname: rec.nickname, parentIds: rec.parentIds, spouseId: rec.spouseId,
      biologicalFatherId: rec.biologicalFatherId, isBastard: rec.isBastard,
      isSecretBastard: rec.isSecretBastard, genes: rec.genes,
    });
  }
  const d = settlement.dynasty;
  if (d) {
    const dynAll: DynastyMember[] = [d.ruler, ...(d.spouse ? [d.spouse] : []), ...d.children, ...d.relatives];
    for (const m of dynAll) {
      const prev = map.get(m.id);
      const pIds = [m.fatherId, m.motherId].filter((x): x is string => Boolean(x));
      map.set(m.id, {
        id: m.id, name: m.name, gender: m.gender, clanId: m.clanId ?? prev?.clanId,
        birthYear: prev?.birthYear ?? (1 - m.age), deathYear: m.alive ? null : (prev?.deathYear ?? 1),
        deathCause: m.alive ? null : (prev?.deathCause ?? 'Ушёл из жизни'),
        parentIds: pIds.length > 0 ? pIds : (prev?.parentIds ?? []),
        spouseId: m.relation === 'ruler' ? (d.spouse?.id ?? prev?.spouseId) : m.relation === 'spouse' ? d.ruler.id : prev?.spouseId,
        isBastard: m.illegitimate || prev?.isBastard, isSecretBastard: false,
        genes: m.genes ?? prev?.genes, dynasty: m,
      });
    }
  }
  for (const v of settlement.villagers) {
    const prev = map.get(v.id);
    const pIds = [v.fatherId, v.motherId].filter((x): x is string => Boolean(x));
    map.set(v.id, {
      id: v.id, name: v.name, gender: v.gender, clanId: v.clanId ?? prev?.clanId,
      birthYear: prev?.birthYear ?? (1 - v.age), deathYear: null, deathCause: null,
      nickname: v.nickname ?? prev?.nickname,
      parentIds: pIds.length > 0 ? pIds : (prev?.parentIds ?? []),
      spouseId: v.spouseId ?? prev?.spouseId, loverId: v.loverId,
      biologicalFatherId: v.biologicalFatherId ?? prev?.biologicalFatherId,
      isBastard: v.isBastard ?? prev?.isBastard, isSecretBastard: v.isSecretBastard ?? prev?.isSecretBastard,
      genes: v.genes ?? prev?.genes, living: v,
    });
  }
  return map;
}

function PersonNodeCard({
  person,
  badge,
  active,
  onSelect,
}: {
  readonly person: TreePerson;
  readonly badge?: string;
  readonly active?: boolean;
  readonly onSelect: (id: string) => void;
}) {
  const phenotype = person.genes ? resolvePhenotypeFromGenes(person.genes) : null;
  const yearsText = person.living
    ? `${person.living.age} л. · жив`
    : person.dynasty?.alive
      ? `${person.dynasty.age} л. · жив`
      : person.deathYear !== null
        ? `г.${person.birthYear} — г.${person.deathYear}`
        : `г.${person.birthYear}`;

  return (
    <button
      type="button"
      tabIndex={-1}
      data-testid={`tree-node-${person.id}`}
      onClick={() => onSelect(person.id)}
      className={`btn-iron text-left p-2 flex items-start gap-2 cursor-pointer min-w-[170px] max-w-[240px] ${
        active ? 'btn-iron-active ring-1 ring-[#d7ad5c]' : person.deathYear !== null ? 'opacity-85' : ''
      }`}
    >
      <div className="shrink-0 inset-slot p-0.5">
        {person.living ? (
          <VillagerPortrait villager={person.living} size={36} className="block rounded-[1px]" />
        ) : person.dynasty ? (
          <DynastyPortrait member={person.dynasty} size={36} className="block rounded-[1px]" />
        ) : (
          <div
            className="w-9 h-9 flex items-center justify-center rounded-[1px] border border-[#4c3e2f] text-sm font-bold text-[#e7d6b3]"
            style={{ backgroundColor: phenotype?.hairColor ?? '#3b2e22' }}
          >
            {person.gender === 'male' ? '♂' : '♀'}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-[#f0e2c6] truncate">
            {person.name}
            {person.nickname ? ` «${person.nickname}»` : ''}
          </span>
          {badge && (
            <span className="text-[9px] px-1 py-0.2 rounded-[2px] bg-[#2a2117] border border-[#685338] text-[#e6c88a] shrink-0">
              {badge}
            </span>
          )}
        </div>
        <div className="text-[9.5px] font-mono-num text-[#c5b393]">{yearsText}</div>
        {person.deathCause && <div className="text-[9px] text-[#d98e7c] leading-tight">{person.deathCause}</div>}
        {phenotype && (
          <div className="text-[9px] text-[#9b8a6d] leading-tight truncate">
            {FACE_SHAPE_LABELS[phenotype.faceShape]}, {NOSE_TYPE_LABELS[phenotype.noseType].toLowerCase()}, {EYE_SHAPE_LABELS[phenotype.eyeShape].toLowerCase()}
          </div>
        )}
        <div className="flex flex-wrap gap-1">
          {person.isBastard && !person.isSecretBastard && (
            <span className="text-[8.5px] px-1 rounded-[2px] bg-[#421918] border border-[#a8433a] text-[#ffcac4]">
              Бастард
            </span>
          )}
          {(person.genes?.rareTraits ?? []).map((rt) => (
            <span key={rt} className="text-[8.5px] px-1 rounded-[2px] bg-[#362b16] border border-[#9e7c37] text-[#f5d57a]">
              ✦ {RARE_GENETIC_TRAITS_CONFIG[rt].label}
            </span>
          ))}
        </div>
      </div>
    </button>
  );
}

export function FamilyTreeGraph({
  settlement,
  personId,
  onSelectPerson,
}: {
  readonly settlement: SettlementState;
  readonly personId: string;
  readonly onSelectPerson: (id: string) => void;
}) {
  const nodes = buildTreePersonMap(settlement);
  const self = nodes.get(personId);
  if (!self) {
    return <div className="inset-slot p-3 text-xs text-[#a99878]">Запись о персоне не найдена в летописи.</div>;
  }

  const parents = self.parentIds.map((id) => nodes.get(id)).filter((x): x is TreePerson => Boolean(x));
  const gpIds = Array.from(new Set(parents.flatMap((p) => p.parentIds)));
  const grandparents = gpIds.map((id) => nodes.get(id)).filter((x): x is TreePerson => Boolean(x));
  const spouse = self.spouseId ? nodes.get(self.spouseId) : undefined;
  const lover = self.loverId && self.loverId !== self.spouseId ? nodes.get(self.loverId) : undefined;

  const myParents = new Set(self.parentIds);
  const siblings = Array.from(nodes.values()).filter(
    (n) => n.id !== self.id && myParents.size > 0 && n.parentIds.some((pid) => myParents.has(pid)),
  );
  const children = Array.from(nodes.values()).filter(
    (n) => n.parentIds.includes(self.id) || (n.biologicalFatherId === self.id && !n.isSecretBastard),
  );

  const renderTier = (label: string, items: ReadonlyArray<{ readonly person: TreePerson; readonly badge?: string; readonly active?: boolean }>) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="text-[10px] font-display uppercase tracking-wider text-[#b99c66]">{label}</div>
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <PersonNodeCard
              key={`${label}-${item.person.id}`}
              person={item.person}
              badge={item.badge}
              active={item.active}
              onSelect={onSelectPerson}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3" data-testid="family-tree-graph">
      {renderTier('Деды и бабки', grandparents.map((p) => ({ person: p, badge: p.gender === 'male' ? 'Дед' : 'Бабка' })))}
      {renderTier('Родители', parents.map((p) => ({ person: p, badge: p.gender === 'male' ? 'Отец' : 'Мать' })))}
      {renderTier('Текущее поколение', [
        { person: self, badge: 'Выбран', active: true },
        ...(spouse ? [{ person: spouse, badge: 'Супруг(а)' }] : []),
        ...(lover ? [{ person: lover, badge: 'Тайн. связь' }] : []),
        ...siblings.map((s) => ({ person: s, badge: s.gender === 'male' ? 'Брат' : 'Сестра' })),
      ])}
      {renderTier('Дети', children.map((c) => ({ person: c, badge: c.gender === 'male' ? 'Сын' : 'Дочь' })))}
    </div>
  );
}
