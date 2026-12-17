import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import { getEffectiveFootprint } from '../sim/buildingPlacement';
import { hasEnoughResources, validateBuildingPlacement } from '../sim/buildingSystem';
import type { WorldMap } from '../sim/mapGen';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import type { BuildPlacementState } from '../store/gameStore';
import { drawCottage, drawLanghaus, drawSpeicher } from './buildingPainters';
import { drawGate, drawHearthShrine, drawPalisade, drawSmithy, drawWell, drawWoodchopper } from './civicBuildingPainters';
import { drawCellarSmokehouse, drawField, drawHunterCamp, drawWoodshed } from './economyBuildingPainters';
import { drawRiverPier, drawRiverPierGhostOverlay } from './pierPainter';
import { drawBarnBaseAndPaddock, drawBarnShedAndRoof } from './barnPainter';
import { drawPaddockLivestock } from './LivestockRenderer';
import { drawCharcoalPit, drawMill, drawTanneryWeaver } from './tier2BuildingPainters';
import { drawArmory, drawGarrisonHouse, drawMeadHall } from './tier3BuildingPainters';
import { drawKennel, drawWatchtower } from './defenseBuildingPainters';
import { drawBergfried, drawBreweryTavern, drawChurch, drawCustomsPost, drawRiverShipyard, drawStoneWall } from './tier4BuildingPainters';
import { drawCathedral, drawGuildPort, drawMint, drawPfalz } from './tier5BuildingPainters';
import { getSettlementReligion, isBuildingAllowedForReligion } from '../sim/religion';
import { drawChapel, drawSacredGrove } from './religionBuildingPainters';
import { drawStable } from './stablePainter';
import { drawSpriteOrFallback } from './spriteLoader';

const ROOF_REVEAL_ZOOM = 1.25;
const ROOF_TRANSLUCENT_ALPHA = 0.16;
const ROOF_LERP_SPEED = 7.5;

export class BuildingRenderer {
  private readonly roofAlphas = new Map<string, number>();

  public updateRoofAlphas(
    dt: number,
    buildings: readonly BuildingInstance[],
    zoom: number,
    selectedBuildingId: string | null,
  ): boolean {
    let animating = false;
    const step = Math.min(1, dt * ROOF_LERP_SPEED);

    for (const b of buildings) {
      if (b.status !== 'completed' || !BUILDINGS_CONFIG[b.typeId].hasRoof) continue;
      const shouldReveal = zoom >= ROOF_REVEAL_ZOOM || b.id === selectedBuildingId;
      const target = shouldReveal ? ROOF_TRANSLUCENT_ALPHA : 1.0;
      const current = this.roofAlphas.get(b.id) ?? target;

      if (Math.abs(target - current) <= 0.012) {
        this.roofAlphas.set(b.id, target);
      } else {
        this.roofAlphas.set(b.id, current + (target - current) * step);
        animating = true;
      }
    }
    if (this.roofAlphas.size > buildings.length) {
      const liveIds = new Set(buildings.map((b) => b.id));
      for (const id of this.roofAlphas.keys()) {
        if (!liveIds.has(id)) this.roofAlphas.delete(id);
      }
    }
    return animating;
  }

  public getRoofAlphas(): ReadonlyMap<string, number> {
    return this.roofAlphas;
  }

  public hasAnimatedBuilding(buildings: readonly BuildingInstance[]): boolean {
    for (const b of buildings) {
      if (b.status === 'under_construction') return true;
      if (
        b.typeId === 'cellar_smokehouse' || b.typeId === 'hearth_shrine' ||
        b.typeId === 'mill' || b.typeId === 'charcoal_pit' || b.typeId === 'brewery_tavern' ||
        b.typeId === 'armory' || b.typeId === 'garrison_house' || b.typeId === 'mead_hall' || b.typeId === 'mint' ||
        b.typeId === 'chapel' || b.typeId === 'sacred_grove' || b.typeId === 'river_pier' ||
        b.typeId === 'river_shipyard' || b.typeId === 'guild_port'
      ) return true;
      if ((this.roofAlphas.get(b.id) ?? 1) < 0.92) return true;
    }
    return false;
  }

  public drawBuildings(
    ctx: CanvasRenderingContext2D,
    map: WorldMap,
    settlement: SettlementState,
    season: SeasonId,
    selectedBuildingId: string | null,
    elapsedSec: number,
    simTimeSec: number,
    zoom: number,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
  ): void {
    const fortTileKeys = new Set<string>();
    for (const b of settlement.buildings) {
      if (b.status !== 'completed') continue;
      if (b.typeId === 'palisade' || b.typeId === 'gate' || b.typeId === 'stone_wall') {
        for (let dy = 0; dy < b.height; dy += 1) {
          for (let dx = 0; dx < b.width; dx += 1) {
            fortTileKeys.add(`${b.x + dx},${b.y + dy}`);
          }
        }
      }
    }

    for (const b of settlement.buildings) {
      if (
        b.x + b.width < minTx - 1 ||
        b.x > maxTx + 1 ||
        b.y + b.height < minTy - 1 ||
        b.y > maxTy + 1
      ) {
        continue;
      }

      if (b.status === 'under_construction') {
        this.drawConstructionSite(ctx, b, zoom);
      } else {
        const roofAlpha = this.roofAlphas.get(b.id) ?? 1;
        this.drawCompletedBuilding(ctx, b, map, settlement, roofAlpha, season, elapsedSec, simTimeSec, fortTileKeys);
      }

      if (b.id === selectedBuildingId) {
        this.drawSelectionBrackets(ctx, b, zoom);
      }
    }
  }

  public drawPlacementGhost(
    ctx: CanvasRenderingContext2D,
    map: WorldMap,
    settlement: SettlementState,
    placement: BuildPlacementState,
    zoom: number,
    elapsedSec: number,
  ): void {
    if (!placement.typeId || !placement.anchorTile) {
      return;
    }
    const cfg = BUILDINGS_CONFIG[placement.typeId];
    const { x: tx, y: ty } = placement.anchorTile;
    const opts = {
      orientation: placement.orientation,
      fieldSize: placement.typeId === 'field' ? { width: placement.fieldWidth, height: placement.fieldHeight } : undefined,
    };
    const fp = getEffectiveFootprint(placement.typeId, opts.orientation, opts.fieldSize);
    const check = validateBuildingPlacement(map, settlement.buildings, placement.typeId, tx, ty, opts);
    const affordable = hasEnoughResources(settlement.resources, cfg.cost).ok;
    const tierUnlocked = cfg.tier <= settlement.settlementTier;
    const relAllowed = isBuildingAllowedForReligion(placement.typeId, getSettlementReligion(settlement)).ok;
    const isOk = check.valid && affordable && tierUnlocked && relAllowed;

    const px = tx * TILE_SIZE;
    const py = ty * TILE_SIZE;
    const pw = fp.width * TILE_SIZE;
    const ph = fp.height * TILE_SIZE;

    ctx.save();
    ctx.fillStyle = isOk ? 'rgba(98, 186, 88, 0.34)' : 'rgba(214, 74, 64, 0.40)';
    ctx.fillRect(px, py, pw, ph);

    if (placement.typeId === 'river_pier' || placement.typeId === 'river_shipyard' || placement.typeId === 'guild_port') {
      drawRiverPierGhostOverlay(ctx, map, tx, ty, fp.width, fp.height, isOk);
    }

    ctx.strokeStyle = isOk ? 'rgba(182, 240, 168, 0.42)' : 'rgba(255, 168, 160, 0.42)';
    ctx.lineWidth = 1 / zoom;
    ctx.beginPath();
    for (let dx = 1; dx < fp.width; dx += 1) {
      ctx.moveTo(px + dx * TILE_SIZE, py);
      ctx.lineTo(px + dx * TILE_SIZE, py + ph);
    }
    for (let dy = 1; dy < fp.height; dy += 1) {
      ctx.moveTo(px, py + dy * TILE_SIZE);
      ctx.lineTo(px + pw, py + dy * TILE_SIZE);
    }
    ctx.stroke();

    const pulse = placement.pinned ? 0.78 + Math.sin(elapsedSec * 7) * 0.22 : 1;
    ctx.strokeStyle = isOk
      ? `rgba(196, 252, 168, ${pulse.toFixed(2)})`
      : `rgba(255, 132, 120, ${pulse.toFixed(2)})`;
    ctx.lineWidth = Math.max(2, (placement.pinned ? 3 : 2.2) / zoom);
    ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    ctx.restore();
  }

  private drawCompletedBuilding(
    ctx: CanvasRenderingContext2D, b: BuildingInstance, map: WorldMap, settlement: SettlementState,
    roofAlpha: number, season: SeasonId, elapsedSec: number, simTimeSec: number, fortTileKeys: ReadonlySet<string>,
  ): void {
    const cfg = BUILDINGS_CONFIG[b.typeId];
    const rotated =
      b.orientation === 'vertical' && cfg.width !== cfg.height &&
      b.typeId !== 'river_pier' && b.typeId !== 'river_shipyard' && b.typeId !== 'guild_port';
    const drewPng = drawSpriteOrFallback(
      ctx, `building:${b.typeId}`,
      b.x * TILE_SIZE, b.y * TILE_SIZE, b.width * TILE_SIZE, b.height * TILE_SIZE,
      () => this.drawProceduralBuilding(ctx, b, map, settlement, roofAlpha, season, elapsedSec, simTimeSec, fortTileKeys, rotated),
      { orientation: rotated ? 'vertical' : 'horizontal', alpha: cfg.hasRoof ? Math.max(0.35, roofAlpha) : 1 },
    );
    if (drewPng && b.typeId === 'barn') {
      drawPaddockLivestock(ctx, b, settlement, simTimeSec);
    }
  }

  private drawProceduralBuilding(
    ctx: CanvasRenderingContext2D, b: BuildingInstance, map: WorldMap, settlement: SettlementState,
    roofAlpha: number, season: SeasonId, elapsedSec: number, simTimeSec: number,
    fortTileKeys: ReadonlySet<string>, rotated: boolean,
  ): void {
    if (b.typeId === 'watchtower') { drawWatchtower(ctx, b, settlement, season); return; }
    if (b.typeId === 'bergfried') { drawBergfried(ctx, b, settlement, season); return; }
    if (b.typeId === 'kennel') { drawKennel(ctx, b, settlement, season, simTimeSec); return; }
    if (b.typeId === 'field') { drawField(ctx, b, season, settlement.fieldPlots[b.id]); return; }
    const cfg = BUILDINGS_CONFIG[b.typeId];
    const paintB: BuildingInstance = rotated ? { ...b, x: 0, y: 0, width: cfg.width, height: cfg.height } : b;
    if (rotated) {
      ctx.save();
      ctx.translate((b.x + b.width * 0.5) * TILE_SIZE, (b.y + b.height * 0.5) * TILE_SIZE);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-cfg.width * 0.5 * TILE_SIZE, -cfg.height * 0.5 * TILE_SIZE);
    }
    switch (b.typeId) {
      case 'langhaus': drawLanghaus(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'cottage': drawCottage(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'speicher': drawSpeicher(ctx, paintB, settlement, roofAlpha, season); break;
      case 'cellar_smokehouse': drawCellarSmokehouse(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'woodshed': drawWoodshed(ctx, paintB, roofAlpha, season); break;
      case 'river_pier': drawRiverPier(ctx, paintB, map, settlement, season, elapsedSec); break;
      case 'hunter_camp': drawHunterCamp(ctx, paintB, roofAlpha, season); break;
      case 'woodchopper': drawWoodchopper(ctx, paintB, season); break;
      case 'well': drawWell(ctx, paintB, season); break;
      case 'smithy': drawSmithy(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'palisade': drawPalisade(ctx, paintB, fortTileKeys); break;
      case 'gate': drawGate(ctx, paintB); break;
      case 'hearth_shrine': drawHearthShrine(ctx, paintB, season, elapsedSec); break;
      case 'mill': drawMill(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'charcoal_pit': drawCharcoalPit(ctx, paintB, season, elapsedSec); break;
      case 'tannery_weaver': drawTanneryWeaver(ctx, paintB, roofAlpha, season); break;
      case 'barn':
        drawBarnBaseAndPaddock(ctx, paintB, season, simTimeSec);
        drawPaddockLivestock(ctx, paintB, settlement, simTimeSec);
        drawBarnShedAndRoof(ctx, paintB, settlement, roofAlpha, season);
        break;
      case 'armory': drawArmory(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'garrison_house': drawGarrisonHouse(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'mead_hall': drawMeadHall(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'stable': drawStable(ctx, paintB, settlement, roofAlpha, season, simTimeSec); break;
      case 'brewery_tavern': drawBreweryTavern(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'church': drawChurch(ctx, paintB, roofAlpha, season); break;
      case 'stone_wall': drawStoneWall(ctx, paintB, fortTileKeys, season); break;
      case 'customs_post': drawCustomsPost(ctx, paintB, roofAlpha, season); break;
      case 'river_shipyard': drawRiverShipyard(ctx, paintB, map, settlement, season, elapsedSec); break;
      case 'pfalz': drawPfalz(ctx, paintB, roofAlpha, season); break;
      case 'cathedral': drawCathedral(ctx, paintB, roofAlpha, season); break;
      case 'mint': drawMint(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'guild_port': drawGuildPort(ctx, paintB, map, settlement, season, elapsedSec); break;
      case 'chapel': drawChapel(ctx, paintB, roofAlpha, season, elapsedSec); break;
      case 'sacred_grove': drawSacredGrove(ctx, paintB, season, elapsedSec); break;
    }
    if (rotated) ctx.restore();
  }

  private drawConstructionSite(
    ctx: CanvasRenderingContext2D,
    b: BuildingInstance,
    zoom: number,
  ): void {
    const x = b.x * TILE_SIZE + 3;
    const y = b.y * TILE_SIZE + 3;
    const w = b.width * TILE_SIZE - 6;
    const h = b.height * TILE_SIZE - 6;

    // Cleared earth foundation
    ctx.fillStyle = 'rgba(92, 72, 48, 0.72)';
    ctx.fillRect(x, y, w, h);

    // Builder's string rope perimeter
    ctx.save();
    ctx.strokeStyle = '#d9c69e';
    ctx.lineWidth = Math.max(1, 1.4 / zoom);
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.restore();

    // Wooden corner stakes
    ctx.fillStyle = '#4e331c';
    for (const [sx, sy] of [
      [x + 2, y + 2],
      [x + w - 2, y + 2],
      [x + 2, y + h - 2],
      [x + w - 2, y + h - 2],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Timber planks & stone piles appearing as construction progresses
    const plankCount = Math.max(2, Math.ceil(b.progress * 5));
    ctx.fillStyle = '#a87d4b';
    ctx.strokeStyle = '#47301a';
    ctx.lineWidth = 1;
    for (let i = 0; i < plankCount; i += 1) {
      const px = x + 6 + (i % 3) * Math.min(20, (w - 14) / 3);
      const py = y + 7 + Math.floor(i / 3) * Math.min(14, (h - 16) / 2);
      const pw = Math.min(18, w - 12);
      ctx.fillRect(px, py, pw, 5);
      ctx.strokeRect(px, py, pw, 5);
    }

    // Compact construction progress bar
    const barW = Math.max(22, w - 8);
    const barH = Math.max(4, 5 / Math.sqrt(zoom));
    const bx = x + (w - barW) * 0.5;
    const by = y + h - barH - 3;
    ctx.fillStyle = 'rgba(20, 15, 10, 0.85)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.fillStyle = '#d9a448';
    ctx.fillRect(bx, by, barW * Math.max(0.05, b.progress), barH);
  }

  private drawSelectionBrackets(
    ctx: CanvasRenderingContext2D,
    b: BuildingInstance,
    zoom: number,
  ): void {
    const x = b.x * TILE_SIZE - 2;
    const y = b.y * TILE_SIZE - 2;
    const w = b.width * TILE_SIZE + 4;
    const h = b.height * TILE_SIZE + 4;
    const arm = Math.min(18, 14 / Math.sqrt(zoom));

    ctx.save();
    ctx.strokeStyle = '#f0c46c';
    ctx.lineWidth = Math.max(2, 2.6 / zoom);
    ctx.beginPath();
    ctx.moveTo(x, y + arm); ctx.lineTo(x, y); ctx.lineTo(x + arm, y);
    ctx.moveTo(x + w - arm, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + arm);
    ctx.moveTo(x + w, y + h - arm); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - arm, y + h);
    ctx.moveTo(x + arm, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - arm);
    ctx.stroke();
    ctx.restore();
  }
}
