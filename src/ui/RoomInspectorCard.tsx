import { useState } from 'react';
import { MODULAR_FURNITURE, ROOM_QUALITY_META, ROOM_TYPE_META, type ModularFurnitureId } from '../data/modularBuildConfig';
import { previewUpgradeToStoneCost } from '../sim/modularActions';
import { useGameStore } from '../store/gameStore';
import { ConfirmActionModal } from './ConfirmActionModal';

export function RoomInspectorCard() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const selectedRoomId = useGameStore((s) => s.selectedModularRoomId);
  const settlement = useGameStore((s) => s.settlement);
  const selectModularRoom = useGameStore((s) => s.selectModularRoom);
  const upgradeRoomToStone = useGameStore((s) => s.upgradeRoomToStone);

  if (!selectedRoomId) return null;
  const room = settlement.modularRooms?.find((r) => r.id === selectedRoomId);
  if (!room) return null;

  const typeMeta = ROOM_TYPE_META[room.roomType];
  const qualityMeta = ROOM_QUALITY_META[room.quality];

  const coords: { x: number; y: number }[] = [];
  for (const k of room.tileKeys) {
    const comma = k.indexOf(',');
    const x = Number(k.slice(0, comma));
    const y = Number(k.slice(comma + 1));
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        coords.push({ x: x + dx, y: y + dy });
      }
    }
  }
  const upgradePreview = previewUpgradeToStoneCost(settlement, coords);
  const furnitureEntries = Object.entries(room.furnitureCounts) as [ModularFurnitureId, number][];

  return (
    <aside
      className="fixed bottom-16 left-2 sm:left-4 z-30 pointer-events-auto w-[calc(100vw-16px)] max-w-xs surface-oak p-3 space-y-2"
      data-testid="room-inspector-card"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-[#f4dfb6]">{room.name}</h3>
          <div className="text-[11px] text-[#cbb893]">
            {typeMeta.label} · {qualityMeta.label} · <span className="font-mono-num">{room.areaSqM} м²</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => selectModularRoom(null)}
          aria-label="Закрыть карточку комнаты"
          className="btn-iron-carved min-w-[28px] min-h-[28px] flex items-center justify-center text-sm cursor-pointer"
        >
          ×
        </button>
      </div>

      <div className="inset-slot p-2 text-[11px] text-[#dfd0b2] space-y-1">
        {room.housingCapacity > 0 && <div>• Спальных мест: +{room.housingCapacity}</div>}
        {room.firewoodSavePct > 0 && <div>• Теплоизоляция: −{room.firewoodSavePct}% дров</div>}
        {room.moodBonus > 0 && <div>• Уют и настрой: +{room.moodBonus}</div>}
        {room.hasCellarBonus && <div>• Погреб: снижает порчу мяса</div>}
        {room.hasForgeBonus && <div>• Кузнечный горн: бонус к ковке</div>}
        {room.pietyBonus > 0 && <div>• Капелла: +{room.pietyBonus} Благочестия</div>}
      </div>

      {furnitureEntries.length > 0 && (
        <div className="text-[10.5px] text-[#cbb893]">
          Мебель:{' '}
          {furnitureEntries.map(([id, cnt]) => `${MODULAR_FURNITURE[id].name} (${cnt})`).join(', ')}
        </div>
      )}

      {notice && <div className="text-[11px] text-[#f08b78]">{notice}</div>}

      <button
        type="button"
        disabled={upgradePreview.count === 0}
        data-testid="room-upgrade-stone-btn"
        onClick={() => setConfirmOpen(true)}
        className="btn-heraldic w-full py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
      >
        {upgradePreview.count > 0
          ? `Переложить в камень (${upgradePreview.cost.stone} кг кам., ${upgradePreview.cost.clay} кг гл.)`
          : 'Уже из камня и черепицы'}
      </button>

      <ConfirmActionModal
        open={confirmOpen}
        title="Переложить комнату в камень"
        lines={[
          `Заменить деревянные стены, полы и кровлю комнаты «${room.name}» без выселения жителей?`,
          `Камень: ${upgradePreview.cost.stone} кг · Глина: ${upgradePreview.cost.clay} кг`,
        ]}
        confirmLabel="Переложить"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          const res = upgradeRoomToStone(room.id);
          setNotice(res.ok ? null : (res.reason ?? 'Недостаточно ресурсов'));
        }}
      />
    </aside>
  );
}
