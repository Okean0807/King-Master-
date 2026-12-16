import { useGameStore } from '../store/gameStore';

export function DevSiegeFleetSection({
  onFeedback,
}: {
  readonly onFeedback: (msg: string) => void;
}) {
  const devGrantSiegeAndFleet = useGameStore((s) => s.devGrantSiegeAndFleet);
  const devTriggerStoneBurgSiege = useGameStore((s) => s.devTriggerStoneBurgSiege);

  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#e5be75]">
        Осада и Речной флот (v1.3.0)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-grant-siege-fleet"
          onClick={(e) => {
            devGrantSiegeAndFleet();
            onFeedback('Выданы: Таран + Речная торговая ладья');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Выдать таран + ладью
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-trigger-stone-siege"
          onClick={(e) => {
            const r = devTriggerStoneBurgSiege();
            onFeedback(r.ok ? 'Запущена тестовая осада каменного бурга (Магдебург)' : (r.reason ?? 'Нужна дружина'));
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-crimson min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Тест: осада каменного бурга
        </button>
      </div>
    </section>
  );
}
