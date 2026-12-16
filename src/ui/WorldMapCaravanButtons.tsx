import { useState } from 'react';
import type { SeasonId } from '../data/worldConfig';
import type { SettlementState } from '../sim/settlement';
import { previewTradeAgent, type TradeAgentPreview } from '../sim/tradePreview';
import type { WorldTradeBuyGood } from '../sim/worldTick';
import { ConfirmActionModal } from './ConfirmActionModal';

interface WorldMapCaravanButtonsProps {
  readonly nodeId: string;
  readonly settlement: SettlementState;
  readonly season: SeasonId;
  readonly buyGood: WorldTradeBuyGood;
  readonly landDays: number;
  readonly riverDays: number;
  readonly riverReachable: boolean;
  readonly isWinter: boolean;
  readonly onDispatch: (viaRiver: boolean) => void;
}

export function WorldMapCaravanButtons({
  nodeId,
  settlement,
  season,
  buyGood,
  landDays,
  riverDays,
  riverReachable,
  isWinter,
  onDispatch,
}: WorldMapCaravanButtonsProps) {
  const [pendingPreview, setPendingPreview] = useState<TradeAgentPreview | null>(null);

  const openConfirm = (viaRiver: boolean) => {
    const preview = previewTradeAgent(settlement, nodeId, viaRiver, buyGood, season);
    if (!preview.ok) {
      onDispatch(viaRiver);
      return;
    }
    setPendingPreview(preview);
  };

  const confirmLines: string[] = [];
  if (pendingPreview) {
    confirmLines.push(`Цель: ${pendingPreview.targetName} (${pendingPreview.viaRiver ? 'Речная ладья' : 'Сухопутный обоз'})`);
    confirmLines.push(`Срок пути (туда и обратно): ~${pendingPreview.travelDays} дн.`);
    const cargoParts: string[] = [];
    if (pendingPreview.costPf > 0) cargoParts.push(`${pendingPreview.costPf} пф.`);
    if (pendingPreview.sentFurs > 0) cargoParts.push(`${pendingPreview.sentFurs} пушнины`);
    if (pendingPreview.sentHides > 0) cargoParts.push(`${pendingPreview.sentHides} шкур`);
    if (pendingPreview.sentGrainKg > 0) cargoParts.push(`${pendingPreview.sentGrainKg} кг зерна`);
    confirmLines.push(`Отправка: ${cargoParts.length > 0 ? cargoParts.join(' + ') : '0 пф. (осмотр/торг)'}`);
    confirmLines.push(`Ожидаемая добыча: ${pendingPreview.expectedGainLabel}`);
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="wm-send-caravan"
          onClick={() => openConfirm(false)}
          className="btn-iron py-1 px-2 text-[11px] rounded cursor-pointer"
        >
          Обоз ({landDays} дн.)
        </button>
        <button
          type="button"
          data-testid="wm-send-boat"
          disabled={!riverReachable || isWinter}
          onClick={() => openConfirm(true)}
          className="btn-iron py-1 px-2 text-[11px] rounded disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          title={isWinter ? 'Зимой реки скованы льдом' : '2.5× скорость, 3× груз'}
        >
          {isWinter ? 'Лёд на реках' : riverReachable ? `Ладья (${riverDays} дн., 3×)` : 'Нет реки'}
        </button>
      </div>

      <ConfirmActionModal
        open={pendingPreview !== null}
        title={pendingPreview?.viaRiver ? 'Отправить речную ладью' : 'Отправить торговый обоз'}
        lines={confirmLines}
        confirmLabel="Отправить"
        confirmVariant="active"
        testId="confirm-caravan-modal"
        onCancel={() => setPendingPreview(null)}
        onConfirm={() => {
          if (!pendingPreview) return;
          const viaRiver = pendingPreview.viaRiver;
          setPendingPreview(null);
          onDispatch(viaRiver);
        }}
      />
    </>
  );
}
