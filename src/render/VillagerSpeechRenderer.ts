import type { SeasonId, SimSpeed } from '../data/worldConfig';
import { TILE_SIZE } from '../data/worldConfig';
import { getWeather } from '../sim/disasterTypes';
import type { SettlementState } from '../sim/settlement';
import { pickVillagerBark } from '../sim/villagerSpeech';

interface ActiveBark {
  readonly villagerId: string;
  readonly text: string;
  readonly startedAt: number;
}

const activeBarks: ActiveBark[] = [];
let lastSampleSec = 0;

export function drawVillagerSpeechBarks(
  ctx: CanvasRenderingContext2D,
  settlement: SettlementState,
  season: SeasonId,
  zoom: number,
  speed: SimSpeed,
  elapsedSec: number,
  enabled: boolean,
): void {
  if (!enabled || zoom < 1.15 || (speed !== 1 && speed !== 2)) return;

  // Prune expired (> 4.8s)
  for (let i = activeBarks.length - 1; i >= 0; i -= 1) {
    if (elapsedSec - activeBarks[i]!.startedAt > 4.8) activeBarks.splice(i, 1);
  }

  if (activeBarks.length < 3 && elapsedSec - lastSampleSec > 2.2 && settlement.villagers.length > 0) {
    lastSampleSec = elapsedSec;
    const weather = getWeather(settlement);
    const idx = Math.floor(elapsedSec * 7) % settlement.villagers.length;
    const v = settlement.villagers[idx]!;
    if (!v.isIndoors && !activeBarks.some((b) => b.villagerId === v.id)) {
      const text = pickVillagerBark(v, settlement, weather, season);
      if (text) activeBarks.push({ villagerId: v.id, text, startedAt: elapsedSec });
    }
  }

  if (activeBarks.length === 0) return;

  ctx.save();
  ctx.font = '10px "PT Serif", Georgia, serif';
  for (const bark of activeBarks) {
    const v = settlement.villagers.find((x) => x.id === bark.villagerId);
    if (!v || v.isIndoors) continue;
    const age = elapsedSec - bark.startedAt;
    const alpha = age < 0.4 ? age / 0.4 : age > 3.8 ? Math.max(0, (4.8 - age) / 1.0) : 1;
    if (alpha <= 0.02) continue;

    const px = v.x * TILE_SIZE;
    const py = v.y * TILE_SIZE - 28;
    const textW = Math.min(180, ctx.measureText(bark.text).width + 12);
    const boxX = px - textW / 2;
    const boxY = py - 18;

    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = '#eadbc0';
    ctx.strokeStyle = '#6f5536';
    ctx.lineWidth = 1;
    ctx.fillRect(boxX, boxY, textW, 17);
    ctx.strokeRect(boxX, boxY, textW, 17);

    ctx.fillStyle = '#2a1c12';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bark.text, px, boxY + 9, textW - 8);
  }
  ctx.restore();
}
