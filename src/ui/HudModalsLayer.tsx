import { AchievementToast } from './AchievementToast';
import { BannerPlacementBar } from './BannerPlacementBar';
import { BendKneeModal } from './BendKneeModal';
import { ChronicleHubModal } from './ChronicleHubModal';
import { ChronicleSummaryModal } from './ChronicleSummaryModal';
import { CounterIntelEventModal } from './CounterIntelEventModal';
import { CourtPlotModal } from './CourtPlotModal';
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
import { NobleVisitModal } from './NobleVisitModal';
import { OnboardingGuideBanner } from './OnboardingGuideBanner';
import { OutcomeModal } from './OutcomeModal';
import { PlacementConfirmBar } from './PlacementConfirmBar';
import { RaidModals } from './RaidModals';
import { RealmsModal } from './RealmsModal';
import { ReligionModal } from './ReligionModal';
import { RoomInspectorCard } from './RoomInspectorCard';
import { SettingsModal } from './SettingsModal';
import { StoryArcModal } from './StoryArcModal';
import { TriumphModal } from './TriumphModal';
import { WarehouseModal } from './WarehouseModal';
import { WorldMapModal } from './WorldMapModal';
import { ModularConfirmBar } from './ModularConfirmBar';

export type ActiveSubModalId = 'realms' | 'politics' | 'diplomacy' | 'chronicle' | null;

export function HudModalsLayer({
  activeModal,
  onCloseModal,
}: {
  readonly activeModal: ActiveSubModalId;
  readonly onCloseModal: () => void;
}) {
  return (
    <>
      <DevPanel />
      <BannerPlacementBar />
      <PlacementConfirmBar />
      <ModularConfirmBar />
      <RoomInspectorCard />
      <WarehouseModal />
      <SettingsModal />
      <DynastyModal />
      <ReligionModal />
      <RealmsModal open={activeModal === 'realms'} onClose={onCloseModal} />
      <InternalPoliticsModal open={activeModal === 'politics'} onClose={onCloseModal} />
      <ExternalDiplomacyModal open={activeModal === 'diplomacy'} onClose={onCloseModal} />
      <ChronicleHubModal open={activeModal === 'chronicle'} onClose={onCloseModal} />
      <FamilyTreeModal />
      <ChronicleSummaryModal />
      <WorldMapModal />
      <EventModal />
      <RaidModals />
      <ExpeditionBattleModal />
      <EspionageModal />
      <CounterIntelEventModal />
      <CourtPlotModal />
      <StoryArcModal />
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
