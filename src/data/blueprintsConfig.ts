import {
  MODULAR_FLOORS,
  MODULAR_FURNITURE,
  MODULAR_ROOFS,
  MODULAR_WALLS,
  type ModularCost,
  type ModularFloorId,
  type ModularFurnitureId,
  type ModularRoofId,
  type ModularWallId,
} from './modularBuildConfig';

export type BlueprintId = 'cottage_7x5' | 'langhaus_10x6' | 'smithy_6x5' | 'advisor_6x6' | 'pfalz_core_14x10';

export interface BlueprintTileSpec {
  readonly dx: number;
  readonly dy: number;
  readonly wall?: ModularWallId;
  readonly floor?: ModularFloorId;
  readonly roof?: ModularRoofId;
  readonly furniture?: ModularFurnitureId;
}

export interface BlueprintConfig {
  readonly id: BlueprintId;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly minTier?: 1 | 2 | 3 | 4 | 5;
  readonly description: string;
  readonly tiles: readonly BlueprintTileSpec[];
}

function buildPfalzCoreBlueprint(): BlueprintTileSpec[] {
  const w = 14;
  const h = 10;
  const splitX = 8;
  const furnMap = new Map<string, { id: ModularFurnitureId; floorOverride?: ModularFloorId }>([
    ['4,2', { id: 'throne_hochsitz', floorOverride: 'rug' }],
    ['3,4', { id: 'table_bench', floorOverride: 'rug' }],
    ['5,4', { id: 'table_bench', floorOverride: 'rug' }],
    ['4,6', { id: 'hearth' }],
    ['2,2', { id: 'hearth' }],
    ['11,2', { id: 'carved_bed', floorOverride: 'rug' }],
    ['12,2', { id: 'chest' }],
    ['10,5', { id: 'hearth' }],
    ['11,5', { id: 'table_bench', floorOverride: 'rug' }],
  ]);
  const out: BlueprintTileSpec[] = [];
  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) {
      const onRim = dx === 0 || dy === 0 || dx === w - 1 || dy === h - 1;
      const isMainDoor = dy === h - 1 && dx === 4;
      const isInnerWall = dx === splitX && dy > 0 && dy < h - 1;
      const isInnerDoor = dx === splitX && dy === 5;
      if (onRim) {
        out.push({ dx, dy, wall: isMainDoor ? 'door_iron' : 'stone', floor: 'stone_slab', roof: 'tile' });
      } else if (isInnerWall) {
        out.push({ dx, dy, wall: isInnerDoor ? 'door_iron' : 'stone', floor: 'stone_slab', roof: 'tile' });
      } else {
        const f = furnMap.get(`${dx},${dy}`);
        out.push({ dx, dy, floor: f?.floorOverride ?? 'stone_slab', roof: 'tile', ...(f ? { furniture: f.id } : {}) });
      }
    }
  }
  return out;
}

function buildRectBlueprint(
  w: number,
  h: number,
  wall: ModularWallId,
  door: ModularWallId,
  floor: ModularFloorId,
  roof: ModularRoofId,
  furnitureList: readonly { dx: number; dy: number; id: ModularFurnitureId; floorOverride?: ModularFloorId }[],
): BlueprintTileSpec[] {
  const furnMap = new Map<string, { id: ModularFurnitureId; floorOverride?: ModularFloorId }>();
  for (const f of furnitureList) furnMap.set(`${f.dx},${f.dy}`, { id: f.id, floorOverride: f.floorOverride });
  const doorX = Math.floor(w / 2);
  const out: BlueprintTileSpec[] = [];

  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) {
      const onRim = dx === 0 || dy === 0 || dx === w - 1 || dy === h - 1;
      const isDoor = dy === h - 1 && dx === doorX;
      if (onRim) {
        out.push({ dx, dy, wall: isDoor ? door : wall, floor, roof });
      } else {
        const f = furnMap.get(`${dx},${dy}`);
        out.push({ dx, dy, floor: f?.floorOverride ?? floor, roof, ...(f ? { furniture: f.id } : {}) });
      }
    }
  }
  return out;
}

export const BLUEPRINTS_CONFIG: Record<BlueprintId, BlueprintConfig> = {
  cottage_7x5: {
    id: 'cottage_7x5',
    name: 'Крестьянская изба 7×5',
    width: 7,
    height: 5,
    description: 'Жилая изба: плетнёвые стены, очаг с котлом, 3 лежанки и дубовый стол.',
    tiles: buildRectBlueprint(7, 5, 'wattle', 'door_wood', 'packed_earth', 'thatch', [
      { dx: 1, dy: 1, id: 'straw_bed' },
      { dx: 2, dy: 1, id: 'straw_bed' },
      { dx: 1, dy: 3, id: 'straw_bed' },
      { dx: 4, dy: 2, id: 'hearth' },
      { dx: 5, dy: 2, id: 'table_bench' },
    ]),
  },
  langhaus_10x6: {
    id: 'langhaus_10x6',
    name: 'Саксонский Langhaus 10×6',
    width: 10,
    height: 6,
    description: 'Длинный дом на 6 мест: сруб, дощатый пол, очаг, 6 лежанок, сундук и бочки.',
    tiles: buildRectBlueprint(10, 6, 'log', 'door_wood', 'timber', 'shingle', [
      { dx: 1, dy: 1, id: 'straw_bed' },
      { dx: 2, dy: 1, id: 'straw_bed' },
      { dx: 3, dy: 1, id: 'straw_bed' },
      { dx: 1, dy: 4, id: 'straw_bed' },
      { dx: 2, dy: 4, id: 'straw_bed' },
      { dx: 3, dy: 4, id: 'straw_bed' },
      { dx: 4, dy: 2, id: 'hearth' },
      { dx: 5, dy: 2, id: 'table_bench' },
      { dx: 7, dy: 1, id: 'chest' },
      { dx: 8, dy: 1, id: 'barrel_rack' },
    ]),
  },
  smithy_6x5: {
    id: 'smithy_6x5',
    name: 'Малая кузница 6×5',
    width: 6,
    height: 5,
    description: 'Рабочая мастерская: сруб, каменные плиты пола, горн с наковальней и сундук.',
    tiles: buildRectBlueprint(6, 5, 'log', 'door_wood', 'stone_slab', 'shingle', [
      { dx: 2, dy: 2, id: 'anvil_forge' },
      { dx: 4, dy: 1, id: 'chest' },
    ]),
  },
  advisor_6x6: {
    id: 'advisor_6x6',
    name: 'Покои советника 6×6',
    width: 6,
    height: 6,
    description: 'Знатные покои: сруб, резная кровать, шкуры, сундук, стол и очаг.',
    tiles: buildRectBlueprint(6, 6, 'log', 'door_wood', 'timber', 'shingle', [
      { dx: 1, dy: 1, id: 'carved_bed', floorOverride: 'rug' },
      { dx: 4, dy: 1, id: 'chest' },
      { dx: 2, dy: 3, id: 'hearth' },
      { dx: 3, dy: 3, id: 'table_bench', floorOverride: 'rug' },
    ]),
  },
  pfalz_core_14x10: {
    id: 'pfalz_core_14x10',
    name: 'Ядро Пфальца 14×10',
    width: 14,
    height: 10,
    minTier: 3,
    description: 'Каменная резиденция (Тир 3+): Тронная палата с Hochsitz, очагами и смежные Личные покои.',
    tiles: buildPfalzCoreBlueprint(),
  },
};

export const BLUEPRINT_ORDER: readonly BlueprintId[] = [
  'cottage_7x5',
  'langhaus_10x6',
  'smithy_6x5',
  'advisor_6x6',
  'pfalz_core_14x10',
];

export function computeBlueprintCost(bp: BlueprintConfig): Required<ModularCost> {
  let logs = 0;
  let stone = 0;
  let clay = 0;
  let iron = 0;
  let hides = 0;
  let pfennigs = 0;

  const add = (c?: ModularCost) => {
    if (!c) return;
    logs += c.logs ?? 0;
    stone += c.stone ?? 0;
    clay += c.clay ?? 0;
    iron += c.iron ?? 0;
    hides += c.hides ?? 0;
    pfennigs += c.pfennigs ?? 0;
  };

  for (const t of bp.tiles) {
    if (t.wall) add(MODULAR_WALLS[t.wall].cost);
    if (t.floor) add(MODULAR_FLOORS[t.floor].cost);
    if (t.roof) add(MODULAR_ROOFS[t.roof].cost);
    if (t.furniture) add(MODULAR_FURNITURE[t.furniture].cost);
  }
  return { logs, stone, clay, iron, hides, pfennigs };
}
