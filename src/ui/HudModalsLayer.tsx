import { AchievementToast } from './AchievementToast';
import { BannerPlacementBar } from './BannerPlacementBar';
import { BendKneeModal } from './BendKneeModal';
import { ChronicleSummaryModal } from './ChronicleSummaryModal';
import type { CommandHubId } from './CommandDock';
import { CounterIntelEventModal } from './CounterIntelEventModal';
import { DevPanel } from './DevPanel';
import { DisasterInfoModal } from './DisasterInfoModal';
import { DynastyModal } from './DynastyModal';
import { EmergencyFoodModal } from './EmergencyFoodModal';
import { EspionageModal } from './EspionageModal';
import { EventModal } from './EventModal';
import { ExpeditionBattleModal } from './ExpeditionBattleModal';
import { ExternalDiplomacyModal } from './ExternalDiplomacyModal';
import { FamilyTreeModal } from './FamilyTreeModal';
import { InternalPoliticsModal } from './InternalPoliticsModal';
import { NewSettlementModal } from './NewSettlementModal';
import { NobleVisitModal } from './NobleVisitModal';
import { OnboardingGuideBanner } from './OnboardingGuideBanner';
import { OutcomeModal } from './OutcomeModal';
import { PlacementConfirmBar } from './PlacementConfirmBar';
import { RaidModals } from './RaidModals';
import { RealmsModal } from './RealmsModal';
import { ReligionModal } from './ReligionModal';
import { SettingsModal } from './SettingsModal';
import { TriumphModal } from './TriumphModal';
import { WarehouseModal } from './WarehouseModal';
import { WorldMapModal } from './WorldMapModal';

export function HudModalsLayer({
  activeHub,
  onCloseHub,
}: {
  readonly activeHub: CommandHubId | null;
  readonly onCloseHub: () => void;
}) {
  return (
    <>
      <DevPanel />
      <BannerPlacementBar />
      <PlacementConfirmBar />
      <WarehouseModal />
      <SettingsModal />
      <NewSettlementModal />
      <DynastyModal />
      <ReligionModal />
      <RealmsModal open={activeHub === 'realms'} onClose={onCloseHub} />
      <InternalPoliticsModal open={activeHub === 'politics'} onClose={onCloseHub} />
      <ExternalDiplomacyModal open={activeHub === 'diplomacy'} onClose={onCloseHub} />
      <FamilyTreeModal />
      <ChronicleSummaryModal />
      <WorldMapModal />
      <EventModal />
      <RaidModals />
      <ExpeditionBattleModal />
      <EspionageModal />
      <CounterIntelEventModal />
      <NobleVisitModal />
      <EmergencyFoodModal />
      <DisasterInfoModal />
      <BendKneeModal />
      <TriumphModal />
      <AchievementToast />
      <OnboardingGuideBanner />
      <OutcomeModal />
    </>
  );
}
