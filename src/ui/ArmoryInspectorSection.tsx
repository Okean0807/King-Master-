import { useState } from 'react';
import {
  EQUIPMENT_CONFIG,
  EQUIPMENT_ORDER,
  formatCraftCost,
} from '../data/equipmentConfig';
import { useGameStore } from '../store/gameStore';

export function ArmoryInspectorSection() {
  const settlement = useGameStore((s) => s.settlement);
  const queueArmoryCraft = useGameStore((s) => s.queueArmoryCraft);
  const cancelArmoryCraft = useGameStore((s) => s.cancelArmoryCraft);
  const [notice, setNotice] = useState<string | null>(null);

  const smithCount = settlement.villagers.filter((v) => v.role === 'smith').length;
  const job = settlement.armoryActiveJob;
  const pct = job ? Math.min(100, Math.round((job.progressDays / job.requiredDays) * 100)) : 0;

  return (
    <div className="space-y-2 text-xs" data-testid="armory-inspector">
      <div className="inset-slot p-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#a89677]">Кузнецы в деле</span>
          <span className={`font-mono-num font-bold ${smithCount > 0 ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {smithCount} чел.
          </span>
        </div>

        {job ? (
          <div className="space-y-1 pt-1 border-t border-[#322b24]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#f0e2c6] font-semibold truncate">
                Куётся: {EQUIPMENT_CONFIG[job.itemId].label}
              </span>
              <button
                type="button"
                tabIndex={-1}
                data-testid="armory-cancel-active"
                onClick={(e) => {
                  const res = cancelArmoryCraft(-1);
                  setNotice(res.ok ? 'Заказ отменён, сырьё возвращено' : res.reason ?? null);
                  e.currentTarget.blur();
                }}
                className="btn-iron btn-iron-crimson px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer shrink-0"
              >
                Отмена
              </button>
            </div>
            <div className="w-full h-1.5 bg-[#120d09] border border-[#322b24] rounded-[1px] overflow-hidden">
              <div className="h-full bg-[#c89b4b]" style={{ width: `${Math.max(4, pct)}%` }} />
            </div>
            <div className="font-mono-num text-[10px] text-[#baa98a]">
              Прогресс: {job.progressDays.toFixed(1)} / {job.requiredDays} дн.
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-[#9b8a6c]">Горн свободен — выберите заказ ниже</div>
        )}

        {settlement.armoryQueue.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-[#322b24]">
            <div className="text-[10px] text-[#a89677]">Очередь ({settlement.armoryQueue.length}/8):</div>
            <div className="flex flex-wrap gap-1">
              {settlement.armoryQueue.map((itemId, idx) => (
                <button
                  key={`${itemId}-${idx}`}
                  type="button"
                  tabIndex={-1}
                  data-testid={`armory-queue-cancel-${idx}`}
                  onClick={() => cancelArmoryCraft(idx)}
                  className="btn-iron px-1.5 py-0.5 text-[10px] text-[#e8dcc4] cursor-pointer"
                  title="Нажмите, чтобы отменить заказ"
                >
                  {EQUIPMENT_CONFIG[itemId].label} ×
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {notice && (
        <div className="text-[11px] text-[#e6be76]" data-testid="armory-notice">
          {notice}
        </div>
      )}

      <div className="space-y-1">
        <div className="font-display text-[10px] font-bold uppercase tracking-wider text-[#c89b4b]">
          Заказать снаряжение
        </div>
        {EQUIPMENT_ORDER.map((id) => {
          const cfg = EQUIPMENT_CONFIG[id];
          const inStock = settlement.equipmentStock[id] ?? 0;
          return (
            <button
              key={id}
              type="button"
              tabIndex={-1}
              data-testid={`armory-craft-${id}`}
              onClick={(e) => {
                const res = queueArmoryCraft(id);
                setNotice(
                  res.ok ? `Добавлено в работу: ${cfg.label}` : res.reason ?? 'Недостаточно сырья',
                );
                e.currentTarget.blur();
              }}
              className="inset-slot w-full text-left px-2 py-1.5 hover:border-[#c89b4b] hover:bg-[#231a12] cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[11px] text-[#f0e2c6] truncate">{cfg.label}</span>
                <span className="font-mono-num text-[10px] text-[#c89b4b] shrink-0">
                  {cfg.craftDays} дн. · Склад: {inStock}
                </span>
              </div>
              <div className="text-[10px] text-[#baa684] truncate mt-0.5">
                {formatCraftCost(cfg.craftCost)}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
