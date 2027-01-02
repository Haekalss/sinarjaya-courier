import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type {
  ActiveCutsceneView,
  ActiveHotspotZone,
  ActiveJamInfo,
  ActiveOrder,
  BikeModelId,
  CameraViewMode,
  ColliderBox,
  CourierProfile,
  CutsceneSceneDef,
  DaySummaryData,
  DeliveryRecord,
  DeliverySpot,
  EmergencyCompassTarget,
  EndingChoiceId,
  FacilityPromptView,
  FacilitySpot,
  HelmetStyleId,
  HudSnapshot,
  JacketStyleId,
  OrderDemandState,
  OrderOffer,
  OrderType,
  PackageType,
  ParkingAttendantPrompt,
  PlotTwistEvent,
  RoadDilemmaEvent,
  SaveData,
  SavedLiveSession,
  SpbuQueueState,
  SpeechBubbleView,
  UpgradeKey,
  UpgradeLevels,
} from '../types';
import { AiNpcDirector } from './aiNpcDirector';
import { BandungAudioEngine } from './audio';
import {
  ANGRY_LINES,
  BIKE_MODELS,
  CUSTOMER_NAMES,
  DAY_NAMES,
  formatRupiah,
  getAccountTier,
  getWeekendMultiplier,
  GHOST_LEGEND_ENTRIES,
  GRID_SIZE,
  HAPPY_LINES,
  HELMET_STYLES,
  INTRO_CUTSCENE_BEATS,
  isSpbuRushHour,
  JACKET_STYLES,
  MERCHANT_NAMES,
  OJEK_PASSENGER_LABELS,
  PACKAGE_CATALOG,
  PICKUP_LINES,
  PLOT_TWIST_DECK,
  REPAINT_BIKE_COST,
  REPAINT_HELMET_COST,
  REPAINT_JACKET_COST,
  SCOOTER_PHYSICS,
  TILE_SIZE,
  WORLD_HALF,
  SHIFT_HARD_END_HOUR,
  SHIFT_HOURS_PER_REAL_SEC,
  SHIFT_REST_HOUR,
  SHIFT_START_HOUR,
  UPGRADE_SPECS,
  WEATHER_LABELS,
  ZONE_LABELS,
} from './constants';
import {
  buildChapterCutscene,
  buildSuratClimaxCutscene,
  buildTwistCutscene,
  createPendingTwistSchedule,
  selectDelayedRoadTwist,
} from './cutscenes';
import {
  appendDebtItem,
  applyChargeOrKasbon,
  applyDebtPayment,
  applyPlotTwistDecision,
  applyRentPayment,
} from './economy';
import { CityEffectPools } from './effectPools';
import { disposeSharedGeometryPool, getGeometryPoolStats } from './geometryPool';
import { BandungMinimap, type GpsNavigationResult } from './minimap';
import {
  createHumanNpcRig,
  createIntroRoomDiorama,
  createOnFootRig,
  createScooterRig,
  createSharedMaterialLibrary,
  type HumanNpcRig,
  type IntroRoomDiorama,
  type OnFootRig,
  type ScooterRig,
  type SharedMaterialLibrary,
} from './models';
import { BandungLivingWorld } from './npcs';
import { persistSaveData } from './save';
import { expDampFactor, SpatialHashGrid } from './spatialHash';
import {
  appendDailyJournal,
  applyRoadDilemmaOption,
  awardTupoPoints,
  chooseEndingPath,
  completeStoryQuest,
  computeOrderTupoPoints,
  evaluateChapterProgression,
  getActiveHotspotForTime,
  getAvailableStoryQuests,
  getCurrentChapterDef,
  getNextTupoTier,
  getUnreadStoryCount,
  isPointInHotspot,
  pickRoadDilemma,
  resetDailyStoryTrackers,
  STORY_CHARACTER_META,
  STORY_QUESTS,
} from './story';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import { BandungWeatherSystem } from './weather';
import {
  applyBakedWorldLighting,
  createBakedWorldLighting,
  createProceduralEnvMap,
  type BakedWorldLightingResult,
} from './worldLighting';
import {
  buildMiniBandungWorld,
  getTileAtWorld,
  getZoneAtWorld,
  gridToWorld,
  type WorldBuildResult,
} from './worldMap';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  analogX: number;
  analogY: number;
  analogDirectIso: boolean;
  analogBrake: number;
}

function isPassengerOrder(orderType: OrderType): boolean {
  return orderType === 'ojek' || orderType === 'ghost_ojek';
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
  buoyant?: boolean;
}

export class BandungCourierEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isoFog: THREE.FogExp2;
  private readonly fpvFog: THREE.Fog;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envMap: THREE.Texture | null = null;
  private bakedLighting: BakedWorldLightingResult | null = null;

  private readonly texPack: ProceduralTexturePack;
  private readonly mats: SharedMaterialLibrary;
  public readonly world: WorldBuildResult;
  private readonly weather: BandungWeatherSystem;
  private readonly aiDirector: AiNpcDirector;
  private readonly living: BandungLivingWorld;
  public readonly audio: BandungAudioEngine;
  private minimap: BandungMinimap | null = null;
  private lastGpsNav: GpsNavigationResult | null = null;
  private readonly particlePoolMats: Record<string, THREE.MeshBasicMaterial>;

  private readonly scooter: ScooterRig;
  private readonly onFootRig: OnFootRig;
  private readonly introRoom: IntroRoomDiorama;
  private readonly guideArrow: THREE.Group;
  private readonly guideArrowMat: THREE.MeshStandardMaterial;
  private readonly emergencyArrow: THREE.Group;
  private readonly emergencyArrowMat: THREE.MeshStandardMaterial;
  private readonly targetBeaconGroup: THREE.Group;
  private readonly targetRingMat: THREE.MeshBasicMaterial;
  private readonly targetPillarMat: THREE.MeshBasicMaterial;
  private readonly hornWaveMesh: THREE.Mesh;
  private hornWaveAge = 99;

  private activeSpotNpc: {
    rig: HumanNpcRig;
    spot: DeliverySpot;
    angryTriggered: boolean;
    isMerchant: boolean;
    isGhost?: boolean;
  } | null = null;

  private readonly particles: BurstParticle[] = [];
  private readonly particleGroup = new THREE.Group();
  private readonly effectPools = new CityEffectPools();
  private readonly vendorSteamSources: { x: number; z: number; active: boolean }[] = [];
  private prevScooterSpeedForFx = 0;
  private lod0Chunks = 0;
  private lod1Chunks = 0;
  private lod2Chunks = 0;
  private lastDynamicLod = { lod0: 0, lod1: 0, lod2: 0 };
  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpRay = new THREE.Ray();
  private readonly tmpRayHit = new THREE.Vector3();
  private readonly tmpTargetPos = new THREE.Vector3();
  private readonly tmpExpandedBox = new THREE.Box3();
  private readonly staticColliderHash = new SpatialHashGrid(8.0);
  private readonly dynamicColliderHash = new SpatialHashGrid(8.0);
  private readonly tmpStaticQuery: ColliderBox[] = [];
  private readonly tmpDynamicQuery: ColliderBox[] = [];
  private readonly activeBuildDotsBuf: { x: number; z: number }[] = [];
  private readonly projectedBubblesBuf: SpeechBubbleView[] = [];
  private static readonly FIXED_PHYSICS_DT = 1 / 60;
  private physicsAccum = 0;
  private readonly prevScooterPos = new THREE.Vector3();
  private readonly prevFootPos = new THREE.Vector3();
  private lastInFlood = false;
  private lastSheltered = false;

  public save: SaveData;
  public mode: HudSnapshot['mode'] = 'title';
  public readonly input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    analogX: 0,
    analogY: 0,
    analogDirectIso: false,
    analogBrake: 0,
  };

  // Player kinematics, flyover elevation, mutual knockdown protection, & parked collider (M3/M6).
  private scooterPos = new THREE.Vector3();
  private scooterYaw = -Math.PI / 2;
  private scooterVelX = 0;
  private scooterVelZ = 0;
  private scooterSpeed = 0;
  private steerAngle = 0;
  private onFoot = false;
  private onFlyover = false;
  private playerElevation = 0;
  private flyoverPitch = 0;
  private footPos = new THREE.Vector3();
  private footVelX = 0;
  private footVelZ = 0;
  private footYaw = -Math.PI / 2;
  private footStepAccum = 0;
  private scooterPitchOffset = 0;
  private scooterBumpY = 0;
  private scooterBumpVel = 0;
  private crashTimer = 0;
  private crashLeanDir = 1;
  private knockdownInvulnTimer = 0;
  private cameraShake = 0;
  private spookBoostTimer = 0;
  private bengkelGreetCooldown = 0;
  private parkedPlayerBox: ColliderBox = {
    minX: 0,
    maxX: 0,
    minZ: 0,
    maxZ: 0,
    kind: 'vehicle',
    solid: false,
    tag: 'Motormu',
  };
  private activePlayerBox: ColliderBox = {
    minX: 0,
    maxX: 0,
    minZ: 0,
    maxZ: 0,
    kind: 'vehicle',
    solid: true,
    tag: 'Pemain',
  };
  private resumedDeliveredToday = 0;
  private resumedEarnedToday = 0;
  private liveSaveAccum = 0;
  private minimapAccum = 0;

  // Fase 8-10 Survival, SPBU Queue, Tukang Parkir, & Order Offers.
  private fuel = 100;
  private stamina = 100;
  private durability = 100;
  private fullBelliedHoursLeft = 0;
  private smokeAccum = 0;
  private yawnCooldown = 0;
  private sidewalkViolationTimer = 0;
  private policeFineCooldown = 0;
  private hazardBumpCooldown = 0;
  private collisionDamageCooldown = 0;
  private orderDemand: OrderDemandState = 'normal';
  private activeJam: ActiveJamInfo | null = null;
  private dismountedNearAttendantId: string | null = null;
  private parkingPrompt: ParkingAttendantPrompt | null = null;
  private spbuDramaEvaluatedThisVisit = false;
  private spbuQueue: SpbuQueueState = {
    queueCount: 0,
    isRushHour: false,
    isRareDrama: false,
    waitTotalSec: 0,
    waitRemainingSec: 0,
    isRefueling: false,
    pendingMode: null,
  };

  // Shift clock (08:00 -> 22:00 rest barrier -> 24:00 midnight), Intro Cutscene, Offers, & Orders.
  private introBeatIndex = 0;
  private introBeatElapsed = 0;
  private currentHour = SHIFT_START_HOUR;
  private restAdvisoryShown = false;
  private overtimeActive = false;
  private pendingShiftBoundary: 'none' | 'rest_22' | 'midnight_24' = 'none';
  private shiftEndGraceTimer = 0;
  private activeCameraMode: CameraViewMode = 'iso';
  private orderCounter = 0;
  private pendingOffer: OrderOffer | null = null;
  private activeOrder: ActiveOrder | null = null;
  private manualGpsPin: EmergencyCompassTarget | null = null;
  private pendingOrderDelay = 2.0;
  private recordsToday: DeliveryRecord[] = [];
  private streak = 0;
  private statusBanner: HudSnapshot['statusBanner'] = null;
  private statusBannerTimer = 0;
  private spotSpeech: {
    text: string;
    speaker: string;
    tone: SpeechBubbleView['tone'];
    priority: number;
    x: number;
    z: number;
    ttl: number;
  } | null = null;

  // Frame telemetry & callbacks.
  private animId = 0;
  private contextLost = false;
  private lastFrameTs = 0;
  private elapsed = 0;
  private fpsSmooth = 60;
  private hudEmitAccum = 0;
  private culledCount = 0;
  private visibleCount = 0;
  private lastNightThreat: HudSnapshot['nightThreat'] = 'none';
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onDayRecap: (summary: DaySummaryData) => void;
  private onBengkelTrigger: () => void;
  private onHomeTrigger: () => void;
  private onFacilityTrigger: (facility: FacilitySpot) => void;
  private onPlotTwistTrigger: (twist: PlotTwistEvent) => void;
  private onDilemmaTrigger?: (dilemma: RoadDilemmaEvent) => void;
  private onCutsceneStateChange?: (view: ActiveCutsceneView | null) => void;
  private onRestAdvisory: () => void;
  private onIntroStateChange?: (active: boolean) => void;
  private onContextLost?: (lost: boolean) => void;
  private activeDilemma: RoadDilemmaEvent | null = null;
  private deliveriesSinceDilemma = 0;
  private activeCutsceneDef: CutsceneSceneDef | null = null;
  private activeCutsceneBeatIdx = 0;
  private activeCutsceneElapsed = 0;
  private activeCutsceneOnDone: (() => void) | null = null;
  private activeCutsceneTilt = false;
  private cutsceneSmokeAccum = 0;
  private debtRecoveryChecked = false;

  constructor(
    container: HTMLElement,
    minimapCanvas: HTMLCanvasElement,
    save: SaveData,
    callbacks: {
      onHudUpdate: (snapshot: HudSnapshot) => void;
      onDayRecap: (summary: DaySummaryData) => void;
      onBengkelTrigger: () => void;
      onHomeTrigger: () => void;
      onFacilityTrigger: (facility: FacilitySpot) => void;
      onPlotTwistTrigger: (twist: PlotTwistEvent) => void;
      onDilemmaTrigger?: (dilemma: RoadDilemmaEvent) => void;
      onCutsceneStateChange?: (view: ActiveCutsceneView | null) => void;
      onRestAdvisory: () => void;
      onIntroStateChange?: (active: boolean) => void;
      onContextLost?: (lost: boolean) => void;
    }
  ) {
    this.container = container;
    this.save = save;
    this.fuel = save.fuel;
    this.stamina = save.stamina;
    this.durability = save.durability;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onDayRecap = callbacks.onDayRecap;
    this.onBengkelTrigger = callbacks.onBengkelTrigger;
    this.onHomeTrigger = callbacks.onHomeTrigger;
    this.onFacilityTrigger = callbacks.onFacilityTrigger;
    this.onPlotTwistTrigger = callbacks.onPlotTwistTrigger;
    this.onDilemmaTrigger = callbacks.onDilemmaTrigger;
    this.onCutsceneStateChange = callbacks.onCutsceneStateChange;
    this.onRestAdvisory = callbacks.onRestAdvisory;
    this.onIntroStateChange = callbacks.onIntroStateChange;
    this.onContextLost = callbacks.onContextLost;

    this.audio = new BandungAudioEngine();
    this.audio.setMuted(save.settings.muted);
    this.audio.setMusicVolume(save.settings.musicVolume);
    this.audio.setSfxVolume(save.settings.sfxVolume);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    // Hardware 4-tap PCFShadowMap is crisp on HD-2D voxels and far lighter than 9-tap PCFSoft.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#2d3c61');
    this.envMap = createProceduralEnvMap(this.renderer);
    if (this.envMap) {
      this.scene.environment = this.envMap;
    }
    this.isoFog = new THREE.FogExp2('#2d3c61', 0.009);
    this.fpvFog = new THREE.Fog('#2d3c61', 16.5, 43.0);
    this.scene.fog = this.isoFog;

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.5, 54);

    this.hemiLight = new THREE.HemisphereLight('#768fc4', '#5d4c54', 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffbe78', 1.5);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 72;
    const d = 19;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0012;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.texPack = createProceduralTexturePack(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createSharedMaterialLibrary(this.texPack);
    this.world = buildMiniBandungWorld(this.texPack, this.mats);
    this.staticColliderHash.rebuild(this.world.colliders);
    this.scene.add(this.world.worldGroup);

    // Procedural baked contact AO + night streetlamp/facility lightmap (zero per-lamp real-time PointLights).
    this.bakedLighting = createBakedWorldLighting({
      grid: this.world.grid,
      colliders: this.world.colliders,
      lampPositions: this.world.lampPositions,
      facilities: this.world.facilities,
      trafficLights: this.world.trafficLights,
      flyover: this.world.flyover,
      roundabout: this.world.roundabout,
    });
    const bakedU = this.bakedLighting.uniforms;
    applyBakedWorldLighting(this.world.roadMaterials.asphalt, bakedU, { aoWeight: 0.95, nightWeight: 1.05, heightFalloff: 0.12 });
    applyBakedWorldLighting(this.world.roadMaterials.cobble, bakedU, { aoWeight: 0.95, nightWeight: 1.05, heightFalloff: 0.12 });
    applyBakedWorldLighting(this.world.roadMaterials.alley, bakedU, { aoWeight: 0.9, nightWeight: 1.0, heightFalloff: 0.12 });
    applyBakedWorldLighting(this.world.roadMaterials.sidewalk, bakedU, { aoWeight: 1.0, nightWeight: 0.92, heightFalloff: 0.15 });
    applyBakedWorldLighting(this.world.roadMaterials.grass, bakedU, { aoWeight: 0.92, nightWeight: 0.65, heightFalloff: 0.15 });
    for (const wallMat of this.mats.rukoWallMats) {
      applyBakedWorldLighting(wallMat, bakedU, { aoWeight: 0.82, nightWeight: 0.42, heightFalloff: 0.34 });
    }
    applyBakedWorldLighting(this.mats.gedungSateMat, bakedU, { aoWeight: 0.72, nightWeight: 0.38, heightFalloff: 0.28 });
    applyBakedWorldLighting(this.mats.stoneTrimMat, bakedU, { aoWeight: 0.85, nightWeight: 0.45, heightFalloff: 0.32 });
    applyBakedWorldLighting(this.mats.woodPlankMat, bakedU, { aoWeight: 0.78, nightWeight: 0.45, heightFalloff: 0.36 });

    this.weather = new BandungWeatherSystem(this.scene);
    this.aiDirector = new AiNpcDirector();
    this.living = new BandungLivingWorld(
      this.texPack,
      this.mats,
      this.world.policePosts,
      this.world.warkopSpots,
      this.world.parkedSlots,
      this.world.spbuQueueAnchors,
      this.world.grid,
      this.world.colliders,
      this.aiDirector,
      this.staticColliderHash,
      this.world.halteSpots,
      this.world.outdoorCafePos,
      this.world.kopdarPos
    );
    this.living.dynamicColliders.push(this.world.roadworkCollider);
    this.dynamicColliderHash.rebuild(this.living.dynamicColliders);
    this.scene.add(this.living.group);

    this.minimap = new BandungMinimap(
      minimapCanvas,
      this.world.grid,
      this.world.facilities,
      this.world.policePosts,
      this.world.flyover,
      this.world.colliders,
      this.world.roundabout
    );

    this.scooter = createScooterRig(this.texPack, this.mats);
    this.scooter.applyUpgrades(this.save.upgrades);
    this.scooter.applyProfile(this.save.profile);
    this.scooter.applyPerks(this.save.unlockedPerks);
    this.scene.add(this.scooter.root);

    this.onFootRig = createOnFootRig(this.texPack, this.mats);
    this.onFootRig.applyProfile(this.save.profile);
    this.onFootRig.root.visible = false;
    this.scene.add(this.onFootRig.root);

    this.introRoom = createIntroRoomDiorama(this.texPack, this.mats);
    this.introRoom.updateProfile(this.save.profile);
    this.introRoom.root.visible = false;
    this.scene.add(this.introRoom.root);

    const sharedParticleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.particlePoolMats = {
      '#52d692': new THREE.MeshBasicMaterial({ color: '#52d692' }),
      '#d9584a': new THREE.MeshBasicMaterial({ color: '#d9584a' }),
      '#f2b149': new THREE.MeshBasicMaterial({ color: '#f2b149' }),
      '#a2cff0': new THREE.MeshBasicMaterial({ color: '#a2cff0' }),
      '#d6d2c7': new THREE.MeshBasicMaterial({ color: '#d6d2c7' }),
      '#3a404c': new THREE.MeshBasicMaterial({ color: '#3a404c' }),
    };
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(sharedParticleGeo, this.particlePoolMats['#d6d2c7']);
      mesh.visible = false;
      this.particleGroup.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5, active: false });
    }

    this.applyQualityProfile(this.save.settings.quality);

    // Order navigation arrow.
    this.guideArrow = new THREE.Group();
    this.guideArrowMat = new THREE.MeshStandardMaterial({
      color: '#f2b149',
      emissive: '#c9821e',
      emissiveIntensity: 0.75,
    });
    const arrowCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.54, 4), this.guideArrowMat);
    arrowCone.rotation.x = Math.PI / 2;
    this.guideArrow.add(arrowCone);
    this.scene.add(this.guideArrow);

    // Fase 8 Auto-Kompas Darurat 3D arrow (points to nearest SPBU/Eceran or Bengkel when critical!).
    this.emergencyArrow = new THREE.Group();
    this.emergencyArrowMat = new THREE.MeshStandardMaterial({
      color: '#ff594d',
      emissive: '#d63329',
      emissiveIntensity: 0.9,
    });
    const emCone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 4), this.emergencyArrowMat);
    emCone.rotation.x = Math.PI / 2;
    emCone.position.z = 1.35;
    this.emergencyArrow.add(emCone);
    this.emergencyArrow.visible = false;
    this.scene.add(this.emergencyArrow);

    this.targetBeaconGroup = new THREE.Group();
    this.targetRingMat = new THREE.MeshBasicMaterial({
      color: '#f2b149',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(
        SCOOTER_PHYSICS.deliveryRadius - 0.35,
        SCOOTER_PHYSICS.deliveryRadius,
        24
      ),
      this.targetRingMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.055;
    this.targetBeaconGroup.add(ring);

    this.targetPillarMat = new THREE.MeshBasicMaterial({
      color: '#f2b149',
      map: this.createBeaconGradientTexture(),
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 6.8, 12, 1, true),
      this.targetPillarMat
    );
    pillar.position.y = 3.4;
    this.targetBeaconGroup.add(pillar);
    this.targetBeaconGroup.visible = false;
    this.scene.add(this.targetBeaconGroup);

    this.hornWaveMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.7, 20),
      new THREE.MeshBasicMaterial({
        color: '#f2b857',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.hornWaveMesh.rotation.x = -Math.PI / 2;
    this.hornWaveMesh.position.y = 0.08;
    this.hornWaveMesh.visible = false;
    this.scene.add(this.hornWaveMesh);

    this.scene.add(this.particleGroup);
    this.scene.add(this.effectPools.group);

    for (const v of this.world.scheduledVendors) {
      this.vendorSteamSources.push({ x: v.spec.x, z: v.spec.z, active: v.active });
    }
    for (const w of this.world.warkopSpots) {
      this.vendorSteamSources.push({ x: w.x, z: w.z, active: true });
    }

    this.initPostProcessing();
    this.resetPlayerAtSpawn();
    this.positionCameraImmediate();

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    this.lastFrameTs = performance.now();
    this.animId = requestAnimationFrame(this.loop);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.animId);
    this.audio.suspend();
    this.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.applyQualityProfile(this.save.settings.quality);
    this.handleResize();
    this.lastFrameTs = performance.now();
    this.animId = requestAnimationFrame(this.loop);
    this.audio.resume();
    this.onContextLost?.(false);
    this.showBanner('Tampilan 3D WebGL pulih kembali.', 'success', 2.8);
  };

  private createBeaconGradientTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 64, 0, 0);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.45)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.12)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  public getTechnicalTelemetry(): {
    geometryPool: ReturnType<typeof getGeometryPoolStats>;
    effectPools: ReturnType<CityEffectPools['getStats']>;
    spatialHash: { staticCount: number; dynamicCount: number };
    culling: { visibleChunks: number; culledChunks: number };
    lod: {
      chunks: { lod0: number; lod1: number; lod2: number };
      entities: { lod0: number; lod1: number; lod2: number };
    };
    renderer: { calls: number; triangles: number; geometries: number; textures: number };
    bakedLightingActive: boolean;
    bloomActive: boolean;
  } {
    return {
      geometryPool: getGeometryPoolStats(),
      effectPools: this.effectPools.getStats(),
      spatialHash: {
        staticCount: this.staticColliderHash.getItemCount(),
        dynamicCount: this.dynamicColliderHash.getItemCount(),
      },
      culling: {
        visibleChunks: this.visibleCount,
        culledChunks: this.culledCount,
      },
      lod: {
        chunks: { lod0: this.lod0Chunks, lod1: this.lod1Chunks, lod2: this.lod2Chunks },
        entities: { ...this.lastDynamicLod },
      },
      renderer: {
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
      },
      bakedLightingActive: Boolean(this.bakedLighting),
      bloomActive: Boolean(this.save.settings.bloom && this.save.settings.quality !== 'ringan' && this.composer),
    };
  }

  private getAbsoluteDay(): number {
    return (this.save.week - 1) * 7 + this.save.dayIndex + 1;
  }

  private initPostProcessing(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));
    // Half-resolution bloom cuts post-processing fragment cost ~4x with identical soft glow.
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      0.26,
      0.52,
      0.82
    );
    composer.addPass(bloom);
    this.composer = composer;
    this.bloomPass = bloom;
  }

  public refreshViewportSize(): void {
    this.handleResize();
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const compDpr = this.save.settings.quality === 'tinggi' ? Math.min(window.devicePixelRatio || 1, 1.35) : 1;
    this.composer?.setPixelRatio(compDpr);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
  };

  private applyQualityProfile(quality: SaveData['settings']['quality']): void {
    const rawDpr = window.devicePixelRatio || 1;
    if (quality === 'ringan') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (quality === 'tinggi') {
      this.renderer.setPixelRatio(Math.min(rawDpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    } else {
      this.renderer.setPixelRatio(Math.min(rawDpr, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    for (const m of this.world.instancedDetailMeshes) {
      m.visible = quality !== 'ringan';
    }
    this.handleResize();
  }

  private resetPlayerAtSpawn(): void {
    this.scooterPos.set(this.world.spawnPoint.x, 0, this.world.spawnPoint.z);
    this.scooterYaw = this.world.spawnPoint.yaw;
    this.scooterVelX = 0;
    this.scooterVelZ = 0;
    this.scooterSpeed = 0;
    this.steerAngle = 0;
    this.onFoot = false;
    this.onFlyover = false;
    this.playerElevation = 0;
    this.flyoverPitch = 0;
    this.crashTimer = 0;
    this.knockdownInvulnTimer = 0;
    this.spookBoostTimer = 0;
    this.sidewalkViolationTimer = 0;
    this.policeFineCooldown = 0;
    this.dismountedNearAttendantId = null;
    this.parkingPrompt = null;
    this.parkedPlayerBox.solid = false;
    this.footPos.copy(this.scooterPos);
    this.footVelX = 0;
    this.footVelZ = 0;
    this.footYaw = this.scooterYaw;
    this.scooterPitchOffset = 0;
    this.scooterBumpY = 0;
    this.scooterBumpVel = 0;

    this.scooter.root.position.copy(this.scooterPos);
    this.scooter.root.rotation.y = this.scooterYaw;
    this.scooter.chassisPivot.rotation.set(0, 0, 0);
    this.scooter.riderPivot.visible = true;
    this.scooter.setPushState(false, 0, 0);
    this.scooter.setPackageVisual(null);
    this.scooter.setPassengerVisual('none');
    this.onFootRig.setPackageVisual(null);
    this.onFootRig.root.visible = false;
  }

  private positionCameraImmediate(): void {
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    this.camera.position.set(px + 9.5, 13.8, pz + 13.2);
    this.camera.lookAt(px, 0.8, pz);
  }

  private syncCameraProjection(): void {
    const inFrontMenu = this.mode === 'title' || this.mode === 'setup' || this.mode === 'intro';
    const useFpv = !inFrontMenu && this.save.settings.cameraMode === 'fpv';
    const nextMode: CameraViewMode = useFpv ? 'fpv' : 'iso';
    const targetFov = this.mode === 'intro' ? 38 : useFpv ? 58 : 34;
    // FPP far plane (68) leaves room for fog-free soft sky clouds (r=42..56) while linear fpvFog (39..44.5) dissolves distant chunks seamlessly!
    const targetFar = this.mode === 'intro' ? 76 : useFpv ? 68 : 62;
    if (this.camera.fov !== targetFov || this.camera.far !== targetFar) {
      this.camera.fov = targetFov;
      this.camera.far = targetFar;
      this.camera.updateProjectionMatrix();
    }
    this.scene.fog = useFpv ? this.fpvFog : this.isoFog;
    this.activeCameraMode = nextMode;
    this.scooter.setFirstPersonMode(useFpv && !this.onFoot);
    this.onFootRig.setFirstPersonMode(useFpv && this.onFoot);
    if (this.onFoot) this.scooter.riderPivot.visible = false;
  }

  public completeFirstTimeSetup(): void {
    this.save.profile.configured = true;
    this.save.ownedBikes = [this.save.profile.bikeModel];
    persistSaveData(this.save);
    if (!this.save.introSeen) {
      this.startIntroCutscene();
    } else {
      this.startNewShift();
    }
  }

  public startIntroCutscene(): void {
    this.audio.startIntroMusic();
    this.introBeatIndex = 0;
    this.introBeatElapsed = 0;
    this.resetPlayerAtSpawn();
    this.positionCameraImmediate();
    this.scooter.applyUpgrades(this.save.upgrades);
    this.scooter.applyProfile(this.save.profile);
    this.scooter.applyPerks(this.save.unlockedPerks);
    this.onFootRig.applyProfile(this.save.profile);
    this.introRoom.updateProfile(this.save.profile);
    this.introRoom.root.visible = true;
    this.mode = 'intro';
    this.syncCameraProjection();
    this.onIntroStateChange?.(true);
  }

  public advanceIntroBeat(): void {
    if (this.mode !== 'intro') return;
    if (this.introBeatIndex < INTRO_CUTSCENE_BEATS.length - 1) {
      this.introBeatIndex += 1;
      this.introBeatElapsed = 0;
    } else {
      this.skipIntroCutscene();
    }
  }

  public skipIntroCutscene(): void {
    if (this.mode !== 'intro') return;
    this.introRoom.root.visible = false;
    this.save.introSeen = true;
    persistSaveData(this.save);
    this.onIntroStateChange?.(false);
    this.startNewShift();
  }

  public isAtKontrakan(): boolean {
    return this.isNearFacilityType('home');
  }

  public captureLiveSession(): SavedLiveSession {
    return {
      active: true,
      hour: Number(this.currentHour.toFixed(3)),
      scooterX: Number(this.scooterPos.x.toFixed(2)),
      scooterZ: Number(this.scooterPos.z.toFixed(2)),
      scooterYaw: Number(this.scooterYaw.toFixed(3)),
      onFoot: this.onFoot,
      footX: Number(this.footPos.x.toFixed(2)),
      footZ: Number(this.footPos.z.toFixed(2)),
      footYaw: Number(this.footYaw.toFixed(3)),
      onFlyover: this.onFlyover,
      deliveredToday: this.resumedDeliveredToday + this.recordsToday.length,
      earnedToday:
        this.resumedEarnedToday + this.recordsToday.reduce((sum, r) => sum + r.reward, 0),
      overtimeActive: this.overtimeActive,
      restAdvisoryShown: this.restAdvisoryShown,
      manualPin: this.manualGpsPin
        ? {
            label: this.manualGpsPin.label,
            x: Number(this.manualGpsPin.x.toFixed(2)),
            z: Number(this.manualGpsPin.z.toFixed(2)),
          }
        : null,
    };
  }

  public persistLiveSessionNow(flushStorage = true): void {
    if (!this.save.profile.configured) return;
    if (this.mode === 'recap' || this.mode === 'setup' || this.mode === 'intro') return;
    if (this.mode === 'title' && !this.save.liveSession?.active) return;
    this.save.fuel = Math.round(this.fuel);
    this.save.stamina = Math.round(this.stamina);
    this.save.durability = Math.round(this.durability);
    if (this.mode !== 'title') {
      this.save.liveSession = this.captureLiveSession();
    }
    if (flushStorage) {
      persistSaveData(this.save);
    }
  }

  public resumeOrStartShift(): void {
    const ls = this.save.liveSession;
    if (!ls || !ls.active) {
      this.startNewShift();
      return;
    }

    this.audio.unlock();
    this.save.profile.configured = true;
    if (!this.save.ownedBikes.includes(this.save.profile.bikeModel)) {
      this.save.ownedBikes.push(this.save.profile.bikeModel);
    }
    this.fuel = Math.max(0, this.save.fuel);
    this.durability = Math.max(0, this.save.durability);
    this.stamina = Math.max(10, this.save.stamina);

    this.mode = 'playing';
    this.currentHour = Math.max(SHIFT_START_HOUR, Math.min(23.85, ls.hour));
    this.restAdvisoryShown = ls.restAdvisoryShown || this.currentHour >= SHIFT_REST_HOUR;
    this.overtimeActive = ls.overtimeActive || this.currentHour >= SHIFT_REST_HOUR;
    this.pendingShiftBoundary = 'none';
    this.shiftEndGraceTimer = 0;
    this.recordsToday = [];
    this.resumedDeliveredToday = ls.deliveredToday;
    this.resumedEarnedToday = ls.earnedToday;
    this.streak = 0;
    this.pendingOffer = null;
    this.activeOrder = null;
    this.pendingOrderDelay = 3.2;
    this.fullBelliedHoursLeft = 0;
    this.spbuQueue.isRefueling = false;
    this.spbuQueue.pendingMode = null;
    this.orderDemand = 'normal';
    this.clearSpotNpc();

    this.scooterPos.set(ls.scooterX, 0, ls.scooterZ);
    this.scooterYaw = ls.scooterYaw;
    this.scooterVelX = 0;
    this.scooterVelZ = 0;
    this.scooterSpeed = 0;
    this.steerAngle = 0;
    this.onFoot = ls.onFoot;
    this.footPos.set(ls.footX, 0, ls.footZ);
    this.footYaw = ls.footYaw;
    this.footVelX = 0;
    this.footVelZ = 0;
    this.onFlyover = ls.onFlyover;
    this.updateFlyoverState(this.scooterPos.x, this.scooterPos.z);
    this.scooterPos.y = this.playerElevation;
    this.prevScooterPos.copy(this.scooterPos);
    this.prevFootPos.copy(this.footPos);

    this.scooter.root.position.copy(this.scooterPos);
    this.scooter.root.rotation.y = this.scooterYaw;
    this.scooter.riderPivot.visible = !this.onFoot;
    this.onFootRig.root.position.copy(this.footPos);
    this.onFootRig.root.rotation.y = this.footYaw;
    this.onFootRig.root.visible = this.onFoot;
    if (this.onFoot) {
      this.parkedPlayerBox.minX = this.scooterPos.x - 0.52;
      this.parkedPlayerBox.maxX = this.scooterPos.x + 0.52;
      this.parkedPlayerBox.minZ = this.scooterPos.z - 0.72;
      this.parkedPlayerBox.maxZ = this.scooterPos.z + 0.72;
      this.parkedPlayerBox.solid = true;
    } else {
      this.parkedPlayerBox.solid = false;
    }

    this.manualGpsPin = ls.manualPin
      ? { kind: 'pin', label: ls.manualPin.label, x: ls.manualPin.x, z: ls.manualPin.z }
      : null;

    this.positionCameraImmediate();
    this.scooter.applyUpgrades(this.save.upgrades);
    this.scooter.applyProfile(this.save.profile);
    this.scooter.applyPerks(this.save.unlockedPerks);
    this.onFootRig.applyProfile(this.save.profile);
    this.syncCameraProjection();

    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    this.world.updateScheduledVendors(this.currentHour, this.elapsed, this.weather.state.duskGlow, px, pz);
    this.hudEmitAccum = 1.0;
    this.minimapAccum = 1.0;
    const hh = Math.floor(this.currentHour);
    const mm = Math.floor((this.currentHour - hh) * 60);
    const clk = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const zoneLabel = this.onFlyover ? 'Flyover Lingkar Barat' : ZONE_LABELS[getZoneAtWorld(px, pz)];
    this.showBanner(`Melanjutkan shift ${DAY_NAMES[this.save.dayIndex]} (${clk}) di ${zoneLabel}.`, 'success', 3.4);
    this.ensurePendingTwistIfDebtCleared(true);
  }

  public startNewShift(morningStamina?: number): void {
    this.audio.unlock();
    this.save.profile.configured = true;
    if (!this.save.ownedBikes.includes(this.save.profile.bikeModel)) {
      this.save.ownedBikes.push(this.save.profile.bikeModel);
    }
    this.fuel = Math.max(0, this.save.fuel);
    this.durability = Math.max(0, this.save.durability);
    if (typeof morningStamina === 'number') {
      this.stamina = morningStamina;
    } else {
      const restFill = this.save.unlockedPerks.includes('kasur_empuk') ? 100 : 92;
      this.stamina = Math.max(this.save.stamina, restFill);
    }
    this.save.stamina = Math.round(this.stamina);
    this.resumedDeliveredToday = 0;
    this.resumedEarnedToday = 0;

    this.mode = 'playing';
    this.currentHour = SHIFT_START_HOUR;
    this.restAdvisoryShown = false;
    this.overtimeActive = false;
    this.pendingShiftBoundary = 'none';
    this.shiftEndGraceTimer = 0;
    this.recordsToday = [];
    this.streak = 0;
    this.pendingOffer = null;
    this.activeOrder = null;
    this.pendingOrderDelay = 2.6;
    this.fullBelliedHoursLeft = 0;
    this.spbuQueue.isRefueling = false;
    this.spbuQueue.pendingMode = null;
    this.orderDemand = 'normal';
    this.living.resetDailyRivalScores();
    this.clearSpotNpc();
    this.resetPlayerAtSpawn();
    this.hudEmitAccum = 1.0;
    this.minimapAccum = 1.0;
    this.save.liveSession = this.captureLiveSession();
    persistSaveData(this.save);
    this.positionCameraImmediate();
    this.scooter.applyUpgrades(this.save.upgrades);
    this.scooter.applyProfile(this.save.profile);
    this.scooter.applyPerks(this.save.unlockedPerks);
    this.onFootRig.applyProfile(this.save.profile);
    this.syncCameraProjection();

    const rentLeft = Math.max(0, SCOOTER_PHYSICS.weeklyRentCost - this.save.rentPaid);
    this.spotSpeech = {
      speaker: 'Ibu Kontrakan',
      text:
        rentLeft > 0
          ? `Pagi ${this.save.profile.name}! Sewa minggu ini kurang ${formatRupiah(rentLeft)} ya!`
          : `Pagi ${this.save.profile.name}! Sewa sudah lunas, hati-hati di jalan!`,
      tone: 'parkir',
      priority: 2,
      x: this.world.ibuKontrakan.root.position.x,
      z: this.world.ibuKontrakan.root.position.z,
      ttl: 4.5,
    };
    this.showBanner(
      `Pagi ${DAY_NAMES[this.save.dayIndex]} di Kontrakan! Buka HP Kurir kapan saja dengan tombol C atau tombol HP di peta.`,
      'neutral',
      3.5
    );
    this.ensurePendingTwistIfDebtCleared(true);
  }

  public advanceNextDay(morningStamina?: number): void {
    const prevDayIdx = this.save.dayIndex;
    this.save.dayIndex = (this.save.dayIndex + 1) % 7;
    if (this.save.dayIndex === 0) {
      this.save.week += 1;
      // Reset weekly rent bucket on new Monday (after Sunday deadline evaluation in concludeShift).
      if (prevDayIdx === 6) {
        this.save.rentPaid = 0;
      }
    }
    this.save.fuel = Math.round(this.fuel);
    this.save.durability = Math.round(this.durability);
    this.save.liveSession = null;
    resetDailyStoryTrackers(this.save);
    this.deliveriesSinceDilemma = 0;
    persistSaveData(this.save);
    this.startNewShift(morningStamina);
  }

  public setMode(next: HudSnapshot['mode']): void {
    this.mode = next;
    if (next === 'playing') this.audio.unlock();
    this.syncCameraProjection();
  }

  public updateProfile(partial: Partial<CourierProfile>): void {
    this.save.profile = { ...this.save.profile, ...partial };
    this.scooter.applyProfile(this.save.profile);
    this.onFootRig.applyProfile(this.save.profile);
    this.introRoom.updateProfile(this.save.profile);
    persistSaveData(this.save);
  }

  public toggleCameraMode(): CameraViewMode {
    const next: CameraViewMode = this.save.settings.cameraMode === 'fpv' ? 'iso' : 'fpv';
    this.applySettings({ cameraMode: next });
    if (this.mode === 'playing') {
      this.showBanner(
        next === 'fpv'
          ? 'Kamera First-Person (POV) aktif. Tekan V untuk Isometrik.'
          : 'Kamera Isometrik HD-2D aktif. Tekan V untuk First-Person.',
        'neutral',
        2.4
      );
    }
    return next;
  }

  public setManualClockHour(hour: number): void {
    const clamped = Math.max(SHIFT_START_HOUR, Math.min(23.98, hour));
    this.currentHour = clamped;
    this.restAdvisoryShown = clamped >= SHIFT_REST_HOUR;
    this.overtimeActive = clamped >= SHIFT_REST_HOUR;
    this.pendingShiftBoundary = 'none';
    this.shiftEndGraceTimer = 0;
    this.orderDemand = this.computeOrderDemand(clamped);
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    this.world.updateScheduledVendors(clamped, this.elapsed, this.weather.state.duskGlow, px, pz);
    if (this.mode === 'playing') {
      const h = Math.floor(clamped);
      const m = Math.floor((clamped - h) * 60);
      this.showBanner(
        `Jam diatur ke ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} (tetap berjalan otomatis).`,
        clamped >= SHIFT_REST_HOUR ? 'warning' : 'neutral',
        2.8
      );
    }
  }

  public chooseRestHome(): void {
    if (this.mode !== 'overtime' && this.mode !== 'playing') return;
    this.concludeShift('rest_22');
  }

  public chooseOvertimeContinue(): void {
    if (this.mode !== 'overtime') return;
    this.overtimeActive = true;
    this.pendingShiftBoundary = 'none';
    this.shiftEndGraceTimer = 0;
    this.mode = 'playing';
    this.audio.unlock();
    this.syncCameraProjection();
    this.showBanner(
      'Lembur 22:00 - 24:00 aktif! Bonus malam +Rp12.000, waspada Begal & Penumpang Hantu!',
      'warning',
      4.0
    );
  }

  public applySettings(partial: Partial<SaveData['settings']>): void {
    const prevQuality = this.save.settings.quality;
    const prevCamera = this.save.settings.cameraMode;
    this.save.settings = { ...this.save.settings, ...partial };
    this.audio.setMuted(this.save.settings.muted);
    this.audio.setMusicVolume(this.save.settings.musicVolume);
    this.audio.setSfxVolume(this.save.settings.sfxVolume);
    if (this.save.settings.quality !== prevQuality) {
      this.applyQualityProfile(this.save.settings.quality);
    }
    if (this.save.settings.cameraMode !== prevCamera) {
      this.syncCameraProjection();
    }
    persistSaveData(this.save);
  }

  public replaceSave(fresh: SaveData): void {
    this.save = fresh;
    this.fuel = fresh.fuel;
    this.stamina = fresh.stamina;
    this.durability = fresh.durability;
    this.audio.setMuted(fresh.settings.muted);
    this.audio.setMusicVolume(fresh.settings.musicVolume);
    this.audio.setSfxVolume(fresh.settings.sfxVolume);
    this.applyQualityProfile(fresh.settings.quality);
    this.scooter.applyUpgrades(fresh.upgrades);
    this.scooter.applyProfile(fresh.profile);
    this.scooter.applyPerks(fresh.unlockedPerks);
    this.onFootRig.applyProfile(fresh.profile);
    this.resetPlayerAtSpawn();
    this.clearSpotNpc();
    this.pendingOffer = null;
    this.activeOrder = null;
    this.pendingShiftBoundary = 'none';
    this.shiftEndGraceTimer = 0;
    this.mode = 'title';
    this.syncCameraProjection();
  }

  // --- Buku Catatan Hidup (accessible ANYWHERE via C / H / Book icon!), Rent, & Itemized Debt ---
  public tryOpenHomeBook(): void {
    if (this.mode !== 'playing') return;
    this.setMode('home');
    this.onHomeTrigger();
  }

  private addDebtItem(
    title: string,
    creditor: string,
    amount: number,
    category: 'awal' | 'kasbon' | 'kejadian'
  ): void {
    appendDebtItem(this.save, title, creditor, amount, category);
  }

  public payRentInstallment(amount: number): boolean {
    const res = applyRentPayment(this.save, amount);
    if (res.paid <= 0) return false;
    this.audio.playUpgradeBuy();
    persistSaveData(this.save);
    this.showBanner(`Cicilan kontrakan +${formatRupiah(res.paid)} dicatat Ibu Kontrakan.`, 'success', 2.8);
    return true;
  }

  private ensurePendingTwistIfDebtCleared(fastRecovery = false): void {
    this.debtRecoveryChecked = true;
    if (this.save.settings.cozyMode) return;
    if (this.save.story.pendingTwist) return;
    const threshold = Math.max(20000, Math.round(this.save.debtCycleTotal * 0.1));
    if (this.save.debtRemaining <= threshold) {
      const chosen = selectDelayedRoadTwist(this.save);
      this.save.story.pendingTwist = createPendingTwistSchedule(
        chosen.id,
        Math.random,
        fastRecovery
      );
      persistSaveData(this.save);
    }
  }

  public payDebtInstallment(amount: number): PlotTwistEvent | null {
    const res = applyDebtPayment(this.save, amount);
    if (res.paid <= 0) return null;
    this.audio.playUpgradeBuy();

    // Never spring an abrupt plot twist right on the pay button!
    // Celebrate the relief first, then schedule a real delayed in-world road incident cutscene.
    if (res.triggeredTwist && !this.save.story.pendingTwist) {
      const chosen = selectDelayedRoadTwist(this.save);
      this.save.story.pendingTwist = createPendingTwistSchedule(chosen.id);
      persistSaveData(this.save);
      this.showBanner(
        res.remainingDebt <= 0
          ? 'Alhamdulillah, semua tagihan lunas! Nikmati leganya jalanan Kota Sinarjaya.'
          : `Cicilan tinggal ${formatRupiah(res.remainingDebt)} lagi! Rasanya makin lega.`,
        'success',
        3.8
      );
      return null;
    }

    persistSaveData(this.save);
    this.showBanner(
      res.remainingDebt <= 0
        ? 'Alhamdulillah, semua tagihan lunas Rp0!'
        : `Cicilan hutang dibayar ${formatRupiah(res.paid)}. Sisa ${formatRupiah(res.remainingDebt)}.`,
      'success',
      2.8
    );
    return null;
  }

  public getActiveCutsceneView(): ActiveCutsceneView | null {
    if (!this.activeCutsceneDef) return null;
    const beat =
      this.activeCutsceneDef.beats[
        Math.min(this.activeCutsceneBeatIdx, this.activeCutsceneDef.beats.length - 1)
      ];
    if (!beat) return null;
    return {
      sceneId: this.activeCutsceneDef.id,
      kicker: this.activeCutsceneDef.kicker,
      title: this.activeCutsceneDef.title,
      locationLabel: this.activeCutsceneDef.locationLabel,
      mood: this.activeCutsceneDef.mood,
      step: this.activeCutsceneBeatIdx + 1,
      total: this.activeCutsceneDef.beats.length,
      beat,
    };
  }

  public startCutscene(scene: CutsceneSceneDef, onDone?: () => void): void {
    this.activeCutsceneDef = scene;
    this.activeCutsceneBeatIdx = 0;
    this.activeCutsceneElapsed = 0;
    this.activeCutsceneOnDone = onDone ?? null;
    this.activeCutsceneTilt = false;
    this.cutsceneSmokeAccum = 0;
    this.scooterSpeed = 0;
    this.scooterVelX = 0;
    this.scooterVelZ = 0;
    this.mode = 'cutscene';
    this.syncCameraProjection();
    if (scene.cameraAnchor !== 'player') {
      const from = gridToWorld(scene.cameraAnchor.gx, scene.cameraAnchor.gz);
      const look = gridToWorld(scene.cameraAnchor.lookGx, scene.cameraAnchor.lookGz);
      this.camera.position.set(from.x + 8.4, 8.2, from.z + 10.2);
      this.camera.lookAt(look.x, 1.4, look.z);
    } else {
      const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
      const py = this.onFoot ? 0 : this.playerElevation;
      const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
      this.camera.position.set(px + 5.4, py + 5.8, pz + 6.8);
      this.camera.lookAt(px, py + 0.72, pz);
    }
    if (scene.beats[0]) {
      this.applyCutsceneBeatEffects(scene.beats[0]);
    }
    this.onCutsceneStateChange?.(this.getActiveCutsceneView());
  }

  private applyCutsceneBeatEffects(beat: CutsceneSceneDef['beats'][number]): void {
    if (beat.sfx === 'crash') this.audio.playCrash();
    else if (beat.sfx === 'horn') this.audio.playCourierHorn();
    else if (beat.sfx === 'chime') this.audio.playPickupChime();
    else if (beat.sfx === 'whisper') this.audio.playGhostWhisper();
    else if (beat.sfx === 'chord') this.audio.playPlotTwistChord();

    if (beat.cameraImpact && !this.save.settings.reducedMotion) {
      this.cameraShake = 0.65;
    }
    this.activeCutsceneTilt = Boolean(beat.bikeTilted);
    if (beat.smokeBurst) {
      this.spawnBurst(this.scooterPos.x, this.playerElevation + 0.5, this.scooterPos.z, '#f2b149', 14);
      this.spawnSmokePuff(this.scooterPos.x, this.playerElevation + 0.55, this.scooterPos.z, 4);
    }
  }

  public advanceCutsceneBeat(): void {
    if (this.mode !== 'cutscene' || !this.activeCutsceneDef) return;
    this.activeCutsceneBeatIdx += 1;
    if (this.activeCutsceneBeatIdx >= this.activeCutsceneDef.beats.length) {
      this.finishCutscene();
      return;
    }
    this.applyCutsceneBeatEffects(this.activeCutsceneDef.beats[this.activeCutsceneBeatIdx]);
    this.onCutsceneStateChange?.(this.getActiveCutsceneView());
  }

  public skipCutscene(): void {
    if (this.mode !== 'cutscene' || !this.activeCutsceneDef) return;
    this.finishCutscene();
  }

  private finishCutscene(): void {
    const finished = this.activeCutsceneDef;
    const doneCb = this.activeCutsceneOnDone;
    this.activeCutsceneDef = null;
    this.activeCutsceneBeatIdx = 0;
    this.activeCutsceneOnDone = null;
    this.activeCutsceneTilt = false;
    this.scooter.chassisPivot.rotation.z = 0;

    if (finished && !this.save.story.seenCutsceneIds.includes(finished.id)) {
      this.save.story.seenCutsceneIds.push(finished.id);
      persistSaveData(this.save);
    }
    this.onCutsceneStateChange?.(null);

    if (doneCb) {
      doneCb();
    } else {
      this.setMode('playing');
    }
  }

  public triggerTwistCutscene(twist: PlotTwistEvent): void {
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    const zoneLabel = ZONE_LABELS[getZoneAtWorld(px, pz)];
    const scene = buildTwistCutscene(twist, this.save.profile.name, zoneLabel);
    this.startCutscene(scene, () => {
      this.audio.playPlotTwistChord();
      this.setMode('twist');
      this.onPlotTwistTrigger(twist);
    });
  }

  public triggerChapterCutsceneIfUnseen(chapter: number): boolean {
    const scene = buildChapterCutscene(chapter, this.save.profile.name);
    if (!scene || this.save.story.seenCutsceneIds.includes(scene.id)) return false;
    this.startCutscene(scene);
    return true;
  }

  public triggerChapterCutsceneForQA(chapter: number): boolean {
    const scene = buildChapterCutscene(chapter, this.save.profile.name);
    if (!scene) return false;
    this.startCutscene(scene);
    return true;
  }

  public triggerRoadTwistCutsceneForQA(twistId?: string): boolean {
    const twist =
      (twistId ? PLOT_TWIST_DECK.find((t) => t.id === twistId) : undefined) ??
      PLOT_TWIST_DECK.find((t) => t.id === 'twist_nabrak_tikungan') ??
      PLOT_TWIST_DECK[0];
    this.triggerTwistCutscene(twist);
    return true;
  }

  public getFadeableDebug(): {
    totalFadeables: number;
    currentlyFadedCount: number;
    playerWorld: { x: number; z: number };
  } {
    let totalFadeables = 0;
    let currentlyFadedCount = 0;
    for (const chunk of this.world.chunks) {
      totalFadeables += chunk.fadeables.length;
      for (const f of chunk.fadeables) {
        if (f.isFaded) currentlyFadedCount += 1;
      }
    }
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    return {
      totalFadeables,
      currentlyFadedCount,
      playerWorld: { x: Number(px.toFixed(2)), z: Number(pz.toFixed(2)) },
    };
  }

  public equipLoadoutForQA(opts: {
    bikeModel?: BikeModelId;
    bikeColor?: string;
    helmetStyle?: HelmetStyleId;
    helmetColor?: string;
    jacketStyle?: JacketStyleId;
    jacketColor?: string;
    upgrades?: Partial<UpgradeLevels>;
  }): void {
    if (opts.bikeModel) {
      if (!this.save.ownedBikes.includes(opts.bikeModel)) {
        this.save.ownedBikes.push(opts.bikeModel);
      }
      this.save.profile.bikeModel = opts.bikeModel;
    }
    if (opts.bikeColor) this.save.profile.bikeColor = opts.bikeColor;
    if (opts.helmetStyle) {
      if (!this.save.ownedHelmetStyles.includes(opts.helmetStyle)) {
        this.save.ownedHelmetStyles.push(opts.helmetStyle);
      }
      this.save.profile.helmetStyle = opts.helmetStyle;
    }
    if (opts.helmetColor) this.save.profile.helmetColor = opts.helmetColor;
    if (opts.jacketStyle) {
      if (!this.save.ownedJacketStyles.includes(opts.jacketStyle)) {
        this.save.ownedJacketStyles.push(opts.jacketStyle);
      }
      this.save.profile.jacketStyle = opts.jacketStyle;
    }
    if (opts.jacketColor) this.save.profile.jacketColor = opts.jacketColor;
    if (opts.upgrades) {
      this.save.upgrades = { ...this.save.upgrades, ...opts.upgrades };
    }
    this.scooter.applyProfile(this.save.profile);
    this.scooter.applyUpgrades(this.save.upgrades);
    this.onFootRig.applyProfile(this.save.profile);
    persistSaveData(this.save);
  }

  public resolvePlotTwist(twist: PlotTwistEvent, accept: boolean): void {
    const applied = applyPlotTwistDecision(this.save, twist, accept);
    if (applied) {
      this.scooter.applyPerks(this.save.unlockedPerks);
      if (twist.id === 'twist_nabrak_tikungan') {
        this.durability = Math.max(35, Math.round(this.durability * 0.72));
        this.save.durability = this.durability;
      }
      persistSaveData(this.save);
      this.showBanner(
        `Tagihan baru dicatat di HP. Lencana "${twist.badge}" & perk permanen kini aktif!`,
        'warning',
        4.2
      );
    } else {
      this.showBanner('Mode Santai: kejadian dilewati, nikmati hari dengan tenang!', 'success', 3.0);
    }
    this.setMode('playing');
  }

  public sleepAtKontrakan(): void {
    if (!this.isNearFacilityType('home')) {
      this.showBanner('Pulang dulu ke Kontrakan RT 04 (ikon H) untuk tidur istirahat.', 'warning', 3.0);
      return;
    }
    this.concludeShift('home_sleep');
  }

  // --- Bengkel Upgrades, Service, Bike Shop & Repaint (with Kasbon Anti-Softlock!) ---
  public tryOpenBengkelFromWorld(): void {
    if (this.mode !== 'playing') return;
    if (this.isNearFacilityType('bengkel')) {
      this.setMode('bengkel');
      this.onBengkelTrigger();
    } else {
      this.showBanner(
        'Bengkel Kang Ujang ada di ikon B kuning. Berkendara ke sana dulu!',
        'warning',
        3.0
      );
    }
  }

  public serviceMotorAtBengkel(tier: 'light' | 'full', useKasbon = false): boolean {
    if (this.durability >= 99) return false;
    const cost = tier === 'full' ? SCOOTER_PHYSICS.serviceFullCost : SCOOTER_PHYSICS.serviceLightCost;
    const gain = tier === 'full' ? 100 : 45;
    if (!this.chargeOrKasbon(cost, useKasbon, 'Servis Bengkel')) return false;

    this.durability = Math.min(100, this.durability + gain);
    this.save.durability = Math.round(this.durability);
    this.audio.playUpgradeBuy();
    persistSaveData(this.save);
    this.showBanner(
      `Servis selesai! Kondisi motor kini ${Math.round(this.durability)}%.`,
      'success',
      2.8
    );
    return true;
  }

  public buyUpgrade(key: UpgradeKey): boolean {
    const spec = UPGRADE_SPECS.find((u) => u.key === key);
    if (!spec) return false;
    const curLevel = this.save.upgrades[key];
    if (curLevel >= 3) return false;
    const cost = spec.costs[curLevel];
    if (this.save.cash < cost) return false;

    this.save.cash -= cost;
    this.save.upgrades[key] = curLevel + 1;
    this.scooter.applyUpgrades(this.save.upgrades);
    if (key === 'knalpot') {
      this.audio.playExhaustRev(curLevel + 1);
    } else {
      this.audio.playUpgradeBuy();
    }
    persistSaveData(this.save);
    const tierName = spec.tierNames[curLevel] ?? `Lv.${curLevel + 1}`;
    this.showBanner(`${spec.name}: ${tierName} terpasang!`, 'success', 2.8);
    return true;
  }

  public testExhaustSound(level?: number): void {
    const lv = typeof level === 'number' ? level : this.save.upgrades.knalpot;
    this.audio.playExhaustRev(lv);
  }

  public buyOrEquipBikeAtBengkel(bikeModel: BikeModelId): boolean {
    const spec = BIKE_MODELS.find((b) => b.id === bikeModel);
    if (!spec) return false;

    const alreadyOwned = this.save.ownedBikes.includes(bikeModel);
    if (alreadyOwned) {
      if (this.save.profile.bikeModel === bikeModel) return false;
      this.save.profile.bikeModel = bikeModel;
      this.scooter.applyProfile(this.save.profile);
      this.audio.playMountToggle(true);
      persistSaveData(this.save);
      this.showBanner(`Berhasil ganti ke ${spec.name}!`, 'success', 2.6);
      return true;
    }

    if (this.save.cash < spec.price) return false;
    this.save.cash -= spec.price;
    this.save.ownedBikes.push(bikeModel);
    this.save.profile.bikeModel = bikeModel;
    this.scooter.applyProfile(this.save.profile);
    this.audio.playUpgradeBuy();
    persistSaveData(this.save);
    this.showBanner(`${spec.name} dibeli & langsung dipakai!`, 'success', 3.0);
    return true;
  }

  public buyOrEquipHelmetStyle(style: HelmetStyleId): boolean {
    const spec = HELMET_STYLES.find((h) => h.id === style);
    if (!spec) return false;

    const owned = this.save.ownedHelmetStyles.includes(style);
    if (owned) {
      if (this.save.profile.helmetStyle === style) return false;
      this.save.profile.helmetStyle = style;
      this.scooter.applyProfile(this.save.profile);
      this.onFootRig.applyProfile(this.save.profile);
      this.audio.playMountToggle(true);
      persistSaveData(this.save);
      this.showBanner(`Helm diganti ke ${spec.name}!`, 'success', 2.6);
      return true;
    }

    if (this.save.cash < spec.price) return false;
    this.save.cash -= spec.price;
    this.save.ownedHelmetStyles.push(style);
    this.save.profile.helmetStyle = style;
    this.scooter.applyProfile(this.save.profile);
    this.onFootRig.applyProfile(this.save.profile);
    this.audio.playUpgradeBuy();
    persistSaveData(this.save);
    this.showBanner(`${spec.name} dibeli & langsung dipakai!`, 'success', 3.0);
    return true;
  }

  public buyOrEquipJacketStyle(style: JacketStyleId): boolean {
    const spec = JACKET_STYLES.find((j) => j.id === style);
    if (!spec) return false;

    const owned = this.save.ownedJacketStyles.includes(style);
    if (owned) {
      if (this.save.profile.jacketStyle === style) return false;
      this.save.profile.jacketStyle = style;
      this.scooter.applyProfile(this.save.profile);
      this.onFootRig.applyProfile(this.save.profile);
      this.audio.playMountToggle(true);
      persistSaveData(this.save);
      this.showBanner(`Jaket diganti ke ${spec.name}!`, 'success', 2.6);
      return true;
    }

    if (this.save.cash < spec.price) return false;
    this.save.cash -= spec.price;
    this.save.ownedJacketStyles.push(style);
    this.save.profile.jacketStyle = style;
    this.scooter.applyProfile(this.save.profile);
    this.onFootRig.applyProfile(this.save.profile);
    this.audio.playUpgradeBuy();
    persistSaveData(this.save);
    this.showBanner(`${spec.name} dibeli & langsung dipakai!`, 'success', 3.0);
    return true;
  }

  public repaintAtBengkel(kind: 'bike' | 'jacket' | 'helmet', colorHex: string): boolean {
    const cost =
      kind === 'bike'
        ? REPAINT_BIKE_COST
        : kind === 'helmet'
          ? REPAINT_HELMET_COST
          : REPAINT_JACKET_COST;
    const current =
      kind === 'bike'
        ? this.save.profile.bikeColor
        : kind === 'helmet'
          ? this.save.profile.helmetColor
          : this.save.profile.jacketColor;
    if (current.toLowerCase() === colorHex.toLowerCase()) return false;
    if (this.save.cash < cost) return false;

    this.save.cash -= cost;
    if (kind === 'bike') this.save.profile.bikeColor = colorHex;
    else if (kind === 'helmet') this.save.profile.helmetColor = colorHex;
    else this.save.profile.jacketColor = colorHex;
    this.scooter.applyProfile(this.save.profile);
    this.onFootRig.applyProfile(this.save.profile);
    this.audio.playUpgradeBuy();
    persistSaveData(this.save);
    this.showBanner(
      kind === 'bike'
        ? 'Cat motor baru selesai dipasang!'
        : kind === 'helmet'
          ? 'Warna helm baru selesai dicat!'
          : 'Warna jaket baru dipakai!',
      'success',
      2.6
    );
    return true;
  }

  // --- Facilities: SPBU Queue, Eceran, Warung, Warkop Street Intel, PKL Snack (with Kasbon!) ---
  private chargeOrKasbon(cost: number, useKasbon: boolean, label: string): boolean {
    if (!useKasbon && this.save.cash < cost) return false;
    if (useKasbon) {
      const withInterest = Math.round(cost * (1 + SCOOTER_PHYSICS.kasbonInterestRate));
      this.addDebtItem(`Kasbon ${label}`, `${label} (+10%)`, withInterest, 'kasbon');
      this.showBanner(
        `Kasbon ${label} +${formatRupiah(withInterest)} dicatat ke rincian hutang.`,
        'warning',
        3.2
      );
      return true;
    }
    const res = applyChargeOrKasbon(this.save, cost, false, label);
    return res.ok;
  }

  public interactNearbyFacility(): void {
    if (this.mode !== 'playing') return;
    const fac = this.getNearbyFacility();
    if (!fac) {
      this.showBanner(
        'Dekati fasilitas di peta: Kontrakan (H), SPBU (S), Warung (W), Warkop (K), PKL (J), atau Bengkel (B).',
        'warning',
        3.0
      );
      return;
    }
    if (fac.type === 'home') {
      this.setMode('home');
      this.onHomeTrigger();
    } else if (fac.type === 'bengkel') {
      this.setMode('bengkel');
      this.onBengkelTrigger();
    } else if (fac.type === 'school') {
      this.showBanner('Sekolah Negeri Sinarjaya: ramai orderan ojek pagi & siang!', 'neutral', 2.8);
    } else if (fac.type === 'mushola') {
      this.stamina = Math.min(100, this.stamina + 18);
      this.save.stamina = Math.round(this.stamina);
      this.audio.playCoffeeSip();
      persistSaveData(this.save);
      this.showBanner(`Rehat tenang di ${fac.name} (+18% stamina, gratis!).`, 'success', 3.2);
    } else if (fac.type === 'taman') {
      this.stamina = Math.min(100, this.stamina + 15);
      this.save.stamina = Math.round(this.stamina);
      persistSaveData(this.save);
      this.showBanner(`Duduk santai di ${fac.name} (+15% stamina).`, 'success', 3.0);
    } else if (fac.type === 'pos_ronda') {
      const tip =
        this.currentHour >= 21.0
          ? 'Hansip Pos Ronda: "Malam ini hati-hati lewat tepi gelap Kaliwangi & ujung Gang Melati ya Kang!"'
          : 'Hansip Pos Ronda: "Siang aman terkendali Kang! Nanti jam 22:00 ke atas waspada begal."';
      this.showBanner(tip, 'neutral', 4.2);
    } else {
      this.setMode('facility');
      this.onFacilityTrigger(fac);
    }
  }

  public startSpbuRefuel(mode: 'half' | 'full', useKasbon = false): boolean {
    if (this.fuel >= 98) return false;
    const cost = mode === 'full' ? SCOOTER_PHYSICS.spbuFullCost : SCOOTER_PHYSICS.spbuHalfCost;
    if (!useKasbon && this.save.cash < cost) return false;

    const q = this.spbuQueue.queueCount;
    const waitSec = q <= 4 ? 2.8 : q <= 7 ? 6.5 : 11.5;
    this.spbuQueue.waitTotalSec = waitSec;
    this.spbuQueue.waitRemainingSec = waitSec;
    this.spbuQueue.isRefueling = true;
    this.spbuQueue.pendingMode = useKasbon ? 'kasbon' : mode;
    this.setMode('playing');
    this.showBanner(
      q >= 5
        ? `Mengantre di SPBU (${q} kendaraan, ~${Math.ceil(waitSec)} dtk)...`
        : 'Petugas SPBU: "Dimulai dari nol ya Kang!"',
      'neutral',
      3.0
    );
    return true;
  }

  public buyEceranFuel(useKasbon = false): boolean {
    if (this.fuel >= 98) return false;
    if (!this.chargeOrKasbon(SCOOTER_PHYSICS.eceranFuelCost, useKasbon, 'Bensin Eceran')) {
      return false;
    }
    this.fuel = Math.min(100, this.fuel + 35);
    this.save.fuel = Math.round(this.fuel);
    this.audio.playFuelPump();
    persistSaveData(this.save);
    this.setMode('playing');
    this.showBanner(`Isi bensin eceran cepat! Bensin kini ${Math.round(this.fuel)}%.`, 'success', 2.8);
    return true;
  }

  public buyFoodOrCoffee(kind: 'coffee' | 'pkl' | 'meal', useKasbon = false): boolean {
    const cost =
      kind === 'meal'
        ? SCOOTER_PHYSICS.mealCost
        : kind === 'pkl'
          ? SCOOTER_PHYSICS.pklSnackCost
          : SCOOTER_PHYSICS.coffeeCost;
    const label = kind === 'meal' ? 'Makan Warung' : kind === 'pkl' ? 'Jajan PKL' : 'Ngopi Warkop';
    if (!this.chargeOrKasbon(cost, useKasbon, label)) return false;

    const gain = kind === 'meal' ? 85 : 35;
    this.stamina = Math.min(100, this.stamina + gain);
    this.save.stamina = Math.round(this.stamina);
    if (kind === 'meal') {
      this.fullBelliedHoursLeft = 3.0;
      this.audio.playEatMunch();
    } else {
      this.audio.playCoffeeSip();
    }

    // Coffee / hangout accelerates escaping Anyep dry spells!
    if (!this.activeOrder && !this.pendingOffer && this.pendingOrderDelay > 2.2) {
      this.pendingOrderDelay = 2.0;
    }
    persistSaveData(this.save);
    this.setMode('playing');

    const near = this.getNearbyFacility();
    if (near && (near.type === 'warkop' || near.type === 'warung')) {
      const intel = this.generateWarkopStreetIntel();
      this.showBanner(`${label} selesai! Info Warkop: ${intel}`, 'success', 4.6);
    } else {
      this.showBanner(`${label} selesai! Stamina kini ${Math.round(this.stamina)}%.`, 'success', 2.8);
    }
    return true;
  }

  public buyScheduledVendorDish(facility: FacilitySpot, useKasbon = false): boolean {
    const menu = facility.vendorMenu;
    if (!menu) return false;
    if (!this.chargeOrKasbon(menu.cost, useKasbon, facility.name)) return false;

    this.stamina = Math.min(100, this.stamina + menu.staminaGain);
    this.save.stamina = Math.round(this.stamina);
    if (menu.staminaGain >= 60) {
      this.fullBelliedHoursLeft = Math.max(this.fullBelliedHoursLeft, 2.5);
    }
    this.audio.playEatMunch();
    persistSaveData(this.save);
    this.setMode('playing');
    this.showBanner(
      `Nikmat! ${menu.dishName} di ${facility.name} (+${menu.staminaGain}% stamina).`,
      'success',
      3.4
    );
    return true;
  }

  public buyMaterialToolKit(kind: 'tools' | 'gloves', useKasbon = false): boolean {
    if (kind === 'tools') {
      if (this.durability >= 99) return false;
      if (!this.chargeOrKasbon(8000, useKasbon, 'Kunci & Tambal Darurat (TB. Sinar Bangunan)')) {
        return false;
      }
      this.durability = Math.min(100, this.durability + 40);
      this.save.durability = Math.round(this.durability);
      this.audio.playPickupChime();
      persistSaveData(this.save);
      this.setMode('playing');
      this.showBanner(
        `Mandor TB. Sinar Bangunan: "Beres Kang, motor aman!" Kondisi motor kini ${Math.round(this.durability)}%.`,
        'success',
        3.4
      );
      return true;
    }
    if (!this.chargeOrKasbon(5000, useKasbon, 'Sarung Tangan & Minum Proyek')) {
      return false;
    }
    this.stamina = Math.min(100, this.stamina + 30);
    this.save.stamina = Math.round(this.stamina);
    this.audio.playCoffeeSip();
    persistSaveData(this.save);
    this.setMode('playing');
    this.showBanner(
      `Beli sarung tangan & minuman proyek di TB. Sinar Bangunan (+30% stamina).`,
      'success',
      3.2
    );
    return true;
  }

  public buyClinicVitamin(useKasbon = false): boolean {
    if (!this.chargeOrKasbon(7000, useKasbon, 'Vitamin & Tolak Angin 24J')) {
      return false;
    }
    this.stamina = Math.min(100, this.stamina + 55);
    this.save.stamina = Math.round(this.stamina);
    this.fullBelliedHoursLeft = Math.max(this.fullBelliedHoursLeft, 2.0);
    this.audio.playCoffeeSip();
    persistSaveData(this.save);
    this.setMode('playing');
    this.showBanner(
      `Apoteker Klinik 24J: "Minum rutin ya Kang!" Stamina kini ${Math.round(this.stamina)}%.`,
      'success',
      3.4
    );
    return true;
  }

  public requestTerminalOrder(): boolean {
    this.setMode('playing');
    if (this.activeOrder || this.pendingOffer) {
      this.showBanner('Selesaikan orderan yang aktif dulu sebelum narik penumpang Terminal!', 'warning', 3.0);
      return false;
    }
    this.pendingOrderDelay = 0.8;
    this.audio.playPickupChime();
    this.showBanner(
      'Kernet Terminal Bus: "Siap-siap Kang, penumpang & titipan bus AKAP lagi keluar peron!"',
      'success',
      3.6
    );
    return true;
  }

  public teleportForInspection(gx: number, gz: number, yaw = 0): void {
    const pt = gridToWorld(gx, gz);
    this.onFoot = false;
    this.onFlyover = false;
    this.playerElevation = 0;
    this.scooterSpeed = 0;
    this.scooterVelX = 0;
    this.scooterVelZ = 0;
    this.scooterPos.set(pt.x, 0, pt.z);
    this.scooterYaw = yaw;
    this.footPos.copy(this.scooterPos);
    this.scooter.root.position.copy(this.scooterPos);
    this.scooter.root.rotation.y = yaw;
    this.positionCameraImmediate();
  }

  public getCurrentHotspot(): ActiveHotspotZone {
    return getActiveHotspotForTime(this.currentHour, this.save.dayIndex);
  }

  public getStoryDebug(): {
    chapter: number;
    chapterTitle: string;
    tupoPoints: number;
    tupoTier: number;
    completedQuests: string[];
    availableQuests: string[];
    unreadCount: number;
    vipContacts: string[];
    endingChoice: string | null;
    hotspot: ActiveHotspotZone;
  } {
    const ch = getCurrentChapterDef(this.save.story.chapter);
    return {
      chapter: ch.chapter,
      chapterTitle: ch.title,
      tupoPoints: this.save.story.dailyTupoPoints,
      tupoTier: this.save.story.dailyTupoClaimedTier,
      completedQuests: [...this.save.story.completedQuestIds],
      availableQuests: getAvailableStoryQuests(this.save).map((q) => q.id),
      unreadCount: getUnreadStoryCount(this.save),
      vipContacts: [...this.save.story.vipContacts],
      endingChoice: this.save.story.endingChoice,
      hotspot: this.getCurrentHotspot(),
    };
  }

  public markStoryInboxRead(): void {
    const avail = getAvailableStoryQuests(this.save);
    let changed = false;
    for (const q of avail) {
      if (!this.save.story.readQuestIds.includes(q.id)) {
        this.save.story.readQuestIds.push(q.id);
        changed = true;
      }
    }
    if (changed) persistSaveData(this.save);
  }

  public startStoryQuest(questId: string): boolean {
    const quest = STORY_QUESTS.find((q) => q.id === questId);
    if (!quest) return false;
    if (quest.chapter > this.save.story.chapter) return false;
    if (this.save.story.completedQuestIds.includes(quest.id)) return false;

    if (this.pendingShiftBoundary !== 'none' || this.shiftEndGraceTimer > 0) {
      this.showBanner(
        'Shift hari ini sudah berakhir. Ambil misi warga ini besok pagi ya!',
        'warning',
        3.2
      );
      return false;
    }

    if (this.activeOrder) {
      this.showBanner(
        'Selesaikan orderan yang sedang jalan dulu sebelum mengambil misi tokoh.',
        'warning',
        3.2
      );
      return false;
    }

    const findSpot = (id: string): DeliverySpot | undefined =>
      this.world.merchantSpots.find((m) => m.id === id) ??
      this.world.deliverySpots.find((d) => d.id === id);

    const pickupSpot = findSpot(quest.pickupSpotId) ?? this.world.merchantSpots[0];
    const dropSpot = findSpot(quest.dropSpotId) ?? this.world.deliverySpots[0];
    const secondSpot = quest.secondDropSpotId ? findSpot(quest.secondDropSpotId) : undefined;

    this.pendingOffer = null;
    this.orderCounter += 1;
    const tasBonus = this.save.upgrades.tas * 4;
    const isHeavy = quest.orderKind === 'heavy_cargo';
    const isExpress = quest.orderKind === 'terminal_express';
    const maxTime = (isExpress ? 38 : secondSpot ? 48 : 50) + tasBonus;
    const maxIntegrity = isHeavy ? 3 + this.save.upgrades.tas : 99;

    this.activeOrder = {
      id: this.orderCounter,
      orderType: 'story_quest',
      stage: 'pickup',
      pickupSpotId: pickupSpot.id,
      pickupName: pickupSpot.name,
      pickupZone: pickupSpot.zone,
      pickupX: pickupSpot.x,
      pickupZ: pickupSpot.z,
      spotId: dropSpot.id,
      spotName: dropSpot.name,
      zone: dropSpot.zone,
      x: dropSpot.x,
      z: dropSpot.z,
      customerName: quest.senderName,
      merchantName: pickupSpot.name,
      itemLabel: quest.itemLabel,
      packageType: isHeavy ? 'pecah_belah' : 'reguler',
      timeLeft: maxTime,
      maxTime,
      isLate: false,
      isContested: false,
      rivalName: null,
      integrity: maxIntegrity,
      maxIntegrity,
      baseReward: quest.reward,
      fastTip: 5000,
      nightBonus: this.overtimeActive ? 12000 : 0,
      rainSurge: this.weather.state.rainIntensity > 0.2,
      weekendMultiplier: getWeekendMultiplier(this.save.dayIndex),
      passengerBoarded: false,
      isHeavyCargo: isHeavy,
      batchStopIndex: secondSpot ? 1 : undefined,
      batchTotalStops: secondSpot ? 2 : undefined,
      secondSpotId: secondSpot?.id,
      secondSpotName: secondSpot?.name,
      secondX: secondSpot?.x,
      secondZ: secondSpot?.z,
      storyQuestId: quest.id,
      storySenderName: quest.senderName,
      vipSenderId: quest.senderId,
      tupoPoints: quest.tupoPoints,
    };

    if (!this.save.story.readQuestIds.includes(quest.id)) {
      this.save.story.readQuestIds.push(quest.id);
      persistSaveData(this.save);
    }

    this.spawnSpotNpc(pickupSpot, true, false);
    this.scooter.setPackageVisual(null);
    this.scooter.setPassengerVisual('none');
    this.setMode('playing');
    this.audio.playPickupChime();
    this.showBanner(
      `Misi ${quest.senderName} diterima! Jemput di ${pickupSpot.name} lalu antar ke ${dropSpot.name}.`,
      'success',
      4.0
    );
    return true;
  }

  public triggerRoadDilemmaNow(): RoadDilemmaEvent | null {
    if (this.activeDilemma) return this.activeDilemma;
    const isWeekend = this.save.dayIndex >= 5;
    const isRaining = this.weather.state.rainIntensity > 0.2;
    const dilemma = pickRoadDilemma(this.save, isWeekend, isRaining);
    this.activeDilemma = dilemma;
    this.setMode('dilemma');
    this.audio.playOrderPing();
    this.onDilemmaTrigger?.(dilemma);
    return dilemma;
  }

  public resolveRoadDilemma(choice: 'A' | 'B'): void {
    if (!this.activeDilemma) return;
    const dilemma = this.activeDilemma;
    this.activeDilemma = null;

    this.save.fuel = Math.round(this.fuel);
    this.save.stamina = Math.round(this.stamina);
    this.save.durability = Math.round(this.durability);

    const res = applyRoadDilemmaOption(this.save, dilemma, choice);
    this.fuel = this.save.fuel;
    this.stamina = this.save.stamina;
    this.durability = this.save.durability;
    persistSaveData(this.save);

    this.setMode('playing');
    this.audio.playPickupChime();

    const extras: string[] = [];
    if (res.tupoClaimed.length > 0) {
      const last = res.tupoClaimed[res.tupoClaimed.length - 1];
      extras.push(`${last.label} (+${formatRupiah(last.bonusCash)})`);
    }
    if (res.unlockedVip) {
      extras.push(`Kontak VIP: ${STORY_CHARACTER_META[res.unlockedVip].name}`);
    }
    const extraText = extras.length > 0 ? ` [${extras.join(' | ')}]` : '';
    this.showBanner(`${res.option.resultText}${extraText}`, 'success', 4.6);
  }

  public selectStoryEnding(choice: EndingChoiceId): boolean {
    if (this.save.story.chapter < 5 || this.save.story.endingChoice) return false;
    const res = chooseEndingPath(this.save, choice);
    this.scooter.applyPerks(this.save.unlockedPerks);
    persistSaveData(this.save);
    this.audio.playDeliverySuccess(true);
    this.showBanner(
      `Bab 5 Tuntas: ${res.title}! Perk "${res.perkLabel}" aktif selamanya.`,
      'success',
      5.0
    );
    return true;
  }

  public renderFullCityMap(canvas: HTMLCanvasElement): void {
    if (!this.minimap) return;
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    this.minimap.renderFullOverview(canvas, {
      playerX: px,
      playerZ: pz,
      playerYaw: this.onFoot ? this.footYaw : this.scooterYaw,
      activeJam: this.activeJam,
      activeRoadwork: this.world.getActiveRoadwork(),
      order: this.activeOrder,
      emergencyCompass: this.getEmergencyCompassTarget(px, pz),
      hotspot: this.getCurrentHotspot(),
    });
  }

  public setManualGpsPinByFacilityType(
    type: FacilitySpot['type'] | 'vendor_stall'
  ): EmergencyCompassTarget | null {
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    let best: FacilitySpot | null = null;
    let bestD = Infinity;
    for (const f of this.world.facilities) {
      if (f.type !== type) continue;
      if (type === 'vendor_stall') {
        const rig = this.world.scheduledVendors.find((v) => v.spec.id === f.id);
        if (rig && !rig.active) continue;
      }
      const d = Math.hypot(px - f.x, pz - f.z);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    if (!best) return null;
    this.manualGpsPin = { kind: 'pin', label: best.name, x: best.x, z: best.z };
    this.audio.playPickupChime();
    this.showBanner(`Pin GPS diarahkan ke ${best.name}.`, 'success', 2.8);
    return this.manualGpsPin;
  }

  public setManualGpsPinFromMapUv(u: number, v: number): EmergencyCompassTarget {
    const worldX = -WORLD_HALF + Math.max(0.03, Math.min(0.97, u)) * (GRID_SIZE * TILE_SIZE);
    const worldZ = -WORLD_HALF + Math.max(0.03, Math.min(0.97, v)) * (GRID_SIZE * TILE_SIZE);

    // Snap cleanly to a nearby facility if clicked within 7m of one.
    let nearestFac: FacilitySpot | null = null;
    let nearestDist = 7.5;
    for (const f of this.world.facilities) {
      const d = Math.hypot(worldX - f.x, worldZ - f.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestFac = f;
      }
    }
    if (nearestFac) {
      this.manualGpsPin = { kind: 'pin', label: nearestFac.name, x: nearestFac.x, z: nearestFac.z };
    } else {
      const zone = getZoneAtWorld(worldX, worldZ);
      this.manualGpsPin = {
        kind: 'pin',
        label: ZONE_LABELS[zone],
        x: worldX,
        z: worldZ,
      };
    }
    this.audio.playPickupChime();
    this.showBanner(`Pin GPS diarahkan ke ${this.manualGpsPin.label}.`, 'success', 2.8);
    return this.manualGpsPin;
  }

  public clearManualGpsPin(): void {
    this.manualGpsPin = null;
  }

  public getManualGpsPin(): EmergencyCompassTarget | null {
    return this.manualGpsPin;
  }

  public getTrafficLightStates(): { id: string; ns: string; ew: string }[] {
    return this.world.trafficLights.map((t) => ({ id: t.id, ns: t.nsSignal, ew: t.ewSignal }));
  }

  public getVehicleOverlapCount(): number {
    return this.living.getVehicleOverlapCount();
  }

  public getPedestrianHealth(): {
    graphNodes: number;
    graphEdges: number;
    totalNpcs: number;
    stuckNpcs: number;
  } {
    return this.living.getPedestrianHealth();
  }

  public getAtmosphereStats() {
    return this.living.getAtmosphereStats();
  }

  public getSpbuFlowDebug() {
    return this.living.getSpbuFlowDebug();
  }

  public getRoadworkState() {
    return {
      active: this.world.getActiveRoadwork(),
      sites: this.world.roadworkSites.map((s) => ({
        id: s.spec.id,
        roadName: s.spec.roadName,
        stage: s.stage,
        progress: Math.round(s.progress * 100),
        x: Number(s.spec.x.toFixed(1)),
        z: Number(s.spec.z.toFixed(1)),
      })),
    };
  }

  public advanceRoadworkForInspection(seconds: number) {
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    return this.world.updateRoadworkSites(seconds, this.elapsed, this.weather.state.duskGlow, px, pz);
  }

  public getWeatherDebug() {
    return this.weather.getWeatherDebug();
  }

  public rollRandomWeatherForInspection(forceMode?: 'clear' | 'drizzle' | 'heavy') {
    return this.weather.rollNextRandomRain(false, forceMode);
  }

  public stageAngkotAtHalteForInspection(halteId = 'halte_alun'): boolean {
    return this.living.stageAngkotAtHalteForInspection(halteId);
  }

  public getJamHornsTriggered(): number {
    return this.audio.getJamHornsTriggered();
  }

  public forceTrafficJamForInspection(corridorIdx = 2): ActiveJamInfo | null {
    const info = this.living.forceTrafficJamForInspection(corridorIdx);
    this.activeJam = info;
    return info;
  }

  public spawnAndAcceptOrderForInspection(): ActiveOrder | null {
    if (!this.activeOrder) {
      if (!this.pendingOffer) this.generateOrderOffer();
      if (this.pendingOffer) this.acceptOrderOffer();
    }
    return this.activeOrder;
  }

  public getLastGpsNavigation(): GpsNavigationResult | null {
    return this.lastGpsNav;
  }

  public getPushReason(): 'none' | 'fuel' | 'service' | 'both' {
    const noFuel = this.fuel <= 0;
    const broken = this.durability <= SCOOTER_PHYSICS.breakdownDurabilityThreshold;
    if (noFuel && broken) return 'both';
    if (noFuel) return 'fuel';
    if (broken) return 'service';
    return 'none';
  }

  public setVitalsForInspection(fuel: number, durability: number): void {
    this.fuel = Math.max(0, Math.min(100, fuel));
    this.durability = Math.max(0, Math.min(100, durability));
    this.save.fuel = Math.round(this.fuel);
    this.save.durability = Math.round(this.durability);
    const reason = this.getPushReason();
    if (reason === 'both') {
      this.showBanner('Bensin habis & motor mogok! Dorong motor ke SPBU (S) atau Bengkel (B).', 'danger', 4.2);
    } else if (reason === 'service') {
      this.showBanner('Motor mogok & perlu servis! Dorong pelan ke Bengkel Kang Ujang (ikon B).', 'danger', 4.2);
    } else if (reason === 'fuel') {
      this.showBanner('Bensin habis! Dorong pelan ke SPBU (S) atau Bensin Eceran.', 'danger', 4.2);
    }
  }

  public generateWarkopStreetIntel(): string {
    const aiRumor = this.aiDirector.getRandomWarkopRumor();
    if (this.currentHour >= 21.0) {
      return 'Hati-hati kalau lembur lewat Bukit Cemara atas, katanya suka ada penumpang aneh...';
    }
    if (this.weather.state.floodDepth > 0.25 || this.weather.state.rainIntensity > 0.4) {
      return 'Hujan deras nih, tarif lagi Surge +30% tapi Kaliwangi mulai tergenang!';
    }
    if (this.activeJam) {
      return `Hindari ${this.activeJam.corridorName}, lagi macet karena ${this.activeJam.cause}!`;
    }
    if (aiRumor) return aiRumor;
    if (this.spbuQueue.queueCount >= 4) {
      return `SPBU Arteri Barat lagi antre panjang (${this.spbuQueue.queueCount} kendaraan), mending eceran kalau darurat!`;
    }
    return 'SPBU Arteri Barat lagi lengang tuh, enak buat isi penuh sebelum sore!';
  }

  // --- Incoming Order Offer Popup (Terima Y / Lewati N) ---
  public acceptOrderOffer(): void {
    if (!this.pendingOffer || this.mode !== 'playing') return;
    const offer = this.pendingOffer;
    this.pendingOffer = null;
    this.save.rejectStreak = 0;

    const catalog = PACKAGE_CATALOG[offer.packageType];
    const tasBonus = this.save.upgrades.tas * 4;
    const isPassenger = isPassengerOrder(offer.orderType);
    const baseTimer =
      offer.orderType === 'terminal_express'
        ? 34
        : offer.orderType === 'heavy_cargo'
          ? 48
          : offer.orderType === 'batch'
            ? 44
            : isPassenger
              ? 44
              : catalog.timerSec;
    const maxTime = baseTimer + tasBonus;
    const maxIntegrity =
      offer.orderType === 'heavy_cargo'
        ? 3 + this.save.upgrades.tas
        : !isPassenger && offer.packageType === 'pecah_belah'
          ? catalog.baseIntegrity + this.save.upgrades.tas
          : 99;
    const weekendMultiplier = getWeekendMultiplier(this.save.dayIndex);
    const isContested =
      offer.orderType === 'package' && this.orderCounter >= 2 && this.orderCounter % 3 === 0;
    const rivalName = isContested
      ? this.living.assignContestedPickup(offer.pickupX, offer.pickupZ)
      : null;
    const baseReward =
      offer.orderType === 'batch'
        ? 34000
        : offer.orderType === 'heavy_cargo'
          ? 30000
          : offer.orderType === 'terminal_express'
            ? 28000
            : isPassenger
              ? 20000
              : catalog.baseReward;
    const fastTip =
      offer.orderType === 'terminal_express'
        ? 9000
        : offer.orderType === 'batch'
          ? 8000
          : offer.orderType === 'heavy_cargo'
            ? 7000
            : isPassenger
              ? 6500
              : catalog.fastTip;

    this.activeOrder = {
      id: offer.id,
      orderType: offer.orderType,
      stage: 'pickup',
      pickupSpotId: offer.pickupSpotId,
      pickupName: offer.pickupName,
      pickupZone: offer.pickupZone,
      pickupX: offer.pickupX,
      pickupZ: offer.pickupZ,
      spotId: offer.spotId,
      spotName: offer.spotName,
      zone: offer.zone,
      x: offer.x,
      z: offer.z,
      customerName: offer.customerName,
      merchantName: offer.merchantName,
      itemLabel: offer.itemLabel,
      packageType: offer.packageType,
      timeLeft: maxTime,
      maxTime,
      isLate: false,
      isContested: Boolean(rivalName),
      rivalName,
      integrity: maxIntegrity,
      maxIntegrity,
      baseReward,
      fastTip,
      nightBonus: offer.nightBonus,
      rainSurge: offer.rainSurge,
      weekendMultiplier,
      passengerBoarded: false,
      ghostLegendTitle: offer.ghostLegendTitle,
      isHeavyCargo: offer.isHeavyCargo,
      batchStopIndex: offer.secondSpotId ? 1 : undefined,
      batchTotalStops: offer.secondSpotId ? 2 : undefined,
      secondSpotId: offer.secondSpotId,
      secondSpotName: offer.secondSpotName,
      secondX: offer.secondX,
      secondZ: offer.secondZ,
      hotspotBonus: offer.hotspotBonus,
      vipSenderId: offer.vipSenderId,
      tupoPoints:
        offer.tupoPoints ??
        computeOrderTupoPoints(offer.orderType, offer.packageType, offer.rainSurge),
    };

    const pickupSpot =
      this.world.merchantSpots.find((m) => m.id === offer.pickupSpotId) ??
      this.world.deliverySpots.find((d) => d.id === offer.pickupSpotId) ??
      this.world.merchantSpots[0];

    this.spawnSpotNpc(pickupSpot, !isPassenger, offer.orderType === 'ghost_ojek');
    this.scooter.setPackageVisual(null);
    this.scooter.setPassengerVisual('none');
    this.audio.playPickupChime();

    if (offer.orderType === 'ghost_ojek') {
      this.showBanner(`Order Ojek Malam diterima! Jemput penumpang di ${offer.pickupName}.`, 'spooky', 3.4);
    } else if (offer.orderType === 'ojek') {
      this.showBanner(`Order Ojek diterima! Jemput ${offer.customerName} di ${offer.pickupName} (tekan F).`, 'neutral', 3.2);
    } else if (offer.orderType === 'batch') {
      this.showBanner(`Order Gabungan 2 Tujuan diterima! Pickup di ${offer.pickupName} (ring kuning).`, 'success', 3.4);
    } else if (offer.orderType === 'heavy_cargo') {
      this.showBanner(`Kargo Berat diterima! Ambil di ${offer.pickupName}, hati-hati lubang jalan.`, 'warning', 3.4);
    } else if (offer.orderType === 'terminal_express') {
      this.showBanner(`Terminal Kilat diterima! Cepat jemput di ${offer.pickupName}, jadwal bus mepet!`, 'warning', 3.4);
    } else {
      this.showBanner(`Order diterima! Pickup di ${offer.pickupName} (ring kuning).`, 'neutral', 3.0);
    }
  }

  public rejectOrderOffer(): void {
    if (!this.pendingOffer) return;
    this.pendingOffer = null;
    this.save.rejectStreak += 1;
    if (this.save.rejectStreak >= 3) {
      this.adjustRating(-0.14);
      this.showBanner('Terlalu sering melewati order! Rating turun, akun rawan Anyep.', 'warning', 3.4);
    } else {
      this.showBanner('Orderan dilewati. Menunggu order berikutnya...', 'neutral', 2.2);
    }
    this.scheduleNextOfferDelay();
    persistSaveData(this.save);
  }

  // --- Tukang Parkir Liar Mini Prompt (Pay Rp2.000 vs Flee) ---
  public respondParkingPrompt(pay: boolean): void {
    if (!this.parkingPrompt) return;
    const p = this.parkingPrompt;
    this.parkingPrompt = null;

    if (pay) {
      if (this.save.cash >= p.fee) {
        this.save.cash -= p.fee;
        persistSaveData(this.save);
        this.living.payParkingAttendant(p.attendantId, this.audio);
        this.showBanner('Bayar parkir Rp2.000! Tukang parkir nyetop kendaraan 4 detik.', 'success', 3.0);
      } else {
        this.living.fleeParkingAttendant(p.attendantId);
        this.showBanner('Uang pas tidak cukup, langsung tancap gas!', 'warning', 2.4);
      }
    } else {
      this.living.fleeParkingAttendant(p.attendantId);
      this.showBanner('Tancap gas kabur dari tukang parkir!', 'neutral', 2.2);
    }
  }

  private adjustRating(delta: number): void {
    this.save.rating = Math.max(1.0, Math.min(5.0, Number((this.save.rating + delta).toFixed(2))));
  }

  public triggerHorn(): void {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    this.audio.playCourierHorn();
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    this.hornWaveMesh.position.set(px, this.playerElevation + 0.08, pz);
    this.hornWaveAge = 0;

    const hornRadiusMult = 1 + (this.save.upgrades.lampu ?? 0) * 0.35;
    const scaredBegal = this.living.triggerHornReaction(
      px,
      pz,
      this.world.safeHavens,
      this.audio,
      hornRadiusMult
    );
    if (scaredBegal) {
      this.save.cash += 5000;
      persistSaveData(this.save);
      this.showBanner('Warga keluar! Begal kabur ketakutan (+Rp5.000).', 'success', 3.4);
    }
  }

  // Safe 4-direction dismount check (Bug M2) + Ojek boarding/dropoff + Kontrakan door interaction!
  public toggleMount(): void {
    if (this.mode !== 'playing' || this.crashTimer > 0) return;
    this.audio.unlock();

    // Quick Ojek passenger boarding or dropoff with F right from the scooter!
    if (!this.onFoot && this.activeOrder && isPassengerOrder(this.activeOrder.orderType)) {
      if (this.activeOrder.stage === 'pickup') {
        const d = Math.hypot(
          this.scooterPos.x - this.activeOrder.pickupX,
          this.scooterPos.z - this.activeOrder.pickupZ
        );
        if (d <= SCOOTER_PHYSICS.pickupRadius + 1.2 && Math.abs(this.scooterSpeed) <= 2.4) {
          this.completePickupStage();
          return;
        }
      } else {
        const d = Math.hypot(
          this.scooterPos.x - this.activeOrder.x,
          this.scooterPos.z - this.activeOrder.z
        );
        if (d <= SCOOTER_PHYSICS.deliveryRadius + 1.4 && Math.abs(this.scooterSpeed) <= 2.4) {
          this.completeActiveOrder();
          return;
        }
      }
    }

    if (!this.onFoot) {
      if (this.onFlyover) {
        this.showBanner('Jangan turun motor di atas Flyover!', 'warning', 2.2);
        return;
      }
      if (Math.abs(this.scooterSpeed) > SCOOTER_PHYSICS.dismountMaxSpeed) {
        this.showBanner('Pelankan motor dulu sebelum turun!', 'warning', 2.0);
        return;
      }

      // Bug M2: test 4 directions (right, left, back, front) so walker never clips inside walls/PKL/parked cars.
      const fwdX = Math.sin(this.scooterYaw);
      const fwdZ = Math.cos(this.scooterYaw);
      const rightX = Math.cos(this.scooterYaw);
      const rightZ = -Math.sin(this.scooterYaw);
      const candidates: [number, number][] = [
        [this.scooterPos.x + rightX * 1.0, this.scooterPos.z + rightZ * 1.0],
        [this.scooterPos.x - rightX * 1.0, this.scooterPos.z - rightZ * 1.0],
        [this.scooterPos.x - fwdX * 1.2, this.scooterPos.z - fwdZ * 1.2],
        [this.scooterPos.x + fwdX * 1.2, this.scooterPos.z + fwdZ * 1.2],
      ];
      let chosen: [number, number] | null = null;
      for (const [cx, cz] of candidates) {
        if (!this.checkPointBlocked(cx, cz, 0.36)) {
          chosen = [cx, cz];
          break;
        }
      }
      if (!chosen) {
        this.showBanner('Parkir di tempat lebih lega dulu sebelum turun!', 'warning', 2.6);
        return;
      }

      this.onFoot = true;
      this.scooterSpeed = 0;
      this.scooterVelX = 0;
      this.scooterVelZ = 0;
      this.scooter.riderPivot.visible = false;
      this.scooter.setPackageVisual(null);

      // Register parked scooter as solid collider for NPCs/traffic (Bug M3!).
      this.parkedPlayerBox.minX = this.scooterPos.x - 0.52;
      this.parkedPlayerBox.maxX = this.scooterPos.x + 0.52;
      this.parkedPlayerBox.minZ = this.scooterPos.z - 0.78;
      this.parkedPlayerBox.maxZ = this.scooterPos.z + 0.78;
      this.parkedPlayerBox.solid = true;

      // Remember if parked near a Tukang Parkir Liar so remounting triggers Rp2.000 prompt!
      const attendant = this.living.findNearbyParkingAttendant(this.scooterPos.x, this.scooterPos.z);
      this.dismountedNearAttendantId = attendant ? attendant.id : null;

      this.footPos.set(chosen[0], 0, chosen[1]);
      this.footVelX = 0;
      this.footVelZ = 0;
      this.footYaw = this.scooterYaw;
      this.onFootRig.root.position.copy(this.footPos);
      this.onFootRig.root.rotation.y = this.footYaw;
      const carrying =
        this.activeOrder &&
        !isPassengerOrder(this.activeOrder.orderType) &&
        this.activeOrder.stage === 'deliver'
          ? this.activeOrder.packageType
          : null;
      this.onFootRig.setPackageVisual(carrying);
      this.onFootRig.root.visible = true;
      this.syncCameraProjection();
      this.audio.playMountToggle(false);
    } else {
      const dist = Math.hypot(
        this.footPos.x - this.scooterPos.x,
        this.footPos.z - this.scooterPos.z
      );
      if (dist > SCOOTER_PHYSICS.remountRadius) {
        this.showBanner('Dekati motormu dulu untuk naik kembali.', 'warning', 2.0);
        return;
      }
      this.onFoot = false;
      this.parkedPlayerBox.solid = false;
      this.onFootRig.root.visible = false;
      this.scooter.riderPivot.visible = true;
      const carrying =
        this.activeOrder &&
        !isPassengerOrder(this.activeOrder.orderType) &&
        this.activeOrder.stage === 'deliver'
          ? this.activeOrder.packageType
          : null;
      this.scooter.setPackageVisual(carrying);
      this.syncCameraProjection();
      this.audio.playMountToggle(true);

      // Trigger Tukang Parkir Liar prompt if parked near one!
      if (this.dismountedNearAttendantId && !this.parkingPrompt) {
        const attendant = this.living.findNearbyParkingAttendant(this.scooterPos.x, this.scooterPos.z);
        if (attendant) {
          this.audio.playParkirWhistle();
          this.parkingPrompt = {
            attendantId: attendant.id,
            locationName: attendant.name,
            fee: SCOOTER_PHYSICS.parkingFee,
            expiresIn: 6.5,
          };
        }
        this.dismountedNearAttendantId = null;
      }
    }
  }

  public finishShiftNow(): void {
    if (this.mode !== 'playing' && this.mode !== 'paused' && this.mode !== 'overtime') return;
    this.concludeShift('normal');
  }

  private getNearbyFacility(): FacilitySpot | null {
    if (this.onFlyover) return null;
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    let best: FacilitySpot | null = null;
    let bestDist = Infinity;
    for (const f of this.world.facilities) {
      if (
        f.openHour !== undefined &&
        f.closeHour !== undefined &&
        (this.currentHour < f.openHour || this.currentHour >= f.closeHour)
      ) {
        continue;
      }
      const d = Math.hypot(px - f.x, pz - f.z);
      if (d <= f.radius + 1.45 && d < bestDist) {
        bestDist = d;
        best = f;
      }
    }
    return best;
  }

  private isNearFacilityType(type: FacilitySpot['type']): boolean {
    const f = this.getNearbyFacility();
    return f !== null && f.type === type;
  }

  private isShelteredFromRain(px: number, pz: number): boolean {
    if (this.onFlyover) return false;
    return this.world.shelterZones.some(
      (s) => Math.hypot(px - s.x, pz - s.z) <= s.radius
    );
  }

  private getEmergencyCompassTarget(px: number, pz: number): EmergencyCompassTarget | null {
    const broken = this.durability <= SCOOTER_PHYSICS.breakdownDurabilityThreshold;
    const noFuel = this.fuel <= 0;

    // If motor broke down (needs service) and fuel isn't 0, prioritize Bengkel Kang Ujang immediately!
    if (broken && !noFuel) {
      return {
        kind: 'repair',
        label: 'Bengkel Kang Ujang (Dorong Servis)',
        x: this.world.bengkelPoint.x,
        z: this.world.bengkelPoint.z,
      };
    }
    if (this.fuel < 15) {
      const fuelSpots = this.world.facilities.filter((f) => f.type === 'spbu' || f.type === 'eceran');
      let nearest = fuelSpots[0];
      let minD = Infinity;
      for (const s of fuelSpots) {
        const d = Math.hypot(px - s.x, pz - s.z);
        if (d < minD) {
          minD = d;
          nearest = s;
        }
      }
      if (nearest) {
        return {
          kind: 'fuel',
          label: noFuel ? `${nearest.name} (Dorong Bensin)` : nearest.name,
          x: nearest.x,
          z: nearest.z,
        };
      }
    }
    if (this.durability < 25) {
      return {
        kind: 'repair',
        label: broken ? 'Bengkel Kang Ujang (Dorong Servis)' : 'Bengkel Kang Ujang',
        x: this.world.bengkelPoint.x,
        z: this.world.bengkelPoint.z,
      };
    }
    if (this.manualGpsPin) {
      if (Math.hypot(px - this.manualGpsPin.x, pz - this.manualGpsPin.z) <= 5.4) {
        const arrivedName = this.manualGpsPin.label;
        this.manualGpsPin = null;
        this.audio.playPickupChime();
        this.showBanner(`Tiba di tujuan pin GPS: ${arrivedName}.`, 'success', 2.8);
        return null;
      }
      return this.manualGpsPin;
    }
    return null;
  }

  public showBanner(
    text: string,
    tone: NonNullable<HudSnapshot['statusBanner']>['tone'],
    duration = 2.8
  ): void {
    this.statusBanner = { text, tone };
    this.statusBannerTimer = duration;
  }

  private clearSpotNpc(): void {
    if (this.activeSpotNpc) {
      this.scene.remove(this.activeSpotNpc.rig.root);
      this.activeSpotNpc = null;
    }
    this.targetBeaconGroup.visible = false;
  }

  private spawnSpotNpc(spot: DeliverySpot, isMerchant: boolean, isGhost = false): void {
    this.clearSpotNpc();
    const rig = createHumanNpcRig(this.texPack, this.mats, {
      shirt: isGhost ? '#d8f3fa' : spot.customerPalette.shirt,
      vestAccent: isMerchant ? '#f2b149' : undefined,
      pants: spot.customerPalette.pants,
      skin: isGhost ? '#cfe8f0' : spot.customerPalette.skin,
      hair: spot.customerPalette.hair,
      hatColor: isMerchant ? '#23694b' : undefined,
      hasUmbrella: !isGhost,
      umbrellaColor: isMerchant ? '#23694b' : '#4cb5ff',
      seed: this.orderCounter * 7 + (isMerchant ? 3 : 11),
    });
    // Stand the merchant/customer right on the curb beside the road pickup/dropoff ring.
    rig.root.position.set(
      spot.x - Math.sin(spot.facingAngle) * 0.95,
      0,
      spot.z - Math.cos(spot.facingAngle) * 0.95
    );
    rig.root.rotation.y = spot.facingAngle;
    this.scene.add(rig.root);
    this.activeSpotNpc = { rig, spot, angryTriggered: false, isMerchant, isGhost };

    const isOjek = this.activeOrder && isPassengerOrder(this.activeOrder.orderType);
    const beaconHex = isGhost ? '#8be8ff' : isOjek ? '#4cb5ff' : isMerchant ? '#f2b149' : '#42cc86';
    this.targetBeaconGroup.position.set(spot.x, 0, spot.z);
    this.targetRingMat.color.set(beaconHex);
    this.targetPillarMat.color.set(beaconHex);
    this.targetBeaconGroup.visible = true;
  }

  private computeOrderDemand(hour: number): OrderDemandState {
    const tier = getAccountTier(this.save.rating);
    const isWeekend = this.save.dayIndex >= 5;
    if (tier === 'anyep') return 'sepi';
    // Late night gets genuinely quiet (especially on weekdays after 21:00!).
    if (!isWeekend && hour >= 21.0) return 'sepi';
    if (isWeekend && hour >= 22.15) return 'sepi';
    if ((hour >= 9.6 && hour <= 10.6) || (hour >= 14.0 && hour <= 14.9)) {
      return tier === 'gacor' && this.save.unlockedPerks.includes('sinyal_5g') ? 'normal' : 'sepi';
    }
    if (isWeekend) {
      if ((hour >= 11.5 && hour <= 13.5) || (hour >= 17.0 && hour <= 21.5)) return 'ramai';
    } else {
      if ((hour >= 11.5 && hour <= 13.5) || (hour >= 17.0 && hour <= 20.0)) return 'ramai';
    }
    return 'normal';
  }

  private scheduleNextOfferDelay(): void {
    const tier = getAccountTier(this.save.rating);
    const has5g = this.save.unlockedPerks.includes('sinyal_5g');
    const isWeekend = this.save.dayIndex >= 5;
    const hour = this.currentHour;
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    const inHotspot = isPointInHotspot(px, pz, this.getCurrentHotspot());
    const hotspotMult = inHotspot ? 0.65 : 1.0;

    // Realistic weekday night lull: progressively fewer incoming orders as night deepens!
    let nightQuietMult = 1.0;
    if (isWeekend) {
      if (hour >= 22.5) nightQuietMult = 2.05;
      else if (hour >= 21.5) nightQuietMult = 1.35;
    } else {
      if (hour >= 22.0) nightQuietMult = 3.1;
      else if (hour >= 21.0) nightQuietMult = 2.15;
      else if (hour >= 20.0) nightQuietMult = 1.45;
    }

    if (tier === 'gacor') {
      this.pendingOrderDelay =
        ((has5g ? 3.0 : 4.2) + Math.random() * 2.5) * hotspotMult * nightQuietMult;
    } else if (tier === 'anyep') {
      this.pendingOrderDelay = (15.0 + Math.random() * 8.0) * hotspotMult * nightQuietMult;
    } else {
      this.pendingOrderDelay =
        ((this.orderDemand === 'ramai' ? 5.0 : 7.5) + Math.random() * 3.5) *
        hotspotMult *
        nightQuietMult;
    }
  }

  private generateOrderOffer(): void {
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    const hour = this.currentHour;
    const rainSurge = this.weather.state.rainIntensity > 0.2;
    const nightBonus = this.overtimeActive || this.weather.state.isLateNight ? 12000 : 0;
    const hotspot = this.getCurrentHotspot();
    const inHotspot = isPointInHotspot(px, pz, hotspot);

    // Choose across Package, Ojek, Multi-Stop Batch, Heavy Material Cargo, Terminal Express, & Night Ghost Ojek.
    const schoolRush = (hour >= 8.0 && hour <= 9.2) || (hour >= 13.0 && hour <= 14.6);
    let orderType: OrderType = 'package';
    const typeRoll = Math.random();
    if (this.overtimeActive && typeRoll < 0.34) {
      orderType = Math.random() < 0.72 ? 'ghost_ojek' : 'ojek';
    } else if (schoolRush && typeRoll < 0.42) {
      orderType = 'ojek';
    } else if (typeRoll < 0.14) {
      orderType = 'batch';
    } else if (typeRoll < 0.26) {
      orderType = 'heavy_cargo';
    } else if (typeRoll < 0.39) {
      orderType = 'terminal_express';
    } else if (typeRoll < 0.62) {
      orderType = 'ojek';
    }

    let pickupSpot: DeliverySpot;
    let dropSpot: DeliverySpot;
    let secondSpot: DeliverySpot | null = null;
    let packageType: PackageType = 'reguler';
    let itemLabel = '';
    let ghostLegendTitle: string | undefined;
    let isHeavyCargo = false;

    if (orderType === 'ghost_ojek') {
      const remoteCandidates = this.world.deliverySpots.filter(
        (d) => d.zone === 'utara' || d.zone === 'barat' || d.zone === 'timur'
      );
      pickupSpot = remoteCandidates[Math.floor(Math.random() * remoteCandidates.length)];
      dropSpot =
        this.world.remoteNightSpots[Math.floor(Math.random() * this.world.remoteNightSpots.length)];
      const legend =
        GHOST_LEGEND_ENTRIES[Math.floor(Math.random() * GHOST_LEGEND_ENTRIES.length)];
      ghostLegendTitle = legend.title;
      itemLabel = 'Ojek Penumpang Malam';
    } else if (orderType === 'ojek') {
      const ojekPool = schoolRush
        ? this.world.merchantSpots.filter((m) => m.isSchool || m.isPkl)
        : this.world.merchantSpots;
      const pool = ojekPool.length > 0 ? ojekPool : this.world.merchantSpots;
      pickupSpot = pool[Math.floor(Math.random() * pool.length)];
      const dropPool = this.world.deliverySpots.filter(
        (c) => Math.hypot(c.x - pickupSpot.x, c.z - pickupSpot.z) >= 24
      );
      dropSpot = (dropPool.length ? dropPool : this.world.deliverySpots)[
        Math.floor(Math.random() * (dropPool.length || this.world.deliverySpots.length))
      ];
      itemLabel =
        pickupSpot.isSchool
          ? 'Antar Pelajar Sekolah'
          : pickupSpot.id === 'm_barat_terminal'
            ? 'Penumpang Baru Turun Bus AKAP'
            : OJEK_PASSENGER_LABELS[Math.floor(Math.random() * OJEK_PASSENGER_LABELS.length)];
    } else if (orderType === 'batch') {
      const batchOrigins = this.world.merchantSpots.filter((m) =>
        ['m_selatan_grosir', 'm_selatan_induk', 'm_kencana_kopi', 'm_kencana_distro', 'm_selatan_warung'].includes(m.id)
      );
      const originPool = batchOrigins.length > 0 ? batchOrigins : this.world.merchantSpots;
      pickupSpot = originPool[Math.floor(Math.random() * originPool.length)];
      const d1Pool = this.world.deliverySpots.filter(
        (c) => Math.hypot(c.x - pickupSpot.x, c.z - pickupSpot.z) >= 20
      );
      dropSpot = (d1Pool.length ? d1Pool : this.world.deliverySpots)[
        Math.floor(Math.random() * (d1Pool.length || this.world.deliverySpots.length))
      ];
      const d2Pool = this.world.deliverySpots.filter(
        (c) =>
          c.id !== dropSpot.id &&
          Math.hypot(c.x - dropSpot.x, c.z - dropSpot.z) >= 16 &&
          Math.hypot(c.x - dropSpot.x, c.z - dropSpot.z) <= 56
      );
      secondSpot = (d2Pool.length ? d2Pool : this.world.deliverySpots.filter((c) => c.id !== dropSpot.id))[
        Math.floor(Math.random() * (d2Pool.length || Math.max(1, this.world.deliverySpots.length - 1)))
      ];
      packageType = 'reguler';
      itemLabel = `Borongan 2 Tujuan (${dropSpot.name} + ${secondSpot.name})`;
    } else if (orderType === 'heavy_cargo') {
      isHeavyCargo = true;
      const heavyOrigins = this.world.merchantSpots.filter(
        (m) => m.id === 'm_barat_material' || m.id === 'm_barat_ekspedisi'
      );
      pickupSpot = (heavyOrigins.length ? heavyOrigins : this.world.merchantSpots)[
        Math.floor(Math.random() * (heavyOrigins.length || this.world.merchantSpots.length))
      ];
      const cCandidates = this.world.deliverySpots.filter(
        (c) => Math.hypot(c.x - pickupSpot.x, c.z - pickupSpot.z) >= 24
      );
      dropSpot = (cCandidates.length ? cCandidates : this.world.deliverySpots)[
        Math.floor(Math.random() * (cCandidates.length || this.world.deliverySpots.length))
      ];
      packageType = 'pecah_belah';
      const heavyItems = [
        'Semen & Keramik Proyek (40 kg)',
        'Cat Tembok 2 Galon & Thinner',
        'Pipa Besi & Pompa Air Berat',
        'Kargo Sparepart Mesin Bengkel',
      ];
      itemLabel = heavyItems[Math.floor(Math.random() * heavyItems.length)];
    } else if (orderType === 'terminal_express') {
      const fromTerminal = Math.random() < 0.55;
      const termPickup =
        this.world.merchantSpots.find((m) => m.id === 'm_barat_terminal') ??
        this.world.merchantSpots[0];
      const termDrop =
        this.world.deliverySpots.find((d) => d.id === 'c_barat_terminal') ??
        this.world.deliverySpots[0];
      if (fromTerminal) {
        pickupSpot = termPickup;
        const cPool = this.world.deliverySpots.filter(
          (c) => c.id !== 'c_barat_terminal' && Math.hypot(c.x - pickupSpot.x, c.z - pickupSpot.z) >= 22
        );
        dropSpot = (cPool.length ? cPool : this.world.deliverySpots)[
          Math.floor(Math.random() * (cPool.length || this.world.deliverySpots.length))
        ];
        itemLabel = 'Paket Kilat Turun Bus AKAP';
      } else {
        const mPool = this.world.merchantSpots.filter(
          (m) => m.id !== 'm_barat_terminal' && Math.hypot(m.x - termDrop.x, m.z - termDrop.z) >= 22
        );
        pickupSpot = (mPool.length ? mPool : this.world.merchantSpots)[
          Math.floor(Math.random() * (mPool.length || this.world.merchantSpots.length))
        ];
        dropSpot = termDrop;
        itemLabel = 'Titipan Dokumen Kejar Bus AKAP';
      }
      packageType = 'reguler';
    } else {
      const mCandidates = this.world.merchantSpots.filter((m) => {
        const d = Math.hypot(m.x - px, m.z - pz);
        return d >= 12 && d <= 68;
      });
      const mPool = mCandidates.length > 0 ? mCandidates : this.world.merchantSpots;
      pickupSpot = mPool[Math.floor(Math.random() * mPool.length)];
      const cCandidates = this.world.deliverySpots.filter(
        (c) => Math.hypot(c.x - pickupSpot.x, c.z - pickupSpot.z) >= 26
      );
      const cPool = cCandidates.length > 0 ? cCandidates : this.world.deliverySpots;
      dropSpot = cPool[Math.floor(Math.random() * cPool.length)];

      if (pickupSpot.id === 'm_barat_material') {
        packageType = 'reguler';
        const matItems = ['Cat Tembok 5kg', 'Kunci & Baut Proyek', 'Pipa & Lem PVC', 'Semen Instan 10kg'];
        itemLabel = matItems[Math.floor(Math.random() * matItems.length)];
      } else if (pickupSpot.id === 'm_barat_terminal') {
        packageType = 'reguler';
        const termItems = ['Paket Titipan Bus AKAP', 'Kardus Oleh-Oleh Terminal', 'Dokumen Kilat Loket Bus'];
        itemLabel = termItems[Math.floor(Math.random() * termItems.length)];
      } else {
        if (pickupSpot.isPkl) {
          packageType = 'makanan';
        } else {
          const roll = Math.random();
          if (roll > 0.6) packageType = 'makanan';
          else if (roll < 0.28) packageType = 'pecah_belah';
        }
        const cat = PACKAGE_CATALOG[packageType];
        itemLabel = cat.items[Math.floor(Math.random() * cat.items.length)];
      }
    }

    // Check if pickup/drop matches an unlocked VIP contact from Story Affinity!
    let vipSenderId: OrderOffer['vipSenderId'];
    if (pickupSpot.id === 'm_selatan_warung' && this.save.story.vipContacts.includes('bu_tati')) {
      vipSenderId = 'bu_tati';
    } else if (
      pickupSpot.id === 'm_barat_material' &&
      this.save.story.vipContacts.includes('mandor_material')
    ) {
      vipSenderId = 'mandor_material';
    } else if (
      (pickupSpot.id === 'm_barat_terminal' || dropSpot.id === 'c_barat_terminal') &&
      this.save.story.vipContacts.includes('kernet_terminal')
    ) {
      vipSenderId = 'kernet_terminal';
    } else if (
      (dropSpot.id === 'c_gang_kosan' || pickupSpot.id === 'm_gang_kuliner') &&
      this.save.story.vipContacts.includes('ibu_kontrakan')
    ) {
      vipSenderId = 'ibu_kontrakan';
    }

    const base =
      orderType === 'batch'
        ? 34000
        : orderType === 'heavy_cargo'
          ? 30000
          : orderType === 'terminal_express'
            ? 28000
            : isPassengerOrder(orderType)
              ? 20000
              : PACKAGE_CATALOG[packageType].baseReward;
    const weekendMult = getWeekendMultiplier(this.save.dayIndex);
    const surgeMult = rainSurge ? SCOOTER_PHYSICS.rainSurgeMultiplier : 1.0;
    const hotspotMult = inHotspot ? hotspot.bonusMult : 1.0;
    const pangkalanMult = this.save.unlockedPerks.includes('pangkalan_mandiri') ? 1.15 : 1.0;
    const vipBonus = vipSenderId ? 5000 : 0;
    const estimatedFare = Math.round(
      (base + nightBonus + vipBonus) * surgeMult * weekendMult * hotspotMult * pangkalanMult
    );
    const distanceMeters = Math.round(
      Math.hypot(pickupSpot.x - px, pickupSpot.z - pz) +
        Math.hypot(dropSpot.x - pickupSpot.x, dropSpot.z - pickupSpot.z) +
        (secondSpot ? Math.hypot(secondSpot.x - dropSpot.x, secondSpot.z - dropSpot.z) : 0)
    );

    this.orderCounter += 1;
    this.pendingOffer = {
      id: this.orderCounter,
      orderType,
      packageType,
      pickupSpotId: pickupSpot.id,
      pickupName: pickupSpot.name,
      pickupZone: pickupSpot.zone,
      pickupX: pickupSpot.x,
      pickupZ: pickupSpot.z,
      spotId: dropSpot.id,
      spotName: dropSpot.name,
      zone: dropSpot.zone,
      x: dropSpot.x,
      z: dropSpot.z,
      customerName:
        orderType === 'ghost_ojek'
          ? 'Penumpang Misterius'
          : vipSenderId
            ? `${STORY_CHARACTER_META[vipSenderId].name} (VIP)`
            : CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)],
      merchantName: MERCHANT_NAMES[Math.floor(Math.random() * MERCHANT_NAMES.length)],
      itemLabel,
      estimatedFare,
      rainSurge,
      nightBonus,
      distanceMeters,
      expiresIn: 10.5,
      maxExpires: 10.5,
      isPklOrigin: Boolean(pickupSpot.isPkl),
      isSchoolOrigin: Boolean(pickupSpot.isSchool),
      ghostLegendTitle,
      isHeavyCargo,
      secondSpotId: secondSpot?.id,
      secondSpotName: secondSpot?.name,
      secondX: secondSpot?.x,
      secondZ: secondSpot?.z,
      hotspotBonus: inHotspot,
      vipSenderId,
      tupoPoints: computeOrderTupoPoints(orderType, packageType, rainSurge),
    };
    this.audio.playOrderPing();
  }

  private completePickupStage(): void {
    const order = this.activeOrder;
    if (!order || order.stage !== 'pickup') return;

    this.living.clearContestedPickup();
    order.stage = 'deliver';
    order.timeLeft = order.maxTime;

    if (order.orderType === 'ghost_ojek') {
      order.passengerBoarded = true;
      this.scooter.setPassengerVisual('ghost');
      const legend =
        GHOST_LEGEND_ENTRIES.find((g) => g.title === order.ghostLegendTitle) ??
        GHOST_LEGEND_ENTRIES[0];
      this.spotSpeech = {
        speaker: 'Penumpang Misterius',
        text: legend.line,
        tone: 'spooky',
        priority: 3,
        x: order.pickupX,
        z: order.pickupZ,
        ttl: 4.5,
      };
      this.audio.playGhostWhisper();
      this.showBanner(`Penumpang naik... kok punggung terasa dingin ya? Antar ke ${order.spotName}.`, 'spooky', 4.0);
    } else if (order.orderType === 'ojek') {
      order.passengerBoarded = true;
      const isStudent = order.itemLabel.includes('Pelajar');
      this.scooter.setPassengerVisual(isStudent ? 'student' : 'normal', '#3d79ad');
      this.spotSpeech = {
        speaker: order.customerName,
        text: `Ayo Bang, ke ${order.spotName} ya! Hati-hati di jalan!`,
        tone: 'happy',
        priority: 2,
        x: order.pickupX,
        z: order.pickupZ,
        ttl: 3.4,
      };
      this.audio.playPickupChime();
      this.showBanner(`Penumpang ${order.customerName} naik! Antar ke ${order.spotName}.`, 'neutral', 3.2);
    } else {
      const line = PICKUP_LINES[Math.floor(Math.random() * PICKUP_LINES.length)];
      this.spotSpeech = {
        speaker: order.merchantName,
        text: line,
        tone: 'happy',
        priority: 2,
        x: order.pickupX,
        z: order.pickupZ,
        ttl: 3.2,
      };
      if (order.isContested) {
        this.save.cash += 8000;
        persistSaveData(this.save);
        this.showBanner(`Berhasil rebut order dari ${order.rivalName}! +Rp8.000.`, 'success', 3.4);
      } else {
        this.showBanner(`Paket ${order.itemLabel} diambil! Antar ke ${order.spotName}.`, 'neutral', 3.0);
      }
      this.audio.playPickupChime();
      if (this.onFoot) this.onFootRig.setPackageVisual(order.packageType);
      else this.scooter.setPackageVisual(order.packageType);
    }

    this.spawnBurst(order.pickupX, 1.1, order.pickupZ, '#f2b149', 10);

    const dropSpot =
      this.world.deliverySpots.find((s) => s.id === order.spotId) ??
      this.world.remoteNightSpots.find((s) => s.id === order.spotId) ??
      this.world.deliverySpots[0];

    if (isPassengerOrder(order.orderType)) {
      // Ojek dropoff shows glowing target ring without spawning a duplicate waiting NPC.
      this.clearSpotNpc();
      const hex = order.orderType === 'ghost_ojek' ? '#8be8ff' : '#4cb5ff';
      this.targetBeaconGroup.position.set(dropSpot.x, 0, dropSpot.z);
      this.targetRingMat.color.set(hex);
      this.targetPillarMat.color.set(hex);
      this.targetBeaconGroup.visible = true;
    } else {
      this.spawnSpotNpc(dropSpot, false);
    }
  }

  private completeActiveOrder(): void {
    const order = this.activeOrder;
    if (!order || order.stage !== 'deliver') return;

    // Multi-Stop Batch transition: Leg 1/2 -> Leg 2/2!
    if (
      order.batchStopIndex === 1 &&
      order.secondSpotId &&
      order.secondSpotName &&
      order.secondX !== undefined &&
      order.secondZ !== undefined
    ) {
      this.spawnBurst(order.x, 1.15, order.z, '#f2b149', 14);
      this.audio.playPickupChime();
      order.batchStopIndex = 2;
      order.spotId = order.secondSpotId;
      order.spotName = order.secondSpotName;
      order.x = order.secondX;
      order.z = order.secondZ;
      order.timeLeft = Math.min(order.maxTime + 24, order.timeLeft + 24);
      order.maxTime = Math.max(order.maxTime, order.timeLeft);
      order.isLate = false;
      const nextSpot =
        this.world.deliverySpots.find((s) => s.id === order.spotId) ??
        this.world.merchantSpots.find((s) => s.id === order.spotId) ??
        this.world.deliverySpots[0];
      this.spawnSpotNpc(nextSpot, false);
      this.showBanner(
        `Tujuan 1/2 selesai! Lanjut antar tujuan 2/2 ke ${order.spotName} (+24 detik).`,
        'success',
        3.8
      );
      return;
    }

    // Special Climax: Ghost Ojek Twist (vanishes from seat & POV mirrors, payment turns into dry leaves!).
    if (order.orderType === 'ghost_ojek') {
      this.scooter.setPassengerVisual('none');
      this.audio.playGhostVanish();
      this.stamina = Math.max(5, this.stamina - 15);
      this.save.stamina = Math.round(this.stamina);
      this.spawnBurst(order.x, 1.2, order.z, '#a2cff0', 14);

      const title = order.ghostLegendTitle ?? 'Penumpang Gaib Sinarjaya';
      if (!this.save.urbanLegendsFound.includes(title)) {
        this.save.urbanLegendsFound.push(title);
      }
      awardTupoPoints(this.save, 2);
      appendDailyJournal(this.save, `Mengantar penumpang misterius (${title}).`);
      const advGhost = evaluateChapterProgression(this.save);
      this.recordsToday.push({
        id: order.id,
        orderType: 'ghost_ojek',
        pickupName: order.pickupName,
        spotName: order.spotName,
        zone: order.zone,
        itemLabel: title,
        packageType: 'reguler',
        onTime: true,
        fastBonus: false,
        intactBonus: false,
        nightBonus: true,
        rainSurge: false,
        ghostTwist: true,
        reward: 0,
        remainingSeconds: 0,
        isWeekend: order.weekendMultiplier > 1,
      });
      persistSaveData(this.save);
      this.showBanner(
        advGhost
          ? `Penumpangnya hilang (${title})! Bab baru terbuka: ${advGhost.code} ${advGhost.title}!`
          : `Penumpangnya hilang! Uangnya berubah jadi daun kering! (${title} tercatat di Buku Catatan)`,
        'spooky',
        5.0
      );
      this.activeOrder = null;
      this.targetBeaconGroup.visible = false;
      if (!this.handlePostOrderShiftBoundary()) {
        this.scheduleNextOfferDelay();
      }
      return;
    }

    const onTime = !order.isLate;
    const fastBonus = onTime && order.timeLeft > 12;
    const isFragileCargo =
      !isPassengerOrder(order.orderType) &&
      (order.packageType === 'pecah_belah' || Boolean(order.isHeavyCargo));
    const intactBonus = onTime && isFragileCargo && order.integrity >= order.maxIntegrity;
    const hasNightBonus = order.nightBonus > 0 || this.overtimeActive;
    const surgeMult = order.rainSurge ? SCOOTER_PHYSICS.rainSurgeMultiplier : 1.0;
    const doaIbuMult = this.save.unlockedPerks.includes('doa_ibu') ? 1.05 : 1.0;
    const pangkalanMult = this.save.unlockedPerks.includes('pangkalan_mandiri') ? 1.15 : 1.0;
    const hotspotMult = order.hotspotBonus ? 1.25 : 1.0;
    const legendaTipMult = this.save.unlockedPerks.includes('legenda_aspal') ? 1.2 : 1.0;

    let reward = 5000;
    if (onTime) {
      let raw = order.baseReward;
      if (fastBonus) raw += Math.round(order.fastTip * legendaTipMult);
      if (isFragileCargo) {
        const ratio = Math.max(0.45, order.integrity / Math.max(1, order.maxIntegrity));
        raw = Math.round(raw * ratio);
        if (intactBonus) raw += order.isHeavyCargo ? 5000 : 4000;
      }
      if (order.vipSenderId) raw += Math.round(5000 * legendaTipMult);
      if (hasNightBonus) raw += 12000;
      this.streak += 1;
      const streakBonus = this.streak >= 3 ? 2500 : 0;
      reward = Math.round(
        (raw + streakBonus) *
          surgeMult *
          order.weekendMultiplier *
          doaIbuMult *
          pangkalanMult *
          hotspotMult
      );
    } else {
      this.streak = 0;
      reward = 5000;
    }

    this.save.cash += reward;
    this.save.totalDelivered += 1;
    if (!onTime) this.save.totalLate += 1;

    // Rating directly governs Gacor (>= 4.6) vs Anyep (< 3.6)!
    this.adjustRating(onTime ? (fastBonus ? 0.09 : 0.05) : -0.24);

    // Award daily Tupo points & milestone bonus payouts!
    const tupoPts =
      order.tupoPoints ??
      computeOrderTupoPoints(order.orderType, order.packageType, order.rainSurge);
    const tupoRes = awardTupoPoints(this.save, onTime ? tupoPts : 1);
    if (tupoRes.newlyClaimed.length > 0) {
      const topTier = tupoRes.newlyClaimed[tupoRes.newlyClaimed.length - 1];
      appendDailyJournal(
        this.save,
        `Tembus ${topTier.label} (+${formatRupiah(tupoRes.totalBonusCash)})!`
      );
    }

    // Complete Story Quest or evaluate Story Chapter progression!
    let storyBannerOverride: string | null = null;
    let advancedChapterNum: number | null = null;
    const completedQuestId = order.storyQuestId ?? null;
    if (order.storyQuestId) {
      const qRes = completeStoryQuest(this.save, order.storyQuestId);
      if (qRes.quest) {
        this.spotSpeech = {
          speaker: qRes.quest.senderName,
          text: qRes.quest.completionReply,
          tone: 'happy',
          priority: 3,
          x: order.x,
          z: order.z,
          ttl: 5.0,
        };
        const extras: string[] = [`+${formatRupiah(reward)}`];
        if (qRes.unlockedVip) {
          extras.push(`VIP ${STORY_CHARACTER_META[qRes.unlockedVip].name} terbuka`);
        }
        if (qRes.advancedChapter) {
          advancedChapterNum = qRes.advancedChapter.chapter;
          extras.push(`Naik ke ${qRes.advancedChapter.code}: ${qRes.advancedChapter.title}`);
        }
        storyBannerOverride = `Misi "${qRes.quest.title}" selesai! (${extras.join(' | ')})`;
      }
    } else {
      const adv = evaluateChapterProgression(this.save);
      if (adv) {
        advancedChapterNum = adv.chapter;
        storyBannerOverride = `Naik ke ${adv.code}: ${adv.title}! Cek pesan baru di HP (C).`;
      }
    }

    if (this.save.story.pendingTwist && this.save.story.pendingTwist.remainingDeliveries > 0) {
      this.save.story.pendingTwist.remainingDeliveries = Math.max(
        0,
        this.save.story.pendingTwist.remainingDeliveries - 1
      );
    }

    this.recordsToday.push({
      id: order.id,
      orderType: order.orderType,
      pickupName: order.pickupName,
      spotName: order.spotName,
      zone: order.zone,
      itemLabel: order.itemLabel,
      packageType: order.packageType,
      onTime,
      fastBonus,
      intactBonus,
      nightBonus: hasNightBonus,
      rainSurge: order.rainSurge,
      reward,
      remainingSeconds: Math.max(0, Math.round(order.timeLeft)),
      isWeekend: order.weekendMultiplier > 1,
    });
    persistSaveData(this.save);

    if (onTime) {
      if (this.activeSpotNpc) this.activeSpotNpc.rig.expression.setBaseState('happy');
      if (!order.storyQuestId) {
        const line = HAPPY_LINES[Math.floor(Math.random() * HAPPY_LINES.length)];
        this.spotSpeech = {
          speaker: order.customerName,
          text: line,
          tone: 'happy',
          priority: 3,
          x: order.x,
          z: order.z,
          ttl: 3.4,
        };
      }
      this.audio.playDeliverySuccess(fastBonus || tupoRes.newlyClaimed.length > 0);
      this.spawnBurst(order.x, 1.1, order.z, '#52d692', 14);
      const tags: string[] = [];
      if (order.hotspotBonus) tags.push('Zona Gacor +25%');
      if (order.rainSurge) tags.push('Surge Hujan +30%');
      if (hasNightBonus) tags.push('Bonus Malam');
      if (fastBonus) tags.push('Tip Cepat');
      if (tupoRes.newlyClaimed.length > 0) {
        const topTier = tupoRes.newlyClaimed[tupoRes.newlyClaimed.length - 1];
        tags.push(`${topTier.label} +${formatRupiah(tupoRes.totalBonusCash)}`);
      }
      const extra = tags.length ? ` (${tags.join(' + ')})` : '';
      const baseVerb =
        order.orderType === 'ojek'
          ? 'Penumpang sampai!'
          : order.orderType === 'batch'
            ? 'Borongan 2 tujuan tuntas!'
            : order.orderType === 'heavy_cargo'
              ? 'Kargo material sampai!'
              : order.orderType === 'terminal_express'
                ? 'Kiriman terminal kilat sampai!'
                : 'Paket diterima!';
      this.showBanner(
        storyBannerOverride ?? `${baseVerb} +${formatRupiah(reward)}${extra}`,
        'success',
        storyBannerOverride ? 4.8 : 3.8
      );
    } else {
      if (this.activeSpotNpc) this.activeSpotNpc.rig.expression.setBaseState('angry');
      const angryPool = ANGRY_LINES[order.packageType];
      this.spotSpeech = {
        speaker: order.customerName,
        text: angryPool[Math.floor(Math.random() * angryPool.length)],
        tone: 'angry',
        priority: 3,
        x: order.x,
        z: order.z,
        ttl: 4.0,
      };
      this.audio.playAngryGrumble();
      this.spawnBurst(order.x, 1.1, order.z, '#d9584a', 10);
      this.showBanner(
        storyBannerOverride ?? `Telat! Rating turun & ongkir dipotong jadi ${formatRupiah(reward)}.`,
        storyBannerOverride ? 'success' : 'danger',
        4.0
      );
    }

    const wasStoryQuest = Boolean(order.storyQuestId);
    this.activeOrder = null;
    this.onFootRig.setPackageVisual(null);
    this.scooter.setPackageVisual(null);
    this.scooter.setPassengerVisual('none');
    this.targetBeaconGroup.visible = false;

    // If shift clock already reached 22:00 or 24:00 while finishing this order, transition gently after celebrating!
    if (this.handlePostOrderShiftBoundary()) {
      return;
    }

    this.scheduleNextOfferDelay();

    // Meaningful Slice-of-Life Cutscenes only at key milestones (Surat 1994 climax & Chapter transitions).
    if (
      completedQuestId === 'quest_misteri_surat' &&
      !this.save.story.seenCutsceneIds.includes('cs_quest_surat_climax')
    ) {
      const suratScene = buildSuratClimaxCutscene(this.save.profile.name);
      this.startCutscene(suratScene, () => {
        if (advancedChapterNum && this.triggerChapterCutsceneIfUnseen(advancedChapterNum)) {
          return;
        }
        this.setMode('playing');
      });
      return;
    }
    if (advancedChapterNum && this.triggerChapterCutsceneIfUnseen(advancedChapterNum)) {
      return;
    }

    // Organic Slice-of-Life Road Dilemma every 3 normal completed orders!
    if (!wasStoryQuest && !this.overtimeActive && this.mode === 'playing') {
      this.deliveriesSinceDilemma += 1;
      if (this.deliveriesSinceDilemma >= 3) {
        this.deliveriesSinceDilemma = 0;
        this.triggerRoadDilemmaNow();
      }
    }
  }

  private handlePostOrderShiftBoundary(): boolean {
    if (this.pendingShiftBoundary === 'rest_22') {
      this.shiftEndGraceTimer = 1.4;
      return true;
    }
    if (this.pendingShiftBoundary === 'midnight_24') {
      this.shiftEndGraceTimer = 1.6;
      return true;
    }
    return false;
  }

  public getShiftBoundaryDebug(): {
    hour: number;
    pendingShiftBoundary: 'none' | 'rest_22' | 'midnight_24';
    shiftEndGraceTimer: number;
    hasActiveOrder: boolean;
    mode: HudSnapshot['mode'];
  } {
    return {
      hour: Number(this.currentHour.toFixed(3)),
      pendingShiftBoundary: this.pendingShiftBoundary,
      shiftEndGraceTimer: Number(this.shiftEndGraceTimer.toFixed(2)),
      hasActiveOrder: this.activeOrder !== null,
      mode: this.mode,
    };
  }

  public completeActiveOrderForInspection(): boolean {
    if (!this.activeOrder) return false;
    if (this.activeOrder.stage === 'pickup') {
      this.completePickupStage();
    }
    this.completeActiveOrder();
    return true;
  }

  // Anti-Softlock M8: Fainting rescue when stamina reaches 0%!
  private triggerFaintRescue(): void {
    const fee = SCOOTER_PHYSICS.faintRescueFee;
    if (this.save.cash >= fee) {
      this.save.cash -= fee;
    } else {
      this.save.debtRemaining += Math.round(fee * 1.1);
      this.save.debtCycleTotal = Math.max(this.save.debtCycleTotal, this.save.debtRemaining);
    }
    this.stamina = 65;
    this.save.stamina = 65;
    persistSaveData(this.save);
    this.concludeShift('fainted');
  }

  private concludeShift(reason: DaySummaryData['endReason'] = 'normal'): void {
    this.mode = 'recap';
    this.pendingShiftBoundary = 'none';
    this.shiftEndGraceTimer = 0;
    this.clearSpotNpc();
    this.living.clearContestedPickup();
    this.pendingOffer = null;
    this.activeOrder = null;
    this.parkingPrompt = null;
    this.scooter.setPassengerVisual('none');

    // Weekly Rent check on Sunday (dayIndex === 6).
    let rentNotice: string | null = null;
    if (this.save.dayIndex === 6) {
      const shortfall = Math.max(0, SCOOTER_PHYSICS.weeklyRentCost - this.save.rentPaid);
      if (shortfall > 0 && !this.save.settings.cozyMode) {
        const penalty = SCOOTER_PHYSICS.rentLatePenalty;
        this.save.debtRemaining += shortfall + penalty;
        this.save.debtCycleTotal = Math.max(this.save.debtCycleTotal, this.save.debtRemaining);
        rentNotice = `Sewa kontrakan minggu ini kurang ${formatRupiah(shortfall)} (+denda ${formatRupiah(penalty)} dicatat ke hutang).`;
      } else if (shortfall === 0) {
        rentNotice = 'Sewa kontrakan minggu ini LUNAS! Ibu Kontrakan senang.';
      }
    }

    this.save.fuel = Math.round(this.fuel);
    this.save.stamina = Math.round(this.stamina);
    this.save.durability = Math.round(this.durability);
    this.save.liveSession = null;

    const totalEarned =
      this.resumedEarnedToday + this.recordsToday.reduce((sum, r) => sum + r.reward, 0);
    if (totalEarned > this.save.bestDayIncome) {
      this.save.bestDayIncome = totalEarned;
    }
    persistSaveData(this.save);

    const leaderboard = this.living.getLeaderboard(
      this.resumedDeliveredToday + this.recordsToday.length,
      totalEarned,
      this.save.profile.name
    );

    this.onDayRecap({
      dayName: DAY_NAMES[this.save.dayIndex],
      week: this.save.week,
      isWeekend: this.save.dayIndex >= 5,
      endReason: reason,
      rentNotice,
      records: [...this.recordsToday],
      leaderboard,
      totalEarned,
      onTimeCount: this.recordsToday.filter((r) => r.onTime).length,
      lateCount: this.recordsToday.filter((r) => !r.onTime).length,
      rating: this.save.rating,
      cashTotal: this.save.cash,
      tupoPoints: this.save.story.dailyTupoPoints,
      tupoClaimedTier: this.save.story.dailyTupoClaimedTier,
      storyChapter: this.save.story.chapter,
      dailyJournal: [...this.save.story.dailyJournal],
    });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count: number): void {
    const mat = this.particlePoolMats[colorHex] ?? this.particlePoolMats['#d6d2c7'];
    let spawned = 0;
    for (const pt of this.particles) {
      if (pt.active) continue;
      pt.active = true;
      pt.buoyant = false;
      pt.life = 0;
      pt.maxLife = 0.42 + Math.random() * 0.32;
      pt.mesh.material = mat;
      pt.mesh.position.set(x, y, z);
      pt.mesh.scale.set(1, 1, 1);
      pt.mesh.visible = true;
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.6;
      pt.vx = Math.cos(ang) * spd;
      pt.vy = 1.7 + Math.random() * 2.4;
      pt.vz = Math.sin(ang) * spd;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnSmokePuff(x: number, y: number, z: number, count: number): void {
    const mat = this.particlePoolMats['#3a404c'] ?? this.particlePoolMats['#d6d2c7'];
    let spawned = 0;
    for (const pt of this.particles) {
      if (pt.active) continue;
      pt.active = true;
      pt.buoyant = true;
      pt.life = 0;
      pt.maxLife = 0.85 + Math.random() * 0.45;
      pt.mesh.material = mat;
      pt.mesh.position.set(
        x + (Math.random() - 0.5) * 0.16,
        y,
        z + (Math.random() - 0.5) * 0.16
      );
      pt.mesh.scale.set(1.15, 1.15, 1.15);
      pt.mesh.visible = true;
      pt.vx = (Math.random() - 0.5) * 0.42;
      pt.vy = 0.95 + Math.random() * 0.55;
      pt.vz = (Math.random() - 0.5) * 0.42;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private checkPointBlocked(x: number, z: number, radius: number): boolean {
    const rSq = radius * radius;
    const staticBoxes = this.staticColliderHash.queryPoint(x, z, radius + 0.4, this.tmpStaticQuery);
    for (let i = 0; i < staticBoxes.length; i++) {
      const box = staticBoxes[i];
      if (!box.solid) continue;
      const cx = Math.max(box.minX, Math.min(x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < rSq) return true;
    }
    const dynBoxes = this.dynamicColliderHash.queryPoint(x, z, radius + 0.4, this.tmpDynamicQuery);
    for (let i = 0; i < dynBoxes.length; i++) {
      const box = dynBoxes[i];
      if (!box.solid) continue;
      const cx = Math.max(box.minX, Math.min(x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < rSq) return true;
    }
    return false;
  }

  // Bug M4: 2-pass collision resolution + normal velocity cancellation prevents corner jitter/clipping!
  // Stationary players are NEVER pushed by pedestrians (allowNpcPush = false when stopped!).
  private resolveCollisions(
    pos: THREE.Vector3,
    radius: number,
    isScooter: boolean,
    allowNpcPush = true
  ): { hit: boolean; hitTag?: string; hitKind?: ColliderBox['kind'] } {
    if (this.onFlyover && this.playerElevation > 0.75) {
      const f = this.world.flyover;
      const minGuardZ = f.minZ + 0.65;
      const maxGuardZ = f.maxZ - 0.65;
      if (pos.z < minGuardZ) {
        pos.z = minGuardZ;
        if (this.scooterVelZ < 0) this.scooterVelZ = 0;
        return { hit: true, hitTag: 'Pagar Flyover', hitKind: 'prop' };
      }
      if (pos.z > maxGuardZ) {
        pos.z = maxGuardZ;
        if (this.scooterVelZ > 0) this.scooterVelZ = 0;
        return { hit: true, hitTag: 'Pagar Flyover', hitKind: 'prop' };
      }
      return { hit: false };
    }

    let hit = false;
    let hitTag: string | undefined;
    let hitKind: ColliderBox['kind'] | undefined;

    for (let pass = 0; pass < 2; pass++) {
      const staticBoxes = this.staticColliderHash.queryPoint(pos.x, pos.z, radius + 0.5, this.tmpStaticQuery);
      const dynBoxes = this.dynamicColliderHash.queryPoint(pos.x, pos.z, radius + 0.5, this.tmpDynamicQuery);
      const lists = [staticBoxes, dynBoxes];
      for (let li = 0; li < 2; li++) {
        const list = lists[li];
        for (let bi = 0; bi < list.length; bi++) {
          const box = list[bi];
          if (!box.solid) continue;
          if (!allowNpcPush && box.kind === 'npc') continue;
          const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
          const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
          const dx = pos.x - closestX;
          const dz = pos.z - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < radius * radius) {
            hit = true;
            // Prioritize highest-severity collider category when brushing multiple boxes simultaneously.
            if (!hitKind || box.kind === 'vehicle' || (box.kind === 'building' && hitKind !== 'vehicle')) {
              hitKind = box.kind;
              if (box.tag) hitTag = box.tag;
            } else if (!hitTag && box.tag) {
              hitTag = box.tag;
            }
            const dist = Math.sqrt(distSq);
            let nx = 0;
            let nz = 0;
            if (dist > 0.0001) {
              nx = dx / dist;
              nz = dz / dist;
              const push = radius - dist + 0.012;
              pos.x += nx * push;
              pos.z += nz * push;
            } else {
              const penLeft = Math.abs(pos.x - box.minX);
              const penRight = Math.abs(box.maxX - pos.x);
              const penTop = Math.abs(pos.z - box.minZ);
              const penBottom = Math.abs(box.maxZ - pos.z);
              const m = Math.min(penLeft, penRight, penTop, penBottom);
              if (m === penLeft) {
                pos.x = box.minX - radius;
                nx = -1;
              } else if (m === penRight) {
                pos.x = box.maxX + radius;
                nx = 1;
              } else if (m === penTop) {
                pos.z = box.minZ - radius;
                nz = -1;
              } else {
                pos.z = box.maxZ + radius;
                nz = 1;
              }
            }
            // Cancel velocity component pushing into wall normal (v . n < 0).
            if (isScooter) {
              const vn = this.scooterVelX * nx + this.scooterVelZ * nz;
              if (vn < 0) {
                this.scooterVelX -= vn * nx;
                this.scooterVelZ -= vn * nz;
              }
            }
          }
        }
      }
    }
    return { hit, hitTag, hitKind };
  }

  private updateFlyoverState(x: number, z: number): void {
    const f = this.world.flyover;
    const inZ = z >= f.minZ && z <= f.maxZ;
    const inXSpan = x >= f.rampWestMinX && x <= f.rampEastMaxX;

    if (!inXSpan || !inZ) {
      this.onFlyover = false;
      this.playerElevation = 0;
      this.flyoverPitch = 0;
      return;
    }

    if (!this.onFlyover) {
      const onWestEntry = x >= f.rampWestMinX && x <= f.rampWestMinX + 3.2;
      const onEastEntry = x <= f.rampEastMaxX && x >= f.rampEastMaxX - 3.2;
      if (onWestEntry || onEastEntry) {
        this.onFlyover = true;
      } else {
        this.playerElevation = 0;
        this.flyoverPitch = 0;
        return;
      }
    }

    if (x < f.deckMinX) {
      const t = (x - f.rampWestMinX) / Math.max(0.1, f.deckMinX - f.rampWestMinX);
      this.playerElevation = Math.max(0, Math.min(f.deckHeight, t * f.deckHeight));
      this.flyoverPitch = -0.22 * Math.sin(this.scooterYaw);
    } else if (x > f.deckMaxX) {
      const t = (f.rampEastMaxX - x) / Math.max(0.1, f.rampEastMaxX - f.deckMaxX);
      this.playerElevation = Math.max(0, Math.min(f.deckHeight, t * f.deckHeight));
      this.flyoverPitch = 0.22 * Math.sin(this.scooterYaw);
    } else {
      this.playerElevation = f.deckHeight;
      this.flyoverPitch = 0;
    }
  }

  private isInFlood(x: number, z: number): boolean {
    if (this.onFlyover || this.weather.state.floodDepth < 0.22) return false;
    const r = this.world.floodRect;
    if (x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) return false;
    // Match the organic elliptical basin shader so dry outer corners never trigger deep-flood drag!
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;
    const hx = Math.max(1, (r.maxX - r.minX) * 0.5);
    const hz = Math.max(1, (r.maxZ - r.minZ) * 0.5);
    const nx = (x - cx) / hx;
    const nz = (z - cz) / hz;
    const reach = 0.28 + Math.min(1, this.weather.state.floodDepth) * 0.68;
    return nx * nx + nz * nz <= reach * reach;
  }

  private updateSpbuQueue(dt: number, px: number, pz: number): void {
    const distSpbu = Math.hypot(px - this.world.spbuPoint.x, pz - this.world.spbuPoint.z);
    const rush = isSpbuRushHour(this.currentHour);
    const lateNight = this.currentHour >= 22.0 || this.currentHour < 6.0;
    this.spbuQueue.isRushHour = rush;

    const baselineQueue = lateNight ? 2 : rush ? 7 : 4;

    if (distSpbu > 28) {
      this.spbuDramaEvaluatedThisVisit = false;
      this.spbuQueue.isRareDrama = false;
      this.spbuQueue.queueCount = baselineQueue;
    } else if (!this.spbuDramaEvaluatedThisVisit) {
      this.spbuDramaEvaluatedThisVisit = true;
      const dayAbs = this.getAbsoluteDay();
      const canDrama =
        !this.save.settings.cozyMode &&
        !lateNight &&
        dayAbs - this.save.lastSpbuDramaDay >= 2 &&
        this.fuel < 22 &&
        (this.activeOrder !== null || getAccountTier(this.save.rating) === 'gacor');

      if (canDrama && Math.random() < 0.22) {
        this.spbuQueue.isRareDrama = true;
        this.spbuQueue.queueCount = 10;
        this.save.lastSpbuDramaDay = dayAbs;
        persistSaveData(this.save);
        this.living.announceSpbuDrama(this.world.spbuPoint.x, this.world.spbuPoint.z);
        this.showBanner(
          'Aduh, pas bensin kritis & lagi gacor malah SPBU antre panjang! Sabar antre atau beli eceran.',
          'warning',
          4.5
        );
      } else {
        this.spbuQueue.queueCount = baselineQueue;
      }
    }

    // Active SPBU refuel queue timer.
    if (this.spbuQueue.isRefueling) {
      if (distSpbu > this.world.spbuPoint.radius + 3.2) {
        this.spbuQueue.isRefueling = false;
        this.spbuQueue.pendingMode = null;
        this.showBanner('Keluar dari antrean SPBU.', 'neutral', 2.0);
        return;
      }
      this.spbuQueue.waitRemainingSec = Math.max(0, this.spbuQueue.waitRemainingSec - dt);
      if (this.spbuQueue.waitRemainingSec <= 0) {
        const pMode = this.spbuQueue.pendingMode;
        this.spbuQueue.isRefueling = false;
        this.spbuQueue.pendingMode = null;
        const useKasbon = pMode === 'kasbon';
        const isFull = pMode === 'full';
        const cost = isFull ? SCOOTER_PHYSICS.spbuFullCost : SCOOTER_PHYSICS.spbuHalfCost;
        if (this.chargeOrKasbon(cost, useKasbon, 'Isi Bensin SPBU')) {
          this.fuel = isFull ? 100 : Math.min(100, this.fuel + 50);
          this.save.fuel = Math.round(this.fuel);
          this.audio.playFuelPump();
          persistSaveData(this.save);
          this.showBanner(`Pengisian selesai! Bensin kini ${Math.round(this.fuel)}%.`, 'success', 2.8);
        }
      }
    }
  }

  private applyMotorDamage(amount: number): number {
    const prevDur = this.durability;
    const suspMit = Math.max(0.28, 1 - (this.save.upgrades.suspensi ?? 0) * 0.22);
    const perkMult = this.save.unlockedPerks.includes('asuransi_jalan') ? 0.75 : 1.0;
    const cozyMult = this.save.settings.cozyMode ? 0.5 : 1.0;
    const finalDmg = amount * suspMit * perkMult * cozyMult;
    this.durability = Math.max(0, this.durability - finalDmg);
    this.save.durability = Math.round(this.durability);

    if (
      prevDur > SCOOTER_PHYSICS.breakdownDurabilityThreshold &&
      this.durability <= SCOOTER_PHYSICS.breakdownDurabilityThreshold
    ) {
      this.audio.playBump();
      this.scooter.expression.triggerState('surprised', 2.4);
      this.showBanner(
        'Motor mogok & perlu servis! Mesin mati, dorong pelan ke Bengkel Kang Ujang (ikon B).',
        'danger',
        4.6
      );
    }
    return Math.max(1, Math.round(finalDmg));
  }

  private updatePlayer(dt: number): { inFlood: boolean; sheltered: boolean } {
    if (this.spookBoostTimer > 0) this.spookBoostTimer = Math.max(0, this.spookBoostTimer - dt);
    if (this.bengkelGreetCooldown > 0) this.bengkelGreetCooldown -= dt;
    if (this.policeFineCooldown > 0) this.policeFineCooldown -= dt;
    if (this.yawnCooldown > 0) this.yawnCooldown -= dt;
    if (this.collisionDamageCooldown > 0) this.collisionDamageCooldown = Math.max(0, this.collisionDamageCooldown - dt);
    if (this.knockdownInvulnTimer > 0) this.knockdownInvulnTimer = Math.max(0, this.knockdownInvulnTimer - dt);
    if (this.fullBelliedHoursLeft > 0) {
      this.fullBelliedHoursLeft = Math.max(0, this.fullBelliedHoursLeft - SHIFT_HOURS_PER_REAL_SEC * dt);
    }

    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    const inFlood = this.isInFlood(px, pz);
    const sheltered = this.isShelteredFromRain(px, pz);

    // Balanced Survival Stamina Drain (pauses when sheltered under rain canopy; pushing a dead motor drains stamina faster!).
    const activePushReason = this.getPushReason();
    const isPushingNow = !this.onFoot && activePushReason !== 'none';
    const isRaining = this.weather.state.rainIntensity > 0.25;
    if (!(isRaining && sheltered && Math.abs(this.scooterSpeed) < 0.6)) {
      let drainRate = this.weather.state.isLateNight ? 0.28 : 0.17;
      if (isRaining && !this.save.unlockedPerks.includes('jaket_badai')) drainRate *= 1.32;
      if (this.onFoot) drainRate *= 1.25;
      if (isPushingNow && Math.abs(this.scooterSpeed) > 0.18) drainRate *= 1.38;
      if (this.fullBelliedHoursLeft > 0) drainRate *= 0.55;
      if (this.save.unlockedPerks.includes('kasur_empuk')) drainRate *= 0.85;
      if (this.save.settings.cozyMode) drainRate *= 0.5;

      this.stamina = Math.max(0, this.stamina - drainRate * dt);
      if (this.stamina <= 0) {
        this.triggerFaintRescue();
        return { inFlood, sheltered };
      }
      if (this.stamina <= 24 && this.yawnCooldown <= 0) {
        this.yawnCooldown = 50.0;
        this.showBanner('Mulai lapar/ngantuk! Mampir Warung (W) atau Warkop (K).', 'warning', 2.8);
      }
    }

    // Flood damages motor durability slowly unless knalpot upgraded.
    if (!this.onFoot && inFlood && Math.abs(this.scooterSpeed) > 0.5) {
      const knalpotMit = Math.max(0.15, 1 - this.save.upgrades.knalpot * 0.3);
      this.applyMotorDamage(2.4 * knalpotMit * dt);
    }

    // Rising dark exhaust smoke puffs when motor durability < 30% (thicker when motor mogok <= 10%).
    if (
      !this.onFoot &&
      this.durability < 30 &&
      (this.fuel > 0 || this.durability <= SCOOTER_PHYSICS.breakdownDurabilityThreshold)
    ) {
      this.smokeAccum += dt;
      const isBroken = this.durability <= SCOOTER_PHYSICS.breakdownDurabilityThreshold;
      const interval = isBroken ? 0.24 : 0.36;
      if (this.smokeAccum >= interval) {
        this.smokeAccum = 0;
        const fwdX = Math.sin(this.scooterYaw);
        const fwdZ = Math.cos(this.scooterYaw);
        this.spawnSmokePuff(
          this.scooterPos.x - fwdX * 0.58,
          this.playerElevation + 0.46,
          this.scooterPos.z - fwdZ * 0.58,
          isBroken ? 2 : 1
        );
      }
    }

    if (this.isNearFacilityType('bengkel') && this.bengkelGreetCooldown <= 0) {
      this.bengkelGreetCooldown = 16.0;
      this.spotSpeech = {
        speaker: 'Kang Ujang (Bengkel)',
        text: 'Sok atuh, tekan B buat servis, upgrade, atau ganti motor!',
        tone: 'parkir',
        priority: 1,
        x: this.world.bengkelPoint.x,
        z: this.world.bengkelPoint.z - 1.2,
        ttl: 3.4,
      };
    }

    if (this.onFoot) {
      const floodFactor = inFlood ? 0.68 : 1.0;
      const spd = SCOOTER_PHYSICS.walkSpeed * floodFactor;
      const prevFootYaw = this.footYaw;
      let wantVx = 0;
      let wantVz = 0;

      if (this.activeCameraMode === 'fpv') {
        const keyTurn = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
        const keyFwd = (this.input.up ? 1 : 0) - (this.input.down ? 1 : 0);
        const turn = Math.abs(keyTurn) > 0.01 ? keyTurn : -this.input.analogX;
        const fwd = Math.abs(keyFwd) > 0.01 ? keyFwd : this.input.analogY;
        this.footYaw += turn * 2.4 * dt;
        if (Math.abs(fwd) > 0.05) {
          wantVx = Math.sin(this.footYaw) * fwd * spd;
          wantVz = Math.cos(this.footYaw) * fwd * spd;
        }
      } else {
        const keyX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
        const keyZ = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
        const moveX = Math.abs(keyX) > 0.01 ? keyX : this.input.analogX;
        const moveZ = Math.abs(keyZ) > 0.01 ? keyZ : -this.input.analogY;
        const rawLen = Math.hypot(moveX, moveZ);
        const mag = Math.min(1, rawLen);

        if (rawLen > 0.06) {
          const camForwardX = this.camera.position.x - px;
          const camForwardZ = this.camera.position.z - pz;
          const cfLen = Math.max(0.001, Math.hypot(camForwardX, camForwardZ));
          const fwdX = -camForwardX / cfLen;
          const fwdZ = -camForwardZ / cfLen;
          const rightX = -fwdZ;
          const rightZ = fwdX;

          const wx = (rightX * moveX - fwdX * moveZ) / rawLen;
          const wz = (rightZ * moveX - fwdZ * moveZ) / rawLen;
          wantVx = wx * spd * mag;
          wantVz = wz * spd * mag;

          const targetYaw = Math.atan2(wx, wz);
          let diff = targetYaw - this.footYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.footYaw += diff * expDampFactor(11.5, dt);
        }
      }

      // Smooth human walk acceleration & deceleration momentum (zero instant snap start/stop!).
      const accelRate = Math.hypot(wantVx, wantVz) > 0.1 ? 12.5 : 10.5;
      const walkLerp = expDampFactor(accelRate, dt);
      this.footVelX += (wantVx - this.footVelX) * walkLerp;
      this.footVelZ += (wantVz - this.footVelZ) * walkLerp;
      const actualWalkSpd = Math.hypot(this.footVelX, this.footVelZ);

      if (actualWalkSpd > 0.03) {
        this.footPos.x += this.footVelX * dt;
        this.footPos.z += this.footVelZ * dt;
        this.resolveCollisions(this.footPos, 0.34, false);
        this.footStepAccum += actualWalkSpd * dt;
        if (this.footStepAccum >= 1.05) {
          this.footStepAccum = 0;
          this.audio.playFootstep(this.weather.state.wetness > 0.35 || inFlood);
        }
      }

      let turnDelta = this.footYaw - prevFootYaw;
      while (turnDelta > Math.PI) turnDelta -= Math.PI * 2;
      while (turnDelta < -Math.PI) turnDelta += Math.PI * 2;
      const holdingPkg = Boolean(
        this.activeOrder &&
          !isPassengerOrder(this.activeOrder.orderType) &&
          this.activeOrder.stage === 'deliver'
      );

      this.onFootRig.updateLocomotion({
        dt,
        elapsed: this.elapsed,
        moveSpeed: actualWalkSpd,
        maxSpeed: spd,
        turnDelta: turnDelta / Math.max(0.01, dt),
        holdingPackage: holdingPkg,
      });

      this.onFootRig.root.position.copy(this.footPos);
      this.onFootRig.root.rotation.y = this.footYaw;
      const idleGlance = actualWalkSpd < 0.2 ? Math.sin(this.elapsed * 0.9) * 0.22 : turnDelta * 4.5;
      this.onFootRig.expression.update(dt, this.elapsed, idleGlance);

      if (this.activeOrder && !isPassengerOrder(this.activeOrder.orderType)) {
        if (this.activeOrder.stage === 'pickup') {
          const dist = Math.hypot(
            this.footPos.x - this.activeOrder.pickupX,
            this.footPos.z - this.activeOrder.pickupZ
          );
          if (dist <= SCOOTER_PHYSICS.pickupRadius) this.completePickupStage();
        } else {
          const dist = Math.hypot(
            this.footPos.x - this.activeOrder.x,
            this.footPos.z - this.activeOrder.z
          );
          if (dist <= SCOOTER_PHYSICS.deliveryRadius) this.completeActiveOrder();
        }
      }

      return { inFlood, sheltered };
    }

    // Scooter riding / pushing mode.
    if (this.crashTimer > 0) {
      this.crashTimer = Math.max(0, this.crashTimer - dt);
      const recoverT = Math.min(1, (SCOOTER_PHYSICS.crashRecoverySec - this.crashTimer) / 0.35);
      const standBack = this.crashTimer < 0.45 ? this.crashTimer / 0.45 : 1;
      this.scooter.chassisPivot.rotation.z =
        this.crashLeanDir * 1.28 * Math.min(recoverT, standBack);
      this.scooterSpeed *= 0.88;
      this.scooterVelX *= 0.88;
      this.scooterVelZ *= 0.88;
      this.scooter.expression.update(dt, this.elapsed, 0);
      return { inFlood, sheltered };
    }

    const mesinLvl = this.save.upgrades.mesin;
    const banLvl = this.save.upgrades.ban;
    const knalpotLvl = this.save.upgrades.knalpot;
    const helmLvl = this.save.upgrades.helm ?? 0;
    const suspensiLvl = this.save.upgrades.suspensi ?? 0;
    const bikeSpec =
      BIKE_MODELS.find((b) => b.id === this.save.profile.bikeModel) ?? BIKE_MODELS[0];
    const pushReason = this.getPushReason();
    const pushingBike = pushReason !== 'none';
    const fatigueFactor = this.stamina <= 25 ? 0.86 : 1.0;
    const brebetFactor = this.durability < 30 ? 0.75 : 1.0;
    const ghostHeavyFactor =
      this.activeOrder?.orderType === 'ghost_ojek' && this.activeOrder.passengerBoarded
        ? 0.84
        : 1.0;
    const cargoHeavyFactor =
      this.activeOrder?.isHeavyCargo && this.activeOrder.stage === 'deliver' ? 0.85 : 1.0;
    const kreditBonus = this.save.unlockedPerks.includes('kredit_motor') ? 0.25 : 0;

    let maxSpeed = pushingBike
      ? SCOOTER_PHYSICS.pushSpeed
      : (SCOOTER_PHYSICS.baseMaxSpeed + bikeSpec.speedBonus + kreditBonus + mesinLvl * 0.35) *
          fatigueFactor *
          brebetFactor *
          ghostHeavyFactor *
          cargoHeavyFactor +
        (this.spookBoostTimer > 0 ? 1.1 : 0);

    if (inFlood && !pushingBike) {
      const floodSlow = Math.max(0.06, 0.46 - knalpotLvl * 0.14 - bikeSpec.floodMitigation);
      maxSpeed *= 1 - floodSlow;
    }

    const accel = pushingBike
      ? 4.8
      : (SCOOTER_PHYSICS.baseAccel + mesinLvl * 1.0) *
        bikeSpec.accelMult *
        fatigueFactor *
        brebetFactor *
        cargoHeavyFactor;
    const keyThrottle = (this.input.up ? 1 : 0) - (this.input.down ? 1 : 0);
    const keySteer = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
    const analogMag = Math.hypot(this.input.analogX, this.input.analogY);
    const analogActive = analogMag > 0.05;
    const useSmartDirectIso =
      this.activeCameraMode === 'iso' &&
      this.input.analogDirectIso &&
      analogActive &&
      Math.abs(keyThrottle) < 0.01 &&
      Math.abs(keySteer) < 0.01;

    let throttle = 0;
    let steerInput = 0;

    if (useSmartDirectIso) {
      // Smart 1-Hand Camera-Relative 360-degree Steering: point thumb along the road on screen and scooter steers naturally!
      const camForwardX = this.camera.position.x - px;
      const camForwardZ = this.camera.position.z - pz;
      const cfLen = Math.max(0.001, Math.hypot(camForwardX, camForwardZ));
      const fwdX = -camForwardX / cfLen;
      const fwdZ = -camForwardZ / cfLen;
      const rightX = -fwdZ;
      const rightZ = fwdX;

      const wx = rightX * this.input.analogX + fwdX * this.input.analogY;
      const wz = rightZ * this.input.analogX + fwdZ * this.input.analogY;
      const targetYaw = Math.atan2(wx, wz);

      let diff = targetYaw - this.scooterYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const clampedMag = Math.min(1, analogMag);
      steerInput = THREE.MathUtils.clamp(diff / 0.72, -1, 1);

      if (this.input.analogBrake > 0.1) {
        throttle = -this.input.analogBrake;
      } else if (Math.abs(diff) > 2.35 && this.scooterSpeed < 1.1) {
        // Gentle tight-corner pivot when pulling straight opposite from standstill.
        throttle = 0.42 * clampedMag;
      } else {
        // Smooth cornering speed modulation so sharp 90-degree turns feel nimble without wall-slamming!
        const alignFactor = 0.48 + 0.52 * Math.max(0, Math.cos(diff * 0.75));
        throttle = clampedMag * alignFactor;
      }
    } else {
      // Classic vehicle-relative steering (FPP mode, Keyboard WASD, 2-Hand Racing pedals, or 1-Hand Classic).
      const sidewaysCreep =
        analogActive && Math.abs(this.input.analogX) > 0.34 && Math.abs(this.input.analogY) < 0.22
          ? 0.42
          : 0;
      if (Math.abs(keyThrottle) > 0.01) {
        throttle = keyThrottle;
      } else if (this.input.analogBrake > 0.08 && this.input.analogY <= 0.05) {
        throttle = -this.input.analogBrake;
      } else if (Math.abs(this.input.analogY) > 0.05) {
        throttle = this.input.analogY;
      } else {
        throttle = sidewaysCreep;
      }
      steerInput = Math.abs(keySteer) > 0.01 ? keySteer : -this.input.analogX;
    }

    const brakePower = SCOOTER_PHYSICS.brakeDecel * (1 + suspensiLvl * 0.12);
    if (throttle > 0.04) {
      const targetSpd = maxSpeed * (0.35 + 0.65 * Math.min(1, throttle));
      if (this.scooterSpeed < targetSpd) {
        this.scooterSpeed = Math.min(targetSpd, this.scooterSpeed + accel * Math.max(0.45, throttle) * dt);
      } else {
        this.scooterSpeed = Math.max(targetSpd, this.scooterSpeed - SCOOTER_PHYSICS.coastDrag * 0.65 * dt);
      }
    } else if (throttle < -0.04) {
      const mag = Math.min(1, Math.abs(throttle));
      if (this.scooterSpeed > 0.2) this.scooterSpeed -= brakePower * Math.max(0.45, mag) * dt;
      else this.scooterSpeed -= accel * 0.55 * mag * dt;
    } else {
      const drag = SCOOTER_PHYSICS.coastDrag * dt;
      if (Math.abs(this.scooterSpeed) <= drag) this.scooterSpeed = 0;
      else this.scooterSpeed -= Math.sign(this.scooterSpeed) * drag;
    }

    this.scooterSpeed = Math.max(
      -SCOOTER_PHYSICS.reverseMaxSpeed,
      Math.min(maxSpeed, this.scooterSpeed)
    );

    // Fuel consumption proportional to actual distance ridden (~1 refill per day).
    if (!pushingBike && Math.abs(this.scooterSpeed) > 0.25) {
      const tangkiLvl = this.save.upgrades.tangki ?? 0;
      const perkFuelMult = this.save.unlockedPerks.includes('legenda_aspal') ? 0.85 : 1.0;
      const effMult =
        Math.max(0.45, 1 - mesinLvl * 0.08 - tangkiLvl * 0.14) *
        perkFuelMult *
        (this.save.settings.cozyMode ? 0.5 : 1);
      const prevFuel = this.fuel;
      this.fuel = Math.max(0, this.fuel - Math.abs(this.scooterSpeed) * dt * 0.095 * effMult);
      if (prevFuel > 0 && this.fuel <= 0) {
        this.showBanner(
          'Bensin habis! Masuk mode dorong pelan ke SPBU (S) atau Bensin Eceran.',
          'danger',
          4.2
        );
      }
    }

    const speedFactor = pushingBike
      ? Math.max(0.45, Math.min(1, Math.abs(this.scooterSpeed) / 0.9))
      : Math.min(1, Math.abs(this.scooterSpeed) / 1.35);
    const drifting = !pushingBike && this.input.drift && this.scooterSpeed > 2.4 && Math.abs(steerInput) > 0.18;
    const modifTurn = this.save.unlockedPerks.includes('modif_motor') ? 1.08 : 1.0;
    const turnRate =
      (pushingBike ? 2.15 : SCOOTER_PHYSICS.baseTurnRate + (drifting ? SCOOTER_PHYSICS.driftTurnBonus : 0)) *
      bikeSpec.turnMult *
      modifTurn;
    const reverseFlip = this.scooterSpeed < -0.1 ? -1 : 1;

    // Rhythmic walking footsteps while pushing the empty or broken scooter!
    if (pushingBike && Math.abs(this.scooterSpeed) > 0.16) {
      this.footStepAccum += dt;
      if (this.footStepAccum >= 0.36) {
        this.footStepAccum = 0;
        this.audio.playFootstep(this.weather.state.wetness > 0.35 || inFlood);
      }
    }

    this.scooterYaw += steerInput * turnRate * speedFactor * reverseFlip * dt;
    this.steerAngle += (steerInput * 0.42 - this.steerAngle) * expDampFactor(11, dt);

    const fwdX = Math.sin(this.scooterYaw);
    const fwdZ = Math.cos(this.scooterYaw);
    const targetVx = fwdX * this.scooterSpeed;
    const targetVz = fwdZ * this.scooterSpeed;

    const rainWetGrip = 1 - this.weather.state.wetness * Math.max(0.06, 0.24 - banLvl * 0.08);
    const lateralGrip =
      (drifting ? SCOOTER_PHYSICS.driftLateralGrip : SCOOTER_PHYSICS.normalLateralGrip) *
      rainWetGrip;

    const gripLerp = expDampFactor(lateralGrip, dt);
    this.scooterVelX += (targetVx - this.scooterVelX) * gripLerp;
    this.scooterVelZ += (targetVz - this.scooterVelZ) * gripLerp;

    const impactSpeed = Math.hypot(this.scooterVelX, this.scooterVelZ);
    this.scooterPos.x += this.scooterVelX * dt;
    this.scooterPos.z += this.scooterVelZ * dt;

    this.updateFlyoverState(this.scooterPos.x, this.scooterPos.z);

    // Fase 10 Mutual Knockdown check BEFORE solid pushout!
    const mutual = this.living.checkPlayerMutualKnockdown(
      this.scooterPos.x,
      this.scooterPos.z,
      impactSpeed,
      this.playerElevation,
      this.knockdownInvulnTimer > 0
    );
    if (mutual) {
      const recoverySec = SCOOTER_PHYSICS.crashRecoverySec * Math.max(0.45, 1 - helmLvl * 0.18);
      this.crashTimer = recoverySec;
      this.knockdownInvulnTimer = 2.6;
      this.collisionDamageCooldown = 0.85;
      this.crashLeanDir = steerInput >= 0 ? 1 : -1;
      this.scooterSpeed = 0;
      this.scooterVelX = 0;
      this.scooterVelZ = 0;
      // Differentiated damage: hitting a pedestrian barely scratches the bike (~1.5%), rival scooter = moderate (~6.5%)!
      const rawDmg = mutual.kind === 'pedestrian' ? 1.6 : 6.5;
      const applied = this.applyMotorDamage(rawDmg);
      this.cameraShake = this.save.settings.reducedMotion ? 0 : 0.4;
      this.scooter.expression.triggerState('surprised', 2.2);
      this.audio.playMutualCrash();
      this.spawnBurst(this.scooterPos.x, this.playerElevation + 0.5, this.scooterPos.z, '#d4c3a3', 12);

      if (this.activeOrder?.passengerBoarded || this.activeOrder?.packageType === 'makanan') {
        const ratingPen = -0.26 * Math.max(0.3, 1 - helmLvl * 0.24);
        this.adjustRating(ratingPen);
      }
      if (mutual.kind === 'pedestrian' && mutual.nearPolice && !this.save.settings.cozyMode) {
        const comp = Math.min(this.save.cash, SCOOTER_PHYSICS.knockdownCompFine);
        this.save.cash -= comp;
        this.audio.playPoliceWhistle();
        persistSaveData(this.save);
        this.showBanner(
          `Nabrak warga ${mutual.name} dekat Polantas (-${formatRupiah(comp)}, motor -${applied}%).`,
          'police',
          3.8
        );
      } else {
        this.showBanner(
          mutual.kind === 'pedestrian'
            ? `Senggol ${mutual.name}! Motor lecet ringan (-${applied}%).`
            : `Tabrakan dengan motor ${mutual.name}! (-${applied}% motor).`,
          'danger',
          3.0
        );
      }
      return { inFlood, sheltered };
    }

    const allowNpcPush = Math.abs(this.scooterSpeed) > 0.28 || impactSpeed > 0.28;
    const collision = this.resolveCollisions(this.scooterPos, 0.54, true, allowNpcPush);
    if (collision.hit) {
      const crashLimit = SCOOTER_PHYSICS.crashThreshold + banLvl * 0.35;
      const kind = collision.hitKind ?? 'prop';
      // Differentiated collision damage table (Vehicle > Building > Prop > NPC) so player money lasts longer!
      const heavyBaseDmg =
        kind === 'vehicle' ? 9.5 : kind === 'building' ? 5.5 : kind === 'npc' ? 1.5 : 2.8;
      const lightBaseDmg =
        kind === 'vehicle' ? 3.2 : kind === 'building' ? 2.0 : kind === 'npc' ? 0.8 : 1.1;

      if (impactSpeed > crashLimit && this.knockdownInvulnTimer <= 0) {
        const recoverySec = SCOOTER_PHYSICS.crashRecoverySec * Math.max(0.45, 1 - helmLvl * 0.18);
        this.crashTimer = recoverySec;
        this.knockdownInvulnTimer = 2.5;
        this.collisionDamageCooldown = 0.85;
        this.crashLeanDir = steerInput >= 0 ? 1 : -1;
        this.scooterSpeed = 0;
        this.scooterVelX = 0;
        this.scooterVelZ = 0;
        const applied = this.applyMotorDamage(heavyBaseDmg);
        this.cameraShake = this.save.settings.reducedMotion ? 0 : 0.4;
        this.scooter.expression.triggerState('surprised', 2.0);
        this.audio.playCrash();
        this.spawnBurst(
          this.scooterPos.x,
          this.playerElevation + 0.5,
          this.scooterPos.z,
          this.weather.state.wetness > 0.4 ? '#9ac7ea' : '#d4c3a3',
          10
        );

        if (this.activeOrder?.passengerBoarded) {
          this.adjustRating(-0.24 * Math.max(0.3, 1 - helmLvl * 0.24));
          this.showBanner(`Motor jatuh! Penumpang kaget (-${applied}% motor).`, 'danger', 2.8);
        } else if (
          this.activeOrder &&
          this.activeOrder.stage === 'deliver' &&
          this.activeOrder.packageType === 'pecah_belah'
        ) {
          this.activeOrder.integrity = Math.max(1, this.activeOrder.integrity - 1);
          this.showBanner(
            `Paket pecah belah retak (${this.activeOrder.integrity}/${this.activeOrder.maxIntegrity}), motor -${applied}%.`,
            'danger',
            2.6
          );
        } else {
          const what =
            kind === 'vehicle'
              ? collision.hitTag || 'kendaraan'
              : kind === 'building'
                ? 'tembok gedung'
                : kind === 'npc'
                  ? 'warga'
                  : collision.hitTag || 'objek jalan';
          this.showBanner(`Nabrak ${what}! Motor -${applied}%.`, 'danger', 2.4);
        }
      } else if (impactSpeed > 1.7 && this.collisionDamageCooldown <= 0) {
        this.collisionDamageCooldown = 0.65;
        this.scooterSpeed *= 0.48;
        const applied = this.applyMotorDamage(lightBaseDmg);
        this.audio.playBump();
        if (applied >= 2) {
          const what =
            kind === 'vehicle' ? 'kendaraan' : kind === 'building' ? 'tembok' : 'objek';
          this.showBanner(`Senggol ${what} (-${applied}% motor).`, 'warning', 1.8);
        }
      } else if (impactSpeed > 1.0) {
        this.scooterSpeed *= 0.52;
        this.audio.playBump();
      }
    }

    // Tactile Road Hazards: Jalanan Berlubang (lighter 1.4% base damage + reduced by Suspensi!) & Polisi Tidur!
    if (this.hazardBumpCooldown > 0) this.hazardBumpCooldown -= dt;
    if (!this.onFlyover && this.hazardBumpCooldown <= 0 && Math.abs(this.scooterSpeed) > 2.6) {
      for (const hz of this.world.roadHazards) {
        if (Math.hypot(this.scooterPos.x - hz.x, this.scooterPos.z - hz.z) <= hz.radius) {
          this.hazardBumpCooldown = 2.2;
          if (hz.kind === 'pothole' && Math.abs(this.scooterSpeed) > 3.2) {
            this.scooterSpeed *= bikeSpec.id === 'trail' ? 0.92 : 0.8;
            this.scooterBumpVel = bikeSpec.id === 'trail' ? 1.05 : 1.45;
            this.cameraShake = Math.max(this.cameraShake, 0.22);
            const applied = this.applyMotorDamage(bikeSpec.id === 'trail' ? 0.75 : 1.4);
            this.audio.playBump();
            if (this.activeOrder?.isHeavyCargo && this.activeOrder.stage === 'deliver') {
              this.activeOrder.integrity = Math.max(1, this.activeOrder.integrity - 1);
              this.showBanner(
                `Kargo berat terguncang lubang (${this.activeOrder.integrity}/${this.activeOrder.maxIntegrity}) & motor -${applied}%!`,
                'danger',
                2.6
              );
            } else {
              this.showBanner(`Lubang jalan (-${applied}% motor). Pelankan laju!`, 'warning', 2.0);
            }
          } else if (hz.kind === 'speedbump' && Math.abs(this.scooterSpeed) > 3.6) {
            this.scooterSpeed *= 0.86;
            this.scooterBumpVel = 1.15;
            this.cameraShake = Math.max(this.cameraShake, 0.12);
            this.audio.playBump();
          }
          break;
        }
      }
    }

    // Sidewalk traffic violation enforcement ONLY near the 4 busy Polantas intersections (exempt near active order spots or facilities!).
    if (!this.onFlyover && Math.abs(this.scooterSpeed) > 1.1 && this.policeFineCooldown <= 0) {
      const tile = getTileAtWorld(this.world.grid, this.scooterPos.x, this.scooterPos.z);
      const offRoad = tile === 'sidewalk' || tile === 'grass' || tile === 'plaza';
      const nearOrderSpot =
        this.activeOrder !== null &&
        Math.hypot(
          this.scooterPos.x -
            (this.activeOrder.stage === 'pickup' ? this.activeOrder.pickupX : this.activeOrder.x),
          this.scooterPos.z -
            (this.activeOrder.stage === 'pickup' ? this.activeOrder.pickupZ : this.activeOrder.z)
        ) <= 6.5;
      const nearPolice =
        offRoad && !nearOrderSpot
          ? this.world.policePosts.find(
              (p) => Math.hypot(this.scooterPos.x - p.x, this.scooterPos.z - p.z) <= p.radius
            )
          : undefined;

      if (nearPolice && !this.getNearbyFacility()) {
        this.sidewalkViolationTimer += dt;
        if (this.sidewalkViolationTimer >= 0.55) {
          this.sidewalkViolationTimer = 0;
          this.policeFineCooldown = 12.0;
          const fine = Math.min(this.save.cash, SCOOTER_PHYSICS.policeFine);
          this.save.cash -= fine;
          persistSaveData(this.save);
          this.audio.playPoliceWhistle();
          this.scooter.expression.triggerState('surprised', 2.2);
          this.living.announcePoliceFine(nearPolice);
          this.showBanner(
            `Tilang Polantas di ${nearPolice.name}! Naik trotoar (-${formatRupiah(fine)}).`,
            'police',
            3.6
          );
        }
      } else {
        this.sidewalkViolationTimer = Math.max(0, this.sidewalkViolationTimer - dt * 2);
      }
    }

    if (
      this.activeOrder &&
      !isPassengerOrder(this.activeOrder.orderType) &&
      this.activeOrder.stage === 'pickup' &&
      !this.onFlyover
    ) {
      const distPickup = Math.hypot(
        this.scooterPos.x - this.activeOrder.pickupX,
        this.scooterPos.z - this.activeOrder.pickupZ
      );
      if (distPickup <= SCOOTER_PHYSICS.pickupRadius && Math.abs(this.scooterSpeed) < 2.2) {
        this.completePickupStage();
      }
    }

    if ((drifting || (inFlood && Math.abs(this.scooterSpeed) > 1.8)) && Math.random() < dt * 14) {
      const splashColor = inFlood || this.weather.state.wetness > 0.35 ? '#a2cff0' : '#d6d2c7';
      this.spawnBurst(
        this.scooterPos.x - fwdX * 0.55,
        this.playerElevation + 0.16,
        this.scooterPos.z - fwdZ * 0.55,
        splashColor,
        1
      );
    }

    this.scooterPos.y = this.playerElevation;
    this.scooter.root.position.copy(this.scooterPos);
    this.scooter.root.rotation.y = this.scooterYaw;
    this.scooter.handlebarPivot.rotation.y = this.steerAngle;
    const wheelSpin = this.scooterSpeed * dt * 4.2;
    this.scooter.frontWheelPivot.rotation.x += wheelSpin;
    this.scooter.rearWheelPivot.rotation.x += wheelSpin;

    const isBrakingNow = !pushingBike && throttle < 0 && this.scooterSpeed > 0.4;
    const deceleratingHard = !pushingBike && this.prevScooterSpeedForFx - this.scooterSpeed > 0.08;
    this.prevScooterSpeedForFx = this.scooterSpeed;

    if (!pushingBike) {
      this.effectPools.emitBikeEffects({
        dt,
        x: this.scooterPos.x,
        y: this.playerElevation,
        z: this.scooterPos.z,
        yaw: this.scooterYaw,
        speed: this.scooterSpeed,
        drifting,
        braking: isBrakingNow,
        wetness: this.weather.state.wetness,
        inFlood,
        exhaustLevel: this.save.upgrades.knalpot,
        deceleratingHard,
      });
    }
    const isStoppedTilt = !pushingBike && Math.abs(this.scooterSpeed) < 0.52 ? 0.048 : 0;
    const targetLean = pushingBike
      ? -0.075
      : isStoppedTilt - steerInput * speedFactor * (drifting ? 0.36 : 0.24);
    this.scooter.chassisPivot.rotation.z +=
      (targetLean - this.scooter.chassisPivot.rotation.z) * expDampFactor(8.5, dt);

    // Organic scooter suspension pitch (squat on launch, nose-dive on braking) + spring bump rebound!
    const targetAccelPitch = pushingBike
      ? 0
      : isBrakingNow
        ? 0.095
        : throttle > 0 && this.scooterSpeed < maxSpeed * 0.92
          ? -0.065
          : 0;
    this.scooterPitchOffset += (targetAccelPitch - this.scooterPitchOffset) * expDampFactor(8, dt);
    this.scooter.chassisPivot.rotation.x +=
      (this.flyoverPitch + this.scooterPitchOffset - this.scooter.chassisPivot.rotation.x) *
      expDampFactor(9, dt);

    // Damped spring suspension bounce on potholes/speedbumps + subtle road texture hum!
    const springK = 52;
    const dampC = 9.5;
    this.scooterBumpVel += (-springK * this.scooterBumpY - dampC * this.scooterBumpVel) * dt;
    this.scooterBumpY = THREE.MathUtils.clamp(this.scooterBumpY + this.scooterBumpVel * dt, -0.06, 0.16);
    const engineVib = pushingBike
      ? 0
      : Math.sin(this.elapsed * (26 + Math.abs(this.scooterSpeed) * 5.5)) *
        (this.durability < 30 ? 0.022 : 0.008);
    this.scooter.chassisPivot.position.y = engineVib + this.scooterBumpY;
    this.scooter.boxPivot.rotation.z += (-targetLean * 0.6 - this.scooter.boxPivot.rotation.z) * expDampFactor(7, dt);
    this.scooter.boxPivot.rotation.x += (-throttle * 0.09 - this.scooter.boxPivot.rotation.x) * expDampFactor(7, dt);

    this.scooter.setPushState(pushingBike, this.scooterSpeed, this.elapsed, dt);
    if (!pushingBike) {
      this.scooter.setRideMotion({
        dt,
        elapsed: this.elapsed,
        speed: this.scooterSpeed,
        maxSpeed,
        steerAngle: this.steerAngle,
        throttle,
        braking: isBrakingNow,
        drifting,
      });
    }

    const riderLookYaw =
      Math.abs(this.scooterSpeed) < 0.45 && !pushingBike
        ? Math.sin(this.elapsed * 0.85) * 0.32
        : this.steerAngle * 1.38;
    this.scooter.expression.update(dt, this.elapsed, riderLookYaw);

    return { inFlood, sheltered };
  }

  private updateCamera(dt: number): void {
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const py = this.onFoot ? 0 : this.playerElevation;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    const yaw = this.onFoot ? this.footYaw : this.scooterYaw;

    if (this.mode === 'title') {
      const orbit = this.elapsed * 0.14;
      const angle = orbit + 0.55;
      const targetCamX = px + Math.sin(angle) * 14.2;
      const targetCamY = 11.2;
      const targetCamZ = pz + Math.cos(angle) * 14.2;
      const rate = expDampFactor(3.8, dt);
      this.camera.position.x += (targetCamX - this.camera.position.x) * rate;
      this.camera.position.y += (targetCamY - this.camera.position.y) * rate;
      this.camera.position.z += (targetCamZ - this.camera.position.z) * rate;
      const vw = this.container.clientWidth || window.innerWidth;
      const camRightX = Math.cos(angle);
      const camRightZ = -Math.sin(angle);
      const shift = vw > 980 ? -2.4 : vw > 680 ? -1.4 : 0;
      this.camera.lookAt(px + camRightX * shift, 1.0, pz + camRightZ * shift);
      return;
    }

    if (this.mode === 'intro') {
      const beat = INTRO_CUTSCENE_BEATS[Math.min(this.introBeatIndex, INTRO_CUTSCENE_BEATS.length - 1)];
      const t = Math.min(1, this.introBeatElapsed / Math.max(0.5, beat.durationSec));
      const ease = t * t * (3 - 2 * t);
      if (beat.inBedroom) {
        this.introRoom.root.visible = true;
        this.introRoom.characterPivot.position.y = Math.abs(Math.sin(this.elapsed * 2.4)) * 0.03;
        this.introRoom.characterPivot.rotation.y = Math.PI * 0.82 + Math.sin(this.elapsed * 0.9) * 0.16;
        this.camera.position.set(
          beat.camFrom.x + (beat.camTo.x - beat.camFrom.x) * ease,
          beat.camFrom.y + (beat.camTo.y - beat.camFrom.y) * ease,
          beat.camFrom.z + (beat.camTo.z - beat.camFrom.z) * ease
        );
        this.camera.lookAt(beat.lookAt.x, beat.lookAt.y, beat.lookAt.z);
      } else {
        this.introRoom.root.visible = false;
        const from = gridToWorld(beat.camFrom.x, beat.camFrom.z);
        const to = gridToWorld(beat.camTo.x, beat.camTo.z);
        const look = gridToWorld(beat.lookAt.x, beat.lookAt.z);
        this.camera.position.set(
          from.x + (to.x - from.x) * ease,
          beat.camFrom.y + (beat.camTo.y - beat.camFrom.y) * ease,
          from.z + (to.z - from.z) * ease
        );
        this.camera.lookAt(look.x, beat.lookAt.y, look.z);
      }
      return;
    }

    if (this.mode === 'cutscene' && this.activeCutsceneDef) {
      this.activeCutsceneElapsed += dt;
      const anchor = this.activeCutsceneDef.cameraAnchor;
      const rate = expDampFactor(3.4, dt);

      if (anchor === 'player') {
        const sweep = Math.sin(this.activeCutsceneElapsed * 0.25) * 0.85;
        const zoom = Math.min(0.9, this.activeCutsceneElapsed * 0.08);
        let targetCamX = px + 5.4 - zoom * 0.55 + sweep;
        let targetCamY = py + 5.8 - zoom * 0.45;
        let targetCamZ = pz + 6.8 - zoom * 0.65;
        if (this.cameraShake > 0) {
          this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
          const amp = this.cameraShake * 0.42;
          targetCamX += (Math.random() - 0.5) * amp;
          targetCamY += (Math.random() - 0.5) * amp;
        }
        this.camera.position.x += (targetCamX - this.camera.position.x) * rate;
        this.camera.position.y += (targetCamY - this.camera.position.y) * rate;
        this.camera.position.z += (targetCamZ - this.camera.position.z) * rate;
        this.camera.lookAt(px, py + 0.72, pz);

        const targetTilt = this.activeCutsceneTilt ? 0.96 : 0;
        this.scooter.chassisPivot.rotation.z +=
          (targetTilt - this.scooter.chassisPivot.rotation.z) * expDampFactor(6.5, dt);
        if (this.activeCutsceneTilt) {
          this.cutsceneSmokeAccum += dt;
          if (this.cutsceneSmokeAccum >= 0.36) {
            this.cutsceneSmokeAccum = 0;
            this.spawnSmokePuff(px, py + 0.55, pz, 1);
          }
        }
      } else {
        const from = gridToWorld(anchor.gx, anchor.gz);
        const look = gridToWorld(anchor.lookGx, anchor.lookGz);
        const swayX = Math.sin(this.activeCutsceneElapsed * 0.22) * 2.2;
        const targetCamX = from.x + 8.5 + swayX;
        const targetCamY = 8.4;
        const targetCamZ = from.z + 10.5;
        this.camera.position.x += (targetCamX - this.camera.position.x) * rate;
        this.camera.position.y += (targetCamY - this.camera.position.y) * rate;
        this.camera.position.z += (targetCamZ - this.camera.position.z) * rate;
        this.camera.lookAt(look.x, 1.4, look.z);
      }
      return;
    }

    if (this.mode === 'setup') {
      // Front-3/4 showcase framing the entire bike & rider cleanly on the open right side.
      const sway = Math.sin(this.elapsed * 0.42) * 0.3;
      const angle = yaw + 0.56 + sway;
      const dist = 4.45;
      const targetCamX = px + Math.sin(angle) * dist;
      const targetCamY = 2.04;
      const targetCamZ = pz + Math.cos(angle) * dist;
      const rate = expDampFactor(5.2, dt);
      this.camera.position.x += (targetCamX - this.camera.position.x) * rate;
      this.camera.position.y += (targetCamY - this.camera.position.y) * rate;
      this.camera.position.z += (targetCamZ - this.camera.position.z) * rate;
      const camRightX = Math.cos(angle);
      const camRightZ = -Math.sin(angle);
      const vw = this.container.clientWidth || window.innerWidth;
      const shift = vw > 960 ? -0.86 : vw > 680 ? -0.68 : 0;
      this.camera.lookAt(px + camRightX * shift, 0.85, pz + camRightZ * shift);
      return;
    }

    if (this.activeCameraMode === 'fpv') {
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const leftX = Math.cos(yaw);
      const leftZ = -Math.sin(yaw);
      const isPushingFpv = !this.onFoot && this.getPushReason() !== 'none';
      const eyeBack = this.onFoot ? 0.0 : isPushingFpv ? 0.06 : 0.24;
      const sideOffset = isPushingFpv ? 0.44 : 0;
      const walkingNow =
        (this.onFoot &&
          (this.input.up ||
            this.input.down ||
            Math.hypot(this.input.analogX, this.input.analogY) > 0.12)) ||
        (isPushingFpv && Math.abs(this.scooterSpeed) > 0.08);
      const walkBob =
        walkingNow && !this.save.settings.reducedMotion
          ? Math.sin(this.elapsed * (isPushingFpv ? 8.6 : 10)) * 0.036
          : 0;
      const eyeY = py + (this.onFoot ? 1.46 : isPushingFpv ? 1.44 : 1.38) + walkBob;

      let camX = px - fwdX * eyeBack + leftX * sideOffset;
      let camY = eyeY;
      let camZ = pz - fwdZ * eyeBack + leftZ * sideOffset;

      if (this.cameraShake > 0) {
        this.cameraShake = Math.max(0, this.cameraShake - dt * 1.45);
        const amp = this.cameraShake * 0.16;
        camX += (Math.random() - 0.5) * amp;
        camY += (Math.random() - 0.5) * amp;
      }

      this.camera.position.set(camX, camY, camZ);
      const lookYaw = yaw + (this.onFoot ? 0 : this.steerAngle * 0.24) + (isPushingFpv ? -0.05 : 0);
      const pitchOffset = this.onFoot
        ? -0.22
        : isPushingFpv
          ? -0.46
          : -0.62 - this.flyoverPitch * 3.8;
      this.camera.lookAt(
        camX + Math.sin(lookYaw) * 14,
        camY + pitchOffset,
        camZ + Math.cos(lookYaw) * 14
      );
      return;
    }

    const lead = this.onFoot ? 0.6 : Math.min(2.2, Math.abs(this.scooterSpeed) * 0.35);
    const lookX = px + Math.sin(yaw) * lead;
    const lookZ = pz + Math.cos(yaw) * lead;

    const targetCamX = lookX + 9.2;
    const targetCamY = (this.onFoot ? 11.4 : 13.4) + py * 0.85;
    const targetCamZ = lookZ + 12.6;

    const followRate = expDampFactor(5.2, dt);
    this.camera.position.x += (targetCamX - this.camera.position.x) * followRate;
    this.camera.position.y += (targetCamY - this.camera.position.y) * followRate;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * followRate;

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.35);
      const amp = this.cameraShake * 0.45;
      this.camera.position.x += (Math.random() - 0.5) * amp;
      this.camera.position.y += (Math.random() - 0.5) * amp;
    }

    this.camera.lookAt(lookX, 0.8 + py, lookZ);
  }

  private updateChunksAndOcclusion(dt: number, px: number, pz: number): void {
    this.camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    let visibleChunks = 0;
    let culledChunks = 0;
    let lod0Chunks = 0;
    let lod1Chunks = 0;
    let lod2Chunks = 0;
    const wind = this.weather.state.windStrength;
    const shadowsAllowed = this.save.settings.quality !== 'ringan';
    const maxChunkDistSq = this.activeCameraMode === 'fpv' ? 58 * 58 : 54 * 54;

    const canOcclude =
      this.activeCameraMode === 'iso' &&
      this.mode !== 'title' &&
      this.mode !== 'setup' &&
      this.mode !== 'intro';
    const playerWaistY = this.playerElevation + 0.55;
    const playerHeadY = this.playerElevation + 1.55;

    // Precompute two occlusion rays (waist & head) so roof overhangs and tall corners ALWAYS fade cleanly.
    this.tmpTargetPos.set(px, playerWaistY, pz);
    this.tmpRay.origin.copy(this.camera.position);
    this.tmpRay.direction.subVectors(this.tmpTargetPos, this.camera.position);
    const camToWaistDist = this.tmpRay.direction.length();
    if (camToWaistDist > 0.01) this.tmpRay.direction.divideScalar(camToWaistDist);

    const headRayDirX = px - this.camera.position.x;
    const headRayDirY = playerHeadY - this.camera.position.y;
    const headRayDirZ = pz - this.camera.position.z;
    const camToHeadDist = Math.hypot(headRayDirX, headRayDirY, headRayDirZ);
    const headRay = new THREE.Ray(
      this.camera.position,
      new THREE.Vector3(
        headRayDirX / Math.max(0.01, camToHeadDist),
        headRayDirY / Math.max(0.01, camToHeadDist),
        headRayDirZ / Math.max(0.01, camToHeadDist)
      )
    );

    // Gently fade overhead power wires in ISO view so they stay realistic without cutting focus over roads.
    if (this.world.wireNetworkMesh) {
      const wireMat = this.world.wireNetworkMesh.material as THREE.MeshBasicMaterial;
      const targetWireOp = this.activeCameraMode === 'fpv' ? 0.76 : 0.34;
      wireMat.opacity += (targetWireOp - wireMat.opacity) * expDampFactor(6, dt);
    }

    for (const chunk of this.world.chunks) {
      const chunkCx = (chunk.bounds.min.x + chunk.bounds.max.x) * 0.5;
      const chunkCz = (chunk.bounds.min.z + chunk.bounds.max.z) * 0.5;
      const chunkDistSq = (chunkCx - px) * (chunkCx - px) + (chunkCz - pz) * (chunkCz - pz);
      const inView = chunkDistSq <= maxChunkDistSq && this.frustum.intersectsBox(chunk.bounds);
      chunk.group.visible = inView;
      if (!inView) {
        culledChunks++;
        continue;
      }
      visibleChunks++;

      const chunkLod = chunkDistSq < 26 * 26 ? 0 : chunkDistSq < 40 * 40 ? 1 : 2;
      if (chunkLod === 0) lod0Chunks++;
      else if (chunkLod === 1) lod1Chunks++;
      else lod2Chunks++;

      const castChunkShadows = shadowsAllowed && chunkLod === 0;

      if (chunkLod < 2) {
        for (const tree of chunk.trees) {
          const sway = Math.sin(this.elapsed * (1.8 + wind) + tree.phase) * 0.055 * wind;
          tree.canopyPivot.rotation.z = sway;
          tree.canopyPivot.rotation.x = Math.cos(this.elapsed * 1.5 + tree.phase) * 0.03 * wind;
        }
        for (const line of chunk.clotheslines) {
          line.clotheslinePivot.rotation.x =
            Math.sin(this.elapsed * (2.6 + wind * 1.4) + line.phase) * 0.24 * wind;
        }
      }

      for (const f of chunk.fadeables) {
        // Hierarchical per-building frustum culling on outer chunks + distance shadow-caster culling.
        if (chunkLod > 0) {
          f.mesh.visible = this.frustum.intersectsBox(f.bounds);
          if (!f.mesh.visible) continue;
        } else {
          f.mesh.visible = true;
        }
        f.mesh.castShadow = castChunkShadows;

        let occluded = false;
        if (canOcclude && chunkLod <= 1) {
          this.tmpExpandedBox.copy(f.bounds).expandByScalar(1.05);
          const hitWaist = this.tmpRay.intersectBox(this.tmpExpandedBox, this.tmpRayHit);
          if (hitWaist) {
            const hitDist = this.camera.position.distanceTo(this.tmpRayHit);
            if (hitDist < camToWaistDist - 0.12) occluded = true;
          }
          if (!occluded) {
            const hitHead = headRay.intersectBox(this.tmpExpandedBox, this.tmpRayHit);
            if (hitHead) {
              const hitDist = this.camera.position.distanceTo(this.tmpRayHit);
              if (hitDist < camToHeadDist - 0.12) occluded = true;
            }
          }
          // Also fade overhead canopies/awnings directly above the courier!
          if (
            !occluded &&
            f.bounds.max.y >= playerHeadY + 0.3 &&
            px >= f.bounds.min.x - 1.1 &&
            px <= f.bounds.max.x + 1.1 &&
            pz >= f.bounds.min.z - 1.6 &&
            pz <= f.bounds.max.z + 1.1
          ) {
            occluded = true;
          }
          if (!occluded && this.onFoot) {
            const sx = this.scooterPos.x;
            const sz = this.scooterPos.z;
            if (
              sx > f.bounds.min.x - 1.5 &&
              sx < f.bounds.max.x + 1.5 &&
              sz > f.bounds.min.z - 2.8 &&
              sz < f.bounds.min.z + 0.8
            ) {
              occluded = true;
            }
          }
        }

        // Hysteresis hold prevents corner flicker WITHOUT mutating shared cutaway material opacity!
        const prevHold = f.fadeAlpha ?? 0;
        const nextHold = occluded ? 0.16 : Math.max(0, prevHold - dt);
        f.fadeAlpha = nextHold;
        const shouldUseCutaway = occluded || nextHold > 0;
        if (shouldUseCutaway !== f.isFaded) {
          f.isFaded = shouldUseCutaway;
          f.mesh.material = shouldUseCutaway
            ? f.cutawayMaterials.length === 1
              ? f.cutawayMaterials[0]
              : f.cutawayMaterials
            : f.opaqueMaterials.length === 1
              ? f.opaqueMaterials[0]
              : f.opaqueMaterials;
        }
      }
    }
    this.lod0Chunks = lod0Chunks;
    this.lod1Chunks = lod1Chunks;
    this.lod2Chunks = lod2Chunks;

    for (const staticNpc of [this.world.bengkelMechanic, this.world.ibuKontrakan]) {
      if (staticNpc.root.parent?.visible) {
        const mPos = staticNpc.root.position;
        const dist = Math.hypot(px - mPos.x, pz - mPos.z);
        let yaw = Math.sin(this.elapsed * 0.75 + mPos.x) * 0.25;
        if (dist < 10) {
          yaw = Math.atan2(px - mPos.x, pz - mPos.z) - staticNpc.root.rotation.y;
          while (yaw > Math.PI) yaw -= Math.PI * 2;
          while (yaw < -Math.PI) yaw += Math.PI * 2;
        }
        // Friendly subtle wave when player comes near + warm relaxed idle sway!
        const wantRightX = dist < 8.5 ? -2.05 : Math.sin(this.elapsed * 1.9 + mPos.x) * 0.08;
        const wantRightZ = dist < 8.5 ? Math.sin(this.elapsed * 7.2) * 0.32 : -0.06;
        staticNpc.rightArmPivot.rotation.x += (wantRightX - staticNpc.rightArmPivot.rotation.x) * Math.min(1, dt * 8);
        staticNpc.rightArmPivot.rotation.z += (wantRightZ - staticNpc.rightArmPivot.rotation.z) * Math.min(1, dt * 8);
        staticNpc.leftArmPivot.rotation.x = Math.sin(this.elapsed * 1.6 + mPos.z) * 0.06;
        staticNpc.torsoPivot.rotation.z = Math.sin(this.elapsed * 1.1 + mPos.x) * 0.032;
        staticNpc.bodyPivot.position.y = Math.sin(this.elapsed * 2.2 + mPos.x) * 0.012;
        staticNpc.expression.update(dt, this.elapsed, yaw);
      }
    }
    this.world.updateLivingShopActors(
      dt,
      this.elapsed,
      px,
      pz,
      this.currentHour,
      this.save.dayIndex >= 5
    );

    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      if (pt.buoyant) {
        pt.vy += 0.35 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        const p = pt.life / pt.maxLife;
        const s = (1.1 + p * 0.9) * (1 - p * 0.85);
        pt.mesh.scale.set(s, s, s);
      } else {
        pt.vy -= 9.2 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y = Math.max(0.06, pt.mesh.position.y + pt.vy * dt);
        pt.mesh.position.z += pt.vz * dt;
        const s = 1 - pt.life / pt.maxLife;
        pt.mesh.scale.set(s, s, s);
      }
    }

    if (this.hornWaveAge < 0.45) {
      this.hornWaveAge += dt;
      const p = this.hornWaveAge / 0.45;
      this.hornWaveMesh.visible = true;
      const sc = 1 + p * 6.5;
      this.hornWaveMesh.scale.set(sc, sc, 1);
      (this.hornWaveMesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.72;
    } else {
      this.hornWaveMesh.visible = false;
    }

    this.visibleCount = visibleChunks;
    this.culledCount = culledChunks;
  }

  private projectFacilityPrompt(fac: FacilitySpot | null): FacilityPromptView | null {
    if (!fac || fac.type === 'school') return null;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.tmpVec.set(fac.x, 2.55, fac.z).project(this.camera);
    let sx = (this.tmpVec.x * 0.5 + 0.5) * w;
    let sy = (-this.tmpVec.y * 0.5 + 0.5) * h;
    if (this.tmpVec.z > 1) {
      sx = w * 0.5;
      sy = h * 0.62;
    }
    const padX = Math.min(138, Math.max(115, w * 0.34));
    const clampedX = Math.max(padX, Math.min(w - padX, sx));
    const clampedY = Math.max(150, Math.min(h - 170, sy));

    let actionLabel = `Buka ${fac.name}`;
    let priceHint = '';
    let keyHint = 'G';
    let tone: FacilityPromptView['tone'] = 'food';

    if (fac.type === 'vendor_stall') {
      actionLabel = `Beli ${fac.name}`;
      priceHint = fac.vendorMenu ? `Rp${Math.round(fac.vendorMenu.cost / 1000)}rb` : 'Jajan';
      tone = 'food';
    } else if (fac.type === 'warung') {
      actionLabel = 'Makan di Warung Bu Tati';
      priceHint = 'Mulai Rp12rb';
      tone = 'food';
    } else if (fac.type === 'warkop') {
      actionLabel = `Ngopi di ${fac.name}`;
      priceHint = 'Rp4rb';
      tone = 'food';
    } else if (fac.type === 'minimarket') {
      actionLabel = `Belanja di ${fac.name}`;
      priceHint = 'Minuman & Snack';
      tone = 'shop';
    } else if (fac.type === 'terminal') {
      actionLabel = 'Kios & Peron Terminal Bus';
      priceHint = 'Kopi & Ngetem Order';
      tone = 'shop';
    } else if (fac.type === 'material') {
      actionLabel = 'Kasir TB. Sinar Bangunan';
      priceHint = 'Kunci Darurat & Proyek';
      tone = 'service';
    } else if (fac.type === 'clinic') {
      actionLabel = 'Klinik & Apotek Sinar 24J';
      priceHint = 'Vitamin Rp7rb';
      tone = 'shop';
    } else if (fac.type === 'spbu') {
      actionLabel = 'Isi Bensin SPBU';
      priceHint = 'Mulai Rp8rb';
      tone = 'fuel';
    } else if (fac.type === 'eceran') {
      actionLabel = 'Beli Bensin Eceran';
      priceHint = 'Rp9rb Instan';
      tone = 'fuel';
    } else if (fac.type === 'bengkel') {
      actionLabel = 'Servis & Upgrade Motor';
      priceHint = 'Bengkel Kang Ujang';
      keyHint = 'B';
      tone = 'service';
    } else if (fac.type === 'home') {
      actionLabel = 'Masuk Kontrakan RT 04';
      priceHint = 'Catatan & Tidur';
      keyHint = 'H';
      tone = 'home';
    } else if (fac.type === 'mushola') {
      actionLabel = `Rehat di ${fac.name}`;
      priceHint = 'Gratis +18% Stamina';
      tone = 'home';
    } else if (fac.type === 'taman') {
      actionLabel = `Duduk Santai di ${fac.name}`;
      priceHint = 'Gratis +15% Stamina';
      tone = 'home';
    } else if (fac.type === 'pos_ronda') {
      actionLabel = 'Ngobrol dengan Hansip';
      priceHint = 'Info Keamanan';
      tone = 'home';
    }

    return {
      id: fac.id,
      name: fac.name,
      actionLabel,
      priceHint,
      keyHint,
      tone,
      screenX: clampedX,
      screenY: clampedY,
    };
  }

  // Selective, non-cluttered speech bubbles: max 1 ambient whisper when moving slowly; urgent alerts always pass!
  private collectProjectedBubbles(): SpeechBubbleView[] {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    const playerMovingFast = !this.onFoot && Math.abs(this.scooterSpeed) > 2.45;
    const bubbles = this.projectedBubblesBuf;
    bubbles.length = 0;

    const projectItem = (
      id: string,
      speaker: string,
      text: string,
      tone: SpeechBubbleView['tone'],
      priority: number,
      wx: number,
      wy: number,
      wz: number
    ) => {
      if (priority <= 1 && playerMovingFast) return;
      const maxDist = priority >= 3 ? 9.5 : priority === 2 ? 6.2 : 4.6;
      if (Math.hypot(wx - px, wz - pz) > maxDist) return;
      this.tmpVec.set(wx, wy, wz).project(this.camera);
      if (this.tmpVec.z > 1) return;
      const sx = (this.tmpVec.x * 0.5 + 0.5) * w;
      const sy = (-this.tmpVec.y * 0.5 + 0.5) * h;
      if (sx <= 12 || sx >= w - 12 || sy <= 24 || sy >= h - 24) return;
      const padX = Math.min(96, Math.max(76, w * 0.22));
      const clampedX = Math.max(padX, Math.min(w - padX, sx));
      const clampedY = Math.max(132, Math.min(h - 140, sy));
      bubbles.push({
        id,
        speaker,
        text,
        tone,
        priority,
        screenX: clampedX,
        screenY: clampedY,
        visible: true,
      });
    };

    for (const s of this.living.activeSpeeches) {
      projectItem(
        s.id,
        s.speaker,
        s.text,
        s.tone,
        s.priority,
        s.worldPos.x,
        s.worldPos.y,
        s.worldPos.z
      );
    }
    if (this.spotSpeech && this.spotSpeech.ttl > 0) {
      projectItem(
        'spot_drama',
        this.spotSpeech.speaker,
        this.spotSpeech.text,
        this.spotSpeech.tone,
        this.spotSpeech.priority,
        this.spotSpeech.x,
        1.95,
        this.spotSpeech.z
      );
    }
    bubbles.sort((a, b) => b.priority - a.priority);
    const maxVisible = bubbles.length > 1 && bubbles[1].priority >= 3 ? 2 : 1;
    if (bubbles.length > maxVisible) bubbles.length = maxVisible;
    return bubbles;
  }

  private loop = (now: number): void => {
    this.animId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) / 1000));
    this.lastFrameTs = now;
    const instFps = 1 / rawDt;
    this.fpsSmooth = this.fpsSmooth * 0.92 + instFps * 0.08;

    const isPlaying = this.mode === 'playing';
    const isFrontScreen =
      this.mode === 'title' ||
      this.mode === 'setup' ||
      this.mode === 'intro' ||
      this.mode === 'cutscene';
    const dt = isPlaying ? rawDt : isFrontScreen ? rawDt * 0.6 : 0;
    this.elapsed += dt;

    if (this.mode === 'intro') {
      const beat = INTRO_CUTSCENE_BEATS[this.introBeatIndex];
      this.introBeatElapsed += rawDt;
      if (beat && this.introBeatElapsed >= beat.durationSec) {
        this.advanceIntroBeat();
      }
    }

    if (isPlaying) {
      if (this.shiftEndGraceTimer > 0) {
        this.shiftEndGraceTimer = Math.max(0, this.shiftEndGraceTimer - dt);
        if (this.shiftEndGraceTimer <= 0) {
          const boundary = this.pendingShiftBoundary;
          this.pendingShiftBoundary = 'none';
          if (boundary === 'rest_22') {
            this.restAdvisoryShown = true;
            this.currentHour = SHIFT_REST_HOUR;
            this.mode = 'overtime';
            this.onRestAdvisory();
          } else if (boundary === 'midnight_24') {
            this.currentHour = SHIFT_HARD_END_HOUR;
            this.concludeShift('midnight_24');
          }
        }
      } else {
        this.currentHour += SHIFT_HOURS_PER_REAL_SEC * dt;
        if (this.currentHour >= SHIFT_REST_HOUR && !this.restAdvisoryShown) {
          this.currentHour = SHIFT_REST_HOUR;
          if (this.activeOrder) {
            // Let the courier finish the active order without mid-road interruption!
            if (this.pendingShiftBoundary !== 'rest_22') {
              this.pendingShiftBoundary = 'rest_22';
              this.pendingOffer = null;
              this.showBanner(
                'Sudah pukul 22:00! Selesaikan orderan ini dulu, setelah itu baru pilih pulang atau lembur.',
                'warning',
                4.2
              );
            }
          } else {
            this.restAdvisoryShown = true;
            this.pendingOffer = null;
            this.mode = 'overtime';
            this.onRestAdvisory();
          }
        } else if (this.currentHour >= SHIFT_HARD_END_HOUR) {
          if (this.activeOrder) {
            // Grace finish: hold clock at 23:59 until the final delivery/passenger/story quest is done!
            this.currentHour = 23.99;
            if (this.pendingShiftBoundary !== 'midnight_24') {
              this.pendingShiftBoundary = 'midnight_24';
              this.pendingOffer = null;
              this.showBanner(
                'Shift lembur sudah 24:00! Selesaikan orderan terakhir ini dulu sebelum pulang ke kontrakan.',
                'warning',
                4.5
              );
            }
          } else {
            this.currentHour = SHIFT_HARD_END_HOUR;
            this.concludeShift('midnight_24');
          }
        }
      }
    }

    const dayProgress = Math.max(
      0,
      Math.min(1, (this.currentHour - SHIFT_START_HOUR) / (SHIFT_HARD_END_HOUR - SHIFT_START_HOUR))
    );
    const currentHour =
      this.mode === 'title' || this.mode === 'setup' || this.mode === 'intro'
        ? 11.5
        : this.currentHour;

    if (isPlaying) {
      this.orderDemand = this.computeOrderDemand(currentHour);
    }

    let inFlood = this.lastInFlood;
    let sheltered = this.lastSheltered;
    if (isPlaying) {
      // Deterministic 60Hz fixed physics accumulator + render interpolation for silky 120/144Hz motion.
      this.physicsAccum = Math.min(this.physicsAccum + dt, BandungCourierEngine.FIXED_PHYSICS_DT * 4);
      let substeps = 0;
      while (this.physicsAccum >= BandungCourierEngine.FIXED_PHYSICS_DT && substeps < 4) {
        this.prevScooterPos.copy(this.scooterPos);
        this.prevFootPos.copy(this.footPos);
        const pState = this.updatePlayer(BandungCourierEngine.FIXED_PHYSICS_DT);
        inFlood = pState.inFlood;
        sheltered = pState.sheltered;
        this.lastInFlood = inFlood;
        this.lastSheltered = sheltered;
        this.physicsAccum -= BandungCourierEngine.FIXED_PHYSICS_DT;
        substeps++;
      }
      const alpha = this.physicsAccum / BandungCourierEngine.FIXED_PHYSICS_DT;
      if (this.prevScooterPos.lengthSq() > 0 && this.scooterPos.distanceToSquared(this.prevScooterPos) < 9) {
        this.scooter.root.position.lerpVectors(this.prevScooterPos, this.scooterPos, alpha);
      }
      if (this.onFoot && this.prevFootPos.lengthSq() > 0 && this.footPos.distanceToSquared(this.prevFootPos) < 9) {
        this.onFootRig.root.position.lerpVectors(this.prevFootPos, this.footPos, alpha);
      }

      const pxNow = this.onFoot ? this.footPos.x : this.scooterPos.x;
      const pzNow = this.onFoot ? this.footPos.z : this.scooterPos.z;
      this.updateSpbuQueue(dt, pxNow, pzNow);

      // Delayed Road Plot Twist trigger: guaranteed organic road incident after short random delay!
      if (!this.debtRecoveryChecked && !this.save.story.pendingTwist) {
        this.ensurePendingTwistIfDebtCleared(true);
      }
      const twistImminent = Boolean(
        this.save.story.pendingTwist &&
          this.save.story.pendingTwist.remainingSec <= 0 &&
          this.save.story.pendingTwist.remainingDeliveries <= 0
      );
      if (this.save.story.pendingTwist && !this.onFoot && !this.onFlyover) {
        const tickRate = Math.abs(this.scooterSpeed) > 0.6 ? 1.0 : 0.45;
        this.save.story.pendingTwist.remainingSec = Math.max(
          0,
          this.save.story.pendingTwist.remainingSec - dt * tickRate
        );
        const readyToFire =
          this.save.story.pendingTwist.remainingSec <= 0 &&
          this.save.story.pendingTwist.remainingDeliveries <= 0 &&
          Math.abs(this.scooterSpeed) > 0.85 &&
          !this.activeOrder &&
          !this.parkingPrompt &&
          this.pendingShiftBoundary === 'none' &&
          this.shiftEndGraceTimer <= 0;
        if (readyToFire) {
          const twistId = this.save.story.pendingTwist.twistId;
          this.save.story.pendingTwist = null;
          this.pendingOffer = null;
          persistSaveData(this.save);
          const twist =
            PLOT_TWIST_DECK.find((t) => t.id === twistId) ?? selectDelayedRoadTwist(this.save);
          this.triggerTwistCutscene(twist);
        }
      }

      if (this.parkingPrompt) {
        this.parkingPrompt.expiresIn -= dt;
        if (this.parkingPrompt.expiresIn <= 0) {
          this.respondParkingPrompt(false);
        }
      }

      if (this.pendingOffer) {
        this.pendingOffer.expiresIn -= dt;
        if (this.pendingOffer.expiresIn <= 0) {
          this.pendingOffer = null;
          this.scheduleNextOfferDelay();
        }
      } else if (this.activeOrder && this.activeOrder.stage === 'deliver') {
        this.activeOrder.timeLeft = Math.max(0, this.activeOrder.timeLeft - dt);
        if (this.activeOrder.timeLeft <= 0 && !this.activeOrder.isLate && this.activeOrder.orderType !== 'ghost_ojek') {
          this.activeOrder.isLate = true;
          this.targetRingMat.color.set('#d95043');
          this.targetPillarMat.color.set('#d95043');
          if (this.activeSpotNpc && !this.activeSpotNpc.angryTriggered) {
            this.activeSpotNpc.angryTriggered = true;
            this.activeSpotNpc.rig.expression.setBaseState('angry');
            const pool = ANGRY_LINES[this.activeOrder.packageType];
            this.spotSpeech = {
              speaker: this.activeOrder.customerName,
              text: pool[Math.floor(Math.random() * pool.length)],
              tone: 'angry',
              priority: 3,
              x: this.activeOrder.x,
              z: this.activeOrder.z,
              ttl: 6.5,
            };
            this.audio.playAngryGrumble();
            this.showBanner('Waktu habis! Customer mulai marah, segera antar!', 'danger', 3.4);
          }
        }
      } else if (
        !this.activeOrder &&
        !this.onFoot &&
        !twistImminent &&
        this.pendingShiftBoundary === 'none' &&
        this.shiftEndGraceTimer <= 0
      ) {
        const atWarkop = this.isNearFacilityType('warkop') || this.isNearFacilityType('warung');
        const waitRate = atWarkop ? 2.1 : 1.0;
        this.pendingOrderDelay -= dt * waitRate;
        if (this.pendingOrderDelay <= 0) {
          this.orderDemand = this.computeOrderDemand(currentHour);
          this.generateOrderOffer();
        }
      }
    }

    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= rawDt;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }
    if (this.spotSpeech) {
      this.spotSpeech.ttl -= dt;
      if (this.spotSpeech.ttl <= 0) this.spotSpeech = null;
    }

    const px = this.onFoot ? this.footPos.x : this.scooterPos.x;
    const pz = this.onFoot ? this.footPos.z : this.scooterPos.z;
    let viewFocusX = px;
    let viewFocusZ = pz;
    if (
      this.mode === 'cutscene' &&
      this.activeCutsceneDef &&
      this.activeCutsceneDef.cameraAnchor !== 'player'
    ) {
      const lookPt = gridToWorld(
        this.activeCutsceneDef.cameraAnchor.lookGx,
        this.activeCutsceneDef.cameraAnchor.lookGz
      );
      viewFocusX = lookPt.x;
      viewFocusZ = lookPt.z;
    }

    this.updateCamera(rawDt);
    this.updateChunksAndOcclusion(dt, viewFocusX, viewFocusZ);

    const cutsceneWeatherOverride =
      this.mode === 'cutscene' && this.activeCutsceneDef
        ? this.activeCutsceneDef.mood === 'rain'
          ? 'sore_hujan'
          : this.activeCutsceneDef.mood === 'sunset'
            ? 'senja'
            : this.activeCutsceneDef.mood === 'night'
              ? 'malam'
              : null
        : null;
    const fixedMode =
      this.mode === 'title'
        ? 'senja'
        : this.mode === 'setup'
          ? 'siang'
          : cutsceneWeatherOverride ?? this.save.settings.fixedWeather;
    this.weather.update(
      rawDt,
      currentHour,
      fixedMode,
      viewFocusX,
      viewFocusZ,
      this.scene,
      this.isoFog,
      this.fpvFog,
      this.sunLight,
      this.hemiLight,
      this.world,
      this.mats,
      this.activeCameraMode === 'fpv',
      this.bakedLighting?.uniforms
    );
    const ghostRiding = Boolean(
      this.activeOrder?.orderType === 'ghost_ojek' && this.activeOrder.passengerBoarded
    );
    if (ghostRiding) {
      this.isoFog.density = Math.max(this.isoFog.density, 0.024);
      this.fpvFog.near = Math.min(this.fpvFog.near, 9.0);
      this.fpvFog.far = Math.min(this.fpvFog.far, 28.0);
    }

    if (isPlaying) {
      this.aiDirector.maybeRefreshCityLife({
        hour: currentHour,
        weatherLabel: WEATHER_LABELS[this.weather.state.phase],
        activeJam: this.activeJam ? this.activeJam.corridorName : null,
      });
    }

    const pushingActiveNow = !this.onFoot && this.getPushReason() !== 'none';
    this.scooter.setDuskGlow(pushingActiveNow ? this.weather.state.duskGlow * 0.22 : this.weather.state.duskGlow);
    this.world.updateTrafficLights(this.elapsed);
    this.world.updateScheduledVendors(currentHour, this.elapsed, this.weather.state.duskGlow, px, pz);
    for (let i = 0; i < this.world.scheduledVendors.length; i++) {
      this.vendorSteamSources[i].active = this.world.scheduledVendors[i].active;
    }
    const steamStrength = Math.max(this.weather.state.duskGlow, this.weather.state.rainIntensity);
    this.effectPools.emitVendorSteam(dt, this.vendorSteamSources, px, pz, steamStrength);
    this.effectPools.update(dt);

    const buildDone = this.world.updateConstructionSites(
      isPlaying ? dt : 0,
      this.elapsed,
      this.weather.state.duskGlow,
      px,
      pz
    );
    if (isPlaying && buildDone) {
      this.spawnBurst(buildDone.x, 3.2, buildDone.z, '#f2b149', 16);
      this.audio.playPickupChime();
      this.showBanner(
        `Gedung baru "${buildDone.completedName}" di ${buildDone.completedDistrict} selesai dibangun! Proyek baru dimulai di ${buildDone.nextDistrict}.`,
        'success',
        4.6
      );
    }

    const roadworkDone = this.world.updateRoadworkSites(
      isPlaying ? dt : 0,
      this.elapsed,
      this.weather.state.duskGlow,
      px,
      pz
    );
    if (isPlaying && roadworkDone) {
      this.spawnBurst(roadworkDone.x, 1.5, roadworkDone.z, '#f2b149', 12);
      this.audio.playPickupChime();
      this.showBanner(
        `Perbaikan jalan di ${roadworkDone.completedRoad} selesai! Proyek pindah ke ${roadworkDone.nextRoad}.`,
        'success',
        4.4
      );
    }

    if (isPlaying) {
      this.liveSaveAccum += rawDt;
      if (this.liveSaveAccum >= 3.5) {
        this.liveSaveAccum = 0;
        this.persistLiveSessionNow(true);
      }
    }

    const isWeekend = this.save.dayIndex >= 5;
    // Always keep activePlayerBox synced around the player so walking NPCs smoothly route around stationary scooter/courier!
    const pHalfX = this.onFoot ? 0.36 : 0.56;
    const pHalfZ = this.onFoot ? 0.36 : 0.72;
    this.activePlayerBox.minX = px - pHalfX;
    this.activePlayerBox.maxX = px + pHalfX;
    this.activePlayerBox.minZ = pz - pHalfZ;
    this.activePlayerBox.maxZ = pz + pHalfZ;
    this.activePlayerBox.solid = isPlaying && this.playerElevation < 0.85;

    const livingRes = this.living.update(dt, this.elapsed, {
      playerX: px,
      playerZ: pz,
      playerSpeed: Math.abs(this.scooterSpeed),
      playerElevation: this.playerElevation,
      activePlayerBox: this.activePlayerBox.solid ? this.activePlayerBox : null,
      parkedPlayerBox: this.parkedPlayerBox.solid ? this.parkedPlayerBox : null,
      currentHour,
      spbuQueueCount: this.spbuQueue.queueCount,
      spbuRefueling: this.spbuQueue.isRefueling,
      isWeekend,
      allowAngkotNgetem: currentHour >= 10.5,
      isLateNight: this.weather.state.isLateNight,
      rainIntensity: this.weather.state.rainIntensity,
      activeRoadwork: this.world.getActiveRoadwork(),
      duskGlow: this.weather.state.duskGlow,
      trafficLights: this.world.trafficLights,
      safeHavens: this.world.safeHavens,
      frustum: this.frustum,
      audio: this.audio,
    });
    if (isPlaying) {
      this.dynamicColliderHash.rebuild(this.living.dynamicColliders);
    }
    this.lastDynamicLod.lod0 = livingRes.lod0Count;
    this.lastDynamicLod.lod1 = livingRes.lod1Count;
    this.lastDynamicLod.lod2 = livingRes.lod2Count;
    this.lastNightThreat = ghostRiding ? 'hantu' : livingRes.nightThreat;
    this.activeJam = livingRes.activeJam;

    if (isPlaying && livingRes.jamNotification) {
      this.showBanner(livingRes.jamNotification.text, livingRes.jamNotification.tone, 3.6);
    }

    if (
      isPlaying &&
      livingRes.stolenByRivalName &&
      this.activeOrder &&
      this.activeOrder.stage === 'pickup'
    ) {
      this.audio.playRivalSteal();
      this.showBanner(`Keduluan! Order direbut ${livingRes.stolenByRivalName}.`, 'warning', 3.4);
      this.clearSpotNpc();
      this.activeOrder = null;
      if (!this.handlePostOrderShiftBoundary()) {
        this.scheduleNextOfferDelay();
      }
    }

    if (isPlaying && livingRes.begalCaught) {
      const stolen = Math.min(this.save.cash, 10000);
      this.save.cash -= stolen;
      persistSaveData(this.save);
      this.crashTimer = 1.25;
      this.knockdownInvulnTimer = 2.5;
      this.scooterSpeed = 0;
      this.cameraShake = this.save.settings.reducedMotion ? 0 : 0.48;
      this.scooter.expression.triggerState('surprised', 2.4);
      this.audio.playCrash();
      this.showBanner(`Kena begal! Saldo hilang ${formatRupiah(stolen)}. Lari ke area terang!`, 'danger', 4.0);
    } else if (isPlaying && livingRes.begalEscaped) {
      this.save.cash += 5000;
      persistSaveData(this.save);
      this.audio.playPickupChime();
      this.showBanner('Berhasil lolos dari kejaran begal! Bonus aman +Rp5.000.', 'success', 3.2);
    }

    if (isPlaying && livingRes.ghostSpookedName) {
      this.spookBoostTimer = 3.2;
      this.scooter.expression.triggerState('surprised', 2.8);
      this.onFootRig.expression.triggerState('surprised', 2.8);
      this.cameraShake = this.save.settings.reducedMotion ? 0 : 0.25;
      this.showBanner(`Astagfirullah! Ketemu ${livingRes.ghostSpookedName}! Tarik gas!`, 'spooky', 3.5);
    }

    if (this.activeSpotNpc) {
      const npc = this.activeSpotNpc;
      const dx = px - npc.spot.x;
      const dz = pz - npc.spot.z;
      let yaw = Math.atan2(dx, dz) - npc.rig.root.rotation.y;
      while (yaw > Math.PI) yaw -= Math.PI * 2;
      while (yaw < -Math.PI) yaw += Math.PI * 2;
      if (!npc.isGhost) npc.rig.expression.update(dt, this.elapsed, yaw);
      if (!npc.isMerchant && this.activeOrder?.isLate) {
        npc.rig.bodyPivot.position.y = Math.abs(Math.sin(this.elapsed * 9.5)) * 0.28;
      } else {
        npc.rig.bodyPivot.position.y = 0;
        npc.rig.rightArmPivot.rotation.x = Math.sin(this.elapsed * 4.5) * 0.28 - 0.55;
      }
      if (npc.rig.umbrellaPivot) {
        const showUmb = this.weather.state.rainIntensity > 0.14;
        const sc = showUmb ? 1 : 0.001;
        npc.rig.umbrellaPivot.scale.set(sc, sc, sc);
        npc.rig.umbrellaPivot.visible = showUmb;
      }
    }

    // Order Guide Arrow (follows real Google Maps A* street route turns instead of pointing through buildings!).
    if (isPlaying && (this.activeOrder || this.onFoot)) {
      const isPickup = this.activeOrder?.stage === 'pickup';
      const isOjek = this.activeOrder && isPassengerOrder(this.activeOrder.orderType);
      const rawTargetX = this.activeOrder
        ? isPickup
          ? this.activeOrder.pickupX
          : this.activeOrder.x
        : this.scooterPos.x;
      const rawTargetZ = this.activeOrder
        ? isPickup
          ? this.activeOrder.pickupZ
          : this.activeOrder.z
        : this.scooterPos.z;
      const targetX =
        this.activeOrder && this.lastGpsNav?.nextSteerX !== null && this.lastGpsNav?.nextSteerX !== undefined
          ? this.lastGpsNav.nextSteerX
          : rawTargetX;
      const targetZ =
        this.activeOrder && this.lastGpsNav?.nextSteerZ !== null && this.lastGpsNav?.nextSteerZ !== undefined
          ? this.lastGpsNav.nextSteerZ
          : rawTargetZ;
      const hex = isOjek ? '#4cb5ff' : isPickup ? '#f2b149' : '#43c985';
      this.guideArrowMat.color.set(hex);
      this.guideArrowMat.emissive.set(hex);
      this.guideArrow.visible = true;
      if (this.activeCameraMode === 'fpv') {
        const yawNow = this.onFoot ? this.footYaw : this.scooterYaw;
        this.guideArrow.scale.setScalar(0.42);
        this.guideArrow.position.set(
          px + Math.sin(yawNow) * 3.2,
          this.playerElevation + 1.92 + Math.sin(this.elapsed * 5) * 0.04,
          pz + Math.cos(yawNow) * 3.2
        );
      } else {
        this.guideArrow.scale.setScalar(1.0);
        this.guideArrow.position.set(
          px,
          this.playerElevation + 2.38 + Math.sin(this.elapsed * 5) * 0.12,
          pz
        );
      }
      this.guideArrow.rotation.y = Math.atan2(targetX - px, targetZ - pz);
    } else {
      this.guideArrow.visible = false;
    }

    // Fase 8 Auto-Kompas Darurat 3D arrow (critical fuel < 15% or motor < 25%).
    const emergencyCompass = isPlaying ? this.getEmergencyCompassTarget(px, pz) : null;
    if (emergencyCompass && this.activeCameraMode === 'iso') {
      const col =
        emergencyCompass.kind === 'pin'
          ? '#38bdf8'
          : emergencyCompass.kind === 'fuel'
            ? '#ff594d'
            : '#f2b149';
      this.emergencyArrowMat.color.set(col);
      this.emergencyArrowMat.emissive.set(col);
      this.emergencyArrow.visible = true;
      this.emergencyArrow.position.set(px, this.playerElevation + 0.45, pz);
      this.emergencyArrow.rotation.y = Math.atan2(
        emergencyCompass.x - px,
        emergencyCompass.z - pz
      );
    } else {
      this.emergencyArrow.visible = false;
    }

    const zone = getZoneAtWorld(px, pz);
    const arteryTrafficBoost = zone === 'barat' ? 0.2 : zone === 'pusat' ? 0.08 : 0;
    const totalTrafficAudio = Math.min(1, livingRes.nearbyTrafficIntensity + arteryTrafficBoost);
    const maxSpeed = SCOOTER_PHYSICS.baseMaxSpeed + this.save.upgrades.mesin * 0.35;

    this.audio.updateContinuous(rawDt, {
      active: isPlaying,
      musicActive: true,
      musicContext:
        this.mode === 'intro' || this.mode === 'cutscene'
          ? 'intro'
          : isPlaying
            ? 'playing'
            : 'menu',
      speed: isPlaying ? this.scooterSpeed : 0,
      maxSpeed,
      onFoot: isPlaying ? this.onFoot : true,
      pushingBike: isPlaying ? this.getPushReason() !== 'none' : false,
      lowDurability: isPlaying ? this.durability < 30 : false,
      rainIntensity: isPlaying ? this.weather.state.rainIntensity : 0,
      sheltered: this.mode === 'intro' ? true : sheltered,
      trafficIntensity: isPlaying ? totalTrafficAudio : 0,
      pklIntensity: isPlaying ? livingRes.nearbyPklIntensity : 0,
      exhaustLevel: this.save.upgrades.knalpot,
      currentHour: this.mode === 'intro' ? 8.5 : currentHour,
      spookyNear: isPlaying ? this.lastNightThreat !== 'none' || ghostRiding : false,
    });

    if (this.contextLost) return;
    if (this.save.settings.bloom && this.save.settings.quality !== 'ringan' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += rawDt;
    this.minimapAccum += rawDt;
    if (this.hudEmitAccum >= 0.075) {
      this.hudEmitAccum = 0;

      if (this.minimap && isPlaying && this.minimapAccum >= 0.11) {
        this.minimapAccum = 0;
        const dots = this.living.getMinimapDots();
        const activeBuilds = this.activeBuildDotsBuf;
        activeBuilds.length = 0;
        for (let i = 0; i < this.world.constructionSites.length; i++) {
          const s = this.world.constructionSites[i];
          if (s.stage === 'stage0' || s.stage === 'stage1' || s.stage === 'stage2') {
            activeBuilds.push({ x: s.spec.x, z: s.spec.z });
          }
        }
        this.lastGpsNav = this.minimap.render({
          playerX: px,
          playerZ: pz,
          playerYaw: this.onFoot ? this.footYaw : this.scooterYaw,
          scooterX: this.scooterPos.x,
          scooterZ: this.scooterPos.z,
          onFoot: this.onFoot,
          order: this.activeOrder,
          emergencyCompass,
          hotspot: this.getCurrentHotspot(),
          spbuBusy: this.spbuQueue.queueCount >= 4,
          floodRect: this.world.floodRect,
          floodDepth: this.weather.state.floodDepth,
          activeJam: this.activeJam,
          activeRoadwork: this.world.getActiveRoadwork(),
          trafficLights: this.world.trafficLights,
          ojols: dots.ojols,
          begals: dots.begals,
          ghosts: dots.ghosts,
          constructions: activeBuilds,
          elapsed: this.elapsed,
        });
      }

      const hourInt = Math.floor(currentHour);
      const minInt = Math.floor((currentHour - hourInt) * 60);
      const clockText = `${String(hourInt).padStart(2, '0')}:${String(minInt).padStart(2, '0')}`;

      const distToScooter = Math.hypot(
        this.footPos.x - this.scooterPos.x,
        this.footPos.z - this.scooterPos.z
      );
      const canToggleMount = this.onFoot
        ? distToScooter <= SCOOTER_PHYSICS.remountRadius
        : !this.onFlyover &&
          Math.abs(this.scooterSpeed) <= SCOOTER_PHYSICS.dismountMaxSpeed &&
          this.crashTimer <= 0;

      let mountHint = this.onFlyover ? 'Di Flyover' : 'Pelankan';
      if (this.onFoot) {
        mountHint = canToggleMount ? 'Naik (F)' : 'Dekati motor';
      } else if (this.activeOrder && isPassengerOrder(this.activeOrder.orderType)) {
        const tx = this.activeOrder.stage === 'pickup' ? this.activeOrder.pickupX : this.activeOrder.x;
        const tz = this.activeOrder.stage === 'pickup' ? this.activeOrder.pickupZ : this.activeOrder.z;
        if (Math.hypot(px - tx, pz - tz) <= 4.0 && canToggleMount) {
          mountHint = this.activeOrder.stage === 'pickup' ? 'Naikkan (F)' : 'Turunkan (F)';
        } else if (canToggleMount) {
          mountHint = 'Turun (F)';
        }
      } else if (canToggleMount) {
        mountHint = 'Turun (F)';
      }

      const hotspotNow = this.getCurrentHotspot();
      const inHotspotNow = isPointInHotspot(px, pz, hotspotNow);
      const nextTupo = getNextTupoTier(this.save.story);

      const targetX = this.activeOrder
        ? this.activeOrder.stage === 'pickup'
          ? this.activeOrder.pickupX
          : this.activeOrder.x
        : px;
      const targetZ = this.activeOrder
        ? this.activeOrder.stage === 'pickup'
          ? this.activeOrder.pickupZ
          : this.activeOrder.z
        : pz;
      const distanceToTarget = this.activeOrder
        ? this.lastGpsNav && this.lastGpsNav.routeMeters > 0
          ? this.lastGpsNav.routeMeters
          : Math.round(Math.hypot(targetX - px, targetZ - pz))
        : 0;

      const earnedToday =
        this.resumedEarnedToday + this.recordsToday.reduce((sum, r) => sum + r.reward, 0);
      const deliveredTodayCount = this.resumedDeliveredToday + this.recordsToday.length;
      const board = this.living.getLeaderboard(
        deliveredTodayCount,
        earnedToday,
        this.save.profile.name
      );
      const playerRank = Math.max(1, board.findIndex((e) => e.isPlayer) + 1);
      const nearbyFacility = this.getNearbyFacility();

      const curBeat =
        this.mode === 'intro'
          ? INTRO_CUTSCENE_BEATS[Math.min(this.introBeatIndex, INTRO_CUTSCENE_BEATS.length - 1)]
          : null;

      this.onHudUpdate({
        mode: this.mode,
        introBeat: curBeat
          ? {
              step: this.introBeatIndex + 1,
              total: INTRO_CUTSCENE_BEATS.length,
              tag: curBeat.tag,
              title: curBeat.title,
              caption: curBeat.caption,
              progress: Math.max(0, Math.min(1, this.introBeatElapsed / Math.max(0.1, curBeat.durationSec))),
            }
          : null,
        activeCutscene: this.getActiveCutsceneView(),
        atKontrakan: this.isNearFacilityType('home'),
        cash: this.save.cash,
        dayName: DAY_NAMES[this.save.dayIndex],
        week: this.save.week,
        isWeekend,
        clockText,
        currentHour,
        overtimeActive: this.overtimeActive,
        finishingLastOrder: this.pendingShiftBoundary !== 'none',
        dayProgress,
        weatherPhase: this.weather.state.phase,
        weatherLabel: WEATHER_LABELS[this.weather.state.phase],
        rainIntensity: this.weather.state.rainIntensity,
        rainSurgeActive: this.weather.state.rainIntensity > 0.2,
        sheltered: sheltered && this.weather.state.rainIntensity > 0.2,
        floodDepth: this.weather.state.floodDepth,
        zone,
        zoneLabel: this.onFlyover ? 'Flyover Lingkar Barat' : ZONE_LABELS[zone],
        cameraMode: this.save.settings.cameraMode,
        speed: Math.abs(this.scooterSpeed),
        maxSpeed,
        onFoot: this.onFoot,
        pushingBike: this.getPushReason() !== 'none' && !this.onFoot,
        pushReason: this.onFoot ? 'none' : this.getPushReason(),
        onFlyover: this.onFlyover,
        canToggleMount,
        mountHint,
        nearbyFacility,
        facilityPrompt: isPlaying ? this.projectFacilityPrompt(nearbyFacility) : null,
        spbuQueue: { ...this.spbuQueue },
        fuel: Math.round(this.fuel),
        stamina: Math.round(this.stamina),
        durability: Math.round(this.durability),
        needsCoffee: this.stamina <= 25,
        lowFuel: this.fuel < 15,
        lowDurability: this.durability < 25,
        accountTier: getAccountTier(this.save.rating),
        orderDemand: this.orderDemand,
        activeJamLabel: this.activeJam ? this.activeJam.corridorName : null,
        crashed: this.crashTimer > 0,
        inFlood,
        inTrafficJam: totalTrafficAudio > 0.55,
        nightThreat: this.lastNightThreat,
        playerRank,
        totalCompetitors: board.length,
        rating: this.save.rating,
        streak: this.streak,
        deliveredToday: deliveredTodayCount,
        earnedToday,
        fps: Math.round(this.fpsSmooth),
        culledCount: this.culledCount + livingRes.culledDynamic,
        visibleCount: this.visibleCount + livingRes.visibleDynamic,
        pendingOffer: this.pendingOffer ? { ...this.pendingOffer } : null,
        activeOrder: this.activeOrder ? { ...this.activeOrder } : null,
        parkingPrompt: this.parkingPrompt ? { ...this.parkingPrompt } : null,
        emergencyCompass,
        gpsGuidance: this.lastGpsNav?.guidance ?? null,
        distanceToTarget,
        statusBanner: this.statusBanner,
        speechBubbles: isPlaying ? this.collectProjectedBubbles() : [],
        tupoPoints: this.save.story.dailyTupoPoints,
        tupoNextTarget: nextTupo?.pointsRequired ?? 16,
        tupoClaimedTier: this.save.story.dailyTupoClaimedTier,
        inHotspot: inHotspotNow,
        hotspotLabel: hotspotNow.label,
        storyChapter: this.save.story.chapter,
        unreadStoryCount: getUnreadStoryCount(this.save),
      });
    }
  };

  public dispose(): void {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();

    const disposeMat = (mat: THREE.Material) => {
      if (disposedMats.has(mat)) return;
      disposedMats.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const val of Object.values(record)) {
        if (val && typeof val === 'object' && 'isTexture' in val && !disposedTex.has(val as THREE.Texture)) {
          disposedTex.add(val as THREE.Texture);
          (val as THREE.Texture).dispose();
        }
      }
      mat.dispose();
    };

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          for (const m of mesh.material) disposeMat(m);
        } else {
          disposeMat(mesh.material);
        }
      }
    });

    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.bakedLighting?.dispose();
    this.bakedLighting = null;
    this.envMap?.dispose();
    this.envMap = null;
    disposeSharedGeometryPool();
    this.audio.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
