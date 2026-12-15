import { useGameStore } from '../store/gameStore';

interface DevTradeSectionProps {
  readonly onFeedback: (text: string) => void;
}

export function DevTradeSection({ onFeedback }: DevTradeSectionProps) {
  const devGrantMarktrecht = useGameStore((s) => s.devGrantMarktrecht);
  const devLaunchFairNow = useGameStore((s) => s.devLaunchFairNow);
  const devSpawnEscortOffer = useGameStore((s) => s.devSpawnEscortOffer);
  const devTriggerPriceSpike = useGameStore((s) => s.devTriggerPriceSpike);

  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#e6c16a]">
        Торговля и ярмарки (v0.8.4)
      </h3>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button" tabIndex={-1} data-testid="dev-grant-marktrecht"
          onClick={(e) => { devGrantMarktrecht(); onFeedback('Выдана грамота Marktrecht'); e.currentTarget.blur(); }}
          className="btn-iron btn-iron-active min-h-[34px] px-2 text-[10px] font-semibold cursor-pointer"
        >
          Выдать Marktrecht
        </button>
        <button
          type="button" tabIndex={-1} data-testid="dev-launch-fair"
          onClick={(e) => { devLaunchFairNow(); onFeedback('Ярмарка Jahrmarkt запущена'); e.currentTarget.blur(); }}
          className="btn-iron btn-iron-verdant min-h-[34px] px-2 text-[10px] font-semibold cursor-pointer"
        >
          Запустить ярмарку
        </button>
        <button
          type="button" tabIndex={-1} data-testid="dev-spawn-escort"
          onClick={(e) => { devSpawnEscortOffer(); onFeedback('Создан запрос на конвой Geleitrecht'); e.currentTarget.blur(); }}
          className="btn-iron min-h-[34px] px-2 text-[10px] font-semibold cursor-pointer"
        >
          Запрос на конвой
        </button>
        <button
          type="button" tabIndex={-1} data-testid="dev-price-spike"
          onClick={(e) => { devTriggerPriceSpike('salt'); devTriggerPriceSpike('grain'); onFeedback('Скачок цен соли и зерна (×1.9–2.1)'); e.currentTarget.blur(); }}
          className="btn-iron btn-iron-crimson min-h-[34px] px-2 text-[10px] font-semibold cursor-pointer"
        >
          Скачок цен соли/зерна
        </button>
      </div>
    </section>
  );
}
