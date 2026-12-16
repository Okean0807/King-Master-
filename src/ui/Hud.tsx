import { useEffect, useState } from 'react';
import { syncWorldAudioState } from '../audio/useAudioSettings';
import { APP_VERSION, HUD_MENU_STUBS } from '../data/worldConfig';
import { SETTLEMENT_TIER_META } from '../sim/progression';
import { useGameStore } from '../store/gameStore';
import { AlertsColumn } from './AlertsColumn';
import { ArmyPanel } from './ArmyPanel';
import { BuildMenuPanel } from './BuildMenuPanel';
import { CommandDock, type CommandHubId } from './CommandDock';
import { HudCameraControls } from './HudCameraControls';
import { HudModalsLayer, type ActiveSubModalId } from './HudModalsLayer';
import { HudTopBar } from './HudTopBar';
import { SelectionPanel } from './SelectionPanel';
import { TradePanel } from './TradePanel';
import { VillagersPanel } from './VillagersPanel';
import { WorldStubPanel } from './WorldStubPanel';

export function Hud() {
  const calendar = useGameStore((s) => s.calendar);
  const settlement = useGameStore((s) => s.settlement);
  const speed = useGameStore((s) => s.speed);
  const activeMenu = useGameStore((s) => s.activeMenu);
  const devModeEnabled = useGameStore((s) => s.devModeEnabled);
  const devPanelOpen = useGameStore((s) => s.devPanelOpen);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const skipToEventNotice = useGameStore((s) => s.skipToEventNotice);
  const clearSkipToEventNotice = useGameStore((s) => s.clearSkipToEventNotice);
  const toggleMenu = useGameStore((s) => s.toggleMenu);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const toggleWarehouse = useGameStore((s) => s.toggleWarehouse);
  const closeWarehouse = useGameStore((s) => s.closeWarehouse);
  const closeSettings = useGameStore((s) => s.closeSettings);
  const toggleDynastyModal = useGameStore((s) => s.toggleDynastyModal);
  const closeDynastyModal = useGameStore((s) => s.closeDynastyModal);
  const toggleReligionModal = useGameStore((s) => s.toggleReligionModal);
  const closeReligionModal = useGameStore((s) => s.closeReligionModal);
  const toggleWorldMap = useGameStore((s) => s.toggleWorldMap);
  const closeWorldMap = useGameStore((s) => s.closeWorldMap);
  const openEspionageModal = useGameStore((s) => s.openEspionageModal);
  const toggleDevPanel = useGameStore((s) => s.toggleDevPanel);

  const [showSavedToast, setShowSavedToast] = useState(false);
  const [activeHub, setActiveHub] = useState<CommandHubId | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveSubModalId>(null);

  const closeAllOverlays = () => {
    closeMenu();
    closeWarehouse();
    closeSettings();
    closeDynastyModal();
    closeReligionModal();
    closeWorldMap();
    setActiveModal(null);
  };

  const handleSelectHub = (hub: CommandHubId) => {
    if (hub === 'build') {
      const wasOpen = activeMenu === 'build';
      closeAllOverlays();
      setActiveHub(wasOpen ? null : 'build');
      if (!wasOpen) toggleMenu('build');
      return;
    }
    if (hub === 'chronicle') {
      const wasOpen = activeModal === 'chronicle';
      closeAllOverlays();
      setActiveHub(wasOpen ? null : 'chronicle');
      if (!wasOpen) setActiveModal('chronicle');
      return;
    }
    const wasSame = activeHub === hub && activeModal === null && activeMenu === null;
    closeAllOverlays();
    setActiveHub(wasSame ? null : hub);
  };

  useEffect(() => {
    if (!lastSavedAt) return;
    setShowSavedToast(true);
    const timer = window.setTimeout(() => setShowSavedToast(false), 2600);
    return () => window.clearTimeout(timer);
  }, [lastSavedAt]);

  useEffect(() => {
    syncWorldAudioState(calendar, settlement);
  }, [calendar, settlement]);

  const activeStub = activeMenu ? HUD_MENU_STUBS.find((item) => item.id === activeMenu) ?? null : null;

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between overflow-hidden" data-testid="game-hud">
      <HudTopBar settlement={settlement} calendar={calendar} speed={speed} />

      {/* Middle & Bottom area */}
      <div className="flex-1 flex flex-col justify-between p-1.5 sm:p-2 min-h-0">
        <div className="flex items-start justify-between gap-2">
          <AlertsColumn />
          <div className="flex flex-col items-end gap-1 min-w-0">
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-wrap justify-end">
              {showSavedToast && (
                <span className="pointer-events-none text-[10px] font-semibold text-[#d7ecc6] bg-[#1e2d16]/95 border border-[#6f9e4c] rounded-[2px] px-2 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.65)] select-none" data-testid="saved-toast">
                  Сохранено
                </span>
              )}
              {skipToEventNotice && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={clearSkipToEventNotice}
                  data-testid="skip-event-notice"
                  className="pointer-events-auto text-[10px] font-semibold text-[#f5cb5c] bg-[#2a2113]/95 border border-[#8c6223] rounded-[2px] px-2 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.65)] cursor-pointer"
                >
                  ⏭ {skipToEventNotice}
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                data-testid="settlement-tier-badge"
                onClick={(e) => { toggleWarehouse(); e.currentTarget.blur(); }}
                className="pointer-events-auto btn-iron-carved px-2 py-0.5 min-h-[24px] text-[10px] font-semibold cursor-pointer"
              >
                {SETTLEMENT_TIER_META[settlement.settlementTier].shortLabel}
              </button>
              {devModeEnabled && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-dev-btn"
                  aria-expanded={devPanelOpen}
                  onClick={(e) => { toggleDevPanel(); e.currentTarget.blur(); }}
                  className={`pointer-events-auto btn-iron-carved px-2 py-0.5 min-h-[24px] text-[10px] font-mono-num font-bold cursor-pointer ${devPanelOpen ? 'btn-iron-carved-active' : 'text-[#f0cf88]'}`}
                >
                  DEV
                </button>
              )}
              <span className="pointer-events-auto plate-version font-mono-num text-[10px] font-semibold text-[#cfc0a2] select-none" data-testid="app-version-badge">
                {APP_VERSION}
              </span>
            </div>
            <HudCameraControls />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1.5 sm:gap-2.5 min-h-0">
          <div className={activeMenu ? 'hidden sm:block shrink-0' : 'w-full sm:w-auto shrink-0'}><SelectionPanel /></div>
          <div className="flex flex-col items-stretch sm:items-end gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
            {activeMenu === 'build' && <BuildMenuPanel />}
            {activeMenu === 'villagers' && <VillagersPanel />}
            {activeMenu === 'trade' && <TradePanel />}
            {activeMenu === 'world' && <ArmyPanel />}
            {activeStub && activeStub.id !== 'build' && activeStub.id !== 'villagers' && activeStub.id !== 'trade' && activeStub.id !== 'world' && <WorldStubPanel stub={activeStub} />}

            {activeHub === 'court' && !activeMenu && activeModal === null && (
              <div className="pointer-events-auto surface-oak p-1.5 flex flex-wrap gap-1 justify-end" data-testid="submenu-court">
                <button type="button" onClick={() => { closeAllOverlays(); toggleMenu('villagers'); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Жители и роли</button>
                <button type="button" onClick={() => { closeAllOverlays(); setActiveModal('politics'); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Ближний круг (Двор)</button>
                <button type="button" onClick={() => { closeAllOverlays(); toggleDynastyModal(); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Династия и Род</button>
              </div>
            )}

            {activeHub === 'realms' && !activeMenu && activeModal === null && (
              <div className="pointer-events-auto surface-oak p-1.5 flex flex-wrap gap-1 justify-end" data-testid="submenu-realms">
                <button type="button" onClick={() => { closeAllOverlays(); toggleWarehouse(); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Склад</button>
                <button type="button" onClick={() => { closeAllOverlays(); setActiveModal('realms'); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Земли и Вассалы</button>
                <button type="button" onClick={() => { closeAllOverlays(); setActiveModal('politics'); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Политика и Указы</button>
                <button type="button" onClick={() => { closeAllOverlays(); toggleReligionModal(); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Вера</button>
                <button type="button" onClick={() => { closeAllOverlays(); toggleMenu('trade'); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Торговля и Флот</button>
              </div>
            )}

            {activeHub === 'war' && !activeMenu && activeModal === null && (
              <div className="pointer-events-auto surface-oak p-1.5 flex flex-wrap gap-1 justify-end" data-testid="submenu-war">
                <button type="button" onClick={() => { closeAllOverlays(); toggleWorldMap(); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Карта Саксонии</button>
                <button type="button" onClick={() => { closeAllOverlays(); setActiveModal('diplomacy'); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Дипломатия и Епископы</button>
                <button type="button" onClick={() => { closeAllOverlays(); toggleMenu('world'); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Армия, Осады и Флот</button>
                <button type="button" onClick={() => { closeAllOverlays(); openEspionageModal(); }} className="btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer">Разведка</button>
              </div>
            )}

            <CommandDock activeHub={activeHub} onSelectHub={handleSelectHub} />
          </div>
        </div>
      </div>

      <HudModalsLayer activeModal={activeModal} onCloseModal={() => { setActiveModal(null); setActiveHub(null); }} />
    </div>
  );
}
