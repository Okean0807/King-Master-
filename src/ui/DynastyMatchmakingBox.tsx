import { useState } from 'react';
import { DYNASTY_RULES, DYNASTY_TRAITS } from '../data/dynastyConfig';
import type { MarriageCandidate } from '../sim/dynastyTypes';
import type { Villager } from '../sim/villagers';
import { ConfirmActionModal } from './ConfirmActionModal';

const CANDIDATE_ESTATE_LABEL = {
  edeling: 'Эделинг (равный)',
  friling: 'Фрилинг (мезальянс)',
  lat: 'Лат (мезальянс)',
} as const;

type PendingMarriage =
  | { readonly kind: 'candidate'; readonly cand: MarriageCandidate }
  | { readonly kind: 'commoner'; readonly villager: Villager };

interface DynastyMatchmakingBoxProps {
  readonly candidates: readonly MarriageCandidate[];
  readonly villageBrides: readonly Villager[];
  readonly onMarryCandidate: (candidateId: string, label: string) => void;
  readonly onMarryCommoner: (villagerId: string, label: string) => void;
}

export function DynastyMatchmakingBox({
  candidates,
  villageBrides,
  onMarryCandidate,
  onMarryCommoner,
}: DynastyMatchmakingBoxProps) {
  const [pending, setPending] = useState<PendingMarriage | null>(null);

  const lines: string[] = [];
  if (pending?.kind === 'candidate') {
    const c = pending.cand;
    const isEqual = c.estate === 'edeling';
    lines.push(`Невеста: ${c.name} (${CANDIDATE_ESTATE_LABEL[c.estate]}, ${c.clanName})`);
    if (isEqual) {
      lines.push(
        `Свадебный пир и дары: −${DYNASTY_RULES.equalMarriageCostPf} пф. и −${DYNASTY_RULES.equalMarriageCostFoodKg} кг еды`,
      );
    }
    lines.push(
      `Приданое: +${c.dowryPfennigs} пф.${c.dowryLivestock ? ` + ${c.dowryLivestock === 'horse' ? 'конь' : 'корова'}` : ''}`,
    );
    lines.push(
      isEqual
        ? 'Эффекты: +15 Престижа, +10..18 отношений со знатью, союз с кланом'
        : 'Эффекты (мезальянс): −30 Престижа, −25 отношений со знатью',
    );
  } else if (pending?.kind === 'commoner') {
    const v = pending.villager;
    lines.push(`Невеста из общины: ${v.name} (${v.estate === 'friling' ? 'Фрилинг' : 'Лат'})`);
    lines.push('Приданое: 0 пф.');
    lines.push('Эффекты (мезальянс): −30 Престижа, −25 отношений со знатью');
  }

  return (
    <>
      <div className="inset-slot !border-[#7a5b2e] p-2.5 space-y-2" data-testid="dynasty-candidates-list">
        <div className="text-[11px] font-semibold text-[#e6c989]">Сезонные кандидатки (Lex Saxonum):</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {candidates.map((cand) => {
            const isEqual = cand.estate === 'edeling';
            return (
              <div
                key={cand.id}
                className="bg-[#1b140e] border border-[#4a3b29] rounded-[2px] p-2 flex flex-col justify-between gap-2"
              >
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
                      <span
                        key={t}
                        className="text-[10px] px-1 py-0.5 bg-[#2a2016] border border-[#4e3f2b] text-[#dfd0b3]"
                      >
                        {DYNASTY_TRAITS[t].label}
                      </span>
                    ))}
                  </div>
                  <div className="text-[10px] text-[#cbbba0] font-mono-num">
                    Приданое: {cand.dowryPfennigs} пф.
                    {cand.dowryLivestock ? ` + ${cand.dowryLivestock === 'horse' ? 'конь' : 'корова'}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid={`marry-candidate-${cand.estate}`}
                  onClick={() => setPending({ kind: 'candidate', cand })}
                  className={`btn-iron min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer ${
                    isEqual ? 'btn-iron-verdant' : 'btn-iron-crimson'
                  }`}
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
                key={vb.id}
                type="button"
                tabIndex={-1}
                onClick={() => setPending({ kind: 'commoner', villager: vb })}
                className="btn-iron px-2 py-1 text-[10px] cursor-pointer"
              >
                {vb.name} ({vb.estate === 'friling' ? 'Фрилинг' : 'Лат'})
              </button>
            ))}
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={pending !== null}
        title="Подтвердить брак"
        lines={lines}
        confirmLabel="Заключить брак"
        confirmVariant={pending?.kind === 'candidate' && pending.cand.estate === 'edeling' ? 'verdant' : 'crimson'}
        testId="confirm-marriage-modal"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return;
          if (pending.kind === 'candidate') {
            onMarryCandidate(pending.cand.id, `${pending.cand.name} (${pending.cand.clanName})`);
          } else {
            onMarryCommoner(pending.villager.id, pending.villager.name);
          }
          setPending(null);
        }}
      />
    </>
  );
}
