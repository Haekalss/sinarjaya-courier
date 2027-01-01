export type ZoneId = 'utara' | 'pusat' | 'barat' | 'timur' | 'selatan';

export type WeatherPhaseId =
  | 'pagi'
  | 'siang'
  | 'sore_hujan'
  | 'banjir'
  | 'senja'
  | 'malam'
  | 'larut';

export type GraphicsQuality = 'ringan' | 'standar' | 'tinggi';

export type CameraViewMode = 'iso' | 'fpv';

export type MobileControlMode = 'joystick' | 'pedal';

export type CourierGender = 'cowo' | 'cewe';

export type BikeModelId = 'vespa' | 'matic' | 'bebek';

export type FaceState = 'normal' | 'blink' | 'happy' | 'surprised' | 'angry';

export type PackageType = 'reguler' | 'makanan' | 'pecah_belah';

export type OrderType = 'package' | 'ojek' | 'ghost_ojek';

export type OrderStage = 'pickup' | 'deliver';

export type OrderDemandState = 'ramai' | 'normal' | 'sepi';

export type AccountTier = 'gacor' | 'normal' | 'anyep';

export type FacilityType =
  | 'home'
  | 'spbu'
  | 'eceran'
  | 'warung'
  | 'warkop'
  | 'school'
  | 'bengkel'
  | 'pkl_hub'
  | 'vendor_stall'
  | 'minimarket'
  | 'mushola'
  | 'pos_ronda'
  | 'taman'
  | 'terminal'
  | 'material'
  | 'clinic';

export type VendorShiftId = 'pagi' | 'siang' | 'malam';

export interface ScheduledVendorMenuItem {
  dishName: string;
  cost: number;
  staminaGain: number;
  desc: string;
}

export interface ScheduledVendorSpec {
  id: string;
  name: string;
  signText: string;
  shift: VendorShiftId;
  openHour: number;
  closeHour: number;
  x: number;
  z: number;
  rotY: number;
  tarpColorIdx: number;
  signBg: string;
  signFg: string;
  signAccent: string;
  menu: ScheduledVendorMenuItem;
}

export type ConstructionStage = 'vacant' | 'stage0' | 'stage1' | 'stage2' | 'finished';

export interface ConstructionPlotSpec {
  id: string;
  districtName: string;
  buildingName: string;
  signText: string;
  signBg: string;
  signFg: string;
  signAccent: string;
  archKind: 'modern' | 'ruko' | 'office';
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  rotY: number;
  styleSeed: number;
}

export type RoadworkStage = 'inactive' | 'digging' | 'paving' | 'marking' | 'fresh';

export interface RoadworkPlotSpec {
  id: string;
  roadName: string;
  x: number;
  z: number;
  yaw: number;
  axis: 'x' | 'z';
  dirX: number;
  dirZ: number;
}

export interface ActiveRoadworkInfo {
  id: string;
  roadName: string;
  stage: RoadworkStage;
  stageLabel: string;
  progressPct: number;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  dirX: number;
  dirZ: number;
}

export interface RoadHazardSpec {
  id: string;
  kind: 'pothole' | 'speedbump';
  x: number;
  z: number;
  radius: number;
  rotY: number;
}

export type UpgradeKey = 'mesin' | 'knalpot' | 'helm' | 'ban' | 'suspensi' | 'tas';

export type UpgradeLevels = Record<UpgradeKey, number>;

export interface RoundaboutSpec {
  name: string;
  x: number;
  z: number;
  innerRadius: number;
  outerRadius: number;
}

export type SignalColor = 'green' | 'yellow' | 'red';

export interface TrafficLightState {
  id: string;
  name: string;
  x: number;
  z: number;
  nsSignal: SignalColor;
  ewSignal: SignalColor;
  phaseOffset: number;
}

export type TwistPerkId =
  | 'sinyal_5g'
  | 'doa_ibu'
  | 'kasur_empuk'
  | 'modif_motor'
  | 'jaket_badai'
  | 'kredit_motor'
  | 'asuransi_jalan';

export interface PlotTwistEvent {
  id: string;
  category: 'musibah' | 'godaan';
  title: string;
  story: string;
  debtAdded: number;
  creditor: string;
  badge: string;
  perkId: TwistPerkId;
  perkLabel: string;
}

export interface DebtItem {
  id: string;
  title: string;
  creditor: string;
  originalAmount: number;
  remainingAmount: number;
  category: 'awal' | 'kasbon' | 'kejadian';
}

export interface IntroBeatView {
  step: number;
  total: number;
  tag: string;
  title: string;
  caption: string;
  progress: number;
}

export interface CourierProfile {
  name: string;
  gender: CourierGender;
  jacketColor: string;
  bikeModel: BikeModelId;
  bikeColor: string;
  configured: boolean;
}

export interface SettingsState {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  audioBoostedV2?: boolean;
  audioBalancedV3?: boolean;
  bloom: boolean;
  quality: GraphicsQuality;
  cameraMode: CameraViewMode;
  cozyMode: boolean;
  showTouchControls: boolean;
  joystickSide?: 'left' | 'right';
  mobileControlMode?: MobileControlMode;
  reducedMotion: boolean;
  fixedWeather: WeatherPhaseId | 'auto';
}

export interface SavedLiveSession {
  active: boolean;
  hour: number;
  scooterX: number;
  scooterZ: number;
  scooterYaw: number;
  onFoot: boolean;
  footX: number;
  footZ: number;
  footYaw: number;
  onFlyover: boolean;
  deliveredToday: number;
  earnedToday: number;
  overtimeActive: boolean;
  restAdvisoryShown: boolean;
  manualPin: { label: string; x: number; z: number } | null;
}

export interface SaveData {
  version: number;
  cash: number;
  dayIndex: number;
  week: number;
  totalDelivered: number;
  totalLate: number;
  rating: number;
  bestDayIncome: number;
  // Fase 8 survival & endless hustle fields.
  fuel: number;
  stamina: number;
  durability: number;
  rentPaid: number;
  rentDueDay: number;
  debtRemaining: number;
  debtCycleTotal: number;
  debtItems: DebtItem[];
  introSeen: boolean;
  hustleChapter: number;
  usedTwistIds: string[];
  unlockedPerks: TwistPerkId[];
  badges: string[];
  urbanLegendsFound: string[];
  rejectStreak: number;
  lastSpbuDramaDay: number;
  profile: CourierProfile;
  ownedBikes: BikeModelId[];
  upgrades: UpgradeLevels;
  settings: SettingsState;
  liveSession?: SavedLiveSession | null;
}

export interface DeliverySpot {
  id: string;
  name: string;
  zone: ZoneId;
  x: number;
  z: number;
  facingAngle: number;
  isMerchant?: boolean;
  isPkl?: boolean;
  isSchool?: boolean;
  isRemoteNight?: boolean;
  customerPalette: {
    shirt: string;
    pants: string;
    skin: string;
    hair: string;
  };
}

export interface OrderOffer {
  id: number;
  orderType: OrderType;
  packageType: PackageType;
  pickupSpotId: string;
  pickupName: string;
  pickupZone: ZoneId;
  pickupX: number;
  pickupZ: number;
  spotId: string;
  spotName: string;
  zone: ZoneId;
  x: number;
  z: number;
  customerName: string;
  merchantName: string;
  itemLabel: string;
  estimatedFare: number;
  rainSurge: boolean;
  nightBonus: number;
  distanceMeters: number;
  expiresIn: number;
  maxExpires: number;
  isPklOrigin: boolean;
  isSchoolOrigin: boolean;
  ghostLegendTitle?: string;
}

export interface ActiveOrder {
  id: number;
  orderType: OrderType;
  stage: OrderStage;
  pickupSpotId: string;
  pickupName: string;
  pickupZone: ZoneId;
  pickupX: number;
  pickupZ: number;
  spotId: string;
  spotName: string;
  zone: ZoneId;
  x: number;
  z: number;
  customerName: string;
  merchantName: string;
  itemLabel: string;
  packageType: PackageType;
  timeLeft: number;
  maxTime: number;
  isLate: boolean;
  isContested: boolean;
  rivalName: string | null;
  integrity: number;
  maxIntegrity: number;
  baseReward: number;
  fastTip: number;
  nightBonus: number;
  rainSurge: boolean;
  weekendMultiplier: number;
  passengerBoarded: boolean;
  ghostLegendTitle?: string;
}

export interface DeliveryRecord {
  id: number;
  orderType: OrderType;
  pickupName: string;
  spotName: string;
  zone: ZoneId;
  itemLabel: string;
  packageType: PackageType;
  onTime: boolean;
  fastBonus: boolean;
  intactBonus: boolean;
  nightBonus: boolean;
  rainSurge: boolean;
  ghostTwist?: boolean;
  reward: number;
  remainingSeconds: number;
  isWeekend: boolean;
}

export interface OjolRankEntry {
  id: string;
  name: string;
  brand: string;
  delivered: number;
  earnings: number;
  isPlayer: boolean;
}

export interface SpeechBubbleView {
  id: string;
  speaker: string;
  text: string;
  tone: 'neutral' | 'angry' | 'happy' | 'parkir' | 'danger' | 'spooky' | 'police';
  priority: number;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface FacilityPromptView {
  id: string;
  name: string;
  actionLabel: string;
  priceHint: string;
  keyHint: string;
  tone: 'food' | 'fuel' | 'service' | 'shop' | 'home';
  screenX: number;
  screenY: number;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'prop' | 'vehicle' | 'npc';
  solid: boolean;
  tag?: string;
}

export interface FloodZoneRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FlyoverGeometrySpec {
  deckMinX: number;
  deckMaxX: number;
  rampWestMinX: number;
  rampEastMaxX: number;
  minZ: number;
  maxZ: number;
  deckHeight: number;
}

export interface ParkedVehicleSpec {
  id: string;
  x: number;
  z: number;
  yaw: number;
  isCar: boolean;
  paletteIdx: number;
  schedule: 'always' | 'school' | 'lunch_evening' | 'night_market';
}

export interface FacilitySpot {
  id: string;
  type: FacilityType;
  name: string;
  x: number;
  z: number;
  radius: number;
  openHour?: number;
  closeHour?: number;
  vendorId?: string;
  vendorShift?: VendorShiftId;
  vendorMenu?: ScheduledVendorMenuItem;
}

export interface SpbuQueueState {
  queueCount: number;
  isRushHour: boolean;
  isRareDrama: boolean;
  waitTotalSec: number;
  waitRemainingSec: number;
  isRefueling: boolean;
  pendingMode: 'half' | 'full' | 'kasbon' | null;
}

export interface ParkingAttendantPrompt {
  attendantId: string;
  locationName: string;
  fee: number;
  expiresIn: number;
}

export interface EmergencyCompassTarget {
  kind: 'fuel' | 'repair' | 'pin';
  label: string;
  x: number;
  z: number;
}

export interface GpsGuidanceInfo {
  instruction: string;
  destinationLabel?: string;
  arrow: 'straight' | 'left' | 'right' | 'uturn' | 'arrived';
  routeMeters: number;
  tone: 'pickup' | 'deliver' | 'ojek' | 'emergency' | 'late';
}

export interface ActiveJamInfo {
  corridorName: string;
  cause: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  remainingSec: number;
}

export interface DaySummaryData {
  dayName: string;
  week: number;
  isWeekend: boolean;
  endReason?: 'normal' | 'rest_22' | 'midnight_24' | 'fainted' | 'home_sleep';
  rentNotice?: string | null;
  records: DeliveryRecord[];
  leaderboard: OjolRankEntry[];
  totalEarned: number;
  onTimeCount: number;
  lateCount: number;
  rating: number;
  cashTotal: number;
}

export interface HudSnapshot {
  mode:
    | 'title'
    | 'setup'
    | 'intro'
    | 'playing'
    | 'paused'
    | 'bengkel'
    | 'home'
    | 'facility'
    | 'twist'
    | 'recap'
    | 'overtime';
  introBeat: IntroBeatView | null;
  atKontrakan: boolean;
  cash: number;
  dayName: string;
  week: number;
  isWeekend: boolean;
  clockText: string;
  currentHour: number;
  overtimeActive: boolean;
  dayProgress: number;
  weatherPhase: WeatherPhaseId;
  weatherLabel: string;
  rainIntensity: number;
  rainSurgeActive: boolean;
  sheltered: boolean;
  floodDepth: number;
  zone: ZoneId;
  zoneLabel: string;
  cameraMode: CameraViewMode;
  speed: number;
  maxSpeed: number;
  onFoot: boolean;
  pushingBike: boolean;
  pushReason: 'none' | 'fuel' | 'service' | 'both';
  onFlyover: boolean;
  canToggleMount: boolean;
  mountHint: string;
  nearbyFacility: FacilitySpot | null;
  facilityPrompt: FacilityPromptView | null;
  spbuQueue: SpbuQueueState;
  fuel: number;
  stamina: number;
  durability: number;
  needsCoffee: boolean;
  lowFuel: boolean;
  lowDurability: boolean;
  accountTier: AccountTier;
  orderDemand: OrderDemandState;
  activeJamLabel: string | null;
  crashed: boolean;
  inFlood: boolean;
  inTrafficJam: boolean;
  nightThreat: 'none' | 'begal' | 'hantu';
  playerRank: number;
  totalCompetitors: number;
  rating: number;
  streak: number;
  deliveredToday: number;
  earnedToday: number;
  fps: number;
  culledCount: number;
  visibleCount: number;
  pendingOffer: OrderOffer | null;
  activeOrder: ActiveOrder | null;
  parkingPrompt: ParkingAttendantPrompt | null;
  emergencyCompass: EmergencyCompassTarget | null;
  gpsGuidance: GpsGuidanceInfo | null;
  distanceToTarget: number;
  statusBanner: {
    text: string;
    tone: 'neutral' | 'success' | 'warning' | 'danger' | 'spooky' | 'police';
  } | null;
  speechBubbles: SpeechBubbleView[];
}
