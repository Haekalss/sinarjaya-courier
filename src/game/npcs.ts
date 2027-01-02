import * as THREE from 'three';
import type {
  ActiveJamInfo,
  ActiveRoadworkInfo,
  ColliderBox,
  OjolRankEntry,
  ParkedVehicleSpec,
  TrafficLightState,
} from '../types';
import type { AiNpcDirector } from './aiNpcDirector';
import { SpatialHashGrid } from './spatialHash';
import type { BandungAudioEngine } from './audio';
import { getPopulationFactorForHour, RIVAL_OJOL_PROFILES } from './constants';
import {
  createCatRig,
  createCilokCart,
  createGhostRig,
  createHumanNpcRig,
  createJamBottleneckRig,
  createParkedVehicle,
  createRivalScooterRig,
  createVehicleRig,
  type CatRig,
  type GhostRig,
  type HumanNpcRig,
  type JamBottleneckRig,
  type RivalScooterRig,
  type SharedMaterialLibrary,
  type VehicleRig,
} from './models';
import type { ProceduralTexturePack } from './textures';
import {
  getTileAtWorld,
  gridToWorld,
  type HalteAngkotSpot,
  type PolicePost,
  type TileKind,
  type WarkopSpot,
} from './worldMap';

type HubActivity = 'shop' | 'coffee' | 'stretch' | 'social' | 'observe';

const LIVING_HUBS: Record<
  string,
  { gx: number; gz: number; faceGx: number; faceGz: number; activity: HubActivity; label: string }
> = {
  alun_alun: { gx: 42.5, gz: 41.2, faceGx: 42.5, faceGz: 36.0, activity: 'observe', label: 'Taman Alun-Alun Balai' },
  sinar_tengah: { gx: 51.2, gz: 55.5, faceGx: 49.0, faceGz: 55.5, activity: 'shop', label: 'Koridor Sinar' },
  sekolah: { gx: 42.5, gz: 22.8, faceGx: 42.5, faceGz: 15.0, activity: 'social', label: 'Sekolah Negeri' },
  warung_selatan: { gx: 39.0, gz: 82.8, faceGx: 39.0, faceGz: 78.0, activity: 'shop', label: 'Warung Bu Tati' },
  pasar_malam: { gx: 46.2, gz: 82.8, faceGx: 46.2, faceGz: 78.0, activity: 'shop', label: 'Pasar Malam Selatan' },
  warkop_oding: { gx: 61.5, gz: 79.0, faceGx: 61.5, faceGz: 75.5, activity: 'coffee', label: 'Warkop Mang Oding' },
  warkop_utara: { gx: 61.5, gz: 19.0, faceGx: 61.5, faceGz: 15.5, activity: 'coffee', label: 'Pangkalan Ojol Utara' },
  kontrakan: { gx: 70.2, gz: 54.6, faceGx: 74.0, faceGz: 54.6, activity: 'social', label: 'Gang Tikus RT 04' },
  spbu: { gx: 16.2, gz: 23.0, faceGx: 22.5, faceGz: 17.5, activity: 'observe', label: 'SPBU Arteri Barat' },
  bengkel: { gx: 56.2, gz: 57.5, faceGx: 61.5, faceGz: 53.5, activity: 'observe', label: 'Bengkel Kang Ujang' },
  bukit_sinar: { gx: 36.0, gz: 10.2, faceGx: 36.0, faceGz: 6.0, activity: 'stretch', label: 'Bukit Sinar' },
  arteri_barat: { gx: 16.2, gz: 55.5, faceGx: 22.5, faceGz: 55.5, activity: 'shop', label: 'TB. Sinar Bangunan' },
  terminal_bus: { gx: 22.0, gz: 83.2, faceGx: 22.0, faceGz: 76.5, activity: 'observe', label: 'Terminal Bus Sinarjaya' },
};
const LIVING_HUB_KEYS = Object.keys(LIVING_HUBS);
const SHELTER_HUB_KEYS = ['warkop_oding', 'warkop_utara', 'warung_selatan', 'pasar_malam', 'alun_alun', 'bengkel'];

interface PedNode {
  id: number;
  x: number;
  z: number;
  neighbors: number[];
}

interface RoadNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

function buildRoadGraph(includeAlleys: boolean): Map<string, RoadNode> {
  const nodes = new Map<string, RoadNode>();
  const add = (id: string, gx: number, gz: number) => {
    const p = gridToWorld(gx, gz);
    nodes.set(id, { id, x: p.x, z: p.z, neighbors: [] });
  };
  const link = (a: string, b: string) => {
    const na = nodes.get(a);
    const nb = nodes.get(b);
    if (!na || !nb) return;
    if (!na.neighbors.includes(b)) na.neighbors.push(b);
    if (!nb.neighbors.includes(a)) nb.neighbors.push(a);
  };

  const linkOneWay = (a: string, b: string) => {
    const na = nodes.get(a);
    if (!na || !nodes.has(b)) return;
    if (!na.neighbors.includes(b)) na.neighbors.push(b);
  };

  // Clean rectangular 4x5 main avenue intersection grid + Bunderan Sinarjaya clockwise roundabout at (31.5, 67.5)!
  const xs = [5.0, 13.5, 31.5, 53.5];
  const zs = [7.5, 25.5, 47.5, 67.5, 85.5];

  for (let zi = 0; zi < zs.length; zi++) {
    for (let xi = 0; xi < xs.length; xi++) {
      if (xi === 2 && zi === 3) continue; // Replaced by Bunderan Sinarjaya roundabout ring!
      add(`n_${xi}_${zi}`, xs[xi], zs[zi]);
    }
  }

  // Bunderan Sinarjaya clockwise roundabout ring nodes (authentic left-hand roundabout flow!).
  add('rb_N', 31.5, 63.4);
  add('rb_E', 35.6, 67.5);
  add('rb_S', 31.5, 71.6);
  add('rb_W', 27.4, 67.5);
  linkOneWay('rb_N', 'rb_E');
  linkOneWay('rb_E', 'rb_S');
  linkOneWay('rb_S', 'rb_W');
  linkOneWay('rb_W', 'rb_N');

  // Connect the 4 avenue spokes cleanly into and out of Bunderan Sinarjaya!
  link('n_2_2', 'rb_N');
  link('n_3_3', 'rb_E');
  link('n_2_4', 'rb_S');
  link('n_1_3', 'rb_W');

  // Horizontal avenue links (skip Flyover ramps and Bunderan center).
  for (let zi = 0; zi < zs.length; zi++) {
    for (let xi = 0; xi < xs.length - 1; xi++) {
      if (zi === 2 && (xi === 1 || xi === 2)) continue;
      if (zi === 3 && (xi === 1 || xi === 2)) continue;
      link(`n_${xi}_${zi}`, `n_${xi + 1}_${zi}`);
    }
  }

  // Vertical avenue links (skip Bunderan center).
  for (let xi = 0; xi < xs.length; xi++) {
    for (let zi = 0; zi < zs.length - 1; zi++) {
      if (xi === 2 && (zi === 2 || zi === 3)) continue;
      link(`n_${xi}_${zi}`, `n_${xi}_${zi + 1}`);
    }
  }

  if (includeAlleys) {
    // Gang Tikus RT 04 & Kampung Melati scooter alley web for Rival Ojols!
    const alleyXs = [68.5, 80.5, 90.5];
    for (let zi = 0; zi < zs.length; zi++) {
      for (let ai = 0; ai < alleyXs.length; ai++) {
        add(`a_${ai}_${zi}`, alleyXs[ai], zs[zi]);
      }
      link(`n_3_${zi}`, `a_0_${zi}`);
      link(`a_0_${zi}`, `a_1_${zi}`);
      link(`a_1_${zi}`, `a_2_${zi}`);
    }
    for (let ai = 0; ai < alleyXs.length; ai++) {
      for (let zi = 0; zi < zs.length - 1; zi++) {
        link(`a_${ai}_${zi}`, `a_${ai}_${zi + 1}`);
      }
    }
  }

  return nodes;
}

export interface ActiveSpeech {
  id: string;
  speaker: string;
  text: string;
  tone: 'neutral' | 'angry' | 'happy' | 'parkir' | 'danger' | 'spooky' | 'police';
  priority: number;
  worldPos: THREE.Vector3;
  ttl: number;
}

interface TrafficAgent {
  id: string;
  rig: VehicleRig;
  fromNode: string;
  toNode: string;
  prevNode: string;
  plannedNextNode: string | null;
  turnSignal: 'none' | 'left' | 'right' | 'hazard';
  baseSpeed: number;
  currentSpeed: number;
  cruisePhase: number;
  weekendOnly: boolean;
  ngetemTimer: number;
  ngetemCooldown: number;
  halteStopTimer: number;
  halteCooldown: number;
  activeHalteId: string | null;
  passengersOnboard: number;
  yieldBoostTimer: number;
  bumpPauseTimer: number;
  waitTimer: number;
  stopWaitTime: number;
  reactionTimer: number;
  wasBlockedStopped: boolean;
  deadlockSkipTimer: number;
  honkCooldown: number;
  bodyPitch: number;
  bodyRoll: number;
  collider: ColliderBox;
}

interface JamCorridorDef {
  name: string;
  cause: string;
  axis: 'x' | 'z';
  dir: 1 | -1;
  centerA: number;
  laneOffsets: [number, number];
  startPos: number;
  endPos: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  headX: number;
  headZ: number;
  headYaw: number;
  queueFromNode: string;
  queueToNode: string;
}

interface ParkedVehicleAgent {
  spec: ParkedVehicleSpec;
  mesh: THREE.Mesh;
  collider: ColliderBox;
}

interface SpbuWaypoint {
  x: number;
  z: number;
  isPump?: boolean;
  isForecourt?: boolean;
  isStreet?: boolean;
  isDespawn?: boolean;
  signal?: 'left' | 'right';
}

interface SpbuCarAgent {
  id: string;
  rig: VehicleRig;
  wpIdx: number;
  speed: number;
  state: 'driving' | 'refueling' | 'cooldown';
  refuelTimer: number;
  cooldownTimer: number;
  reactionTimer: number;
  wasBlocked: boolean;
  collider: ColliderBox;
}

interface SpbuBikeAgent {
  id: string;
  rig: RivalScooterRig;
  track: SpbuWaypoint[];
  wpIdx: number;
  speed: number;
  state: 'driving' | 'refueling' | 'cooldown';
  refuelTimer: number;
  cooldownTimer: number;
  reactionTimer: number;
  wasBlocked: boolean;
  collider: ColliderBox;
}

interface SpbuAttendantAgent {
  id: string;
  side: 'north' | 'south';
  rig: HumanNpcRig;
  baseX: number;
  baseZ: number;
  baseYaw: number;
  talkCooldown: number;
  pumpingActive: boolean;
}

interface HaltePassengerAgent {
  id: string;
  halte: HalteAngkotSpot;
  rig: HumanNpcRig;
  waitX: number;
  waitZ: number;
  state: 'waiting' | 'boarding' | 'riding' | 'alighting' | 'respawning';
  timer: number;
  targetX: number;
  targetZ: number;
  vehicleId: string | null;
  walkPhase: number;
  seed: number;
  talkCooldown: number;
}

interface CafePatronAgent {
  id: string;
  rig: HumanNpcRig;
  x: number;
  z: number;
  yaw: number;
  seed: number;
  isBarista: boolean;
  talkCooldown: number;
}

interface KopdarBikeAgent {
  id: string;
  mesh: THREE.Mesh;
  x: number;
  z: number;
  yaw: number;
  weekendOnly: boolean;
  collider: ColliderBox;
}

interface KopdarBikerAgent {
  id: string;
  rig: HumanNpcRig;
  x: number;
  z: number;
  yaw: number;
  seed: number;
  weekendOnly: boolean;
  talkCooldown: number;
}

interface StreetNpcAgent {
  id: string;
  kind:
    | 'parkir'
    | 'hp'
    | 'turis'
    | 'cilok'
    | 'walker'
    | 'jogger'
    | 'kantor'
    | 'polisi'
    | 'satpam'
    | 'pkl_buyer'
    | 'ibu'
    | 'pelajar'
    | 'pengamen'
    | 'ojol_warkop'
    | 'sweeper'
    | 'bengkel_cust'
    | 'porter'
    | 'school_parent';
  schedule?: 'always' | 'school_rush' | 'market' | 'evening';
  speaker: string;
  rig: HumanNpcRig;
  homeX: number;
  homeZ: number;
  endX: number;
  endZ: number;
  t: number;
  dir: number;
  speed: number;
  currentSpeed: number;
  popRank: number;
  actionTimer: number;
  startledTimer: number;
  bumpPauseTimer: number;
  knockdownTimer: number;
  knockdownDirX: number;
  knockdownDirZ: number;
  dodgeTimer: number;
  dodgeX: number;
  dodgeZ: number;
  goalPath: { x: number; z: number }[];
  goalHubKey: string;
  hubActivity: HubActivity;
  hubFaceYaw: number;
  lingerTimer: number;
  chatTimer: number;
  chatCooldown: number;
  chatPartnerYaw: number;
  crossingWaitTimer: number;
  onRoadCrossing: boolean;
  rainSeeking: boolean;
  stuckTimer: number;
  smoothDirX: number;
  smoothDirZ: number;
  laneSide: number;
  banterLine: string;
  dodgeLine: string;
  talkCooldown: number;
  walkPhase: number;
  animSpeedBlend: number;
  idleSeed: number;
  cartWheels?: THREE.Group[];
  collider: ColliderBox;
}

interface RivalOjolAgent {
  id: string;
  name: string;
  brand: string;
  rig: RivalScooterRig;
  fromNode: string;
  toNode: string;
  prevNode: string;
  speed: number;
  delivered: number;
  earnings: number;
  scoreTimer: number;
  bumpPauseTimer: number;
  knockdownTimer: number;
  honkCooldown: number;
  pauseTimer: number;
  pauseCooldown: number;
  racingPickup: { x: number; z: number } | null;
  collider: ColliderBox;
}

interface BegalAgent {
  id: string;
  rig: RivalScooterRig;
  patrol: { x: number; z: number }[];
  wpIndex: number;
  state: 'dormant' | 'patrol' | 'chasing' | 'fleeing';
  stateTimer: number;
  globalCooldown: number;
  collider: ColliderBox;
}

interface GhostAgent {
  id: string;
  name: string;
  rig: GhostRig;
  anchorX: number;
  anchorZ: number;
  spookCooldown: number;
  phase: number;
}

interface CatAgent {
  id: string;
  rig: CatRig;
  baseY: number;
  homeX: number;
  homeZ: number;
  endX: number;
  endZ: number;
  t: number;
  dir: number;
  walkSpeed: number;
  hopTimer: number;
  napTimer: number;
  napCooldown: number;
  spookRunTimer: number;
  collider: ColliderBox;
}

export interface LivingWorldUpdateResult {
  nearbyTrafficIntensity: number;
  nearbyPklIntensity: number;
  stolenByRivalName: string | null;
  nightThreat: 'none' | 'begal' | 'hantu';
  begalCaught: boolean;
  begalEscaped: boolean;
  ghostSpookedName: string | null;
  activeJam: ActiveJamInfo | null;
  jamNotification: { text: string; tone: 'warning' | 'success' } | null;
  visibleDynamic: number;
  culledDynamic: number;
  lod0Count: number;
  lod1Count: number;
  lod2Count: number;
}

export class BandungLivingWorld {
  public readonly group = new THREE.Group();
  public readonly dynamicColliders: ColliderBox[] = [];
  public readonly activeSpeeches: ActiveSpeech[] = [];

  private readonly traffic: TrafficAgent[] = [];
  private readonly parkedVehicles: ParkedVehicleAgent[] = [];
  private readonly spbuCars: SpbuCarAgent[] = [];
  private readonly spbuBikes: SpbuBikeAgent[] = [];
  private readonly spbuAttendants: SpbuAttendantAgent[] = [];
  private readonly halteSpots: HalteAngkotSpot[];
  private readonly haltePassengers: HaltePassengerAgent[] = [];
  private readonly cafePatrons: CafePatronAgent[] = [];
  private readonly kopdarBikes: KopdarBikeAgent[] = [];
  private readonly kopdarBikers: KopdarBikerAgent[] = [];
  private halteBoardingTotal = 0;
  private halteAlightingTotal = 0;
  private spbuStreetExits = 0;
  private spbuCarTrack: SpbuWaypoint[] = [];
  private spbuBikeTrackEast: SpbuWaypoint[] = [];
  private spbuBikeTrackWest: SpbuWaypoint[] = [];
  private spbuCenter = { x: 0, z: 0 };
  private readonly npcs: StreetNpcAgent[] = [];
  private readonly cats: CatAgent[] = [];
  private readonly rivalOjols: RivalOjolAgent[] = [];
  private readonly begals: BegalAgent[] = [];
  private readonly ghosts: GhostAgent[] = [];
  private readonly policePosts: PolicePost[];
  private readonly worldGrid: TileKind[][];
  private readonly staticColliderHash: SpatialHashGrid;
  private readonly tmpStaticQuery: ColliderBox[] = [];
  private readonly aiDirector: AiNpcDirector | null;

  // Organic Bottleneck Traffic Jam Zones (visible stalled angkot + cones + ordered bumper-to-bumper queue + klakson!).
  private readonly jamCorridors: JamCorridorDef[] = [];
  private readonly jamBottleneckRig: JamBottleneckRig;
  private readonly jamBottleneckCollider: ColliderBox;
  private readonly carRoadGraph: Map<string, RoadNode>;
  private readonly ojolRoadGraph: Map<string, RoadNode>;
  private readonly pedNodes: PedNode[] = [];
  private activeJamIdx = -1;
  private jamPhase: 'clear' | 'packed' | 'clearing' = 'clear';
  private jamTimer = 11.0;
  private lastJamIdx = -1;
  private jamWaveTimer = 0;
  private jamHornSpeechCooldown = 0;
  private ambientSpeechCooldown = 0;
  private npcFrameCounter = 0;
  private readonly npcBuckets = new Map<number, StreetNpcAgent[]>();
  private readonly tmpNpcNeighbors: StreetNpcAgent[] = [];

  // Parking traffic hold & exclusion bounds.
  private trafficHoldZone: { x: number; z: number; timer: number } | null = null;
  private readonly flyoverExclusion: { minX: number; maxX: number; minZ: number; maxZ: number };
  private readonly pklHubCenters: { x: number; z: number }[];

  private activeRoadworkRef: ActiveRoadworkInfo | null = null;
  private readonly tmpMin = new THREE.Vector3();
  private readonly tmpMax = new THREE.Vector3();
  private readonly tmpBox = new THREE.Box3();

  constructor(
    texPack: ProceduralTexturePack,
    mats: SharedMaterialLibrary,
    policePosts: PolicePost[],
    warkopSpots: WarkopSpot[],
    parkedSlots: ParkedVehicleSpec[],
    spbuQueueAnchors: { x: number; z: number; yaw: number }[],
    worldGrid: TileKind[][],
    worldColliders: ColliderBox[],
    aiDirector: AiNpcDirector | null = null,
    staticColliderHash?: SpatialHashGrid,
    halteSpots: HalteAngkotSpot[] = [],
    outdoorCafePos?: { x: number; z: number },
    kopdarPos?: { x: number; z: number }
  ) {
    this.policePosts = policePosts;
    this.halteSpots = halteSpots;
    this.worldGrid = worldGrid;
    this.staticColliderHash = staticColliderHash ?? new SpatialHashGrid(8.0);
    if (!staticColliderHash) {
      this.staticColliderHash.rebuild(worldColliders);
    }
    this.aiDirector = aiDirector;
    this.carRoadGraph = buildRoadGraph(false);
    this.ojolRoadGraph = buildRoadGraph(true);
    const fw0 = gridToWorld(17, 45);
    const fw1 = gridToWorld(49, 50);
    this.flyoverExclusion = { minX: fw0.x, maxX: fw1.x, minZ: fw0.z, maxZ: fw1.z };
    this.pklHubCenters = [
      gridToWorld(37.8, 22.0),
      gridToWorld(49.4, 36.2),
      gridToWorld(49.4, 58.0),
      gridToWorld(43.2, 81.8),
      gridToWorld(66.2, 55.5),
    ];

    this.jamBottleneckRig = createJamBottleneckRig(texPack, mats);
    this.jamBottleneckRig.root.visible = false;
    this.group.add(this.jamBottleneckRig.root);
    this.jamBottleneckCollider = {
      minX: 0,
      maxX: 0,
      minZ: 0,
      maxZ: 0,
      kind: 'vehicle',
      solid: false,
      tag: 'Angkot Mogok (Macet)',
    };
    this.dynamicColliders.push(this.jamBottleneckCollider);

    this.buildPedestrianGraph();
    this.spawnTraffic(mats);
    this.spawnParkedVehicles(mats, parkedSlots);
    this.spawnSpbuLiveQueue(texPack, mats, spbuQueueAnchors);
    this.spawnHaltePassengers(texPack, mats);
    if (outdoorCafePos) this.spawnOutdoorCafePatrons(texPack, mats, outdoorCafePos);
    if (kopdarPos) this.spawnKopdarMeetup(texPack, mats, kopdarPos);
    this.initDynamicJamSystem();
    this.spawnStreetNpcs(texPack, mats, policePosts, warkopSpots);
    this.spawnCats(texPack, mats);
    this.spawnRivalOjols(texPack, mats);
    this.spawnNightThreats(texPack, mats);
  }

  private spawnHaltePassengers(texPack: ProceduralTexturePack, mats: SharedMaterialLibrary): void {
    const outfits = [
      { shirt: '#3a6e9c', pants: '#252d3c', longHair: false, bag: true },
      { shirt: '#c76152', pants: '#2e2a38', longHair: true, bag: false },
      { shirt: '#2f7a5e', pants: '#26303d', longHair: false, bag: true },
      { shirt: '#8a5282', pants: '#252a36', longHair: true, bag: true },
      { shirt: '#d48636', pants: '#2c303a', longHair: false, bag: false },
      { shirt: '#4c759e', pants: '#242c38', longHair: true, bag: true },
      { shirt: '#b84f5c', pants: '#283040', longHair: false, bag: true },
      { shirt: '#3d7c68', pants: '#2b2e38', longHair: true, bag: false },
    ];
    let pIdx = 0;
    for (const h of this.halteSpots) {
      // Tangent axis along the Halte bench facing the avenue (+shelterYaw forward is roadward).
      const roadX = Math.sin(h.shelterYaw);
      const roadZ = Math.cos(h.shelterYaw);
      const benchX = roadZ;
      const benchZ = -roadX;
      for (let slot = 0; slot < 2; slot++) {
        const of = outfits[pIdx % outfits.length];
        const sideShift = slot === 0 ? -0.78 : 0.65;
        const wx = h.shelterX + benchX * sideShift + roadX * 0.45;
        const wz = h.shelterZ + benchZ * sideShift + roadZ * 0.45;
        const rig = createHumanNpcRig(texPack, mats, {
          shirt: of.shirt,
          pants: of.pants,
          skin: pIdx % 2 === 0 ? '#e5b892' : '#d8a27c',
          hair: '#1e1917',
          hasLongHair: of.longHair,
          hasBackpack: of.bag,
          hasUmbrella: true,
          umbrellaColor: pIdx % 2 === 0 ? '#4e83b8' : '#e89b3c',
          seed: 510 + pIdx,
        });
        rig.root.position.set(wx, 0, wz);
        rig.root.rotation.y = h.shelterYaw;
        this.group.add(rig.root);
        this.haltePassengers.push({
          id: `halte_pax_${h.id}_${slot}`,
          halte: h,
          rig,
          waitX: wx,
          waitZ: wz,
          state: 'waiting',
          timer: 0,
          targetX: wx,
          targetZ: wz,
          vehicleId: null,
          walkPhase: pIdx * 1.1,
          seed: 510 + pIdx,
          talkCooldown: 0,
        });
        pIdx++;
      }
    }
  }

  private spawnOutdoorCafePatrons(
    texPack: ProceduralTexturePack,
    mats: SharedMaterialLibrary,
    cafePos: { x: number; z: number }
  ): void {
    // 1 friendly espresso Barista behind the counter + 4 outdoor patio patrons chatting over coffee!
    const defs: {
      ox: number;
      oz: number;
      yaw: number;
      shirt: string;
      vest?: string;
      longHair: boolean;
      isBarista: boolean;
      glasses?: boolean;
    }[] = [
      { ox: 0.0, oz: -1.35, yaw: 0, shirt: '#f0ece0', vest: '#4a3426', longHair: false, isBarista: true },
      { ox: -1.95, oz: 1.22, yaw: -Math.PI * 0.45, shirt: '#c7684a', longHair: true, isBarista: false },
      { ox: -3.4, oz: 1.22, yaw: Math.PI * 0.45, shirt: '#3a6c8e', longHair: false, isBarista: false, glasses: true },
      { ox: -0.74, oz: 1.52, yaw: Math.PI * 0.48, shirt: '#3c7a5e', longHair: true, isBarista: false },
      { ox: 0.74, oz: 1.52, yaw: -Math.PI * 0.48, shirt: '#82548c', longHair: false, isBarista: false },
      { ox: 1.98, oz: 1.22, yaw: Math.PI * 0.45, shirt: '#d48636', longHair: true, isBarista: false },
    ];
    defs.forEach((d, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: d.shirt,
        vestAccent: d.vest,
        pants: '#262d3b',
        skin: i % 2 === 0 ? '#e6b892' : '#d59e78',
        hair: '#1e1917',
        hasLongHair: d.longHair,
        hasGlasses: d.glasses,
        hasCoffeeCup: !d.isBarista,
        seed: 550 + i,
      });
      const px = cafePos.x + d.ox;
      const pz = cafePos.z + d.oz;
      rig.root.position.set(px, 0.18, pz);
      rig.root.rotation.y = d.yaw;
      this.group.add(rig.root);
      this.cafePatrons.push({
        id: `cafe_patron_${i}`,
        rig,
        x: px,
        z: pz,
        yaw: d.yaw,
        seed: 550 + i,
        isBarista: d.isBarista,
        talkCooldown: i * 1.8,
      });
    });
  }

  private spawnKopdarMeetup(
    texPack: ProceduralTexturePack,
    mats: SharedMaterialLibrary,
    kopdarPos: { x: number; z: number }
  ): void {
    // 6 custom parked motorbikes neatly angled in a biker kopdar semicircle (2 weekday eve, ALL 6 on Weekends!).
    const bikeSlots: { ox: number; oz: number; yaw: number; pal: number; weekendOnly: boolean }[] = [
      { ox: -2.55, oz: 0.95, yaw: 0.35, pal: 0, weekendOnly: false },
      { ox: 2.55, oz: 0.95, yaw: -0.35, pal: 2, weekendOnly: false },
      { ox: -1.55, oz: 1.35, yaw: 0.18, pal: 1, weekendOnly: true },
      { ox: -0.5, oz: 1.48, yaw: 0.05, pal: 3, weekendOnly: true },
      { ox: 0.55, oz: 1.48, yaw: -0.05, pal: 4, weekendOnly: true },
      { ox: 1.58, oz: 1.35, yaw: -0.18, pal: 5, weekendOnly: true },
    ];
    bikeSlots.forEach((bs, idx) => {
      const mesh = createParkedVehicle(mats, false, bs.pal);
      const bx = kopdarPos.x + bs.ox;
      const bz = kopdarPos.z + bs.oz;
      mesh.position.set(bx, 0, bz);
      mesh.rotation.y = bs.yaw;
      mesh.visible = false;
      this.group.add(mesh);

      const collider: ColliderBox = {
        minX: bx - 0.38,
        maxX: bx + 0.38,
        minZ: bz - 0.72,
        maxZ: bz + 0.72,
        kind: 'vehicle',
        solid: false,
        tag: 'Motor Kopdar',
      };
      this.dynamicColliders.push(collider);
      this.kopdarBikes.push({
        id: `kopdar_bike_${idx}`,
        mesh,
        x: bx,
        z: bz,
        yaw: bs.yaw,
        weekendOnly: bs.weekendOnly,
        collider,
      });
    });

    // 5 expressive Anak Motor bikers in riding jackets & caps hanging out at Basecamp!
    const bikerSlots: {
      ox: number;
      oz: number;
      yaw: number;
      shirt: string;
      vest: string;
      hat: string;
      coffee: boolean;
      weekendOnly: boolean;
    }[] = [
      { ox: -2.05, oz: -0.55, yaw: 0.55, shirt: '#1f2533', vest: '#e08a28', hat: '#b8342b', coffee: true, weekendOnly: false },
      { ox: 1.95, oz: -0.55, yaw: -0.55, shirt: '#2b2226', vest: '#d94436', hat: '#1e2536', coffee: false, weekendOnly: false },
      { ox: -0.95, oz: -0.82, yaw: 0.2, shirt: '#233b54', vest: '#f2c14e', hat: '#232836', coffee: true, weekendOnly: true },
      { ox: 0.12, oz: -0.92, yaw: 0.0, shirt: '#3b2422', vest: '#e89b3c', hat: '#c93a2b', coffee: false, weekendOnly: true },
      { ox: 1.08, oz: -0.78, yaw: -0.25, shirt: '#1d362d', vest: '#f0ece0', hat: '#1e2536', coffee: true, weekendOnly: true },
    ];
    bikerSlots.forEach((bk, idx) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: bk.shirt,
        vestAccent: bk.vest,
        pants: '#1c202b',
        skin: idx % 2 === 0 ? '#d8a27c' : '#e5b892',
        hair: '#1a1715',
        hatColor: bk.hat,
        hasCoffeeCup: bk.coffee,
        seed: 580 + idx,
      });
      const px = kopdarPos.x + bk.ox;
      const pz = kopdarPos.z + bk.oz;
      rig.root.position.set(px, 0, pz);
      rig.root.rotation.y = bk.yaw;
      rig.root.visible = false;
      this.group.add(rig.root);
      this.kopdarBikers.push({
        id: `kopdar_biker_${idx}`,
        rig,
        x: px,
        z: pz,
        yaw: bk.yaw,
        seed: 580 + idx,
        weekendOnly: bk.weekendOnly,
        talkCooldown: idx * 2.2,
      });
    });
  }

  private spawnParkedVehicles(mats: SharedMaterialLibrary, slots: ParkedVehicleSpec[]): void {
    for (const spec of slots) {
      const mesh = createParkedVehicle(mats, spec.isCar, spec.paletteIdx);
      mesh.position.set(spec.x, 0, spec.z);
      mesh.rotation.y = spec.yaw;
      this.group.add(mesh);

      const facingZ = Math.abs(Math.cos(spec.yaw)) > 0.5;
      const hw = spec.isCar ? 0.78 : 0.32;
      const hl = spec.isCar ? 1.56 : 0.72;
      const rx = facingZ ? hw : hl;
      const rz = facingZ ? hl : hw;

      const collider: ColliderBox = {
        minX: spec.x - rx,
        maxX: spec.x + rx,
        minZ: spec.z - rz,
        maxZ: spec.z + rz,
        kind: 'vehicle',
        solid: true,
        tag: spec.isCar ? 'Mobil Parkir' : 'Motor Parkir',
      };
      this.dynamicColliders.push(collider);
      this.parkedVehicles.push({ spec, mesh, collider });
    }
  }

  private spawnSpbuLiveQueue(
    texPack: ProceduralTexturePack,
    mats: SharedMaterialLibrary,
    anchors: { x: number; z: number; yaw: number }[]
  ): void {
    const fallback = gridToWorld(22.5, 17.5);
    const cx = anchors[0]?.x ?? fallback.x;
    const cz = anchors[0]?.z ?? fallback.z;
    this.spbuCenter = { x: cx, z: cz };

    // Open one-way street-to-street SPBU route (NO circling inside SPBU!):
    // Enter from Jl. Arteri Melati North -> slow queue & refuel at North pump -> exit South driveway onto Jl. Balai Utara -> drive away!
    this.spbuCarTrack = [
      { ...gridToWorld(14.25, 9.8), isStreet: true },
      { ...gridToWorld(14.25, 16.26), isStreet: true, signal: 'left' },
      { ...gridToWorld(17.6, 16.26), isForecourt: true },
      { x: cx + 0.2, z: cz - 1.98, isPump: true, isForecourt: true },
      { x: cx + 5.85, z: cz - 1.98, isForecourt: true, signal: 'right' },
      { x: cx + 5.85, z: cz + 5.6, isForecourt: true },
      { ...gridToWorld(25.6, 23.0), isForecourt: true, signal: 'left' },
      { ...gridToWorld(25.6, 24.75), isStreet: true },
      { ...gridToWorld(45.0, 24.75), isStreet: true, isDespawn: true },
    ];

    // Motorbike & Ojol routes: enter from Arteri Melati -> slow South-West pump queue -> exit South driveway -> split East or West on Jl. Balai Utara!
    const sharedBikeEntry: SpbuWaypoint[] = [
      { ...gridToWorld(14.25, 11.0), isStreet: true },
      { ...gridToWorld(14.25, 18.76), isStreet: true, signal: 'left' },
      { ...gridToWorld(17.8, 18.76), isForecourt: true },
      { x: cx - 1.45, z: cz + 2.02, isPump: true, isForecourt: true },
      { x: cx - 0.65, z: cz + 5.1, isForecourt: true },
      { ...gridToWorld(22.1, 23.0), isForecourt: true },
    ];
    this.spbuBikeTrackEast = [
      ...sharedBikeEntry,
      { ...gridToWorld(22.1, 24.75), isStreet: true },
      { ...gridToWorld(44.0, 24.75), isStreet: true, isDespawn: true },
    ];
    this.spbuBikeTrackWest = [
      ...sharedBikeEntry,
      { ...gridToWorld(22.1, 26.25), isStreet: true },
      { ...gridToWorld(8.5, 26.25), isStreet: true, isDespawn: true },
    ];

    // 4 real animated cars & angkots staggered naturally: 1 mid-refuel, 1 waiting in queue, 1 entering from Arteri Melati, 1 exiting to Jl. Balai Utara!
    const carSeeds: { wpIdx: number; frac: number; isAngkot: boolean; palette: number; refuel?: number }[] = [
      { wpIdx: 3, frac: 0, isAngkot: false, palette: 2, refuel: 12.5 },
      { wpIdx: 2, frac: 0.35, isAngkot: true, palette: 0 },
      { wpIdx: 1, frac: 0.25, isAngkot: false, palette: 4 },
      { wpIdx: 6, frac: 0.3, isAngkot: true, palette: 3 },
    ];
    carSeeds.forEach((seed, idx) => {
      const rig = createVehicleRig(mats, seed.isAngkot, seed.palette);
      const a = this.spbuCarTrack[seed.wpIdx];
      const b = this.spbuCarTrack[Math.min(this.spbuCarTrack.length - 1, seed.wpIdx + 1)];
      const prev = this.spbuCarTrack[Math.max(0, seed.wpIdx - 1)];
      const sx = seed.refuel ? a.x : THREE.MathUtils.lerp(a.x, b.x, seed.frac);
      const sz = seed.refuel ? a.z : THREE.MathUtils.lerp(a.z, b.z, seed.frac);
      const yaw = seed.refuel
        ? Math.atan2(a.x - prev.x, a.z - prev.z)
        : Math.atan2(b.x - a.x, b.z - a.z);
      rig.root.position.set(sx, 0, sz);
      rig.root.rotation.y = yaw;
      rig.root.visible = false;
      this.group.add(rig.root);

      const collider: ColliderBox = {
        minX: sx - 1.5,
        maxX: sx + 1.5,
        minZ: sz - 0.85,
        maxZ: sz + 0.85,
        kind: 'vehicle',
        solid: false,
        tag: seed.isAngkot ? 'Angkot Antre SPBU' : 'Mobil Antre SPBU',
      };
      this.dynamicColliders.push(collider);
      this.spbuCars.push({
        id: `spbu_car_${idx}`,
        rig,
        wpIdx: seed.refuel ? 3 : Math.min(this.spbuCarTrack.length - 1, seed.wpIdx + 1),
        speed: 0,
        state: seed.refuel ? 'refueling' : 'driving',
        refuelTimer: seed.refuel ?? 0,
        cooldownTimer: 0,
        reactionTimer: 0,
        wasBlocked: false,
        collider,
      });
    });

    // 6 real animated motorbikes WITH helmeted riders staggered from Arteri Melati -> SPBU queue -> Jl. Balai Utara exit!
    const bikePalettes = [
      { jacket: '#2ea853', helmet: '#1f7a3d', bike: '#222c38' },
      { jacket: '#3a6696', helmet: '#d9d4c7', bike: '#9e3832' },
      { jacket: '#e06d24', helmet: '#e89b3c', bike: '#2b3342' },
      { jacket: '#7c4e7a', helmet: '#2a2e38', bike: '#3b7562' },
      { jacket: '#2b8a78', helmet: '#f0ece0', bike: '#2d4b73' },
      { jacket: '#b85442', helmet: '#232833', bike: '#cfc2a5' },
    ];
    const bikeSeeds: { wpIdx: number; frac: number; refuel?: number }[] = [
      { wpIdx: 3, frac: 0, refuel: 9.5 },
      { wpIdx: 2, frac: 0.58 },
      { wpIdx: 2, frac: 0.16 },
      { wpIdx: 1, frac: 0.45 },
      { wpIdx: 5, frac: 0.35 },
      { wpIdx: 0, frac: 0.35 },
    ];
    bikeSeeds.forEach((seed, idx) => {
      const track = idx % 2 === 0 ? this.spbuBikeTrackEast : this.spbuBikeTrackWest;
      const rig = createRivalScooterRig(texPack, mats, bikePalettes[idx % bikePalettes.length], false);
      const a = track[seed.wpIdx];
      const b = track[Math.min(track.length - 1, seed.wpIdx + 1)];
      const prev = track[Math.max(0, seed.wpIdx - 1)];
      const sx = seed.refuel ? a.x : THREE.MathUtils.lerp(a.x, b.x, seed.frac);
      const sz = seed.refuel ? a.z : THREE.MathUtils.lerp(a.z, b.z, seed.frac);
      const yaw = seed.refuel
        ? Math.atan2(a.x - prev.x, a.z - prev.z)
        : Math.atan2(b.x - a.x, b.z - a.z);
      rig.root.position.set(sx, 0, sz);
      rig.root.rotation.y = yaw;
      rig.root.visible = false;
      this.group.add(rig.root);

      const collider: ColliderBox = {
        minX: sx - 0.52,
        maxX: sx + 0.52,
        minZ: sz - 0.52,
        maxZ: sz + 0.52,
        kind: 'vehicle',
        solid: false,
        tag: 'Motor Antre SPBU',
      };
      this.dynamicColliders.push(collider);
      this.spbuBikes.push({
        id: `spbu_bike_${idx}`,
        rig,
        track,
        wpIdx: seed.refuel ? 3 : Math.min(track.length - 1, seed.wpIdx + 1),
        speed: 0,
        state: seed.refuel ? 'refueling' : 'driving',
        refuelTimer: seed.refuel ?? 0,
        cooldownTimer: 0,
        reactionTimer: 0,
        wasBlocked: false,
        collider,
      });
    });

    // 2 animated Petugas SPBU in iconic Indonesian red-white uniform + fuel nozzle!
    const attDefs: { id: string; side: 'north' | 'south'; x: number; z: number; yaw: number; seed: number }[] = [
      { id: 'spbu_att_north', side: 'north', x: cx + 0.2, z: cz - 1.05, yaw: Math.PI, seed: 410 },
      { id: 'spbu_att_south', side: 'south', x: cx - 1.25, z: cz + 1.08, yaw: 0, seed: 415 },
    ];
    for (const ad of attDefs) {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: '#c92a24',
        vestAccent: '#f4ede0',
        pants: '#1f2836',
        skin: ad.side === 'north' ? '#d9a47c' : '#e5b892',
        hair: '#1c1816',
        hatColor: '#b5211b',
        hasNozzle: true,
        seed: ad.seed,
      });
      rig.root.position.set(ad.x, 0, ad.z);
      rig.root.rotation.y = ad.yaw;
      this.group.add(rig.root);
      this.spbuAttendants.push({
        id: ad.id,
        side: ad.side,
        rig,
        baseX: ad.x,
        baseZ: ad.z,
        baseYaw: ad.yaw,
        talkCooldown: 2.0,
        pumpingActive: false,
      });
    }
  }

  public findNearbyParkingAttendant(
    x: number,
    z: number
  ): { id: string; name: string; x: number; z: number } | null {
    for (const npc of this.npcs) {
      if (npc.kind !== 'parkir' || !npc.collider.solid) continue;
      const d = Math.hypot(npc.rig.root.position.x - x, npc.rig.root.position.z - z);
      if (d <= 8.5) {
        return {
          id: npc.id,
          name: 'Area Parkir Ramai',
          x: npc.rig.root.position.x,
          z: npc.rig.root.position.z,
        };
      }
    }
    return null;
  }

  public payParkingAttendant(attendantId: string, audio: BandungAudioEngine): void {
    const npc = this.npcs.find((n) => n.id === attendantId);
    if (!npc) return;
    audio.playParkirWhistle();
    npc.rig.expression.triggerState('happy', 3.5);
    const p = npc.rig.root.position;
    this.trafficHoldZone = { x: p.x, z: p.z, timer: 4.2 };
    this.addSpeech(
      `park_ok_${npc.id}`,
      'Tukang Parkir',
      'Awas... awas... keluar dulu! Makasih Bang!',
      'parkir',
      p.x,
      1.85,
      p.z,
      3.5,
      2
    );
  }

  public fleeParkingAttendant(attendantId: string): void {
    const npc = this.npcs.find((n) => n.id === attendantId);
    if (!npc) return;
    npc.rig.expression.triggerState('angry', 4.0);
    const p = npc.rig.root.position;
    this.addSpeech(
      `park_mad_${npc.id}`,
      'Tukang Parkir',
      'WOY DUA RIBUNYA BANG!! Pelit amat!',
      'angry',
      p.x,
      1.85,
      p.z,
      3.6,
      2
    );
  }

  public announceSpbuDrama(spbuX: number, spbuZ: number): void {
    this.addSpeech(
      'spbu_drama',
      'Warga Antre SPBU',
      'Sabar Bang, tangki belakang lagi ngisi penuh nih!',
      'parkir',
      spbuX,
      1.95,
      spbuZ - 1.5,
      4.2,
      2
    );
  }

  // Mutual Knockdown check when player hits a Pedestrian or Rival Ojol at high speed (M6 safe anti-stuck!).
  public checkPlayerMutualKnockdown(
    playerX: number,
    playerZ: number,
    playerSpeed: number,
    playerElevation: number,
    invulnActive: boolean
  ): { kind: 'pedestrian' | 'rival'; name: string; nearPolice: boolean } | null {
    if (invulnActive || playerElevation > 0.8 || playerSpeed < 4.1) return null;

    const isNearPolice = this.policePosts.some(
      (pp) => Math.hypot(playerX - pp.x, playerZ - pp.z) <= pp.radius + 3
    );

    for (const npc of this.npcs) {
      if (!npc.collider.solid || npc.knockdownTimer > 0 || npc.kind === 'polisi') continue;
      const pos = npc.rig.root.position;
      const dx = pos.x - playerX;
      const dz = pos.z - playerZ;
      const d = Math.hypot(dx, dz);
      if (d < 1.15) {
        const nx = d > 0.01 ? dx / d : 1;
        const nz = d > 0.01 ? dz / d : 0;
        npc.knockdownTimer = 2.1;
        npc.knockdownDirX = nx;
        npc.knockdownDirZ = nz;
        npc.collider.solid = false;
        pos.x += nx * 0.65;
        pos.z += nz * 0.65;
        npc.rig.expression.triggerState('angry', 4.0);
        this.addSpeech(
          `kd_${npc.id}`,
          npc.speaker,
          'Aduh! Punggung saya! Lihat jalan dong Bang!',
          'angry',
          pos.x,
          1.75,
          pos.z,
          3.8,
          3
        );
        return { kind: 'pedestrian', name: npc.speaker, nearPolice: isNearPolice };
      }
    }

    for (const ojol of this.rivalOjols) {
      if (!ojol.collider.solid || ojol.knockdownTimer > 0) continue;
      const pos = ojol.rig.root.position;
      const dx = pos.x - playerX;
      const dz = pos.z - playerZ;
      const d = Math.hypot(dx, dz);
      if (d < 1.38) {
        const nx = d > 0.01 ? dx / d : 1;
        const nz = d > 0.01 ? dz / d : 0;
        ojol.knockdownTimer = 2.2;
        ojol.collider.solid = false;
        pos.x += nx * 0.75;
        pos.z += nz * 0.75;
        ojol.rig.expression?.triggerState('angry', 4.0);
        this.addSpeech(
          `kd_${ojol.id}`,
          ojol.name,
          'Waduh! Motor saya lecet bro! Hati-hati dong!',
          'angry',
          pos.x,
          1.9,
          pos.z,
          3.8,
          3
        );
        return { kind: 'rival', name: ojol.name, nearPolice: isNearPolice };
      }
    }

    return null;
  }

  private isInsideFlyoverZone(x: number, z: number): boolean {
    const f = this.flyoverExclusion;
    return x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ;
  }

  public resetDailyRivalScores(): void {
    for (const ojol of this.rivalOjols) {
      ojol.delivered = 0;
      ojol.earnings = 0;
      ojol.racingPickup = null;
      ojol.scoreTimer = 26 + Math.random() * 22;
    }
    for (const b of this.begals) {
      b.state = 'dormant';
      b.stateTimer = 0;
      b.globalCooldown = 28 + Math.random() * 25;
      b.rig.root.visible = false;
      b.collider.solid = false;
    }
    this.jamPhase = 'clear';
    this.activeJamIdx = -1;
    this.jamTimer = 11.0;
    this.jamBottleneckRig.root.visible = false;
    this.jamBottleneckCollider.solid = false;
  }

  public getLeaderboard(
    playerDelivered: number,
    playerEarnings: number,
    playerName = 'Kamu'
  ): OjolRankEntry[] {
    const entries: OjolRankEntry[] = [
      {
        id: 'player',
        name: `${playerName} (Kamu)`,
        brand: 'Kurir Mandiri',
        delivered: playerDelivered,
        earnings: playerEarnings,
        isPlayer: true,
      },
      ...this.rivalOjols.map((o) => ({
        id: o.id,
        name: o.name,
        brand: o.brand,
        delivered: o.delivered,
        earnings: o.earnings,
        isPlayer: false,
      })),
    ];

    entries.sort((a, b) => {
      if (b.delivered !== a.delivered) return b.delivered - a.delivered;
      return b.earnings - a.earnings;
    });
    return entries;
  }

  public getMinimapDots(): {
    ojols: { x: number; z: number; racing: boolean }[];
    begals: { x: number; z: number; chasing: boolean }[];
    ghosts: { x: number; z: number }[];
  } {
    return {
      ojols: this.rivalOjols.map((o) => ({
        x: o.rig.root.position.x,
        z: o.rig.root.position.z,
        racing: o.racingPickup !== null,
      })),
      begals: this.begals
        .filter((b) => b.state === 'chasing' || (b.state === 'patrol' && b.rig.root.visible))
        .map((b) => ({
          x: b.rig.root.position.x,
          z: b.rig.root.position.z,
          chasing: b.state === 'chasing',
        })),
      ghosts: this.ghosts
        .filter((g) => g.rig.root.visible)
        .map((g) => ({
          x: g.rig.root.position.x,
          z: g.rig.root.position.z,
        })),
    };
  }

  public assignContestedPickup(pickupX: number, pickupZ: number): string | null {
    this.clearContestedPickup();
    let best: RivalOjolAgent | null = null;
    let bestScore = Infinity;

    for (const ojol of this.rivalOjols) {
      const d = Math.hypot(
        ojol.rig.root.position.x - pickupX,
        ojol.rig.root.position.z - pickupZ
      );
      const score = Math.abs(d - 42);
      if (score < bestScore) {
        bestScore = score;
        best = ojol;
      }
    }
    if (!best) return null;
    best.racingPickup = { x: pickupX, z: pickupZ };
    return best.name;
  }

  public clearContestedPickup(): void {
    for (const ojol of this.rivalOjols) {
      ojol.racingPickup = null;
    }
  }

  public announcePoliceFine(post: PolicePost): void {
    this.addSpeech(
      `fine_${post.id}`,
      'Polantas Sinarjaya',
      'PRIIIT! Motor dilarang naik trotoar! Tilang Rp15.000!',
      'police',
      post.x,
      1.95,
      post.z,
      4.0
    );
  }

  public announceWarkopBanter(warkop: WarkopSpot): void {
    const lines = [
      'Kopi item panas Rp4.000! Segar lagi buat narik!',
      'Mantap Kang, istirahat bentar biar gak ngantuk!',
      'Ngetem dulu Kang, bentar lagi orderan rame!',
    ];
    const text = lines[Math.floor(Math.random() * lines.length)];
    this.addSpeech(
      `coffee_${warkop.id}`,
      warkop.name,
      text,
      'happy',
      warkop.x,
      1.9,
      warkop.z,
      3.5
    );
  }

  private addSpeech(
    id: string,
    speaker: string,
    text: string,
    tone: ActiveSpeech['tone'],
    x: number,
    y: number,
    z: number,
    ttl = 3.2,
    priority = 1
  ): void {
    const existing = this.activeSpeeches.find((s) => s.id === id);
    if (existing) {
      existing.text = text;
      existing.tone = tone;
      existing.priority = Math.max(existing.priority, priority);
      existing.worldPos.set(x, y, z);
      existing.ttl = ttl;
      return;
    }
    this.activeSpeeches.push({
      id,
      speaker,
      text,
      tone,
      priority,
      worldPos: new THREE.Vector3(x, y, z),
      ttl,
    });
  }

  private initDynamicJamSystem(): void {
    const pt = (gx: number, gz: number) => gridToWorld(gx, gz);

    // 5 realistic bottleneck traffic jam corridors with exact lane-aligned head coordinates (left-hand traffic laneOffset = 1.2u!).
    const makeZCorridor = (
      name: string,
      cause: string,
      gxCenter: number,
      gzStart: number,
      gzEnd: number,
      laneGap: number,
      headGz: number,
      queueFromNode: string,
      queueToNode: string
    ): JamCorridorDef => {
      const c = pt(gxCenter, (gzStart + gzEnd) * 0.5);
      const p0 = pt(gxCenter, gzStart);
      const p1 = pt(gxCenter, gzEnd);
      const hp = pt(gxCenter, headGz);
      // Driving South (+Z): Indonesian left lane is +X (+1.2u) so bottleneck sits squarely in the southbound left lane!
      return {
        name,
        cause,
        axis: 'z',
        dir: 1,
        centerA: c.x,
        laneOffsets: [-laneGap, laneGap],
        startPos: p0.z,
        endPos: p1.z,
        minX: c.x - laneGap - 1.2,
        maxX: c.x + laneGap + 1.2,
        minZ: Math.min(p0.z, p1.z) - 2,
        maxZ: Math.max(p0.z, p1.z) + 2,
        headX: hp.x + 1.2,
        headZ: hp.z,
        headYaw: 0,
        queueFromNode,
        queueToNode,
      };
    };

    const makeXCorridor = (
      name: string,
      cause: string,
      gzCenter: number,
      gxStart: number,
      gxEnd: number,
      laneGap: number,
      headGx: number,
      queueFromNode: string,
      queueToNode: string
    ): JamCorridorDef => {
      const c = pt((gxStart + gxEnd) * 0.5, gzCenter);
      const p0 = pt(gxStart, gzCenter);
      const p1 = pt(gxEnd, gzCenter);
      const hp = pt(headGx, gzCenter);
      // Driving East (+X): Indonesian left lane is -Z (-1.2u)!
      return {
        name,
        cause,
        axis: 'x',
        dir: 1,
        centerA: c.z,
        laneOffsets: [-laneGap, laneGap],
        startPos: p0.x,
        endPos: p1.x,
        minX: Math.min(p0.x, p1.x) - 2,
        maxX: Math.max(p0.x, p1.x) + 2,
        minZ: c.z - laneGap - 1.2,
        maxZ: c.z + laneGap + 1.2,
        headX: hp.x,
        headZ: hp.z - 1.2,
        headYaw: Math.PI / 2,
        queueFromNode,
        queueToNode,
      };
    };

    this.jamCorridors.push(
      makeZCorridor('Arteri Melati Utara', 'Antrean Lampu Merah & Parkir Bahu Jalan', 13.5, 10, 44, 1.35, 39.5, 'n_1_1', 'n_1_2'),
      makeZCorridor('Arteri Melati Selatan', 'Parkir Mobil Bongkar Muat', 13.5, 51, 82, 1.35, 62.5, 'n_1_2', 'n_1_3'),
      makeZCorridor('Koridor Sinar Tengah', 'Parkir Bahu Jalan & Lampu Merah', 53.5, 29, 64, 1.35, 42.5, 'n_3_1', 'n_3_2'),
      makeXCorridor('Jl. Balai Utara & Sekolah', 'Parkir Jemputan & Lampu Merah', 25.5, 17, 50, 1.35, 46.5, 'n_2_1', 'n_3_1'),
      makeXCorridor('Jl. Pasar Sinar Selatan', 'Parkir Pengunjung Kuliner', 85.5, 17, 50, 1.35, 46.5, 'n_2_4', 'n_3_4')
    );
  }

  private activateJamBottleneck(cor: JamCorridorDef): void {
    this.jamBottleneckRig.root.position.set(cor.headX, 0, cor.headZ);
    this.jamBottleneckRig.root.rotation.y = cor.headYaw;
    this.jamBottleneckRig.root.visible = true;
    const facingZ = Math.abs(Math.cos(cor.headYaw)) > 0.5;
    const rx = facingZ ? 0.88 : 1.75;
    const rz = facingZ ? 1.75 : 0.88;
    this.jamBottleneckCollider.minX = cor.headX - rx;
    this.jamBottleneckCollider.maxX = cor.headX + rx;
    this.jamBottleneckCollider.minZ = cor.headZ - rz;
    this.jamBottleneckCollider.maxZ = cor.headZ + rz;
    this.jamBottleneckCollider.solid = true;
  }

  private clearJamBottleneck(): void {
    this.jamBottleneckRig.root.visible = false;
    this.jamBottleneckCollider.solid = false;
  }

  private isDrivableRoad(x: number, z: number): boolean {
    const k = getTileAtWorld(this.worldGrid, x, z);
    return k === 'asphalt' || k === 'cobble' || k === 'alley';
  }

  private isBusyVehicleRoad(x: number, z: number): boolean {
    const k = getTileAtWorld(this.worldGrid, x, z);
    return k === 'asphalt' || k === 'cobble';
  }

  private isPointBlockedForNpc(
    x: number,
    z: number,
    pad: number,
    parkedPlayerBox: ColliderBox | null,
    activePlayerBox: ColliderBox | null = null
  ): boolean {
    if (this.isInsideFlyoverZone(x, z)) return true;
    const nearby = this.staticColliderHash.queryPoint(x, z, pad + 0.2, this.tmpStaticQuery);
    for (let i = 0; i < nearby.length; i++) {
      const box = nearby[i];
      if (!box.solid) continue;
      if (x > box.minX - pad && x < box.maxX + pad && z > box.minZ - pad && z < box.maxZ + pad) {
        return true;
      }
    }
    if (activePlayerBox && activePlayerBox.solid) {
      const b = activePlayerBox;
      if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) {
        return true;
      }
    }
    if (parkedPlayerBox && parkedPlayerBox.solid) {
      const b = parkedPlayerBox;
      if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) {
        return true;
      }
    }
    for (const pv of this.parkedVehicles) {
      if (!pv.collider.solid) continue;
      if (Math.abs(x - pv.spec.x) > 3.2 || Math.abs(z - pv.spec.z) > 3.2) continue;
      const b = pv.collider;
      if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  private isVehicleBlockedByBuilding(x: number, z: number, pad = 1.05): boolean {
    const nearby = this.staticColliderHash.queryPoint(x, z, pad + 0.2, this.tmpStaticQuery);
    for (let i = 0; i < nearby.length; i++) {
      const box = nearby[i];
      if (!box.solid || box.kind !== 'building') continue;
      if (x > box.minX - pad && x < box.maxX + pad && z > box.minZ - pad && z < box.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  // Hard physical vehicle-to-vehicle AABB guard: makes clipping/stacking cars in jams mathematically impossible!
  private wouldVehicleOverlapAny(
    selfId: string,
    curX: number,
    curZ: number,
    candX: number,
    candZ: number,
    yaw: number,
    halfW: number,
    halfL: number,
    bumperGap = 0.24
  ): boolean {
    const facingZ = Math.abs(Math.cos(yaw)) > 0.5;
    const rx = (facingZ ? halfW : halfL) + bumperGap;
    const rz = (facingZ ? halfL : halfW) + bumperGap;
    const minX = candX - rx;
    const maxX = candX + rx;
    const minZ = candZ - rz;
    const maxZ = candZ + rz;

    for (const other of this.traffic) {
      if (other.id === selfId || !other.collider.solid) continue;
      const b = other.collider;
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
        const op = other.rig.root.position;
        const curDistSq = (curX - op.x) * (curX - op.x) + (curZ - op.z) * (curZ - op.z);
        const nextDistSq = (candX - op.x) * (candX - op.x) + (candZ - op.z) * (candZ - op.z);
        // Allow moving strictly apart if two vehicles ever started grazing, block moving closer/into each other!
        if (nextDistSq <= curDistSq + 0.02) return true;
      }
    }
    for (const pv of this.parkedVehicles) {
      if (!pv.collider.solid) continue;
      const b = pv.collider;
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
        const curDistSq = (curX - pv.spec.x) * (curX - pv.spec.x) + (curZ - pv.spec.z) * (curZ - pv.spec.z);
        const nextDistSq = (candX - pv.spec.x) * (candX - pv.spec.x) + (candZ - pv.spec.z) * (candZ - pv.spec.z);
        if (nextDistSq <= curDistSq + 0.02) return true;
      }
    }
    if (this.jamBottleneckCollider.solid) {
      const b = this.jamBottleneckCollider;
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
        const bx = (b.minX + b.maxX) * 0.5;
        const bz = (b.minZ + b.maxZ) * 0.5;
        const curDistSq = (curX - bx) * (curX - bx) + (curZ - bz) * (curZ - bz);
        const nextDistSq = (candX - bx) * (candX - bx) + (candZ - bz) * (candZ - bz);
        if (nextDistSq <= curDistSq + 0.02) return true;
      }
    }
    for (const ojol of this.rivalOjols) {
      if (ojol.id === selfId || !ojol.collider.solid || ojol.knockdownTimer > 0) continue;
      const b = ojol.collider;
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
        const op = ojol.rig.root.position;
        const curDistSq = (curX - op.x) * (curX - op.x) + (curZ - op.z) * (curZ - op.z);
        const nextDistSq = (candX - op.x) * (candX - op.x) + (candZ - op.z) * (candZ - op.z);
        if (nextDistSq <= curDistSq + 0.02) return true;
      }
    }
    for (const sc of this.spbuCars) {
      if (sc.id === selfId || !sc.collider.solid || sc.state === 'cooldown') continue;
      const b = sc.collider;
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
        const op = sc.rig.root.position;
        const curDistSq = (curX - op.x) * (curX - op.x) + (curZ - op.z) * (curZ - op.z);
        const nextDistSq = (candX - op.x) * (candX - op.x) + (candZ - op.z) * (candZ - op.z);
        if (nextDistSq <= curDistSq + 0.02) return true;
      }
    }
    for (const sb of this.spbuBikes) {
      if (sb.id === selfId || !sb.collider.solid || sb.state === 'cooldown') continue;
      const b = sb.collider;
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
        const op = sb.rig.root.position;
        const curDistSq = (curX - op.x) * (curX - op.x) + (curZ - op.z) * (curZ - op.z);
        const nextDistSq = (candX - op.x) * (candX - op.x) + (candZ - op.z) * (candZ - op.z);
        if (nextDistSq <= curDistSq + 0.02) return true;
      }
    }
    if (this.activeRoadworkRef) {
      const rw = this.activeRoadworkRef;
      const rwMinX = rw.x - rw.halfW;
      const rwMaxX = rw.x + rw.halfW;
      const rwMinZ = rw.z - rw.halfD;
      const rwMaxZ = rw.z + rw.halfD;
      if (maxX > rwMinX && minX < rwMaxX && maxZ > rwMinZ && minZ < rwMaxZ) {
        const curDistSq = (curX - rw.x) * (curX - rw.x) + (curZ - rw.z) * (curZ - rw.z);
        const nextDistSq = (candX - rw.x) * (candX - rw.x) + (candZ - rw.z) * (candZ - rw.z);
        if (nextDistSq <= curDistSq + 0.02) return true;
      }
    }
    return false;
  }

  public getPedestrianHealth(): {
    graphNodes: number;
    graphEdges: number;
    totalNpcs: number;
    stuckNpcs: number;
  } {
    let edges = 0;
    for (const n of this.pedNodes) edges += n.neighbors.length;
    let stuck = 0;
    for (const npc of this.npcs) {
      if (npc.collider.solid && npc.stuckTimer > 0.6) stuck++;
    }
    return {
      graphNodes: this.pedNodes.length,
      graphEdges: Math.floor(edges / 2),
      totalNpcs: this.npcs.length,
      stuckNpcs: stuck,
    };
  }

  public getVehicleOverlapCount(): number {
    let count = 0;
    for (let i = 0; i < this.traffic.length; i++) {
      const a = this.traffic[i];
      if (!a.collider.solid) continue;
      for (let j = i + 1; j < this.traffic.length; j++) {
        const b = this.traffic[j];
        if (!b.collider.solid) continue;
        if (
          a.collider.maxX > b.collider.minX + 0.05 &&
          a.collider.minX < b.collider.maxX - 0.05 &&
          a.collider.maxZ > b.collider.minZ + 0.05 &&
          a.collider.minZ < b.collider.maxZ - 0.05
        ) {
          count++;
        }
      }
    }
    return count;
  }

  public forceTrafficJamForInspection(corridorIdx = 2): ActiveJamInfo | null {
    const idx = Math.max(0, Math.min(this.jamCorridors.length - 1, corridorIdx));
    this.activeJamIdx = idx;
    this.lastJamIdx = idx;
    this.jamPhase = 'packed';
    this.jamTimer = 38;
    this.jamWaveTimer = 0;
    const c = this.jamCorridors[idx];
    this.activateJamBottleneck(c);

    // Arrange 5 existing persistent vehicles cleanly bumper-to-bumper behind the stalled angkot (ZERO overlap!).
    const fromN = this.carRoadGraph.get(c.queueFromNode);
    const toN = this.carRoadGraph.get(c.queueToNode);
    if (fromN && toN) {
      const fwdX = Math.sin(c.headYaw);
      const fwdZ = Math.cos(c.headYaw);
      const laneLeftX = fwdZ;
      const laneLeftZ = -fwdX;
      // Clear any cars currently sitting right inside the same-lane queue footprint so placed slots never overlap!
      const clearCorridorCars: TrafficAgent[] = [];
      for (const v of this.traffic) {
        const vp = v.rig.root.position;
        const relX = vp.x - c.headX;
        const relZ = vp.z - c.headZ;
        const alongBack = -(relX * fwdX + relZ * fwdZ);
        const lat = Math.abs(relX * laneLeftX + relZ * laneLeftZ);
        if (alongBack >= -3.5 && alongBack <= 28.0 && lat < 2.3) {
          clearCorridorCars.push(v);
        }
      }
      const candidates = [
        ...clearCorridorCars,
        ...this.traffic.filter((v) => !clearCorridorCars.includes(v)),
      ];

      let placed = 0;
      const usedSet = new Set<TrafficAgent>();
      for (const v of candidates) {
        if (placed >= 5) break;
        const qx = c.headX - fwdX * (4.85 + placed * 4.65);
        const qz = c.headZ - fwdZ * (4.85 + placed * 4.65);
        if (!this.isDrivableRoad(qx, qz) || this.isVehicleBlockedByBuilding(qx, qz, 1.0)) continue;
        // Skip if colliding with a parked vehicle on the curb.
        let hitsParked = false;
        for (const pv of this.parkedVehicles) {
          if (!pv.collider.solid) continue;
          if (Math.hypot(pv.spec.x - qx, pv.spec.z - qz) < 2.6) {
            hitsParked = true;
            break;
          }
        }
        if (hitsParked) continue;
        v.fromNode = c.queueFromNode;
        v.toNode = c.queueToNode;
        v.prevNode = c.queueFromNode;
        v.rig.root.position.set(qx, 0, qz);
        v.rig.root.rotation.y = c.headYaw;
        v.currentSpeed = 0;
        v.honkCooldown = 0.25 + placed * 0.55;
        v.collider.solid = true;
        const fz = Math.abs(Math.cos(c.headYaw)) > 0.5;
        const rx = fz ? v.rig.halfWidth : v.rig.halfLength;
        const rz = fz ? v.rig.halfLength : v.rig.halfWidth;
        v.collider.minX = qx - rx;
        v.collider.maxX = qx + rx;
        v.collider.minZ = qz - rz;
        v.collider.maxZ = qz + rz;
        usedSet.add(v);
        placed++;
      }
      // Move any leftover corridor car beyond the 5 queued cars cleanly to the far West avenue.
      let spill = 0;
      for (const v of clearCorridorCars) {
        if (usedSet.has(v)) continue;
        const n0 = this.carRoadGraph.get('n_0_1');
        const n1 = this.carRoadGraph.get('n_0_2');
        if (!n0 || !n1) continue;
        const sp = this.getLanePoint(n0, n1, 0.25 + spill * 0.28, 1.2);
        v.fromNode = 'n_0_1';
        v.toNode = 'n_0_2';
        v.rig.root.position.set(sp.x, 0, sp.z);
        v.rig.root.rotation.y = Math.atan2(n1.x - n0.x, n1.z - n0.z);
        v.collider.minX = sp.x - v.rig.halfWidth;
        v.collider.maxX = sp.x + v.rig.halfWidth;
        v.collider.minZ = sp.z - v.rig.halfLength;
        v.collider.maxZ = sp.z + v.rig.halfLength;
        spill++;
      }
    }

    return {
      corridorName: c.name,
      cause: c.cause,
      minX: c.minX,
      maxX: c.maxX,
      minZ: c.minZ,
      maxZ: c.maxZ,
      remainingSec: 38,
    };
  }

  private rebuildNpcSpatialBuckets(): void {
    for (const arr of this.npcBuckets.values()) arr.length = 0;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.collider.solid || npc.knockdownTimer > 0) continue;
      const cx = Math.floor(npc.rig.root.position.x * 0.25);
      const cz = Math.floor(npc.rig.root.position.z * 0.25);
      const key = ((cx + 256) << 10) | (cz + 256);
      let bucket = this.npcBuckets.get(key);
      if (!bucket) {
        bucket = [];
        this.npcBuckets.set(key, bucket);
      }
      bucket.push(npc);
    }
  }

  private queryNearbyNpcs(x: number, z: number): StreetNpcAgent[] {
    const out = this.tmpNpcNeighbors;
    out.length = 0;
    const cx = Math.floor(x * 0.25);
    const cz = Math.floor(z * 0.25);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = ((cx + dx + 256) << 10) | (cz + dz + 256);
        const bucket = this.npcBuckets.get(key);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) out.push(bucket[i]);
      }
    }
    return out;
  }

  private pushOutOfBox(pos: THREE.Vector3, box: ColliderBox, pad: number): boolean {
    const cx = Math.max(box.minX, Math.min(pos.x, box.maxX));
    const cz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq >= pad * pad) return false;
    const dist = Math.sqrt(dSq);
    if (dist > 0.0005) {
      const push = pad - dist + 0.025;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      const left = Math.abs(pos.x - box.minX);
      const right = Math.abs(box.maxX - pos.x);
      const top = Math.abs(pos.z - box.minZ);
      const bot = Math.abs(box.maxZ - pos.z);
      const m = Math.min(left, right, top, bot);
      if (m === left) pos.x = box.minX - pad - 0.025;
      else if (m === right) pos.x = box.maxX + pad + 0.025;
      else if (m === top) pos.z = box.minZ - pad - 0.025;
      else pos.z = box.maxZ + pad + 0.025;
    }
    return true;
  }

  private resolveNpcWorldCollision(
    pos: THREE.Vector3,
    pad: number,
    parkedPlayerBox: ColliderBox | null,
    activePlayerBox: ColliderBox | null = null
  ): boolean {
    let collided = false;
    for (let pass = 0; pass < 2; pass++) {
      const nearby = this.staticColliderHash.queryPoint(pos.x, pos.z, pad + 0.35, this.tmpStaticQuery);
      for (let i = 0; i < nearby.length; i++) {
        const box = nearby[i];
        if (!box.solid) continue;
        if (this.pushOutOfBox(pos, box, pad)) collided = true;
      }
      if (activePlayerBox && activePlayerBox.solid) {
        if (this.pushOutOfBox(pos, activePlayerBox, pad + 0.08)) collided = true;
      }
      if (parkedPlayerBox && parkedPlayerBox.solid) {
        if (this.pushOutOfBox(pos, parkedPlayerBox, pad + 0.05)) collided = true;
      }
      for (let i = 0; i < this.parkedVehicles.length; i++) {
        const pv = this.parkedVehicles[i];
        if (!pv.collider.solid) continue;
        if (Math.abs(pos.x - pv.spec.x) > 3.2 || Math.abs(pos.z - pv.spec.z) > 3.2) continue;
        if (this.pushOutOfBox(pos, pv.collider, pad)) collided = true;
      }
      for (let i = 0; i < this.traffic.length; i++) {
        const v = this.traffic[i];
        if (!v.collider.solid) continue;
        const vp = v.rig.root.position;
        if (Math.abs(pos.x - vp.x) > 3.4 || Math.abs(pos.z - vp.z) > 3.4) continue;
        if (this.pushOutOfBox(pos, v.collider, pad)) collided = true;
      }
      for (let i = 0; i < this.rivalOjols.length; i++) {
        const o = this.rivalOjols[i];
        if (!o.collider.solid || o.knockdownTimer > 0) continue;
        const op = o.rig.root.position;
        if (Math.abs(pos.x - op.x) > 2.2 || Math.abs(pos.z - op.z) > 2.2) continue;
        if (this.pushOutOfBox(pos, o.collider, pad)) collided = true;
      }
    }
    return collided;
  }

  private findApproachingVehicleYaw(
    x: number,
    z: number,
    playerX: number,
    playerZ: number,
    playerSpeed: number,
    playerElevation: number
  ): number | null {
    if (playerElevation < 0.8 && playerSpeed > 1.4 && Math.hypot(playerX - x, playerZ - z) < 6.0) {
      return Math.atan2(playerX - x, playerZ - z);
    }
    for (const v of this.traffic) {
      if (!v.collider.solid || v.currentSpeed < 0.6) continue;
      const vp = v.rig.root.position;
      const d = Math.hypot(vp.x - x, vp.z - z);
      if (d < 6.8) {
        // Check if vehicle is actually heading toward the crossing point!
        const fx = Math.sin(v.rig.root.rotation.y);
        const fz = Math.cos(v.rig.root.rotation.y);
        const dot = ((x - vp.x) * fx + (z - vp.z) * fz) / Math.max(0.1, d);
        if (dot > 0.25) return Math.atan2(vp.x - x, vp.z - z);
      }
    }
    for (const ojol of this.rivalOjols) {
      if (!ojol.collider.solid || ojol.knockdownTimer > 0) continue;
      const op = ojol.rig.root.position;
      if (Math.hypot(op.x - x, op.z - z) < 5.5) {
        return Math.atan2(op.x - x, op.z - z);
      }
    }
    return null;
  }

  private isStaticObstacleAt(x: number, z: number, pad: number): boolean {
    if (this.isInsideFlyoverZone(x, z)) return true;
    const nearby = this.staticColliderHash.queryPoint(x, z, pad + 0.2, this.tmpStaticQuery);
    for (let i = 0; i < nearby.length; i++) {
      const box = nearby[i];
      if (!box.solid) continue;
      if (x > box.minX - pad && x < box.maxX + pad && z > box.minZ - pad && z < box.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  private isPedSegmentClear(ax: number, az: number, bx: number, bz: number): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    if (dist < 0.5) return false;
    const steps = Math.max(2, Math.ceil(dist / 0.55));
    let roadSteps = 0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      if (this.isStaticObstacleAt(sx, sz, 0.42)) return false;
      const tile = getTileAtWorld(this.worldGrid, sx, sz);
      if (tile === 'grass') return false;
      if (tile === 'asphalt' || tile === 'cobble') roadSteps++;
    }
    // Allow short orthogonal crosswalk crossings (<= 10.5u across an avenue), NEVER long walks down asphalt!
    if (roadSteps > 0 && dist > 10.5) return false;
    return true;
  }

  private buildPedestrianGraph(): void {
    const pedXs = [11.2, 16.2, 29.2, 34.2, 51.2, 56.2, 67.2, 70.2, 79.2, 82.2, 89.2];
    const pedZs = [5.2, 10.2, 23.2, 28.2, 41.2, 45.2, 50.2, 65.2, 70.2, 83.2, 88.2];
    const gridNodeId = new Map<string, number>();

    const addNode = (gx: number, gz: number, key?: string): number => {
      const p = gridToWorld(gx, gz);
      const tile = getTileAtWorld(this.worldGrid, p.x, p.z);
      if (tile === 'grass' || this.isStaticObstacleAt(p.x, p.z, 0.44)) return -1;
      const id = this.pedNodes.length;
      this.pedNodes.push({ id, x: p.x, z: p.z, neighbors: [] });
      if (key) gridNodeId.set(key, id);
      return id;
    };

    const linkIfClear = (idA: number, idB: number) => {
      if (idA < 0 || idB < 0 || idA === idB) return;
      const a = this.pedNodes[idA];
      const b = this.pedNodes[idB];
      if (a.neighbors.includes(idB)) return;
      if (!this.isPedSegmentClear(a.x, a.z, b.x, b.z)) return;
      a.neighbors.push(idB);
      b.neighbors.push(idA);
    };

    for (let zi = 0; zi < pedZs.length; zi++) {
      for (let xi = 0; xi < pedXs.length; xi++) {
        addNode(pedXs[xi], pedZs[zi], `${xi}_${zi}`);
      }
    }

    for (let zi = 0; zi < pedZs.length; zi++) {
      for (let xi = 0; xi < pedXs.length; xi++) {
        const cur = gridNodeId.get(`${xi}_${zi}`) ?? -1;
        if (cur < 0) continue;
        if (xi + 1 < pedXs.length) {
          const right = gridNodeId.get(`${xi + 1}_${zi}`) ?? -1;
          linkIfClear(cur, right);
        }
        if (zi + 1 < pedZs.length) {
          const down = gridNodeId.get(`${xi}_${zi + 1}`) ?? -1;
          linkIfClear(cur, down);
        }
      }
    }

    const extraPts: [number, number][] = [
      [39.5, 41.2],
      [45.5, 41.2],
      [42.5, 23.2],
      [42.5, 83.2],
      [42.5, 65.2],
      [42.5, 70.2],
      [22.5, 28.2],
      [22.5, 65.2],
      [22.5, 83.2],
    ];
    for (const [gx, gz] of extraPts) {
      const nid = addNode(gx, gz);
      if (nid < 0) continue;
      const n = this.pedNodes[nid];
      for (let j = 0; j < nid; j++) {
        const other = this.pedNodes[j];
        const aligned = Math.abs(n.x - other.x) < 1.8 || Math.abs(n.z - other.z) < 1.8;
        if (aligned && Math.hypot(n.x - other.x, n.z - other.z) < 20) {
          linkIfClear(nid, j);
        }
      }
    }
  }

  private findNearestPedNode(x: number, z: number): number {
    let best = -1;
    let bestDist = Infinity;
    for (const n of this.pedNodes) {
      if (n.neighbors.length === 0) continue;
      const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = n.id;
      }
    }
    return best;
  }

  private buildSidewalkPath(
    fromX: number,
    fromZ: number,
    targetHubKey: string
  ): { x: number; z: number }[] {
    const hub = LIVING_HUBS[targetHubKey] ?? LIVING_HUBS.alun_alun;
    const baseDest = gridToWorld(hub.gx, hub.gz);
    const startId = this.findNearestPedNode(fromX, fromZ);
    const goalId = this.findNearestPedNode(baseDest.x, baseDest.z);

    if (startId < 0 || goalId < 0 || startId === goalId) {
      if (startId >= 0) {
        const s = this.pedNodes[startId];
        const nbId = s.neighbors[Math.floor(Math.random() * s.neighbors.length)];
        if (nbId !== undefined) {
          const nb = this.pedNodes[nbId];
          return [{ x: nb.x, z: nb.z }];
        }
      }
      return [{ x: fromX, z: fromZ }];
    }

    const count = this.pedNodes.length;
    const parent = new Int32Array(count).fill(-1);
    const visited = new Uint8Array(count);
    const queue: number[] = [startId];
    visited[startId] = 1;
    let found = false;

    for (let head = 0; head < queue.length; head++) {
      const cur = queue[head];
      if (cur === goalId) {
        found = true;
        break;
      }
      for (const nb of this.pedNodes[cur].neighbors) {
        if (!visited[nb]) {
          visited[nb] = 1;
          parent[nb] = cur;
          queue.push(nb);
        }
      }
    }

    if (!found) {
      const s = this.pedNodes[startId];
      const nbId = s.neighbors[Math.floor(Math.random() * s.neighbors.length)];
      if (nbId !== undefined) {
        const nb = this.pedNodes[nbId];
        return [{ x: nb.x, z: nb.z }];
      }
      return [{ x: fromX, z: fromZ }];
    }

    const nodeIds: number[] = [];
    for (let cur = goalId; cur !== -1; cur = parent[cur]) {
      nodeIds.push(cur);
    }
    nodeIds.reverse();

    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i < nodeIds.length; i++) {
      const n = this.pedNodes[nodeIds[i]];
      if (i === 0 && Math.hypot(n.x - fromX, n.z - fromZ) < 1.4) continue;
      pts.push({ x: n.x, z: n.z });
    }
    if (pts.length === 0) {
      const gn = this.pedNodes[goalId];
      pts.push({ x: gn.x, z: gn.z });
    }
    return pts;
  }

  private assignNewNpcGoal(npc: StreetNpcAgent, hour: number, forceShelter = false): void {
    const seed = this.aiDirector?.nextSeed();
    let chosenHub = seed?.goalHub ?? LIVING_HUB_KEYS[Math.floor(Math.random() * LIVING_HUB_KEYS.length)];

    if (forceShelter) {
      // Pick the closest sheltered canopy hub during heavy rain!
      const px = npc.rig.root.position.x;
      const pz = npc.rig.root.position.z;
      let nearest = SHELTER_HUB_KEYS[0];
      let minD = Infinity;
      for (const k of SHELTER_HUB_KEYS) {
        const h = LIVING_HUBS[k];
        const pt = gridToWorld(h.gx, h.gz);
        const d = Math.hypot(pt.x - px, pt.z - pz);
        if (d < minD) {
          minD = d;
          nearest = k;
        }
      }
      chosenHub = nearest;
      npc.rainSeeking = true;
    } else if (!LIVING_HUBS[chosenHub] || chosenHub === npc.goalHubKey) {
      const pool =
        hour < 10.5
          ? ['sekolah', 'warkop_utara', 'sinar_tengah', 'spbu', 'alun_alun']
          : hour < 15.5
            ? ['warung_selatan', 'alun_alun', 'sinar_tengah', 'bengkel', 'warkop_oding']
            : hour < 20.5
              ? ['pasar_malam', 'alun_alun', 'warkop_oding', 'bukit_sinar', 'warung_selatan']
              : ['kontrakan', 'warkop_oding', 'arteri_barat', 'sinar_tengah'];
      chosenHub = pool[Math.floor(Math.random() * pool.length)];
      npc.rainSeeking = false;
    } else {
      npc.rainSeeking = false;
    }

    npc.goalHubKey = chosenHub;
    const hubDef = LIVING_HUBS[chosenHub] ?? LIVING_HUBS.alun_alun;
    npc.hubActivity = npc.kind === 'jogger' ? 'stretch' : hubDef.activity;
    const hubPos = gridToWorld(hubDef.gx, hubDef.gz);
    const facePos = gridToWorld(hubDef.faceGx, hubDef.faceGz);
    npc.hubFaceYaw = Math.atan2(facePos.x - hubPos.x, facePos.z - hubPos.z);

    const activityLines: Record<HubActivity, string[]> = {
      shop: [
        'Bu, bungkus satu porsi sama es teh ya!',
        'Gorengannya masih anget kan Mang?',
        'Pedas sedang aja ya Bu, makasih!',
      ],
      coffee: [
        'Kopi item satu gelas Mang, santai dulu!',
        'Ngadem sebentar sambil cek HP di Warkop.',
      ],
      stretch: [
        'Peregangan dulu bentar biar gak kram!',
        'Segar banget udara Sinarjaya hari ini!',
      ],
      social: [
        'Ramai banget hari ini di sekitar sini ya!',
        'Ketemu tetangga, ngobrol sebentar ah.',
      ],
      observe: [
        'Suasana kota Sinarjaya makin rapi aja nih.',
        'Lagi nunggu jemputan di pinggir jalan.',
      ],
    };
    if (seed) {
      if (npc.kind === 'walker' || npc.kind === 'pkl_buyer' || npc.kind === 'ibu' || npc.kind === 'kantor') {
        npc.speaker = seed.name;
      }
      npc.banterLine = forceShelter
        ? 'Hujan deras nih, berteduh dulu ah di kanopi!'
        : Math.random() < 0.55
          ? activityLines[npc.hubActivity][Math.floor(Math.random() * activityLines[npc.hubActivity].length)]
          : seed.banter;
      npc.dodgeLine = seed.dodgeLine;
    } else if (!forceShelter) {
      npc.banterLine =
        activityLines[npc.hubActivity][Math.floor(Math.random() * activityLines[npc.hubActivity].length)];
    }
    npc.goalPath = this.buildSidewalkPath(npc.rig.root.position.x, npc.rig.root.position.z, chosenHub);
    npc.stuckTimer = 0;
  }

  private pickNextRoadNode(
    graph: Map<string, RoadNode>,
    fromId: string,
    curId: string,
    biasTarget?: { x: number; z: number } | null
  ): string {
    const node = graph.get(curId);
    if (!node || node.neighbors.length === 0) return curId;
    const prev = graph.get(fromId);
    const nonReverse = node.neighbors.filter((n) => n !== fromId);
    const pool = nonReverse.length > 0 ? nonReverse : node.neighbors;
    if (pool.length === 1 || !prev) {
      return pool[Math.floor(Math.random() * pool.length)];
    }
    if (biasTarget && Math.random() < 0.58) {
      let bestId = pool[0];
      let bestDist = Infinity;
      for (const nid of pool) {
        const nb = graph.get(nid)!;
        const d = Math.hypot(nb.x - biasTarget.x, nb.z - biasTarget.z);
        if (d < bestDist) {
          bestDist = d;
          bestId = nid;
        }
      }
      if (bestDist < Math.hypot(node.x - biasTarget.x, node.z - biasTarget.z) + 18) {
        return bestId;
      }
    }
    const inDx = node.x - prev.x;
    const inDz = node.z - prev.z;
    const inLen = Math.max(0.01, Math.hypot(inDx, inDz));
    const straight = pool.find((nid) => {
      const nb = graph.get(nid)!;
      const dot = ((nb.x - node.x) * inDx + (nb.z - node.z) * inDz) / (Math.max(0.01, Math.hypot(nb.x - node.x, nb.z - node.z)) * inLen);
      return dot > 0.7;
    });
    if (straight && Math.random() < 0.54) return straight;
    const turns = pool.filter((nid) => nid !== straight);
    const pickFrom = turns.length > 0 ? turns : pool;
    return pickFrom[Math.floor(Math.random() * pickFrom.length)];
  }

  private getLanePoint(from: RoadNode, to: RoadNode, t: number, laneOffset = 1.2): { x: number; z: number } {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    // Indonesian left-hand driving lane offset (1.2u on 6.4u avenues) so opposing lanes glide cleanly side-by-side!
    const leftX = dz / len;
    const leftZ = -dx / len;
    return {
      x: THREE.MathUtils.lerp(from.x, to.x, t) + leftX * laneOffset,
      z: THREE.MathUtils.lerp(from.z, to.z, t) + leftZ * laneOffset,
    };
  }

  private spawnTraffic(mats: SharedMaterialLibrary): void {
    // 24 persistent real Angkots & Cars roaming cleanly across the 4x5 main avenue grid (ZERO cars inside SPBU!).
    const seedEdges: [string, string, boolean, number, boolean, number][] = [
      ['n_1_0', 'n_1_1', true, 3.05, false, 0],
      ['n_1_1', 'n_1_2', true, 3.0, false, 1],
      ['n_1_2', 'n_1_3', true, 2.95, false, 2],
      ['n_1_4', 'n_1_3', false, 3.45, false, 3],
      ['n_0_1', 'n_0_2', false, 3.7, false, 4],
      ['n_0_3', 'n_0_2', true, 3.15, false, 5],
      ['n_2_0', 'n_2_1', false, 3.35, false, 0],
      ['n_2_1', 'n_2_2', true, 2.95, false, 1],
      ['rb_N', 'rb_E', false, 3.15, false, 2],
      ['n_2_4', 'rb_S', false, 3.3, false, 6],
      ['n_3_0', 'n_3_1', true, 2.9, false, 3],
      ['n_3_1', 'n_3_2', false, 3.25, false, 4],
      ['n_3_2', 'n_3_1', true, 2.95, false, 0],
      ['n_3_3', 'n_3_2', true, 2.9, false, 1],
      ['n_3_4', 'n_3_3', false, 3.2, false, 5],
      ['n_1_0', 'n_2_0', false, 3.5, false, 4],
      ['n_3_0', 'n_2_0', true, 3.0, false, 1],
      ['n_1_1', 'n_2_1', true, 2.95, false, 0],
      ['n_2_1', 'n_3_1', true, 3.0, false, 6],
      ['n_3_1', 'n_2_1', false, 3.25, false, 2],
      ['n_1_3', 'rb_W', false, 3.2, false, 3],
      ['n_3_3', 'rb_E', true, 2.9, false, 2],
      ['n_1_4', 'n_2_4', false, 3.15, false, 5],
      ['n_3_4', 'n_2_4', true, 2.9, false, 0],
      ['n_0_4', 'n_1_4', false, 3.55, true, 6],
      ['n_2_4', 'n_3_4', false, 3.4, true, 3],
    ];

    seedEdges.forEach(([fromId, toId, isAngkot, speed, weekendOnly, palette], idx) => {
      const from = this.carRoadGraph.get(fromId)!;
      const to = this.carRoadGraph.get(toId)!;
      const rig = createVehicleRig(mats, isAngkot, palette);
      const frac = 0.22 + ((idx * 0.27) % 0.56);
      const startPt = this.getLanePoint(from, to, frac, 1.2);
      const startYaw = Math.atan2(to.x - from.x, to.z - from.z);
      rig.root.position.set(startPt.x, 0, startPt.z);
      rig.root.rotation.y = startYaw;
      this.group.add(rig.root);

      const facingZ0 = Math.abs(Math.cos(startYaw)) > 0.5;
      const rx0 = facingZ0 ? rig.halfWidth : rig.halfLength;
      const rz0 = facingZ0 ? rig.halfLength : rig.halfWidth;
      const collider: ColliderBox = {
        minX: startPt.x - rx0,
        maxX: startPt.x + rx0,
        minZ: startPt.z - rz0,
        maxZ: startPt.z + rz0,
        kind: 'vehicle',
        solid: true,
        tag: isAngkot ? 'Angkot' : 'Mobil',
      };
      this.dynamicColliders.push(collider);

      this.traffic.push({
        id: `veh_${idx}`,
        rig,
        fromNode: fromId,
        toNode: toId,
        prevNode: fromId,
        plannedNextNode: null,
        turnSignal: 'none',
        baseSpeed: speed,
        currentSpeed: speed * 0.65,
        cruisePhase: idx * 1.17,
        weekendOnly,
        ngetemTimer: 0,
        ngetemCooldown: 38 + (idx % 6) * 7.5,
        halteStopTimer: 0,
        halteCooldown: 1.5 + (idx % 3) * 1.2,
        activeHalteId: null,
        passengersOnboard: isAngkot ? 1 + (idx % 3) : 0,
        yieldBoostTimer: 0,
        bumpPauseTimer: 0,
        waitTimer: 0,
        stopWaitTime: 0,
        reactionTimer: 0,
        wasBlockedStopped: false,
        deadlockSkipTimer: 0,
        honkCooldown: 3 + (idx % 5) * 2,
        bodyPitch: 0,
        bodyRoll: 0,
        collider,
      });
    });
  }

  private spawnStreetNpcs(
    texPack: ProceduralTexturePack,
    mats: SharedMaterialLibrary,
    policePosts: PolicePost[],
    warkopSpots: WarkopSpot[]
  ): void {
    const pt = (gx: number, gz: number) => gridToWorld(gx, gz);

    const registerNpc = (
      id: string,
      kind: StreetNpcAgent['kind'],
      speaker: string,
      rig: HumanNpcRig,
      home: { x: number; z: number },
      end: { x: number; z: number },
      speed: number,
      yaw = 0,
      pad = 0.34,
      cartWheels?: THREE.Group[],
      schedule: StreetNpcAgent['schedule'] = 'always'
    ) => {
      rig.root.position.set(home.x, 0, home.z);
      rig.root.rotation.y = yaw;
      this.group.add(rig.root);

      const collider: ColliderBox = {
        minX: home.x - pad,
        maxX: home.x + pad,
        minZ: home.z - pad,
        maxZ: home.z + pad,
        kind: 'npc',
        solid: true,
        tag: speaker,
      };
      this.dynamicColliders.push(collider);

      this.npcs.push({
        id,
        kind,
        schedule,
        speaker,
        rig,
        homeX: home.x,
        homeZ: home.z,
        endX: end.x,
        endZ: end.z,
        t: Math.random() * 0.6,
        dir: 1,
        speed,
        currentSpeed: 0,
        popRank:
          kind === 'polisi' || kind === 'ojol_warkop' || kind === 'satpam' || kind === 'sweeper' || kind === 'bengkel_cust'
            ? 0
            : (this.npcs.length * 0.37) % 1,
        actionTimer: 1.5 + Math.random() * 2,
        startledTimer: 0,
        bumpPauseTimer: 0,
        knockdownTimer: 0,
        knockdownDirX: 0,
        knockdownDirZ: 0,
        dodgeTimer: 0,
        dodgeX: 0,
        dodgeZ: 0,
        goalPath: [{ x: end.x, z: end.z }],
        goalHubKey: LIVING_HUB_KEYS[this.npcs.length % LIVING_HUB_KEYS.length],
        hubActivity: 'observe',
        hubFaceYaw: yaw,
        lingerTimer: Math.random() * 2.5,
        chatTimer: 0,
        chatCooldown: 6 + Math.random() * 14,
        chatPartnerYaw: 0,
        crossingWaitTimer: 0,
        onRoadCrossing: false,
        rainSeeking: false,
        stuckTimer: 0,
        smoothDirX: Math.sin(yaw),
        smoothDirZ: Math.cos(yaw),
        laneSide: this.npcs.length % 2 === 0 ? 1 : -1,
        banterLine: 'Jalanan Sinarjaya hari ini ramai banget ya!',
        dodgeLine: 'WOY! Hati-hati dong Bang!',
        talkCooldown: 0,
        walkPhase: Math.random() * Math.PI * 2,
        animSpeedBlend: 0,
        idleSeed: this.npcs.length * 1.73,
        cartWheels,
        collider,
      });
      this.resolveNpcWorldCollision(rig.root.position, pad + 0.08, null);
      const addedNpc = this.npcs[this.npcs.length - 1];
      if (
        kind === 'walker' ||
        kind === 'jogger' ||
        kind === 'kantor' ||
        kind === 'pkl_buyer' ||
        kind === 'ibu' ||
        kind === 'pelajar' ||
        kind === 'hp' ||
        kind === 'cilok'
      ) {
        addedNpc.goalPath = this.buildSidewalkPath(
          rig.root.position.x,
          rig.root.position.z,
          addedNpc.goalHubKey
        );
      }
    };

    // 1. Polisi Lalu Lintas (Polantas) at 4 busy intersections.
    policePosts.forEach((pp, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: '#5c4b39',
        vestAccent: '#c4f536',
        pants: '#3a3026',
        skin: '#d9a47c',
        hair: '#1c1816',
        hasPoliceHelmet: true,
        seed: i + 200,
      });
      registerNpc(pp.id, 'polisi', 'Polantas', rig, { x: pp.x, z: pp.z }, { x: pp.x, z: pp.z }, 0, Math.PI * 0.25);
    });

    // 2. Tukang Parkir Liar strictly on verified clean sidewalks (ZERO Kang Parkir standing in middle of asphalt!).
    [
      { pos: pt(56.2, 55.2), yaw: -Math.PI / 2, id: 'parkir_1' },
      { pos: pt(56.2, 34.5), yaw: -Math.PI / 2, id: 'parkir_2' },
      { pos: pt(51.2, 74.5), yaw: Math.PI / 2, id: 'parkir_3' },
      { pos: pt(16.2, 23.0), yaw: -Math.PI / 2, id: 'parkir_4' },
      { pos: pt(41.5, 83.2), yaw: 0, id: 'parkir_5' },
      { pos: pt(45.2, 23.2), yaw: 0, id: 'parkir_6' },
    ].forEach((ps, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: '#e66c2c',
        vestAccent: '#b8f238',
        pants: '#283244',
        skin: i % 2 === 0 ? '#d9a47c' : '#c98e68',
        hair: '#1e1917',
        hatColor: '#253145',
        seed: i + 10,
      });
      registerNpc(ps.id, 'parkir', 'Kang Parkir', rig, ps.pos, ps.pos, 0, ps.yaw);
    });

    // 3. Mas-mas Nyebrang Sambil Main HP across 5 clean zebra/avenue crossings.
    [
      { a: pt(51.2, 63.6), b: pt(56.2, 63.6), id: 'hp_1' },
      { a: pt(11.2, 34.0), b: pt(16.2, 34.0), id: 'hp_2' },
      { a: pt(11.2, 75.0), b: pt(16.2, 75.0), id: 'hp_3' },
      { a: pt(42.5, 23.2), b: pt(42.5, 28.2), id: 'hp_4' },
      { a: pt(42.5, 83.2), b: pt(42.5, 88.2), id: 'hp_5' },
    ].forEach((hc, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: ['#465d85', '#6c4f78', '#2d6e78', '#8c4b3e', '#526845'][i],
        pants: i % 2 === 0 ? '#222836' : '#3a342e',
        skin: i % 2 === 0 ? '#e5b691' : '#d29c76',
        hair: i % 3 === 0 ? '#2e2018' : '#1a1716',
        hasPhone: true,
        seed: i + 20,
      });
      registerNpc(hc.id, 'hp', 'Mas Main HP', rig, hc.a, hc.b, 0.85);
    });

    // 4. Turis Foto-foto cleanly spaced on spacious Alun-Alun & Kencana sidewalks (never overlapping Polantas or stalls!).
    [
      { pos: pt(39.8, 37.5), side: pt(38.0, 37.5), id: 'turis_1' },
      { pos: pt(51.2, 69.8), side: pt(51.2, 71.5), id: 'turis_2' },
      { pos: pt(45.2, 37.5), side: pt(46.8, 37.5), id: 'turis_3' },
    ].forEach((ts, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: i === 0 ? '#d98a4a' : i === 1 ? '#4a8e9c' : '#c95b6c',
        pants: '#c7b89c',
        skin: '#ecc29f',
        hair: i === 0 ? '#3a2b1d' : '#5c3c24',
        hatColor: i === 2 ? '#e6d8b5' : '#d9c496',
        hasCamera: true,
        hasGlasses: true,
        seed: i + 30,
      });
      registerNpc(ts.id, 'turis', 'Turis Foto', rig, ts.pos, ts.side, 2.2, i % 2 === 0 ? Math.PI : 0);
    });

    // 5. Tukang Cilok & Bakso Gerobak Keliling along wide sidewalks.
    [
      { a: pt(56.2, 51.0), b: pt(56.2, 64.0), id: 'cilok_1' },
      { a: pt(24.0, 10.2), b: pt(48.0, 10.2), id: 'cilok_2' },
      { a: pt(20.0, 88.2), b: pt(46.0, 88.2), id: 'cilok_3' },
    ].forEach((cr, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: i === 0 ? '#3b6a52' : i === 1 ? '#2d5778' : '#7a4532',
        pants: '#2c303a',
        skin: '#d9a47c',
        hair: '#1e1a18',
        hatColor: '#25262e',
        seed: i + 40,
      });
      const { cartGroup, wheels } = createCilokCart(mats);
      cartGroup.position.set(0, 0, 0.95);
      rig.root.add(cartGroup);
      rig.leftArmPivot.rotation.x = -0.85;
      rig.rightArmPivot.rotation.x = -0.85;
      registerNpc(cr.id, 'cilok', 'Tukang Cilok', rig, cr.a, cr.b, 0.9, 0, 0.52, wheels);
    });

    // 6. Ibu Belanja Pasar (diverse sarung/blouse palettes & woven baskets).
    [
      { a: pt(67.2, 42.0), b: pt(67.2, 60.0), shirt: '#c95b7a', pants: '#342b38' },
      { a: pt(24.0, 83.2), b: pt(40.0, 83.2), shirt: '#9c4e7c', pants: '#2c2536' },
      { a: pt(79.2, 28.0), b: pt(79.2, 44.0), shirt: '#d47e42', pants: '#3b2d26' },
      { a: pt(16.2, 54.0), b: pt(16.2, 64.0), shirt: '#4c8568', pants: '#273530' },
    ].forEach((ib, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: ib.shirt,
        pants: ib.pants,
        skin: i % 2 === 0 ? '#e6b892' : '#d49d76',
        hair: '#1f1a18',
        hasLongHair: true,
        hasBasket: true,
        hasUmbrella: true,
        umbrellaColor: ['#d97852', '#a85282', '#3d8c6a', '#c99438'][i],
        seed: i + 110,
      });
      registerNpc(`ibu_${i}`, 'ibu', 'Ibu Belanja', rig, ib.a, ib.b, 0.95);
    });

    // 7. Pelajar & Mahasiswa (varied school/campus outfits & backpacks).
    [
      { a: pt(36.0, 22.8), b: pt(48.0, 22.8), shirt: '#eef2f7', pants: '#2c3d59' },
      { a: pt(36.0, 41.2), b: pt(48.0, 41.2), shirt: '#496e94', pants: '#252c3a' },
      { a: pt(51.2, 14.0), b: pt(51.2, 22.0), shirt: '#eef2f7', pants: '#2c3d59' },
      { a: pt(56.2, 14.0), b: pt(56.2, 22.0), shirt: '#c7644a', pants: '#28303e' },
      { a: pt(67.2, 14.0), b: pt(67.2, 24.0), shirt: '#3e7c62', pants: '#262d3b' },
      { a: pt(44.0, 88.2), b: pt(56.0, 88.2), shirt: '#7d5a8a', pants: '#262d3b' },
    ].forEach((st, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: st.shirt,
        pants: st.pants,
        skin: i % 2 === 0 ? '#ecc09e' : '#dca680',
        hair: i % 3 === 0 ? '#2b1e16' : '#1c1816',
        hasBackpack: true,
        hasLongHair: i % 2 === 1,
        hasGlasses: i === 1 || i === 4,
        hasUmbrella: true,
        umbrellaColor: ['#4e83b8', '#e89b3c', '#3d8c6b', '#b84c5e', '#6f5aa8', '#3c7a9c'][i],
        seed: i + 130,
      });
      registerNpc(`pelajar_${i}`, 'pelajar', 'Mahasiswa', rig, st.a, st.b, 1.3);
    });

    // 8. Pengamen Jalanan cleanly on wide sidewalks.
    [
      { pos: pt(51.2, 52.0), yaw: Math.PI / 2 },
      { pos: pt(56.2, 74.0), yaw: -Math.PI / 2 },
      { pos: pt(37.2, 83.2), yaw: 0 },
    ].forEach((pg, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: ['#694e40', '#3f594c', '#593c4f'][i],
        pants: '#2c3647',
        skin: '#d9a47c',
        hair: '#221c18',
        hatColor: ['#7a4532', '#2f3d4f', '#6b4d28'][i],
        hasGuitar: true,
        seed: i + 160,
      });
      registerNpc(`pengamen_${i}`, 'pengamen', 'Pengamen', rig, pg.pos, pg.pos, 0, pg.yaw);
    });

    // 9. Ojol Nongkrong / Warkop Hangout Companions sipping coffee at both Pangkalan Ojol!
    warkopSpots.forEach((ws, idx) => {
      if (ws.id === 'kopi_senja') return;
      const offsets: [number, number, string, string][] = [
        [-1.3, -1.6, '#2ea853', 'Kang Ojol Ngetem'],
        [1.1, -1.5, '#e06d24', 'Bang Ojol Warkop'],
      ];
      offsets.forEach(([ox, oz, shirt, name], j) => {
        const rig = createHumanNpcRig(texPack, mats, {
          shirt,
          vestAccent: '#f4ede0',
          pants: '#252d3c',
          skin: j === 0 ? '#d9a47c' : '#e6b892',
          hair: '#1e1917',
          hasCoffeeCup: true,
          seed: idx * 10 + j + 180,
        });
        const p = { x: ws.x + ox, z: ws.z + oz };
        registerNpc(`warkop_ojol_${idx}_${j}`, 'ojol_warkop', name, rig, p, p, 0, 0);
      });
    });

    // 10. Visually Diverse Everyday Citizens (unique colors, hats, bags, hairstyles: zero identical clones).
    const diverseWalkers: {
      a: { x: number; z: number };
      b: { x: number; z: number };
      shirt: string;
      pants: string;
      skin: string;
      hair: string;
      umbrella: string;
      longHair: boolean;
      hat?: string;
      glasses?: boolean;
      bag?: boolean;
    }[] = [
      { a: pt(51.2, 31.0), b: pt(51.2, 42.0), shirt: '#c25747', pants: '#273040', skin: '#e6b892', hair: '#1e1917', umbrella: '#e89b3c', longHair: true },
      { a: pt(56.2, 30.0), b: pt(56.2, 42.0), shirt: '#4c759e', pants: '#36322d', skin: '#d59e78', hair: '#2e2018', umbrella: '#2f8264', longHair: false, hat: '#2c415e' },
      { a: pt(51.2, 52.0), b: pt(51.2, 64.0), shirt: '#8f5285', pants: '#242c38', skin: '#ecc29f', hair: '#1c1816', umbrella: '#d97852', longHair: true, glasses: true },
      { a: pt(56.2, 52.0), b: pt(56.2, 64.0), shirt: '#3e7c62', pants: '#2e3847', skin: '#c98e68', hair: '#181514', umbrella: '#4e83b8', longHair: false, bag: true },
      { a: pt(16.2, 30.0), b: pt(16.2, 42.0), shirt: '#b8683a', pants: '#2a2d36', skin: '#e2b18c', hair: '#38251a', umbrella: '#d15a4a', longHair: true },
      { a: pt(16.2, 54.0), b: pt(16.2, 64.0), shirt: '#52785e', pants: '#3d362d', skin: '#d59e78', hair: '#1e1917', umbrella: '#e89b3c', longHair: false, hat: '#45594c' },
      { a: pt(24.0, 28.2), b: pt(34.0, 28.2), shirt: '#2b6f8a', pants: '#222a38', skin: '#e6b892', hair: '#261c17', umbrella: '#4e83b8', longHair: false, glasses: true },
      { a: pt(79.2, 50.0), b: pt(79.2, 64.0), shirt: '#c77c3c', pants: '#293040', skin: '#d8a27c', hair: '#1b1715', umbrella: '#d99a3e', longHair: true, bag: true },
      { a: pt(34.0, 70.2), b: pt(48.0, 70.2), shirt: '#a84f5c', pants: '#2c3240', skin: '#ecc09e', hair: '#302018', umbrella: '#3b8c6b', longHair: true },
      { a: pt(51.2, 71.0), b: pt(51.2, 81.0), shirt: '#396b85', pants: '#383029', skin: '#d59e78', hair: '#1e1917', umbrella: '#c78122', longHair: false, hat: '#28364a' },
      { a: pt(58.0, 70.2), b: pt(66.0, 70.2), shirt: '#6f7c3c', pants: '#242b38', skin: '#e6b892', hair: '#211916', umbrella: '#2f8264', longHair: true },
    ];
    diverseWalkers.forEach((wr, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: wr.shirt,
        pants: wr.pants,
        skin: wr.skin,
        hair: wr.hair,
        hatColor: wr.hat,
        hasGlasses: wr.glasses,
        hasBackpack: wr.bag,
        hasUmbrella: true,
        umbrellaColor: wr.umbrella,
        hasLongHair: wr.longHair,
        seed: i + 60,
      });
      registerNpc(`walker_${i}`, 'walker', 'Warga Kota', rig, wr.a, wr.b, 1.08 + (i % 3) * 0.14);
    });

    // 11. Joggers briskly exercising around Alun-Alun Plaza & Bukit Cemara.
    [
      { a: pt(36.8, 36.2), b: pt(48.0, 36.2), shirt: '#d9534f' },
      { a: pt(36.8, 42.5), b: pt(48.0, 42.5), shirt: '#2b8a78' },
      { a: pt(18.0, 10.2), b: pt(50.0, 10.2), shirt: '#e08926' },
      { a: pt(20.0, 88.2), b: pt(50.0, 88.2), shirt: '#3b73b8' },
    ].forEach((jg, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: jg.shirt,
        pants: '#1d222e',
        skin: i % 2 === 0 ? '#e6b892' : '#d8a27c',
        hair: '#1d1816',
        hasLongHair: i % 2 === 1,
        seed: i + 240,
      });
      registerNpc(`jogger_${i}`, 'jogger', 'Pelari Santai', rig, jg.a, jg.b, 2.05);
    });

    // 12. Office Commuters carrying briefcases along Koridor Kencana & Arteri Barat.
    [
      { a: pt(51.2, 12.0), b: pt(51.2, 22.0), shirt: '#d9e3f0' },
      { a: pt(56.2, 52.0), b: pt(56.2, 64.0), shirt: '#b8d4e8' },
      { a: pt(11.2, 28.0), b: pt(11.2, 42.0), shirt: '#e8e2d5' },
      { a: pt(18.0, 28.2), b: pt(28.0, 28.2), shirt: '#cfdbe8' },
    ].forEach((ofc, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: ofc.shirt,
        pants: i % 2 === 0 ? '#222b3a' : '#2f2d2c',
        skin: i % 2 === 0 ? '#e2b18c' : '#d59e78',
        hair: '#1b1715',
        hasBriefcase: true,
        hasGlasses: i % 2 === 0,
        hasUmbrella: true,
        umbrellaColor: ['#29374f', '#3d4f6b', '#4d3a59', '#2b4f4a'][i],
        seed: i + 270,
      });
      registerNpc(`office_${i}`, 'kantor', 'Karyawan', rig, ofc.a, ofc.b, 1.3);
    });

    // 13. Satpam Sekolah + Neighborhood Visitors evenly distributed across all 5 districts.
    const satpamRig = createHumanNpcRig(texPack, mats, {
      shirt: '#e8eef5',
      vestAccent: '#25589c',
      pants: '#1e2c45',
      skin: '#d9a47c',
      hair: '#1c1816',
      hatColor: '#1e2c45',
      seed: 350,
    });
    registerNpc('satpam_sekolah', 'satpam', 'Satpam Sekolah', satpamRig, pt(40.2, 21.8), pt(40.2, 21.8), 0, 0);

    [
      { a: pt(36.5, 22.6), b: pt(48.0, 22.6), shirt: '#eef2f7', name: 'Pelajar Jajan' },
      { a: pt(37.5, 41.2), b: pt(48.0, 41.2), shirt: '#d47448', name: 'Pengunjung Alun-Alun' },
      { a: pt(37.5, 83.2), b: pt(49.5, 83.2), shirt: '#4c8568', name: 'Pengunjung Pasar' },
      { a: pt(41.0, 88.2), b: pt(51.0, 88.2), shirt: '#9c4e7c', name: 'Pengunjung Pasar' },
      { a: pt(70.2, 42.0), b: pt(70.2, 62.0), shirt: '#5e7a9c', name: 'Tetangga RT 04' },
      { a: pt(82.2, 30.0), b: pt(82.2, 46.0), shirt: '#c7684a', name: 'Warga Melati' },
      { a: pt(16.2, 70.0), b: pt(16.2, 82.0), shirt: '#496e94', name: 'Warga Kaliwangi' },
      { a: pt(20.0, 5.2), b: pt(42.0, 5.2), shirt: '#3e7c62', name: 'Warga Cemara' },
      { a: pt(46.0, 5.2), b: pt(62.0, 5.2), shirt: '#855873', name: 'Warga Cemara' },
      { a: pt(89.2, 26.0), b: pt(89.2, 44.0), shirt: '#b87638', name: 'Warga Ujung Gang' },
    ].forEach((ex, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: ex.shirt,
        pants: i % 3 === 0 ? '#283040' : i % 3 === 1 ? '#3b332e' : '#253330',
        skin: i % 2 === 0 ? '#e6b892' : '#d59e78',
        hair: i % 3 === 0 ? '#2e2017' : '#1e1917',
        hasUmbrella: true,
        umbrellaColor: ['#e89b3c', '#4e83b8', '#c95c48', '#3c8c6b', '#875ca8'][i % 5],
        hasLongHair: i % 2 === 1,
        hasBackpack: i % 4 === 0,
        seed: i + 360,
      });
      registerNpc(`dist_npc_${i}`, 'pkl_buyer', ex.name, rig, ex.a, ex.b, 0.95 + (i % 3) * 0.12);
    });

    // 14. Petugas Kebersihan (Tukang Sapu Jalanan) with animated sapu lidi + Pelanggan Bengkel!
    [
      { a: pt(37.4, 41.2), b: pt(47.2, 41.2), id: 'sweeper_alun' },
      { a: pt(51.2, 50.5), b: pt(51.2, 60.5), id: 'sweeper_koridor' },
    ].forEach((sw, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: '#e06b22',
        vestAccent: '#d6f538',
        pants: '#253142',
        skin: i === 0 ? '#d8a27c' : '#c98e68',
        hair: '#1e1917',
        hatColor: '#1f589c',
        hasBroom: true,
        seed: 420 + i,
      });
      registerNpc(sw.id, 'sweeper', 'Petugas Kebersihan', rig, sw.a, sw.b, 0.62, i === 0 ? Math.PI / 2 : 0);
    });

    const bengkelCustRig = createHumanNpcRig(texPack, mats, {
      shirt: '#3e6e94',
      pants: '#29303e',
      skin: '#e2b28d',
      hair: '#221a16',
      hatColor: '#2d3748',
      seed: 430,
    });
    registerNpc(
      'bengkel_cust_1',
      'bengkel_cust',
      'Pelanggan Bengkel',
      bengkelCustRig,
      pt(59.4, 56.2),
      pt(59.4, 56.2),
      0,
      Math.PI * 0.72
    );

    // 15. Suasana Sekolah Negeri Sinarjaya (ramai pagi masuk & siang jam pulang sekolah!).
    [
      { a: pt(37.5, 22.8), b: pt(46.5, 22.8), shirt: '#eef2f7', pants: '#233a5c', longHair: false, name: 'Siswa Sinarjaya' },
      { a: pt(47.2, 22.8), b: pt(38.0, 22.8), shirt: '#eef2f7', pants: '#233a5c', longHair: true, name: 'Siswi Sinarjaya' },
      { a: pt(40.5, 21.8), b: pt(45.5, 21.8), shirt: '#eef2f7', pants: '#4d586b', longHair: false, name: 'Pelajar SMA' },
      { a: pt(44.2, 22.2), b: pt(36.8, 22.8), shirt: '#eef2f7', pants: '#4d586b', longHair: true, name: 'Pelajar SMA' },
    ].forEach((sc, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: sc.shirt,
        pants: sc.pants,
        skin: i % 2 === 0 ? '#ecc09e' : '#dba680',
        hair: '#1c1816',
        hasBackpack: true,
        hasLongHair: sc.longHair,
        hasUmbrella: true,
        umbrellaColor: i % 2 === 0 ? '#3b73b8' : '#e08b36',
        seed: 440 + i,
      });
      registerNpc(`school_kid_${i}`, 'pelajar', sc.name, rig, sc.a, sc.b, 1.32, 0, 0.34, undefined, 'school_rush');
      const added = this.npcs[this.npcs.length - 1];
      added.goalHubKey = 'sekolah';
      added.goalPath = this.buildSidewalkPath(added.rig.root.position.x, added.rig.root.position.z, 'sekolah');
    });

    const parentRig = createHumanNpcRig(texPack, mats, {
      shirt: '#b85b7a',
      pants: '#2d2938',
      skin: '#e5b792',
      hair: '#1f1a18',
      hasLongHair: true,
      hasUmbrella: true,
      umbrellaColor: '#b85b7a',
      seed: 448,
    });
    registerNpc(
      'school_parent_1',
      'school_parent',
      'Ibu Penjemput',
      parentRig,
      pt(44.8, 22.6),
      pt(44.8, 22.6),
      0,
      Math.PI,
      0.34,
      undefined,
      'school_rush'
    );

    // 16. Suasana Pasar Selatan (Kuli Panggul bawa peti kayu + Ibu-ibu & pembeli ramai di sekitar Pasar!).
    [
      { a: pt(37.5, 81.2), b: pt(48.5, 81.2), id: 'porter_pasar_1', shirt: '#5b6c52' },
      { a: pt(46.8, 82.8), b: pt(38.2, 82.8), id: 'porter_pasar_2', shirt: '#7a523c' },
    ].forEach((pr, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: pr.shirt,
        pants: '#2c313d',
        skin: '#c98e68',
        hair: '#1e1a18',
        hatColor: '#3a4252',
        hasCrate: true,
        seed: 452 + i,
      });
      registerNpc(pr.id, 'porter', 'Kuli Panggul Pasar', rig, pr.a, pr.b, 0.86, 0, 0.42, undefined, 'market');
    });

    [
      { a: pt(38.4, 83.2), b: pt(47.2, 83.2), shirt: '#c7644a', name: 'Pembeli Pasar' },
      { a: pt(45.5, 81.6), b: pt(39.0, 81.6), shirt: '#3f8266', name: 'Ibu Belanja' },
      { a: pt(42.0, 83.2), b: pt(49.2, 83.2), shirt: '#7a5496', name: 'Warga Jajan' },
    ].forEach((mk, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: mk.shirt,
        pants: '#283040',
        skin: i % 2 === 0 ? '#e6b892' : '#d59e78',
        hair: '#1d1816',
        hasBasket: i < 2,
        hasLongHair: i !== 2,
        hasUmbrella: true,
        umbrellaColor: ['#d47448', '#3c8c6b', '#875ca8'][i],
        seed: 460 + i,
      });
      registerNpc(`market_shopper_${i}`, 'ibu', mk.name, rig, mk.a, mk.b, 0.94, 0, 0.34, undefined, 'market');
      const added = this.npcs[this.npcs.length - 1];
      added.goalHubKey = i % 2 === 0 ? 'pasar_malam' : 'warung_selatan';
      added.goalPath = this.buildSidewalkPath(added.rig.root.position.x, added.rig.root.position.z, added.goalHubKey);
    });

    // 17. Suasana Sore & Malam Hangat di Taman Alun-Alun!
    [
      { a: pt(38.8, 39.2), b: pt(46.5, 39.2), shirt: '#d4843e', name: 'Warga Sore Alun-Alun' },
      { a: pt(46.0, 35.8), b: pt(38.5, 35.8), shirt: '#497a9e', name: 'Warga Malam Alun-Alun' },
    ].forEach((ev, i) => {
      const rig = createHumanNpcRig(texPack, mats, {
        shirt: ev.shirt,
        pants: '#252d3c',
        skin: i === 0 ? '#ecc09e' : '#d8a27c',
        hair: '#1c1816',
        hasLongHair: i === 1,
        hasUmbrella: true,
        umbrellaColor: i === 0 ? '#e89b3c' : '#4e83b8',
        seed: 470 + i,
      });
      registerNpc(`evening_alun_${i}`, 'walker', ev.name, rig, ev.a, ev.b, 1.0, 0, 0.34, undefined, 'evening');
      const added = this.npcs[this.npcs.length - 1];
      added.goalHubKey = 'alun_alun';
      added.goalPath = this.buildSidewalkPath(added.rig.root.position.x, added.rig.root.position.z, 'alun_alun');
    });
  }

  private spawnCats(texPack: ProceduralTexturePack, mats: SharedMaterialLibrary): void {
    const catDefs = [
      { a: gridToWorld(67.2, 50.0), b: gridToWorld(67.2, 59.0), spd: 0.72 },
      { a: gridToWorld(70.2, 65.2), b: gridToWorld(70.2, 65.2), spd: 0 },
      { a: gridToWorld(79.2, 28.0), b: gridToWorld(79.2, 36.0), spd: 0.65 },
      { a: gridToWorld(89.2, 52.0), b: gridToWorld(89.2, 52.0), spd: 0 },
      { a: gridToWorld(39.0, 41.2), b: gridToWorld(46.0, 41.2), spd: 0.58 },
    ];
    catDefs.forEach((c, idx) => {
      const rig = createCatRig(texPack, mats, idx + 80);
      rig.root.position.set(c.a.x, 0, c.a.z);
      rig.root.rotation.y = -Math.PI * 0.4 + idx * 0.7;
      this.group.add(rig.root);

      // Cats are lightweight village pets: solid=false so a tiny cat NEVER pushes the player's parked motorcycle!
      const collider: ColliderBox = {
        minX: c.a.x - 0.24,
        maxX: c.a.x + 0.24,
        minZ: c.a.z - 0.24,
        maxZ: c.a.z + 0.24,
        kind: 'npc',
        solid: false,
        tag: 'Kucing Kampung',
      };
      this.dynamicColliders.push(collider);

      this.cats.push({
        id: `cat_${idx}`,
        rig,
        baseY: 0,
        homeX: c.a.x,
        homeZ: c.a.z,
        endX: c.b.x,
        endZ: c.b.z,
        t: 0,
        dir: 1,
        walkSpeed: c.spd,
        hopTimer: 0,
        napTimer: 0,
        napCooldown: 10 + idx * 5,
        spookRunTimer: 0,
        collider,
      });
    });
  }

  private spawnRivalOjols(texPack: ProceduralTexturePack, mats: SharedMaterialLibrary): void {
    // Rival Ojols roam dynamically across the full 4x5 avenues + Gang Tikus alley intersection graph!
    const seedPairs: [string, string][] = [
      ['n_3_1', 'a_0_1'],
      ['n_2_1', 'n_3_1'],
      ['a_0_2', 'a_1_2'],
      ['n_1_1', 'n_2_1'],
      ['n_1_0', 'n_2_0'],
      ['n_3_3', 'a_0_3'],
    ];

    RIVAL_OJOL_PROFILES.forEach((prof, idx) => {
      const [fromId, toId] = seedPairs[idx % seedPairs.length];
      const from = this.ojolRoadGraph.get(fromId)!;
      const to = this.ojolRoadGraph.get(toId)!;
      const rig = createRivalScooterRig(texPack, mats, prof, false);
      const startPt = this.getLanePoint(from, to, 0.35, 0.72);
      rig.root.position.set(startPt.x, 0, startPt.z);
      rig.root.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      this.group.add(rig.root);

      const collider: ColliderBox = {
        minX: startPt.x - 0.5,
        maxX: startPt.x + 0.5,
        minZ: startPt.z - 0.8,
        maxZ: startPt.z + 0.8,
        kind: 'vehicle',
        solid: true,
        tag: `Ojol ${prof.name}`,
      };
      this.dynamicColliders.push(collider);

      this.rivalOjols.push({
        id: prof.id,
        name: prof.name,
        brand: prof.brand,
        rig,
        fromNode: fromId,
        toNode: toId,
        prevNode: fromId,
        speed: 4.35 + (idx % 3) * 0.25,
        delivered: 0,
        earnings: 0,
        scoreTimer: 26 + idx * 7,
        bumpPauseTimer: 0,
        knockdownTimer: 0,
        honkCooldown: 2 + idx * 1.1,
        pauseTimer: 0,
        pauseCooldown: 16 + idx * 7,
        racingPickup: null,
        collider,
      });
    });
  }

  private spawnNightThreats(texPack: ProceduralTexturePack, mats: SharedMaterialLibrary): void {
    const pt = (gx: number, gz: number) => gridToWorld(gx, gz);

    // Strict orthogonal road-locked late-night Begal patrol loop aligned with new clean avenues.
    const begalPatrol = [
      pt(13.5, 25.5),
      pt(13.5, 85.5),
      pt(53.5, 85.5),
      pt(53.5, 67.5),
      pt(31.5, 67.5),
      pt(31.5, 25.5),
    ];
    const rig = createRivalScooterRig(
      texPack,
      mats,
      { jacket: '#171920', helmet: '#12141a', bike: '#1c171b' },
      true
    );
    rig.root.position.set(begalPatrol[0].x, 0, begalPatrol[0].z);
    rig.root.visible = false;
    this.group.add(rig.root);

    const collider: ColliderBox = {
      minX: 0,
      maxX: 0,
      minZ: 0,
      maxZ: 0,
      kind: 'vehicle',
      solid: false,
      tag: 'Begal Motor',
    };
    this.dynamicColliders.push(collider);

    this.begals.push({
      id: 'begal_rare',
      rig,
      patrol: begalPatrol,
      wpIndex: 1,
      state: 'dormant',
      stateTimer: 0,
      globalCooldown: 30,
      collider,
    });

    // 3 spooky urban-legend ghosts on secluded dark edges of Kota Tirtawangi.
    const ghostDefs: { id: string; name: string; kind: 'pocong' | 'kuntilanak'; gx: number; gz: number }[] = [
      { id: 'ghost_cemara', name: 'Pocong Tikungan Cemara', kind: 'pocong', gx: 74.0, gz: 10.2 },
      { id: 'ghost_melati', name: 'Kuntilanak Ujung Melati', kind: 'kuntilanak', gx: 89.2, gz: 47.5 },
      { id: 'ghost_selatan', name: 'Pocong Kebun Selatan', kind: 'pocong', gx: 89.2, gz: 75.0 },
    ];

    ghostDefs.forEach((gd, i) => {
      const gRig = createGhostRig(texPack, gd.kind);
      const pos = pt(gd.gx, gd.gz);
      gRig.root.position.set(pos.x, 0, pos.z);
      gRig.root.visible = false;
      this.group.add(gRig.root);

      this.ghosts.push({
        id: gd.id,
        name: gd.name,
        rig: gRig,
        anchorX: pos.x,
        anchorZ: pos.z,
        spookCooldown: 0,
        phase: i * 1.9,
      });
    });
  }

  public triggerHornReaction(
    playerX: number,
    playerZ: number,
    safeHavens: { x: number; z: number; radius: number; name: string }[],
    audio: BandungAudioEngine,
    radiusMult = 1
  ): boolean {
    const effRadius = 9.8 * Math.max(1, radiusMult);
    const radiusSq = effRadius * effRadius;
    let scaredBegal = false;

    for (const v of this.traffic) {
      if (!v.collider.solid) continue;
      const dx = v.rig.root.position.x - playerX;
      const dz = v.rig.root.position.z - playerZ;
      if (dx * dx + dz * dz < radiusSq) {
        if (v.ngetemTimer > 0) {
          v.ngetemTimer = 0;
          v.yieldBoostTimer = 3.2;
          this.addSpeech(
            v.id,
            'Sopir Angkot',
            'Siap Kang, maju dulu ah!',
            'neutral',
            v.rig.root.position.x,
            2.3,
            v.rig.root.position.z,
            2.6
          );
        } else {
          v.yieldBoostTimer = 2.0;
        }
      }
    }

    const ojolLines = [
      'Gacor gak hari ini Kang?',
      'Salip aja Kang, hati-hati macet!',
      'Tarik mang! Ngopi bareng ntar di Warkop!',
      'Lewat Flyover aja kalau Barat macet!',
    ];
    for (const ojol of this.rivalOjols) {
      const dx = ojol.rig.root.position.x - playerX;
      const dz = ojol.rig.root.position.z - playerZ;
      if (dx * dx + dz * dz < radiusSq) {
        ojol.rig.expression?.triggerState('happy', 2.0);
        const line = ojolLines[Math.floor(Math.random() * ojolLines.length)];
        this.addSpeech(
          ojol.id,
          `${ojol.name} (${ojol.brand})`,
          line,
          'neutral',
          ojol.rig.root.position.x,
          2.0,
          ojol.rig.root.position.z,
          2.8
        );
      }
    }

    const nearSafe = safeHavens.some(
      (s) => Math.hypot(playerX - s.x, playerZ - s.z) <= s.radius + 5
    );
    for (const b of this.begals) {
      if (b.state !== 'chasing') continue;
      const dist = Math.hypot(b.rig.root.position.x - playerX, b.rig.root.position.z - playerZ);
      if (dist < 14 * Math.max(1, radiusMult) && nearSafe) {
        b.state = 'fleeing';
        b.stateTimer = 8.0;
        b.globalCooldown = 75.0;
        scaredBegal = true;
        this.addSpeech(
          b.id,
          'Begal Motor',
          'Waduh rame warga! Kabur!',
          'danger',
          b.rig.root.position.x,
          2.1,
          b.rig.root.position.z,
          3.0
        );
      }
    }

    for (const npc of this.npcs) {
      const dx = npc.rig.root.position.x - playerX;
      const dz = npc.rig.root.position.z - playerZ;
      if (dx * dx + dz * dz > radiusSq) continue;

      npc.rig.expression.triggerState('surprised', 2.0);
      if (npc.kind === 'hp') {
        npc.startledTimer = 2.6;
        this.addSpeech(npc.id, npc.speaker, 'Eh punten Kang, lagi push rank!', 'neutral', npc.rig.root.position.x, 1.75, npc.rig.root.position.z, 3.0);
      } else if (npc.kind === 'turis') {
        npc.startledTimer = 3.4;
        this.addSpeech(npc.id, npc.speaker, 'Minggir dong motornya masuk frame!', 'neutral', npc.rig.root.position.x, 1.75, npc.rig.root.position.z, 3.2);
      } else if (npc.kind === 'parkir') {
        audio.playParkirWhistle();
        this.addSpeech(npc.id, npc.speaker, 'Terus... terus... OP! 2000 Kang!', 'parkir', npc.rig.root.position.x, 1.75, npc.rig.root.position.z, 3.2);
      } else if (npc.kind === 'cilok') {
        this.addSpeech(npc.id, npc.speaker, 'Cilok bumbu kacang! Ting ting!', 'neutral', npc.rig.root.position.x, 1.9, npc.rig.root.position.z, 2.8);
      } else if (npc.kind === 'polisi') {
        this.addSpeech(npc.id, 'Polantas', 'Tertib di jalan raya ya Kang!', 'police', npc.rig.root.position.x, 1.85, npc.rig.root.position.z, 2.8);
      } else if (npc.kind === 'ojol_warkop') {
        this.addSpeech(npc.id, npc.speaker, 'Sini Kang ngopi dulu biar melek!', 'happy', npc.rig.root.position.x, 1.85, npc.rig.root.position.z, 3.0);
      } else if (npc.kind === 'pengamen') {
        this.addSpeech(npc.id, npc.speaker, 'Semangat narik Kang, jreng jreng!', 'neutral', npc.rig.root.position.x, 1.85, npc.rig.root.position.z, 2.6);
      }
    }

    for (const cat of this.cats) {
      const dx = cat.rig.root.position.x - playerX;
      const dz = cat.rig.root.position.z - playerZ;
      if (dx * dx + dz * dz < 7.5 * 7.5) {
        cat.hopTimer = 0.55;
        cat.rig.expression.triggerState('surprised', 1.8);
        audio.playCatMeow();
        this.addSpeech(cat.id, 'Kucing Oren', 'Meong?! Kaget atuh!', 'neutral', cat.rig.root.position.x, 0.95, cat.rig.root.position.z, 2.2);
      }
    }

    return scaredBegal;
  }

  private inCameraFrustum(
    frustum: THREE.Frustum,
    x: number,
    z: number,
    halfX: number,
    height: number,
    halfZ: number
  ): boolean {
    this.tmpMin.set(x - halfX, 0, z - halfZ);
    this.tmpMax.set(x + halfX, height, z + halfZ);
    this.tmpBox.set(this.tmpMin, this.tmpMax);
    return frustum.intersectsBox(this.tmpBox);
  }

  // Distance-gated shadow caster toggle cached in userData so traversal only runs on LOD boundary crossings.
  private setEntityShadowState(root: THREE.Object3D, enabled: boolean): void {
    if (root.userData._shadowOn === enabled) return;
    root.userData._shadowOn = enabled;
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) m.castShadow = enabled;
    });
  }

  public getAtmosphereStats(): {
    cafePatronsActive: number;
    kopdarBikesActive: number;
    kopdarBikersActive: number;
    haltePassengersWaiting: number;
    halteBoardingTotal: number;
    halteAlightingTotal: number;
    spbuStreetExits: number;
  } {
    let cafePatronsActive = 0;
    for (const cp of this.cafePatrons) {
      if (cp.rig.root.visible) cafePatronsActive++;
    }
    let kopdarBikesActive = 0;
    for (const kb of this.kopdarBikes) {
      if (kb.collider.solid) kopdarBikesActive++;
    }
    let kopdarBikersActive = 0;
    for (const bk of this.kopdarBikers) {
      if (bk.rig.root.visible) kopdarBikersActive++;
    }
    let haltePassengersWaiting = 0;
    for (const hp of this.haltePassengers) {
      if (hp.state === 'waiting') haltePassengersWaiting++;
    }
    return {
      cafePatronsActive,
      kopdarBikesActive,
      kopdarBikersActive,
      haltePassengersWaiting,
      halteBoardingTotal: this.halteBoardingTotal,
      halteAlightingTotal: this.halteAlightingTotal,
      spbuStreetExits: this.spbuStreetExits,
    };
  }

  public getSpbuFlowDebug(): {
    spbuCenter: { x: number; z: number };
    streetExits: number;
    cars: { id: string; state: string; wpIdx: number; speed: number; refuelTimer: number; x: number; z: number }[];
    bikes: { id: string; state: string; wpIdx: number; speed: number; refuelTimer: number; x: number; z: number }[];
  } {
    return {
      spbuCenter: { ...this.spbuCenter },
      streetExits: this.spbuStreetExits,
      cars: this.spbuCars.map((c) => ({
        id: c.id,
        state: c.state,
        wpIdx: c.wpIdx,
        speed: Number(c.speed.toFixed(2)),
        refuelTimer: Number(c.refuelTimer.toFixed(1)),
        x: Number(c.rig.root.position.x.toFixed(1)),
        z: Number(c.rig.root.position.z.toFixed(1)),
      })),
      bikes: this.spbuBikes.map((b) => ({
        id: b.id,
        state: b.state,
        wpIdx: b.wpIdx,
        speed: Number(b.speed.toFixed(2)),
        refuelTimer: Number(b.refuelTimer.toFixed(1)),
        x: Number(b.rig.root.position.x.toFixed(1)),
        z: Number(b.rig.root.position.z.toFixed(1)),
      })),
    };
  }

  public stageAngkotAtHalteForInspection(halteId = 'halte_alun'): boolean {
    const h = this.halteSpots.find((s) => s.id === halteId) ?? this.halteSpots[0];
    if (!h) return false;
    const angkot = this.traffic.find((v) => v.rig.isAngkot && v.collider.solid);
    if (!angkot) return false;
    const edgeMap: Record<string, [string, string]> = {
      halte_sekolah: ['n_2_1', 'n_3_1'],
      halte_alun: ['n_3_2', 'n_3_1'],
      halte_arteri: ['n_1_1', 'n_1_2'],
      halte_pasar: ['n_3_4', 'n_2_4'],
    };
    const pair = edgeMap[h.id] ?? ['n_3_2', 'n_3_1'];
    angkot.fromNode = pair[0];
    angkot.toNode = pair[1];
    angkot.prevNode = pair[0];
    angkot.plannedNextNode = null;
    angkot.halteCooldown = 0;
    angkot.halteStopTimer = 0;
    angkot.passengersOnboard = Math.max(2, angkot.passengersOnboard);
    angkot.rig.root.position.set(h.stopX - h.dirX * 5.2, 0, h.stopZ - h.dirZ * 5.2);
    angkot.rig.root.rotation.y = Math.atan2(h.dirX, h.dirZ);
    angkot.currentSpeed = 2.4;
    return true;
  }

  private updateDynamicJam(
    dt: number,
    playerX: number,
    playerZ: number,
    isWeekend: boolean,
    currentHour: number
  ): {
    activeJam: ActiveJamInfo | null;
    jamNotification: { text: string; tone: 'warning' | 'success' } | null;
    nearbyJamBoost: number;
  } {
    // Organic cause-and-effect congestion: time-of-day weighted causes, strict >= 34m anti-popup guard,
    // and ZERO new late-night jams (weekday quiet after 20:00, weekend quiet after 21:30)!
    let jamNotification: { text: string; tone: 'warning' | 'success' } | null = null;
    const jamCutoffHour = isWeekend ? 21.5 : 20.0;
    this.jamTimer -= dt;

    if (this.jamPhase === 'clear') {
      if (currentHour >= jamCutoffHour) {
        this.jamTimer = 14.0;
        this.clearJamBottleneck();
        return { activeJam: null, jamNotification: null, nearbyJamBoost: 0 };
      }
      if (this.jamTimer <= 0) {
        const candidates = this.jamCorridors
          .map((c, idx) => ({ c, idx }))
          .filter(({ c, idx }) => {
            if (idx === this.lastJamIdx) return false;
            const distToHead = Math.hypot(playerX - c.headX, playerZ - c.headZ);
            if (distToHead < 34) return false;
            const inside =
              playerX > c.minX - 4 &&
              playerX < c.maxX + 4 &&
              playerZ > c.minZ - 4 &&
              playerZ < c.maxZ + 4;
            return !inside;
          });
        if (candidates.length === 0) {
          this.jamTimer = 5.0;
          this.clearJamBottleneck();
          return { activeJam: null, jamNotification: null, nearbyJamBoost: 0 };
        }

        // Prefer time-of-day authentic congestion causes (School rush -> Sekolah, Market hours -> Pasar, Evening rush -> Koridor Sinar).
        const preferredIdx =
          (currentHour >= 7.0 && currentHour <= 9.25) || (currentHour >= 12.0 && currentHour <= 14.25)
            ? 3 // Jl. Balai Utara & Sekolah
            : (currentHour >= 10.0 && currentHour < 12.0) || (currentHour >= 16.0 && currentHour <= 19.5)
              ? Math.random() < 0.65
                ? 4 // Jl. Pasar Sinar Selatan
                : 1 // Arteri Melati Selatan bongkar muat
              : currentHour >= 17.0 && currentHour <= 21.0
                ? 2 // Koridor Sinar Tengah jam pulang kerja
                : -1;

        const chosen =
          candidates.find((x) => x.idx === preferredIdx) ??
          candidates[Math.floor(Math.random() * candidates.length)];

        this.activeJamIdx = chosen.idx;
        this.lastJamIdx = chosen.idx;
        this.jamPhase = 'packed';
        this.jamWaveTimer = 0;
        this.jamTimer = isWeekend ? 38 + Math.random() * 14 : 30 + Math.random() * 12;
        this.activateJamBottleneck(chosen.c);
        jamNotification = {
          text: `Padat merayap di ${chosen.c.name} (${chosen.c.cause}).`,
          tone: 'warning',
        };
      }
      this.clearJamBottleneck();
      return { activeJam: null, jamNotification, nearbyJamBoost: 0 };
    }

    const cor = this.jamCorridors[this.activeJamIdx];
    this.jamWaveTimer += dt;

    if (
      this.jamPhase === 'packed' &&
      (this.jamTimer <= 0 || currentHour >= jamCutoffHour + 0.25)
    ) {
      this.jamPhase = 'clearing';
      this.jamTimer = 6.5;
      this.clearJamBottleneck();
      jamNotification = {
        text: `Antrean di ${cor.name} mulai terurai! Arus kembali lancar.`,
        tone: 'success',
      };
    } else if (this.jamPhase === 'clearing' && this.jamTimer <= 0) {
      this.jamPhase = 'clear';
      this.activeJamIdx = -1;
      this.jamTimer = isWeekend ? 16 + Math.random() * 8 : 22 + Math.random() * 12;
      this.clearJamBottleneck();
      return { activeJam: null, jamNotification: null, nearbyJamBoost: 0 };
    }

    const nearPlayer =
      playerX > cor.minX - 18 &&
      playerX < cor.maxX + 18 &&
      playerZ > cor.minZ - 18 &&
      playerZ < cor.maxZ + 18;

    const activeJam: ActiveJamInfo = {
      corridorName: cor.name,
      cause: cor.cause,
      minX: cor.minX,
      maxX: cor.maxX,
      minZ: cor.minZ,
      maxZ: cor.maxZ,
      remainingSec: Math.ceil(this.jamTimer),
    };

    return {
      activeJam,
      jamNotification,
      nearbyJamBoost: nearPlayer ? (this.jamPhase === 'packed' ? 0.88 : 0.32) : 0,
    };
  }

  public update(
    dt: number,
    elapsed: number,
    params: {
      playerX: number;
      playerZ: number;
      playerSpeed: number;
      playerElevation: number;
      activePlayerBox?: ColliderBox | null;
      parkedPlayerBox: ColliderBox | null;
      currentHour: number;
      spbuQueueCount: number;
      spbuRefueling?: boolean;
      isWeekend: boolean;
      allowAngkotNgetem: boolean;
      isLateNight: boolean;
      rainIntensity: number;
      activeRoadwork?: ActiveRoadworkInfo | null;
      duskGlow: number;
      trafficLights: TrafficLightState[];
      safeHavens: { x: number; z: number; radius: number; name: string }[];
      frustum: THREE.Frustum;
      audio: BandungAudioEngine;
    }
  ): LivingWorldUpdateResult {
    for (let i = this.activeSpeeches.length - 1; i >= 0; i--) {
      this.activeSpeeches[i].ttl -= dt;
      if (this.activeSpeeches[i].ttl <= 0) this.activeSpeeches.splice(i, 1);
    }
    this.activeRoadworkRef = params.activeRoadwork ?? null;
    if (this.ambientSpeechCooldown > 0) this.ambientSpeechCooldown -= dt;
    this.npcFrameCounter = (this.npcFrameCounter + 1) % 60;
    const activePlayerBox = params.activePlayerBox ?? null;
    if (this.trafficHoldZone) {
      this.trafficHoldZone.timer -= dt;
      if (this.trafficHoldZone.timer <= 0) this.trafficHoldZone = null;
    }

    let nearbyVehicles = 0;
    let stolenByRivalName: string | null = null;
    let nightThreat: LivingWorldUpdateResult['nightThreat'] = 'none';
    let begalCaught = false;
    let begalEscaped = false;
    let ghostSpookedName: string | null = null;
    let visibleDynamic = 0;
    let culledDynamic = 0;
    let lod0Count = 0;
    let lod1Count = 0;
    let lod2Count = 0;
    const maxDynamicDistSq = 48 * 48;
    const lod0DistSq = 22 * 22;
    const lod1DistSq = 36 * 36;

    // 0a. Dynamic roadside parked vehicles (peak lunch/evening/PKL hours, thin out late night!).
    const hour = params.currentHour;
    for (const pv of this.parkedVehicles) {
      let active = false;
      if (pv.spec.schedule === 'always') active = hour < 22.2;
      else if (pv.spec.schedule === 'school') active = hour >= 7.5 && hour <= 15.0;
      else if (pv.spec.schedule === 'lunch_evening') active = hour >= 11.0 && hour <= 21.3;
      else if (pv.spec.schedule === 'night_market') active = hour >= 15.8 && hour <= 22.5;
      pv.collider.solid = active;
      if (!active) {
        pv.mesh.visible = false;
        continue;
      }
      const pvDistSq =
        (pv.spec.x - params.playerX) * (pv.spec.x - params.playerX) +
        (pv.spec.z - params.playerZ) * (pv.spec.z - params.playerZ);
      const inView =
        pvDistSq <= maxDynamicDistSq &&
        this.inCameraFrustum(params.frustum, pv.spec.x, pv.spec.z, 2.0, 2.0, 2.0);
      pv.mesh.visible = inView;
      if (inView) {
        visibleDynamic++;
        const lod = pvDistSq < lod0DistSq ? 0 : pvDistSq < lod1DistSq ? 1 : 2;
        if (lod === 0) lod0Count++;
        else if (lod === 1) lod1Count++;
        else lod2Count++;
        this.setEntityShadowState(pv.mesh, lod === 0);
      } else {
        culledDynamic++;
      }
    }

    // 0b. Organic Street-to-Street SPBU Queue (enters from Jl. Arteri Melati, slow realistic refuel, exits onto Jl. Balai Utara!).
    const spbuBlinkOn = Math.floor(elapsed * 2.5) % 2 === 0;
    const spbuRushNow = params.spbuQueueCount >= 6;
    const activeCarLimit =
      params.spbuQueueCount <= 2 ? 2 : params.spbuQueueCount <= 4 ? 3 : 4;
    const activeBikeLimit =
      params.spbuQueueCount <= 2 ? 2 : params.spbuQueueCount <= 4 ? 4 : 6;

    let northPumpOccupied = false;
    let southNpcPumpOccupied = false;
    let northPumpPos: { x: number; z: number } | null = null;
    let southPumpPos: { x: number; z: number } | null = null;

    const isSpbuSpawnClear = (sx: number, sz: number, minGap: number): boolean => {
      if (Math.hypot(params.playerX - sx, params.playerZ - sz) < minGap + 3.5) return false;
      for (const c of this.spbuCars) {
        if (c.state === 'cooldown' || !c.collider.solid) continue;
        if (Math.hypot(c.rig.root.position.x - sx, c.rig.root.position.z - sz) < minGap) return false;
      }
      for (const b of this.spbuBikes) {
        if (b.state === 'cooldown' || !b.collider.solid) continue;
        if (Math.hypot(b.rig.root.position.x - sx, b.rig.root.position.z - sz) < minGap) return false;
      }
      for (const v of this.traffic) {
        if (!v.collider.solid) continue;
        if (Math.hypot(v.rig.root.position.x - sx, v.rig.root.position.z - sz) < minGap + 1.2) return false;
      }
      return true;
    };

    // Lane A: Cars & Angkots arriving from Arteri Melati -> slow North canopy queue -> exiting onto Jl. Balai Utara!
    for (let i = 0; i < this.spbuCars.length; i++) {
      const car = this.spbuCars[i];
      const active = i < activeCarLimit;
      if (!active) {
        car.collider.solid = false;
        car.rig.root.visible = false;
        continue;
      }

      if (car.state === 'cooldown') {
        car.collider.solid = false;
        car.rig.root.visible = false;
        car.cooldownTimer -= dt;
        const entryPt = this.spbuCarTrack[0];
        if (car.cooldownTimer <= 0 && isSpbuSpawnClear(entryPt.x, entryPt.z, 5.5)) {
          car.rig.root.position.set(entryPt.x, 0, entryPt.z);
          car.rig.root.rotation.y = 0;
          car.wpIdx = 1;
          car.speed = 1.6;
          car.state = 'driving';
          car.wasBlocked = false;
          car.reactionTimer = 0;
        }
        continue;
      }

      car.collider.solid = true;
      const pos = car.rig.root.position;
      const wp = this.spbuCarTrack[car.wpIdx];
      const dx = wp.x - pos.x;
      const dz = wp.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const dirX = dist > 0.01 ? dx / dist : Math.sin(car.rig.root.rotation.y);
      const dirZ = dist > 0.01 ? dz / dist : Math.cos(car.rig.root.rotation.y);
      const rightX = -dirZ;
      const rightZ = dirX;

      if (car.state === 'refueling') {
        northPumpOccupied = true;
        northPumpPos = { x: pos.x, z: pos.z };
        car.speed = 0;
        car.refuelTimer -= dt;
        car.rig.setBraking(true);
        car.rig.setTurnSignal(car.refuelTimer < 1.8 ? 'right' : 'none', spbuBlinkOn);
        if (car.refuelTimer <= 0) {
          car.state = 'driving';
          car.wpIdx = Math.min(this.spbuCarTrack.length - 1, car.wpIdx + 1);
          car.reactionTimer = 0.45;
        }
      } else {
        if (dist < 0.78) {
          if (wp.isPump) {
            car.state = 'refueling';
            car.refuelTimer = 14.5 + (i % 3) * 2.6 + Math.random() * 1.6;
            car.speed = 0;
            northPumpOccupied = true;
            northPumpPos = { x: pos.x, z: pos.z };
          } else if (wp.isDespawn) {
            this.spbuStreetExits++;
            car.state = 'cooldown';
            car.collider.solid = false;
            car.rig.root.visible = false;
            car.cooldownTimer = spbuRushNow ? 5.5 + Math.random() * 4.5 : 12.0 + Math.random() * 8.0;
            continue;
          } else {
            car.wpIdx = Math.min(this.spbuCarTrack.length - 1, car.wpIdx + 1);
          }
        }

        let blocked = false;
        // 1) Yield to other SPBU cars ahead in queue/driveway!
        for (let j = 0; j < activeCarLimit; j++) {
          if (j === i) continue;
          const other = this.spbuCars[j];
          if (other.state === 'cooldown' || !other.collider.solid) continue;
          const rx = other.rig.root.position.x - pos.x;
          const rz = other.rig.root.position.z - pos.z;
          const fwd = rx * dirX + rz * dirZ;
          const lat = Math.abs(rx * rightX + rz * rightZ);
          if (fwd > 0.2 && fwd < 4.75 && lat < 1.68) {
            blocked = true;
            break;
          }
        }
        // 2) Yield to SPBU bikes when sharing Arteri Melati entrance or Balai Utara exit!
        if (!blocked && (wp.isStreet || car.wpIdx >= 6 || car.wpIdx <= 1)) {
          for (let j = 0; j < activeBikeLimit; j++) {
            const sb = this.spbuBikes[j];
            if (sb.state === 'cooldown' || !sb.collider.solid) continue;
            const rx = sb.rig.root.position.x - pos.x;
            const rz = sb.rig.root.position.z - pos.z;
            const fwd = rx * dirX + rz * dirZ;
            const lat = Math.abs(rx * rightX + rz * rightZ);
            if (fwd > 0.2 && fwd < 3.9 && lat < 1.55) {
              blocked = true;
              break;
            }
          }
        }
        // 3) Yield to real street traffic & red lights when driving on Arteri Melati / merging onto Jl. Balai Utara!
        if (!blocked && (wp.isStreet || car.wpIdx === 6)) {
          for (const v of this.traffic) {
            if (!v.collider.solid) continue;
            const rx = v.rig.root.position.x - pos.x;
            const rz = v.rig.root.position.z - pos.z;
            const fwd = rx * dirX + rz * dirZ;
            const lat = Math.abs(rx * rightX + rz * rightZ);
            if (fwd > 0.2 && fwd < 5.0 && lat < 1.75) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked && wp.isStreet) {
          for (const tl of params.trafficLights) {
            const tdx = tl.x - pos.x;
            const tdz = tl.z - pos.z;
            const tFwd = tdx * dirX + tdz * dirZ;
            if (tFwd < 4.4 || tFwd > 9.2) continue;
            if (Math.abs(tdx * rightX + tdz * rightZ) > 2.8) continue;
            const sig = Math.abs(dirZ) > Math.abs(dirX) ? tl.nsSignal : tl.ewSignal;
            if (sig === 'red' || (sig === 'yellow' && tFwd > 5.8)) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked && params.playerElevation < 1.0) {
          const prx = params.playerX - pos.x;
          const prz = params.playerZ - pos.z;
          const pFwd = prx * dirX + prz * dirZ;
          const pLat = Math.abs(prx * rightX + prz * rightZ);
          if (pFwd > 0.2 && pFwd < 4.2 && pLat < 1.55) blocked = true;
        }

        // Realistic human driver reaction delay when queued car ahead pulls forward!
        if (blocked) {
          if (car.speed < 0.2) car.wasBlocked = true;
        } else if (car.wasBlocked) {
          car.wasBlocked = false;
          car.reactionTimer = 0.85 + (i % 3) * 0.26;
        }
        if (car.reactionTimer > 0) car.reactionTimer -= dt;

        const baseSpd = wp.isStreet ? 2.85 : wp.isPump && dist < 2.8 ? 0.85 : 1.22;
        const wantSpd = blocked || car.reactionTimer > 0 || car.state === 'refueling' ? 0 : baseSpd;
        car.speed += (wantSpd - car.speed) * Math.min(1, dt * (wantSpd < car.speed ? 9.5 : 2.3));
        if (car.speed > 0.02) {
          pos.x += dirX * car.speed * dt;
          pos.z += dirZ * car.speed * dt;
          const desiredYaw = Math.atan2(dirX, dirZ);
          let yDiff = desiredYaw - car.rig.root.rotation.y;
          while (yDiff > Math.PI) yDiff -= Math.PI * 2;
          while (yDiff < -Math.PI) yDiff += Math.PI * 2;
          car.rig.root.rotation.y += yDiff * Math.min(1, dt * 4.8);
          const turnSig =
            wp.signal && dist < 5.5
              ? wp.signal
              : Math.abs(yDiff) > 0.24
                ? yDiff > 0
                  ? 'left'
                  : 'right'
                : 'none';
          car.rig.setTurnSignal(turnSig, spbuBlinkOn);
        } else {
          car.rig.setTurnSignal(wp.signal && dist < 5.5 ? wp.signal : 'none', spbuBlinkOn);
        }
        car.rig.setBraking(blocked || car.reactionTimer > 0 || wantSpd < 0.35);
      }

      const facingZ = Math.abs(Math.cos(car.rig.root.rotation.y)) > 0.5;
      const rxC = facingZ ? car.rig.halfWidth : car.rig.halfLength;
      const rzC = facingZ ? car.rig.halfLength : car.rig.halfWidth;
      car.collider.minX = pos.x - rxC;
      car.collider.maxX = pos.x + rxC;
      car.collider.minZ = pos.z - rzC;
      car.collider.maxZ = pos.z + rzC;

      const distSq = (pos.x - params.playerX) ** 2 + (pos.z - params.playerZ) ** 2;
      const inView =
        distSq <= maxDynamicDistSq && this.inCameraFrustum(params.frustum, pos.x, pos.z, 2.2, 2.4, 2.2);
      car.rig.root.visible = inView;
      if (inView) {
        visibleDynamic++;
        const lod = distSq < lod0DistSq ? 0 : distSq < lod1DistSq ? 1 : 2;
        if (lod === 0) lod0Count++;
        else if (lod === 1) lod1Count++;
        else lod2Count++;
        this.setEntityShadowState(car.rig.root, lod === 0);
        car.rig.bodyPivot.position.y = Math.sin(elapsed * 22 + i * 1.7) * 0.01;
        for (const wpWheel of car.rig.wheelPivots) wpWheel.rotation.x += car.speed * dt * 3.1;
      } else {
        culledDynamic++;
      }
    }

    // Lane B: Motorbikes WITH helmeted riders entering from Arteri Melati -> slow South-West pump queue -> exiting onto Jl. Balai Utara!
    for (let i = 0; i < this.spbuBikes.length; i++) {
      const bike = this.spbuBikes[i];
      const active = i < activeBikeLimit;
      if (!active) {
        bike.collider.solid = false;
        bike.rig.root.visible = false;
        continue;
      }

      if (bike.state === 'cooldown') {
        bike.collider.solid = false;
        bike.rig.root.visible = false;
        bike.cooldownTimer -= dt;
        const entryPt = bike.track[0];
        if (bike.cooldownTimer <= 0 && isSpbuSpawnClear(entryPt.x, entryPt.z, 3.6)) {
          bike.rig.root.position.set(entryPt.x, 0, entryPt.z);
          bike.rig.root.rotation.y = 0;
          bike.wpIdx = 1;
          bike.speed = 1.7;
          bike.state = 'driving';
          bike.wasBlocked = false;
          bike.reactionTimer = 0;
        }
        continue;
      }

      bike.collider.solid = true;
      const pos = bike.rig.root.position;
      const wp = bike.track[bike.wpIdx];
      const dx = wp.x - pos.x;
      const dz = wp.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const dirX = dist > 0.01 ? dx / dist : Math.sin(bike.rig.root.rotation.y);
      const dirZ = dist > 0.01 ? dz / dist : Math.cos(bike.rig.root.rotation.y);
      const rightX = -dirZ;
      const rightZ = dirX;

      if (bike.state === 'refueling') {
        southNpcPumpOccupied = true;
        southPumpPos = { x: pos.x, z: pos.z };
        bike.speed = 0;
        bike.refuelTimer -= dt;
        if (bike.refuelTimer <= 0) {
          bike.state = 'driving';
          bike.wpIdx = Math.min(bike.track.length - 1, bike.wpIdx + 1);
          bike.reactionTimer = 0.4;
        }
      } else {
        if (dist < 0.65) {
          if (wp.isPump) {
            bike.state = 'refueling';
            bike.refuelTimer = 10.5 + (i % 3) * 1.9 + Math.random() * 1.3;
            bike.speed = 0;
            southNpcPumpOccupied = true;
            southPumpPos = { x: pos.x, z: pos.z };
          } else if (wp.isDespawn) {
            this.spbuStreetExits++;
            bike.state = 'cooldown';
            bike.collider.solid = false;
            bike.rig.root.visible = false;
            bike.cooldownTimer = spbuRushNow ? 4.5 + Math.random() * 4.0 : 10.0 + Math.random() * 7.5;
            continue;
          } else {
            bike.wpIdx = Math.min(bike.track.length - 1, bike.wpIdx + 1);
          }
        }

        let blocked = false;
        for (let j = 0; j < activeBikeLimit; j++) {
          if (j === i) continue;
          const other = this.spbuBikes[j];
          if (other.state === 'cooldown' || !other.collider.solid) continue;
          const rx = other.rig.root.position.x - pos.x;
          const rz = other.rig.root.position.z - pos.z;
          const fwd = rx * dirX + rz * dirZ;
          const lat = Math.abs(rx * rightX + rz * rightZ);
          if (fwd > 0.15 && fwd < 2.25 && lat < 1.0) {
            blocked = true;
            break;
          }
        }
        // Yield to SPBU cars & street traffic when sharing Arteri Melati / merging onto Jl. Balai Utara!
        if (!blocked && (wp.isStreet || bike.wpIdx <= 1 || bike.wpIdx >= 5)) {
          for (let j = 0; j < activeCarLimit; j++) {
            const sc = this.spbuCars[j];
            if (sc.state === 'cooldown' || !sc.collider.solid) continue;
            const rx = sc.rig.root.position.x - pos.x;
            const rz = sc.rig.root.position.z - pos.z;
            const fwd = rx * dirX + rz * dirZ;
            const lat = Math.abs(rx * rightX + rz * rightZ);
            if (fwd > 0.2 && fwd < 4.2 && lat < 1.6) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked && (wp.isStreet || bike.wpIdx === 5)) {
          for (const v of this.traffic) {
            if (!v.collider.solid) continue;
            const rx = v.rig.root.position.x - pos.x;
            const rz = v.rig.root.position.z - pos.z;
            const fwd = rx * dirX + rz * dirZ;
            const lat = Math.abs(rx * rightX + rz * rightZ);
            if (fwd > 0.2 && fwd < 4.5 && lat < 1.65) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked && wp.isStreet) {
          for (const tl of params.trafficLights) {
            const tdx = tl.x - pos.x;
            const tdz = tl.z - pos.z;
            const tFwd = tdx * dirX + tdz * dirZ;
            if (tFwd < 4.0 || tFwd > 8.6) continue;
            if (Math.abs(tdx * rightX + tdz * rightZ) > 2.6) continue;
            const sig = Math.abs(dirZ) > Math.abs(dirX) ? tl.nsSignal : tl.ewSignal;
            if (sig === 'red' || (sig === 'yellow' && tFwd > 5.4)) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked && params.playerElevation < 1.0) {
          const prx = params.playerX - pos.x;
          const prz = params.playerZ - pos.z;
          const pFwd = prx * dirX + prz * dirZ;
          const pLat = Math.abs(prx * rightX + prz * rightZ);
          if (pFwd > 0.15 && pFwd < 2.55 && pLat < 1.15) blocked = true;
        }

        if (blocked) {
          if (bike.speed < 0.2) bike.wasBlocked = true;
        } else if (bike.wasBlocked) {
          bike.wasBlocked = false;
          bike.reactionTimer = 0.72 + (i % 3) * 0.22;
        }
        if (bike.reactionTimer > 0) bike.reactionTimer -= dt;

        const baseSpd = wp.isStreet ? 3.15 : wp.isPump && dist < 2.1 ? 0.8 : 1.12;
        const wantSpd = blocked || bike.reactionTimer > 0 || bike.state === 'refueling' ? 0 : baseSpd;
        bike.speed += (wantSpd - bike.speed) * Math.min(1, dt * (wantSpd < bike.speed ? 10.5 : 2.8));
        if (bike.speed > 0.02) {
          pos.x += dirX * bike.speed * dt;
          pos.z += dirZ * bike.speed * dt;
          const desiredYaw = Math.atan2(dirX, dirZ);
          let yDiff = desiredYaw - bike.rig.root.rotation.y;
          while (yDiff > Math.PI) yDiff -= Math.PI * 2;
          while (yDiff < -Math.PI) yDiff += Math.PI * 2;
          bike.rig.root.rotation.y += yDiff * Math.min(1, dt * 6.2);
          bike.rig.chassisPivot.rotation.z +=
            (THREE.MathUtils.clamp(-yDiff * 0.2, -0.18, 0.18) - bike.rig.chassisPivot.rotation.z) *
            Math.min(1, dt * 8);
        } else {
          bike.rig.chassisPivot.rotation.z *= 0.86;
        }
      }

      bike.collider.minX = pos.x - 0.44;
      bike.collider.maxX = pos.x + 0.44;
      bike.collider.minZ = pos.z - 0.58;
      bike.collider.maxZ = pos.z + 0.58;

      const distSq = (pos.x - params.playerX) ** 2 + (pos.z - params.playerZ) ** 2;
      const inView =
        distSq <= maxDynamicDistSq && this.inCameraFrustum(params.frustum, pos.x, pos.z, 1.5, 2.2, 1.5);
      bike.rig.root.visible = inView;
      if (inView) {
        visibleDynamic++;
        const lod = distSq < lod0DistSq ? 0 : distSq < lod1DistSq ? 1 : 2;
        if (lod === 0) lod0Count++;
        else if (lod === 1) lod1Count++;
        else lod2Count++;
        this.setEntityShadowState(bike.rig.root, lod === 0);
        bike.rig.frontWheelPivot.rotation.x += bike.speed * dt * 4.0;
        bike.rig.rearWheelPivot.rotation.x += bike.speed * dt * 4.0;
        bike.rig.chassisPivot.position.y =
          bike.speed > 0.15 ? Math.sin(elapsed * 20 + i) * 0.011 : Math.sin(elapsed * 3.1 + i) * 0.008;
        if (lod === 0) {
          const look =
            bike.speed < 0.2 ? Math.sin(elapsed * 0.9 + i * 1.4) * 0.36 : 0;
          bike.rig.expression?.update(dt, elapsed, look);
        }
      } else {
        culledDynamic++;
      }
    }

    // 2 Animated Petugas SPBU (pumping nozzle, beckoning queue forward, stepping over to serve player!).
    const spbuLines = [
      'Dimulai dari nol ya Pak!',
      'Pertalite penuh atau setengah Mas?',
      'Maju yang belakang, jalur kosong!',
      'Sudah penuh, hati-hati di jalan ya!',
    ];
    for (const att of this.spbuAttendants) {
      if (att.talkCooldown > 0) att.talkCooldown -= dt;
      const pos = att.rig.root.position;
      const servingPlayer = att.side === 'south' && Boolean(params.spbuRefueling);
      const targetX = servingPlayer ? this.spbuCenter.x + 1.15 : att.baseX;
      const stepDx = targetX - pos.x;
      if (Math.abs(stepDx) > 0.04) {
        pos.x += Math.sign(stepDx) * Math.min(Math.abs(stepDx), 2.1 * dt);
      }

      const pumpTarget =
        att.side === 'north'
          ? northPumpPos
          : servingPlayer
            ? { x: params.playerX, z: params.playerZ }
            : southPumpPos;
      att.pumpingActive = att.side === 'north' ? northPumpOccupied : servingPlayer || southNpcPumpOccupied;

      const wantYaw = pumpTarget
        ? Math.atan2(pumpTarget.x - pos.x, pumpTarget.z - pos.z)
        : att.baseYaw;
      let yDiff = wantYaw - att.rig.root.rotation.y;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      att.rig.root.rotation.y += yDiff * Math.min(1, dt * 7);

      const distPlayerAtt = Math.hypot(pos.x - params.playerX, pos.z - params.playerZ);
      if (
        (servingPlayer || (distPlayerAtt < 6.0 && params.playerSpeed < 2.0 && this.ambientSpeechCooldown <= 0)) &&
        att.talkCooldown <= 0 &&
        att.pumpingActive
      ) {
        att.talkCooldown = servingPlayer ? 12.0 : 32.0;
        if (!servingPlayer) this.ambientSpeechCooldown = 7.5;
        const line = servingPlayer
          ? 'Dimulai dari nol ya Kang! Tunggu sebentar ya!'
          : spbuLines[Math.floor(Math.random() * spbuLines.length)];
        this.addSpeech(att.id, 'Petugas SPBU', line, 'happy', pos.x, 1.9, pos.z, 2.8, servingPlayer ? 2 : 1);
      }

      const attDistSq = distPlayerAtt * distPlayerAtt;
      const inView =
        attDistSq <= maxDynamicDistSq && this.inCameraFrustum(params.frustum, pos.x, pos.z, 1.2, 2.2, 1.2);
      att.rig.root.visible = inView;
      if (inView) {
        visibleDynamic++;
        const lod = attDistSq < lod0DistSq ? 0 : 1;
        if (lod === 0) lod0Count++;
        else lod1Count++;
        this.setEntityShadowState(att.rig.root, lod === 0);
        if (att.pumpingActive) {
          // Leaning slightly forward holding/pumping the red SPBU fuel nozzle!
          att.rig.torsoPivot.rotation.x = 0.14;
          att.rig.rightArmPivot.rotation.x = -1.05 + Math.sin(elapsed * 4.5 + (att.side === 'north' ? 0 : 2)) * 0.14;
          att.rig.rightArmPivot.rotation.z = -0.12;
          att.rig.leftArmPivot.rotation.x = -0.35 + Math.sin(elapsed * 2.2) * 0.08;
        } else {
          // Beckoning vehicles forward into the pump lane!
          att.rig.torsoPivot.rotation.x = 0.02;
          att.rig.rightArmPivot.rotation.x = -0.45;
          att.rig.rightArmPivot.rotation.z = -0.05;
          att.rig.leftArmPivot.rotation.x = -1.95 + Math.sin(elapsed * 6.5) * 0.35;
        }
        att.rig.bodyPivot.position.y = Math.sin(elapsed * 2.2 + pos.x) * 0.01;
        if (lod === 0) {
          att.rig.expression.update(dt, elapsed, Math.sin(elapsed * 0.8 + pos.x) * 0.25);
        }
      } else {
        culledDynamic++;
      }
    }

    // 0c. Organic Bottleneck Traffic Jam Wave (visible stalled angkot + orderly queue + lively klakson chorus!).
    if (this.jamHornSpeechCooldown > 0) this.jamHornSpeechCooldown -= dt;
    const jamRes =
      hour >= 22.2
        ? { activeJam: null, jamNotification: null, nearbyJamBoost: 0 }
        : this.updateDynamicJam(dt, params.playerX, params.playerZ, params.isWeekend, hour);
    if (hour >= 22.2 && this.activeJamIdx >= 0) {
      this.activeJamIdx = -1;
      this.jamPhase = 'clear';
      this.clearJamBottleneck();
    }
    const activeCorridor = this.activeJamIdx >= 0 ? this.jamCorridors[this.activeJamIdx] : null;
    if (this.jamBottleneckCollider.solid && activeCorridor) {
      const bnInView = this.inCameraFrustum(
        params.frustum,
        activeCorridor.headX,
        activeCorridor.headZ,
        2.6,
        2.5,
        2.6
      );
      this.jamBottleneckRig.root.visible = bnInView;
      if (bnInView) {
        visibleDynamic++;
        this.jamBottleneckRig.updateAnim(dt, elapsed);
      } else {
        culledDynamic++;
      }
    }
    const hazardBlinkOn = Math.floor(elapsed * 2.5) % 2 === 0;
    const jamBiasPt =
      activeCorridor && this.jamPhase === 'packed'
        ? { x: activeCorridor.headX, z: activeCorridor.headZ }
        : null;
    const jamHonkLines = [
      'TIIIN! Lampu ijo woy, maju!',
      'Padet nih, ada yang parkir di pinggir!',
      'Maju dikit dong Bang!',
      'Sabar ya, antre giliran jalan...',
      'Ayo jalan, udah mulai gerak tuh!',
    ];
    let organicQueuedNearby = 0;

    // 1. Living Intersection-Graph City Traffic (strict lane alignment, ordered bumper-to-bumper jams, & night thinning!).
    const trafficRatio = params.isWeekend
      ? hour >= 22.5
        ? 0.34
        : hour >= 21.25
          ? 0.62
          : 1.0
      : hour >= 22.0
        ? 0.22
        : hour >= 20.75
          ? 0.44
          : hour >= 19.5
            ? 0.72
            : 1.0;
    const activeTrafficLimit = Math.max(4, Math.round(this.traffic.length * trafficRatio));
    for (let vIdx = 0; vIdx < this.traffic.length; vIdx++) {
      const v = this.traffic[vIdx];
      const active = (!v.weekendOnly || params.isWeekend) && vIdx < activeTrafficLimit;
      v.collider.solid = active;
      if (!active) {
        v.rig.root.visible = false;
        continue;
      }

      const fromNode = this.carRoadGraph.get(v.fromNode);
      const toNode = this.carRoadGraph.get(v.toNode);
      if (!fromNode || !toNode) continue;

      const segDx = toNode.x - fromNode.x;
      const segDz = toNode.z - fromNode.z;
      const segLen = Math.max(0.1, Math.hypot(segDx, segDz));
      const segFwdX = segDx / segLen;
      const segFwdZ = segDz / segLen;
      const laneLeftX = segFwdZ;
      const laneLeftZ = -segFwdX;

      const pos = v.rig.root.position;
      const along = (pos.x - fromNode.x) * segFwdX + (pos.z - fromNode.z) * segFwdZ;
      const remain = segLen - along;

      if (remain < 9.5 && !v.plannedNextNode) {
        v.plannedNextNode = this.pickNextRoadNode(this.carRoadGraph, v.fromNode, v.toNode, jamBiasPt);
        const nextNode = this.carRoadGraph.get(v.plannedNextNode);
        if (nextNode) {
          const oDx = nextNode.x - toNode.x;
          const oDz = nextNode.z - toNode.z;
          const oLen = Math.max(0.01, Math.hypot(oDx, oDz));
          const cross = segFwdX * (oDz / oLen) - segFwdZ * (oDx / oLen);
          v.turnSignal = cross < -0.28 ? 'left' : cross > 0.28 ? 'right' : 'none';
        } else {
          v.turnSignal = 'none';
        }
      }

      if (remain < 1.85) {
        const nextId =
          v.plannedNextNode ?? this.pickNextRoadNode(this.carRoadGraph, v.fromNode, v.toNode, jamBiasPt);
        v.prevNode = v.fromNode;
        v.fromNode = v.toNode;
        v.toNode = nextId;
        v.plannedNextNode = null;
        v.turnSignal = 'none';
      }

      // Strictly track the lane axis (use gentler inner offset on Bunderan roundabout ring!).
      // If active Roadwork occupies our lane ahead, execute authentic Indonesian "buka-tutup" detour around orange cones!
      const onRoundaboutEdge = v.fromNode.startsWith('rb_') && v.toNode.startsWith('rb_');
      let laneOff = onRoundaboutEdge ? 0.55 : 1.2;
      let roadworkSlow = false;
      let roadworkYieldStop = false;
      let roadworkBypassSignal = false;
      const rw = params.activeRoadwork ?? null;
      if (rw && !onRoundaboutEdge) {
        const sameRoadDir = segFwdX * rw.dirX + segFwdZ * rw.dirZ > 0.65;
        if (sameRoadDir) {
          const rdx = rw.x - pos.x;
          const rdz = rw.z - pos.z;
          const fwdToRw = rdx * segFwdX + rdz * segFwdZ;
          const latToRw = Math.abs(rdx * laneLeftX + rdz * laneLeftZ);
          if (fwdToRw > -4.6 && fwdToRw < 11.5 && latToRw < 2.4) {
            roadworkSlow = true;
            roadworkBypassSignal = true;
            // Check if oncoming opposite-lane traffic is currently passing the work zone!
            let oncomingBusy = false;
            for (const other of this.traffic) {
              if (other === v || !other.collider.solid) continue;
              const oFx = Math.sin(other.rig.root.rotation.y);
              const oFz = Math.cos(other.rig.root.rotation.y);
              if (segFwdX * oFx + segFwdZ * oFz > -0.45) continue;
              const odx = other.rig.root.position.x - rw.x;
              const odz = other.rig.root.position.z - rw.z;
              if (Math.hypot(odx, odz) < 11.5) {
                oncomingBusy = true;
                break;
              }
            }
            if (oncomingBusy && fwdToRw > 3.2 && fwdToRw < 9.5) {
              // Yield behind orange cones until opposite lane clears ("sistem buka-tutup")!
              roadworkYieldStop = true;
            } else if (fwdToRw > -4.6 && fwdToRw < 9.2) {
              // Smoothly swing wide into center-right lane around orange cones, then merge back into left lane!
              laneOff = -0.85;
            }
          }
        }
      }

      const lookAhead = Math.min(segLen, Math.max(0, along + 3.2));
      const aimX = fromNode.x + segFwdX * lookAhead + laneLeftX * laneOff;
      const aimZ = fromNode.z + segFwdZ * lookAhead + laneLeftZ * laneOff;
      const dx = aimX - pos.x;
      const dz = aimZ - pos.z;
      const dist = Math.hypot(dx, dz);
      const dirX = dist > 0.001 ? dx / dist : segFwdX;
      const dirZ = dist > 0.001 ? dz / dist : segFwdZ;

      if (v.rig.isAngkot) {
        if (v.halteCooldown > 0) v.halteCooldown -= dt;
        if (v.halteStopTimer > 0) {
          v.halteStopTimer -= dt;
          if (v.halteStopTimer <= 0) {
            v.activeHalteId = null;
          }
        }
        if (params.allowAngkotNgetem && v.halteStopTimer <= 0) {
          if (v.ngetemTimer > 0) v.ngetemTimer -= dt;
          else {
            v.ngetemCooldown -= dt;
            if (v.ngetemCooldown <= 0 && remain > 8 && !jamRes.activeJam) {
              v.ngetemTimer = 3.0 + Math.random() * 2.0;
              v.ngetemCooldown = 48 + Math.random() * 28;
            }
          }
        }
      }

      // Real Halte Angkot Transit Logic: signal left, brake smoothly at Halte curb, drop off & board real NPCs, then signal right!
      let approachingHalte = false;
      if (v.rig.isAngkot && v.halteStopTimer <= 0 && v.halteCooldown <= 0 && hour < 22.8) {
        for (const h of this.halteSpots) {
          const dirDot = segFwdX * h.dirX + segFwdZ * h.dirZ;
          if (dirDot < 0.72) continue;
          const rdx = h.stopX - pos.x;
          const rdz = h.stopZ - pos.z;
          const fwdToStop = rdx * segFwdX + rdz * segFwdZ;
          const latToStop = Math.abs(rdx * laneLeftX + rdz * laneLeftZ);
          if (latToStop > 2.35) continue;

          const hasWaiting = this.haltePassengers.some(
            (hp) => hp.halte.id === h.id && hp.state === 'waiting'
          );
          if (!hasWaiting && v.passengersOnboard <= 0) continue;

          if (fwdToStop > 1.5 && fwdToStop < 9.5) {
            approachingHalte = true;
            break;
          }
          if (fwdToStop >= -1.2 && fwdToStop <= 1.5) {
            v.halteStopTimer = 4.4;
            v.halteCooldown = 16.0;
            v.activeHalteId = h.id;
            const doorX = pos.x + laneLeftX * 1.05;
            const doorZ = pos.z + laneLeftZ * 1.05;

            // 1) Board a waiting passenger from this Halte into the Angkot!
            const waiter = this.haltePassengers.find(
              (hp) => hp.halte.id === h.id && hp.state === 'waiting'
            );
            if (waiter) {
              waiter.state = 'boarding';
              waiter.vehicleId = v.id;
              waiter.targetX = doorX;
              waiter.targetZ = doorZ;
              waiter.timer = 3.2;
              const dPlayer = Math.hypot(pos.x - params.playerX, pos.z - params.playerZ);
              if (dPlayer < 13 && this.ambientSpeechCooldown <= 0) {
                this.ambientSpeechCooldown = 6.0;
                this.addSpeech(
                  `board_${waiter.id}`,
                  'Penumpang Angkot',
                  'Kiri Bang! Ikut naik ya!',
                  'happy',
                  waiter.rig.root.position.x,
                  1.85,
                  waiter.rig.root.position.z,
                  2.6,
                  1
                );
              }
            }

            // 2) Alight an onboard passenger out the left side door onto the Halte sidewalk!
            if (v.passengersOnboard > 0) {
              const rider = this.haltePassengers.find((hp) => hp.state === 'riding');
              if (rider) {
                rider.halte = h;
                rider.state = 'alighting';
                rider.vehicleId = null;
                rider.rig.root.position.set(doorX, 0, doorZ);
                rider.targetX = h.shelterX + h.dirX * 1.65;
                rider.targetZ = h.shelterZ + h.dirZ * 1.65;
                rider.timer = 4.0;
                v.passengersOnboard = Math.max(0, v.passengersOnboard - 1);
                this.halteAlightingTotal++;
                const dPlayer = Math.hypot(pos.x - params.playerX, pos.z - params.playerZ);
                if (dPlayer < 13 && this.ambientSpeechCooldown <= 0) {
                  this.ambientSpeechCooldown = 6.0;
                  this.addSpeech(
                    `alight_${rider.id}`,
                    'Penumpang Turun',
                    'Kiri Bang! Makasih ya!',
                    'neutral',
                    doorX,
                    1.85,
                    doorZ,
                    2.6,
                    1
                  );
                }
              }
            }
            break;
          }
        }
      }

      if (v.yieldBoostTimer > 0) v.yieldBoostTimer -= dt;
      if (v.bumpPauseTimer > 0) v.bumpPauseTimer -= dt;
      if (v.honkCooldown > 0) v.honkCooldown -= dt;
      if (v.deadlockSkipTimer > 0) v.deadlockSkipTimer -= dt;
      v.rig.updateHonkVisual(dt);

      const inJamCorridor = Boolean(
        jamRes.activeJam &&
          this.jamPhase === 'packed' &&
          pos.x >= jamRes.activeJam.minX - 1.5 &&
          pos.x <= jamRes.activeJam.maxX + 1.5 &&
          pos.z >= jamRes.activeJam.minZ - 1.5 &&
          pos.z <= jamRes.activeJam.maxZ + 1.5
      );
      const activeSignal =
        v.halteStopTimer > 1.1
          ? 'left'
          : v.halteStopTimer > 0
            ? 'right'
            : approachingHalte
              ? 'left'
              : roadworkBypassSignal
                ? 'right'
                : v.ngetemTimer > 0
                  ? 'hazard'
                  : v.turnSignal !== 'none' && remain < 9.5
                    ? v.turnSignal
                    : 'none';
      v.rig.setTurnSignal(activeSignal, hazardBlinkOn);

      let blocked = roadworkYieldStop;
      let blockedBySameLane = roadworkYieldStop;
      let emergencyStop = false;
      let blockedByPlayer = false;
      let hardBrakingForPlayer = false;
      const lookDist = inJamCorridor ? 4.35 : 4.85;
      const lookX = pos.x + dirX * lookDist;
      const lookZ = pos.z + dirZ * lookDist;
      const rightX = -dirZ;
      const rightZ = dirX;

      // 0) Obey Live 4-Way Traffic Lights ("Lampu Merah")! Stop neatly at stop-line on RED, glide forward on GREEN!
      let stoppedAtRedLight = false;
      for (const tl of params.trafficLights) {
        const tdx = tl.x - pos.x;
        const tdz = tl.z - pos.z;
        const tFwd = tdx * dirX + tdz * dirZ;
        if (tFwd < 4.4 || tFwd > 9.6) continue;
        const tLat = Math.abs(tdx * rightX + tdz * rightZ);
        if (tLat > 2.8) continue;
        const movingNS = Math.abs(dirZ) > Math.abs(dirX);
        const sig = movingNS ? tl.nsSignal : tl.ewSignal;
        if (sig === 'red' || (sig === 'yellow' && tFwd > 5.8)) {
          blocked = true;
          blockedBySameLane = true;
          stoppedAtRedLight = true;
          if (tFwd < 5.6) emergencyStop = true;
          break;
        }
      }

      // Stop behind curbside bottleneck ONLY if travelling in that SAME lane & direction (opposite lane flows freely!).
      if (!blocked && this.jamBottleneckCollider.solid && activeCorridor) {
        const headFx = Math.sin(activeCorridor.headYaw);
        const headFz = Math.cos(activeCorridor.headYaw);
        const sameDirAsBottleneck = dirX * headFx + dirZ * headFz > 0.55;
        if (sameDirAsBottleneck) {
          const bdx = activeCorridor.headX - pos.x;
          const bdz = activeCorridor.headZ - pos.z;
          const bFwd = bdx * dirX + bdz * dirZ;
          const bLat = Math.abs(bdx * rightX + bdz * rightZ);
          if (bFwd > 0.4 && bFwd < 5.35 && bLat < 1.48) {
            blocked = true;
            blockedBySameLane = true;
            if (bFwd < 4.55) emergencyStop = true;
          }
        }
      }

      if (!blocked && params.playerElevation < 1.2) {
        const prx = params.playerX - pos.x;
        const prz = params.playerZ - pos.z;
        const pFwd = prx * dirX + prz * dirZ;
        const pLat = Math.abs(prx * rightX + prz * rightZ);
        if (pFwd > 0.5 && pFwd < lookDist + 0.6 && pLat < 1.55) {
          blocked = true;
          blockedByPlayer = true;
          if (pFwd < 3.2) emergencyStop = true;
          hardBrakingForPlayer = v.currentSpeed > 1.8;
        }
      }
      if (!blocked && params.parkedPlayerBox) {
        const pb = params.parkedPlayerBox;
        if (lookX > pb.minX - 1.0 && lookX < pb.maxX + 1.0 && lookZ > pb.minZ - 1.0 && lookZ < pb.maxZ + 1.0) {
          blocked = true;
          blockedByPlayer = true;
        }
      }
      if (
        !blocked &&
        this.trafficHoldZone &&
        Math.hypot(lookX - this.trafficHoldZone.x, lookZ - this.trafficHoldZone.z) < 7.5
      ) {
        blocked = true;
      }

      // 1) Strict same-lane bumper spacing (orderly Indonesian bumper-to-bumper queue, NEVER clipping!).
      for (const other of this.traffic) {
        if (other === v || !other.collider.solid) continue;
        const op = other.rig.root.position;
        const relX = op.x - pos.x;
        const relZ = op.z - pos.z;
        const fwdDist = relX * dirX + relZ * dirZ;
        if (fwdDist < 0.25 || fwdDist > 5.05) continue;
        const latDist = Math.abs(relX * rightX + relZ * rightZ);
        if (latDist > 1.65) continue;

        const oFx = Math.sin(other.rig.root.rotation.y);
        const oFz = Math.cos(other.rig.root.rotation.y);
        const align = dirX * oFx + dirZ * oFz;

        if (align > 0.35 && latDist < 1.48) {
          blocked = true;
          blockedBySameLane = true;
          if (fwdDist < 4.25) emergencyStop = true;
          break;
        }
        if (align > -0.45 && fwdDist < 3.8 && latDist < 1.55) {
          if (v.deadlockSkipTimer <= 0 || fwdDist < 3.25) {
            blocked = true;
            if (fwdDist < 3.25) emergencyStop = true;
            break;
          }
        }
      }

      if (!blocked) {
        for (const sc of this.spbuCars) {
          if (sc.state === 'cooldown' || !sc.collider.solid) continue;
          const relX = sc.rig.root.position.x - pos.x;
          const relZ = sc.rig.root.position.z - pos.z;
          const fwdDist = relX * dirX + relZ * dirZ;
          const latDist = Math.abs(relX * rightX + relZ * rightZ);
          if (fwdDist > 0.35 && fwdDist < 4.8 && latDist < 1.6) {
            blocked = true;
            blockedBySameLane = true;
            if (fwdDist < 3.9) emergencyStop = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const sb of this.spbuBikes) {
          if (sb.state === 'cooldown' || !sb.collider.solid) continue;
          const relX = sb.rig.root.position.x - pos.x;
          const relZ = sb.rig.root.position.z - pos.z;
          const fwdDist = relX * dirX + relZ * dirZ;
          const latDist = Math.abs(relX * rightX + relZ * rightZ);
          if (fwdDist > 0.35 && fwdDist < 3.7 && latDist < 1.3) {
            blocked = true;
            if (fwdDist < 2.8) emergencyStop = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const ojol of this.rivalOjols) {
          if (!ojol.collider.solid || ojol.knockdownTimer > 0) continue;
          const relX = ojol.rig.root.position.x - pos.x;
          const relZ = ojol.rig.root.position.z - pos.z;
          const fwdDist = relX * dirX + relZ * dirZ;
          const latDist = Math.abs(relX * rightX + relZ * rightZ);
          if (fwdDist > 0.4 && fwdDist < 3.55 && latDist < 1.2) {
            blocked = true;
            if (fwdDist < 2.6) emergencyStop = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const npc of this.npcs) {
          if (!npc.collider.solid || npc.knockdownTimer > 0) continue;
          const relX = npc.rig.root.position.x - pos.x;
          const relZ = npc.rig.root.position.z - pos.z;
          const fwdDist = relX * dirX + relZ * dirZ;
          const latDist = Math.abs(relX * rightX + relZ * rightZ);
          if (fwdDist > 0.4 && fwdDist < 2.85 && latDist < 1.1) {
            blocked = true;
            break;
          }
        }
      }

      if (blocked && !blockedBySameLane && !blockedByPlayer && !inJamCorridor && v.ngetemTimer <= 0) {
        v.waitTimer += dt;
        if (v.waitTimer > 2.4 + (v.cruisePhase % 1.2)) {
          v.waitTimer = 0;
          v.deadlockSkipTimer = 0.9;
        }
      } else {
        v.waitTimer = Math.max(0, v.waitTimer - dt * 2);
      }

      // Organic human accordion shockwave: drivers pause 0.45-0.9s after obstacle ahead clears before rolling!
      const isActivelyStopped = blocked || v.halteStopTimer > 0 || v.ngetemTimer > 0 || v.bumpPauseTimer > 0;
      if (isActivelyStopped) {
        v.stopWaitTime += dt;
        if (v.currentSpeed < 0.35) v.wasBlockedStopped = true;
      } else {
        v.stopWaitTime = Math.max(0, v.stopWaitTime - dt * 2.5);
        if (v.wasBlockedStopped) {
          v.wasBlockedStopped = false;
          v.reactionTimer = 0.45 + (v.cruisePhase % 0.45);
        }
      }
      if (v.reactionTimer > 0) v.reactionTimer -= dt;

      const desiredYaw = Math.atan2(dirX, dirZ);
      let yawDiff = desiredYaw - v.rig.root.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      const weekendSlow = params.isWeekend ? 0.78 : 1.0;
      const cruiseWave = 0.92 + Math.sin(elapsed * 0.65 + v.cruisePhase) * 0.08;
      const cornerFactor = Math.abs(yawDiff) > 0.22 ? 0.58 : 1.0;
      let desiredSpeed = v.baseSpeed * weekendSlow * cruiseWave * cornerFactor;

      // NO artificial corridor-wide speed clamp! Vehicles ONLY slow/stop for REAL physical causes ahead!
      if (approachingHalte) desiredSpeed = Math.min(desiredSpeed, 1.55);
      if (roadworkSlow) desiredSpeed = Math.min(desiredSpeed, 1.38);
      if (v.yieldBoostTimer > 0) desiredSpeed *= 1.32;
      if (isActivelyStopped || v.reactionTimer > 0) desiredSpeed = 0;

      // Organic Klakson: ONLY honk when genuinely stopped in a real queue behind a vehicle/player for >= 2.6s!
      const distToPlayer = Math.hypot(pos.x - params.playerX, pos.z - params.playerZ);
      if (distToPlayer < 26 && v.currentSpeed < 0.5 && v.stopWaitTime > 2.2) {
        organicQueuedNearby++;
      }
      const stuckInRealQueue =
        (blockedBySameLane || blockedByPlayer) && !stoppedAtRedLight && v.stopWaitTime > 2.6 && desiredSpeed < 0.35;
      if (stuckInRealQueue && distToPlayer < 26 && v.honkCooldown <= 0) {
        const variant = v.rig.isAngkot
          ? 'angkot'
          : Math.random() < 0.38
            ? 'car_long'
            : 'car_short';
        params.audio.playTrafficJamHorn(variant, distToPlayer);
        v.rig.triggerHonkVisual();
        v.honkCooldown = inJamCorridor ? 2.2 + Math.random() * 2.4 : 4.2 + Math.random() * 3.5;
        if (distToPlayer < 13.5 && this.jamHornSpeechCooldown <= 0) {
          this.jamHornSpeechCooldown = 5.2;
          const line = jamHonkLines[Math.floor(Math.random() * jamHonkLines.length)];
          this.addSpeech(
            `jam_${v.id}`,
            v.rig.isAngkot ? 'Sopir Angkot' : 'Pengemudi',
            line,
            'parkir',
            pos.x,
            2.25,
            pos.z,
            2.6,
            1
          );
        }
      }

      const prevSpd = v.currentSpeed;
      if (emergencyStop) {
        v.currentSpeed = 0;
      } else {
        const accelRate = desiredSpeed < v.currentSpeed ? 11.0 : 2.1;
        v.currentSpeed += (desiredSpeed - v.currentSpeed) * Math.min(1, dt * accelRate);
      }

      const braking = desiredSpeed < 0.45 || v.currentSpeed < prevSpd - 0.04;
      v.rig.setBraking(braking);

      if (hardBrakingForPlayer && Math.hypot(pos.x - params.playerX, pos.z - params.playerZ) < 8) {
        this.addSpeech(
          `brake_${v.id}`,
          v.rig.isAngkot ? 'Sopir Angkot' : 'Pengemudi',
          'Woy rem mendadak nih! Hati-hati potong jalur!',
          'angry',
          pos.x,
          2.2,
          pos.z,
          2.6,
          2
        );
      }

      if (v.currentSpeed > 0.02) {
        const nextX = pos.x + dirX * v.currentSpeed * dt;
        const nextZ = pos.z + dirZ * v.currentSpeed * dt;
        const nextYaw = v.rig.root.rotation.y + yawDiff * Math.min(1, dt * (4.8 + v.currentSpeed * 0.45));
        const hitsOtherVeh = this.wouldVehicleOverlapAny(
          v.id,
          pos.x,
          pos.z,
          nextX,
          nextZ,
          nextYaw,
          v.rig.halfWidth,
          v.rig.halfLength,
          0.26
        );
        if (hitsOtherVeh) {
          // Hard physical stop: NEVER penetrate another car's bumper during jams or turns!
          v.currentSpeed = 0;
          v.rig.setBraking(true);
        } else if (
          this.isDrivableRoad(nextX, nextZ) &&
          !this.isVehicleBlockedByBuilding(nextX, nextZ, 1.15)
        ) {
          pos.x = nextX;
          pos.z = nextZ;
          v.rig.root.rotation.y = nextYaw;
        } else {
          // Gently steer back toward the road centerline if grazing curb while turning!
          const pullX = pos.x + (toNode.x - pos.x) * Math.min(1, dt * 3.5);
          const pullZ = pos.z + (toNode.z - pos.z) * Math.min(1, dt * 3.5);
          if (
            !this.isVehicleBlockedByBuilding(pullX, pullZ, 1.05) &&
            !this.wouldVehicleOverlapAny(
              v.id,
              pos.x,
              pos.z,
              pullX,
              pullZ,
              nextYaw,
              v.rig.halfWidth,
              v.rig.halfLength,
              0.22
            )
          ) {
            pos.x = pullX;
            pos.z = pullZ;
            v.rig.root.rotation.y = nextYaw;
          } else {
            v.currentSpeed = 0;
          }
        }
      }

      // Organic suspension pitch on braking/accelerating & subtle body roll on turns!
      const targetPitch = (v.currentSpeed - prevSpd) * -0.35;
      const targetRoll = THREE.MathUtils.clamp(-yawDiff * v.currentSpeed * 0.04, -0.09, 0.09);
      v.bodyPitch += (THREE.MathUtils.clamp(targetPitch, -0.07, 0.08) - v.bodyPitch) * Math.min(1, dt * 8);
      v.bodyRoll += (targetRoll - v.bodyRoll) * Math.min(1, dt * 7);

      const facingZ = Math.abs(Math.cos(v.rig.root.rotation.y)) > 0.5;
      const rx = facingZ ? v.rig.halfWidth : v.rig.halfLength;
      const rz = facingZ ? v.rig.halfLength : v.rig.halfWidth;
      v.collider.minX = pos.x - rx;
      v.collider.maxX = pos.x + rx;
      v.collider.minZ = pos.z - rz;
      v.collider.maxZ = pos.z + rz;

      const pDistSq =
        (pos.x - params.playerX) * (pos.x - params.playerX) +
        (pos.z - params.playerZ) * (pos.z - params.playerZ);
      if (pDistSq < 19 * 19) nearbyVehicles += v.currentSpeed < 0.85 ? 1.35 : 0.7;

      const inView =
        pDistSq <= maxDynamicDistSq &&
        this.inCameraFrustum(params.frustum, pos.x, pos.z, 2.2, 2.4, 2.2);
      v.rig.root.visible = inView;
      if (inView) {
        visibleDynamic++;
        const lod = pDistSq < lod0DistSq ? 0 : pDistSq < lod1DistSq ? 1 : 2;
        if (lod === 0) lod0Count++;
        else if (lod === 1) lod1Count++;
        else lod2Count++;
        this.setEntityShadowState(v.rig.root, lod === 0);
        if (lod < 2) {
          v.rig.bodyPivot.position.y = Math.sin(elapsed * 24 + pos.x) * 0.011;
          v.rig.bodyPivot.rotation.x = v.bodyPitch;
          v.rig.bodyPivot.rotation.z = v.bodyRoll;
          for (const wp of v.rig.wheelPivots) wp.rotation.x += v.currentSpeed * dt * 3.1;
        }
      } else {
        culledDynamic++;
      }
    }

    // 2. Dynamic Graph-Roaming Rival Ojols (half head home on quiet weekday late nights!).
    const maxNightOjols =
      !params.isWeekend && hour >= 21.5
        ? Math.ceil(this.rivalOjols.length * 0.5)
        : this.rivalOjols.length;
    for (let oIdx = 0; oIdx < this.rivalOjols.length; oIdx++) {
      const ojol = this.rivalOjols[oIdx];
      const ojolActive = oIdx < maxNightOjols || ojol.racingPickup !== null;
      ojol.collider.solid = ojolActive;
      if (!ojolActive) {
        ojol.rig.root.visible = false;
        continue;
      }
      ojol.scoreTimer -= dt;
      if (ojol.scoreTimer <= 0) {
        ojol.delivered += 1;
        ojol.earnings += 15000 + Math.floor(Math.random() * 7000);
        ojol.scoreTimer = 28 + Math.random() * 26;
      }

      const pos = ojol.rig.root.position;
      const oFrom = this.ojolRoadGraph.get(ojol.fromNode);
      const oTo = this.ojolRoadGraph.get(ojol.toNode);
      const fallbackTarget = oFrom && oTo ? this.getLanePoint(oFrom, oTo, 0.96, 0.72) : { x: pos.x, z: pos.z };
      let targetX = fallbackTarget.x;
      let targetZ = fallbackTarget.z;
      let spd = ojol.speed * (0.9 + Math.sin(elapsed * 0.9 + pos.x * 0.2) * 0.12);

      if (ojol.racingPickup) {
        targetX = ojol.racingPickup.x;
        targetZ = ojol.racingPickup.z;
        spd = 4.65;
      }

      const dx = targetX - pos.x;
      const dz = targetZ - pos.z;
      const dist = Math.hypot(dx, dz);

      if (ojol.racingPickup && dist < 2.4) {
        stolenByRivalName = ojol.name;
        ojol.delivered += 1;
        ojol.earnings += 22000;
        ojol.racingPickup = null;
        this.addSpeech(
          ojol.id,
          `${ojol.name} (${ojol.brand})`,
          'Duluan ya Kang! Orderan udah ane ambil!',
          'parkir',
          pos.x,
          2.0,
          pos.z,
          3.4
        );
      }
      if (ojol.pauseCooldown > 0) ojol.pauseCooldown -= dt;
      if (ojol.pauseTimer > 0) {
        ojol.pauseTimer -= dt;
        if (ojol.racingPickup) ojol.pauseTimer = 0;
        else spd = 0;
      } else if (!ojol.racingPickup && dist < 1.35) {
        const nextId = this.pickNextRoadNode(this.ojolRoadGraph, ojol.fromNode, ojol.toNode);
        ojol.prevNode = ojol.fromNode;
        ojol.fromNode = ojol.toNode;
        ojol.toNode = nextId;
        // Realistic everyday Ojol pickup / checking app stop near hubs!
        if (ojol.pauseCooldown <= 0 && Math.random() < 0.34) {
          ojol.pauseTimer = 3.6 + Math.random() * 2.2;
          ojol.pauseCooldown = 26 + Math.random() * 18;
          if (Math.hypot(pos.x - params.playerX, pos.z - params.playerZ) < 11) {
            const lines = [
              'Ambil pesanan pelanggan bentar ya Kang!',
              'Cek aplikasi dulu, moga dapet order gacor!',
              'Nunggu resto bungkus pesenan nih...',
            ];
            this.addSpeech(
              `pause_${ojol.id}`,
              `${ojol.name} (${ojol.brand})`,
              lines[Math.floor(Math.random() * lines.length)],
              'neutral',
              pos.x,
              2.0,
              pos.z,
              3.0,
              1
            );
          }
        }
      }

      if (ojol.knockdownTimer > 0) {
        ojol.knockdownTimer = Math.max(0, ojol.knockdownTimer - dt);
        spd = 0;
        const stand = ojol.knockdownTimer < 0.45 ? ojol.knockdownTimer / 0.45 : 1;
        ojol.rig.chassisPivot.rotation.z = 1.22 * stand;
        ojol.collider.solid = ojol.knockdownTimer <= 0;
      } else {
        ojol.rig.chassisPivot.rotation.z *= 0.85;
        ojol.collider.solid = true;
      }
      if (ojol.bumpPauseTimer > 0) {
        ojol.bumpPauseTimer -= dt;
        spd = 0;
      }
      if (ojol.honkCooldown > 0) ojol.honkCooldown -= dt;
      // Rival Ojols track lane centerline smoothly and brake cleanly behind/beside cars, bottleneck, & other ojols!
      if (spd > 0 && dist > 0.05) {
        const lDirX = dx / dist;
        const lDirZ = dz / dist;
        const lRightX = -lDirZ;
        const lRightZ = lDirX;
        const lx = pos.x + lDirX * 2.95;
        const lz = pos.z + lDirZ * 2.95;
        let blockedByTraffic = false;
        if (this.jamBottleneckCollider.solid && activeCorridor) {
          if (Math.hypot(activeCorridor.headX - lx, activeCorridor.headZ - lz) < 2.8) {
            spd = 0;
            blockedByTraffic = true;
          }
        }
        if (spd > 0) {
          for (const car of this.traffic) {
            if (!car.collider.solid) continue;
            const crx = car.rig.root.position.x - pos.x;
            const crz = car.rig.root.position.z - pos.z;
            const cFwd = crx * lDirX + crz * lDirZ;
            const cLat = Math.abs(crx * lRightX + crz * lRightZ);
            if (cFwd > -0.35 && cFwd < 3.65 && cLat < 1.55) {
              spd = 0;
              blockedByTraffic = true;
              break;
            }
          }
        }
        if (spd > 0) {
          for (const otherO of this.rivalOjols) {
            if (otherO === ojol || !otherO.collider.solid) continue;
            const orx = otherO.rig.root.position.x - pos.x;
            const orz = otherO.rig.root.position.z - pos.z;
            const oFwd = orx * lDirX + orz * lDirZ;
            const oLat = Math.abs(orx * lRightX + orz * lRightZ);
            if (oFwd > 0.1 && oFwd < 2.4 && oLat < 1.1) {
              spd = 0;
              break;
            }
          }
        }
        if (blockedByTraffic && ojol.honkCooldown <= 0) {
          const dPlayer = Math.hypot(pos.x - params.playerX, pos.z - params.playerZ);
          if (dPlayer < 22) {
            params.audio.playTrafficJamHorn('motor', dPlayer);
            ojol.honkCooldown = 3.8 + Math.random() * 3.2;
          }
        }
      }
      if (dist > 0.05 && spd > 0) {
        let dirX = dx / dist;
        let dirZ = dz / dist;
        if (ojol.racingPickup) {
          if (Math.abs(dx) > Math.abs(dz)) {
            const tryX = pos.x + Math.sign(dx) * spd * dt;
            if (this.isDrivableRoad(tryX, pos.z) && !this.isVehicleBlockedByBuilding(tryX, pos.z, 0.7)) {
              dirX = Math.sign(dx);
              dirZ = 0;
            } else {
              dirX = 0;
              dirZ = Math.sign(dz) || 1;
            }
          } else {
            const tryZ = pos.z + Math.sign(dz) * spd * dt;
            if (this.isDrivableRoad(pos.x, tryZ) && !this.isVehicleBlockedByBuilding(pos.x, tryZ, 0.7)) {
              dirX = 0;
              dirZ = Math.sign(dz);
            } else {
              dirX = Math.sign(dx) || 1;
              dirZ = 0;
            }
          }
        }
        const candX = pos.x + dirX * spd * dt;
        const candZ = pos.z + dirZ * spd * dt;
        const ojolBlockedVeh = this.wouldVehicleOverlapAny(
          ojol.id,
          pos.x,
          pos.z,
          candX,
          candZ,
          ojol.rig.root.rotation.y,
          0.45,
          0.72,
          0.22
        );
        if (
          !ojolBlockedVeh &&
          this.isDrivableRoad(candX, candZ) &&
          !this.isVehicleBlockedByBuilding(candX, candZ, 0.75)
        ) {
          pos.x = candX;
          pos.z = candZ;
        } else if (ojolBlockedVeh) {
          spd = 0;
        } else if (ojol.racingPickup) {
          ojol.racingPickup = null;
        } else if (oTo) {
          const pullX = pos.x + (oTo.x - pos.x) * Math.min(1, dt * 3.5);
          const pullZ = pos.z + (oTo.z - pos.z) * Math.min(1, dt * 3.5);
          if (!this.isVehicleBlockedByBuilding(pullX, pullZ, 0.75)) {
            pos.x = pullX;
            pos.z = pullZ;
          }
        }
        const desiredYaw = Math.atan2(dirX, dirZ);
        let diff = desiredYaw - ojol.rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ojol.rig.root.rotation.y += diff * Math.min(1, dt * 7);
        if (ojol.knockdownTimer <= 0) {
          ojol.rig.chassisPivot.rotation.z +=
            (THREE.MathUtils.clamp(-diff * 0.25, -0.22, 0.22) - ojol.rig.chassisPivot.rotation.z) *
            Math.min(1, dt * 7);
        }
      }

      ojol.collider.minX = pos.x - 0.45;
      ojol.collider.maxX = pos.x + 0.45;
      ojol.collider.minZ = pos.z - 0.65;
      ojol.collider.maxZ = pos.z + 0.65;

      const oDistSq =
        (pos.x - params.playerX) * (pos.x - params.playerX) +
        (pos.z - params.playerZ) * (pos.z - params.playerZ);
      const inView =
        oDistSq <= maxDynamicDistSq &&
        this.inCameraFrustum(params.frustum, pos.x, pos.z, 1.5, 2.2, 1.5);
      ojol.rig.root.visible = inView;
      if (inView) {
        visibleDynamic++;
        const lod = oDistSq < lod0DistSq ? 0 : oDistSq < lod1DistSq ? 1 : 2;
        if (lod === 0) lod0Count++;
        else if (lod === 1) lod1Count++;
        else lod2Count++;
        this.setEntityShadowState(ojol.rig.root, lod === 0);
        if (lod < 2) {
          ojol.rig.frontWheelPivot.rotation.x += spd * dt * 4.0;
          ojol.rig.rearWheelPivot.rotation.x += spd * dt * 4.0;
          ojol.rig.chassisPivot.position.y =
            spd > 0.2 ? Math.sin(elapsed * 22 + pos.x) * 0.012 : Math.sin(elapsed * 3.2 + pos.z) * 0.008;
        }
        if (lod === 0) {
          const ojolLook =
            spd < 0.25 ? Math.sin(elapsed * 0.95 + pos.x) * 0.34 : THREE.MathUtils.clamp(ojol.rig.chassisPivot.rotation.z * -2.2, -0.45, 0.45);
          ojol.rig.expression?.update(dt, elapsed, ojolLook);
        }
      } else {
        culledDynamic++;
      }
    }

    // 3. Rare Late-Night Begal Ambush (long 70-95s cooldown so encounters feel tense and rare!).
    const playerInSafeHaven =
      params.playerElevation > 1.2 ||
      params.safeHavens.some(
        (s) => Math.hypot(params.playerX - s.x, params.playerZ - s.z) <= s.radius
      );

    for (const b of this.begals) {
      if (!params.isLateNight) {
        b.rig.root.visible = false;
        b.collider.solid = false;
        b.state = 'dormant';
        continue;
      }

      if (b.globalCooldown > 0) {
        b.globalCooldown -= dt;
        if (b.state === 'dormant') {
          b.rig.root.visible = false;
          b.collider.solid = false;
          continue;
        }
      } else if (b.state === 'dormant') {
        b.state = 'patrol';
      }

      b.collider.solid = true;
      const pos = b.rig.root.position;
      const distToPlayer = Math.hypot(params.playerX - pos.x, params.playerZ - pos.z);
      if (b.stateTimer > 0) b.stateTimer -= dt;

      if (b.state === 'patrol') {
        if (distToPlayer < 15.5 && !playerInSafeHaven && b.globalCooldown <= 0) {
          b.state = 'chasing';
          b.stateTimer = 13.0;
          params.audio.playBegalAlert();
          this.addSpeech(b.id, 'Begal Motor', 'BERHENTI! Serahin duitnya!', 'danger', pos.x, 2.1, pos.z, 3.6);
        }
      } else if (b.state === 'chasing') {
        nightThreat = 'begal';
        if (playerInSafeHaven || b.stateTimer <= 0 || distToPlayer > 28) {
          b.state = 'fleeing';
          b.stateTimer = 7.0;
          b.globalCooldown = 75 + Math.random() * 25;
          begalEscaped = true;
          this.addSpeech(b.id, 'Begal Motor', 'Sial, dia masuk area terang! Mundur!', 'danger', pos.x, 2.1, pos.z, 3.0);
        } else if (distToPlayer < 1.38) {
          b.state = 'fleeing';
          b.stateTimer = 8.0;
          b.globalCooldown = 85 + Math.random() * 25;
          begalCaught = true;
          this.addSpeech(b.id, 'Begal Motor', 'Lumayan buat bensin! Cabut!', 'danger', pos.x, 2.1, pos.z, 3.2);
        }
      } else if (b.state === 'fleeing' && b.stateTimer <= 0) {
        b.state = 'dormant';
        b.rig.root.visible = false;
        b.collider.solid = false;
        continue;
      }

      let tx = b.patrol[b.wpIndex].x;
      let tz = b.patrol[b.wpIndex].z;
      let spd = 4.1;
      if (b.state === 'chasing') {
        tx = params.playerX;
        tz = params.playerZ;
        spd = 5.4;
      } else if (b.state === 'fleeing') {
        const awayX = pos.x - params.playerX;
        const awayZ = pos.z - params.playerZ;
        const aLen = Math.max(0.1, Math.hypot(awayX, awayZ));
        tx = pos.x + (awayX / aLen) * 18;
        tz = pos.z + (awayZ / aLen) * 18;
        spd = 6.2;
      }

      const dx = tx - pos.x;
      const dz = tz - pos.z;
      const d = Math.hypot(dx, dz);
      if (b.state === 'patrol' && d < 1.2) b.wpIndex = (b.wpIndex + 1) % b.patrol.length;
      if (d > 0.05) {
        const candX = pos.x + (dx / d) * spd * dt;
        const candZ = pos.z + (dz / d) * spd * dt;
        if (this.isDrivableRoad(candX, candZ) || b.state === 'fleeing') {
          pos.x = candX;
          pos.z = candZ;
        } else if (this.isDrivableRoad(candX, pos.z)) {
          pos.x = candX;
        } else if (this.isDrivableRoad(pos.x, candZ)) {
          pos.z = candZ;
        }
        const targetBegalYaw = Math.atan2(dx, dz);
        let bDiff = targetBegalYaw - b.rig.root.rotation.y;
        while (bDiff > Math.PI) bDiff -= Math.PI * 2;
        while (bDiff < -Math.PI) bDiff += Math.PI * 2;
        b.rig.root.rotation.y += bDiff * Math.min(1, dt * 8.5);
        b.rig.chassisPivot.rotation.z +=
          (THREE.MathUtils.clamp(-bDiff * 0.35, -0.28, 0.28) - b.rig.chassisPivot.rotation.z) *
          Math.min(1, dt * 8);
      }

      b.collider.minX = pos.x - 0.48;
      b.collider.maxX = pos.x + 0.48;
      b.collider.minZ = pos.z - 0.65;
      b.collider.maxZ = pos.z + 0.65;

      const inView = this.inCameraFrustum(params.frustum, pos.x, pos.z, 1.8, 2.4, 1.8);
      b.rig.root.visible = inView;
      if (inView) {
        visibleDynamic++;
        b.rig.frontWheelPivot.rotation.x += spd * dt * 4.5;
        b.rig.rearWheelPivot.rotation.x += spd * dt * 4.5;
      } else {
        culledDynamic++;
      }
    }

    // 4. Late-Night Urban Legend Ghosts.
    const ghostLines = [
      'Kang... antar paket ke kuburan...',
      'Hihihihi... kok sendirian malam-malam?',
      'Bang... ikut nebeng dong...',
    ];
    for (const g of this.ghosts) {
      if (!params.isLateNight) {
        g.rig.root.visible = false;
        continue;
      }
      if (g.spookCooldown > 0) g.spookCooldown -= dt;

      const pos = g.rig.root.position;
      const dist = Math.hypot(params.playerX - pos.x, params.playerZ - pos.z);
      if (dist < 11.5) {
        if (nightThreat === 'none') nightThreat = 'hantu';
        if (dist < 7.8 && g.spookCooldown <= 0) {
          g.spookCooldown = 18.0;
          ghostSpookedName = g.name;
          params.audio.playGhostWhisper();
          const line = ghostLines[Math.floor(Math.random() * ghostLines.length)];
          this.addSpeech(g.id, g.name, line, 'spooky', pos.x, 2.25, pos.z, 3.8);
        }
      }

      const inView = this.inCameraFrustum(params.frustum, pos.x, pos.z, 1.8, 2.8, 1.8);
      g.rig.root.visible = inView;
      if (inView) {
        visibleDynamic++;
        g.rig.root.rotation.y = Math.atan2(params.playerX - pos.x, params.playerZ - pos.z);
        if (g.rig.kind === 'pocong') {
          g.rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 4.4 + g.phase)) * 0.45;
          pos.x = g.anchorX + Math.sin(elapsed * 0.7 + g.phase) * 0.6;
        } else {
          g.rig.bodyPivot.position.y = 0.38 + Math.sin(elapsed * 2.5 + g.phase) * 0.25;
          pos.z = g.anchorZ + Math.sin(elapsed * 0.9 + g.phase) * 1.4;
        }
        (g.rig.auraHalo.material as THREE.SpriteMaterial).opacity =
          0.5 + Math.sin(elapsed * 5 + g.phase) * 0.24;
      } else {
        culledDynamic++;
      }
    }

    // 5. Living City NPCs: spatial O(N) anti-overlap separation, predictive passing, & time-scheduled school/market life!
    this.rebuildNpcSpatialBuckets();
    const rainOpen = params.rainIntensity > 0.14;
    const popFactor = getPopulationFactorForHour(hour, params.isWeekend);
    const farTickParity = this.npcFrameCounter % 2;
    const marketEndHour = params.isWeekend ? 21.5 : 20.25;
    const eveningEndHour = params.isWeekend ? 22.5 : 21.0;
    for (let npcIdx = 0; npcIdx < this.npcs.length; npcIdx++) {
      const npc = this.npcs[npcIdx];
      // Time-scheduled crowd density: school rush, market bustle, & evening plaza (genuinely quiet late weekday nights!).
      let hourActive = false;
      if (npc.schedule === 'school_rush') {
        hourActive = (hour >= 6.75 && hour <= 9.25) || (hour >= 12.0 && hour <= 15.5);
      } else if (npc.schedule === 'market') {
        hourActive = (hour >= 6.5 && hour <= 14.5) || (hour >= 16.0 && hour <= marketEndHour);
      } else if (npc.schedule === 'evening') {
        hourActive = hour >= 16.0 && hour <= eveningEndHour;
      } else {
        hourActive =
          npc.kind === 'polisi' ||
          (npc.kind === 'ojol_warkop' && (params.isWeekend || hour < 22.5)) ||
          (npc.kind === 'satpam' && hour >= 7.0 && hour <= 16.5) ||
          (npc.kind === 'sweeper' && hour >= 6.0 && hour <= 18.5) ||
          (npc.kind === 'bengkel_cust' && hour >= 8.0 && hour <= 20.0) ||
          npc.popRank <= popFactor;
      }
      if (!hourActive) {
        npc.rig.root.visible = false;
        npc.collider.solid = false;
        continue;
      }

      const pos = npc.rig.root.position;
      const distPlayerSq = (pos.x - params.playerX) ** 2 + (pos.z - params.playerZ) ** 2;
      // Distance AI throttling: off-screen NPCs beyond 44m skip heavy multi-probe/separation/anim on alternate frames!
      if (distPlayerSq > 44 * 44) {
        npc.rig.root.visible = false;
        culledDynamic++;
        if (npcIdx % 2 !== farTickParity) continue;
        if (npc.goalPath.length > 0 && npc.lingerTimer <= 0 && npc.speed > 0) {
          const wp = npc.goalPath[0];
          const fdx = wp.x - pos.x;
          const fdz = wp.z - pos.z;
          const fd = Math.hypot(fdx, fdz);
          if (fd < 1.2) {
            npc.goalPath.shift();
          } else {
            const step = Math.min(fd, npc.speed * dt * 2);
            pos.x += (fdx / fd) * step;
            pos.z += (fdz / fd) * step;
          }
          const fPad = npc.kind === 'cilok' ? 0.52 : 0.34;
          npc.collider.minX = pos.x - fPad;
          npc.collider.maxX = pos.x + fPad;
          npc.collider.minZ = pos.z - fPad;
          npc.collider.maxZ = pos.z + fPad;
        }
        continue;
      }

      if (npc.talkCooldown > 0) npc.talkCooldown -= dt;
      if (npc.startledTimer > 0) npc.startledTimer -= dt;
      if (npc.bumpPauseTimer > 0) npc.bumpPauseTimer -= dt;
      if (npc.dodgeTimer > 0) npc.dodgeTimer -= dt;
      if (npc.chatTimer > 0) npc.chatTimer -= dt;
      if (npc.chatCooldown > 0) npc.chatCooldown -= dt;
      if (npc.crossingWaitTimer > 0) npc.crossingWaitTimer -= dt;

      let movingSpeed = 0;

      // Mutual knockdown recovery animation (falls flat onto sidewalk then scrambles back up!).
      if (npc.knockdownTimer > 0) {
        npc.knockdownTimer = Math.max(0, npc.knockdownTimer - dt);
        const downFrac = npc.knockdownTimer < 0.4 ? npc.knockdownTimer / 0.4 : 1;
        npc.rig.bodyPivot.rotation.x = 1.42 * downFrac;
        npc.rig.bodyPivot.position.y = -0.18 * downFrac;
        npc.collider.solid = npc.knockdownTimer <= 0;
      } else {
        npc.rig.bodyPivot.rotation.x *= 0.82;
        npc.collider.solid = true;
      }

      const distPlayer = Math.sqrt(distPlayerSq);

      // Smart Rain-Shelter Seeking: when rain falls hard, hurry toward the nearest sheltered canopy!
      const isAutonomousWalker =
        npc.kind === 'hp' ||
        npc.kind === 'cilok' ||
        npc.kind === 'walker' ||
        npc.kind === 'jogger' ||
        npc.kind === 'kantor' ||
        npc.kind === 'pkl_buyer' ||
        npc.kind === 'ibu' ||
        npc.kind === 'pelajar';

      if (isAutonomousWalker && params.rainIntensity > 0.35 && !npc.rainSeeking && npc.lingerTimer <= 0) {
        this.assignNewNpcGoal(npc, hour, true);
      } else if (params.rainIntensity < 0.15 && npc.rainSeeking) {
        npc.rainSeeking = false;
      }

      // Emergency jump dodge ONLY if player gets dangerously close (< 2.5u) at speed.
      if (
        npc.knockdownTimer <= 0 &&
        npc.dodgeTimer <= 0 &&
        npc.kind !== 'polisi' &&
        params.playerElevation < 0.8 &&
        params.playerSpeed > 2.5 &&
        distPlayer < 2.55 &&
        distPlayer > 0.75
      ) {
        const awayX = (pos.x - params.playerX) / Math.max(0.1, distPlayer);
        const awayZ = (pos.z - params.playerZ) / Math.max(0.1, distPlayer);
        npc.dodgeTimer = 0.68;
        npc.dodgeX = awayX * 1.45;
        npc.dodgeZ = awayZ * 1.45;
        npc.chatTimer = 0;
        npc.startledTimer = 1.8;
        npc.rig.expression.triggerState('angry', 2.4);
        if (npc.talkCooldown <= 0) {
          npc.talkCooldown = 14.0;
          this.addSpeech(
            `dodge_${npc.id}`,
            npc.speaker,
            npc.dodgeLine || 'WOY! Hati-hati dong Bang!',
            'angry',
            pos.x,
            1.8,
            pos.z,
            2.4,
            2
          );
        }
      }

      const npcPad = npc.kind === 'cilok' ? 0.56 : 0.42;
      const nearbyPeers = this.queryNearbyNpcs(pos.x, pos.z);

      if (npc.knockdownTimer <= 0 && npc.dodgeTimer > 0) {
        const nextX = pos.x + npc.dodgeX * dt * 2.1;
        const nextZ = pos.z + npc.dodgeZ * dt * 2.1;
        if (!this.isInsideFlyoverZone(nextX, nextZ)) {
          pos.x = nextX;
          pos.z = nextZ;
        }
        this.resolveNpcWorldCollision(pos, npcPad, params.parkedPlayerBox, activePlayerBox);
        const dYaw = Math.atan2(npc.dodgeX, npc.dodgeZ);
        let dDiff = dYaw - npc.rig.root.rotation.y;
        while (dDiff > Math.PI) dDiff -= Math.PI * 2;
        while (dDiff < -Math.PI) dDiff += Math.PI * 2;
        npc.rig.root.rotation.y += dDiff * Math.min(1, dt * 12);
        npc.rig.bodyPivot.position.y = Math.sin((npc.dodgeTimer / 0.68) * Math.PI) * 0.2;
      } else if (npc.knockdownTimer <= 0 && npc.chatTimer > 0) {
        // Social interaction: face chatting partner cleanly with lively gestures!
        let diff = npc.chatPartnerYaw - npc.rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.rig.root.rotation.y += diff * Math.min(1, dt * 6);
        npc.rig.rightArmPivot.rotation.x = -0.55 + Math.sin(elapsed * 5.2 + pos.x) * 0.25;
      } else if (npc.knockdownTimer <= 0 && npc.bumpPauseTimer <= 0 && isAutonomousWalker) {
        // Proactive social greeting when two walkers cross paths cleanly on sidewalk (O(1) spatial query!).
        if (npc.chatCooldown <= 0 && !this.isBusyVehicleRoad(pos.x, pos.z) && distPlayer < 20) {
          for (let pi = 0; pi < nearbyPeers.length; pi++) {
            const other = nearbyPeers[pi];
            if (other === npc || !other.collider.solid || other.knockdownTimer > 0 || other.chatTimer > 0 || other.chatCooldown > 0) {
              continue;
            }
            if (other.kind === 'polisi' || other.kind === 'parkir' || other.kind === 'sweeper' || other.kind === 'porter') continue;
            const dMeet = Math.hypot(other.rig.root.position.x - pos.x, other.rig.root.position.z - pos.z);
            if (dMeet > 0.95 && dMeet < 2.25 && !this.isBusyVehicleRoad(other.rig.root.position.x, other.rig.root.position.z)) {
              const dur = 2.4 + Math.random() * 1.4;
              npc.chatTimer = dur;
              npc.chatCooldown = 30 + Math.random() * 18;
              npc.chatPartnerYaw = Math.atan2(other.rig.root.position.x - pos.x, other.rig.root.position.z - pos.z);
              other.chatTimer = dur;
              other.chatCooldown = 30 + Math.random() * 18;
              other.chatPartnerYaw = Math.atan2(pos.x - other.rig.root.position.x, pos.z - other.rig.root.position.z);
              npc.rig.expression.triggerState('happy', dur);
              other.rig.expression.triggerState('happy', dur);
              if (distPlayer < 4.8 && params.playerSpeed < 2.2 && npc.talkCooldown <= 0 && this.ambientSpeechCooldown <= 0) {
                npc.talkCooldown = 34.0;
                this.ambientSpeechCooldown = 7.5;
                this.addSpeech(`chat_${npc.id}`, npc.speaker, npc.banterLine, 'neutral', pos.x, 1.82, pos.z, 2.8, 1);
              }
              break;
            }
          }
        }

        if (npc.lingerTimer > 0) {
          npc.lingerTimer -= dt;
          npc.onRoadCrossing = false;
          npc.currentSpeed += (0 - npc.currentSpeed) * Math.min(1, dt * 8);
          let faceDiff = npc.hubFaceYaw - npc.rig.root.rotation.y;
          while (faceDiff > Math.PI) faceDiff -= Math.PI * 2;
          while (faceDiff < -Math.PI) faceDiff += Math.PI * 2;
          npc.rig.root.rotation.y += faceDiff * Math.min(1, dt * 4.5);

          if (npc.lingerTimer <= 0) {
            this.assignNewNpcGoal(npc, hour, params.rainIntensity > 0.35);
          } else if (
            distPlayer < 4.4 &&
            params.playerSpeed < 2.0 &&
            npc.talkCooldown <= 0 &&
            this.ambientSpeechCooldown <= 0 &&
            Math.random() < dt * 0.16
          ) {
            npc.talkCooldown = 36.0;
            this.ambientSpeechCooldown = 8.0;
            this.addSpeech(`life_${npc.id}`, npc.speaker, npc.banterLine, 'neutral', pos.x, 1.78, pos.z, 2.8, 1);
          }
        } else {
          if (npc.goalPath.length === 0) {
            this.assignNewNpcGoal(npc, hour, params.rainIntensity > 0.35);
          }
          const wp = npc.goalPath[0];
          const dx = wp.x - pos.x;
          const dz = wp.z - pos.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 1.05) {
            npc.goalPath.shift();
            npc.stuckTimer = 0;
            npc.onRoadCrossing = false;
            if (npc.goalPath.length === 0) {
              npc.lingerTimer = npc.rainSeeking ? 6.0 + Math.random() * 4.0 : 3.4 + Math.random() * 4.8;
            }
          } else {
            const rainUrgency = npc.rainSeeking ? 1.32 : 1.0;
            const arriveEase = npc.goalPath.length === 1 && dist < 2.2 ? Math.max(0.45, dist / 2.2) : 1.0;
            const targetSpd = (npc.startledTimer > 0 ? npc.speed * 1.55 : npc.speed) * rainUrgency * arriveEase;
            const goalDirX = dx / dist;
            const goalDirZ = dz / dist;
            let desiredDirX = goalDirX;
            let desiredDirZ = goalDirZ;

            // Predictive Anti-Collision Passing + Personal-Space Separation via O(1) spatial cell query!
            let sepX = 0;
            let sepZ = 0;
            const leftX = goalDirZ;
            const leftZ = -goalDirX;
            for (let pi = 0; pi < nearbyPeers.length; pi++) {
              const other = nearbyPeers[pi];
              if (other === npc || !other.collider.solid) continue;
              const relX = other.rig.root.position.x - pos.x;
              const relZ = other.rig.root.position.z - pos.z;
              const dSq = relX * relX + relZ * relZ;
              if (dSq < 0.0004 || dSq > 2.75 * 2.75) continue;
              const d = Math.sqrt(dSq);
              // Predictive early sidestep before colliding head-on or catching up from behind!
              const fwd = relX * goalDirX + relZ * goalDirZ;
              const lat = relX * leftX + relZ * leftZ;
              if (fwd > 0.1 && fwd < 2.65 && Math.abs(lat) < 0.98) {
                const passSign = lat >= 0 ? -1 : 1;
                const urgency = (2.65 - fwd) / 2.65;
                sepX += leftX * passSign * urgency * 1.35;
                sepZ += leftZ * passSign * urgency * 1.35;
              }
              if (d < 1.25) {
                const push = ((1.25 - d) / 1.25) * 1.25;
                sepX -= (relX / d) * push;
                sepZ -= (relZ / d) * push;
              }
            }
            if (sepX !== 0 || sepZ !== 0) {
              desiredDirX += sepX * 0.85;
              desiredDirZ += sepZ * 0.85;
            }

            // Smoothly walk AROUND stationary or moving player so NPCs NEVER walk into or nudge a parked courier!
            if (params.playerElevation < 0.85 && distPlayer < 2.85) {
              const toPx = params.playerX - pos.x;
              const toPz = params.playerZ - pos.z;
              const pFwd = toPx * goalDirX + toPz * goalDirZ;
              if (pFwd > -0.35 || distPlayer < 1.65) {
                const awayX = -toPx / Math.max(0.1, distPlayer);
                const awayZ = -toPz / Math.max(0.1, distPlayer);
                const latP = toPx * leftX + toPz * leftZ;
                const sideSign = latP >= 0 ? -1 : 1;
                desiredDirX = desiredDirX * 0.35 + (awayX * 0.65 + leftX * sideSign * 0.75);
                desiredDirZ = desiredDirZ * 0.35 + (awayZ * 0.65 + leftZ * sideSign * 0.75);
              }
            } else if (params.playerElevation < 0.8 && params.playerSpeed > 1.8 && distPlayer < 5.2 && distPlayer >= 2.85) {
              const awayX = (pos.x - params.playerX) / Math.max(0.1, distPlayer);
              const awayZ = (pos.z - params.playerZ) / Math.max(0.1, distPlayer);
              desiredDirX = desiredDirX * 0.45 + awayX * 0.85;
              desiredDirZ = desiredDirZ * 0.45 + awayZ * 0.85;
            }

            const dNorm = Math.max(0.01, Math.hypot(desiredDirX, desiredDirZ));
            desiredDirX /= dNorm;
            desiredDirZ /= dNorm;

            // Multi-angle obstacle steering (±35 deg, ±70 deg) including stationary player scooter!
            const probeDist = 1.2;
            if (this.isPointBlockedForNpc(pos.x + desiredDirX * probeDist, pos.z + desiredDirZ * probeDist, npcPad, params.parkedPlayerBox, activePlayerBox)) {
              const angles = [0.62 * npc.laneSide, -0.62 * npc.laneSide, 1.22 * npc.laneSide, -1.22 * npc.laneSide];
              for (const ang of angles) {
                const cA = Math.cos(ang);
                const sA = Math.sin(ang);
                const tx = desiredDirX * cA - desiredDirZ * sA;
                const tz = desiredDirX * sA + desiredDirZ * cA;
                if (!this.isPointBlockedForNpc(pos.x + tx * probeDist, pos.z + tz * probeDist, npcPad, params.parkedPlayerBox, activePlayerBox)) {
                  desiredDirX = tx;
                  desiredDirZ = tz;
                  break;
                }
              }
            }

            // Exponentially smooth direction vector -> eliminates sudden frame-to-frame twitching & spinning!
            const smoothRate = Math.min(1, dt * 8.0);
            npc.smoothDirX += (desiredDirX - npc.smoothDirX) * smoothRate;
            npc.smoothDirZ += (desiredDirZ - npc.smoothDirZ) * smoothRate;
            const smLen = Math.max(0.01, Math.hypot(npc.smoothDirX, npc.smoothDirZ));
            const dirX = npc.smoothDirX / smLen;
            const dirZ = npc.smoothDirZ / smLen;

            // Smart Curb-Wait Road Crossing: stop & look left-right toward oncoming traffic before stepping onto road!
            const onRoadNow = this.isBusyVehicleRoad(pos.x, pos.z);
            const nextStepX = pos.x + dirX * 1.15;
            const nextStepZ = pos.z + dirZ * 1.15;
            const steppingOntoRoad = !onRoadNow && this.isBusyVehicleRoad(nextStepX, nextStepZ);
            const threatYaw = steppingOntoRoad
              ? this.findApproachingVehicleYaw(
                  nextStepX,
                  nextStepZ,
                  params.playerX,
                  params.playerZ,
                  params.playerSpeed,
                  params.playerElevation
                )
              : null;

            if (threatYaw !== null) {
              npc.crossingWaitTimer = 0.55;
              npc.onRoadCrossing = false;
              npc.currentSpeed += (0 - npc.currentSpeed) * Math.min(1, dt * 10);
              let diff = threatYaw - npc.rig.root.rotation.y;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              npc.rig.root.rotation.y += diff * Math.min(1, dt * 6);
            } else {
              const crossBoost = onRoadNow ? 1.28 : 1.0;
              npc.onRoadCrossing = onRoadNow;
              npc.currentSpeed += (targetSpd * crossBoost - npc.currentSpeed) * Math.min(1, dt * 6.5);
              const prevX = pos.x;
              const prevZ = pos.z;
              const candX = pos.x + dirX * npc.currentSpeed * dt;
              const candZ = pos.z + dirZ * npc.currentSpeed * dt;

              if (!this.isInsideFlyoverZone(candX, candZ)) {
                pos.x = candX;
                pos.z = candZ;
              }

              const hitWall = this.resolveNpcWorldCollision(pos, npcPad, params.parkedPlayerBox, activePlayerBox);
              // Hard Post-Move NPC-to-NPC Separation: guarantees ZERO pedestrians ever phase through each other!
              for (let pi = 0; pi < nearbyPeers.length; pi++) {
                const other = nearbyPeers[pi];
                if (other === npc || !other.collider.solid || other.knockdownTimer > 0) continue;
                const ox = pos.x - other.rig.root.position.x;
                const oz = pos.z - other.rig.root.position.z;
                const minSep = npc.kind === 'cilok' || other.kind === 'cilok' ? 0.96 : 0.78;
                const dSq = ox * ox + oz * oz;
                if (dSq < minSep * minSep) {
                  const d = Math.sqrt(dSq);
                  const nx = d > 0.001 ? ox / d : npc.laneSide;
                  const nz = d > 0.001 ? oz / d : 0;
                  const overlap = minSep - d + 0.01;
                  const otherFixed = other.speed === 0 || other.lingerTimer > 0 || other.chatTimer > 0;
                  pos.x += nx * overlap * (otherFixed ? 1.0 : 0.6);
                  pos.z += nz * overlap * (otherFixed ? 1.0 : 0.6);
                }
              }

              if (this.isPointBlockedForNpc(pos.x, pos.z, npcPad * 0.72, params.parkedPlayerBox, activePlayerBox)) {
                pos.x = prevX;
                pos.z = prevZ;
                npc.stuckTimer += dt * 2.2;
              }
              const moved = Math.hypot(pos.x - prevX, pos.z - prevZ);
              if (hitWall && moved < npc.currentSpeed * dt * 0.35) {
                npc.stuckTimer += dt;
                if (npc.stuckTimer > 0.75) {
                  this.assignNewNpcGoal(npc, hour, params.rainIntensity > 0.35);
                }
              } else {
                npc.stuckTimer = Math.max(0, npc.stuckTimer - dt);
              }

              if (moved > 0.001) {
                const targetYaw = Math.atan2(pos.x - prevX, pos.z - prevZ);
                let diff = targetYaw - npc.rig.root.rotation.y;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                npc.rig.root.rotation.y += diff * Math.min(1, dt * 7.5);
                movingSpeed = npc.currentSpeed;
              }
            }
          }
        }
      } else if (npc.knockdownTimer <= 0 && (npc.kind === 'sweeper' || npc.kind === 'porter')) {
        // Petugas Kebersihan & Kuli Panggul Pasar smoothly patrol back & forth while yielding around stopped player!
        const segLen = Math.max(0.5, Math.hypot(npc.endX - npc.homeX, npc.endZ - npc.homeZ));
        const blockingPlayer =
          params.playerElevation < 0.85 &&
          distPlayer < 1.55 &&
          (params.playerX - pos.x) * (npc.endX - npc.homeX) * npc.dir +
            (params.playerZ - pos.z) * (npc.endZ - npc.homeZ) * npc.dir >
            0;
        if (!blockingPlayer) {
          npc.t += (npc.dir * npc.speed * dt) / segLen;
          if (npc.t >= 1) {
            npc.t = 1;
            npc.dir = -1;
          } else if (npc.t <= 0) {
            npc.t = 0;
            npc.dir = 1;
          }
        }
        const prevX = pos.x;
        const prevZ = pos.z;
        pos.x = THREE.MathUtils.lerp(npc.homeX, npc.endX, npc.t);
        pos.z = THREE.MathUtils.lerp(npc.homeZ, npc.endZ, npc.t);
        this.resolveNpcWorldCollision(pos, npcPad, params.parkedPlayerBox, activePlayerBox);
        const mv = Math.hypot(pos.x - prevX, pos.z - prevZ);
        if (mv > 0.001) {
          const tYaw = Math.atan2(pos.x - prevX, pos.z - prevZ);
          let diff = tYaw - npc.rig.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          npc.rig.root.rotation.y += diff * Math.min(1, dt * 6);
          movingSpeed = npc.speed;
        }
      } else if (npc.knockdownTimer <= 0 && npc.kind === 'turis') {
        const targetX = npc.startledTimer > 0 ? npc.endX : npc.homeX;
        const targetZ = npc.startledTimer > 0 ? npc.endZ : npc.homeZ;
        pos.x += (targetX - pos.x) * Math.min(1, dt * 3.5);
        pos.z += (targetZ - pos.z) * Math.min(1, dt * 3.5);
        this.resolveNpcWorldCollision(pos, npcPad, params.parkedPlayerBox, activePlayerBox);
      }

      const pad = npc.kind === 'cilok' ? 0.52 : 0.34;
      npc.collider.minX = pos.x - pad;
      npc.collider.maxX = pos.x + pad;
      npc.collider.minZ = pos.z - pad;
      npc.collider.maxZ = pos.z + pad;

      // Quiet, selective passive chatter: ONLY when player slows down / stops right beside the NPC, throttled globally!
      if (params.playerSpeed < 2.25 && distPlayer < 4.5 && npc.talkCooldown <= 0 && this.ambientSpeechCooldown <= 0) {
        if (npc.kind === 'parkir') {
          npc.talkCooldown = 36.0;
          this.ambientSpeechCooldown = 7.5;
          params.audio.playParkirWhistle();
          this.addSpeech(npc.id, npc.speaker, 'Terus... terus... OP! 2000 Kang!', 'parkir', pos.x, 1.75, pos.z, 2.7, 1);
        } else if (npc.kind === 'cilok') {
          npc.talkCooldown = 40.0;
          this.ambientSpeechCooldown = 8.0;
          this.addSpeech(npc.id, npc.speaker, 'Cilok bumbu kacang! Ting ting!', 'neutral', pos.x, 1.9, pos.z, 2.5, 1);
        } else if (npc.kind === 'turis') {
          npc.talkCooldown = 42.0;
          this.ambientSpeechCooldown = 8.0;
          this.addSpeech(npc.id, npc.speaker, 'Wah bagus banget sudut fotonya!', 'neutral', pos.x, 1.75, pos.z, 2.5, 1);
        } else if (npc.kind === 'ojol_warkop') {
          npc.talkCooldown = 42.0;
          this.ambientSpeechCooldown = 8.0;
          this.addSpeech(npc.id, npc.speaker, 'Ngopi dulu Kang, tekan G di Warkop!', 'happy', pos.x, 1.85, pos.z, 2.7, 1);
        } else if (npc.kind === 'sweeper') {
          npc.talkCooldown = 45.0;
          this.ambientSpeechCooldown = 8.5;
          this.addSpeech(npc.id, npc.speaker, 'Pagi Kang, trotoar sudah bersih!', 'happy', pos.x, 1.85, pos.z, 2.5, 1);
        } else if (npc.kind === 'bengkel_cust') {
          npc.talkCooldown = 44.0;
          this.ambientSpeechCooldown = 8.5;
          this.addSpeech(npc.id, npc.speaker, 'Ganti oli sama cek rem sekalian ya Kang!', 'neutral', pos.x, 1.85, pos.z, 2.7, 1);
        } else if (npc.kind === 'porter') {
          npc.talkCooldown = 44.0;
          this.ambientSpeechCooldown = 8.5;
          this.addSpeech(npc.id, npc.speaker, 'Permisi Kang, bawa sayur segar buat Pasar!', 'neutral', pos.x, 1.85, pos.z, 2.6, 1);
        } else if (npc.kind === 'school_parent') {
          npc.talkCooldown = 44.0;
          this.ambientSpeechCooldown = 8.5;
          this.addSpeech(npc.id, npc.speaker, 'Lagi nunggu anak pulang sekolah nih.', 'neutral', pos.x, 1.85, pos.z, 2.6, 1);
        }
      }

      const npcDistSq = distPlayer * distPlayer;
      const inView =
        npcDistSq <= maxDynamicDistSq &&
        this.inCameraFrustum(params.frustum, pos.x, pos.z, 1.3, 2.4, 1.3);
      npc.rig.root.visible = inView;
      if (!inView) {
        culledDynamic++;
        continue;
      }
      visibleDynamic++;
      const npcLod = npcDistSq < lod0DistSq ? 0 : npcDistSq < lod1DistSq ? 1 : 2;
      if (npcLod === 0) lod0Count++;
      else if (npcLod === 1) lod1Count++;
      else lod2Count++;
      this.setEntityShadowState(npc.rig.root, npcLod === 0);

      if (npcLod === 2) {
        continue;
      }

      if (npcLod === 0) {
        let lookYaw = Math.sin(elapsed * 0.72 + npc.idleSeed) * 0.22;
        if (npc.crossingWaitTimer > 0) {
          // Authentic left-right traffic check at the road curb before crossing!
          lookYaw = Math.sin(elapsed * 5.4 + npc.idleSeed) * 0.68;
        } else if (distPlayer < 7.5 && npc.kind !== 'hp') {
          lookYaw = Math.atan2(params.playerX - pos.x, params.playerZ - pos.z) - npc.rig.root.rotation.y;
          while (lookYaw > Math.PI) lookYaw -= Math.PI * 2;
          while (lookYaw < -Math.PI) lookYaw += Math.PI * 2;
        }
        npc.rig.expression.update(dt, elapsed, lookYaw);
      }

      // Fluid distance-integrated full-body walk, natural opposite arm swing, torso twist, & expressive idle/chat!
      const wantsBlend = movingSpeed > 0.05 ? Math.min(1.25, movingSpeed / Math.max(0.9, npc.speed)) : 0;
      npc.animSpeedBlend += (wantsBlend - npc.animSpeedBlend) * Math.min(1, dt * 9.5);
      if (movingSpeed > 0.05) {
        const strideFreq = npc.kind === 'jogger' ? 3.5 : 3.05;
        npc.walkPhase += movingSpeed * dt * strideFreq;
        if (npc.cartWheels) {
          for (const w of npc.cartWheels) w.rotation.x += movingSpeed * dt * 3.4;
        }
      }

      const blend = Math.min(1.2, npc.animSpeedBlend);
      const isJog = npc.kind === 'jogger';
      const stride = Math.sin(npc.walkPhase) * (isJog ? 0.76 : 0.56) * blend;
      const bounce = Math.abs(Math.sin(npc.walkPhase)) * (isJog ? 0.085 : 0.054) * blend;
      const idleBreathY = Math.sin(elapsed * 2.1 + npc.idleSeed) * 0.011 * (1 - Math.min(1, blend));
      const idleSwayZ = Math.sin(elapsed * 1.15 + npc.idleSeed) * 0.032 * (1 - Math.min(1, blend));

      npc.rig.leftLegPivot.rotation.x += (stride - npc.rig.leftLegPivot.rotation.x) * Math.min(1, dt * 14);
      npc.rig.rightLegPivot.rotation.x += (-stride - npc.rig.rightLegPivot.rotation.x) * Math.min(1, dt * 14);
      if (npc.dodgeTimer <= 0 && npc.knockdownTimer <= 0) {
        npc.rig.bodyPivot.position.y +=
          (bounce + idleBreathY - npc.rig.bodyPivot.position.y) * Math.min(1, dt * 12);
      }

      // Expressive torso forward lean, shoulder counter-rotation & subtle hip weight sway!
      const chattingNow = npc.chatTimer > 0 && blend < 0.25 && npc.knockdownTimer <= 0;
      const wantTorsoPitch =
        (isJog ? 0.16 : 0.075) * blend +
        (chattingNow ? 0.05 + Math.sin(elapsed * 3.4 + npc.idleSeed) * 0.03 : 0);
      const wantTorsoYaw =
        Math.sin(npc.walkPhase) * (isJog ? 0.2 : 0.14) * blend +
        (chattingNow ? Math.sin(elapsed * 1.9 + npc.idleSeed) * 0.12 : 0);
      const wantTorsoRoll = Math.cos(npc.walkPhase) * 0.052 * blend + idleSwayZ;
      npc.rig.torsoPivot.rotation.x += (wantTorsoPitch - npc.rig.torsoPivot.rotation.x) * Math.min(1, dt * 9);
      npc.rig.torsoPivot.rotation.y += (wantTorsoYaw - npc.rig.torsoPivot.rotation.y) * Math.min(1, dt * 9);
      npc.rig.torsoPivot.rotation.z += (wantTorsoRoll - npc.rig.torsoPivot.rotation.z) * Math.min(1, dt * 9);

      // Opposite arm swing for all free-handed pedestrians + natural role, crossing & hub activity gestures!
      const armsLockedByProp =
        npc.kind === 'hp' || npc.kind === 'turis' || npc.kind === 'cilok' || npc.kind === 'porter';
      if (npc.kind === 'parkir' || npc.kind === 'polisi') {
        npc.rig.rightArmPivot.rotation.x = -2.25;
        npc.rig.rightArmPivot.rotation.z =
          Math.sin(elapsed * (npc.kind === 'polisi' ? 6.5 : 10.5)) * 0.42;
        npc.rig.leftArmPivot.rotation.x = Math.sin(elapsed * 1.8 + npc.idleSeed) * 0.08;
      } else if (npc.kind === 'sweeper') {
        // Rhythmic Indonesian street sweeping motion with sapu lidi!
        npc.rig.torsoPivot.rotation.x = 0.16;
        npc.rig.torsoPivot.rotation.y = Math.sin(elapsed * 4.8 + npc.idleSeed) * 0.24;
        npc.rig.rightArmPivot.rotation.x = -0.82 + Math.sin(elapsed * 4.8 + npc.idleSeed) * 0.28;
        npc.rig.rightArmPivot.rotation.z = -0.18 + Math.cos(elapsed * 4.8 + npc.idleSeed) * 0.34;
        npc.rig.leftArmPivot.rotation.x = -0.55 - Math.sin(elapsed * 4.8 + npc.idleSeed) * 0.16;
      } else if (npc.kind === 'bengkel_cust') {
        npc.rig.rightArmPivot.rotation.x = -0.7 + Math.sin(elapsed * 3.8 + npc.idleSeed) * 0.28;
        npc.rig.leftArmPivot.rotation.x = -0.25 + Math.cos(elapsed * 2.2) * 0.12;
        npc.rig.headPivot.rotation.x = Math.sin(elapsed * 3.2) * 0.09;
      } else if (npc.kind === 'hp') {
        npc.rig.headPivot.rotation.x = 0.38 + Math.sin(elapsed * 2.2 + npc.idleSeed) * 0.04;
      } else if (npc.kind === 'pengamen') {
        npc.rig.rightArmPivot.rotation.x = -0.8 + Math.sin(elapsed * 9.0) * 0.28;
        npc.rig.leftArmPivot.rotation.x = -0.45 + Math.sin(elapsed * 3.2) * 0.08;
        npc.rig.torsoPivot.rotation.z = Math.sin(elapsed * 3.2) * 0.08;
      } else if (npc.kind === 'turis' && npc.rig.flashSprite) {
        npc.actionTimer -= dt;
        if (npc.actionTimer <= 0) {
          npc.actionTimer = 3.2 + Math.random() * 2.2;
          (npc.rig.flashSprite.material as THREE.SpriteMaterial).opacity = 0.95;
        } else {
          const mat = npc.rig.flashSprite.material as THREE.SpriteMaterial;
          mat.opacity = Math.max(0, mat.opacity - dt * 5.2);
        }
      } else if (!armsLockedByProp) {
        const lingeringAtHub = npc.lingerTimer > 0 && blend < 0.25 && npc.knockdownTimer <= 0;
        if (npc.dodgeTimer > 0) {
          // Startled raised arms while dodging out of scooter's path!
          npc.rig.leftArmPivot.rotation.x += (-1.35 - npc.rig.leftArmPivot.rotation.x) * Math.min(1, dt * 14);
          npc.rig.rightArmPivot.rotation.x += (-1.35 - npc.rig.rightArmPivot.rotation.x) * Math.min(1, dt * 14);
        } else if (chattingNow) {
          // Lively conversational hand gestures & gentle nodding while chatting!
          const g1 = -0.58 + Math.sin(elapsed * 5.4 + npc.idleSeed) * 0.32;
          const g2 = -0.42 + Math.cos(elapsed * 4.6 + npc.idleSeed) * 0.26;
          npc.rig.leftArmPivot.rotation.x += (g1 - npc.rig.leftArmPivot.rotation.x) * Math.min(1, dt * 10);
          npc.rig.rightArmPivot.rotation.x += (g2 - npc.rig.rightArmPivot.rotation.x) * Math.min(1, dt * 10);
          npc.rig.headPivot.rotation.x = Math.sin(elapsed * 4.2 + npc.idleSeed) * 0.1;
        } else if (lingeringAtHub && npc.hubActivity === 'shop') {
          // Ordering / paying at Warung, Pasar Malam, or Sinarmart!
          const pointX = -0.95 + Math.sin(elapsed * 3.8 + npc.idleSeed) * 0.22;
          npc.rig.rightArmPivot.rotation.x += (pointX - npc.rig.rightArmPivot.rotation.x) * Math.min(1, dt * 9);
          npc.rig.leftArmPivot.rotation.x += (-0.24 - npc.rig.leftArmPivot.rotation.x) * Math.min(1, dt * 9);
          npc.rig.headPivot.rotation.x = Math.sin(elapsed * 3.4 + npc.idleSeed) * 0.11;
        } else if (lingeringAtHub && npc.hubActivity === 'stretch') {
          // Jogger arm-overhead stretch & gentle bounce during plaza break!
          const stretchLift = -2.2 + Math.sin(elapsed * 2.8 + npc.idleSeed) * 0.35;
          npc.rig.leftArmPivot.rotation.x += (stretchLift - npc.rig.leftArmPivot.rotation.x) * Math.min(1, dt * 7);
          npc.rig.rightArmPivot.rotation.x += (stretchLift - npc.rig.rightArmPivot.rotation.x) * Math.min(1, dt * 7);
          npc.rig.bodyPivot.position.y += Math.abs(Math.sin(elapsed * 2.8 + npc.idleSeed)) * 0.03;
        } else {
          const armSwing = isJog ? 0.95 : 0.78;
          const leftWant = rainOpen && npc.rig.umbrellaPivot
            ? -0.78
            : -stride * armSwing + Math.sin(elapsed * 1.7 + npc.idleSeed) * 0.04 * (1 - Math.min(1, blend));
          // Iconic Indonesian "Tangan Nyeberang" raised polite stop-hand while briskly crossing asphalt!
          const rightWant = npc.onRoadCrossing
            ? -1.42
            : stride * armSwing - Math.sin(elapsed * 1.7 + npc.idleSeed) * 0.04 * (1 - Math.min(1, blend));
          npc.rig.leftArmPivot.rotation.x += (leftWant - npc.rig.leftArmPivot.rotation.x) * Math.min(1, dt * 12);
          npc.rig.rightArmPivot.rotation.x += (rightWant - npc.rig.rightArmPivot.rotation.x) * Math.min(1, dt * 12);
          npc.rig.leftArmPivot.rotation.z = 0.05 + blend * 0.04;
          npc.rig.rightArmPivot.rotation.z = npc.onRoadCrossing ? -0.26 : -0.05 - blend * 0.04;
          npc.rig.headPivot.rotation.x *= 0.88;
        }
      }

      if (npc.rig.umbrellaPivot) {
        const targetScale = rainOpen ? 1 : 0.001;
        const cur = npc.rig.umbrellaPivot.scale.x;
        const next = cur + (targetScale - cur) * Math.min(1, dt * 6);
        npc.rig.umbrellaPivot.scale.set(next, next, next);
        npc.rig.umbrellaPivot.visible = next > 0.04;
      }
    }

    // 6. Kampung Cats (strolling, taking brief sidewalk naps, & briskly trotting aside if a fast scooter approaches!).
    for (const cat of this.cats) {
      const pos = cat.rig.root.position;
      const distPlayerCat = Math.hypot(pos.x - params.playerX, pos.z - params.playerZ);
      if (cat.spookRunTimer > 0) cat.spookRunTimer -= dt;
      if (cat.napCooldown > 0) cat.napCooldown -= dt;
      if (cat.napTimer > 0) cat.napTimer -= dt;

      if (distPlayerCat < 3.6 && params.playerSpeed > 2.2 && cat.spookRunTimer <= 0) {
        cat.napTimer = 0;
        cat.spookRunTimer = 2.0;
        cat.hopTimer = Math.max(cat.hopTimer, 0.32);
      } else if (cat.walkSpeed > 0 && cat.napTimer <= 0 && cat.napCooldown <= 0 && cat.spookRunTimer <= 0) {
        cat.napTimer = 4.2 + Math.random() * 3.5;
        cat.napCooldown = 16 + Math.random() * 12;
      }

      const catMoving = cat.walkSpeed > 0 && cat.napTimer <= 0;
      if (catMoving) {
        const segLen = Math.max(0.1, Math.hypot(cat.endX - cat.homeX, cat.endZ - cat.homeZ));
        const spdMult = cat.spookRunTimer > 0 ? 2.15 : 1.0;
        cat.t += (cat.dir * cat.walkSpeed * spdMult * dt) / segLen;
        if (cat.t >= 1) {
          cat.t = 1;
          cat.dir = -1;
        } else if (cat.t <= 0) {
          cat.t = 0;
          cat.dir = 1;
        }
        const nx = THREE.MathUtils.lerp(cat.homeX, cat.endX, cat.t);
        const nz = THREE.MathUtils.lerp(cat.homeZ, cat.endZ, cat.t);
        const sx = nx - pos.x;
        const sz = nz - pos.z;
        pos.x = nx;
        pos.z = nz;
        if (Math.hypot(sx, sz) > 0.0005) {
          const catYaw = Math.atan2(sx, sz);
          let cDiff = catYaw - cat.rig.root.rotation.y;
          while (cDiff > Math.PI) cDiff -= Math.PI * 2;
          while (cDiff < -Math.PI) cDiff += Math.PI * 2;
          cat.rig.root.rotation.y += cDiff * Math.min(1, dt * 8.5);
        }
        cat.collider.minX = pos.x - 0.24;
        cat.collider.maxX = pos.x + 0.24;
        cat.collider.minZ = pos.z - 0.24;
        cat.collider.maxZ = pos.z + 0.24;
      }

      const inView = this.inCameraFrustum(params.frustum, pos.x, pos.z, 0.9, 1.2, 0.9);
      cat.rig.root.visible = inView;
      if (!inView) {
        culledDynamic++;
        continue;
      }
      visibleDynamic++;

      if (cat.hopTimer > 0) {
        cat.hopTimer = Math.max(0, cat.hopTimer - dt);
        const hopPhase = cat.hopTimer / 0.55;
        cat.rig.root.position.y = cat.baseY + Math.sin(hopPhase * Math.PI) * 0.58;
      } else if (catMoving) {
        const trotFreq = cat.spookRunTimer > 0 ? 14.0 : 8.5;
        cat.rig.root.position.y = cat.baseY + Math.abs(Math.sin(elapsed * trotFreq + pos.x)) * 0.048;
        cat.rig.torsoPivot.rotation.x = Math.sin(elapsed * trotFreq + pos.x) * 0.09;
      } else {
        // Relaxed seated/napping crouch on sidewalk!
        const crouchY = cat.napTimer > 0 ? -0.045 : 0;
        cat.rig.root.position.y += (cat.baseY + crouchY - cat.rig.root.position.y) * Math.min(1, dt * 6);
        cat.rig.torsoPivot.rotation.x *= 0.85;
      }
      cat.rig.tailPivot.rotation.z = Math.sin(elapsed * (cat.napTimer > 0 ? 2.4 : 4.8) + pos.x) * 0.42;
      cat.rig.expression.update(dt, elapsed, Math.sin(elapsed * 1.1 + pos.z) * 0.25);
    }

    // 7. Real Halte Angkot Commuters (waiting at shelter, walking to board Angkot, & alighting onto sidewalk!).
    const rainOpenHalte = params.rainIntensity > 0.25;
    for (const hp of this.haltePassengers) {
      if (hp.talkCooldown > 0) hp.talkCooldown -= dt;
      const pos = hp.rig.root.position;
      if (hp.state === 'riding') {
        hp.rig.root.visible = false;
        hp.timer -= dt;
        if (hp.timer <= 0) {
          // If no Angkot needed an alighting passenger yet, gently recycle commuter back to their Halte!
          hp.state = 'waiting';
          pos.set(hp.waitX, 0, hp.waitZ);
          hp.rig.root.rotation.y = hp.halte.shelterYaw;
        }
        continue;
      }
      if (hp.state === 'respawning') {
        hp.rig.root.visible = false;
        hp.timer -= dt;
        if (hp.timer <= 0) {
          hp.state = 'waiting';
          pos.set(hp.waitX, 0, hp.waitZ);
          hp.rig.root.rotation.y = hp.halte.shelterYaw;
        }
        continue;
      }

      let walkSpd = 0;
      if (hp.state === 'boarding') {
        hp.timer -= dt;
        const dx = hp.targetX - pos.x;
        const dz = hp.targetZ - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35 || hp.timer <= 0) {
          const veh = this.traffic.find((t) => t.id === hp.vehicleId);
          if (veh) veh.passengersOnboard = Math.min(5, veh.passengersOnboard + 1);
          this.halteBoardingTotal++;
          hp.state = 'riding';
          hp.vehicleId = null;
          hp.timer = 22 + Math.random() * 12;
          hp.rig.root.visible = false;
          continue;
        }
        walkSpd = 1.45;
        pos.x += (dx / d) * walkSpd * dt;
        pos.z += (dz / d) * walkSpd * dt;
        hp.rig.root.rotation.y = Math.atan2(dx, dz);
      } else if (hp.state === 'alighting') {
        hp.timer -= dt;
        const dx = hp.targetX - pos.x;
        const dz = hp.targetZ - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35 || hp.timer <= 0) {
          hp.state = 'respawning';
          hp.timer = 14 + Math.random() * 10;
          hp.rig.root.visible = false;
          continue;
        }
        walkSpd = 1.25;
        pos.x += (dx / d) * walkSpd * dt;
        pos.z += (dz / d) * walkSpd * dt;
        hp.rig.root.rotation.y = Math.atan2(dx, dz);
      } else {
        // Waiting patiently at Halte shelter looking toward oncoming lane!
        const wantYaw = hp.halte.shelterYaw + Math.sin(elapsed * 0.55 + hp.seed) * 0.28;
        hp.rig.root.rotation.y += (wantYaw - hp.rig.root.rotation.y) * Math.min(1, dt * 4);
      }

      const dSq = (pos.x - params.playerX) ** 2 + (pos.z - params.playerZ) ** 2;
      const inView =
        hour < 22.8 &&
        dSq <= maxDynamicDistSq &&
        this.inCameraFrustum(params.frustum, pos.x, pos.z, 1.0, 2.1, 1.0);
      hp.rig.root.visible = inView;
      if (!inView) {
        culledDynamic++;
        continue;
      }
      visibleDynamic++;
      const lod = dSq < lod0DistSq ? 0 : 1;
      this.setEntityShadowState(hp.rig.root, lod === 0);
      if (walkSpd > 0.1) {
        hp.walkPhase += walkSpd * dt * 3.4;
        const stride = Math.sin(hp.walkPhase) * 0.58;
        hp.rig.leftLegPivot.rotation.x = stride;
        hp.rig.rightLegPivot.rotation.x = -stride;
        hp.rig.leftArmPivot.rotation.x = -stride * 0.7;
        hp.rig.rightArmPivot.rotation.x = stride * 0.7;
        hp.rig.bodyPivot.position.y = Math.abs(Math.sin(hp.walkPhase)) * 0.05;
      } else {
        hp.rig.leftLegPivot.rotation.x *= 0.85;
        hp.rig.rightLegPivot.rotation.x *= 0.85;
        hp.rig.leftArmPivot.rotation.x = Math.sin(elapsed * 1.4 + hp.seed) * 0.06;
        hp.rig.rightArmPivot.rotation.x = -0.25 + Math.sin(elapsed * 2.0 + hp.seed) * 0.08;
        hp.rig.bodyPivot.position.y = Math.sin(elapsed * 2.1 + hp.seed) * 0.01;
      }
      if (hp.rig.umbrellaPivot) {
        const sc = rainOpenHalte ? 1 : 0.001;
        hp.rig.umbrellaPivot.scale.set(sc, sc, sc);
        hp.rig.umbrellaPivot.visible = rainOpenHalte;
      }
      if (lod === 0) hp.rig.expression.update(dt, elapsed, Math.sin(elapsed * 0.7 + hp.seed) * 0.3);
    }

    // 8. Kopi Senja Outdoor Cafe Patrons & Espresso Barista (lively afternoon -> warm evening hangout!).
    const cafeOpen = hour >= 9.5 && hour <= 23.4;
    const cafeLines = [
      'Kopi susu gula aren di Kopi Senja juara sih!',
      'Enak banget nongkrong sore di bawah lampu gantung!',
      'Es kopi satu lagi ya Mas Barista!',
      'Abis narik capek, mampir ngopi bentar mantap nih.',
    ];
    for (const cp of this.cafePatrons) {
      if (cp.talkCooldown > 0) cp.talkCooldown -= dt;
      if (!cafeOpen) {
        cp.rig.root.visible = false;
        continue;
      }
      const dSq = (cp.x - params.playerX) ** 2 + (cp.z - params.playerZ) ** 2;
      const inView =
        dSq <= maxDynamicDistSq && this.inCameraFrustum(params.frustum, cp.x, cp.z, 1.0, 2.2, 1.0);
      cp.rig.root.visible = inView;
      if (!inView) {
        culledDynamic++;
        continue;
      }
      visibleDynamic++;
      const lod = dSq < lod0DistSq ? 0 : 1;
      this.setEntityShadowState(cp.rig.root, lod === 0);
      if (cp.isBarista) {
        cp.rig.rightArmPivot.rotation.x = -0.82 + Math.sin(elapsed * 3.8 + cp.seed) * 0.25;
        cp.rig.leftArmPivot.rotation.x = -0.45 + Math.cos(elapsed * 2.5 + cp.seed) * 0.14;
      } else {
        // Sipping coffee & chatting warmly across the umbrella tables!
        cp.rig.rightArmPivot.rotation.x = -0.78 + Math.sin(elapsed * 2.4 + cp.seed) * 0.22;
        cp.rig.leftArmPivot.rotation.x = -0.25 + Math.cos(elapsed * 3.1 + cp.seed) * 0.15;
        cp.rig.headPivot.rotation.x = Math.sin(elapsed * 2.6 + cp.seed) * 0.08;
      }
      cp.rig.torsoPivot.rotation.z = Math.sin(elapsed * 1.4 + cp.seed) * 0.035;
      cp.rig.bodyPivot.position.y = Math.sin(elapsed * 2.0 + cp.seed) * 0.01;
      if (lod === 0) cp.rig.expression.update(dt, elapsed, Math.sin(elapsed * 0.9 + cp.seed) * 0.35);

      if (
        !cp.isBarista &&
        dSq < 6.8 * 6.8 &&
        params.playerSpeed < 1.8 &&
        cp.talkCooldown <= 0 &&
        this.ambientSpeechCooldown <= 0
      ) {
        cp.talkCooldown = 36;
        this.ambientSpeechCooldown = 9.0;
        const line = cafeLines[Math.floor(Math.random() * cafeLines.length)];
        this.addSpeech(cp.id, 'Pengunjung Kopi Senja', line, 'happy', cp.x, 1.95, cp.z, 2.8, 1);
      }
    }

    // 9. Basecamp Kopdar Anak Motor (2 casual bikes weekday evenings -> FULL 6-bike + 5-biker meetup every Weekend!).
    const kopdarWeekdayEve = !params.isWeekend && hour >= 16.5 && hour <= 22.0;
    const kopdarWeekendActive = params.isWeekend && hour >= 8.0 && hour <= 22.75;
    for (const kb of this.kopdarBikes) {
      const active = kopdarWeekendActive || (kopdarWeekdayEve && !kb.weekendOnly);
      kb.collider.solid = active;
      if (!active) {
        kb.mesh.visible = false;
        continue;
      }
      const dSq = (kb.x - params.playerX) ** 2 + (kb.z - params.playerZ) ** 2;
      const inView =
        dSq <= maxDynamicDistSq && this.inCameraFrustum(params.frustum, kb.x, kb.z, 1.3, 1.8, 1.3);
      kb.mesh.visible = inView;
      if (inView) {
        visibleDynamic++;
        this.setEntityShadowState(kb.mesh, dSq < lod0DistSq);
      } else {
        culledDynamic++;
      }
    }

    const kopdarLines = [
      'Sunmori ke Bukit Sinar bareng yuk bro!',
      'Cek sound knalpot racing baru nih, halus banget!',
      'Akhir pekan wajib kumpul di Basecamp Kopdar!',
      'Kurir Sinarjaya juga boleh merapat ngopi bro!',
    ];
    for (const bk of this.kopdarBikers) {
      if (bk.talkCooldown > 0) bk.talkCooldown -= dt;
      const active = kopdarWeekendActive || (kopdarWeekdayEve && !bk.weekendOnly);
      if (!active) {
        bk.rig.root.visible = false;
        continue;
      }
      const dSq = (bk.x - params.playerX) ** 2 + (bk.z - params.playerZ) ** 2;
      const inView =
        dSq <= maxDynamicDistSq && this.inCameraFrustum(params.frustum, bk.x, bk.z, 1.0, 2.2, 1.0);
      bk.rig.root.visible = inView;
      if (!inView) {
        culledDynamic++;
        continue;
      }
      visibleDynamic++;
      const lod = dSq < lod0DistSq ? 0 : 1;
      this.setEntityShadowState(bk.rig.root, lod === 0);
      bk.rig.rightArmPivot.rotation.x = -0.68 + Math.sin(elapsed * 3.4 + bk.seed) * 0.28;
      bk.rig.leftArmPivot.rotation.x = -0.3 + Math.cos(elapsed * 2.3 + bk.seed) * 0.16;
      bk.rig.torsoPivot.rotation.y = Math.sin(elapsed * 1.5 + bk.seed) * 0.14;
      bk.rig.headPivot.rotation.x = Math.sin(elapsed * 3.2 + bk.seed) * 0.08;
      bk.rig.bodyPivot.position.y = Math.sin(elapsed * 2.2 + bk.seed) * 0.01;
      if (lod === 0) bk.rig.expression.update(dt, elapsed, Math.sin(elapsed * 0.8 + bk.seed) * 0.36);

      if (
        dSq < 7.2 * 7.2 &&
        params.playerSpeed < 2.0 &&
        bk.talkCooldown <= 0 &&
        this.ambientSpeechCooldown <= 0
      ) {
        bk.talkCooldown = 34;
        this.ambientSpeechCooldown = 8.5;
        const line = params.isWeekend
          ? kopdarLines[Math.floor(Math.random() * kopdarLines.length)]
          : 'Abis kerja ngopi bentar di basecamp, santai dulu bro.';
        this.addSpeech(bk.id, 'Anak Motor Kopdar', line, 'happy', bk.x, 1.95, bk.z, 3.0, 1);
      }
    }

    const weekendBoost = params.isWeekend ? 0.32 : 0;
    const organicQueueBoost = organicQueuedNearby >= 3 ? Math.min(0.85, organicQueuedNearby * 0.2) : 0;
    const nearbyTrafficIntensity = Math.min(
      1,
      Math.max(jamRes.nearbyJamBoost, organicQueueBoost, nearbyVehicles * 0.25 + weekendBoost)
    );

    let nearbyPklIntensity = 0;
    if (hour < 22.5) {
      for (const hc of this.pklHubCenters) {
        const d = Math.hypot(params.playerX - hc.x, params.playerZ - hc.z);
        if (d < 16) nearbyPklIntensity = Math.max(nearbyPklIntensity, 1 - d / 16);
      }
    }

    return {
      nearbyTrafficIntensity,
      nearbyPklIntensity,
      stolenByRivalName,
      nightThreat,
      begalCaught,
      begalEscaped,
      ghostSpookedName,
      activeJam: jamRes.activeJam,
      jamNotification: jamRes.jamNotification,
      visibleDynamic,
      culledDynamic,
      lod0Count,
      lod1Count,
      lod2Count,
    };
  }
}
