import { BATTLEGROUND_PRESETS, EXPEDITION_BATTLE_MAP } from '../data/expeditionBattleConfig';
import type { ExpeditionBattleState } from '../sim/expeditionBattle';
import { drawSpriteOrFallback } from './spriteLoader';

export function renderExpeditionBattleCanvas(
  ctx: CanvasRenderingContext2D,
  battle: ExpeditionBattleState,
  canvasWidth: number,
  canvasHeight: number,
): void {
  const mapW = EXPEDITION_BATTLE_MAP.width;
  const mapH = EXPEDITION_BATTLE_MAP.height;
  const tileW = canvasWidth / mapW;
  const tileH = canvasHeight / mapH;
  const preset = BATTLEGROUND_PRESETS[battle.encounter.battlegroundKind];

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.fillStyle = preset.groundColor;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  for (let y = 0; y < mapH; y += 1) {
    for (let x = 0; x < mapW; x += 1) {
      const t = battle.tiles[y]?.[x];
      if (!t || t === 'grass') continue;
      if (t === 'forest') ctx.fillStyle = preset.accentColor;
      else if (t === 'water') ctx.fillStyle = '#2d5c73';
      else if (t === 'mud') ctx.fillStyle = '#6d5b42';
      else if (t === 'road') ctx.fillStyle = '#8b7557';
      else if (t === 'palisade') ctx.fillStyle = '#4e3722';
      ctx.fillRect(x * tileW, y * tileH, Math.ceil(tileW), Math.ceil(tileH));
      if (t === 'forest') {
        ctx.fillStyle = '#223319';
        ctx.beginPath();
        ctx.arc((x + 0.5) * tileW, (y + 0.5) * tileH, Math.min(tileW, tileH) * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Player rally point flag
  if (battle.playerRallyPoint) {
    const rx = battle.playerRallyPoint.x * tileW;
    const ry = battle.playerRallyPoint.y * tileH;
    ctx.strokeStyle = '#f2cf78';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx, ry - 14);
    ctx.stroke();
    ctx.fillStyle = '#c84b3c';
    ctx.fillRect(rx, ry - 14, 9, 6);
  }

  // Units
  for (const u of battle.units) {
    if (u.status === 'fled') continue;
    const ux = u.x * tileW;
    const uy = u.y * tileH;
    if (u.status === 'down') {
      ctx.fillStyle = 'rgba(40, 20, 15, 0.55)';
      ctx.beginPath();
      ctx.arc(ux, uy, 4, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    // Mounted Panzerreiter warhorse layer underneath rider
    if (u.isMounted) {
      drawSpriteOrFallback(ctx, 'animal:warhorse', ux - 11, uy - 5, 22, 16, () => {
        ctx.fillStyle = '#5a3a22';
        ctx.beginPath();
        ctx.ellipse(ux, uy + 3, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#24160c';
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }

    // Unit body dot
    ctx.fillStyle = u.side === 'player' ? (u.isMounted ? '#e8bd5a' : '#5ca8e6') : u.isNoble ? '#e06348' : '#b84234';
    ctx.beginPath();
    ctx.arc(ux, uy - (u.isMounted ? 3 : 0), u.isNoble ? 6.5 : 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = u.status === 'routed' ? '#ffffff' : '#140f0a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // HP bar
    const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    ctx.fillStyle = '#18120c';
    ctx.fillRect(ux - 7, uy - 12, 14, 3);
    ctx.fillStyle = u.side === 'player' ? '#70c45c' : '#de5b4b';
    ctx.fillRect(ux - 7, uy - 12, 14 * hpRatio, 3);
  }
}
