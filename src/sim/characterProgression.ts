import {
  applyBackgroundSkillBonuses,
  BACKGROUND_ORDER,
  BACKGROUNDS_CONFIG,
  BODY_BUILD_ORDER,
  EYE_COLOR_PALETTE,
  HAIR_STYLE_ORDER,
  INJURIES_CONFIG,
  MAX_PERKS_PER_VILLAGER,
  PERK_ORDER,
  PERK_UNLOCK_SKILL_THRESHOLDS,
  PERKS_CONFIG,
  type BackgroundId,
  type BodyBuildId,
  type HairStyleId,
  type InjuryId,
  type PerkId,
  type VillagerInjuryRecord,
} from '../data/traitsPerksConfig';
import { SKILL_ORDER, type SocialEstateId, type VillagerRoleId } from '../data/villagersConfig';
import { appendEventLogs } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import type { Villager, VillagerAppearance, VillagerSkills } from './villagers';

export function hashIdentitySeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function hasPerk(v: Villager, perkId: PerkId): boolean {
  return Boolean(v.perks?.includes(perkId));
}

export function pickBackgroundForVillager(
  id: string,
  estate: SocialEstateId,
  role: VillagerRoleId,
  isMercenary = false,
): BackgroundId {
  const h = hashIdentitySeed(`${id}:bg`);
  if (isMercenary || role === 'retainer') {
    const pool: readonly BackgroundId[] = ['elbe_veteran', 'younger_edeling', 'hunters_son', 'free_bond'];
    return pool[h % pool.length];
  }
  if (estate === 'edeling') return h % 2 === 0 ? 'younger_edeling' : 'elbe_veteran';
  if (estate === 'knecht') return h % 2 === 0 ? 'runaway_serf' : 'river_fisher';
  if (role === 'smith') return 'smith_apprentice';
  if (role === 'hunter') return 'hunters_son';
  if (role === 'farmer') return h % 2 === 0 ? 'free_bond' : 'runaway_serf';
  return BACKGROUND_ORDER[h % BACKGROUND_ORDER.length];
}

export function enrichVillagerAppearance(
  id: string,
  gender: 'male' | 'female',
  base: VillagerAppearance,
): VillagerAppearance {
  const h = hashIdentitySeed(`${id}:app`);
  const femaleStyles: readonly HairStyleId[] = ['long', 'braided', 'wavy'];
  const hairStyle: HairStyleId =
    base.hairStyle ??
    (gender === 'female' ? femaleStyles[h % femaleStyles.length] : HAIR_STYLE_ORDER[h % HAIR_STYLE_ORDER.length]);
  const eyeColor = base.eyeColor ?? EYE_COLOR_PALETTE[(h >>> 4) % EYE_COLOR_PALETTE.length];
  const build: BodyBuildId = base.build ?? BODY_BUILD_ORDER[(h >>> 8) % BODY_BUILD_ORDER.length];
  return { ...base, hairStyle, eyeColor, build };
}

export function computeEarnedPerkSlots(skills: VillagerSkills): number {
  const maxSkill = Math.max(...SKILL_ORDER.map((k) => skills[k]));
  let slots = 0;
  for (const threshold of PERK_UNLOCK_SKILL_THRESHOLDS) {
    if (maxSkill >= threshold) slots += 1;
  }
  if (SKILL_ORDER.filter((k) => skills[k] >= 6).length >= 2) slots += 1;
  return Math.min(MAX_PERKS_PER_VILLAGER, slots);
}

export function createVillagerIdentityBundle(
  id: string,
  gender: 'male' | 'female',
  estate: SocialEstateId,
  role: VillagerRoleId,
  baseSkills: VillagerSkills,
  baseAppearance: VillagerAppearance,
  isMercenary = false,
) {
  const backgroundId = pickBackgroundForVillager(id, estate, role, isMercenary);
  const skills = applyBackgroundSkillBonuses(baseSkills, backgroundId);
  const appearance = enrichVillagerAppearance(id, gender, baseAppearance);
  return {
    backgroundId,
    skills,
    appearance,
    perks: [] as readonly PerkId[],
    perkPoints: computeEarnedPerkSlots(skills),
    injuries: [] as readonly VillagerInjuryRecord[],
    nickname: null as string | null,
    biography: [BACKGROUNDS_CONFIG[backgroundId].shortBio] as readonly string[],
    killsCount: 0,
  };
}

export function normalizeVillagerIdentityFields(
  raw: Record<string, unknown>,
  id: string,
  gender: 'male' | 'female',
  estate: SocialEstateId,
  role: VillagerRoleId,
  skills: VillagerSkills,
  appearance: VillagerAppearance,
  isMercenary: boolean,
) {
  const backgroundId: BackgroundId =
    typeof raw.backgroundId === 'string' && raw.backgroundId in BACKGROUNDS_CONFIG
      ? (raw.backgroundId as BackgroundId)
      : pickBackgroundForVillager(id, estate, role, isMercenary);
  const perks: readonly PerkId[] = Array.isArray(raw.perks)
    ? (raw.perks.filter((p): p is PerkId => typeof p === 'string' && p in PERKS_CONFIG) as PerkId[]).slice(
        0,
        MAX_PERKS_PER_VILLAGER + 1,
      )
    : [];
  const regularPerkCount = perks.filter((p) => PERKS_CONFIG[p].branch !== 'stigma').length;
  const earned = computeEarnedPerkSlots(skills);
  const perkPoints =
    typeof raw.perkPoints === 'number' && Number.isFinite(raw.perkPoints)
      ? Math.max(0, Math.min(MAX_PERKS_PER_VILLAGER - regularPerkCount, Math.floor(raw.perkPoints)))
      : Math.max(0, earned - regularPerkCount);
  const injuries: readonly VillagerInjuryRecord[] = Array.isArray(raw.injuries)
    ? raw.injuries
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .filter((x) => typeof x.id === 'string' && x.id in INJURIES_CONFIG)
        .map((x) => ({
          id: x.id as InjuryId,
          acquiredDay: typeof x.acquiredDay === 'number' ? Math.max(1, Math.floor(x.acquiredDay)) : 1,
          remainingDays: typeof x.remainingDays === 'number' ? Math.max(0, Math.floor(x.remainingDays)) : 0,
        }))
    : [];
  const nickname = typeof raw.nickname === 'string' && raw.nickname.trim() ? raw.nickname.trim() : null;
  const biography =
    Array.isArray(raw.biography) && raw.biography.length > 0
      ? raw.biography.filter((b): b is string => typeof b === 'string').slice(-8)
      : [BACKGROUNDS_CONFIG[backgroundId].shortBio];
  const killsCount =
    typeof raw.killsCount === 'number' && Number.isFinite(raw.killsCount) ? Math.max(0, Math.floor(raw.killsCount)) : 0;
  const deserterWinsWithoutFlee =
    typeof raw.deserterWinsWithoutFlee === 'number' && Number.isFinite(raw.deserterWinsWithoutFlee)
      ? Math.max(0, Math.floor(raw.deserterWinsWithoutFlee)) : 0;
  return {
    backgroundId, appearance: enrichVillagerAppearance(id, gender, appearance),
    perks, perkPoints, injuries, nickname, biography, killsCount, deserterWinsWithoutFlee,
  };
}

export function getSelectablePerksForVillager(v: Villager): readonly PerkId[] {
  const owned = new Set(v.perks ?? []);
  const regularCount = (v.perks ?? []).filter((p) => PERKS_CONFIG[p].branch !== 'stigma').length;
  if (regularCount >= MAX_PERKS_PER_VILLAGER || (v.perkPoints ?? 0) <= 0) return [];
  const maxSkill = Math.max(...SKILL_ORDER.map((k) => v.skills[k]));
  return PERK_ORDER.filter((id) => {
    if (owned.has(id) || PERKS_CONFIG[id].branch === 'stigma') return false;
    const cfg = PERKS_CONFIG[id];
    return v.skills[cfg.requiredSkill] >= cfg.minSkillLevel || maxSkill >= cfg.minSkillLevel;
  });
}

export function chooseVillagerPerk(
  settlement: SettlementState,
  villagerId: string,
  perkId: PerkId,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const target = settlement.villagers.find((v) => v.id === villagerId);
  if (!target) return { ok: false, reason: 'Житель не найден', settlement };
  const owned = target.perks ?? [];
  const regularCount = owned.filter((p) => PERKS_CONFIG[p].branch !== 'stigma').length;
  const pts = target.perkPoints ?? 0;
  if (PERKS_CONFIG[perkId].branch === 'stigma') return { ok: false, reason: 'Клеймо нельзя выбрать вручную', settlement };
  if (pts <= 0 || regularCount >= MAX_PERKS_PER_VILLAGER) {
    return { ok: false, reason: 'Нет доступных очков перков', settlement };
  }
  if (owned.includes(perkId)) return { ok: false, reason: 'Перк уже изучен', settlement };
  const cfg = PERKS_CONFIG[perkId];
  const nextVillagers = settlement.villagers.map((v) =>
    v.id !== villagerId
      ? v
      : awardNicknameIfEarned(
          {
            ...v,
            perks: [...owned, perkId],
            perkPoints: Math.max(0, pts - 1),
            biography: [...(v.biography ?? []).slice(-6), `День ${dayNumber}: освоил навык «${cfg.label}».`],
          },
          dayNumber,
        ),
  );
  return {
    ok: true,
    settlement: {
      ...settlement,
      villagers: nextVillagers,
      eventLog: appendEventLogs(settlement.eventLog, [
        {
          id: `perk-${dayNumber}-${villagerId}-${perkId}`,
          day: dayNumber,
          kind: 'feast',
          text: `${target.name} освоил перк «${cfg.label}» (${cfg.shortEffect}).`,
        },
      ]),
    },
  };
}

export function awardNicknameIfEarned(v: Villager, dayNumber: number): Villager {
  if (v.nickname) return v;
  const nick =
    (v.killsCount ?? 0) >= 3 || (v.skills.hunting >= 6 && v.skills.combat >= 5) ? 'Волкобой'
      : v.skills.craft >= 6 || hasPerk(v, 'golden_hands') ? 'Златорукий'
        : v.skills.smithing >= 6 || hasPerk(v, 'master_smith') ? 'Железный'
          : v.skills.farming >= 6 || hasPerk(v, 'thrifty_farmer') ? 'Кормилец'
            : (v.injuries?.length ?? 0) > 0 && v.skills.combat >= 4 ? 'Стойкий' : null;
  if (!nick) return v;
  return { ...v, nickname: nick, biography: [...(v.biography ?? []).slice(-6), `День ${dayNumber}: получил прозвище «${nick}».`] };
}

export function stepVillagerProgressionDaily(settlement: SettlementState, dayNumber: number): SettlementState {
  const logs: SettlementEventLogEntry[] = [];
  const nextVillagers = settlement.villagers.map((v) => {
    let next = v;
    if ((v.injuries?.length ?? 0) > 0) {
      const healedNames: string[] = [];
      const kept: VillagerInjuryRecord[] = [];
      for (const inj of v.injuries ?? []) {
        if (INJURIES_CONFIG[inj.id].permanent || inj.remainingDays <= 0) kept.push(inj);
        else if (inj.remainingDays <= 1) healedNames.push(INJURIES_CONFIG[inj.id].label);
        else kept.push({ ...inj, remainingDays: inj.remainingDays - 1 });
      }
      next = { ...next, injuries: kept };
      if (healedNames.length > 0) {
        logs.push({
          id: `heal-inj-${dayNumber}-${v.id}`,
          day: dayNumber,
          kind: 'feast',
          text: `${v.name} оправился от травмы: ${healedNames.join(', ')}.`,
        });
      }
    }
    const earned = computeEarnedPerkSlots(next.skills);
    const owned = (next.perks ?? []).filter((p) => PERKS_CONFIG[p].branch !== 'stigma').length;
    const totalNow = owned + (next.perkPoints ?? 0);
    if (earned > totalNow) {
      next = { ...next, perkPoints: Math.min(MAX_PERKS_PER_VILLAGER - owned, earned - owned) };
    }
    return awardNicknameIfEarned(next, dayNumber);
  });
  return {
    ...settlement,
    villagers: nextVillagers,
    eventLog: logs.length > 0 ? appendEventLogs(settlement.eventLog, logs) : settlement.eventLog,
  };
}

export function devGrantXpAndPerkPointAll(settlement: SettlementState, dayNumber: number): SettlementState {
  const nextVillagers = settlement.villagers.map((v) => {
    const owned = v.perks?.length ?? 0;
    const pts = v.perkPoints ?? 0;
    const bumpedSkills: VillagerSkills = {
      farming: Math.min(10, v.skills.farming + 1),
      craft: Math.min(10, v.skills.craft + 1),
      hunting: Math.min(10, v.skills.hunting + 1),
      smithing: Math.min(10, v.skills.smithing + 1),
      combat: Math.min(10, v.skills.combat + 2),
    };
    return awardNicknameIfEarned(
      { ...v, skills: bumpedSkills, perkPoints: Math.max(0, Math.min(MAX_PERKS_PER_VILLAGER - owned, pts + 1)) },
      dayNumber,
    );
  });
  return {
    ...settlement,
    villagers: nextVillagers,
    eventLog: appendEventLogs(settlement.eventLog, [
      {
        id: `dev-perk-all-${dayNumber}-${settlement.eventLog.length}`,
        day: dayNumber,
        kind: 'feast',
        text: 'DEV: всем жителям добавлен опыт (+1/+2 к навыкам) и +1 очко перка.',
      },
    ]),
  };
}

export function devInflictTestScarAndInjury(
  settlement: SettlementState,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly villagerId: string | null; readonly label: string } {
  const target =
    settlement.villagers.find((v) => v.role === 'retainer' || v.isMercenary || v.squadId) ??
    settlement.villagers[0];
  if (!target) return { settlement, villagerId: null, label: 'Нет жителей' };
  const existing = new Set((target.injuries ?? []).map((i) => i.id));
  const nextInjury: InjuryId = !existing.has('facial_scar')
    ? 'facial_scar'
    : !existing.has('lost_eye')
      ? 'lost_eye'
      : 'broken_ribs';
  const cfg = INJURIES_CONFIG[nextInjury];
  const nextVillagers = settlement.villagers.map((v) =>
    v.id !== target.id
      ? v
      : {
          ...v,
          health: Math.max(35, Math.min(v.health, 60)),
          injuredDays: Math.max(v.injuredDays ?? 0, cfg.permanent ? 3 : cfg.healDays),
          injuries: [
            ...(v.injuries ?? []).filter((i) => i.id !== nextInjury),
            { id: nextInjury, acquiredDay: dayNumber, remainingDays: cfg.permanent ? 0 : cfg.healDays },
          ],
          nickname: v.nickname ?? 'Стойкий',
          biography: [
            ...(v.biography ?? []).slice(-6),
            `День ${dayNumber}: получил боевую отметину — ${cfg.label.toLowerCase()}.`,
          ],
        },
  );
  return {
    villagerId: target.id,
    label: `${target.name}: ${cfg.label}`,
    settlement: {
      ...settlement,
      villagers: nextVillagers,
      clans: target.clanId && settlement.clans?.[target.clanId]
        ? { ...settlement.clans, [target.clanId]: { ...settlement.clans[target.clanId], chronicle: [...settlement.clans[target.clanId].chronicle, `День ${dayNumber}: ${target.name} получил «${cfg.label}».`].slice(-12) } }
        : settlement.clans,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `dev-inj-${dayNumber}-${target.id}-${nextInjury}`, day: dayNumber, kind: 'warning', text: `DEV: ${target.name} получил «${cfg.label}» (${cfg.shortEffect}).` }]),
    },
  };
}
