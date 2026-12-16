import { useState } from 'react';
import { CULTURES_CONFIG, CULTURE_ICONS } from '../data/culturesConfig';
import { CANDIDATE_ESTATE_LABEL, DYNASTY_RULES, DYNASTY_TRAITS, MENTOR_PATHS, type MentorPathId } from '../data/dynastyConfig';
import { RELIGIONS_CONFIG } from '../data/religionConfig';
import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import { getCultureFeudalTitleLabel, getSettlementCulture } from '../sim/cultureModifiers';
import { getAgeStageMeta, getPrimaryHeir, getRulerModifiers } from '../sim/dynasty';
import { getSettlementReligion } from '../sim/religion';
import { useGameStore } from '../store/gameStore';
import { DynastyPortrait } from './DynastyPortrait';
import { CourtTab } from './CourtTab';

const MENTOR_ORDER: readonly MentorPathId[] = ['voevoda', 'master', 'cleric'];

export function DynastyModal() {
  const open = useGameStore((s) => s.dynastyOpen);
  const settlement = useGameStore((s) => s.settlement);
  const closeDynastyModal = useGameStore((s) => s.closeDynastyModal);
  const searchMarriageCandidates = useGameStore((s) => s.searchMarriageCandidates);
  const marryDynastyCandidate = useGameStore((s) => s.marryDynastyCandidate);
  const marryVillageCommoner = useGameStore((s) => s.marryVillageCommoner);
  const assignDynastyMentor = useGameStore((s) => s.assignDynastyMentor);
  const sendDynastySonToClergy = useGameStore((s) => s.sendDynastySonToClergy);
  const adoptPrimogenitur = useGameStore((s) => s.adoptPrimogenitur);
  const openChronicleModal = useGameStore((s) => s.openChronicleModal);
  const openFamilyTree = useGameStore((s) => s.openFamilyTree);
  const toggleReligionModal = useGameStore((s) => s.toggleReligionModal);

  const [matchmakingOpen, setMatchmakingOpen] = useState(false);
  const [tab, setTab] = useState<'dynasty' | 'court'>('dynasty');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open || !settlement.dynasty) return null;

  const d = settlement.dynasty;
  const culture = getSettlementCulture(settlement);
  const cultureMeta = CULTURES_CONFIG[culture];
  const relMeta = RELIGIONS_CONFIG[getSettlementReligion(settlement)];
  const hasPfalz = settlement.buildings.some((b) => b.typeId === 'pfalz' && b.status === 'completed');
  const titleLabel = getCultureFeudalTitleLabel(culture, settlement.settlementTier, d.prestige, hasPfalz);
  const rulerStage = getAgeStageMeta(d.ruler.age);
  const mods = getRulerModifiers(d);
  const primaryHeir = getPrimaryHeir(d);
  const hasChurch = settlement.buildings.some((b) => (b.typeId === 'church' || b.typeId === 'chapel' || b.typeId === 'sacred_grove') && b.status === 'completed');
  const isPrimogenitur = d.successionLaw === 'primogenitur';
  const canAdoptPrimogenitur = !isPrimogenitur && settlement.settlementTier >= 4 && d.prestige >= TIER4_RULES.primogenitur.minPrestige && settlement.resources.pfennigs >= TIER4_RULES.primogenitur.costPfennigs;
  const villageBrides = settlement.villagers.filter((v) => v.gender === 'female' && (v.estate === 'friling' || v.estate === 'lat'));
  const canMarry = !d.spouse?.alive && d.ruler.age >= DYNASTY_RULES.fertileMinAge && !d.extinct;

  const handleOpenMatchmaking = () => {
    const res = searchMarriageCandidates();
    if (!res.ok) setFeedback(res.reason ?? 'Сватовство недоступно');
    else setMatchmakingOpen((v) => !v);
  };

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#090604]/82 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Династия и наследование" data-testid="dynasty-modal">
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden">
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2.5 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-lg font-bold text-[#f0e2c6] truncate">
              Род {d.houseName} · {titleLabel}
            </h2>
            <p className="text-[11px] text-[#baa98a] font-mono-num flex flex-wrap items-center gap-x-1.5">
              <span>{CULTURE_ICONS[culture]} {cultureMeta.name} · Покол. {d.generation} · Престиж: {d.prestige} · Благоч.: {d.piety ?? 0} · Знать: {d.nobilityRelations}/100{d.alliedClans.length > 0 ? ` · Союзы: ${d.alliedClans.join(', ')}` : ''}</span>
              {d.excommunicated && <span data-testid="dynasty-excomm-badge" className="px-1 py-0.5 rounded-[2px] bg-[#4a1814] border border-[#b44337] text-[#ffb8ad] font-bold">ОТЛУЧЁН</span>}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" tabIndex={-1} data-testid="dynasty-religion-btn" onClick={() => { closeDynastyModal(); toggleReligionModal(); }} className="btn-iron min-h-[36px] px-2 text-xs font-semibold text-[#e9d5a3] cursor-pointer">
              {relMeta.icon} Вера
            </button>
            <button type="button" tabIndex={-1} data-testid="dynasty-family-tree-btn" onClick={() => openFamilyTree(d.ruler.id)} className="btn-iron min-h-[36px] px-2.5 text-xs font-semibold text-[#9fd087] cursor-pointer">
              🌳 Древо
            </button>
            <button type="button" tabIndex={-1} data-testid="dynasty-chronicle-btn" onClick={openChronicleModal} className="btn-iron min-h-[36px] px-2.5 text-xs font-semibold text-[#f0d89e] cursor-pointer">
              📜 Итоги
            </button>
            <button type="button" tabIndex={-1} aria-label="Закрыть окно Династии" data-testid="dynasty-close-btn" onClick={closeDynastyModal} className="btn-iron min-w-[36px] min-h-[36px] flex items-center justify-center text-lg leading-none cursor-pointer">×</button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#19120c] border-b border-[#4a3723] shrink-0">
          <button type="button" data-testid="dynasty-tab-dynasty" onClick={() => setTab('dynasty')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'dynasty' ? 'btn-iron-active' : ''}`}>Династия и Наследники</button>
          <button type="button" data-testid="dynasty-tab-court" onClick={() => setTab('court')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'court' ? 'btn-iron-active' : ''}`}>Ближний круг (Двор)</button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-3 sm:p-4 space-y-3">
          {feedback && (
            <div className="inset-slot !border-[#8c6223] bg-[#241b11] px-2.5 py-1.5 text-xs text-[#f0d9a3]" data-testid="dynasty-feedback">
              {feedback}
            </div>
          )}

          {tab === 'court' ? (
            <CourtTab settlement={settlement} onFeedback={setFeedback} />
          ) : (
            <>
          {/* Block 1: Ruler, Regent & Spouse */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
              1. Правитель и супруга
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="inset-slot p-2.5 flex items-start gap-2.5">
                <DynastyPortrait member={d.ruler} size={64} className="rounded-[2px] border border-[#5d4a31] shrink-0" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-sm font-bold text-[#f0e2c6] truncate">{d.ruler.name} {d.houseName}</span>
                    <span className="font-mono-num text-[11px] text-[#d7ad5c] shrink-0">{d.ruler.age} л. · {rulerStage.label}</span>
                  </div>
                  <div className="text-[11px] text-[#cbbba0]">{titleLabel}</div>
                  {d.regent && (
                    <div className="text-[11px] text-[#e8b468] font-semibold" data-testid="dynasty-regent-badge">
                      Регент до 16 лет: {d.regent.name} ({d.regent.age} л.)
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1">
                    {d.ruler.traits.map((t) => (
                      <span key={t} title={DYNASTY_TRAITS[t].detail} className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#2a2016] border border-[#5a4730] text-[#e5d2ad]">
                        {DYNASTY_TRAITS[t].label}
                      </span>
                    ))}
                  </div>
                  <div className="text-[10px] text-[#a99878] font-mono-num">
                    Бой {d.ruler.stats.combat} · Упр. {d.ruler.stats.stewardship} · Дипл. {d.ruler.stats.diplomacy} ·
                    Выносл. {Math.round(mods.combatStaminaMult * 100)}%{mods.hasGrayHair ? ' · Седина (+15% упр.)' : ''}
                  </div>
                </div>
              </div>

              <div className="inset-slot p-2.5 flex flex-col justify-between gap-2">
                {d.spouse?.alive ? (
                  <div className="flex items-start gap-2.5">
                    <DynastyPortrait member={d.spouse} size={64} className="rounded-[2px] border border-[#5d4a31] shrink-0" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-sm font-bold text-[#f0e2c6] truncate">{d.spouse.name}</span>
                        <span className="font-mono-num text-[11px] text-[#d7ad5c] shrink-0">{d.spouse.age} л. · {getAgeStageMeta(d.spouse.age).label}</span>
                      </div>
                      <div className="text-[11px] text-[#cbbba0]">
                        {d.spouse.clanName} · {d.spouse.estate === 'edeling' ? 'Эделинг (равный брак)' : 'Мезальянс'}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {d.spouse.traits.map((t) => (
                          <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#2a2016] border border-[#5a4730] text-[#e5d2ad]">
                            {DYNASTY_TRAITS[t].label}
                          </span>
                        ))}
                      </div>
                      <div className="text-[10px] text-[#9b8d72]">
                        Детей: {d.children.filter((c) => c.alive).length}/{DYNASTY_RULES.maxChildrenPerRuler} · Потомство раз в год (16–40 л.)
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between h-full gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#e8dcc4]">
                        {d.ruler.age < 16 ? 'Правитель несовершеннолетний' : 'Правитель холост / вдовец'}
                      </div>
                      <p className="text-[11px] text-[#a99878] mt-0.5">
                        По Lex Saxonum равный брак с Эделинг даёт приданое, союз и +15 Престижа; мезальянс снижает Престиж (−30).
                      </p>
                    </div>
                    <button type="button" tabIndex={-1} disabled={!canMarry} data-testid="dynasty-matchmaking-btn" onClick={handleOpenMatchmaking} className="btn-iron btn-iron-active min-h-[38px] px-3 text-xs font-bold cursor-pointer disabled:opacity-45">
                      {matchmakingOpen ? 'Скрыть кандидаток' : 'Сватовство / Найти супругу'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {matchmakingOpen && canMarry && (
              <div className="inset-slot !border-[#7a5b2e] p-2.5 space-y-2" data-testid="dynasty-candidates-list">
                <div className="text-[11px] font-semibold text-[#e6c989]">Сезонные кандидатки (Lex Saxonum):</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {d.candidates.map((cand) => {
                    const isEqual = cand.estate === 'edeling';
                    return (
                      <div key={cand.id} className="bg-[#1b140e] border border-[#4a3b29] rounded-[2px] p-2 flex flex-col justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1 text-xs font-bold text-[#f0e2c6]">
                            <span className="truncate">{cand.name}</span>
                            <span className="font-mono-num text-[10px] text-[#d7ad5c]">{cand.age} л.</span>
                          </div>
                          <div className={`text-[10px] font-semibold ${isEqual ? 'text-[#9bd076]' : 'text-[#e3866c]'}`}>
                            {CANDIDATE_ESTATE_LABEL[cand.estate]} · {cand.clanName}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {cand.traits.map((t) => (
                              <span key={t} className="text-[10px] px-1 py-0.5 bg-[#2a2016] border border-[#4e3f2b] text-[#dfd0b3]">
                                {DYNASTY_TRAITS[t].label}
                              </span>
                            ))}
                          </div>
                          <div className="text-[10px] text-[#cbbba0] font-mono-num">
                            Приданое: {cand.dowryPfennigs} пф.{cand.dowryLivestock ? ` + ${cand.dowryLivestock === 'horse' ? 'конь' : 'корова'}` : ''}
                          </div>
                        </div>
                        <button
                          type="button" tabIndex={-1} data-testid={`marry-candidate-${cand.estate}`}
                          onClick={() => {
                            const res = marryDynastyCandidate(cand.id);
                            setFeedback(res.ok ? `Свадьба сыграна: ${cand.name} (${cand.clanName})` : (res.reason ?? 'Невозможно'));
                            if (res.ok) setMatchmakingOpen(false);
                          }}
                          className={`btn-iron min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer ${isEqual ? 'btn-iron-verdant' : 'btn-iron-crimson'}`}
                        >
                          {isEqual ? 'Обвенчаться (+15 Прест.)' : 'Мезальянс (−30 Прест.)'}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {villageBrides.length > 0 && (
                  <div className="pt-1 border-t border-[#3b2f21] flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-[#a99878]">Из общины (мезальянс):</span>
                    {villageBrides.slice(0, 3).map((vb) => (
                      <button
                        key={vb.id} type="button" tabIndex={-1}
                        onClick={() => {
                          const res = marryVillageCommoner(vb.id);
                          setFeedback(res.ok ? `Мезальянс с ${vb.name} заключён` : (res.reason ?? 'Невозможно'));
                          if (res.ok) setMatchmakingOpen(false);
                        }}
                        className="btn-iron px-2 py-1 text-[10px] cursor-pointer"
                      >
                        {vb.name} ({vb.estate === 'friling' ? 'Фрилинг' : 'Лат'})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="divider-iron" />

          {/* Block 2: Children, Heirs & Succession Law */}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
                2. Дети и наследование ({isPrimogenitur ? 'Primogenitur' : 'Realteilung'})
              </h3>
              <span className="text-[10px] text-[#a99878]">
                {primaryHeir ? `Главный наследник: ${primaryHeir.name} (${primaryHeir.age} л.)` : 'Нет законного наследника!'}
              </span>
            </div>

            <div className="inset-slot !border-[#6e5632] p-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0">
                <div className="font-semibold text-[#f0e2c6]" data-testid="succession-law-badge">
                  Закон наследования: {isPrimogenitur ? 'Первородство (Primogenitur)' : 'Равный раздел (Realteilung)'}
                </div>
                <div className="text-[10px] text-[#a99878]">
                  {isPrimogenitur ? 'Старший наследник получает казну и владения неделимо.' : 'Младшие сыновья делят казну. В Тире 4 доступно Первородство.'}
                </div>
              </div>
              {!isPrimogenitur && (
                <button type="button" tabIndex={-1} disabled={!canAdoptPrimogenitur} data-testid="adopt-primogenitur-btn" onClick={(e) => { const r = adoptPrimogenitur(); setFeedback(r.ok ? 'Принят закон первородства (Primogenitur)!' : (r.reason ?? 'Недоступно')); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[34px] px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-45 shrink-0">
                  Принять Primogenitur ({TIER4_RULES.primogenitur.costPfennigs} пф., ★≥{TIER4_RULES.primogenitur.minPrestige})
                </button>
              )}
            </div>

            {d.children.filter((c) => c.alive).length === 0 ? (
              <div className="inset-slot px-3 py-2 text-xs text-[#a99878]">Детей пока нет. Заключите брак, чтобы продолжить род.</div>
            ) : (
              <div className="space-y-2" data-testid="dynasty-children-list">
                {d.children.filter((c) => c.alive).map((child) => {
                  const isHeir = primaryHeir?.id === child.id;
                  const stage = getAgeStageMeta(child.age);
                  const canPickMentor = child.age >= 6 && child.age < 16 && !child.inClergy;
                  const canClergy = child.gender === 'male' && child.mentorPath === 'cleric' && !isHeir && !child.inClergy;
                  return (
                    <div key={child.id} className="inset-slot p-2.5 flex flex-col gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <DynastyPortrait member={child} size={44} className="rounded-[2px] border border-[#4f3f2b] shrink-0" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#f0e2c6]">
                            <span>{child.name}</span>
                            <span className="font-mono-num text-[11px] text-[#d7ad5c]">{child.age} л. · {stage.label}</span>
                            {isHeir && <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#362912] border border-[#c89b4b] text-[#f5d58b]">Главный наследник</span>}
                            {child.illegitimate && <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#351b18] border border-[#8e3e33] text-[#e89587]">Неполнородный</span>}
                            {child.inClergy && <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#1c2633] border border-[#4f6d8c] text-[#b4d2f0]">В клире</span>}
                          </div>
                          <div className="text-[10px] text-[#a99878] font-mono-num mt-0.5">
                            {child.gender === 'male' ? 'Сын' : 'Дочь'} · Бой {child.stats.combat} · Рем. {child.stats.craft} · Земл. {child.stats.farming} · Упр. {child.stats.stewardship}
                            {child.traits.length > 0 ? ` · ${child.traits.map((t) => DYNASTY_TRAITS[t].label).join(', ')}` : ''}
                          </div>
                        </div>
                      </div>

                      {canPickMentor && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] text-[#c89b4b] font-semibold">Наставник:</span>
                          {MENTOR_ORDER.map((mId) => {
                            const meta = MENTOR_PATHS[mId];
                            const selected = child.mentorPath === mId;
                            const needsFee = mId === 'cleric' && !hasChurch && settlement.settlementTier < meta.freeFromTier && !selected;
                            return (
                              <button key={mId} type="button" tabIndex={-1} data-testid={`mentor-${mId}-${child.id}`} title={meta.summary} onClick={() => { const res = assignDynastyMentor(child.id, mId); setFeedback(res.ok ? `${child.name}: наставник — ${meta.label}` : (res.reason ?? 'Невозможно')); }} className={`btn-iron px-2 py-1 text-[10px] font-semibold cursor-pointer ${selected ? 'btn-iron-active' : ''}`}>
                                {meta.label}{needsFee ? ` (${meta.costPfennigsIfLowTier} пф.)` : ''}
                              </button>
                            );
                          })}
                          {canClergy && (
                            <button type="button" tabIndex={-1} data-testid={`clergy-btn-${child.id}`} onClick={() => { const res = sendDynastySonToClergy(child.id); setFeedback(res.ok ? `${child.name} направлен в клир` : (res.reason ?? 'Невозможно')); }} className="btn-iron btn-iron-verdant px-2 py-1 text-[10px] font-semibold cursor-pointer">
                              Постриг / В клир
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="divider-iron" />

          {/* Block 3: Chronicle */}
          <section className="space-y-1.5">
            <h3 className="text-[11px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">3. Летопись рода</h3>
            <div className="inset-slot p-2 max-h-36 overflow-y-auto iron-scroll space-y-1">
              {d.chronicle.map((entry) => (
                <div key={entry.id} className="text-[11px] text-[#d9ccb2] leading-snug">
                  <span className="font-mono-num text-[#c89b4b] mr-1.5">Г.{entry.year}, Д.{entry.day}:</span>
                  <span>{entry.text}</span>
                </div>
              ))}
            </div>
          </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
