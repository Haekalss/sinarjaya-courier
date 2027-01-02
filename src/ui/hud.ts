import {
  BIKE_COLOR_SWATCHES,
  BIKE_MODELS,
  DAY_NAMES,
  formatRupiah,
  getAccountTier,
  HELMET_COLOR_SWATCHES,
  HELMET_STYLES,
  JACKET_STYLES,
  JACKET_SWATCHES,
  PACKAGE_CATALOG,
  PLOT_TWIST_DECK,
  REPAINT_BIKE_COST,
  REPAINT_HELMET_COST,
  REPAINT_JACKET_COST,
  SCOOTER_PHYSICS,
  UPGRADE_SPECS,
} from '../game/constants';
import { renderPixelPortraitSvg } from '../game/cutscenes';
import { sanitizeCourierName } from '../game/save';
import {
  getAvailableStoryQuests,
  getCurrentChapterDef,
  getNextTupoTier,
  getUnreadStoryCount,
  STORY_CHARACTER_META,
  STORY_QUESTS,
  TUPO_TIERS,
} from '../game/story';
import type {
  ActiveCutsceneView,
  BikeModelId,
  CameraViewMode,
  CourierGender,
  CourierProfile,
  DaySummaryData,
  EndingChoiceId,
  FacilitySpot,
  HelmetStyleId,
  HudSnapshot,
  JacketStyleId,
  MobileControlMode,
  PlotTwistEvent,
  RoadDilemmaEvent,
  SaveData,
  SpeechBubbleView,
  StoryCharacterId,
  UpgradeKey,
} from '../types';
import { ICONS } from './icons';

export interface HudCallbacks {
  onMenuPlay: () => void;
  onMenuNewProfile: () => void;
  onSetupConfirm: () => void;
  onSetupBack: () => void;
  onIntroNext: () => void;
  onIntroSkip: () => void;
  onReplayIntro: () => void;
  onOpenNotebook: () => void;
  onResumeGame: () => void;
  onPauseToggle: () => void;
  onEndShift: () => void;
  onNextDay: () => void;
  onReturnToTitle: () => void;
  onInteractFacility: () => void;
  onCloseFacility: () => void;
  onCloseHome: () => void;
  onPayRent: (amount: number) => void;
  onPayDebt: (amount: number) => void;
  onSleepHome: () => void;
  onResolveTwist: (twist: PlotTwistEvent, accept: boolean) => void;
  onStartStoryQuest: (questId: string) => void;
  onMarkStoryRead: () => void;
  onResolveDilemma: (choice: 'A' | 'B') => void;
  onSelectEnding: (choice: EndingChoiceId) => void;
  onCutsceneNext: () => void;
  onCutsceneSkip: () => void;
  onStartSpbuRefuel: (mode: 'half' | 'full', useKasbon?: boolean) => void;
  onBuyEceranFuel: (useKasbon?: boolean) => void;
  onBuyFoodOrCoffee: (kind: 'coffee' | 'pkl' | 'meal', useKasbon?: boolean) => void;
  onBuyVendorDish: (facility: FacilitySpot, useKasbon?: boolean) => void;
  onBuyMaterialKit: (kind: 'tools' | 'gloves', useKasbon?: boolean) => void;
  onBuyClinicVitamin: (useKasbon?: boolean) => void;
  onRequestTerminalOrder: () => void;
  onGetWarkopIntel: () => string;
  onCloseBengkel: () => void;
  onServiceMotor: (tier: 'light' | 'full', useKasbon?: boolean) => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onTestExhaust: (level?: number) => void;
  onRenderFullMap: (canvas: HTMLCanvasElement) => void;
  onBuyOrEquipBike: (model: BikeModelId) => void;
  onBuyOrEquipHelmetStyle: (style: HelmetStyleId) => void;
  onBuyOrEquipJacketStyle: (style: JacketStyleId) => void;
  onRepaint: (kind: 'bike' | 'jacket' | 'helmet', hex: string) => void;
  onAcceptOffer: () => void;
  onRejectOffer: () => void;
  onRespondParkir: (pay: boolean) => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onUpdateProfile: (partial: Partial<CourierProfile>) => void;
  onUpdateSettings: (partial: Partial<SaveData['settings']>) => void;
  onSetClockHour: (hour: number) => void;
  onRestHome: () => void;
  onContinueOvertime: () => void;
  onResetSave: () => void;
  onExportSave: () => string;
  onImportSave: (rawCode: string) => { ok: boolean; message: string };
  onPinFacilityType: (type: FacilitySpot['type'] | 'vendor_stall') => string | null;
  onPinMapUv: (u: number, v: number) => string;
  onClearMapPin: () => void;
  onGetManualPinLabel: () => string | null;
  onToggleMount: () => void;
  onHorn: () => void;
  onTouchInput: (key: 'up' | 'down' | 'left' | 'right' | 'drift', pressed: boolean) => void;
  onTouchAnalog: (x: number, y: number, directIso: boolean, brake: number) => void;
  onControlModeSwitched?: (mode: MobileControlMode) => void;
}

export class BandungHudController {
  private readonly loadingScreen = document.getElementById('loading-screen')!;
  private readonly errorScreen = document.getElementById('error-screen')!;
  private readonly errorMessage = document.getElementById('error-message')!;
  private readonly titleScreen = document.getElementById('title-screen')!;
  private readonly setupScreen = document.getElementById('setup-screen')!;
  private readonly introOverlay = document.getElementById('intro-overlay')!;
  private readonly introTag = document.getElementById('intro-tag')!;
  private readonly introTitle = document.getElementById('intro-title')!;
  private readonly introCaption = document.getElementById('intro-caption')!;
  private readonly introProgressFill = document.getElementById('intro-progress-fill')!;
  private readonly btnIntroNext = document.getElementById('btn-intro-next') as HTMLButtonElement;
  private readonly cutsceneOverlay = document.getElementById('cutscene-overlay')!;
  private readonly cutsceneKicker = document.getElementById('cutscene-kicker')!;
  private readonly cutsceneSceneTitle = document.getElementById('cutscene-scene-title')!;
  private readonly cutsceneLocation = document.getElementById('cutscene-location')!;
  private readonly cutsceneDialogueBox = document.getElementById('cutscene-dialogue-box')!;
  private readonly cutscenePortrait = document.getElementById('cutscene-portrait')!;
  private readonly cutsceneSpeakerName = document.getElementById('cutscene-speaker-name')!;
  private readonly cutsceneSpeakerRole = document.getElementById('cutscene-speaker-role')!;
  private readonly cutsceneStep = document.getElementById('cutscene-step')!;
  private readonly cutsceneText = document.getElementById('cutscene-text')!;
  private readonly btnCutsceneNext = document.getElementById('btn-cutscene-next') as HTMLButtonElement;
  private readonly btnCutsceneSkip = document.getElementById('btn-cutscene-skip') as HTMLButtonElement;
  private readonly phoneLiveClock = document.getElementById('phone-live-clock')!;
  private cutsceneFullText = '';
  private cutsceneShownLen = 0;
  private cutsceneTypeTimer: number | null = null;
  private readonly howtoModal = document.getElementById('howto-modal')!;
  private readonly mapModal = document.getElementById('map-modal')!;
  private readonly fullmapCanvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
  private readonly hudLayer = document.getElementById('hud-layer')!;
  private readonly homeModal = document.getElementById('home-modal')!;
  private readonly dilemmaModal = document.getElementById('dilemma-modal')!;
  private readonly twistModal = document.getElementById('twist-modal')!;
  private readonly facilityModal = document.getElementById('facility-modal')!;
  private readonly overtimeModal = document.getElementById('overtime-modal')!;
  private readonly pauseModal = document.getElementById('pause-modal')!;
  private readonly bengkelModal = document.getElementById('bengkel-modal')!;
  private readonly recapModal = document.getElementById('recap-modal')!;
  private readonly speechLayer = document.getElementById('speech-layer')!;

  private readonly menuProfileBar = document.getElementById('menu-profile-bar')!;
  private readonly menuProfileName = document.getElementById('menu-profile-name')!;
  private readonly titleRatingVal = document.getElementById('title-rating-value')!;
  private readonly titleDayVal = document.getElementById('title-day-value')!;
  private readonly titleCashVal = document.getElementById('title-cash-value')!;
  private readonly btnMenuPlay = document.getElementById('btn-menu-play') as HTMLButtonElement;
  private readonly btnMenuNewGame = document.getElementById('btn-menu-newgame') as HTMLButtonElement;

  private readonly dashNameInput = document.getElementById('dash-name') as HTMLInputElement;
  private readonly dashBikeGrid = document.getElementById('dash-bike-grid')!;
  private readonly dashJacketSwatches = document.getElementById('dash-jacket-swatches')!;
  private readonly dashBikeSwatches = document.getElementById('dash-bike-swatches')!;
  private readonly btnGenderCowo = document.getElementById('btn-gender-cowo') as HTMLButtonElement;
  private readonly btnGenderCewe = document.getElementById('btn-gender-cewe') as HTMLButtonElement;
  private readonly btnDashCamIso = document.getElementById('btn-dash-cam-iso') as HTMLButtonElement;
  private readonly btnDashCamFpv = document.getElementById('btn-dash-cam-fpv') as HTMLButtonElement;
  private readonly btnSetupConfirm = document.getElementById('btn-setup-confirm') as HTMLButtonElement;

  private readonly hudDayBadge = document.getElementById('hud-day-badge')!;
  private readonly hudZoneName = document.getElementById('hud-zone-name')!;
  private readonly hudTupoPill = document.getElementById('hud-tupo-pill')!;
  private readonly hudHotspotPill = document.getElementById('hud-hotspot-pill')!;
  private readonly hudNotebookDot = document.getElementById('hud-notebook-dot')!;
  private readonly hudEnvBadge = document.getElementById('hud-env-badge')!;
  private readonly hudClock = document.getElementById('hud-clock')!;
  private readonly hudCash = document.getElementById('hud-cash')!;
  private readonly hudRating = document.getElementById('hud-rating')!;
  private readonly meterFuel = document.getElementById('meter-fuel')!;
  private readonly barFuelVal = document.getElementById('bar-fuel-val')!;
  private readonly barFuelFill = document.getElementById('bar-fuel-fill')!;
  private readonly meterStamina = document.getElementById('meter-stamina')!;
  private readonly barStaminaVal = document.getElementById('bar-stamina-val')!;
  private readonly barStaminaFill = document.getElementById('bar-stamina-fill')!;
  private readonly meterDurability = document.getElementById('meter-durability')!;
  private readonly barDurabilityVal = document.getElementById('bar-durability-val')!;
  private readonly barDurabilityFill = document.getElementById('bar-durability-fill')!;

  private readonly hudRank = document.getElementById('hud-rank')!;
  private readonly hudFps = document.getElementById('hud-fps')!;
  private readonly hudGpsBar = document.getElementById('hud-gps-bar')!;
  private readonly hudGpsIcon = document.getElementById('hud-gps-icon')!;
  private readonly hudGpsText = document.getElementById('hud-gps-text')!;
  private readonly hudGpsDest = document.getElementById('hud-gps-dest')!;
  private readonly hudEmergencyLine = document.getElementById('hud-emergency-line')!;
  private readonly hudBanner = document.getElementById('hud-banner')!;
  private readonly hudConditionTag = document.getElementById('hud-condition-tag')!;
  private readonly desktopActionBar = document.getElementById('desktop-action-bar')!;
  private readonly desktopMountBtn = document.getElementById('btn-desktop-mount') as HTMLButtonElement;
  private readonly desktopMountLabel = document.getElementById('desktop-mount-label')!;
  private readonly hudCameraBtn = document.getElementById('btn-hud-camera') as HTMLButtonElement;
  private readonly worldFacilityPrompt = document.getElementById('world-facility-prompt') as HTMLButtonElement;
  private readonly worldPromptKey = document.getElementById('world-prompt-key')!;
  private readonly worldPromptAction = document.getElementById('world-prompt-action')!;
  private readonly worldPromptPrice = document.getElementById('world-prompt-price')!;
  private readonly hudAudioBtn = document.getElementById('btn-hud-audio') as HTMLButtonElement;
  private readonly hudAudioIcon = document.getElementById('icon-audio-slot')!;

  private readonly orderPanel = document.getElementById('order-panel')!;
  private readonly orderType = document.getElementById('order-type-label')!;
  private readonly orderTimer = document.getElementById('order-timer')!;
  private readonly orderSpot = document.getElementById('order-spot')!;
  private readonly orderItem = document.getElementById('order-item')!;
  private readonly orderDistance = document.getElementById('order-distance')!;
  private readonly orderProgressFill = document.getElementById('order-progress-fill')!;

  private readonly orderOfferCard = document.getElementById('order-offer-card')!;
  private readonly offerTypeBadge = document.getElementById('offer-type-badge')!;
  private readonly offerSurgeBadge = document.getElementById('offer-surge-badge')!;
  private readonly offerTimer = document.getElementById('offer-timer')!;
  private readonly offerRoute = document.getElementById('offer-route')!;
  private readonly offerItem = document.getElementById('offer-item')!;
  private readonly offerFare = document.getElementById('offer-fare')!;
  private readonly offerProgressFill = document.getElementById('offer-progress-fill')!;

  private readonly spbuQueueBar = document.getElementById('spbu-queue-bar')!;
  private readonly spbuQueueText = document.getElementById('spbu-queue-text')!;
  private readonly spbuQueueFill = document.getElementById('spbu-queue-fill')!;

  private readonly parkirPrompt = document.getElementById('parkir-prompt')!;
  private readonly parkirPromptText = document.getElementById('parkir-prompt-text')!;

  private readonly touchControls = document.getElementById('touch-controls')!;
  private readonly touchJoyZone = document.getElementById('touch-joy-zone')!;
  private readonly touchJoystick = document.getElementById('touch-joystick')!;
  private readonly touchJoystickKnob = document.getElementById('touch-joystick-knob')!;
  private readonly touchJoyHint = document.getElementById('touch-joy-hint')!;
  private readonly touchSteerPad = document.getElementById('touch-steer-pad')!;
  private readonly touchSteerThumb = document.getElementById('touch-steer-thumb')!;
  private readonly touchModeToggleBtn = document.getElementById('touch-mode-toggle') as HTMLButtonElement;
  private readonly touchMountBtn = document.getElementById('touch-mount') as HTMLButtonElement;
  private readonly touchBrakeBtn = document.getElementById('touch-brake') as HTMLButtonElement;
  private readonly touchGasBtn = document.getElementById('touch-gas') as HTMLButtonElement;
  private activeJoyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private activeSteerPointerId: number | null = null;
  private activeControlMode: MobileControlMode = 'joystick';
  private reducedMotionActive = false;
  private touchAutoDetected = false;
  private touchManualOverride: boolean | null = null;
  private touchAnalogX = 0;
  private touchAnalogY = 0;
  private touchGasHeld = false;
  private touchBrakeHeld = false;

  private readonly optCamera = document.getElementById('opt-camera') as HTMLSelectElement;
  private readonly optCozy = document.getElementById('opt-cozy') as HTMLInputElement;
  private readonly optMute = document.getElementById('opt-mute') as HTMLInputElement;
  private readonly optMusicVol = document.getElementById('opt-music-vol') as HTMLInputElement;
  private readonly optMusicVal = document.getElementById('opt-music-val')!;
  private readonly optSfxVol = document.getElementById('opt-sfx-vol') as HTMLInputElement;
  private readonly optSfxVal = document.getElementById('opt-sfx-val')!;
  private readonly optBloom = document.getElementById('opt-bloom') as HTMLInputElement;
  private readonly optTouch = document.getElementById('opt-touch') as HTMLInputElement;
  private readonly optControlMode = document.getElementById('opt-control-mode') as HTMLSelectElement;
  private readonly optJoystickSide = document.getElementById('opt-joystick-side') as HTMLSelectElement;
  private readonly optReduced = document.getElementById('opt-reduced-motion') as HTMLInputElement;
  private readonly optQuality = document.getElementById('opt-quality') as HTMLSelectElement;
  private readonly optWeather = document.getElementById('opt-weather') as HTMLSelectElement;
  private readonly clockJumpWrap = document.getElementById('clock-jump-wrap')!;
  private readonly saveCodeInput = document.getElementById('save-code-input') as HTMLTextAreaElement;
  private readonly saveCodeStatus = document.getElementById('save-code-status')!;
  private readonly fullmapPinBar = document.getElementById('fullmap-pin-bar')!;
  private readonly fullmapPinLabel = document.getElementById('fullmap-pin-label')!;
  private readonly fullmapGuideCopy = document.getElementById('fullmap-guide-copy')!;
  private readonly btnHomePinKontrakan = document.getElementById('btn-home-pin-kontrakan') as HTMLButtonElement;
  private activeSettingsTab: 'display' | 'audio' | 'controls' | 'save' = 'display';
  private activeHomeTab: 'finance' | 'story' | 'badges' = 'finance';
  private readonly speechBubblePool: { root: HTMLDivElement; speaker: HTMLSpanElement; text: HTMLSpanElement }[] = [];

  private readonly homeChapterCode = document.getElementById('home-chapter-code')!;
  private readonly homeTierBadge = document.getElementById('home-tier-badge')!;
  private readonly homeCash = document.getElementById('home-cash')!;
  private readonly homeRatingDesc = document.getElementById('home-rating-desc')!;
  private readonly homeStoryBadge = document.getElementById('home-story-badge')!;
  private readonly homeTupoBadge = document.getElementById('home-tupo-badge')!;
  private readonly homeTupoText = document.getElementById('home-tupo-text')!;
  private readonly homeTupoFill = document.getElementById('home-tupo-fill')!;
  private readonly storyChapterCode = document.getElementById('story-chapter-code')!;
  private readonly storyChapterProgress = document.getElementById('story-chapter-progress')!;
  private readonly storyChapterTitle = document.getElementById('story-chapter-title')!;
  private readonly storyChapterSummary = document.getElementById('story-chapter-summary')!;
  private readonly storyChapterGoal = document.getElementById('story-chapter-goal')!;
  private readonly storyEndingBox = document.getElementById('story-ending-box')!;
  private readonly storyEndingStatus = document.getElementById('story-ending-status')!;
  private readonly storyEndingCopy = document.getElementById('story-ending-copy')!;
  private readonly btnEndingPangkalan = document.getElementById('btn-ending-pangkalan') as HTMLButtonElement;
  private readonly btnEndingLegenda = document.getElementById('btn-ending-legenda') as HTMLButtonElement;
  private readonly storyInboxList = document.getElementById('story-inbox-list')!;
  private readonly storyAffinityList = document.getElementById('story-affinity-list')!;
  private readonly dilemmaTag = document.getElementById('dilemma-tag')!;
  private readonly dilemmaTitle = document.getElementById('dilemma-title')!;
  private readonly dilemmaStory = document.getElementById('dilemma-story')!;
  private readonly btnDilemmaA = document.getElementById('btn-dilemma-a') as HTMLButtonElement;
  private readonly btnDilemmaB = document.getElementById('btn-dilemma-b') as HTMLButtonElement;
  private readonly dilemmaALabel = document.getElementById('dilemma-a-label')!;
  private readonly dilemmaAHint = document.getElementById('dilemma-a-hint')!;
  private readonly dilemmaBLabel = document.getElementById('dilemma-b-label')!;
  private readonly dilemmaBHint = document.getElementById('dilemma-b-hint')!;
  private readonly recapStoryBox = document.getElementById('recap-story-box')!;
  private readonly homeRentText = document.getElementById('home-rent-text')!;
  private readonly homeRentFill = document.getElementById('home-rent-fill')!;
  private readonly btnRent50k = document.getElementById('btn-rent-50k') as HTMLButtonElement;
  private readonly btnRentFull = document.getElementById('btn-rent-full') as HTMLButtonElement;
  private readonly homeDebtBadge = document.getElementById('home-debt-badge')!;
  private readonly homeDebtText = document.getElementById('home-debt-text')!;
  private readonly homeDebtFill = document.getElementById('home-debt-fill')!;
  private readonly homeDebtItems = document.getElementById('home-debt-items')!;
  private readonly btnDebt50k = document.getElementById('btn-debt-50k') as HTMLButtonElement;
  private readonly btnDebt150k = document.getElementById('btn-debt-150k') as HTMLButtonElement;
  private readonly btnHomeSleep = document.getElementById('btn-home-sleep') as HTMLButtonElement;
  private readonly homeSleepHint = document.getElementById('home-sleep-hint')!;
  private readonly homePerksList = document.getElementById('home-perks-list')!;
  private readonly homeLegendsList = document.getElementById('home-legends-list')!;

  private readonly twistCatCode = document.getElementById('twist-cat-code')!;
  private readonly twistTitle = document.getElementById('twist-title')!;
  private readonly twistStory = document.getElementById('twist-story')!;
  private readonly twistDebtAdded = document.getElementById('twist-debt-added')!;
  private readonly twistBadgeName = document.getElementById('twist-badge-name')!;
  private readonly twistPerkLabel = document.getElementById('twist-perk-label')!;
  private readonly btnTwistAccept = document.getElementById('btn-twist-accept') as HTMLButtonElement;
  private readonly btnTwistDecline = document.getElementById('btn-twist-decline') as HTMLButtonElement;

  private readonly facPlaqueCode = document.getElementById('fac-plaque-code')!;
  private readonly facPlaqueName = document.getElementById('fac-plaque-name')!;
  private readonly facTitle = document.getElementById('fac-title')!;
  private readonly facSubtitle = document.getElementById('fac-subtitle')!;
  private readonly facStatusPill = document.getElementById('fac-status-pill')!;
  private readonly facCash = document.getElementById('fac-cash')!;
  private readonly facInfoBox = document.getElementById('fac-info-box')!;
  private readonly facActionsList = document.getElementById('fac-actions-list')!;

  private readonly bengkelCash = document.getElementById('bengkel-cash')!;
  private readonly bengkelDurabilityText = document.getElementById('bengkel-durability-text')!;
  private readonly bengkelServiceActions = document.getElementById('bengkel-service-actions')!;
  private readonly bengkelList = document.getElementById('bengkel-list')!;
  private readonly bengkelBikesList = document.getElementById('bengkel-bikes-list')!;
  private readonly bengkelHelmetsList = document.getElementById('bengkel-helmets-list')!;
  private readonly bengkelJacketsList = document.getElementById('bengkel-jackets-list')!;
  private readonly bengkelBikeColors = document.getElementById('bengkel-bike-colors')!;
  private readonly bengkelHelmetColors = document.getElementById('bengkel-helmet-colors')!;
  private readonly bengkelJacketColors = document.getElementById('bengkel-jacket-colors')!;
  private readonly tabBengkelUpgrades = document.getElementById('tab-bengkel-upgrades') as HTMLButtonElement;
  private readonly tabBengkelGarage = document.getElementById('tab-bengkel-garage') as HTMLButtonElement;
  private readonly tabBengkelApparel = document.getElementById('tab-bengkel-apparel') as HTMLButtonElement;
  private readonly panelBengkelUpgrades = document.getElementById('panel-bengkel-upgrades')!;
  private readonly panelBengkelGarage = document.getElementById('panel-bengkel-garage')!;
  private readonly panelBengkelApparel = document.getElementById('panel-bengkel-apparel')!;

  private readonly recapDayCode = document.getElementById('recap-day-code')!;
  private readonly recapEndNote = document.getElementById('recap-end-note')!;
  private readonly recapRentNotice = document.getElementById('recap-rent-notice')!;
  private readonly recapEarned = document.getElementById('recap-earned')!;
  private readonly recapCounts = document.getElementById('recap-counts')!;
  private readonly recapRating = document.getElementById('recap-rating')!;
  private readonly recapCash = document.getElementById('recap-cash')!;
  private readonly recapLeaderboardWrap = document.getElementById('recap-leaderboard-wrap')!;
  private readonly recapRecordsWrap = document.getElementById('recap-records-wrap')!;

  private readonly callbacks: HudCallbacks;
  private lastBubbleSignature = '';
  private lastFocusedBeforeModal: HTMLElement | null = null;
  private wasModalOpen = false;
  private lastGpsArrowKey = '';
  private resetPendingConfirm = false;
  private newGamePendingConfirm = false;
  private resetBtn = document.getElementById('btn-pause-reset') as HTMLButtonElement;
  private activeBengkelTab: 'upgrades' | 'garage' | 'apparel' = 'upgrades';
  private activeTwist: PlotTwistEvent | null = null;
  private activeFacility: FacilitySpot | null = null;
  private lastSpbuQueueCount = 0;
  private lastSpbuRareDrama = false;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;

    document.getElementById('icon-pause-slot')!.innerHTML = ICONS.pause;
    document.getElementById('icon-camera-slot')!.innerHTML = ICONS.camera;
    document.getElementById('icon-notebook-slot')!.innerHTML = ICONS.book;
    this.hudAudioIcon.innerHTML = ICONS.soundOn;

    this.buildSetupPickers();
    this.bindEvents();
  }

  private buildSetupPickers(): void {
    this.dashBikeGrid.innerHTML = '';
    for (const model of BIKE_MODELS.filter((b) => b.isStarter)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bike-choice';
      btn.dataset.bikeModel = model.id;
      btn.setAttribute('aria-pressed', 'false');

      const title = document.createElement('strong');
      title.className = 'bike-choice-name';
      title.textContent = model.name;

      const note = document.createElement('span');
      note.className = 'bike-choice-desc';
      note.textContent = model.tagline;

      const stats = document.createElement('div');
      stats.className = 'bike-stats';
      stats.setAttribute('aria-hidden', 'true');
      const specRows: Array<[string, number]> = [
        ['Laju', Math.round(Math.min(100, 70 + model.speedBonus * 96))],
        ['Lincah', Math.round(Math.min(100, (model.turnMult - 0.72) * 230))],
        ['Banjir', Math.round(Math.min(100, 52 + model.floodMitigation * 230))],
      ];
      for (const [label, pct] of specRows) {
        const row = document.createElement('div');
        row.className = 'bike-stat-row';
        const lbl = document.createElement('span');
        lbl.className = 'bike-stat-label';
        lbl.textContent = label;
        const track = document.createElement('span');
        track.className = 'bike-stat-track';
        const fill = document.createElement('span');
        fill.className = 'bike-stat-fill';
        fill.style.width = `${pct}%`;
        track.append(fill);
        row.append(lbl, track);
        stats.append(row);
      }

      btn.append(title, note, stats);
      btn.addEventListener('click', () => {
        this.callbacks.onUpdateProfile({ bikeModel: model.id as BikeModelId });
      });
      this.dashBikeGrid.append(btn);
    }

    this.dashJacketSwatches.innerHTML = '';
    for (const sw of JACKET_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.dataset.jacketHex = sw.hex;
      btn.style.backgroundColor = sw.hex;
      btn.setAttribute('aria-label', `Warna baju ${sw.label}`);
      btn.setAttribute('aria-pressed', 'false');
      btn.title = sw.label;
      btn.addEventListener('click', () => {
        this.callbacks.onUpdateProfile({ jacketColor: sw.hex });
      });
      this.dashJacketSwatches.append(btn);
    }

    this.dashBikeSwatches.innerHTML = '';
    for (const sw of BIKE_COLOR_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.dataset.bikeHex = sw.hex;
      btn.style.backgroundColor = sw.hex;
      btn.setAttribute('aria-label', `Warna motor ${sw.label}`);
      btn.setAttribute('aria-pressed', 'false');
      btn.title = sw.label;
      btn.addEventListener('click', () => {
        this.callbacks.onUpdateProfile({ bikeColor: sw.hex });
      });
      this.dashBikeSwatches.append(btn);
    }
  }

  public setBengkelTab(tab: 'upgrades' | 'garage' | 'apparel'): void {
    this.activeBengkelTab = tab;
    const isUp = tab === 'upgrades';
    const isGar = tab === 'garage';
    const isApp = tab === 'apparel';
    this.tabBengkelUpgrades.setAttribute('aria-selected', String(isUp));
    this.tabBengkelGarage.setAttribute('aria-selected', String(isGar));
    this.tabBengkelApparel.setAttribute('aria-selected', String(isApp));
    this.panelBengkelUpgrades.hidden = !isUp;
    this.panelBengkelGarage.hidden = !isGar;
    this.panelBengkelApparel.hidden = !isApp;
  }

  public isHowtoOpen(): boolean {
    return !this.howtoModal.hidden;
  }

  public closeHowto(): void {
    this.howtoModal.hidden = true;
    this.btnMenuPlay.focus({ preventScroll: true });
  }

  public isFullMapOpen(): boolean {
    return !this.mapModal.hidden;
  }

  public openFullMap(): void {
    const isTouch = document.documentElement.classList.contains('is-touch-device');
    this.fullmapGuideCopy.textContent = isTouch
      ? 'Ketuk lokasi di peta atau tombol fasilitas di samping untuk memasang rute GPS otomatis.'
      : 'Klik titik mana saja di peta atau pilih fasilitas di samping untuk memasang rute GPS otomatis (kiri = A, kanan = D).';
    this.refreshFullMapPinUi();
    this.callbacks.onRenderFullMap(this.fullmapCanvas);
    this.mapModal.hidden = false;
    (document.getElementById('btn-map-close') as HTMLButtonElement)?.focus({
      preventScroll: true,
    });
  }

  private refreshFullMapPinUi(): void {
    const pinLabel = this.callbacks.onGetManualPinLabel();
    this.fullmapPinBar.hidden = !pinLabel;
    if (pinLabel) {
      this.fullmapPinLabel.textContent = `Pin: ${pinLabel}`;
    }
  }

  private setSettingsTab(tab: 'display' | 'audio' | 'controls' | 'save'): void {
    this.activeSettingsTab = tab;
    const tabs: Array<['display' | 'audio' | 'controls' | 'save', string, string]> = [
      ['display', 'tab-set-display', 'panel-set-display'],
      ['audio', 'tab-set-audio', 'panel-set-audio'],
      ['controls', 'tab-set-controls', 'panel-set-controls'],
      ['save', 'tab-set-save', 'panel-set-save'],
    ];
    for (const [id, btnId, panelId] of tabs) {
      const selected = id === tab;
      const btn = document.getElementById(btnId);
      const panel = document.getElementById(panelId);
      btn?.setAttribute('aria-selected', String(selected));
      if (panel) panel.hidden = !selected;
    }
  }

  public setHomeTab(tab: 'finance' | 'story' | 'badges'): void {
    this.activeHomeTab = tab;
    const tabs: Array<['finance' | 'story' | 'badges', string, string]> = [
      ['finance', 'tab-home-finance', 'panel-home-finance'],
      ['story', 'tab-home-story', 'panel-home-story'],
      ['badges', 'tab-home-badges', 'panel-home-badges'],
    ];
    for (const [id, btnId, panelId] of tabs) {
      const sel = id === tab;
      const btn = document.getElementById(btnId);
      btn?.setAttribute('aria-selected', String(sel));
      btn?.classList.toggle('is-active', sel);
      const panel = document.getElementById(panelId);
      if (panel) panel.hidden = !sel;
    }
    if (tab === 'story') {
      this.callbacks.onMarkStoryRead();
    }
  }

  public closeFullMap(): void {
    this.mapModal.hidden = true;
  }

  public toggleFullMap(): void {
    if (this.isFullMapOpen()) this.closeFullMap();
    else this.openFullMap();
  }

  private bindEvents(): void {
    document.getElementById('btn-retry-load')?.addEventListener('click', () => {
      window.location.reload();
    });

    this.btnMenuPlay.addEventListener('click', () => this.callbacks.onMenuPlay());
    document.getElementById('btn-menu-howto')?.addEventListener('click', () => {
      this.howtoModal.hidden = false;
      (document.getElementById('btn-howto-close') as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
    });
    document.getElementById('btn-howto-close')?.addEventListener('click', () => {
      this.closeHowto();
    });
    document.getElementById('btn-howto-replay-intro')?.addEventListener('click', () => {
      this.howtoModal.hidden = true;
      this.callbacks.onReplayIntro();
    });
    this.btnIntroNext.addEventListener('click', () => this.callbacks.onIntroNext());
    document.getElementById('btn-intro-skip')?.addEventListener('click', () =>
      this.callbacks.onIntroSkip()
    );
    document.getElementById('btn-hud-notebook')?.addEventListener('click', () =>
      this.callbacks.onOpenNotebook()
    );
    document.getElementById('btn-title-settings')?.addEventListener('click', () =>
      this.callbacks.onPauseToggle()
    );

    this.btnMenuNewGame.addEventListener('click', () => {
      if (!this.newGamePendingConfirm) {
        this.newGamePendingConfirm = true;
        this.btnMenuNewGame.textContent = 'Klik Lagi: Reset & Buat Baru';
        window.setTimeout(() => {
          this.newGamePendingConfirm = false;
          this.btnMenuNewGame.textContent = 'Mulai Profil Baru';
        }, 4000);
      } else {
        this.newGamePendingConfirm = false;
        this.btnMenuNewGame.textContent = 'Mulai Profil Baru';
        this.callbacks.onMenuNewProfile();
      }
    });

    // Setup controls.
    this.dashNameInput.addEventListener('input', () => {
      const clean = sanitizeCourierName(this.dashNameInput.value, 'Bima');
      this.callbacks.onUpdateProfile({ name: clean });
    });

    const setGender = (gender: CourierGender) => {
      this.callbacks.onUpdateProfile({ gender });
    };
    this.btnGenderCowo.addEventListener('click', () => setGender('cowo'));
    this.btnGenderCewe.addEventListener('click', () => setGender('cewe'));

    const setDashCam = (cameraMode: CameraViewMode) => {
      this.callbacks.onUpdateSettings({ cameraMode });
    };
    this.btnDashCamIso.addEventListener('click', () => setDashCam('iso'));
    this.btnDashCamFpv.addEventListener('click', () => setDashCam('fpv'));

    this.btnSetupConfirm.addEventListener('click', () => this.callbacks.onSetupConfirm());
    document.getElementById('btn-setup-back')?.addEventListener('click', () =>
      this.callbacks.onSetupBack()
    );

    // Gameplay HUD controls.
    this.hudCameraBtn.addEventListener('click', () => this.callbacks.onToggleCamera());
    this.hudAudioBtn.addEventListener('click', () => this.callbacks.onToggleMute());
    this.worldFacilityPrompt.addEventListener('click', () => this.callbacks.onInteractFacility());
    document.getElementById('btn-open-fullmap')?.addEventListener('click', () => this.openFullMap());
    document.getElementById('btn-map-close')?.addEventListener('click', () => this.closeFullMap());
    document.getElementById('btn-map-clear-pin')?.addEventListener('click', () => {
      this.callbacks.onClearMapPin();
      this.refreshFullMapPinUi();
      this.callbacks.onRenderFullMap(this.fullmapCanvas);
    });

    // Interactive click-to-pin GPS directly on Full Map canvas (supports normal & 90deg rotated Auto-Landscape).
    this.fullmapCanvas.addEventListener('click', (e: MouseEvent) => {
      const rect = this.fullmapCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const rotated = document.documentElement.classList.contains('is-auto-landscape');
      const u = rotated
        ? (e.clientY - rect.top) / rect.height
        : (e.clientX - rect.left) / rect.width;
      const v = rotated
        ? 1 - (e.clientX - rect.left) / rect.width
        : (e.clientY - rect.top) / rect.height;
      this.callbacks.onPinMapUv(u, v);
      this.refreshFullMapPinUi();
      this.callbacks.onRenderFullMap(this.fullmapCanvas);
    });

    this.mapModal.querySelectorAll<HTMLButtonElement>('button[data-pin-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.pinType as FacilitySpot['type'] | 'vendor_stall' | undefined;
        if (!t) return;
        this.callbacks.onPinFacilityType(t);
        this.refreshFullMapPinUi();
        this.callbacks.onRenderFullMap(this.fullmapCanvas);
      });
    });

    // Settings 4-tab switcher & Notebook 2-tab switcher.
    document.getElementById('tab-set-display')?.addEventListener('click', () => this.setSettingsTab('display'));
    document.getElementById('tab-set-audio')?.addEventListener('click', () => this.setSettingsTab('audio'));
    document.getElementById('tab-set-controls')?.addEventListener('click', () => this.setSettingsTab('controls'));
    document.getElementById('tab-set-save')?.addEventListener('click', () => this.setSettingsTab('save'));
    document.getElementById('tab-home-finance')?.addEventListener('click', () => this.setHomeTab('finance'));
    document.getElementById('tab-home-story')?.addEventListener('click', () => this.setHomeTab('story'));
    document.getElementById('tab-home-badges')?.addEventListener('click', () => this.setHomeTab('badges'));
    this.btnEndingPangkalan.addEventListener('click', () =>
      this.callbacks.onSelectEnding('pangkalan_mandiri')
    );
    this.btnEndingLegenda.addEventListener('click', () =>
      this.callbacks.onSelectEnding('legenda_aspal')
    );
    this.btnDilemmaA.addEventListener('click', () => this.callbacks.onResolveDilemma('A'));
    this.btnDilemmaB.addEventListener('click', () => this.callbacks.onResolveDilemma('B'));
    this.btnHomePinKontrakan.addEventListener('click', () => {
      this.callbacks.onPinFacilityType('home');
      this.callbacks.onCloseHome();
    });
    document.getElementById('btn-hud-pause')?.addEventListener('click', () =>
      this.callbacks.onPauseToggle()
    );

    this.desktopMountBtn.addEventListener('click', () => this.callbacks.onToggleMount());
    document.getElementById('btn-desktop-horn')?.addEventListener('click', () =>
      this.callbacks.onHorn()
    );

    // Incoming Order Offer & Tukang Parkir buttons.
    document.getElementById('btn-offer-accept')?.addEventListener('click', () =>
      this.callbacks.onAcceptOffer()
    );
    document.getElementById('btn-offer-reject')?.addEventListener('click', () =>
      this.callbacks.onRejectOffer()
    );
    document.getElementById('btn-parkir-pay')?.addEventListener('click', () =>
      this.callbacks.onRespondParkir(true)
    );
    document.getElementById('btn-parkir-flee')?.addEventListener('click', () =>
      this.callbacks.onRespondParkir(false)
    );

    // Kontrakan Buku Catatan Hidup actions.
    this.btnRent50k.addEventListener('click', () => this.callbacks.onPayRent(50000));
    this.btnRentFull.addEventListener('click', () =>
      this.callbacks.onPayRent(SCOOTER_PHYSICS.weeklyRentCost)
    );
    this.btnDebt50k.addEventListener('click', () => this.callbacks.onPayDebt(50000));
    this.btnDebt150k.addEventListener('click', () => this.callbacks.onPayDebt(150000));
    document.getElementById('btn-home-sleep')?.addEventListener('click', () =>
      this.callbacks.onSleepHome()
    );
    document.getElementById('btn-home-close')?.addEventListener('click', () =>
      this.callbacks.onCloseHome()
    );
    // Clicking the dimmed backdrop outside the right-docked Courier Phone folds it back into GPS!
    this.homeModal.addEventListener('click', (e: MouseEvent) => {
      if (e.target === this.homeModal) {
        this.callbacks.onCloseHome();
      }
    });

    // A Space for the Unbound Cutscene dialogue click & buttons
    this.btnCutsceneNext.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handleCutsceneAdvance();
    });
    this.cutsceneDialogueBox.addEventListener('click', () => {
      this.handleCutsceneAdvance();
    });
    this.btnCutsceneSkip.addEventListener('click', () => {
      this.clearCutsceneTypewriter();
      this.callbacks.onCutsceneSkip();
    });

    // Plot Twist actions.
    this.btnTwistAccept.addEventListener('click', () => {
      if (this.activeTwist) this.callbacks.onResolveTwist(this.activeTwist, true);
    });
    this.btnTwistDecline.addEventListener('click', () => {
      if (this.activeTwist) this.callbacks.onResolveTwist(this.activeTwist, false);
    });

    // Facility modal close.
    document.getElementById('btn-fac-close')?.addEventListener('click', () =>
      this.callbacks.onCloseFacility()
    );

    // Overtime 22:00 barrier actions.
    document.getElementById('btn-overtime-rest')?.addEventListener('click', () =>
      this.callbacks.onRestHome()
    );
    document.getElementById('btn-overtime-continue')?.addEventListener('click', () =>
      this.callbacks.onContinueOvertime()
    );

    // Pause / Settings actions.
    document.getElementById('btn-pause-resume')?.addEventListener('click', () =>
      this.callbacks.onResumeGame()
    );
    document.getElementById('btn-pause-menu')?.addEventListener('click', () =>
      this.callbacks.onReturnToTitle()
    );
    document.getElementById('btn-pause-end-shift')?.addEventListener('click', () =>
      this.callbacks.onEndShift()
    );

    this.resetBtn.addEventListener('click', () => {
      if (!this.resetPendingConfirm) {
        this.resetPendingConfirm = true;
        this.resetBtn.textContent = 'Klik Lagi untuk Konfirmasi Reset';
        window.setTimeout(() => {
          this.resetPendingConfirm = false;
          this.resetBtn.textContent = 'Reset Progres';
        }, 4000);
      } else {
        this.resetPendingConfirm = false;
        this.resetBtn.textContent = 'Reset Progres';
        this.callbacks.onResetSave();
      }
    });

    // Bengkel tabs & close.
    this.tabBengkelUpgrades.addEventListener('click', () => this.setBengkelTab('upgrades'));
    this.tabBengkelGarage.addEventListener('click', () => this.setBengkelTab('garage'));
    this.tabBengkelApparel.addEventListener('click', () => this.setBengkelTab('apparel'));
    document.getElementById('btn-bengkel-close')?.addEventListener('click', () =>
      this.callbacks.onCloseBengkel()
    );

    // Recap actions.
    document.getElementById('btn-recap-next-day')?.addEventListener('click', () =>
      this.callbacks.onNextDay()
    );
    document.getElementById('btn-recap-title')?.addEventListener('click', () =>
      this.callbacks.onReturnToTitle()
    );

    // Settings inputs.
    this.optCamera.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({
        cameraMode: this.optCamera.value as CameraViewMode,
      });
    });
    this.optCozy.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({ cozyMode: this.optCozy.checked });
    });
    this.optMute.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({ muted: !this.optMute.checked });
    });
    this.optMusicVol.addEventListener('input', () => {
      const val = Number(this.optMusicVol.value);
      this.optMusicVal.textContent = `${val}%`;
      this.callbacks.onUpdateSettings({ musicVolume: val / 100 });
    });
    this.optSfxVol.addEventListener('input', () => {
      const val = Number(this.optSfxVol.value);
      this.optSfxVal.textContent = `${val}%`;
      this.callbacks.onUpdateSettings({ sfxVolume: val / 100 });
    });
    this.optBloom.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({ bloom: this.optBloom.checked });
    });
    this.optTouch.addEventListener('change', () => {
      this.touchManualOverride = this.optTouch.checked;
      this.callbacks.onUpdateSettings({ showTouchControls: this.optTouch.checked });
    });
    this.optControlMode.addEventListener('change', () => {
      const mode: MobileControlMode = this.optControlMode.value === 'pedal' ? 'pedal' : 'joystick';
      this.callbacks.onUpdateSettings({ mobileControlMode: mode });
      this.callbacks.onControlModeSwitched?.(mode);
    });
    this.optJoystickSide.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({
        joystickSide: this.optJoystickSide.value === 'right' ? 'right' : 'left',
      });
    });
    this.optReduced.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({ reducedMotion: this.optReduced.checked });
    });
    this.optQuality.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({
        quality: this.optQuality.value as SaveData['settings']['quality'],
      });
    });
    this.optWeather.addEventListener('change', () => {
      this.callbacks.onUpdateSettings({
        fixedWeather: this.optWeather.value as SaveData['settings']['fixedWeather'],
      });
    });

    this.clockJumpWrap.querySelectorAll<HTMLButtonElement>('button[data-hour]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const h = Number(btn.dataset.hour);
        if (Number.isFinite(h)) {
          this.callbacks.onUpdateSettings({ fixedWeather: 'auto' });
          this.callbacks.onSetClockHour(h);
        }
      });
    });

    document.getElementById('btn-save-export')?.addEventListener('click', () => {
      const code = this.callbacks.onExportSave();
      this.saveCodeInput.value = code;
      this.saveCodeInput.focus();
      this.saveCodeInput.select();
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard
          .writeText(code)
          .then(() => {
            this.saveCodeStatus.className = 'save-code-status is-ok';
            this.saveCodeStatus.textContent = 'Kode save tersalin ke clipboard! Tempel di perangkat lain lalu klik Muat Kode.';
          })
          .catch(() => {
            this.saveCodeStatus.className = 'save-code-status is-ok';
            this.saveCodeStatus.textContent = 'Kode save sudah dibuat di kotak atas. Tekan Ctrl+C / salin manual.';
          });
      } else {
        this.saveCodeStatus.className = 'save-code-status is-ok';
        this.saveCodeStatus.textContent = 'Kode save sudah dibuat di kotak atas. Salin seluruh teks untuk pindah perangkat.';
      }
    });
    document.getElementById('btn-save-import')?.addEventListener('click', () => {
      const raw = this.saveCodeInput.value.trim();
      if (!raw) {
        this.saveCodeStatus.className = 'save-code-status is-err';
        this.saveCodeStatus.textContent = 'Tempel kode save (diawali SNJ4:) ke kotak di atas terlebih dahulu.';
        this.saveCodeInput.focus();
        return;
      }
      const res = this.callbacks.onImportSave(raw);
      this.saveCodeStatus.className = `save-code-status ${res.ok ? 'is-ok' : 'is-err'}`;
      this.saveCodeStatus.textContent = res.message;
    });

    // Global modal focus trap so Tab stays inside the open dialog (WCAG R-32).
    document.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const openDialog = this.getActiveModalDialog();
      if (!openDialog) return;
      const focusables = Array.from(
        openDialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), select:not([disabled]):not([hidden]), textarea:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null && !el.closest('[hidden]'));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    // Pre-allocate pooled DOM speech bubble nodes once so live NPC dialogue creates zero DOM garbage.
    this.speechLayer.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const root = document.createElement('div');
      root.className = 'speech-bubble tone-normal';
      root.hidden = true;
      const speaker = document.createElement('span');
      speaker.className = 'speech-speaker';
      const text = document.createElement('span');
      root.append(speaker, text);
      this.speechLayer.append(root);
      this.speechBubblePool.push({ root, speaker, text });
    }

    // Multi-device adaptive touch controls:
    // 1) Floating dynamic-origin 360-degree thumb zone (1 Tangan Pintar / 1 Tangan Klasik)
    // 2) Smooth horizontal steering slider + dedicated GAS & REM pedals (2 Tangan Balap)
    const vibrateTap = (ms = 10) => {
      if (this.reducedMotionActive) return;
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(ms);
        }
      } catch {
        // Ignore on browsers/platforms without vibration API.
      }
    };

    const emitTouchDrive = () => {
      const isPedal = this.activeControlMode === 'pedal';
      const yOut = isPedal
        ? (this.touchGasHeld ? 1 : 0) - (this.touchBrakeHeld ? 1 : 0)
        : this.touchAnalogY;
      const brakeVal = this.touchBrakeHeld ? 1 : 0;
      this.callbacks.onTouchAnalog(this.touchAnalogX, yOut, !isPedal && !this.touchBrakeHeld, brakeVal);
    };

    // Convert raw browser screen coords into logical #app-shell coords (works identically in native OR auto-rotated 90deg landscape!)
    const isAutoRotated = () => document.documentElement.classList.contains('is-auto-landscape');

    const toLogicalPoint = (clientX: number, clientY: number): { x: number; y: number } => {
      if (!isAutoRotated()) return { x: clientX, y: clientY };
      return {
        x: clientY,
        y: window.innerWidth - clientX,
      };
    };

    const toLogicalRect = (rect: DOMRect): { left: number; right: number; top: number; bottom: number; width: number; height: number } => {
      if (!isAutoRotated()) {
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        };
      }
      const left = rect.top;
      const right = rect.bottom;
      const top = window.innerWidth - rect.right;
      const bottom = window.innerWidth - rect.left;
      return {
        left,
        right,
        top,
        bottom,
        width: Math.max(1, right - left),
        height: Math.max(1, bottom - top),
      };
    };

    const joyUpTick = this.touchJoystick.querySelector('.joy-up');
    const joyDownTick = this.touchJoystick.querySelector('.joy-down');
    const joyLeftTick = this.touchJoystick.querySelector('.joy-left');
    const joyRightTick = this.touchJoystick.querySelector('.joy-right');

    const updateJoystickFromPoint = (clientX: number, clientY: number) => {
      const pt = toLogicalPoint(clientX, clientY);
      const joyRect = toLogicalRect(this.touchJoystick.getBoundingClientRect());
      const maxR = Math.max(26, joyRect.width * 0.42);
      let dx = pt.x - this.joyOriginX;
      let dy = pt.y - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }

      this.touchJoystickKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

      const rawX = dx / maxR; // -1 left, +1 right
      const rawY = -dy / maxR; // +1 up, -1 down
      const dead = 0.1;
      const shape = (v: number) => {
        const a = Math.abs(v);
        if (a <= dead) return 0;
        const norm = (a - dead) / (1 - dead);
        return Math.sign(v) * norm;
      };

      const shapedX = shape(rawX);
      const shapedY = shape(rawY);

      joyUpTick?.classList.toggle('is-lit', shapedY > 0.18);
      joyDownTick?.classList.toggle('is-lit', shapedY < -0.18);
      joyLeftTick?.classList.toggle('is-lit', shapedX < -0.18);
      joyRightTick?.classList.toggle('is-lit', shapedX > 0.18);

      this.touchAnalogX = shapedX;
      this.touchAnalogY = shapedY;
      emitTouchDrive();
    };

    const resetJoystick = () => {
      this.activeJoyPointerId = null;
      this.touchJoystick.classList.remove('is-active');
      this.touchJoystick.style.transform = 'translate3d(0px, 0px, 0)';
      this.touchJoystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
      joyUpTick?.classList.remove('is-lit');
      joyDownTick?.classList.remove('is-lit');
      joyLeftTick?.classList.remove('is-lit');
      joyRightTick?.classList.remove('is-lit');
      this.touchAnalogX = 0;
      this.touchAnalogY = 0;
      emitTouchDrive();
    };

    // Floating dynamic origin: touch ANYWHERE inside the generous lower thumb zone to anchor stick right under thumb!
    this.touchJoyZone.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.activeJoyPointerId = e.pointerId;
      vibrateTap(8);

      // Compute natural home center of joystick before dynamic offset
      this.touchJoystick.style.transform = 'translate3d(0px, 0px, 0)';
      const pt = toLogicalPoint(e.clientX, e.clientY);
      const homeRect = toLogicalRect(this.touchJoystick.getBoundingClientRect());
      const zoneRect = toLogicalRect(this.touchJoyZone.getBoundingClientRect());
      const homeCx = homeRect.left + homeRect.width * 0.5;
      const homeCy = homeRect.top + homeRect.height * 0.5;
      const padMargin = homeRect.width * 0.45;
      const clampedX = Math.max(
        zoneRect.left + padMargin,
        Math.min(zoneRect.right - padMargin, pt.x)
      );
      const clampedY = Math.max(
        zoneRect.top + padMargin,
        Math.min(zoneRect.bottom - padMargin, pt.y)
      );
      const shiftX = clampedX - homeCx;
      const shiftY = clampedY - homeCy;

      this.joyOriginX = clampedX;
      this.joyOriginY = clampedY;
      this.touchJoystick.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
      this.touchJoystick.classList.add('is-active');

      try {
        this.touchJoyZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic events.
      }
      updateJoystickFromPoint(e.clientX, e.clientY);
    });
    this.touchJoyZone.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.activeJoyPointerId !== e.pointerId) return;
      e.preventDefault();
      updateJoystickFromPoint(e.clientX, e.clientY);
    });
    const endJoystick = (e: PointerEvent) => {
      if (this.activeJoyPointerId !== e.pointerId) return;
      resetJoystick();
    };
    this.touchJoyZone.addEventListener('pointerup', endJoystick);
    this.touchJoyZone.addEventListener('pointercancel', endJoystick);
    this.touchJoyZone.addEventListener('lostpointercapture', resetJoystick);

    // 2-Hand Arcade Horizontal Steering Slider (tap left/right or slide thumb smoothly!)
    const steerLeftArrow = this.touchSteerPad.querySelector('.steer-left');
    const steerRightArrow = this.touchSteerPad.querySelector('.steer-right');

    const updateSteerFromPoint = (clientX: number, clientY: number) => {
      const pt = toLogicalPoint(clientX, clientY);
      const rect = toLogicalRect(this.touchSteerPad.getBoundingClientRect());
      const cx = rect.left + rect.width * 0.5;
      const halfSpan = Math.max(36, rect.width * 0.38);
      const clamped = Math.max(-halfSpan, Math.min(halfSpan, pt.x - cx));
      this.touchSteerThumb.style.transform = `translate3d(${clamped.toFixed(1)}px, 0px, 0)`;
      const raw = clamped / halfSpan;
      const dead = 0.08;
      const shaped = Math.abs(raw) <= dead ? 0 : Math.sign(raw) * ((Math.abs(raw) - dead) / (1 - dead));
      steerLeftArrow?.classList.toggle('is-lit', shaped < -0.15);
      steerRightArrow?.classList.toggle('is-lit', shaped > 0.15);
      this.touchAnalogX = shaped;
      emitTouchDrive();
    };

    const resetSteerPad = () => {
      this.activeSteerPointerId = null;
      this.touchSteerPad.classList.remove('is-active');
      this.touchSteerThumb.style.transform = 'translate3d(0px, 0px, 0)';
      steerLeftArrow?.classList.remove('is-lit');
      steerRightArrow?.classList.remove('is-lit');
      this.touchAnalogX = 0;
      emitTouchDrive();
    };

    this.touchSteerPad.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.activeSteerPointerId = e.pointerId;
      this.touchSteerPad.classList.add('is-active');
      vibrateTap(8);
      try {
        this.touchSteerPad.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic event errors.
      }
      updateSteerFromPoint(e.clientX, e.clientY);
    });
    this.touchSteerPad.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.activeSteerPointerId !== e.pointerId) return;
      e.preventDefault();
      updateSteerFromPoint(e.clientX, e.clientY);
    });
    const endSteerPad = (e: PointerEvent) => {
      if (this.activeSteerPointerId !== e.pointerId) return;
      resetSteerPad();
    };
    this.touchSteerPad.addEventListener('pointerup', endSteerPad);
    this.touchSteerPad.addEventListener('pointercancel', endSteerPad);
    this.touchSteerPad.addEventListener('lostpointercapture', resetSteerPad);

    // Multi-touch safe Hold Pedal binder (never sticks even during simultaneous thumb presses!)
    const bindHoldButton = (
      btn: HTMLElement | null,
      onChange: (pressed: boolean) => void
    ) => {
      if (!btn) return;
      let heldPointerId: number | null = null;
      const press = (e: PointerEvent) => {
        e.preventDefault();
        heldPointerId = e.pointerId;
        btn.classList.add('is-pressed');
        vibrateTap(8);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic event errors.
        }
        onChange(true);
      };
      const release = (e?: PointerEvent) => {
        if (e && heldPointerId !== null && e.pointerId !== heldPointerId) return;
        if (heldPointerId === null && !btn.classList.contains('is-pressed')) return;
        heldPointerId = null;
        btn.classList.remove('is-pressed');
        onChange(false);
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', () => release());
      window.addEventListener('blur', () => release());
    };

    bindHoldButton(document.getElementById('touch-drift'), (pressed) => {
      this.callbacks.onTouchInput('drift', pressed);
    });
    bindHoldButton(this.touchGasBtn, (pressed) => {
      this.touchGasHeld = pressed;
      emitTouchDrive();
    });
    bindHoldButton(this.touchBrakeBtn, (pressed) => {
      this.touchBrakeHeld = pressed;
      emitTouchDrive();
    });

    window.addEventListener('blur', () => {
      resetJoystick();
      resetSteerPad();
      this.touchGasHeld = false;
      this.touchBrakeHeld = false;
      emitTouchDrive();
    });

    // Quick 1-tap Touch Control Mode Switch right on the HUD (Joystick <-> Pedal)!
    this.touchModeToggleBtn.addEventListener('click', () => {
      vibrateTap(12);
      const next: MobileControlMode = this.activeControlMode === 'joystick' ? 'pedal' : 'joystick';
      resetJoystick();
      resetSteerPad();
      this.touchGasHeld = false;
      this.touchBrakeHeld = false;
      this.callbacks.onUpdateSettings({ mobileControlMode: next });
      this.callbacks.onControlModeSwitched?.(next);
    });

    this.touchMountBtn.addEventListener('click', () => {
      vibrateTap(10);
      this.callbacks.onToggleMount();
    });
    document.getElementById('touch-horn')?.addEventListener('click', () => {
      vibrateTap(12);
      this.callbacks.onHorn();
    });
  }

  public notifyLiveTouchInput(save: SaveData): void {
    if (this.touchAutoDetected) return;
    this.touchAutoDetected = true;
    if (this.touchManualOverride === false) return;
    if (!save.settings.showTouchControls) {
      this.callbacks.onUpdateSettings({ showTouchControls: true });
    }
  }

  public hideLoading(): void {
    this.loadingScreen.hidden = true;
  }

  public showError(msg: string): void {
    this.loadingScreen.hidden = true;
    this.errorMessage.textContent = msg;
    this.errorScreen.hidden = false;
  }

  public syncSaveUI(save: SaveData): void {
    const dayName = DAY_NAMES[save.dayIndex];
    const hasProfile = save.profile.configured;
    const tier = getAccountTier(save.rating);
    const tierText = tier === 'gacor' ? 'Gacor' : tier === 'anyep' ? 'Anyep' : 'Normal';

    this.menuProfileBar.hidden = !hasProfile;
    this.btnMenuNewGame.hidden = !hasProfile;
    this.menuProfileName.textContent = save.profile.name;
    this.titleRatingVal.textContent = `${save.rating.toFixed(1)} ${tierText}`;
    this.titleRatingVal.className = `hud-rating-pill tier-${tier}`;
    if (save.liveSession?.active) {
      const hh = Math.floor(save.liveSession.hour);
      const mm = Math.floor((save.liveSession.hour - hh) * 60);
      const clk = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      this.titleDayVal.textContent = `${dayName}, Minggu ${save.week} · ${clk}`;
    } else {
      this.titleDayVal.textContent = `${dayName}, Minggu ${save.week}`;
    }
    this.titleCashVal.textContent = formatRupiah(save.cash);
    this.btnMenuPlay.textContent = hasProfile ? 'Lanjut Narik' : 'Mulai Narik';

    if (document.activeElement !== this.dashNameInput) {
      this.dashNameInput.value = save.profile.name;
    }

    this.btnGenderCowo.setAttribute('aria-pressed', String(save.profile.gender === 'cowo'));
    this.btnGenderCewe.setAttribute('aria-pressed', String(save.profile.gender === 'cewe'));
    this.btnDashCamIso.setAttribute('aria-pressed', String(save.settings.cameraMode === 'iso'));
    this.btnDashCamFpv.setAttribute('aria-pressed', String(save.settings.cameraMode === 'fpv'));

    this.dashBikeGrid.querySelectorAll<HTMLButtonElement>('.bike-choice').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.bikeModel === save.profile.bikeModel));
    });
    this.dashJacketSwatches.querySelectorAll<HTMLButtonElement>('.swatch-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.jacketHex === save.profile.jacketColor));
    });
    this.dashBikeSwatches.querySelectorAll<HTMLButtonElement>('.swatch-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.bikeHex === save.profile.bikeColor));
    });

    const isFpv = save.settings.cameraMode === 'fpv';
    this.hudLayer.classList.toggle('is-fpv-mode', isFpv);
    this.hudCameraBtn.setAttribute('aria-pressed', String(isFpv));
    this.hudCameraBtn.setAttribute(
      'aria-label',
      isFpv ? 'Kamera POV aktif, tekan V untuk ganti ke ISO' : 'Kamera ISO aktif, tekan V untuk ganti ke POV'
    );
    this.hudCameraBtn.title = isFpv ? 'Kamera: POV (V)' : 'Kamera: ISO (V)';

    this.optCamera.value = save.settings.cameraMode;
    this.optCozy.checked = save.settings.cozyMode;
    this.optMute.checked = !save.settings.muted;
    const mPct = Math.round(save.settings.musicVolume * 100);
    const sPct = Math.round(save.settings.sfxVolume * 100);
    this.optMusicVol.value = String(mPct);
    this.optMusicVal.textContent = `${mPct}%`;
    this.optSfxVol.value = String(sPct);
    this.optSfxVal.textContent = `${sPct}%`;
    this.optBloom.checked = save.settings.bloom;
    this.optTouch.checked = save.settings.showTouchControls;
    const ctrlMode: MobileControlMode =
      save.settings.mobileControlMode === 'pedal' ? 'pedal' : 'joystick';
    this.activeControlMode = ctrlMode;
    this.reducedMotionActive = save.settings.reducedMotion;
    this.optControlMode.value = ctrlMode;
    this.optJoystickSide.value = save.settings.joystickSide === 'right' ? 'right' : 'left';
    this.touchControls.classList.toggle('is-joystick-right', save.settings.joystickSide === 'right');
    this.touchControls.classList.toggle('mode-joystick', ctrlMode === 'joystick');
    this.touchControls.classList.toggle('mode-pedal', ctrlMode === 'pedal');

    const isPedal = ctrlMode === 'pedal';
    this.touchJoyZone.hidden = isPedal;
    this.touchSteerPad.hidden = !isPedal;
    this.touchGasBtn.hidden = !isPedal;
    this.touchJoyHint.textContent = isFpv ? 'POV' : 'ARAHKAN';
    this.touchModeToggleBtn.textContent = isPedal ? 'Mode: Pedal' : 'Mode: Joystick';

    this.optReduced.checked = save.settings.reducedMotion;
    this.optQuality.value = save.settings.quality;
    this.optWeather.value = save.settings.fixedWeather;

    this.hudAudioBtn.setAttribute('aria-pressed', String(save.settings.muted));
    this.hudAudioIcon.innerHTML = save.settings.muted ? ICONS.soundOff : ICONS.soundOn;

    // Auto-show touch controls whenever in auto-landscape / touch-device mobile & tablet layout!
    const isCoarseOrCompactTouch =
      document.documentElement.classList.contains('is-touch-device') ||
      document.documentElement.classList.contains('is-auto-landscape') ||
      window.innerWidth <= 920 ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.innerWidth <= 1180) ||
      this.touchAutoDetected;
    const showTouch =
      this.touchManualOverride !== null
        ? this.touchManualOverride
        : save.settings.showTouchControls || isCoarseOrCompactTouch;
    this.touchControls.hidden = !showTouch;
    this.desktopActionBar.hidden = showTouch;

    this.renderBengkel(save);
    this.renderHomeBook(save);
    const unreadNow = getUnreadStoryCount(save);
    this.hudNotebookDot.hidden = unreadNow <= 0;
    this.hudNotebookDot.textContent = String(unreadNow);
    const nextTupoSync = getNextTupoTier(save.story);
    this.hudTupoPill.classList.toggle('is-gold', save.story.dailyTupoClaimedTier >= 3);
    this.hudTupoPill.textContent =
      save.story.dailyTupoClaimedTier >= 3
        ? `Tupo Emas (${save.story.dailyTupoPoints})`
        : `Tupo ${save.story.dailyTupoPoints}/${nextTupoSync?.pointsRequired ?? 16}`;
    if (this.activeFacility && !this.facilityModal.hidden) {
      this.renderFacilityModal(this.activeFacility, save);
    }
  }

  public renderHomeBook(save: SaveData, atKontrakan = true): void {
    const tier = getAccountTier(save.rating);
    const tierText = tier === 'gacor' ? 'Gacor' : tier === 'anyep' ? 'Anyep' : 'Normal';
    const curChapter = getCurrentChapterDef(save.story.chapter);
    this.homeChapterCode.textContent = `${curChapter.code} | MINGGU ${save.week} - ${DAY_NAMES[save.dayIndex].toUpperCase()}`;
    this.homeTierBadge.textContent = `Akun ${tierText} (${save.rating.toFixed(1)}/5.0)`;
    this.homeCash.textContent = formatRupiah(save.cash);
    this.homeRatingDesc.textContent =
      tier === 'gacor'
        ? `Status Akun Gacor (${save.rating.toFixed(1)}/5.0): orderan deras & prioritas tinggi.`
        : tier === 'anyep'
          ? `Status Akun Anyep (${save.rating.toFixed(1)}/5.0): hindari telat & tolak order agar kembali ramai.`
          : `Status Akun Normal (${save.rating.toFixed(1)}/5.0): jaga ketepatan antar untuk naik ke Gacor (>= 4.6).`;

    // Tupo daily progress card
    const tupoPts = save.story.dailyTupoPoints;
    const nextTupo = getNextTupoTier(save.story);
    const tupoTarget = nextTupo?.pointsRequired ?? TUPO_TIERS[TUPO_TIERS.length - 1].pointsRequired;
    const tupoPct = Math.min(100, Math.round((tupoPts / Math.max(1, tupoTarget)) * 100));
    this.homeTupoBadge.textContent = nextTupo
      ? `${tupoPts} / ${tupoTarget} Poin (${nextTupo.label})`
      : `${tupoPts} Poin (Tupo Emas Tuntas!)`;
    this.homeTupoText.textContent = nextTupo
      ? `Butuh ${Math.max(0, tupoTarget - tupoPts)} poin lagi untuk bonus +${formatRupiah(nextTupo.bonusCash)}. Order Borongan, Kargo Berat, dan Misi Warga memberi +3 poin.`
      : 'Semua target Tupo harian (Perunggu, Perak, Emas) sudah cair hari ini!';
    this.homeTupoFill.style.width = `${tupoPct}%`;

    // Unread story badge on Kisah & HP tab
    const unreadCount = getUnreadStoryCount(save);
    this.homeStoryBadge.hidden = unreadCount <= 0;
    this.homeStoryBadge.textContent = String(unreadCount);

    // Render Kisah & HP tab (Chapter card, Finale choice, Quest inbox, Town affinity & VIPs)
    this.storyChapterCode.textContent = curChapter.code;
    this.storyChapterProgress.textContent = `${save.story.completedQuestIds.length} / ${STORY_QUESTS.length} Misi`;
    this.storyChapterTitle.textContent = curChapter.title;
    this.storyChapterSummary.textContent = curChapter.summary;
    this.storyChapterGoal.textContent = `Target: ${curChapter.goalText}`;

    const showFinale = save.story.chapter >= 5;
    this.storyEndingBox.hidden = !showFinale;
    if (showFinale) {
      const picked = save.story.endingChoice;
      this.storyEndingStatus.textContent = picked ? 'Langkah Terpilih' : 'Siap Dipilih';
      if (picked === 'pangkalan_mandiri') {
        this.storyEndingCopy.textContent =
          'Kamu memilih membuka Pangkalan Kurir RT 04 bersama Bang Hendra! Tarif semua order naik +15% permanen, dan kamu tetap bebas narik keliling kota.';
      } else if (picked === 'legenda_aspal') {
        this.storyEndingCopy.textContent =
          'Kamu memilih jalan Legenda Aspal Sinarjaya! Konsumsi bensin lebih irit 15% & bonus tip cepat/VIP naik +20% permanen.';
      } else {
        this.storyEndingCopy.textContent =
          'Perjalananmu sudah dikenal seluruh Kota Sinarjaya. Pilih jalan masa depanmu (game tetap bebas dilanjutkan kapan saja):';
      }
      this.btnEndingPangkalan.disabled = Boolean(picked);
      this.btnEndingLegenda.disabled = Boolean(picked);
    }

    // Story Quest Chat Inbox
    this.storyInboxList.innerHTML = '';
    const availableQuests = getAvailableStoryQuests(save);
    const completedQuests = STORY_QUESTS.filter((q) => save.story.completedQuestIds.includes(q.id));

    if (availableQuests.length === 0) {
      const emptyBox = document.createElement('p');
      emptyBox.className = 'upgrade-desc';
      emptyBox.textContent =
        save.story.chapter >= 5
          ? 'Semua misi tokoh Kota Sinarjaya sudah selesai! Kamu tetap bisa narik bebas dan mengejar Tupo harian.'
          : `Semua pesan di ${curChapter.code} sudah selesai. ${curChapter.goalText}`;
      this.storyInboxList.append(emptyBox);
    } else {
      for (const q of availableQuests) {
        const card = document.createElement('article');
        card.className = 'story-chat-card';

        const head = document.createElement('div');
        head.className = 'story-chat-head';
        const sender = document.createElement('span');
        sender.className = 'story-chat-sender';
        sender.textContent = q.senderName;
        const role = document.createElement('span');
        role.className = 'story-chat-role';
        role.textContent = q.senderRole;
        head.append(sender, role);

        const title = document.createElement('p');
        title.className = 'story-chat-title';
        title.textContent = q.title;

        const msg = document.createElement('p');
        msg.className = 'story-chat-msg';
        msg.textContent = `"${q.chatMessage}"`;

        const foot = document.createElement('div');
        foot.className = 'story-chat-foot';
        const rewardSpan = document.createElement('span');
        rewardSpan.className = 'story-chat-reward';
        rewardSpan.textContent = `${formatRupiah(q.reward)} + ${q.tupoPoints} Poin Tupo`;

        const takeBtn = document.createElement('button');
        takeBtn.type = 'button';
        takeBtn.className = 'btn btn-primary btn-xs';
        takeBtn.dataset.questId = q.id;
        takeBtn.textContent = 'Ambil Misi';
        takeBtn.addEventListener('click', () => this.callbacks.onStartStoryQuest(q.id));

        foot.append(rewardSpan, takeBtn);
        card.append(head, title, msg, foot);
        this.storyInboxList.append(card);
      }
    }

    for (const q of completedQuests) {
      const card = document.createElement('article');
      card.className = 'story-chat-card is-completed';
      const head = document.createElement('div');
      head.className = 'story-chat-head';
      const sender = document.createElement('span');
      sender.className = 'story-chat-sender';
      sender.textContent = q.senderName;
      const doneTag = document.createElement('span');
      doneTag.className = 'story-chat-reward';
      doneTag.textContent = 'TUNTAS';
      head.append(sender, doneTag);

      const title = document.createElement('p');
      title.className = 'story-chat-title';
      title.textContent = q.title;

      const reply = document.createElement('p');
      reply.className = 'story-chat-msg';
      reply.textContent = `"${q.completionReply}"`;

      card.append(head, title, reply);
      this.storyInboxList.append(card);
    }

    // Town Character Affinity & VIP list
    this.storyAffinityList.innerHTML = '';
    const charIds = Object.keys(STORY_CHARACTER_META) as StoryCharacterId[];
    for (const cid of charIds) {
      const meta = STORY_CHARACTER_META[cid];
      const level = Math.min(3, Math.max(0, save.story.affinity[cid] ?? 0));
      const isVip = save.story.vipContacts.includes(cid);

      const row = document.createElement('div');
      row.className = 'affinity-row';

      const info = document.createElement('div');
      info.className = 'affinity-meta';
      const strong = document.createElement('strong');
      strong.textContent = meta.name;
      const small = document.createElement('small');
      small.textContent = `${meta.role} (${meta.locationHint})`;
      info.append(strong, small);

      const right = document.createElement('div');
      right.className = 'affinity-right';
      if (isVip) {
        const vip = document.createElement('span');
        vip.className = 'vip-pill';
        vip.textContent = 'VIP';
        right.append(vip);
      }
      const pips = document.createElement('span');
      pips.className = 'affinity-pips';
      pips.setAttribute('aria-label', `Kedekatan ${level} dari 3`);
      for (let i = 1; i <= 3; i++) {
        const pip = document.createElement('span');
        pip.className = `affinity-pip${i <= level ? ' is-filled' : ''}`;
        pips.append(pip);
      }
      right.append(pips);

      row.append(info, right);
      this.storyAffinityList.append(row);
    }

    const rentTarget = SCOOTER_PHYSICS.weeklyRentCost;
    const rentRemain = Math.max(0, rentTarget - save.rentPaid);
    const rentPct = Math.min(100, Math.round((save.rentPaid / rentTarget) * 100));
    this.homeRentText.textContent =
      rentRemain <= 0
        ? `LUNAS Minggu ${save.week} (${formatRupiah(rentTarget)})`
        : `Terbayar ${formatRupiah(save.rentPaid)} / ${formatRupiah(rentTarget)} (kurang ${formatRupiah(rentRemain)})`;
    this.homeRentFill.style.width = `${rentPct}%`;
    const rentPaySmall = Math.min(50000, rentRemain, save.cash);
    this.btnRent50k.disabled = rentRemain <= 0 || rentPaySmall <= 0;
    this.btnRent50k.textContent =
      rentRemain <= 0
        ? 'Lunas'
        : rentPaySmall > 0
          ? `Cicil ${formatRupiah(rentPaySmall)}`
          : 'Cicil Rp50.000';
    this.btnRentFull.disabled = rentRemain <= 0 || save.cash < rentRemain;
    this.btnRentFull.textContent =
      rentRemain <= 0 ? 'Sudah Lunas' : `Lunasi (${formatRupiah(rentRemain)})`;

    const debtTotal = Math.max(1, save.debtCycleTotal);
    const debtPaid = Math.max(0, debtTotal - save.debtRemaining);
    const debtPct = Math.min(100, Math.round((debtPaid / debtTotal) * 100));
    this.homeDebtBadge.textContent =
      save.debtRemaining <= 0 ? 'Lunas' : `Sisa ${formatRupiah(save.debtRemaining)}`;
    this.homeDebtText.textContent =
      save.debtRemaining <= 0
        ? 'Semua tagihan tercatat sudah lunas.'
        : `Total sisa tagihan ${formatRupiah(save.debtRemaining)} (terbayar ${debtPct}%). Pembayaran otomatis mengurangi tagihan paling awal.`;
    this.homeDebtFill.style.width = `${debtPct}%`;

    // Detailed itemized debt ledger (never mentions meta game-over/endless hints).
    this.homeDebtItems.innerHTML = '';
    for (const item of save.debtItems) {
      const paid = item.remainingAmount <= 0;
      const row = document.createElement('div');
      row.className = `debt-item-row${paid ? ' is-paid' : ''}`;

      const meta = document.createElement('div');
      meta.className = 'debt-item-meta';
      const title = document.createElement('strong');
      title.textContent = item.title;
      const cred = document.createElement('small');
      cred.textContent = `${item.creditor} (Awal ${formatRupiah(item.originalAmount)})`;
      meta.append(title, cred);

      const amt = document.createElement('span');
      amt.className = 'debt-item-amt';
      amt.textContent = paid ? 'LUNAS' : formatRupiah(item.remainingAmount);

      row.append(meta, amt);
      this.homeDebtItems.append(row);
    }

    const debtPaySmall = Math.min(50000, save.debtRemaining, save.cash);
    const debtPayLarge = Math.min(150000, save.debtRemaining, save.cash);
    this.btnDebt50k.disabled = save.debtRemaining <= 0 || debtPaySmall <= 0;
    this.btnDebt50k.textContent =
      debtPaySmall > 0 ? `Cicil ${formatRupiah(debtPaySmall)}` : 'Cicil Rp50.000';
    this.btnDebt150k.disabled = save.debtRemaining <= 0 || save.cash <= 50000;
    this.btnDebt150k.textContent =
      save.cash > 50000 && debtPayLarge > 0
        ? `Bayar ${formatRupiah(debtPayLarge)}`
        : 'Bayar Rp150.000';

    this.btnHomeSleep.disabled = !atKontrakan;
    this.btnHomeSleep.classList.toggle('btn-muted-disabled', !atKontrakan);
    this.btnHomePinKontrakan.hidden = atKontrakan;
    this.homeSleepHint.hidden = atKontrakan;

    this.homePerksList.innerHTML = '';
    const extraPerkLabels: Record<string, string> = {
      pangkalan_mandiri: 'Bos Pangkalan RT 04: Tarif semua order +15% permanen',
      legenda_aspal: 'Legenda Aspal Sinarjaya: Hemat bensin 15% & bonus tip VIP +20%',
    };
    const hasPerksOrBadges = save.unlockedPerks.length > 0 || save.badges.length > 0;
    if (!hasPerksOrBadges) {
      const empty = document.createElement('p');
      empty.textContent =
        'Belum ada lencana perjalanan. Selesaikan misi warga di tab Kisah & HP atau lunasi tagihan untuk membuka pencapaian & bonus permanen.';
      this.homePerksList.append(empty);
    } else {
      for (const perkId of save.unlockedPerks) {
        const spec = PLOT_TWIST_DECK.find((t) => t.perkId === perkId);
        const item = document.createElement('div');
        item.className = 'collection-item';
        item.textContent = spec
          ? `${spec.badge}: ${spec.perkLabel}`
          : extraPerkLabels[perkId] ?? perkId;
        this.homePerksList.append(item);
      }
      for (const badge of save.badges) {
        const alreadyListed =
          save.unlockedPerks.some((pid) => {
            const spec = PLOT_TWIST_DECK.find((t) => t.perkId === pid);
            return spec?.badge === badge;
          }) ||
          (badge === 'Bos Pangkalan RT 04' && save.unlockedPerks.includes('pangkalan_mandiri')) ||
          (badge === 'Legenda Aspal Sinarjaya' && save.unlockedPerks.includes('legenda_aspal'));
        if (alreadyListed) continue;
        const item = document.createElement('div');
        item.className = 'collection-item';
        item.textContent = `Lencana Warga: ${badge}`;
        this.homePerksList.append(item);
      }
    }

    this.homeLegendsList.innerHTML = '';
    if (save.urbanLegendsFound.length === 0) {
      const empty = document.createElement('p');
      empty.textContent =
        'Belum ada kisah urban legend yang dialami. Berani ambil order ojek lembur setelah pukul 22:00?';
      this.homeLegendsList.append(empty);
    } else {
      for (const legend of save.urbanLegendsFound) {
        const item = document.createElement('div');
        item.className = 'collection-item';
        item.textContent = legend;
        this.homeLegendsList.append(item);
      }
    }
  }

  public showPlotTwist(twist: PlotTwistEvent, save: SaveData): void {
    this.activeTwist = twist;
    this.twistCatCode.textContent =
      twist.category === 'musibah' ? 'MUSIBAH TAK TERDUGA' : 'GODAAN CICILAN';
    this.twistTitle.textContent = twist.title;
    this.twistStory.textContent = twist.story;
    this.twistDebtAdded.textContent = `+${formatRupiah(twist.debtAdded)}`;
    this.twistBadgeName.textContent = twist.badge;
    this.twistPerkLabel.textContent = twist.perkLabel;
    this.btnTwistDecline.hidden = !save.settings.cozyMode;
  }

  public showDilemma(dilemma: RoadDilemmaEvent): void {
    this.dilemmaTag.textContent = dilemma.tag;
    this.dilemmaTitle.textContent = dilemma.title;
    this.dilemmaStory.textContent = dilemma.story;
    this.dilemmaALabel.textContent = dilemma.optionA.label;
    this.dilemmaAHint.textContent = dilemma.optionA.hint;
    this.dilemmaBLabel.textContent = dilemma.optionB.label;
    this.dilemmaBHint.textContent = dilemma.optionB.hint;
  }

  private clearCutsceneTypewriter(): void {
    if (this.cutsceneTypeTimer !== null) {
      window.clearInterval(this.cutsceneTypeTimer);
      this.cutsceneTypeTimer = null;
    }
  }

  public showCutsceneBeat(view: ActiveCutsceneView | null, profile: CourierProfile): void {
    this.clearCutsceneTypewriter();
    if (!view) {
      this.cutsceneOverlay.hidden = true;
      this.cutsceneFullText = '';
      this.cutsceneShownLen = 0;
      return;
    }

    this.cutsceneOverlay.className = `cutscene-overlay mood-${view.mood}`;
    this.cutsceneOverlay.hidden = false;
    this.cutsceneKicker.textContent = view.kicker;
    this.cutsceneSceneTitle.textContent = view.title;
    this.cutsceneLocation.textContent = view.locationLabel;
    this.cutscenePortrait.innerHTML = renderPixelPortraitSvg(
      view.beat.speakerId,
      profile,
      view.beat.emotion ?? 'neutral'
    );
    this.cutsceneSpeakerName.textContent = view.beat.speakerName;
    this.cutsceneSpeakerRole.textContent = view.beat.speakerRole ?? '';
    this.cutsceneSpeakerRole.hidden = !view.beat.speakerRole;
    this.cutsceneStep.textContent = `${view.step} / ${view.total}`;
    this.btnCutsceneNext.textContent =
      view.step >= view.total ? 'Selesai (Space)' : 'Lanjut (Space)';

    this.cutsceneFullText = view.beat.text;
    if (this.reducedMotionActive) {
      this.cutsceneShownLen = this.cutsceneFullText.length;
      this.cutsceneText.textContent = this.cutsceneFullText;
      return;
    }

    this.cutsceneShownLen = 0;
    this.cutsceneText.textContent = '';
    this.cutsceneTypeTimer = window.setInterval(() => {
      this.cutsceneShownLen = Math.min(this.cutsceneFullText.length, this.cutsceneShownLen + 2);
      this.cutsceneText.textContent = this.cutsceneFullText.slice(0, this.cutsceneShownLen);
      if (this.cutsceneShownLen >= this.cutsceneFullText.length) {
        this.clearCutsceneTypewriter();
      }
    }, 18);
  }

  public handleCutsceneAdvance(): void {
    if (this.cutsceneOverlay.hidden) return;
    if (this.cutsceneShownLen < this.cutsceneFullText.length) {
      this.clearCutsceneTypewriter();
      this.cutsceneShownLen = this.cutsceneFullText.length;
      this.cutsceneText.textContent = this.cutsceneFullText;
      return;
    }
    this.callbacks.onCutsceneNext();
  }

  public showFacilityModal(facility: FacilitySpot, save: SaveData): void {
    this.activeFacility = facility;
    this.renderFacilityModal(facility, save);
  }

  public renderFacilityModal(facility: FacilitySpot, save: SaveData): void {
    this.facCash.textContent = formatRupiah(save.cash);
    this.facActionsList.innerHTML = '';
    this.facInfoBox.hidden = true;

    const addAction = (
      title: string,
      desc: string,
      btnLabel: string,
      btnClass: string,
      disabled: boolean,
      onClick: () => void
    ) => {
      const card = document.createElement('article');
      card.className = 'fac-action-card';
      const info = document.createElement('div');
      info.className = 'fac-action-info';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const small = document.createElement('small');
      small.textContent = desc;
      info.append(strong, small);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${btnClass} btn-sm`;
      btn.disabled = disabled;
      btn.textContent = btnLabel;
      btn.addEventListener('click', onClick);

      card.append(info, btn);
      this.facActionsList.append(card);
    };

    if (facility.type === 'spbu') {
      this.facPlaqueCode.textContent = 'SPBU';
      this.facPlaqueName.textContent = facility.name.toUpperCase();
      this.facTitle.textContent = 'Isi Bensin SPBU Sinarjaya';
      this.facSubtitle.textContent = '';
      this.facStatusPill.textContent = `Bensin ${save.fuel}%`;

      this.facInfoBox.hidden = false;
      const estWait = this.lastSpbuQueueCount <= 1 ? 3 : Math.min(18, Math.ceil(4 + this.lastSpbuQueueCount * 2.1));
      this.facInfoBox.textContent = this.lastSpbuRareDrama
        ? `Antre padat (${this.lastSpbuQueueCount} kendaraan, ~${estWait} dtk). Truk tangki bongkar muat.`
        : `Antrean ${this.lastSpbuQueueCount} kendaraan (~${estWait} dtk).`;

      const isFull = save.fuel >= 98;
      const canHalf = !isFull && save.cash >= SCOOTER_PHYSICS.spbuHalfCost;
      const canFull = !isFull && save.cash >= SCOOTER_PHYSICS.spbuFullCost;

      addAction(
        'Isi Setengah Tangki (+50%)',
        `Estimasi antre ~${estWait} detik`,
        isFull ? 'Tangki Penuh' : `Isi (${formatRupiah(SCOOTER_PHYSICS.spbuHalfCost)})`,
        'btn-secondary',
        !canHalf,
        () => this.callbacks.onStartSpbuRefuel('half', false)
      );
      addAction(
        'Isi Penuh (100%)',
        `Paling hemat untuk shift seharian (~${estWait} detik)`,
        isFull ? 'Tangki Penuh' : `Isi Full (${formatRupiah(SCOOTER_PHYSICS.spbuFullCost)})`,
        'btn-primary',
        !canFull,
        () => this.callbacks.onStartSpbuRefuel('full', false)
      );
      if (!isFull && !canHalf) {
        const kasbonCost = Math.round(SCOOTER_PHYSICS.spbuHalfCost * 1.1);
        addAction(
          'Kasbon Bensin Darurat (+50%)',
          `Uang tidak cukup? Tetap bisa isi, dicatat ke hutang (+10% jadi ${formatRupiah(kasbonCost)})`,
          'Pakai Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onStartSpbuRefuel('half', true)
        );
      }
    } else if (facility.type === 'eceran') {
      this.facPlaqueCode.textContent = 'ECERAN';
      this.facPlaqueName.textContent = facility.name.toUpperCase();
      this.facTitle.textContent = 'Bensin Eceran Pinggir Jalan';
      this.facSubtitle.textContent = 'Langsung isi instan tanpa antre! Sedikit lebih mahal dari SPBU.';
      this.facStatusPill.textContent = `Bensin ${save.fuel}%`;

      const isFull = save.fuel >= 98;
      const canBuy = !isFull && save.cash >= SCOOTER_PHYSICS.eceranFuelCost;
      addAction(
        'Isi Botol Eceran (+35% Instan)',
        'Langsung jalan dalam 1 detik, tanpa antre',
        isFull ? 'Tangki Penuh' : `Beli (${formatRupiah(SCOOTER_PHYSICS.eceranFuelCost)})`,
        'btn-primary',
        !canBuy,
        () => this.callbacks.onBuyEceranFuel(false)
      );
      if (!isFull && !canBuy) {
        addAction(
          'Kasbon Eceran Darurat (+35%)',
          `Masuk hutang +10% (${formatRupiah(Math.round(SCOOTER_PHYSICS.eceranFuelCost * 1.1))})`,
          'Pakai Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onBuyEceranFuel(true)
        );
      }
    } else if (facility.type === 'warung' || facility.type === 'warkop') {
      const isWarung = facility.type === 'warung';
      this.facPlaqueCode.textContent = isWarung ? 'WARUNG' : 'WARKOP';
      this.facPlaqueName.textContent = facility.name.toUpperCase();
      this.facTitle.textContent = isWarung ? 'Warung Makan & Istirahat' : 'Warkop Ojol & Info Jalanan';
      this.facSubtitle.textContent = isWarung
        ? 'Makan nasi hangat bikin stamina penuh & kenyang tahan 3 jam in-game.'
        : 'Nongkrong santai, isi stamina kopi, dan dengar kabar lalu lintas dari sesama ojol.';
      this.facStatusPill.textContent = `Stamina ${save.stamina}%`;

      this.facInfoBox.hidden = false;
      this.facInfoBox.textContent = `Kabar Jalanan Warkop: "${this.callbacks.onGetWarkopIntel()}"`;

      const canCoffee = save.cash >= SCOOTER_PHYSICS.coffeeCost;
      const canMeal = save.cash >= SCOOTER_PHYSICS.mealCost;
      addAction(
        'Ngopi Santai (+35% Stamina)',
        'Cepat segar dan mempercepat keluar dari jam sepi',
        `Pesan (${formatRupiah(SCOOTER_PHYSICS.coffeeCost)})`,
        isWarung ? 'btn-secondary' : 'btn-primary',
        !canCoffee,
        () => this.callbacks.onBuyFoodOrCoffee('coffee', false)
      );
      if (isWarung) {
        addAction(
          'Makan Kenyang (+85% Stamina + Buff 3 Jam)',
          'Stamina turun jauh lebih lambat selama 3 jam',
          `Makan (${formatRupiah(SCOOTER_PHYSICS.mealCost)})`,
          'btn-primary',
          !canMeal,
          () => this.callbacks.onBuyFoodOrCoffee('meal', false)
        );
      }
      if (!canCoffee) {
        addAction(
          'Kasbon Ngopi/Makan (+35% Stamina)',
          `Anti pingsan! Dicatat ke hutang +10% (${formatRupiah(Math.round(SCOOTER_PHYSICS.coffeeCost * 1.1))})`,
          'Pakai Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onBuyFoodOrCoffee('coffee', true)
        );
      }
    } else if (facility.type === 'pkl_hub') {
      this.facPlaqueCode.textContent = 'PKL';
      this.facPlaqueName.textContent = facility.name.toUpperCase();
      this.facTitle.textContent = 'Sentra Jajanan Kaki Lima';
      this.facSubtitle.textContent = 'Jajan cilok, batagor, atau es teh hangat sambil berteduh di bawah tenda.';
      this.facStatusPill.textContent = `Stamina ${save.stamina}%`;

      const canSnack = save.cash >= SCOOTER_PHYSICS.pklSnackCost;
      addAction(
        'Jajan PKL Hangat (+35% Stamina)',
        'Cepat kenyang & bisa sambil berteduh dari hujan',
        `Jajan (${formatRupiah(SCOOTER_PHYSICS.pklSnackCost)})`,
        'btn-primary',
        !canSnack,
        () => this.callbacks.onBuyFoodOrCoffee('pkl', false)
      );
      if (!canSnack) {
        addAction(
          'Kasbon Jajan PKL (+35% Stamina)',
          `Dicatat ke hutang +10% (${formatRupiah(Math.round(SCOOTER_PHYSICS.pklSnackCost * 1.1))})`,
          'Pakai Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onBuyFoodOrCoffee('pkl', true)
        );
      }
    } else if (facility.type === 'vendor_stall' && facility.vendorMenu) {
      const m = facility.vendorMenu;
      const shiftLabel =
        facility.vendorShift === 'pagi'
          ? 'PAGI'
          : facility.vendorShift === 'siang'
            ? 'SIANG'
            : 'MALAM';
      this.facPlaqueCode.textContent = shiftLabel;
      this.facPlaqueName.textContent = facility.name.toUpperCase();
      this.facTitle.textContent = facility.name;
      this.facSubtitle.textContent = '';
      this.facStatusPill.textContent = `Stamina ${save.stamina}%`;
      this.facInfoBox.hidden = true;

      const canBuy = save.cash >= m.cost;
      addAction(
        `${m.dishName} (+${m.staminaGain}% Stamina)`,
        m.desc,
        `Pesan (${formatRupiah(m.cost)})`,
        'btn-primary',
        !canBuy,
        () => this.callbacks.onBuyVendorDish(facility, false)
      );
      if (!canBuy) {
        addAction(
          `Kasbon (+${m.staminaGain}% Stamina)`,
          `Hutang +10% (${formatRupiah(Math.round(m.cost * 1.1))})`,
          'Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onBuyVendorDish(facility, true)
        );
      }
    } else if (facility.type === 'minimarket') {
      this.facPlaqueCode.textContent = '24 JAM';
      this.facPlaqueName.textContent = facility.name.toUpperCase();
      this.facTitle.textContent = facility.name;
      this.facSubtitle.textContent = '';
      this.facStatusPill.textContent = `Stamina ${save.stamina}%`;

      const canDrink = save.cash >= SCOOTER_PHYSICS.coffeeCost;
      const canSnack = save.cash >= SCOOTER_PHYSICS.pklSnackCost;
      addAction(
        'Minuman Dingin & Kopi Botol (+35% Stamina)',
        'Cepat segar untuk lanjut narik',
        `Beli (${formatRupiah(SCOOTER_PHYSICS.coffeeCost)})`,
        'btn-primary',
        !canDrink,
        () => this.callbacks.onBuyFoodOrCoffee('coffee', false)
      );
      addAction(
        'Roti Isi & Susu Hangat (+35% Stamina)',
        'Camilan praktis di pinggir jalan',
        `Beli (${formatRupiah(SCOOTER_PHYSICS.pklSnackCost)})`,
        'btn-secondary',
        !canSnack,
        () => this.callbacks.onBuyFoodOrCoffee('pkl', false)
      );
      if (!canDrink) {
        addAction(
          'Kasbon Minuman Darurat (+35% Stamina)',
          `Dicatat ke hutang +10% (${formatRupiah(Math.round(SCOOTER_PHYSICS.coffeeCost * 1.1))})`,
          'Pakai Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onBuyFoodOrCoffee('coffee', true)
        );
      }
    } else if (facility.type === 'terminal') {
      this.facPlaqueCode.textContent = 'TERMINAL AKAP';
      this.facPlaqueName.textContent = 'TERMINAL BUS SINARJAYA';
      this.facTitle.textContent = 'Peron & Kios Terminal Bus';
      this.facSubtitle.textContent = 'Ramai penumpang turun bus AKAP & titipan paket loket';
      this.facStatusPill.textContent = `Stamina ${save.stamina}%`;

      const canCoffee = save.cash >= SCOOTER_PHYSICS.coffeeCost;
      const canSnack = save.cash >= SCOOTER_PHYSICS.pklSnackCost;
      addAction(
        'Ngetem Cari Penumpang / Paket Bus',
        'Panggil kernet peron agar orderan terminal cepat masuk',
        'Ngetem (Gratis)',
        'btn-primary',
        false,
        () => this.callbacks.onRequestTerminalOrder()
      );
      addAction(
        'Kopi Panas Kios Terminal (+35% Stamina)',
        'Biar melek sambil tunggu bus AKAP masuk peron',
        `Beli (${formatRupiah(SCOOTER_PHYSICS.coffeeCost)})`,
        'btn-secondary',
        !canCoffee,
        () => this.callbacks.onBuyFoodOrCoffee('coffee', false)
      );
      addAction(
        'Roti & Nasi Bungkus Peron (+35% Stamina)',
        'Praktis dibawa sambil lanjut narik',
        `Beli (${formatRupiah(SCOOTER_PHYSICS.pklSnackCost)})`,
        'btn-secondary',
        !canSnack,
        () => this.callbacks.onBuyFoodOrCoffee('pkl', false)
      );
    } else if (facility.type === 'material') {
      this.facPlaqueCode.textContent = 'TOKO MATERIAL';
      this.facPlaqueName.textContent = 'TB. SINAR BANGUNAN';
      this.facTitle.textContent = 'Kasir & Gudang Material';
      this.facSubtitle.textContent = 'Tersedia perkakas darurat motor, semen, pasir & cat proyek';
      this.facStatusPill.textContent = `Motor ${Math.round(save.durability)}%`;

      const needRepair = save.durability < 99;
      const canTools = needRepair && save.cash >= 8000;
      const canGloves = save.cash >= 5000;
      addAction(
        'Paket Kunci & Tambal Darurat (+40% Kondisi Motor)',
        needRepair ? 'Perbaikan darurat langsung di halaman material' : 'Kondisi motor sudah prima',
        `Beli (${formatRupiah(8000)})`,
        'btn-primary',
        !canTools,
        () => this.callbacks.onBuyMaterialKit('tools', false)
      );
      addAction(
        'Sarung Tangan & Es Teh Proyek (+30% Stamina)',
        'Biar pegangan stang mantap dan badan segar',
        `Beli (${formatRupiah(5000)})`,
        'btn-secondary',
        !canGloves,
        () => this.callbacks.onBuyMaterialKit('gloves', false)
      );
      if (needRepair && save.cash < 8000) {
        addAction(
          'Kasbon Kunci Darurat (+40% Kondisi Motor)',
          `Dicatat ke hutang +10% (${formatRupiah(8800)})`,
          'Pakai Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onBuyMaterialKit('tools', true)
        );
      }
    } else if (facility.type === 'clinic') {
      this.facPlaqueCode.textContent = 'APOTEK 24J';
      this.facPlaqueName.textContent = 'KLINIK & APOTEK SINAR';
      this.facTitle.textContent = 'Apotek & Vitamin Kurir 24J';
      this.facSubtitle.textContent = 'Pulihkan tenaga cepat setelah kehujanan atau lembur';
      this.facStatusPill.textContent = `Stamina ${save.stamina}%`;

      const canVit = save.cash >= 7000;
      addAction(
        'Paket Vitamin & Tolak Angin (+55% Stamina)',
        'Efektif cegah masuk angin dan bikin badan kembali bugar',
        `Beli (${formatRupiah(7000)})`,
        'btn-primary',
        !canVit,
        () => this.callbacks.onBuyClinicVitamin(false)
      );
      if (!canVit) {
        addAction(
          'Kasbon Vitamin Darurat (+55% Stamina)',
          `Dicatat ke hutang +10% (${formatRupiah(7700)})`,
          'Pakai Kasbon',
          'btn-ghost',
          false,
          () => this.callbacks.onBuyClinicVitamin(true)
        );
      }
    }
  }

  public renderBengkel(save: SaveData): void {
    this.bengkelCash.textContent = formatRupiah(save.cash);
    const dur = Math.round(save.durability);
    this.bengkelDurabilityText.textContent =
      dur < 30
        ? `Kondisi motor: ${dur}% (Brebet & berasap! Segera servis)`
        : `Kondisi motor: ${dur}% (${dur >= 99 ? 'Prima' : 'Bisa diservis'})`;

    this.bengkelServiceActions.innerHTML = '';
    const needService = dur < 99;
    const canLight = needService && save.cash >= SCOOTER_PHYSICS.serviceLightCost;
    const canFull = needService && save.cash >= SCOOTER_PHYSICS.serviceFullCost;

    const btnLight = document.createElement('button');
    btnLight.type = 'button';
    btnLight.className = 'btn btn-secondary btn-sm';
    btnLight.disabled = !canLight;
    btnLight.textContent = needService
      ? `Servis Ringan +45% (${formatRupiah(SCOOTER_PHYSICS.serviceLightCost)})`
      : 'Motor Prima';
    btnLight.addEventListener('click', () => this.callbacks.onServiceMotor('light', false));

    const btnFull = document.createElement('button');
    btnFull.type = 'button';
    btnFull.className = 'btn btn-primary btn-sm';
    btnFull.disabled = !canFull;
    btnFull.textContent = needService
      ? `Servis Penuh 100% (${formatRupiah(SCOOTER_PHYSICS.serviceFullCost)})`
      : '100% Prima';
    btnFull.addEventListener('click', () => this.callbacks.onServiceMotor('full', false));

    this.bengkelServiceActions.append(btnLight, btnFull);

    if (needService && !canLight) {
      const btnKasbon = document.createElement('button');
      btnKasbon.type = 'button';
      btnKasbon.className = 'btn btn-ghost btn-sm';
      btnKasbon.textContent = 'Kasbon Servis (+10%)';
      btnKasbon.addEventListener('click', () => this.callbacks.onServiceMotor('light', true));
      this.bengkelServiceActions.append(btnKasbon);
    }

    // Tab 1: Motorcycle Sparepart Upgrades (Knalpot with sound preview, Helm, Mesin, Ban, Suspensi, Box).
    this.bengkelList.innerHTML = '';
    for (const spec of UPGRADE_SPECS) {
      const level = save.upgrades[spec.key] ?? 0;
      const maxed = level >= 3;
      const cost = maxed ? 0 : spec.costs[level];
      const canAfford = !maxed && save.cash >= cost;
      const curTierName = level > 0 ? spec.tierNames[level - 1] : 'Standar';
      const nextTierName = !maxed ? spec.tierNames[level] : 'Maksimal';

      const card = document.createElement('article');
      card.className = 'upgrade-item';

      const top = document.createElement('div');
      top.className = 'upgrade-top';

      const h3 = document.createElement('h3');
      h3.className = 'upgrade-name';
      h3.textContent = spec.name;

      const badge = document.createElement('span');
      badge.className = 'upgrade-level';
      badge.textContent = maxed ? `Lv.3 ${curTierName}` : `Lv.${level} ${curTierName}`;

      top.append(h3, badge);

      const eff = document.createElement('p');
      eff.className = 'upgrade-effect';
      eff.textContent = spec.effectPerLevel;

      const btnRow = document.createElement('div');
      btnRow.className = 'finance-btn-row';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = maxed ? 'btn btn-ghost btn-sm' : 'btn btn-primary btn-sm';
      btn.disabled = !canAfford;
      const shortPrice = `${Math.round(cost / 1000)}rb`;
      btn.textContent = maxed
        ? 'Maksimal'
        : `${nextTierName} (Rp${shortPrice})`;
      btn.addEventListener('click', () => this.callbacks.onBuyUpgrade(spec.key));
      btnRow.append(btn);

      if (spec.key === 'knalpot') {
        const testBtn = document.createElement('button');
        testBtn.type = 'button';
        testBtn.className = 'btn btn-secondary btn-sm';
        testBtn.textContent = 'Tes Suara';
        testBtn.addEventListener('click', () => this.callbacks.onTestExhaust(level));
        btnRow.append(testBtn);
      }

      card.append(top, eff, btnRow);
      this.bengkelList.append(card);
    }

    // Tab 2: Buy / Switch Motorcycles (6 models) & Bike Repaint.
    this.bengkelBikesList.innerHTML = '';
    for (const bike of BIKE_MODELS) {
      const owned = save.ownedBikes.includes(bike.id);
      const active = save.profile.bikeModel === bike.id;
      const canBuy = !owned && save.cash >= bike.price;

      const card = document.createElement('article');
      card.className = 'upgrade-item';

      const top = document.createElement('div');
      top.className = 'upgrade-top';

      const h3 = document.createElement('h3');
      h3.className = 'upgrade-name';
      h3.textContent = bike.name;

      const badge = document.createElement('span');
      badge.className = 'upgrade-level';
      badge.textContent = active ? 'Dipakai' : owned ? 'Dimiliki' : formatRupiah(bike.price);

      top.append(h3, badge);

      const desc = document.createElement('p');
      desc.className = 'upgrade-desc';
      desc.textContent = bike.tagline;

      const statsWrap = document.createElement('div');
      statsWrap.className = 'bengkel-bike-stats';
      statsWrap.setAttribute('aria-hidden', 'true');
      const specRows: Array<[string, number]> = [
        ['Laju', Math.round(Math.min(100, 56 + bike.speedBonus * 58))],
        ['Lincah', Math.round(Math.min(100, (bike.turnMult - 0.72) * 210))],
        ['Banjir', Math.round(Math.min(100, 42 + bike.floodMitigation * 150))],
      ];
      for (const [label, pct] of specRows) {
        const s = document.createElement('div');
        s.className = 'bengkel-bike-stat';
        const lbl = document.createElement('span');
        lbl.textContent = label;
        const track = document.createElement('span');
        track.className = 'bike-stat-track';
        const fill = document.createElement('span');
        fill.className = 'bike-stat-fill';
        fill.style.width = `${pct}%`;
        track.append(fill);
        s.append(lbl, track);
        statsWrap.append(s);
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = active
        ? 'btn btn-ghost btn-sm'
        : owned
          ? 'btn btn-secondary btn-sm'
          : 'btn btn-primary btn-sm';
      btn.disabled = active || (!owned && !canBuy);
      btn.textContent = active
        ? 'Sedang Dipakai'
        : owned
          ? 'Pakai Motor Ini'
          : canBuy
            ? `Beli & Pakai (${formatRupiah(bike.price)})`
            : `Butuh ${formatRupiah(bike.price)}`;
      btn.addEventListener('click', () => this.callbacks.onBuyOrEquipBike(bike.id));

      card.append(top, desc, statsWrap, btn);
      this.bengkelBikesList.append(card);
    }

    this.bengkelBikeColors.innerHTML = '';
    for (const sw of BIKE_COLOR_SWATCHES) {
      const isCur = save.profile.bikeColor.toLowerCase() === sw.hex.toLowerCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.backgroundColor = sw.hex;
      btn.setAttribute('aria-label', `Cat motor ${sw.label}`);
      btn.setAttribute('aria-pressed', String(isCur));
      btn.disabled = isCur || save.cash < REPAINT_BIKE_COST;
      btn.title = isCur ? `${sw.label} (Dipakai)` : `${sw.label} (${formatRupiah(REPAINT_BIKE_COST)})`;
      btn.addEventListener('click', () => this.callbacks.onRepaint('bike', sw.hex));
      this.bengkelBikeColors.append(btn);
    }

    // Tab 3: Helmets (4 models + color) & Jackets (4 models + color).
    this.bengkelHelmetsList.innerHTML = '';
    for (const helm of HELMET_STYLES) {
      const owned = save.ownedHelmetStyles.includes(helm.id);
      const active = save.profile.helmetStyle === helm.id;
      const canBuy = !owned && save.cash >= helm.price;

      const card = document.createElement('article');
      card.className = 'upgrade-item';

      const top = document.createElement('div');
      top.className = 'upgrade-top';

      const h3 = document.createElement('h3');
      h3.className = 'upgrade-name';
      h3.textContent = helm.name;

      const badge = document.createElement('span');
      badge.className = 'upgrade-level';
      badge.textContent = active ? 'Dipakai' : owned ? 'Dimiliki' : formatRupiah(helm.price);

      top.append(h3, badge);

      const desc = document.createElement('p');
      desc.className = 'upgrade-desc';
      desc.textContent = helm.tagline;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = active
        ? 'btn btn-ghost btn-sm'
        : owned
          ? 'btn btn-secondary btn-sm'
          : 'btn btn-primary btn-sm';
      btn.disabled = active || (!owned && !canBuy);
      btn.textContent = active
        ? 'Sedang Dipakai'
        : owned
          ? 'Pakai Helm Ini'
          : canBuy
            ? `Beli & Pakai (${formatRupiah(helm.price)})`
            : `Butuh ${formatRupiah(helm.price)}`;
      btn.addEventListener('click', () => this.callbacks.onBuyOrEquipHelmetStyle(helm.id));

      card.append(top, desc, btn);
      this.bengkelHelmetsList.append(card);
    }

    this.bengkelHelmetColors.innerHTML = '';
    for (const sw of HELMET_COLOR_SWATCHES) {
      const isCur = (save.profile.helmetColor ?? '').toLowerCase() === sw.hex.toLowerCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.backgroundColor = sw.hex;
      btn.setAttribute('aria-label', `Warna helm ${sw.label}`);
      btn.setAttribute('aria-pressed', String(isCur));
      btn.disabled = isCur || save.cash < REPAINT_HELMET_COST;
      btn.title = isCur ? `${sw.label} (Dipakai)` : `${sw.label} (${formatRupiah(REPAINT_HELMET_COST)})`;
      btn.addEventListener('click', () => this.callbacks.onRepaint('helmet', sw.hex));
      this.bengkelHelmetColors.append(btn);
    }

    this.bengkelJacketsList.innerHTML = '';
    for (const jacket of JACKET_STYLES) {
      const owned = save.ownedJacketStyles.includes(jacket.id);
      const active = save.profile.jacketStyle === jacket.id;
      const canBuy = !owned && save.cash >= jacket.price;

      const card = document.createElement('article');
      card.className = 'upgrade-item';

      const top = document.createElement('div');
      top.className = 'upgrade-top';

      const h3 = document.createElement('h3');
      h3.className = 'upgrade-name';
      h3.textContent = jacket.name;

      const badge = document.createElement('span');
      badge.className = 'upgrade-level';
      badge.textContent = active ? 'Dipakai' : owned ? 'Dimiliki' : formatRupiah(jacket.price);

      top.append(h3, badge);

      const desc = document.createElement('p');
      desc.className = 'upgrade-desc';
      desc.textContent = jacket.tagline;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = active
        ? 'btn btn-ghost btn-sm'
        : owned
          ? 'btn btn-secondary btn-sm'
          : 'btn btn-primary btn-sm';
      btn.disabled = active || (!owned && !canBuy);
      btn.textContent = active
        ? 'Sedang Dipakai'
        : owned
          ? 'Pakai Jaket Ini'
          : canBuy
            ? `Beli & Pakai (${formatRupiah(jacket.price)})`
            : `Butuh ${formatRupiah(jacket.price)}`;
      btn.addEventListener('click', () => this.callbacks.onBuyOrEquipJacketStyle(jacket.id));

      card.append(top, desc, btn);
      this.bengkelJacketsList.append(card);
    }

    this.bengkelJacketColors.innerHTML = '';
    for (const sw of JACKET_SWATCHES) {
      const isCur = save.profile.jacketColor.toLowerCase() === sw.hex.toLowerCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.backgroundColor = sw.hex;
      btn.setAttribute('aria-label', `Jaket ${sw.label}`);
      btn.setAttribute('aria-pressed', String(isCur));
      btn.disabled = isCur || save.cash < REPAINT_JACKET_COST;
      btn.title = isCur ? `${sw.label} (Dipakai)` : `${sw.label} (${formatRupiah(REPAINT_JACKET_COST)})`;
      btn.addEventListener('click', () => this.callbacks.onRepaint('jacket', sw.hex));
      this.bengkelJacketColors.append(btn);
    }
  }

  public showRecap(summary: DaySummaryData): void {
    this.recapDayCode.textContent = `REKAP ${summary.dayName.toUpperCase()} - MINGGU ${summary.week}`;
    this.recapEndNote.textContent =
      summary.endReason === 'fainted'
        ? 'KELELAHAN - DITOLONG SESAMA OJOL KE KONTRAKAN'
        : summary.endReason === 'home_sleep'
          ? 'TIDUR NYENYAK DI KONTRAKAN RT 04'
          : summary.endReason === 'midnight_24'
            ? 'PUKUL 24:00 TENGAH MALAM - OTOMATIS PULANG'
            : summary.endReason === 'rest_22'
              ? 'PULANG ISTIRAHAT AMAN SEBELUM LEMBUR'
              : 'SHIFT HARIAN SELESAI';

    if (summary.rentNotice) {
      this.recapRentNotice.hidden = false;
      this.recapRentNotice.textContent = summary.rentNotice;
    } else {
      this.recapRentNotice.hidden = true;
    }

    const ch = getCurrentChapterDef(summary.storyChapter);
    const tierName =
      summary.tupoClaimedTier >= 3
        ? 'Tupo Emas'
        : summary.tupoClaimedTier === 2
          ? 'Tupo Perak'
          : summary.tupoClaimedTier === 1
            ? 'Tupo Perunggu'
            : 'Belum Tupo';
    this.recapStoryBox.hidden = false;
    this.recapStoryBox.innerHTML = '';
    const head = document.createElement('strong');
    head.textContent = `${ch.code} (${ch.title}) | Tupo Hari Ini: ${summary.tupoPoints} poin (${tierName})`;
    this.recapStoryBox.append(head);
    if (summary.dailyJournal.length > 0) {
      const ul = document.createElement('ul');
      for (const note of summary.dailyJournal) {
        const li = document.createElement('li');
        li.textContent = note;
        ul.append(li);
      }
      this.recapStoryBox.append(ul);
    }

    this.recapEarned.textContent = formatRupiah(summary.totalEarned);
    this.recapCounts.textContent = `${summary.onTimeCount} tepat / ${summary.lateCount} telat`;
    this.recapRating.textContent = `${summary.rating.toFixed(1)} / 5.0`;
    this.recapCash.textContent = formatRupiah(summary.cashTotal);

    const rankRows = summary.leaderboard
      .map(
        (entry, idx) => `<tr class="${entry.isPlayer ? 'recap-row-player' : ''}">
          <td>#${idx + 1}</td>
          <td>${entry.name}</td>
          <td>${entry.brand}</td>
          <td>${entry.delivered} order</td>
          <td>${formatRupiah(entry.earnings)}</td>
        </tr>`
      )
      .join('');

    this.recapLeaderboardWrap.innerHTML = `<p class="recap-section-label">Peringkat Ojol Kota Sinarjaya</p>
      <table class="recap-table">
        <thead>
          <tr>
            <th>Pos</th>
            <th>Kurir</th>
            <th>Armada</th>
            <th>Order</th>
            <th>Omzet</th>
          </tr>
        </thead>
        <tbody>${rankRows}</tbody>
      </table>`;

    if (summary.records.length === 0) {
      this.recapRecordsWrap.innerHTML = `<p class="recap-empty">
        Belum ada orderan yang selesai diantar hari ini. Terima penawaran dengan tombol Y,
        jemput di ring kuning, lalu antar ke ring tujuan dan tekan F.
      </p>`;
    } else {
      const rows = summary.records
        .map((r) => {
          const statusClass = r.ghostTwist
            ? 'recap-status-late'
            : r.onTime
              ? 'recap-status-ok'
              : 'recap-status-late';
          const statusLabel = r.ghostTwist
            ? 'Mistis (Daun Kering)'
            : r.onTime
              ? r.rainSurge
                ? 'Hujan +30%'
                : r.nightBonus
                  ? 'Bonus Malam'
                  : r.fastBonus
                    ? 'Cepat (+Tip)'
                    : 'Tepat Waktu'
              : 'Telat (Dipangkas)';
          return `<tr>
            <td>${r.pickupName} -> ${r.spotName}</td>
            <td>${r.itemLabel}</td>
            <td class="${statusClass}">${statusLabel}</td>
            <td>${formatRupiah(r.reward)}</td>
          </tr>`;
        })
        .join('');

      this.recapRecordsWrap.innerHTML = `<p class="recap-section-label">Riwayat Pengantaran &amp; Ojek</p>
        <table class="recap-table">
        <thead>
          <tr>
            <th>Rute Jemput -> Antar</th>
            <th>Orderan</th>
            <th>Status</th>
            <th>Pendapatan</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
    }
  }

  private getActiveModalDialog(): HTMLElement | null {
    const dialogs = [
      this.cutsceneOverlay,
      this.mapModal,
      this.howtoModal,
      this.homeModal,
      this.dilemmaModal,
      this.twistModal,
      this.facilityModal,
      this.overtimeModal,
      this.pauseModal,
      this.bengkelModal,
      this.recapModal,
    ];
    for (const d of dialogs) {
      if (!d.hidden) return d;
    }
    return null;
  }

  public syncScreens(
    mode: HudSnapshot['mode'],
    save: SaveData,
    openedFromTitle = false,
    atKontrakan = true
  ): void {
    const isModalMode =
      mode === 'home' ||
      mode === 'dilemma' ||
      mode === 'twist' ||
      mode === 'facility' ||
      mode === 'overtime' ||
      mode === 'paused' ||
      mode === 'bengkel' ||
      mode === 'recap';
    if (isModalMode && !this.wasModalOpen && document.activeElement instanceof HTMLElement) {
      this.lastFocusedBeforeModal = document.activeElement;
    }
    const closingModal = !isModalMode && this.wasModalOpen;
    this.wasModalOpen = isModalMode;

    const isFront =
      mode === 'title' || mode === 'setup' || mode === 'intro' || mode === 'cutscene';
    this.titleScreen.hidden = mode !== 'title';
    this.setupScreen.hidden = mode !== 'setup';
    this.introOverlay.hidden = mode !== 'intro';
    this.cutsceneOverlay.hidden = mode !== 'cutscene';
    this.hudLayer.hidden = isFront;
    this.speechLayer.hidden = isFront;
    this.homeModal.hidden = mode !== 'home';
    this.dilemmaModal.hidden = mode !== 'dilemma';
    this.twistModal.hidden = mode !== 'twist';
    this.facilityModal.hidden = mode !== 'facility';
    this.overtimeModal.hidden = mode !== 'overtime';
    this.pauseModal.hidden = mode !== 'paused';
    this.bengkelModal.hidden = mode !== 'bengkel';
    this.recapModal.hidden = mode !== 'recap';
    if (mode !== 'title') this.howtoModal.hidden = true;
    if (mode !== 'playing') this.mapModal.hidden = true;

    const endShiftBtn = document.getElementById('btn-pause-end-shift') as HTMLButtonElement;
    const menuBtn = document.getElementById('btn-pause-menu') as HTMLButtonElement;
    const resumeBtn = document.getElementById('btn-pause-resume') as HTMLButtonElement;

    if (mode === 'setup') {
      this.setupScreen.scrollTop = 0;
      this.dashNameInput.focus({ preventScroll: true });
    } else if (mode === 'intro') {
      this.btnIntroNext.focus({ preventScroll: true });
    } else if (mode === 'cutscene') {
      this.btnCutsceneNext.focus({ preventScroll: true });
    } else if (mode === 'home') {
      this.setHomeTab(this.activeHomeTab);
      this.renderHomeBook(save, atKontrakan);
      this.homeModal.scrollTop = 0;
      (document.getElementById('btn-home-close') as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
    } else if (mode === 'dilemma') {
      this.dilemmaModal.scrollTop = 0;
      this.btnDilemmaA.focus({ preventScroll: true });
    } else if (mode === 'twist') {
      this.twistModal.scrollTop = 0;
      this.btnTwistAccept.focus({ preventScroll: true });
    } else if (mode === 'facility') {
      this.facilityModal.scrollTop = 0;
      (document.getElementById('btn-fac-close') as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
    } else if (mode === 'paused') {
      endShiftBtn.hidden = openedFromTitle;
      menuBtn.hidden = openedFromTitle;
      this.clockJumpWrap.hidden = openedFromTitle;
      resumeBtn.textContent = openedFromTitle ? 'Tutup Pengaturan' : 'Lanjutkan Narik';
      this.saveCodeStatus.textContent = '';
      this.setSettingsTab(this.activeSettingsTab);
      this.pauseModal.scrollTop = 0;
      (document.getElementById(`tab-set-${this.activeSettingsTab}`) as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
    } else if (mode === 'overtime') {
      this.overtimeModal.scrollTop = 0;
      (document.getElementById('btn-overtime-rest') as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
    } else if (mode === 'bengkel') {
      this.setBengkelTab(this.activeBengkelTab);
      this.renderBengkel(save);
      this.bengkelModal.scrollTop = 0;
      this.tabBengkelUpgrades.focus({ preventScroll: true });
    } else if (mode === 'recap') {
      this.recapModal.scrollTop = 0;
      (document.getElementById('btn-recap-next-day') as HTMLButtonElement)?.focus({
        preventScroll: true,
      });
    } else if (closingModal && this.lastFocusedBeforeModal && this.lastFocusedBeforeModal.isConnected) {
      const target = this.lastFocusedBeforeModal;
      this.lastFocusedBeforeModal = null;
      if (mode === 'title') {
        target.focus({ preventScroll: true });
      }
    }
  }

  public updateHud(snap: HudSnapshot): void {
    if (snap.mode === 'intro' && snap.introBeat) {
      this.introTag.textContent = snap.introBeat.tag;
      this.introTitle.textContent = snap.introBeat.title;
      this.introCaption.textContent = snap.introBeat.caption;
      this.introProgressFill.style.width = `${Math.round(snap.introBeat.progress * 100)}%`;
      this.btnIntroNext.textContent =
        snap.introBeat.step >= snap.introBeat.total ? 'Mulai Narik (Space)' : 'Lanjut (Space)';
      return;
    }
    if (snap.mode === 'title' || snap.mode === 'setup' || snap.mode === 'cutscene') return;

    this.lastSpbuQueueCount = snap.spbuQueue.queueCount;
    this.lastSpbuRareDrama = snap.spbuQueue.isRareDrama;

    this.hudDayBadge.textContent = snap.isWeekend
      ? `${snap.dayName.slice(0, 3).toUpperCase()} x${snap.dayName === 'Minggu' ? '2' : '1.5'}`
      : snap.dayName.toUpperCase();
    this.hudZoneName.textContent = snap.zoneLabel;
    this.hudNotebookDot.hidden = snap.unreadStoryCount <= 0;
    this.hudNotebookDot.textContent = String(snap.unreadStoryCount);
    this.phoneLiveClock.textContent = snap.clockText;
    this.hudTupoPill.classList.toggle('is-gold', snap.tupoClaimedTier >= 3);
    this.hudTupoPill.textContent =
      snap.tupoClaimedTier >= 3
        ? `Tupo Emas (${snap.tupoPoints})`
        : `Tupo ${snap.tupoPoints}/${snap.tupoNextTarget}`;
    this.hudHotspotPill.hidden = !snap.inHotspot;
    if (snap.inHotspot) {
      this.hudHotspotPill.textContent = `Zona Gacor +25%`;
      this.hudHotspotPill.title = snap.hotspotLabel;
    }
    this.hudClock.textContent = snap.clockText;
    this.hudClock.classList.toggle('is-warn-text', snap.overtimeActive);
    this.hudCash.textContent = formatRupiah(snap.cash);

    const tierLabel =
      snap.accountTier === 'gacor' ? 'Gacor' : snap.accountTier === 'anyep' ? 'Anyep' : 'Normal';
    this.hudRating.textContent = `${snap.rating.toFixed(1)} ${tierLabel}`;
    this.hudRating.className = `hud-rating-pill tier-${snap.accountTier}`;

    // 3 Survival Micro-Bars.
    this.barFuelVal.textContent = snap.lowFuel ? `${snap.fuel}%!` : `${snap.fuel}%`;
    this.barFuelFill.style.width = `${snap.fuel}%`;
    this.meterFuel.classList.toggle('is-low', snap.lowFuel);

    this.barStaminaVal.textContent = snap.needsCoffee ? `${snap.stamina}%!` : `${snap.stamina}%`;
    this.barStaminaFill.style.width = `${snap.stamina}%`;
    this.meterStamina.classList.toggle('is-low', snap.needsCoffee);

    this.barDurabilityVal.textContent = snap.lowDurability
      ? `${snap.durability}%!`
      : `${snap.durability}%`;
    this.barDurabilityFill.style.width = `${snap.durability}%`;
    this.meterDurability.classList.toggle('is-low', snap.lowDurability);

    // Environment status pill (Order Terakhir / Dorong Motor / Berteduh / Surge Hujan).
    this.hudEnvBadge.className = 'hud-env-pill';
    if (snap.finishingLastOrder) {
      this.hudEnvBadge.hidden = false;
      this.hudEnvBadge.classList.add('is-warn');
      this.hudEnvBadge.textContent = 'Order Terakhir';
    } else if (snap.pushingBike) {
      this.hudEnvBadge.hidden = false;
      this.hudEnvBadge.classList.add('is-warn');
      this.hudEnvBadge.textContent =
        snap.pushReason === 'both'
          ? 'Dorong Motor (Bensin 0% & Mogok)'
          : snap.pushReason === 'service'
            ? 'Dorong Motor (Mogok - Perlu Servis)'
            : 'Dorong Motor (Bensin Habis)';
    } else if (snap.sheltered) {
      this.hudEnvBadge.hidden = false;
      this.hudEnvBadge.textContent = 'Berteduh';
    } else if (snap.rainSurgeActive) {
      this.hudEnvBadge.hidden = false;
      this.hudEnvBadge.classList.add('is-surge');
      this.hudEnvBadge.textContent = 'Hujan Surge +30%';
    } else {
      this.hudEnvBadge.hidden = true;
      this.hudEnvBadge.textContent = '';
    }

    // Floating in-world clickable buy/interact prompt right above nearby stall or facility!
    const fp = snap.facilityPrompt;
    if (fp && !snap.parkingPrompt) {
      const isTouch = document.documentElement.classList.contains('is-touch-device');
      this.worldFacilityPrompt.hidden = false;
      this.worldFacilityPrompt.className = `world-buy-prompt tone-${fp.tone}`;
      this.worldFacilityPrompt.style.left = `${Math.round(fp.screenX)}px`;
      this.worldFacilityPrompt.style.top = `${Math.round(fp.screenY)}px`;
      this.worldPromptKey.textContent = isTouch ? 'TAP' : fp.keyHint;
      this.worldPromptAction.textContent = fp.actionLabel;
      this.worldPromptPrice.textContent = fp.priceHint;
      this.worldPromptPrice.hidden = !fp.priceHint;
      this.worldFacilityPrompt.setAttribute(
        'aria-label',
        isTouch
          ? `${fp.actionLabel} (${fp.priceHint}) ketuk untuk buka`
          : `${fp.actionLabel} (${fp.priceHint}) tekan ${fp.keyHint}`
      );
    } else {
      this.worldFacilityPrompt.hidden = true;
    }

    this.hudRank.textContent = `#${snap.playerRank}/${snap.totalCompetitors}`;
    this.hudFps.textContent = `${snap.fps} FPS`;

    if (snap.gpsGuidance) {
      this.hudGpsBar.hidden = false;
      this.hudGpsBar.className = `minimap-gps-bar tone-${snap.gpsGuidance.tone}`;
      this.hudGpsText.textContent = snap.gpsGuidance.instruction;
      this.hudGpsDest.textContent = snap.gpsGuidance.destinationLabel ?? '';
      this.hudGpsDest.hidden = !snap.gpsGuidance.destinationLabel;
      if (this.lastGpsArrowKey !== snap.gpsGuidance.arrow) {
        this.lastGpsArrowKey = snap.gpsGuidance.arrow;
        const svgMap: Record<string, string> = {
          straight:
            '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 14V3"/><path d="M4 7l4-4 4 4"/></svg>',
          left:
            '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 14V7H4"/><path d="M7 4L4 7l3 3"/></svg>',
          right:
            '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14V7h8"/><path d="M9 4l3 3-3 3"/></svg>',
          uturn:
            '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 14V6a3 3 0 0 0-6 0v5"/><path d="M2.5 8.5L5 11l2.5-2.5"/></svg>',
          arrived:
            '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5a4.2 4.2 0 0 0-4.2 4.2c0 3.2 4.2 8.8 4.2 8.8s4.2-5.6 4.2-8.8A4.2 4.2 0 0 0 8 1.5zm0 5.7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>',
        };
        this.hudGpsIcon.innerHTML = svgMap[snap.gpsGuidance.arrow] ?? svgMap.straight;
      }
    } else {
      this.hudGpsBar.hidden = true;
    }

    if (snap.emergencyCompass) {
      this.hudEmergencyLine.hidden = false;
      this.hudEmergencyLine.classList.toggle('is-pin', snap.emergencyCompass.kind === 'pin');
      this.hudEmergencyLine.textContent =
        snap.emergencyCompass.kind === 'pin'
          ? `Pin GPS: ${snap.emergencyCompass.label}`
          : `Darurat: ${snap.emergencyCompass.label}`;
    } else {
      this.hudEmergencyLine.hidden = true;
    }

    const isFpv = snap.cameraMode === 'fpv';
    this.hudLayer.classList.toggle('is-fpv-mode', isFpv);
    this.hudCameraBtn.setAttribute('aria-pressed', String(isFpv));

    this.desktopMountBtn.disabled = !snap.canToggleMount;
    this.desktopMountLabel.textContent = snap.mountHint;

    this.touchMountBtn.disabled = !snap.canToggleMount;
    this.touchMountBtn.textContent = snap.onFoot ? 'NAIK' : 'TURUN';

    // SPBU Queue waiting progress strip.
    if (snap.spbuQueue.isRefueling) {
      this.spbuQueueBar.hidden = false;
      const sec = Math.max(0, Math.ceil(snap.spbuQueue.waitRemainingSec));
      this.spbuQueueText.textContent = `Mengisi bensin di SPBU... (${sec}d)`;
      const donePct =
        snap.spbuQueue.waitTotalSec > 0
          ? Math.max(
              0,
              Math.min(
                100,
                ((snap.spbuQueue.waitTotalSec - snap.spbuQueue.waitRemainingSec) /
                  snap.spbuQueue.waitTotalSec) *
                  100
              )
            )
          : 100;
      this.spbuQueueFill.style.width = `${donePct}%`;
    } else {
      this.spbuQueueBar.hidden = true;
    }

    // Tukang Parkir Liar mini prompt.
    if (snap.parkingPrompt) {
      this.parkirPrompt.hidden = false;
      this.parkirPromptText.textContent = `Tukang Parkir (${snap.parkingPrompt.locationName}): Keluar Bang!`;
    } else {
      this.parkirPrompt.hidden = true;
    }

    this.hudConditionTag.classList.remove('is-spooky');
    if (snap.nightThreat === 'begal') {
      this.hudConditionTag.hidden = false;
      this.hudConditionTag.textContent = 'AWAS BEGAL!';
    } else if (snap.nightThreat === 'hantu') {
      this.hudConditionTag.hidden = false;
      this.hudConditionTag.classList.add('is-spooky');
      this.hudConditionTag.textContent = 'Merinding...';
    } else if (snap.crashed) {
      this.hudConditionTag.hidden = false;
      this.hudConditionTag.textContent = 'Motor jatuh';
    } else if (snap.pushingBike) {
      this.hudConditionTag.hidden = false;
      this.hudConditionTag.textContent =
        snap.pushReason === 'service'
          ? 'Motor mogok - dorong ke Bengkel (B)'
          : snap.pushReason === 'both'
            ? 'Bensin habis & mogok - dorong motor'
            : 'Bensin habis - dorong ke SPBU (S)';
    } else if (snap.inFlood) {
      this.hudConditionTag.hidden = false;
      this.hudConditionTag.textContent = 'Banjir';
    } else if (snap.finishingLastOrder) {
      this.hudConditionTag.hidden = false;
      this.hudConditionTag.textContent = 'Selesaikan Order Terakhir';
    } else if (snap.overtimeActive) {
      this.hudConditionTag.hidden = false;
      this.hudConditionTag.textContent = 'Lembur (Rawan)';
    } else {
      this.hudConditionTag.hidden = true;
      this.hudConditionTag.textContent = '';
    }

    if (snap.statusBanner) {
      this.hudBanner.hidden = false;
      this.hudBanner.textContent = snap.statusBanner.text;
      this.hudBanner.className = `hud-toast tone-${snap.statusBanner.tone}`;
    } else {
      this.hudBanner.hidden = true;
    }

    // Incoming Order Offer Card swaps cleanly into the Order Strip slot!
    if (snap.pendingOffer && !snap.activeOrder) {
      const offer = snap.pendingOffer;
      this.orderPanel.hidden = true;
      this.orderOfferCard.hidden = false;
      this.offerTypeBadge.textContent =
        offer.orderType === 'ghost_ojek'
          ? 'OJEK MALAM'
          : offer.orderType === 'ojek'
            ? 'OJEK'
            : offer.orderType === 'batch'
              ? 'BORONGAN 2x'
              : offer.orderType === 'heavy_cargo'
                ? 'KARGO BERAT'
                : offer.orderType === 'terminal_express'
                  ? 'TERMINAL KILAT'
                  : offer.isPklOrigin
                    ? 'KULINER PKL'
                    : 'PAKET';
      const bonusTags: string[] = [];
      if (offer.rainSurge) bonusTags.push('HUJAN +30%');
      if (offer.hotspotBonus) bonusTags.push('GACOR +25%');
      if (offer.vipSenderId) bonusTags.push('VIP');
      this.offerSurgeBadge.hidden = bonusTags.length === 0;
      if (bonusTags.length > 0) this.offerSurgeBadge.textContent = bonusTags.join(' · ');
      this.offerTimer.textContent = `${Math.ceil(offer.expiresIn)}d`;
      this.offerRoute.textContent = offer.secondSpotName
        ? `${offer.pickupName} -> ${offer.spotName} -> ${offer.secondSpotName}`
        : `${offer.pickupName} -> ${offer.spotName}`;
      this.offerItem.textContent = `${offer.itemLabel} (${offer.distanceMeters} m)`;
      this.offerFare.textContent = formatRupiah(offer.estimatedFare);
      const pct = Math.max(0, Math.min(100, (offer.expiresIn / Math.max(1, offer.maxExpires)) * 100));
      this.offerProgressFill.style.width = `${pct}%`;
    } else {
      this.orderOfferCard.hidden = true;
      this.orderPanel.hidden = false;

      if (snap.activeOrder) {
        const o = snap.activeOrder;
        const cat = PACKAGE_CATALOG[o.packageType];
        const isPickup = o.stage === 'pickup';
        const isOjek = o.orderType === 'ojek';
        const isGhost = o.orderType === 'ghost_ojek';
        const isStory = o.orderType === 'story_quest';
        const isBatch = Boolean(o.batchTotalStops && o.batchTotalStops > 1);
        const isHeavy = Boolean(o.isHeavyCargo);
        const isExpress = o.orderType === 'terminal_express';

        this.orderPanel.classList.remove('is-standby');
        this.orderPanel.classList.toggle('is-pickup', isPickup);
        this.orderPanel.classList.toggle('is-late', !isPickup && o.isLate);
        this.orderPanel.classList.toggle('is-ojek', !isPickup && isOjek);
        this.orderPanel.classList.toggle('is-ghost', isGhost);

        if (isPickup) {
          this.orderType.textContent = isGhost
            ? 'JEMPUT MALAM'
            : isOjek
              ? 'JEMPUT OJEK'
              : isStory
                ? 'MISI WARGA'
                : isBatch
                  ? 'PICKUP 2x'
                  : isHeavy
                    ? 'KARGO BERAT'
                    : isExpress
                      ? 'TERMINAL KILAT'
                      : o.isContested
                        ? 'REBUTAN'
                        : 'PICKUP';
          this.orderTimer.textContent = isOjek || isGhost ? 'Tekan F' : 'Ambil';
          this.orderTimer.classList.toggle('is-urgent', o.isContested || isExpress);
          this.orderSpot.textContent = o.pickupName;
          this.orderItem.textContent = o.secondSpotName
            ? `${o.itemLabel} -> ${o.spotName} -> ${o.secondSpotName}`
            : `${o.itemLabel} -> ${o.spotName}`;
          this.orderDistance.textContent = `${snap.distanceToTarget} m`;
          this.orderProgressFill.style.width = '100%';
        } else {
          this.orderType.textContent = isGhost
            ? 'OJEK MALAM'
            : isOjek
              ? 'ANTAR OJEK'
              : isStory && isBatch
                ? `MISI ${o.batchStopIndex}/${o.batchTotalStops}`
                : isStory
                  ? 'MISI WARGA'
                  : isBatch
                    ? `ANTAR ${o.batchStopIndex}/${o.batchTotalStops}`
                    : isHeavy
                      ? `KARGO (${o.integrity}/${o.maxIntegrity})`
                      : isExpress
                        ? 'TERMINAL KILAT'
                        : o.packageType === 'pecah_belah'
                          ? `ANTAR (${o.integrity}/${o.maxIntegrity})`
                          : 'ANTAR';
          const sec = Math.ceil(o.timeLeft);
          this.orderTimer.textContent = o.isLate ? 'TELAT' : `${sec}d`;
          this.orderTimer.classList.toggle('is-urgent', o.isLate || sec <= 8);
          this.orderSpot.textContent = `${o.spotName} (${o.customerName})`;
          this.orderItem.textContent =
            isOjek || isGhost || isStory || isHeavy || isExpress || isBatch
              ? o.itemLabel
              : `${cat.label} · ${o.itemLabel}`;
          this.orderDistance.textContent = `${snap.distanceToTarget} m`;
          const pct = Math.max(0, Math.min(100, (o.timeLeft / Math.max(1, o.maxTime)) * 100));
          this.orderProgressFill.style.width = `${pct}%`;
        }
      } else {
        this.orderPanel.classList.remove('is-late', 'is-pickup', 'is-ojek', 'is-ghost');
        this.orderPanel.classList.add('is-standby');
        const isSepi = snap.orderDemand === 'sepi';
        this.orderType.textContent = isSepi ? 'SEPI' : 'SIAP';
        this.orderTimer.textContent = isSepi ? 'Anyep' : `${snap.deliveredToday} selesai`;
        this.orderTimer.classList.remove('is-urgent');
        this.orderSpot.textContent = snap.onFoot
          ? 'Kembali ke motor (F)'
          : isSepi
            ? 'Sepi, mampir Warkop (K)'
            : 'Menunggu order...';
        this.orderItem.textContent = isSepi
          ? 'Mampir ngopi di Warkop (ikon K)'
          : `Selesai hari ini: ${snap.deliveredToday} order`;
        this.orderDistance.textContent = '-';
        this.orderProgressFill.style.width = isSepi ? '25%' : '100%';
      }
    }

    this.renderSpeechBubbles(snap.speechBubbles);
  }

  private renderSpeechBubbles(bubbles: SpeechBubbleView[]): void {
    const sig = bubbles
      .map((b) => `${b.id}:${b.text}:${Math.round(b.screenX / 2)}:${Math.round(b.screenY / 2)}`)
      .join('|');
    if (sig === this.lastBubbleSignature) return;
    this.lastBubbleSignature = sig;

    for (let i = 0; i < this.speechBubblePool.length; i++) {
      const slot = this.speechBubblePool[i];
      const b = bubbles[i];
      if (!b) {
        slot.root.hidden = true;
        continue;
      }
      slot.root.hidden = false;
      slot.root.className = `speech-bubble tone-${b.tone}`;
      slot.root.style.left = `${b.screenX}px`;
      slot.root.style.top = `${b.screenY}px`;
      slot.speaker.textContent = b.speaker;
      slot.text.textContent = b.text;
    }
  }
}
