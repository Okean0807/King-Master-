import type { SquadStanceId } from '../data/armyConfig';
import type { CourtSlice } from './courtActions';
import type { EspionageSlice } from './espionageActions';
import type { ReleaseSlice } from './releaseActions';
import { DEFAULT_BIOME_ID, type BiomeId } from '../data/biomesConfig';
import type { BuildingTypeId } from '../data/buildingsConfig';
import type { DisasterId, WeatherId } from '../data/disastersConfig';
import type { DogTypeId } from '../data/dogsConfig';
import type { MentorPathId } from '../data/dynastyConfig';
import type { EquipmentItemId, EquipmentSlot } from '../data/equipmentConfig';
import type { HistoricalEventId } from '../data/eventsConfig';
import type { LivestockSpeciesId } from '../data/livestockConfig';
import type { RaidTypeId } from '../data/raidsConfig';
import type { RareGoodId, TradeContractId } from '../data/deepTradeConfig';
import type { ReligionId, TitheModeId } from '../data/religionConfig';
import type { MerchantChannelId, TradeGoodId } from '../data/tradeConfig';
import type { BarterGiveId, BarterTakeId } from '../sim/deepTrade';
import type { PerkId } from '../data/traitsPerksConfig';
import type { GlobalPriorityId, VillagerRoleId } from '../data/villagersConfig';
import { DEFAULT_MAP_SEED, type HudMenuId, type SimSpeed } from '../data/worldConfig';
import { buildAllSettlementAlerts, type HudAlertItem } from '../sim/alerts';
import {
  FIELD_SIZE_BOUNDS,
  getEffectiveFootprint,
  type BuildingOrientation,
  type FieldDimensions,
} from '../sim/buildingPlacement';
import type { DevMerchantTarget } from '../sim/devTools';
import { SimulationEngine, type CalendarState } from '../sim/engine';
import { generateMap, type TileCoord, type WorldMap } from '../sim/mapGen';
import type { SettlementStartOptions, SettlementState } from '../sim/settlement';
import type { VassalGovernor, VassalTributeRate } from '../sim/vassals';
import type { EnvoyIntentId, ExpeditionModeId, WorldTradeBuyGood } from '../sim/worldTick';
import { clearSaveFromStorage, readSaveFromStorage } from './saveStorage';
import type { IntrigueSlice } from './intrigueActions';
import type { ModularActionsSlice } from './modularActionsSlice';
import type { SiegeFleetSlice } from './siegeFleetActions';

export type GamePhase = 'title' | 'playing';
export type HudAlert = HudAlertItem;
export type ActionResult = { ok: boolean; reason?: string };
export type StoreSet = (partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>)) => void;
export type StoreGet = () => GameStoreState;

export interface BuildPlacementState {
  readonly typeId: BuildingTypeId | null;
  readonly anchorTile: TileCoord | null;
  readonly pinned: boolean;
  readonly orientation: BuildingOrientation;
  readonly fieldWidth: number;
  readonly fieldHeight: number;
}

export interface GameStoreState extends EspionageSlice, CourtSlice, ReleaseSlice, SiegeFleetSlice, IntrigueSlice, ModularActionsSlice {
  readonly phase: GamePhase;
  readonly map: WorldMap;
  readonly mapSeed: number;
  readonly biomeId: BiomeId;
  readonly engine: SimulationEngine;
  readonly calendar: CalendarState;
  readonly settlement: SettlementState;
  readonly speed: SimSpeed;
  readonly zoom: number;
  readonly activeMenu: HudMenuId | null;
  readonly warehouseOpen: boolean;
  readonly settingsOpen: boolean;
  readonly newSettlementOpen: boolean;
  readonly dynastyOpen: boolean;
  readonly religionOpen: boolean;
  readonly familyTreeTargetId: string | null;
  readonly chronicleOpen: boolean;
  readonly worldMapOpen: boolean;
  readonly genieOpen: boolean;
  readonly devModeEnabled: boolean;
  readonly devPanelOpen: boolean;
  readonly instantBuild: boolean;
  readonly lastSavedAt: number | null;
  readonly restoredFromSave: boolean;
  readonly selectedTile: TileCoord | null;
  readonly selectedBuildingId: string | null;
  readonly selectedVillagerId: string | null;
  readonly buildPlacement: BuildPlacementState;
  readonly bannerPlacementSquadId: string | null;
  readonly bannerPlacementError: string | null;
  readonly alerts: readonly HudAlert[];
  readonly cameraActionSeq: number;
  readonly pendingZoomFactor: number | null;
  readonly pendingCenterTarget: TileCoord | null;

  startGame: () => void;
  setSpeed: (speed: SimSpeed) => void;
  togglePause: () => void;
  tickEngine: (dtSeconds: number) => void;
  syncZoom: (zoom: number) => void;
  requestZoomStep: (direction: 'in' | 'out') => void;
  consumeZoomStep: () => void;
  requestCenterOn: (tile: TileCoord) => void;
  consumeCenterTarget: () => void;
  toggleMenu: (menu: HudMenuId) => void;
  closeMenu: () => void;
  toggleWarehouse: () => void;
  closeWarehouse: () => void;
  toggleSettings: () => void;
  closeSettings: () => void;
  openNewSettlementModal: () => void;
  closeNewSettlementModal: () => void;
  openChronicleModal: () => void;
  closeChronicleModal: () => void;
  setGenieOpen: (open: boolean) => void;
  saveNow: () => boolean;
  startNewGame: () => void;
  foundNewSettlement: (biomeId: BiomeId, seed: number, startOrId?: string | SettlementStartOptions) => void;
  continueAfterVictory: () => void;
  selectTile: (tile: TileCoord | null) => void;
  selectBuilding: (buildingId: string | null) => void;
  selectVillager: (villagerId: string | null) => void;
  focusVillager: (villagerId: string) => void;
  setVillagerRole: (villagerId: string, role: VillagerRoleId) => ActionResult;
  setGlobalPriority: (priority: GlobalPriorityId) => void;
  toggleSeedReserveLocked: () => void;
  startBuildingPlacement: (typeId: BuildingTypeId) => void;
  setPlacementPreviewTile: (tile: TileCoord | null) => void;
  pinPlacementAtTile: (tile: TileCoord) => void;
  rotatePlacement: () => void;
  setPlacementFieldSize: (width: number, height: number) => void;
  jumpToValidPierSpot: () => void;
  confirmPlacement: () => boolean;
  cancelPlacement: () => void;
  cancelConstruction: (buildingId: string) => void;
  assignWatchtowerArcher: (buildingId: string, villagerId: string) => ActionResult;
  removeWatchtowerArcher: (buildingId: string, villagerId: string) => ActionResult;
  buyDog: (type: DogTypeId) => ActionResult;
  releaseDog: (dogId: string) => ActionResult;
  assignWarDogToSquad: (dogId: string, squadId: string | null) => ActionResult;
  executeTrade: (channel: MerchantChannelId, goodId: TradeGoodId, side: 'sell' | 'buy') => ActionResult;
  tradeEquipment: (channel: MerchantChannelId, itemId: EquipmentItemId, side: 'sell' | 'buy') => ActionResult;
  holdFeast: () => ActionResult;
  holdGreatFeast: () => ActionResult;
  upgradeToTier2: () => ActionResult;
  upgradeToTier3: () => ActionResult;
  upgradeToTier4: () => ActionResult;
  adoptPrimogenitur: () => ActionResult;
  buildRiverBoat: () => ActionResult;
  resolveHistoricalEvent: (choiceId: string) => ActionResult & { readonly summary?: string };
  promoteToMinisterial: (villagerId: string) => ActionResult;
  queueArmoryCraft: (itemId: EquipmentItemId) => ActionResult;
  cancelArmoryCraft: (queueIndex: number) => ActionResult;
  equipVillager: (villagerId: string, itemId: EquipmentItemId) => ActionResult;
  unequipVillager: (villagerId: string, slot: EquipmentSlot) => ActionResult;
  toggleFieldFallow: (buildingId: string) => void;
  slaughterLivestock: (species: LivestockSpeciesId) => ActionResult;
  tradeLivestock: (channel: MerchantChannelId, species: LivestockSpeciesId, side: 'buy' | 'sell') => ActionResult;
  toggleMilitia: () => ActionResult;
  promoteToRetainer: (villagerId: string, squadId?: string) => ActionResult;
  demoteFromRetainer: (villagerId: string, nextRole?: VillagerRoleId) => ActionResult;
  hireMercenary: (offerId: string, squadId?: string) => ActionResult;
  dismissMercenary: (villagerId: string) => ActionResult;
  assignToSquad: (villagerId: string, squadId: string | null) => ActionResult;
  setSquadStance: (squadId: string, stance: SquadStanceId) => ActionResult;
  startBannerPlacement: (squadId: string) => void;
  cancelBannerPlacement: () => void;
  placeSquadBanner: (wx: number, wy: number) => ActionResult;
  clearSquadBanner: (squadId: string) => ActionResult;
  setSquadBannerBearer: (squadId: string, villagerId: string) => ActionResult;
  triggerDevRaid: (type: RaidTypeId) => ActionResult;
  beginManualRaidBattle: () => ActionResult;
  resolveRaidAutoBattle: () => ActionResult;
  resolveRaidPrisoners: (action: 'ransom' | 'knecht') => ActionResult;
  dismissBattleReport: () => void;
  focusActiveRaid: () => void;
  openTradePanel: () => void;
  focusBuilding: (buildingId: string) => void;
  focusMerchant: (channel: MerchantChannelId) => void;
  setDevModeEnabled: (enabled: boolean) => void;
  toggleDevMode: () => void;
  toggleDevPanel: () => void;
  closeDevPanel: () => void;
  toggleInstantBuild: () => void;
  forceUnlockTier2: () => void;
  forceUnlockTier3: () => void;
  forceUnlockTier4: () => void;
  triggerDevHistoricalEvent: (eventId?: HistoricalEventId) => void;
  addDevEquipmentKit: () => void;
  assembleDevTestRetinue: () => void;
  finishAllConstructions: () => number;
  addPfennigs: (amount: number) => void;
  addBuildingResources: () => void;
  addSurvivalResources: () => void;
  refillVillagerNeeds: () => void;
  skipDays: (days: number) => void;
  jumpToNextSeason: () => void;
  spawnVillagers: (count: number) => void;
  spawnMerchant: (channel: DevMerchantTarget) => void;
  populateBarnTestHerd: () => { ok: boolean; added: number; reason?: string };
  addDevKennelDogs: () => { ok: boolean; added: number; reason?: string };
  stMartinsSlaughterOpen: boolean;
  openStMartinsSlaughter: () => void;
  closeStMartinsSlaughter: () => void;
  addHay: (amount: number) => void;
  jumpToStMartinsSlaughter: () => void;
  toggleDynastyModal: () => void;
  closeDynastyModal: () => void;
  searchMarriageCandidates: () => ActionResult;
  marryDynastyCandidate: (candidateId: string) => ActionResult;
  marryVillageCommoner: (villagerId: string) => ActionResult;
  assignDynastyMentor: (childId: string, path: MentorPathId) => ActionResult;
  sendDynastySonToClergy: (childId: string) => ActionResult;
  devAgeDynastyOneYear: () => void;
  devBirthDynastyHeir: () => void;
  devSimulateRulerDeath: () => void;
  toggleWorldMap: () => void;
  closeWorldMap: () => void;
  sendWorldTradeAgent: (targetNodeId: string, viaRiver: boolean, buyGood: WorldTradeBuyGood) => ActionResult;
  sendWorldEnvoy: (targetNodeId: string, intent: EnvoyIntentId) => ActionResult;
  sendWorldSpy: (targetNodeId: string) => ActionResult;
  sendWorldExpedition: (
    targetNodeId: string,
    squadId: string,
    mode: ExpeditionModeId,
    siegeLoadout?: readonly import('../data/siegeConfig').SiegeWeaponId[],
    viaRiver?: boolean,
  ) => ActionResult;
  devFinishWorldAgents: () => void;
  devRevealWorldIntel: () => void;
  upgradeToTier5: () => ActionResult;
  mintSilverCoins: () => ActionResult;
  vassalizeNodePeacefully: (nodeId: string) => ActionResult;
  assignVassalGovernor: (nodeId: string, governor: VassalGovernor | null) => ActionResult;
  setVassalTributeRate: (nodeId: string, rate: VassalTributeRate) => ActionResult;
  callVassalLevy: (nodeId: string) => ActionResult;
  forceUnlockTier5: () => void;
  addDevSilver: (amountKg?: number) => void;
  devVassalizeNearestVillage: () => ActionResult;
  devSetDayPhase: (target: 'day' | 'night') => void;
  devSetWeather: (weather: WeatherId) => void;
  devTriggerDisaster: (disasterId: DisasterId) => void;
  devShiftWeatherFrontToCapital: () => void;
  chooseVillagerPerk: (villagerId: string, perkId: PerkId) => ActionResult;
  triggerSquadCombatAbility: (squadId: string) => ActionResult;
  readonly openFamilyTree: (personId: string) => void;
  readonly closeFamilyTree: () => void;
  devGrantPerkPointsAll: () => void;
  devInflictFighterInjury: () => { ok: boolean; label: string };
  devTriggerDesertersArrival: () => void;
  devSocialMarriageAndBirth: () => void;
  devSocialInfidelityTest: () => void;
  buyStableHorse: (species: 'work_horse' | 'warhorse') => ActionResult;
  startWarhorseTraining: (animalId: string) => ActionResult;
  setPuppyTrainingTarget: (animalId: string, target: 'hunting' | 'war') => ActionResult;
  sellBreedingAnimal: (animalId: string, channel: MerchantChannelId | null) => ActionResult;
  slaughterAnimalById: (animalId: string) => ActionResult;
  devAddBreedingPairs: () => { ok: boolean; added: number; reason?: string };
  devBreedAndTrainSeason: () => void;
  devSwitchToDryHeath: () => void;
  toggleReligionModal: () => void;
  closeReligionModal: () => void;
  setTitheMode: (mode: TitheModeId) => ActionResult & { readonly summary?: string };
  performPaganSacrifice: () => ActionResult & { readonly summary?: string };
  convertSettlementReligion: (target: ReligionId) => ActionResult & { readonly summary?: string };
  donateToBishopric: (nodeId: string) => ActionResult & { readonly summary?: string };
  requestBishopAntiPaganAid: (nodeId: string) => ActionResult & { readonly summary?: string };
  sendYoungerSonToAbbey: (nodeId: string, childId: string) => ActionResult & { readonly summary?: string };
  performPublicPenance: (nodeId: string) => ActionResult & { readonly summary?: string };
  devAddPiety: (amount?: number) => void;
  devToggleExcommunication: () => void;
  devTriggerReligiousEvent: (eventId?: HistoricalEventId) => void;
  executeBarter: (channel: MerchantChannelId, giveLots: Readonly<Partial<Record<BarterGiveId, number>>>, takeLots: Readonly<Partial<Record<BarterTakeId, number>>>) => ActionResult;
  buyMarktrecht: (grantor: 'duke' | 'bishop') => ActionResult & { readonly summary?: string };
  buyFairRareGood: (goodId: RareGoodId) => ActionResult & { readonly summary?: string };
  toggleTradeContract: (contractId: TradeContractId) => ActionResult & { readonly summary?: string };
  acceptCaravanEscort: () => ActionResult & { readonly summary?: string };
  declineCaravanEscort: () => ActionResult & { readonly summary?: string };
  devGrantMarktrecht: () => void;
  devLaunchFairNow: () => void;
  devSpawnEscortOffer: () => void;
  devTriggerPriceSpike: (kind: 'salt' | 'grain' | 'iron') => void;
  startExpeditionTacticalBattle: () => void;
  resolveEncounterAutoBattle: () => void;
  stepExpeditionBattleTick: (dtSec: number) => void;
  setExpeditionBattleStance: (stance: SquadStanceId) => void;
  setExpeditionBattleRally: (x: number, y: number) => void;
  toggleExpeditionBattlePause: () => void;
  triggerExpeditionBattleAbility: () => void;
  retreatExpeditionBattle: () => void;
  finishExpeditionBattle: () => void;
  ransomPrisoner: (id: string) => ActionResult & { readonly summary?: string };
  enslavePrisoner: (id: string) => ActionResult & { readonly summary?: string };
  recruitPrisoner: (id: string) => ActionResult & { readonly summary?: string };
  releaseOrSellPrisoner: (id: string, mode: 'mercy' | 'market') => ActionResult & { readonly summary?: string };
  devStartTestExpeditionBattle: () => void;
  devAddTestPrisoners: () => void;
}

export const EMPTY_PLACEMENT: BuildPlacementState = {
  typeId: null,
  anchorTile: null,
  pinned: false,
  orientation: 'horizontal',
  fieldWidth: FIELD_SIZE_BOUNDS.defaultWidth,
  fieldHeight: FIELD_SIZE_BOUNDS.defaultHeight,
};

export function centerAnchorForTile(
  typeId: BuildingTypeId,
  tile: TileCoord,
  orientation: BuildingOrientation = 'horizontal',
  fieldSize?: FieldDimensions,
): TileCoord {
  const { width, height } = getEffectiveFootprint(typeId, orientation, fieldSize);
  return { x: tile.x - Math.floor((width - 1) / 2), y: tile.y - Math.floor((height - 1) / 2) };
}

export function computeRotatedPlacement(bp: BuildPlacementState): BuildPlacementState {
  if (!bp.typeId) return bp;
  const oldFp = getEffectiveFootprint(bp.typeId, bp.orientation, { width: bp.fieldWidth, height: bp.fieldHeight });
  const center = bp.anchorTile
    ? { x: bp.anchorTile.x + Math.floor((oldFp.width - 1) / 2), y: bp.anchorTile.y + Math.floor((oldFp.height - 1) / 2) }
    : null;
  if (bp.typeId === 'field') {
    const nextW = bp.fieldHeight;
    const nextH = bp.fieldWidth;
    const anchor = center ? centerAnchorForTile('field', center, 'horizontal', { width: nextW, height: nextH }) : null;
    return { ...bp, fieldWidth: nextW, fieldHeight: nextH, anchorTile: anchor };
  }
  const nextOrientation = bp.orientation === 'horizontal' ? 'vertical' : 'horizontal';
  const anchor = center ? centerAnchorForTile(bp.typeId, center, nextOrientation) : null;
  return { ...bp, orientation: nextOrientation, anchorTile: anchor };
}

export function computeResizedFieldPlacement(
  bp: BuildPlacementState,
  width: number,
  height: number,
): BuildPlacementState {
  const nextW = Math.max(FIELD_SIZE_BOUNDS.min, Math.min(FIELD_SIZE_BOUNDS.max, Math.round(width)));
  const nextH = Math.max(FIELD_SIZE_BOUNDS.min, Math.min(FIELD_SIZE_BOUNDS.max, Math.round(height)));
  const center = bp.anchorTile
    ? { x: bp.anchorTile.x + Math.floor((bp.fieldWidth - 1) / 2), y: bp.anchorTile.y + Math.floor((bp.fieldHeight - 1) / 2) }
    : null;
  const anchor =
    center && bp.typeId === 'field'
      ? centerAnchorForTile('field', center, 'horizontal', { width: nextW, height: nextH })
      : bp.anchorTile;
  return { ...bp, fieldWidth: nextW, fieldHeight: nextH, anchorTile: anchor };
}

export function countCompletedBuildings(settlement: SettlementState): number {
  let n = 0;
  for (const b of settlement.buildings) if (b.status === 'completed') n += 1;
  return n;
}

export function shouldAutoStart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export function bootInitialSession() {
  try {
    const saved = readSaveFromStorage();
    if (saved) {
      const map = generateMap(saved.biomeId ?? DEFAULT_BIOME_ID, saved.mapSeed, saved.mapSize, saved.mapSize);
      const engine = new SimulationEngine(shouldAutoStart() ? saved.speed : 0, map);
      engine.loadSaveState(saved);
      if (!shouldAutoStart()) engine.setSpeed(0);
      const cal = engine.getCalendar();
      const alerts = buildAllSettlementAlerts(engine.getSettlement(), cal.season, cal.dayOfYear);
      return { map, engine, alerts, restoredFromSave: true };
    }
  } catch {
    clearSaveFromStorage();
  }
  const map = generateMap(DEFAULT_BIOME_ID, DEFAULT_MAP_SEED);
  const engine = new SimulationEngine(0, map);
  const cal = engine.getCalendar();
  const alerts = buildAllSettlementAlerts(engine.getSettlement(), cal.season, cal.dayOfYear);
  return { map, engine, alerts, restoredFromSave: false };
}
