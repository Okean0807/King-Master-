import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import type { GlobalPriorityId, VillagerRoleId } from '../data/villagersConfig';
import { getTerrainAt, type TileCoord, type WorldMap } from './mapGen';
import type { BuildingInstance } from './settlement';

export interface WorldPoint {
  readonly x: number;
  readonly y: number;
}

export interface DestinationChoice {
  readonly target: WorldPoint;
  readonly activity: 'sleeping' | 'warming' | 'building' | 'working' | 'idle';
  readonly targetBuildingId: string | null;
  readonly label: string;
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export interface BlockedTileRect { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

export function isPointPassable(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  wx: number,
  wy: number,
  blockedRect?: BlockedTileRect | null,
): boolean {
  const tx = Math.floor(wx);
  const ty = Math.floor(wy);
  if (tx < 1 || ty < 1 || tx >= map.width - 1 || ty >= map.height - 1) return false;
  if (getTerrainAt(map, tx, ty) === 'river') return false;
  if (blockedRect && wx >= blockedRect.x && wx < blockedRect.x + blockedRect.width && wy >= blockedRect.y && wy < blockedRect.y + blockedRect.height) return false;
  for (const b of buildings) {
    if (b.typeId === 'palisade' && b.status === 'completed' && tx >= b.x && tx < b.x + b.width && ty >= b.y && ty < b.y + b.height) return false;
  }
  return true;
}

export function steerTowardPoint(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  stepDist: number,
  blockedRect?: BlockedTileRect | null,
): { x: number; y: number; moved: number; facing: 1 | -1 } {
  const dx = targetX - x;
  const dy = targetY - y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.06) {
    return { x: targetX, y: targetY, moved: dist, facing: dx >= 0 ? 1 : -1 };
  }

  const move = Math.min(dist, stepDist);
  const baseAngle = Math.atan2(dy, dx);
  const offsets = [0, 0.55, -0.55, 1.15, -1.15, 1.8, -1.8];

  for (const off of offsets) {
    const a = baseAngle + off;
    const nx = x + Math.cos(a) * move;
    const ny = y + Math.sin(a) * move;
    if (isPointPassable(map, buildings, nx, ny, blockedRect)) {
      return {
        x: nx,
        y: ny,
        moved: move,
        facing: Math.cos(a) >= -0.05 ? 1 : -1,
      };
    }
  }
  return { x, y, moved: 0, facing: dx >= 0 ? 1 : -1 };
}

export function isNearBuilding(
  x: number,
  y: number,
  b: BuildingInstance,
  marginTiles: number,
): boolean {
  const clampedX = Math.max(b.x, Math.min(b.x + b.width, x));
  const clampedY = Math.max(b.y, Math.min(b.y + b.height, y));
  return Math.hypot(x - clampedX, y - clampedY) <= marginTiles;
}

export function buildingWorkSpot(b: BuildingInstance, slotIdx: number): WorldPoint {
  if (b.typeId === 'langhaus' || b.typeId === 'garrison_house') {
    const col = slotIdx % 3;
    const row = Math.floor(slotIdx / 3) % 2;
    return {
      x: b.x + 0.94 + col * 1.8125,
      y: row === 0 ? b.y + 1.11 : b.y + b.height - 1.11,
    };
  }
  if (b.typeId === 'cottage') {
    const idx = slotIdx % 3;
    return idx < 2
      ? { x: b.x + 0.94 + idx * 1.8125, y: b.y + 1.11 }
      : { x: b.x + 0.94, y: b.y + b.height - 1.11 };
  }
  const sideAngle = ((slotIdx * 137) % 360) * (Math.PI / 180);
  const cx = b.x + b.width * 0.5;
  const cy = b.y + b.height * 0.5;
  if (b.status === 'under_construction') {
    return {
      x: cx + Math.cos(sideAngle) * (b.width * 0.5 + 0.35),
      y: cy + Math.sin(sideAngle) * (b.height * 0.5 + 0.35),
    };
  }
  if (b.typeId === 'river_pier') {
    return { x: b.x + 1.2, y: b.y + 0.8 + (slotIdx % 2) * 1.3 };
  }
  return {
    x: cx + Math.cos(sideAngle) * (b.width * 0.5 + 0.75),
    y: cy + Math.sin(sideAngle) * (b.height * 0.5 + 0.75),
  };
}

export function findNearestForestEdge(map: WorldMap, near: TileCoord, seed: number): WorldPoint {
  let best: WorldPoint | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  const step = 2;
  for (let ty = Math.max(2, near.y - 24); ty <= Math.min(map.height - 3, near.y + 24); ty += step) {
    for (let tx = Math.max(2, near.x - 24); tx <= Math.min(map.width - 3, near.x + 24); tx += step) {
      if (getTerrainAt(map, tx, ty) !== 'forest') continue;
      const jitter = ((tx * 7 + ty * 13 + seed * 17) % 9) * 3;
      const d = distSq(tx, ty, near.x, near.y) + jitter;
      if (d < bestDist) {
        bestDist = d;
        best = { x: tx + 0.5, y: ty + 0.5 };
      }
    }
  }
  return best ?? { x: near.x - 8, y: near.y - 6 };
}

function findNearestBuilding(
  buildings: readonly BuildingInstance[],
  x: number,
  y: number,
  predicate: (b: BuildingInstance) => boolean,
): BuildingInstance | null {
  let best: BuildingInstance | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const b of buildings) {
    if (!predicate(b)) continue;
    const d = distSq(x, y, b.x + b.width * 0.5, b.y + b.height * 0.5);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function chooseWorkDestination(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  role: VillagerRoleId,
  priority: GlobalPriorityId,
  x: number,
  y: number,
  slotIdx: number,
  hasActiveArmoryJob = false,
  isTileForbidden?: (tx: number, ty: number) => boolean,
): DestinationChoice {
  const isDryBuilding = (b: BuildingInstance) =>
    !isTileForbidden || !isTileForbidden(Math.floor(b.x + b.width * 0.5), Math.floor(b.y + b.height * 0.5));
  const ensureDry = (choice: DestinationChoice): DestinationChoice => {
    if (!isTileForbidden || !isTileForbidden(Math.floor(choice.target.x), Math.floor(choice.target.y))) {
      return choice;
    }
    const c = map.landmarks.clearingCenter;
    const angle = (slotIdx * 0.85) % (Math.PI * 2);
    return {
      target: { x: c.x + 0.5 + Math.cos(angle) * 2.4, y: c.y + 0.5 + Math.sin(angle) * 2.4 },
      activity: 'idle',
      targetBuildingId: null,
      label: 'Пережидает паводок на площади',
    };
  };

  const site = findNearestBuilding(buildings, x, y, (b) => b.status === 'under_construction' && isDryBuilding(b));
  const shouldBuild =
    site !== null &&
    (role === 'builder' ||
      role === 'laborer' ||
      priority === 'build_and_fields');

  if (shouldBuild && site) {
    return ensureDry({
      target: buildingWorkSpot(site, slotIdx),
      activity: 'building',
      targetBuildingId: site.id,
      label: `Строит: ${BUILDINGS_CONFIG[site.typeId].name}`,
    });
  }

  if (priority === 'firewood_survival' && role !== 'smith' && role !== 'fisher') {
    const wood = findNearestBuilding(
      buildings,
      x,
      y,
      (b) => b.status === 'completed' && (b.typeId === 'woodchopper' || b.typeId === 'woodshed'),
    );
    if (wood) {
      return {
        target: buildingWorkSpot(wood, slotIdx),
        activity: 'working',
        targetBuildingId: wood.id,
        label: 'Заготавливает дрова',
      };
    }
    return ensureDry({
      target: findNearestForestEdge(map, map.landmarks.clearingCenter, slotIdx),
      activity: 'working',
      targetBuildingId: null,
      label: 'Рубит дрова в лесу',
    });
  }

  if (priority === 'build_and_fields' || role === 'farmer') {
    const field = findNearestBuilding(
      buildings,
      x,
      y,
      (b) => b.status === 'completed' && b.typeId === 'field' && isDryBuilding(b),
    );
    if (field) {
      return ensureDry({
        target: {
          x: field.x + 0.8 + (slotIdx % 3) * 1.1,
          y: field.y + 0.8 + (Math.floor(slotIdx / 3) % 3) * 1.1,
        },
        activity: 'working',
        targetBuildingId: field.id,
        label: 'Работает в поле',
      });
    }
  }

  if (role === 'herder') {
    const barn = findNearestBuilding(buildings, x, y, (b) => b.status === 'completed' && b.typeId === 'barn');
    if (barn) {
      return { target: buildingWorkSpot(barn, slotIdx), activity: 'working', targetBuildingId: barn.id, label: 'Ухаживает за скотом в хлеву' };
    }
  }

  if (role === 'smith') {
    if (hasActiveArmoryJob) {
      const armory = findNearestBuilding(buildings, x, y, (b) => b.status === 'completed' && b.typeId === 'armory');
      if (armory) {
        return { target: buildingWorkSpot(armory, slotIdx), activity: 'working', targetBuildingId: armory.id, label: 'Куёт оружие в оружейной' };
      }
    }
    const smithy = findNearestBuilding(buildings, x, y, (b) => b.status === 'completed' && b.typeId === 'smithy');
    if (smithy) {
      return { target: buildingWorkSpot(smithy, slotIdx), activity: 'working', targetBuildingId: smithy.id, label: 'Работает в кузнице' };
    }
  }

  if (role === 'fisher') {
    const pier = findNearestBuilding(
      buildings,
      x,
      y,
      (b) => b.status === 'completed' && b.typeId === 'river_pier' && isDryBuilding(b),
    );
    if (pier) {
      return ensureDry({ target: buildingWorkSpot(pier, slotIdx), activity: 'working', targetBuildingId: pier.id, label: 'Рыбачит у пристани' });
    }
    const portX = map.landmarks.portSite.x - 0.3;
    const portY = map.landmarks.portSite.y + (slotIdx % 3) - 1;
    if (!isTileForbidden || !isTileForbidden(Math.floor(portX), Math.floor(portY))) {
      return { target: { x: portX, y: portY }, activity: 'working', targetBuildingId: null, label: 'Рыбачит на берегу' };
    }
  }

  if (role === 'woodcutter') {
    const chop = findNearestBuilding(buildings, x, y, (b) => b.status === 'completed' && (b.typeId === 'woodchopper' || b.typeId === 'woodshed') && isDryBuilding(b));
    if (chop) return ensureDry({ target: buildingWorkSpot(chop, slotIdx), activity: 'working', targetBuildingId: chop.id, label: 'Колет дрова' });
    return ensureDry({ target: findNearestForestEdge(map, map.landmarks.clearingCenter, slotIdx), activity: 'working', targetBuildingId: null, label: 'Валит лес' });
  }

  if (role === 'hunter') {
    const camp = findNearestBuilding(buildings, x, y, (b) => b.status === 'completed' && b.typeId === 'hunter_camp' && isDryBuilding(b));
    if (camp) return ensureDry({ target: buildingWorkSpot(camp, slotIdx), activity: 'working', targetBuildingId: camp.id, label: 'Осматривает тропы у стана' });
    return ensureDry({ target: findNearestForestEdge(map, map.landmarks.clearingCenter, slotIdx + 5), activity: 'working', targetBuildingId: null, label: 'Выслеживает дичь в бору' });
  }

  if (role === 'retainer') {
    const g = findNearestBuilding(buildings, x, y, (b) => b.status === 'completed' && b.typeId === 'garrison_house' && isDryBuilding(b));
    if (g) return ensureDry({ target: buildingWorkSpot(g, slotIdx), activity: 'idle', targetBuildingId: g.id, label: 'Патрулирует у Дома дружины' });
    const c = map.landmarks.clearingCenter;
    const angle = (slotIdx * 1.15) % (Math.PI * 2);
    return ensureDry({ target: { x: c.x + 0.5 + Math.cos(angle) * 3.1, y: c.y + 0.5 + Math.sin(angle) * 3.1 }, activity: 'idle', targetBuildingId: null, label: 'Патрулирует бург' });
  }

  if (role === 'priest') {
    const temple = findNearestBuilding(
      buildings,
      x,
      y,
      (b) => b.status === 'completed' && (b.typeId === 'chapel' || b.typeId === 'church' || b.typeId === 'cathedral' || b.typeId === 'sacred_grove') && isDryBuilding(b),
    );
    if (temple) {
      return ensureDry({
        target: buildingWorkSpot(temple, slotIdx),
        activity: 'working',
        targetBuildingId: temple.id,
        label: temple.typeId === 'sacred_grove' ? 'Совершает обряд в роще' : 'Служит в храме',
      });
    }
    const c = map.landmarks.clearingCenter;
    return ensureDry({ target: { x: c.x + 0.5, y: c.y + 0.5 }, activity: 'idle', targetBuildingId: null, label: 'Наставляет паству на площади' });
  }

  // Fallback for laborer, builder without sites, smith without smithy, farmer without field:
  const hub = findNearestBuilding(buildings, x, y, (b) => b.status === 'completed' && (b.typeId === 'speicher' || b.typeId === 'well' || b.typeId === 'hearth_shrine') && isDryBuilding(b));
  if (hub) {
    return ensureDry({ target: buildingWorkSpot(hub, slotIdx), activity: 'working', targetBuildingId: hub.id, label: role === 'builder' ? 'Готовит брёвна у амбара' : 'Помогает по хозяйству' });
  }
  const c = map.landmarks.clearingCenter;
  const angle = (slotIdx * 0.85) % (Math.PI * 2);
  return ensureDry({ target: { x: c.x + 0.5 + Math.cos(angle) * 2.4, y: c.y + 0.5 + Math.sin(angle) * 2.4 }, activity: 'idle', targetBuildingId: null, label: 'На деревенской площади' });
}
