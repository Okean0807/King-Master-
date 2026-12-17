import {
  TERRAIN_TO_ID,
  TILE_SIZE,
  type SeasonId,
  type SeasonPalette,
} from '../data/worldConfig';
import type { WorldMap } from '../sim/mapGen';
import { hashCoords, hexToRgba, type Render2DContext } from './terrainBaker';
import { getWorldSprite } from './WorldArtAtlas';

export function paintFoliageAndRocks(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
  season: SeasonId,
): void {
  paintWoodlandUnderstory(ctx, map, palette);
  paintNaturalBoulders(ctx, map, palette);
  paintLivingForestCanopies(ctx, map, palette, season);
}

function paintWoodlandUnderstory(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
): void {
  // Soft circular mossy shade under each forest tree instead of dark square tile boxes
  const baseAlpha = palette.snowDust > 0 ? 0.48 : 0.58;
  for (let ty = 0; ty < map.height; ty += 1) {
    const row = ty * map.width;
    for (let tx = 0; tx < map.width; tx += 1) {
      if (map.tiles[row + tx] !== TERRAIN_TO_ID.forest) continue;
      const jx = (hashCoords(tx, ty, map.seed + 1011) - 0.5) * TILE_SIZE * 0.6;
      const jy = (hashCoords(tx, ty, map.seed + 1031) - 0.5) * TILE_SIZE * 0.6;
      const cx = (tx + 0.5) * TILE_SIZE + jx;
      const cy = (ty + 0.5) * TILE_SIZE + jy;
      const radius = TILE_SIZE * (1.05 + hashCoords(tx, ty, map.seed + 1051) * 0.45);

      const grad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
      grad.addColorStop(0, hexToRgba(palette.forestGround, baseAlpha));
      grad.addColorStop(0.55, hexToRgba(palette.forestGround, baseAlpha * 0.65));
      grad.addColorStop(1, hexToRgba(palette.forestGround, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawIrregularBoulder(
  ctx: Render2DContext,
  cx: number,
  cy: number,
  radius: number,
  seedHash: number,
  palette: SeasonPalette,
): void {
  const vertices = 7;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < vertices; i += 1) {
    const angle = (i / vertices) * Math.PI * 2 + seedHash * 2.1;
    const wobble = 0.72 + ((Math.sin(seedHash * 31 + i * 2.3) + 1) * 0.22);
    pts.push({
      x: cx + Math.cos(angle) * radius * wobble,
      y: cy + Math.sin(angle) * radius * wobble * 0.82,
    });
  }

  // Ground contact drop shadow offset bottom-right
  ctx.fillStyle = 'rgba(18, 16, 13, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx + radius * 0.26, cy + radius * 0.36, radius * 0.96, radius * 0.68, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Main shadowed rock body
  ctx.fillStyle = palette.stone[1];
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fill();

  // Mid-tone upper ridge
  ctx.fillStyle = palette.stone[0];
  ctx.beginPath();
  ctx.moveTo(pts[0].x * 0.78 + cx * 0.22 - 1, pts[0].y * 0.78 + cy * 0.22 - 1.5);
  for (let i = 1; i < 5; i += 1) {
    ctx.lineTo(pts[i].x * 0.82 + cx * 0.18 - 1, pts[i].y * 0.82 + cy * 0.18 - 1.5);
  }
  ctx.closePath();
  ctx.fill();

  // Sunlit top-left stone bevel or winter frost cap
  ctx.fillStyle = palette.stone[2];
  ctx.beginPath();
  ctx.ellipse(
    cx - radius * 0.22,
    cy - radius * 0.24,
    radius * 0.44,
    radius * 0.28,
    -0.45,
    0,
    Math.PI * 2,
  );
  ctx.fill();
}

function paintNaturalBoulders(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
): void {
  for (let ty = 0; ty < map.height; ty += 1) {
    const row = ty * map.width;
    for (let tx = 0; tx < map.width; tx += 1) {
      if (map.tiles[row + tx] !== TERRAIN_TO_ID.stone) continue;
      const hX = hashCoords(tx, ty, map.seed + 1117);
      const hY = hashCoords(tx, ty, map.seed + 1151);
      const hS = hashCoords(tx, ty, map.seed + 1187);

      const jitterX = (hX - 0.5) * 2 * (TILE_SIZE * 0.35);
      const jitterY = (hY - 0.5) * 2 * (TILE_SIZE * 0.35);
      const scale = 0.75 + hS * 0.6;
      const cx = (tx + 0.5) * TILE_SIZE + jitterX;
      const cy = (ty + 0.5) * TILE_SIZE + jitterY;

      // Soft stony gravel apron
      ctx.fillStyle = palette.snowDust > 0 ? 'rgba(130,142,150,0.32)' : 'rgba(96,92,82,0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 14 * scale, 10 * scale, hX * 2, 0, Math.PI * 2);
      ctx.fill();

      const boulderImg = getWorldSprite('prop-boulders');
      if (boulderImg) {
        const spSize = TILE_SIZE * 1.15 * (0.85 + hS * 0.35);
        ctx.fillStyle = 'rgba(18, 16, 13, 0.3)';
        ctx.beginPath();
        ctx.ellipse(cx + spSize * 0.08, cy + spSize * 0.14, spSize * 0.42, spSize * 0.28, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(cx, cy);
        if (hX > 0.5) ctx.scale(-1, 1);
        ctx.drawImage(boulderImg, -spSize * 0.5, -spSize * 0.5, spSize, spSize);
        ctx.restore();
        if (palette.snowDust > 0) {
          ctx.fillStyle = 'rgba(232, 242, 250, 0.4)';
          ctx.beginPath();
          ctx.ellipse(cx - spSize * 0.06, cy - spSize * 0.14, spSize * 0.26, spSize * 0.14, -0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      // Main boulder + 1-2 smaller companion rocks
      drawIrregularBoulder(ctx, cx, cy, 9.5 * scale, hS, palette);
      const satAngle = hX * Math.PI * 2;
      drawIrregularBoulder(
        ctx,
        cx + Math.cos(satAngle) * 9.5 * scale,
        cy + Math.sin(satAngle) * 7.5 * scale,
        4.6 * scale,
        hY,
        palette,
      );
      if (hS > 0.45) {
        const sat2 = satAngle + 2.3;
        drawIrregularBoulder(
          ctx,
          cx + Math.cos(sat2) * 8.5 * scale,
          cy + Math.sin(sat2) * 6.5 * scale,
          3.4 * scale,
          hX,
          palette,
        );
      }
    }
  }
}

function paintLivingForestCanopies(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
  season: SeasonId,
): void {
  const oakImg = getWorldSprite('tree-oak');
  const pineImg = getWorldSprite('tree-pine');

  // Painter's order (top to bottom) with +-35% jitter & 0.75-1.35x scale
  for (let ty = 0; ty < map.height; ty += 1) {
    const row = ty * map.width;
    for (let tx = 0; tx < map.width; tx += 1) {
      if (map.tiles[row + tx] !== TERRAIN_TO_ID.forest) continue;
      const hX = hashCoords(tx, ty, map.seed + 1301);
      const hY = hashCoords(tx, ty, map.seed + 1327);
      const hS = hashCoords(tx, ty, map.seed + 1361);
      const hV = hashCoords(tx, ty, map.seed + 1399);

      const jitterX = (hX - 0.5) * 2 * (TILE_SIZE * 0.35);
      const jitterY = (hY - 0.5) * 2 * (TILE_SIZE * 0.35);
      const cx = (tx + 0.5) * TILE_SIZE + jitterX;
      const cy = (ty + 0.5) * TILE_SIZE + jitterY;

      if (oakImg && pineImg) {
        const usePine = ty < map.height * 0.35 ? hV > 0.32 : hV > 0.65;
        const treeImg = usePine ? pineImg : oakImg;
        const drawSize = 44 * (0.85 + hS * 0.33);
        ctx.fillStyle = 'rgba(14, 18, 10, 0.28)';
        ctx.beginPath();
        ctx.ellipse(cx + drawSize * 0.12, cy + drawSize * 0.18, drawSize * 0.38, drawSize * 0.25, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(cx, cy - drawSize * 0.06);
        if (hX > 0.5) ctx.scale(-1, 1);
        ctx.drawImage(treeImg, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        ctx.restore();
        if (season === 'autumn' && !usePine) {
          ctx.fillStyle = 'rgba(186, 114, 34, 0.24)';
          ctx.beginPath();
          ctx.arc(cx, cy - drawSize * 0.08, drawSize * 0.34, 0, Math.PI * 2);
          ctx.fill();
        } else if (palette.snowDust > 0) {
          ctx.fillStyle = usePine ? 'rgba(232, 242, 250, 0.48)' : 'rgba(232, 242, 250, 0.36)';
          ctx.beginPath();
          ctx.ellipse(cx - drawSize * 0.04, cy - drawSize * 0.22, drawSize * 0.26, drawSize * 0.16, -0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      const scale = 0.75 + hS * 0.6;
      const baseR = 13.5 * scale;
      drawSingleTree(ctx, cx, cy, baseR, hV, palette);

      // Occasional secondary sapling/crown to create lush continuous canopy
      if (hV > 0.58) {
        const angle = hX * Math.PI * 2;
        drawSingleTree(
          ctx,
          cx + Math.cos(angle) * 9.5,
          cy + Math.sin(angle) * 7.5,
          baseR * 0.68,
          (hV + 0.37) % 1,
          palette,
        );
      }
    }
  }
}

function drawSingleTree(
  ctx: Render2DContext,
  cx: number,
  cy: number,
  r: number,
  v: number,
  palette: SeasonPalette,
): void {
  // 1. Soft directional shadow offset right-down
  ctx.fillStyle = 'rgba(14, 18, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.36, cy + r * 0.45, r * 0.98, r * 0.72, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // 2. Trunk stub peeking beneath crown
  ctx.fillStyle = palette.treeTrunk;
  ctx.fillRect(cx - r * 0.14, cy + r * 0.25, r * 0.28, r * 0.5);

  // 3. Base dark crown clusters (3 overlapping organic lobes)
  const baseIdx = Math.floor(v * 3) % 3;
  const midIdx = (baseIdx + 1) % 3;
  ctx.fillStyle = palette.treeCanopy[2];
  ctx.beginPath();
  ctx.arc(cx + r * 0.16, cy + r * 0.14, r * 0.86, 0, Math.PI * 2);
  ctx.arc(cx - r * 0.28, cy + r * 0.16, r * 0.74, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.36, cy - r * 0.08, r * 0.66, 0, Math.PI * 2);
  ctx.fill();

  // 4. Mid-tone leafy body
  ctx.fillStyle = palette.treeCanopy[baseIdx];
  ctx.beginPath();
  ctx.arc(cx - r * 0.05, cy - r * 0.05, r * 0.84, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.28, cy - r * 0.14, r * 0.58, 0, Math.PI * 2);
  ctx.arc(cx - r * 0.32, cy + r * 0.04, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // 5. Sunlit top-left crown highlight puffs
  ctx.fillStyle = palette.treeCanopy[midIdx];
  ctx.beginPath();
  ctx.arc(cx - r * 0.24, cy - r * 0.24, r * 0.52, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.06, cy - r * 0.32, r * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Subtle bright sunlit rim or winter snow blanket on top-left crown
  ctx.fillStyle =
    palette.snowDust > 0
      ? 'rgba(238, 246, 252, 0.78)'
      : 'rgba(235, 240, 198, 0.14)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.28, r * (palette.snowDust > 0 ? 0.54 : 0.34), 0, Math.PI * 2);
  ctx.fill();
}
