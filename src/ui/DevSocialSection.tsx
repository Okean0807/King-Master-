import { useGameStore } from '../store/gameStore';

export function DevSocialSection({
  onFeedback,
}: {
  readonly onFeedback: (msg: string) => void;
}) {
  const devSocialMarriageAndBirth = useGameStore((s) => s.devSocialMarriageAndBirth);
  const devSocialInfidelityTest = useGameStore((s) => s.devSocialInfidelityTest);

  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c795d8]">
        Социум и семьи (v0.7.3)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-social-marriage-birth"
          onClick={(e) => {
            devSocialMarriageAndBirth();
            onFeedback('Проведена свадьба простолюдинов и рождён ребёнок');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-verdant min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          💍 Свадьба и рождение ребёнка (тест)
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-social-infidelity"
          onClick={(e) => {
            devSocialInfidelityTest();
            onFeedback('Событие измены / раскрытие бастарда запущено');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-crimson min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          💔 Измена / тайный бастард (тест)
        </button>
      </div>
    </section>
  );
}
