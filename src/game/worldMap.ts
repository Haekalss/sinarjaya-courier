import * as THREE from 'three';
import type {
  ActiveRoadworkInfo,
  ColliderBox,
  ConstructionPlotSpec,
  DeliverySpot,
  FacilitySpot,
  FloodZoneRect,
  FlyoverGeometrySpec,
  ParkedVehicleSpec,
  RoadHazardSpec,
  RoadworkPlotSpec,
  RoundaboutSpec,
  ScheduledVendorSpec,
  SignalColor,
  TrafficLightState,
  ZoneId,
} from '../types';
import {
  CHUNKS_PER_AXIS,
  CHUNK_TILES,
  GRID_SIZE,
  TILE_SIZE,
  WORLD_HALF,
  WORLD_SIZE,
} from './constants';
import {
  createAngsanaTree,
  createBengkelStall,
  createBuyableMarkerRig,
  createCityOfficeTower,
  createClinicBuilding,
  createClothesline,
  createColonialRuko,
  createConstructionSiteRig,
  createEceranStall,
  createFlyoverStructure,
  createGapuraGang,
  createGedungSateLandmark,
  createGorStadiumComplex,
  createGrandMosqueBuilding,
  createHalteAngkot,
  createHumanNpcRig,
  createKampungHouse,
  createKontrakanHouse,
  createKopdarBasecamp,
  createLogisticsWarehouseComplex,
  createMegaMaterialDepotCompound,
  createMegaSupermarketCompound,
  createMegaTerminalCompound,
  createMiniSportsCourt,
  createModernShopBuilding,
  createMusholaBuilding,
  createOutdoorCafeLandmark,
  createOverheadWireNetworkMesh,
  createParkBenchMesh,
  createParkFountainMesh,
  createPerimeterIndustrialComplex,
  createPerimeterParkingYard,
  createPosRondaGazebo,
  createPotholeMesh,
  createRivalScooterRig,
  createRoadworkSiteRig,
  createRoundaboutIslandRig,
  createScheduledVendorStall,
  createSchoolBuilding,
  createSpbuStation,
  createSpeedBumpMesh,
  createStormDrainGrate,
  createStreetLamp,
  createTerminalParkingHubCompound,
  createTrafficLightRig,
  createUtilityPoleMesh,
  createWarkopHangout,
  createWarungMakan,
  createWholesaleMarketComplex,
  createZebraCrossingMesh,
  type BuyableMarkerRig,
  type ClotheslineRig,
  type ConstructionSiteRig,
  type FadeableStructure,
  type HumanNpcRig,
  type RoadworkSiteRig,
  type ScheduledVendorRig,
  type SharedMaterialLibrary,
  type SignSpec,
  type TreeRig,
} from './models';
import { buildInstancedCityProps } from './instancedProps';
import type { ProceduralTexturePack } from './textures';

export type TileKind = 'grass' | 'asphalt' | 'cobble' | 'alley' | 'sidewalk' | 'plaza';

export interface RoadMaterials {
  asphalt: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  alley: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshLambertMaterial;
  grass: THREE.MeshLambertMaterial;
}

export interface WorldChunk {
  cx: number;
  cz: number;
  group: THREE.Group;
  bounds: THREE.Box3;
  trees: TreeRig[];
  clotheslines: ClotheslineRig[];
  fadeables: FadeableStructure[];
}

export interface WarkopSpot {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface PolicePost {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface HalteAngkotSpot {
  id: string;
  name: string;
  shelterX: number;
  shelterZ: number;
  stopX: number;
  stopZ: number;
  dirX: number;
  dirZ: number;
  shelterYaw: number;
}

export interface OrganicFloodUniforms {
  uTime: { value: number };
  uFloodDepth: { value: number };
  uRainIntensity: { value: number };
  uDuskGlow: { value: number };
  uMinBounds: { value: THREE.Vector2 };
  uMaxBounds: { value: THREE.Vector2 };
}

export interface WorldOverlapAudit {
  buildingOverlaps: number;
  propBuildingOverlaps: number;
  buildingOnRoad: number;
  flyoverIntrusions: number;
  totalBuildings: number;
  namedBuildings: number;
  scheduledVendors: number;
  utilityPoles: number;
  wireSpans: number;
  constructionPlots: number;
}

export interface LivingShopActor {
  id: string;
  name: string;
  rig: HumanNpcRig;
  role: 'wave' | 'shovel' | 'carry' | 'pace' | 'sit' | 'browse';
  baseX: number;
  baseZ: number;
  baseYaw: number;
  patrolEndX?: number;
  patrolEndZ?: number;
  greeting: string;
  phase: number;
}

export interface WorldBuildResult {
  worldGroup: THREE.Group;
  chunks: WorldChunk[];
  grid: TileKind[][];
  colliders: ColliderBox[];
  merchantSpots: DeliverySpot[];
  deliverySpots: DeliverySpot[];
  remoteNightSpots: DeliverySpot[];
  facilities: FacilitySpot[];
  homePoint: FacilitySpot;
  spbuPoint: FacilitySpot;
  spbuQueueAnchors: { x: number; z: number; yaw: number }[];
  shelterZones: { x: number; z: number; radius: number; name: string }[];
  parkedSlots: ParkedVehicleSpec[];
  roadHazards: RoadHazardSpec[];
  scheduledVendors: ScheduledVendorRig[];
  updateScheduledVendors: (
    currentHour: number,
    elapsed: number,
    duskGlow: number,
    playerX?: number,
    playerZ?: number
  ) => void;
  constructionSites: ConstructionSiteRig[];
  updateConstructionSites: (
    dt: number,
    elapsed: number,
    duskGlow: number,
    playerX: number,
    playerZ: number
  ) => { completedName: string; completedDistrict: string; nextDistrict: string; x: number; z: number } | null;
  roadworkSites: RoadworkSiteRig[];
  roadworkCollider: ColliderBox;
  getActiveRoadwork: () => ActiveRoadworkInfo | null;
  updateRoadworkSites: (
    dt: number,
    elapsed: number,
    duskGlow: number,
    playerX: number,
    playerZ: number
  ) => { completedRoad: string; nextRoad: string; x: number; z: number } | null;
  bengkelPoint: { x: number; z: number; radius: number };
  bengkelMechanic: HumanNpcRig;
  ibuKontrakan: HumanNpcRig;
  livingShopActors: LivingShopActor[];
  updateLivingShopActors: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    currentHour?: number,
    isWeekend?: boolean
  ) => void;
  warkopSpots: WarkopSpot[];
  halteSpots: HalteAngkotSpot[];
  outdoorCafePos: { x: number; z: number };
  kopdarPos: { x: number; z: number };
  policePosts: PolicePost[];
  roundabout: RoundaboutSpec;
  trafficLights: TrafficLightState[];
  updateTrafficLights: (elapsed: number) => void;
  flyover: FlyoverGeometrySpec;
  safeHavens: { x: number; z: number; radius: number; name: string }[];
  floodRect: FloodZoneRect;
  floodWaterMesh: THREE.Mesh;
  floodUniforms: OrganicFloodUniforms;
  lampPositions: { x: number; z: number }[];
  wireNetworkMesh: THREE.Mesh | null;
  instancedDetailMeshes: THREE.InstancedMesh[];
  roadMaterials: RoadMaterials;
  spawnPoint: { x: number; z: number; yaw: number };
  overlapAudit: WorldOverlapAudit;
}

export function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: -WORLD_HALF + (gx + 0.5) * TILE_SIZE,
    z: -WORLD_HALF + (gz + 0.5) * TILE_SIZE,
  };
}

export function worldToGrid(x: number, z: number): { gx: number; gz: number } {
  return {
    gx: Math.max(0, Math.min(GRID_SIZE - 1, Math.floor((x + WORLD_HALF) / TILE_SIZE))),
    gz: Math.max(0, Math.min(GRID_SIZE - 1, Math.floor((z + WORLD_HALF) / TILE_SIZE))),
  };
}

export function getZoneAtWorld(x: number, z: number): ZoneId {
  const { gx, gz } = worldToGrid(x, z);
  if (gx >= 66) return 'timur';
  if (gz < 24) return 'utara';
  if (gz >= 70) return 'selatan';
  if (gx < 30) return 'barat';
  return 'pusat';
}

export function getTileAtWorld(grid: TileKind[][], x: number, z: number): TileKind {
  const { gx, gz } = worldToGrid(x, z);
  return grid[gz][gx];
}

function fillRect(
  grid: TileKind[][],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  kind: TileKind
): void {
  for (let z = Math.max(0, z0); z <= Math.min(GRID_SIZE - 1, z1); z++) {
    for (let x = Math.max(0, x0); x <= Math.min(GRID_SIZE - 1, x1); x++) {
      grid[z][x] = kind;
    }
  }
}

interface ReservedFootprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  tag: string;
}

export function buildMiniBandungWorld(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary
): WorldBuildResult {
  const worldGroup = new THREE.Group();
  const colliders: ColliderBox[] = [];

  // 8x8 (64) tight spatial chunks keep off-camera geometry completely unrendered.
  const chunks: WorldChunk[] = [];
  const chunkSizeWorld = CHUNK_TILES * TILE_SIZE;
  for (let cz = 0; cz < CHUNKS_PER_AXIS; cz++) {
    for (let cx = 0; cx < CHUNKS_PER_AXIS; cx++) {
      const minX = -WORLD_HALF + cx * chunkSizeWorld;
      const minZ = -WORLD_HALF + cz * chunkSizeWorld;
      const group = new THREE.Group();
      worldGroup.add(group);
      chunks.push({
        cx,
        cz,
        group,
        bounds: new THREE.Box3(
          new THREE.Vector3(
            minX - (cx === 0 ? 22 : 2.5),
            -1,
            minZ - (cz === 0 ? 22 : 2.5)
          ),
          new THREE.Vector3(
            minX + chunkSizeWorld + (cx === CHUNKS_PER_AXIS - 1 ? 22 : 2.5),
            14,
            minZ + chunkSizeWorld + (cz === CHUNKS_PER_AXIS - 1 ? 22 : 2.5)
          )
        ),
        trees: [],
        clotheslines: [],
        fadeables: [],
      });
    }
  }

  const getChunkAtWorld = (x: number, z: number): WorldChunk => {
    const cx = Math.max(
      0,
      Math.min(CHUNKS_PER_AXIS - 1, Math.floor((x + WORLD_HALF) / chunkSizeWorld))
    );
    const cz = Math.max(
      0,
      Math.min(CHUNKS_PER_AXIS - 1, Math.floor((z + WORLD_HALF) / chunkSizeWorld))
    );
    return chunks[cz * CHUNKS_PER_AXIS + cx];
  };

  // --- 1. CLEAN RATIONAL RECTANGULAR URBAN ROAD MASTERPLAN (ZERO DOUBLE PARALLEL ROADS!) ---
  const grid: TileKind[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => 'grass' as TileKind)
  );

  // Sidewalk envelopes (1 tile on each side of every avenue & kampung alley).
  // Vertical avenues: Lingkar Barat (4..6), Arteri Barat (12..15), Taman Tengah (30..33), Koridor Kencana (52..55).
  fillRect(grid, 3, 5, 7, 88, 'sidewalk');
  fillRect(grid, 11, 5, 16, 88, 'sidewalk');
  fillRect(grid, 29, 5, 34, 88, 'sidewalk');
  fillRect(grid, 51, 5, 56, 88, 'sidewalk');
  // Horizontal avenues: Bukit Cemara (6..9), Balai Utara (24..27), Flyover (46..49), Kaliwangi (66..69), Pasar Selatan (84..87).
  fillRect(grid, 3, 5, 92, 10, 'sidewalk');
  fillRect(grid, 3, 23, 92, 28, 'sidewalk');
  fillRect(grid, 3, 45, 92, 50, 'sidewalk');
  fillRect(grid, 3, 65, 92, 70, 'sidewalk');
  fillRect(grid, 3, 83, 92, 88, 'sidewalk');
  // East Kampung Melati & Gang Tikus RT 04 alley sidewalks.
  fillRect(grid, 67, 6, 70, 87, 'sidewalk');
  fillRect(grid, 79, 6, 82, 87, 'sidewalk');
  fillRect(grid, 89, 6, 92, 87, 'sidewalk');

  // Main Asphalt Avenues (4 tiles wide = 6.4u so 2 opposing lanes flow smoothly with zero deadlock!).
  fillRect(grid, 4, 6, 6, 87, 'asphalt'); // Jl. Lingkar Barat
  fillRect(grid, 12, 6, 15, 87, 'asphalt'); // Jl. Arteri Barat
  fillRect(grid, 30, 6, 33, 87, 'asphalt'); // Jl. Taman Tengah
  fillRect(grid, 4, 6, 55, 9, 'asphalt'); // Jl. Bukit Cemara
  fillRect(grid, 4, 24, 55, 27, 'asphalt'); // Jl. Balai Utara
  fillRect(grid, 4, 46, 55, 49, 'asphalt'); // Jl. Lingkar Flyover
  fillRect(grid, 4, 66, 55, 69, 'asphalt'); // Jl. Kaliwangi
  fillRect(grid, 4, 84, 55, 87, 'asphalt'); // Jl. Pasar Selatan

  // Straight Unbroken Cobblestone Koridor Sinar (classic heritage avenue).
  fillRect(grid, 52, 6, 55, 87, 'cobble');

  // --- BUNDERAN SINARJAYA (Iconic Circular Roundabout at Taman Tengah gx 31.5 x Kaliwangi gz 67.5!) ---
  const rbCenterGx = 31.5;
  const rbCenterGz = 67.5;
  for (let gz = Math.floor(rbCenterGz - 7); gz <= Math.ceil(rbCenterGz + 7); gz++) {
    for (let gx = Math.floor(rbCenterGx - 7); gx <= Math.ceil(rbCenterGx + 7); gx++) {
      if (gx < 0 || gx >= GRID_SIZE || gz < 0 || gz >= GRID_SIZE) continue;
      const distTiles = Math.hypot(gx - rbCenterGx, gz - rbCenterGz);
      if (distTiles <= 2.15) {
        grid[gz][gx] = 'grass';
      } else if (distTiles <= 5.55) {
        grid[gz][gx] = 'asphalt';
      } else if (distTiles <= 6.65 && grid[gz][gx] === 'grass') {
        grid[gz][gx] = 'sidewalk';
      }
    }
  }

  // East Kampung Melati & Gang Tikus RT 04 scooter-only paved alleys (2 tiles wide = 3.2u).
  fillRect(grid, 68, 7, 69, 86, 'alley'); // Gang RT 04
  fillRect(grid, 80, 7, 81, 86, 'alley'); // Gang Melati
  fillRect(grid, 90, 7, 91, 86, 'alley'); // Gang Timur
  fillRect(grid, 56, 7, 91, 8, 'alley');
  fillRect(grid, 56, 25, 91, 26, 'alley');
  fillRect(grid, 56, 47, 91, 48, 'alley');
  fillRect(grid, 56, 67, 91, 68, 'alley');
  fillRect(grid, 56, 85, 91, 86, 'alley');

  // --- DEDICATED OFF-ROAD FACILITY COMPOUNDS (ZERO CARS EVER CUT THROUGH THESE!) ---
  // 1. SPBU Sinarjaya Compound (Block gx 17..28, gz 11..22) with wide South & West drive-through aprons.
  fillRect(grid, 17, 12, 28, 22, 'asphalt');
  fillRect(grid, 19, 23, 26, 23, 'asphalt'); // Wide South driveway connecting to Jl. Balai Utara
  fillRect(grid, 16, 15, 16, 20, 'asphalt'); // Wide West driveway connecting to Arteri Barat
  // 2. Sekolah Negeri Tirtawangi Courtyard (Block gx 35..50, gz 11..22).
  fillRect(grid, 36, 17, 49, 22, 'plaza');
  // 3. Alun-Alun & Balai Menara Grand Central Park Block (gx 35..50, gz 29..44).
  fillRect(grid, 36, 30, 49, 43, 'plaza');
  // 4. Bengkel Kang Ujang Service Apron (Block gx 57..66, gz 51..59).
  fillRect(grid, 57, 52, 65, 58, 'sidewalk');
  // 5. Warkop Mang Oding & Pangkalan Ojol Cemara Aprons.
  fillRect(grid, 57, 72, 65, 79, 'sidewalk');
  fillRect(grid, 57, 12, 65, 18, 'sidewalk');
  // 6. Warung Bu Tati & Taman Pasar Selatan Promenade (Block gx 35..50, gz 71..82).
  fillRect(grid, 36, 72, 42, 81, 'sidewalk');
  fillRect(grid, 43, 73, 49, 81, 'plaza');
  // 7. Kontrakan RT 04 Terrace Apron (Block gx 71..78, gz 51..59).
  fillRect(grid, 71, 52, 77, 58, 'sidewalk');
  // 8. Kopi Senja Outdoor Cafe Garden Terrace (Block gx 38..45, gz 52..59) + walkway to Koridor Sinar.
  fillRect(grid, 38, 52, 45, 59, 'plaza');
  fillRect(grid, 46, 55, 50, 56, 'plaza');
  // 9. Basecamp Kopdar Anak Motor Hangout Plaza (Block gx 58..65, gz 60..64).
  fillRect(grid, 58, 60, 65, 64, 'plaza');
  // 10. MASSIVE Full-Block Drive-In Compounds: Terminal Bus Sinarjaya (gx 17..28, gz 71..82) & TB. Sinar Bangunan (gx 17..28, gz 51..60)!
  for (let gz = 71; gz <= 82; gz++) {
    for (let gx = 17; gx <= 28; gx++) {
      if (grid[gz][gx] === 'grass' || grid[gz][gx] === 'sidewalk') {
        grid[gz][gx] = 'plaza';
      }
    }
  }
  fillRect(grid, 16, 74, 16, 79, 'plaza'); // Wide West bus & bike driveway onto Jl. Arteri Barat
  fillRect(grid, 20, 83, 25, 83, 'plaza'); // Wide South exit driveway onto Jl. Pasar Selatan

  fillRect(grid, 17, 51, 28, 60, 'plaza'); // TB. Sinar Bangunan sprawling dirty yard
  fillRect(grid, 16, 54, 16, 57, 'plaza'); // Wide West truck driveway onto Jl. Arteri Barat
  fillRect(grid, 29, 54, 29, 57, 'plaza'); // East customer driveway onto Jl. Taman Tengah

  // 11. Large Perimeter Complex Aprons & Perimeter Parking Lots (Camera-facing North/West showcase & South/East logistics!).
  fillRect(grid, 1, 13, 3, 81, 'plaza'); // Continuous West bustling strip (Pasar Induk, Rest Area, Parkir Terminal!)
  fillRect(grid, 92, 13, 94, 81, 'plaza'); // Continuous East logistics & kampung parking strip along Gang Timur
  fillRect(grid, 4, 4, 12, 5, 'plaza'); // GOR Sinarjaya North-West forecourt + parking
  fillRect(grid, 55, 1, 70, 4, 'plaza'); // SINARMART GROSIR 24J & Wide Front Parking Lot (facing South into ISO camera!)
  fillRect(grid, 75, 1, 88, 4, 'plaza'); // Pasar Pagi & Parkir Wisata Utara (facing South into ISO camera!)
  fillRect(grid, 4, 88, 89, 93, 'plaza'); // Continuous South warehouse, logistics & culinary strip along Jl. Pasar Selatan

  // --- 2. TERRAIN & CHUNKED PAVED LAYER INSTANCING ---
  const grassTex = texPack.grassMap.clone();
  grassTex.repeat.set(96, 96);
  grassTex.needsUpdate = true;

  const baseGroundMat = new THREE.MeshLambertMaterial({ map: grassTex });
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 220, WORLD_SIZE + 220),
    baseGroundMat
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = 0;
  baseGround.receiveShadow = true;
  worldGroup.add(baseGround);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: texPack.asphaltMap,
    bumpMap: texPack.asphaltBump,
    bumpScale: 0.035,
    roughnessMap: texPack.asphaltRough,
    roughness: 0.88,
    metalness: 0.05,
  });

  const cobbleMat = new THREE.MeshStandardMaterial({
    map: texPack.cobbleMap,
    bumpMap: texPack.cobbleBump,
    bumpScale: 0.065,
    roughnessMap: texPack.cobbleRough,
    roughness: 0.84,
    metalness: 0.06,
  });

  const alleyMat = new THREE.MeshStandardMaterial({
    map: texPack.alleyMap,
    roughness: 0.88,
    metalness: 0.04,
  });

  const sidewalkMat = new THREE.MeshLambertMaterial({ map: texPack.sidewalkMap });

  const tileGeom = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
  tileGeom.rotateX(-Math.PI / 2);
  const dummy = new THREE.Object3D();

  for (const chunk of chunks) {
    const startX = chunk.cx * CHUNK_TILES;
    const startZ = chunk.cz * CHUNK_TILES;
    const buckets: Record<Exclude<TileKind, 'grass'>, { x: number; z: number }[]> = {
      asphalt: [],
      cobble: [],
      alley: [],
      sidewalk: [],
      plaza: [],
    };

    for (let gz = startZ; gz < startZ + CHUNK_TILES; gz++) {
      for (let gx = startX; gx < startX + CHUNK_TILES; gx++) {
        const k = grid[gz][gx];
        if (k !== 'grass') buckets[k].push(gridToWorld(gx, gz));
      }
    }

    const addLayer = (
      coords: { x: number; z: number }[],
      mat: THREE.Material,
      height: number
    ) => {
      if (coords.length === 0) return;
      const inst = new THREE.InstancedMesh(tileGeom, mat, coords.length);
      inst.receiveShadow = true;
      coords.forEach((pt, idx) => {
        dummy.position.set(pt.x, height, pt.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      chunk.group.add(inst);
    };

    addLayer(buckets.sidewalk, sidewalkMat, 0.02);
    addLayer(buckets.plaza, sidewalkMat, 0.025);
    addLayer(buckets.asphalt, asphaltMat, 0.015);
    addLayer(buckets.cobble, cobbleMat, 0.018);
    addLayer(buckets.alley, alleyMat, 0.016);
  }

  // --- 3. DRIVABLE 3D FLYOVER LINGKAR BARAT (gx 18..48, gz 46..49) ---
  const fwRampW = gridToWorld(18, 47.5);
  const fwDeckW = gridToWorld(24, 47.5);
  const fwDeckE = gridToWorld(42, 47.5);
  const fwRampE = gridToWorld(48, 47.5);
  const fwZMin = gridToWorld(31, 46).z - TILE_SIZE * 0.45;
  const fwZMax = gridToWorld(31, 49).z + TILE_SIZE * 0.45;

  const flyover: FlyoverGeometrySpec = {
    rampWestMinX: fwRampW.x,
    deckMinX: fwDeckW.x,
    deckMaxX: fwDeckE.x,
    rampEastMaxX: fwRampE.x,
    minZ: fwZMin,
    maxZ: fwZMax,
    deckHeight: 3.75,
  };

  const flyoverBuilt = createFlyoverStructure(texPack, mats, flyover);
  worldGroup.add(flyoverBuilt.group);
  for (const pp of flyoverBuilt.pillarPositions) {
    colliders.push({
      minX: pp.x - 0.5,
      maxX: pp.x + 0.5,
      minZ: pp.z - 0.5,
      maxZ: pp.z + 0.5,
      kind: 'prop',
      solid: true,
      tag: 'Tiang Flyover',
    });
  }

  // Cekungan Kaliwangi organic flood basin (custom GLSL irregular shoreline + animated rain ripples!).
  const floodMin = gridToWorld(11, 61);
  const floodMax = gridToWorld(31, 70);
  const floodRect: FloodZoneRect = {
    minX: floodMin.x - TILE_SIZE * 0.5,
    maxX: floodMax.x + TILE_SIZE * 0.5,
    minZ: floodMin.z - TILE_SIZE * 0.5,
    maxZ: floodMax.z + TILE_SIZE * 0.5,
  };
  const floodUniforms: OrganicFloodUniforms = {
    uTime: { value: 0 },
    uFloodDepth: { value: 0 },
    uRainIntensity: { value: 0 },
    uDuskGlow: { value: 0 },
    uMinBounds: { value: new THREE.Vector2(floodRect.minX, floodRect.minZ) },
    uMaxBounds: { value: new THREE.Vector2(floodRect.maxX, floodRect.maxZ) },
  };
  const floodMat = new THREE.ShaderMaterial({
    uniforms: floodUniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFloodDepth;
      uniform float uRainIntensity;
      uniform float uDuskGlow;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2d(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 3; i++) {
          v += a * noise2d(p);
          p = p * 2.07 + vec2(17.1, 31.4);
          a *= 0.5;
        }
        return v;
      }

      float rainRing(vec2 wp, float cellScale, float speed, float phaseShift) {
        vec2 g = wp * cellScale;
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float rnd = hash21(id + phaseShift);
        float t = fract(uTime * speed + rnd);
        vec2 jitter = (vec2(hash21(id + 3.1), hash21(id + 9.7)) - 0.5) * 0.42;
        float dist = length(f - jitter);
        float radius = t * 0.46;
        float ring = smoothstep(0.045, 0.0, abs(dist - radius));
        return ring * (1.0 - t) * (1.0 - t);
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        // Organic irregular depression shape (heavier along low Kaliwangi road basin + warped shoreline tongues).
        float nShape = fbm(vWorldPos.xz * 0.14 + vec2(2.3, -1.7));
        float nDetail = fbm(vWorldPos.xz * 0.42 - vec2(uTime * 0.06, uTime * 0.04));
        float basinDist = length(vec2(centered.x * 0.94, centered.y * 1.02));
        float edgeMask = basinDist + (nShape - 0.52) * 0.72 + (nDetail - 0.5) * 0.24;

        // Water expands outward organically from low gutter pockets as uFloodDepth rises!
        float reach = mix(0.28, 0.96, clamp(uFloodDepth, 0.0, 1.0));
        float waterPresence = smoothstep(reach, reach - 0.28, edgeMask);
        if (waterPresence < 0.015) discard;

        // Subtle secondary puddles pooling near margins.
        float depthCore = smoothstep(reach - 0.04, reach - 0.52, edgeMask) * uFloodDepth;

        // Gentle runoff flow + animated concentric raindrop ripples across surface!
        float flowWave = sin(vWorldPos.x * 1.9 + vWorldPos.z * 1.15 - uTime * 2.35 + nDetail * 4.0) * 0.5 + 0.5;
        float ripples =
          rainRing(vWorldPos.xz, 0.55, 0.85, 1.0) +
          rainRing(vWorldPos.xz + vec2(3.7, 5.2), 0.78, 1.05, 7.3) * 0.75;
        ripples *= (0.28 + uRainIntensity * 0.95);

        // Murky tropical urban stormwater color palette (shallow wet edge -> deeper slate-teal gutter center).
        vec3 shallowCol = vec3(0.20, 0.31, 0.37);
        vec3 deepCol = vec3(0.11, 0.24, 0.34);
        vec3 col = mix(shallowCol, deepCol, depthCore);

        // Subtle cool sky specular + warm dusk streetlamp reflection glints on moving ripples.
        vec3 skyGlint = vec3(0.52, 0.70, 0.84) * (flowWave * 0.16 + ripples * 0.44);
        vec3 lampGlint = vec3(0.98, 0.68, 0.36) * uDuskGlow * (0.14 + flowWave * 0.20 + ripples * 0.38);
        col += skyGlint + lampGlint;

        // Soft feathered muddy-foam margin sheen right along irregular edge.
        float foam = smoothstep(0.06, 0.26, waterPresence) * (1.0 - smoothstep(0.26, 0.52, waterPresence));
        col += vec3(0.15, 0.20, 0.23) * foam;

        float alpha = waterPresence * mix(0.42, 0.86, depthCore) * smoothstep(0.02, 0.22, uFloodDepth);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
      }
    `,
  });
  const floodWaterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(floodRect.maxX - floodRect.minX, floodRect.maxZ - floodRect.minZ, 20, 12),
    floodMat
  );
  floodWaterMesh.rotation.x = -Math.PI / 2;
  floodWaterMesh.position.set(
    (floodRect.minX + floodRect.maxX) * 0.5,
    0.036,
    (floodRect.minZ + floodRect.maxZ) * 0.5
  );
  floodWaterMesh.renderOrder = 2;
  floodWaterMesh.visible = false;
  worldGroup.add(floodWaterMesh);

  // --- 4. STRICT GLOBAL SPATIAL OCCUPANCY REGISTRY (MATHEMATICALLY ZERO OVERLAP!) ---
  const spatialRegistry: ReservedFootprint[] = [];
  const flyoverNoBuild: ReservedFootprint = {
    minX: flyover.rampWestMinX - 3.6,
    maxX: flyover.rampEastMaxX + 3.6,
    minZ: flyover.minZ - 3.0,
    maxZ: flyover.maxZ + 3.0,
    tag: 'Zona Flyover',
  };

  const boxesOverlap = (
    a: { minX: number; maxX: number; minZ: number; maxZ: number },
    b: { minX: number; maxX: number; minZ: number; maxZ: number },
    pad = 0
  ): boolean =>
    a.maxX + pad > b.minX &&
    a.minX - pad < b.maxX &&
    a.maxZ + pad > b.minZ &&
    a.minZ - pad < b.maxZ;

  const isTileRoad = (gx: number, gz: number): boolean => {
    if (gx < 0 || gz < 0 || gx >= GRID_SIZE || gz >= GRID_SIZE) return true;
    const k = grid[gz][gx];
    return k === 'asphalt' || k === 'cobble' || k === 'alley';
  };

  const boxTouchesTile = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    predicate: (k: TileKind) => boolean
  ): boolean => {
    const g0 = worldToGrid(minX, minZ);
    const g1 = worldToGrid(maxX, maxZ);
    for (let gz = g0.gz; gz <= g1.gz; gz++) {
      for (let gx = g0.gx; gx <= g1.gx; gx++) {
        if (predicate(grid[gz][gx])) return true;
      }
    }
    return false;
  };

  const canReserveBox = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    opts: {
      margin?: number;
      forbidRoad?: boolean;
      forbidPlaza?: boolean;
      forbidSidewalk?: boolean;
      forbidFlyover?: boolean;
    } = {}
  ): boolean => {
    const margin = opts.margin ?? 0.35;
    if (
      minX < -WORLD_HALF + 2.4 ||
      maxX > WORLD_HALF - 2.4 ||
      minZ < -WORLD_HALF + 2.4 ||
      maxZ > WORLD_HALF - 2.4
    ) {
      return false;
    }
    const candidate = { minX, maxX, minZ, maxZ };
    if ((opts.forbidFlyover ?? true) && boxesOverlap(candidate, flyoverNoBuild, 0)) {
      return false;
    }
    if (
      opts.forbidRoad &&
      boxTouchesTile(
        minX - 0.2,
        maxX + 0.2,
        minZ - 0.2,
        maxZ + 0.2,
        (k) => k === 'asphalt' || k === 'cobble' || k === 'alley'
      )
    ) {
      return false;
    }
    if (opts.forbidPlaza && boxTouchesTile(minX, maxX, minZ, maxZ, (k) => k === 'plaza')) {
      return false;
    }
    if (opts.forbidSidewalk && boxTouchesTile(minX, maxX, minZ, maxZ, (k) => k === 'sidewalk')) {
      return false;
    }
    for (const r of spatialRegistry) {
      if (boxesOverlap(candidate, r, margin)) return false;
    }
    return true;
  };

  const reserveBox = (minX: number, maxX: number, minZ: number, maxZ: number, tag: string) => {
    spatialRegistry.push({ minX, maxX, minZ, maxZ, tag });
  };

  // --- 4b. BUNDERAN SINARJAYA ROUNDABOUT MONUMENT & 4 LIVE TRAFFIC LIGHT INTERSECTIONS ---
  const rbCenter = gridToWorld(rbCenterGx, rbCenterGz);
  const roundabout: RoundaboutSpec = {
    name: 'Bunderan Sinarjaya',
    x: rbCenter.x,
    z: rbCenter.z,
    innerRadius: 3.35,
    outerRadius: 8.95,
  };
  const rbIslandRig = createRoundaboutIslandRig(mats, texPack);
  rbIslandRig.position.set(rbCenter.x, 0, rbCenter.z);
  worldGroup.add(rbIslandRig);
  reserveBox(
    rbCenter.x - 10.6,
    rbCenter.x + 10.6,
    rbCenter.z - 10.6,
    rbCenter.z + 10.6,
    'Bunderan Sinarjaya'
  );
  colliders.push({
    minX: rbCenter.x - 3.15,
    maxX: rbCenter.x + 3.15,
    minZ: rbCenter.z - 3.15,
    maxZ: rbCenter.z + 3.15,
    kind: 'prop',
    solid: true,
    tag: 'Tugu Bunderan Sinarjaya',
  });

  const tlDefs: { id: string; name: string; gx: number; gz: number; phaseOffset: number }[] = [
    { id: 'tl_barat_utara', name: 'Simpang Melati Utara', gx: 13.5, gz: 25.5, phaseOffset: 0 },
    { id: 'tl_sinar_utara', name: 'Simpang Sinar Utara', gx: 53.5, gz: 25.5, phaseOffset: 13 },
    { id: 'tl_barat_kali', name: 'Simpang Melati Selatan', gx: 13.5, gz: 67.5, phaseOffset: 7 },
    { id: 'tl_sinar_kali', name: 'Simpang Sinar Selatan', gx: 53.5, gz: 67.5, phaseOffset: 20 },
  ];
  const trafficLights: TrafficLightState[] = [];
  const trafficLightRigs: { state: TrafficLightState; rig: ReturnType<typeof createTrafficLightRig> }[] = [];

  for (const td of tlDefs) {
    const tp = gridToWorld(td.gx, td.gz);
    const tlRig = createTrafficLightRig();
    tlRig.root.position.set(tp.x, 0, tp.z);
    worldGroup.add(tlRig.root);
    reserveBox(tp.x - 4.4, tp.x - 3.3, tp.z - 4.4, tp.z - 3.3, `Lampu Merah ${td.name}`);
    reserveBox(tp.x + 3.3, tp.x + 4.4, tp.z + 3.3, tp.z + 4.4, `Lampu Merah ${td.name}`);
    const st: TrafficLightState = {
      id: td.id,
      name: td.name,
      x: tp.x,
      z: tp.z,
      nsSignal: 'green',
      ewSignal: 'red',
      phaseOffset: td.phaseOffset,
    };
    trafficLights.push(st);
    trafficLightRigs.push({ state: st, rig: tlRig });
  }

  const updateTrafficLights = (elapsed: number): void => {
    // 36s cycle (15s green, 2.5s yellow, 18.5s red) lets authentic multi-car queues build & discharge smoothly!
    const cycle = 36.0;
    for (const item of trafficLightRigs) {
      const t = (elapsed + item.state.phaseOffset) % cycle;
      let ns: SignalColor = 'red';
      let ew: SignalColor = 'red';
      if (t < 15.0) {
        ns = 'green';
        ew = 'red';
      } else if (t < 17.5) {
        ns = 'yellow';
        ew = 'red';
      } else if (t < 33.5) {
        ns = 'red';
        ew = 'green';
      } else {
        ns = 'red';
        ew = 'yellow';
      }
      item.state.nsSignal = ns;
      item.state.ewSignal = ew;
      item.rig.setSignals(ns, ew);
    }
  };
  updateTrafficLights(0);

  let totalBuildingsCount = 0;
  let namedBuildingsCount = 0;
  const buildingRoofs: { x: number; z: number; w: number; d: number; roofY: number }[] = [];
  const lampPositions: { x: number; z: number }[] = [];
  const accessWalkwayKeys = new Set<number>();
  const accessWalkwayTiles: { x: number; z: number }[] = [];

  // Connects every shop, house, and landmark front door directly to the roadside sidewalk/plaza via paved conblock access!
  const addBuildingAccessWalkway = (
    x: number,
    z: number,
    halfD: number,
    rotY: number,
    widthHalfSpan = 0
  ) => {
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const latX = fwdZ;
    const latZ = -fwdX;
    for (let step = 0; step <= 9; step++) {
      const dist = halfD + 0.35 + step * 1.0;
      const cx = x + fwdX * dist;
      const cz = z + fwdZ * dist;
      const cg = worldToGrid(cx, cz);
      if (cg.gx <= 1 || cg.gz <= 1 || cg.gx >= GRID_SIZE - 2 || cg.gz >= GRID_SIZE - 2) break;
      const centerKey = cg.gz * GRID_SIZE + cg.gx;
      const centerTile = grid[cg.gz][cg.gx];
      // Stop once we reach a real roadside sidewalk, plaza, or street (don't stop early on a neighbor's walkway tile).
      if (centerTile !== 'grass' && !accessWalkwayKeys.has(centerKey)) break;
      for (let w = -widthHalfSpan; w <= widthHalfSpan; w++) {
        const tx = cx + latX * w * TILE_SIZE;
        const tz = cz + latZ * w * TILE_SIZE;
        const tg = worldToGrid(tx, tz);
        if (tg.gx <= 1 || tg.gz <= 1 || tg.gx >= GRID_SIZE - 2 || tg.gz >= GRID_SIZE - 2) continue;
        if (grid[tg.gz][tg.gx] !== 'grass') continue;
        const key = tg.gz * GRID_SIZE + tg.gx;
        if (accessWalkwayKeys.has(key)) continue;
        accessWalkwayKeys.add(key);
        grid[tg.gz][tg.gx] = 'sidewalk';
        accessWalkwayTiles.push(gridToWorld(tg.gx, tg.gz));
      }
    }
  };

  // Ensures interactive storefront forecourts (e.g. Sinarmart, Warkop, Klinik) never sit stranded on grass.
  const paveAccessPadAt = (x: number, z: number, tileRadius = 1) => {
    const cg = worldToGrid(x, z);
    for (let dz = -tileRadius; dz <= tileRadius; dz++) {
      for (let dx = -tileRadius; dx <= tileRadius; dx++) {
        const gx = cg.gx + dx;
        const gz = cg.gz + dz;
        if (gx <= 1 || gz <= 1 || gx >= GRID_SIZE - 2 || gz >= GRID_SIZE - 2) continue;
        if (grid[gz][gx] !== 'grass') continue;
        const key = gz * GRID_SIZE + gx;
        if (accessWalkwayKeys.has(key)) continue;
        accessWalkwayKeys.add(key);
        grid[gz][gx] = 'sidewalk';
        accessWalkwayTiles.push(gridToWorld(gx, gz));
      }
    }
  };

  const cutawayMatCache = new WeakMap<THREE.Material, THREE.Material>();
  const registeredFadeMeshes = new WeakSet<THREE.Mesh>();

  const toCutawayMaterial = (src: THREE.Material): THREE.Material => {
    const cached = cutawayMatCache.get(src);
    if (cached) return cached;
    const cloned = src.clone();
    cloned.transparent = true;
    cloned.opacity = 0.22;
    cloned.depthWrite = false;
    cutawayMatCache.set(src, cloned);
    return cloned;
  };

  const registerObjectMeshesAsFadeable = (
    root: THREE.Object3D,
    minHeight = 1.65,
    extraChunk?: WorldChunk
  ): void => {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (registeredFadeMeshes.has(obj)) return;
      if (!obj.geometry) return;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      if (!obj.geometry.boundingBox) return;
      box.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      // Skip flat ground pads/decals; fade walls, roofs, canopies, & elevated decks.
      if (box.max.y < minHeight) return;
      if (box.max.y - box.min.y < 0.35 && box.min.y < 1.8) return;

      const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (rawMats.length === 0) return;
      const opaqueMaterials = rawMats.slice();
      const cutawayMaterials = rawMats.map(toCutawayMaterial);
      box.getCenter(center);
      const cx = Math.max(-WORLD_HALF + 1, Math.min(WORLD_HALF - 1, center.x));
      const cz = Math.max(-WORLD_HALF + 1, Math.min(WORLD_HALF - 1, center.z));
      const chunk = extraChunk ?? getChunkAtWorld(cx, cz);
      registeredFadeMeshes.add(obj);
      chunk.fadeables.push({
        mesh: obj,
        bounds: box.clone(),
        opaqueMaterials,
        cutawayMaterials,
        isFaded: false,
      });
    });
  };

  const placeFadeableBuilding = (
    built: {
      mesh: THREE.Mesh;
      opaqueMaterials: THREE.Material[];
      cutawayMaterials: THREE.Material[];
    },
    x: number,
    z: number,
    halfW: number,
    height: number,
    halfD: number,
    rotY = 0,
    tag?: string,
    hasNamedSign = false,
    forceReserve = false,
    extraMargin = 0.42
  ): boolean => {
    const swap = Math.abs(Math.sin(rotY)) > 0.7;
    const rx = swap ? halfD : halfW;
    const rz = swap ? halfW : halfD;
    const box = { minX: x - rx, maxX: x + rx, minZ: z - rz, maxZ: z + rz };

    if (!forceReserve) {
      const ok = canReserveBox(box.minX, box.maxX, box.minZ, box.maxZ, {
        margin: extraMargin,
        forbidRoad: true,
        forbidPlaza: true,
        forbidFlyover: true,
      });
      if (!ok) return false;
    }

    built.mesh.position.set(x, 0, z);
    built.mesh.rotation.y = rotY;
    const chunk = getChunkAtWorld(x, z);
    chunk.group.add(built.mesh);

    reserveBox(box.minX, box.maxX, box.minZ, box.maxZ, tag ?? 'Gedung');
    colliders.push({ ...box, kind: 'building', solid: true, tag });
    totalBuildingsCount++;
    if (hasNamedSign) namedBuildingsCount++;
    addBuildingAccessWalkway(x, z, halfD, rotY, hasNamedSign ? 1 : 0);
    if (!tag || (!tag.includes('Balai') && !tag.includes('Mushola') && !tag.includes('Ronda'))) {
      buildingRoofs.push({ x, z, w: rx * 2, d: rz * 2, roofY: height });
    }

    registeredFadeMeshes.add(built.mesh);
    chunk.fadeables.push({
      mesh: built.mesh,
      bounds: new THREE.Box3(
        new THREE.Vector3(x - rx - 0.15, 0, z - rz - 0.15),
        new THREE.Vector3(x + rx + 0.15, height + 0.4, z + rz + 0.15)
      ),
      opaqueMaterials: built.opaqueMaterials,
      cutawayMaterials: built.cutawayMaterials,
      isFaded: false,
    });
    return true;
  };

  const placeProp = (
    obj: THREE.Object3D,
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    rotY = 0,
    tag?: string,
    opts: { allowRoad?: boolean; margin?: number; force?: boolean; solid?: boolean } = {}
  ): WorldChunk | null => {
    const swap = Math.abs(Math.sin(rotY)) > 0.7;
    const rx = swap ? halfD : halfW;
    const rz = swap ? halfW : halfD;
    const minX = x - rx;
    const maxX = x + rx;
    const minZ = z - rz;
    const maxZ = z + rz;

    if (!opts.force && rx > 0 && rz > 0) {
      const ok = canReserveBox(minX, maxX, minZ, maxZ, {
        margin: opts.margin ?? 0.24,
        forbidRoad: !(opts.allowRoad ?? false),
        forbidFlyover: true,
      });
      if (!ok) return null;
    }

    obj.position.set(x, 0, z);
    obj.rotation.y = rotY;
    const chunk = getChunkAtWorld(x, z);
    chunk.group.add(obj);
    registerObjectMeshesAsFadeable(obj, 2.2, chunk);
    if (rx > 0 && rz > 0) {
      reserveBox(minX, maxX, minZ, maxZ, tag ?? 'Prop');
      if (opts.solid ?? true) {
        colliders.push({ minX, maxX, minZ, maxZ, kind: 'prop', solid: true, tag });
      }
    }
    return chunk;
  };

  // --- 5. ICONIC LANDMARKS & NEIGHBORHOOD FACILITIES (ALL WITH READABLE 3D SIGNBOARDS!) ---

  // Landmark 1: Balai Menara & Alun-Alun Central Park (Block gx 35..50, gz 29..44).
  const bmPos = gridToWorld(42.5, 33.0);
  placeFadeableBuilding(
    createGedungSateLandmark(mats, texPack),
    bmPos.x,
    bmPos.z,
    5.8,
    9.5,
    3.1,
    0,
    'Balai Menara',
    true,
    true
  );
  const alunFountainPos = gridToWorld(42.5, 39.2);
  placeProp(
    createParkFountainMesh(mats),
    alunFountainPos.x,
    alunFountainPos.z,
    1.85,
    1.85,
    0,
    'Air Mancur Alun-Alun',
    { force: true }
  );
  for (const [bx, bz, rot] of [
    [38.2, 39.2, Math.PI / 2],
    [46.8, 39.2, -Math.PI / 2],
    [42.5, 42.2, Math.PI],
    [44.2, 79.8, Math.PI],
  ] as [number, number, number][]) {
    const bp = gridToWorld(bx, bz);
    placeProp(createParkBenchMesh(mats), bp.x, bp.z, 0.8, 0.42, rot, 'Bangku Taman', { force: true });
  }

  // Community Mini Basketball Half-Court in Pasar Selatan Plaza (replaces duplicate fountain for district identity!).
  const miniCourtPos = gridToWorld(46.2, 76.2);
  const miniCourtMesh = createMiniSportsCourt(mats);
  miniCourtMesh.position.set(miniCourtPos.x, 0, miniCourtPos.z);
  getChunkAtWorld(miniCourtPos.x, miniCourtPos.z).group.add(miniCourtMesh);
  reserveBox(
    miniCourtPos.x - 3.9,
    miniCourtPos.x + 3.9,
    miniCourtPos.z - 3.1,
    miniCourtPos.z + 3.1,
    'Lapangan Basket Pasar Selatan'
  );
  colliders.push({
    minX: miniCourtPos.x - 0.35,
    maxX: miniCourtPos.x + 0.35,
    minZ: miniCourtPos.z - 2.85,
    maxZ: miniCourtPos.z - 2.25,
    kind: 'prop',
    solid: true,
    tag: 'Tiang Basket',
  });

  // Landmark 1b: Kopi Senja Outdoor Cafe (timber deck, pergola, warm string lights, patio umbrellas & coffee hangout!).
  const outdoorCafePos = gridToWorld(41.5, 55.6);
  const cafeBuilt = createOutdoorCafeLandmark(mats, texPack);
  cafeBuilt.mesh.position.set(outdoorCafePos.x, 0, outdoorCafePos.z);
  const cafeChunk = getChunkAtWorld(outdoorCafePos.x, outdoorCafePos.z);
  cafeChunk.group.add(cafeBuilt.mesh);
  reserveBox(
    outdoorCafePos.x - 4.9,
    outdoorCafePos.x + 4.9,
    outdoorCafePos.z - 3.7,
    outdoorCafePos.z + 3.7,
    'Kopi Senja Outdoor Cafe'
  );
  // Solid collider covers back espresso kiosk bar + planters so front garden deck feels open & welcoming!
  colliders.push({
    minX: outdoorCafePos.x - 3.0,
    maxX: outdoorCafePos.x + 3.0,
    minZ: outdoorCafePos.z - 3.2,
    maxZ: outdoorCafePos.z - 0.6,
    kind: 'building',
    solid: true,
    tag: 'Kopi Senja Outdoor',
  });
  cafeChunk.fadeables.push({
    mesh: cafeBuilt.mesh,
    bounds: new THREE.Box3(
      new THREE.Vector3(outdoorCafePos.x - 4.7, 0, outdoorCafePos.z - 3.5),
      new THREE.Vector3(outdoorCafePos.x + 4.7, 3.8, outdoorCafePos.z + 3.5)
    ),
    opaqueMaterials: cafeBuilt.opaqueMaterials,
    cutawayMaterials: cafeBuilt.cutawayMaterials,
    isFaded: false,
  });
  totalBuildingsCount++;
  namedBuildingsCount++;
  const outdoorCafeBay = gridToWorld(41.5, 58.6);
  reserveBox(
    outdoorCafeBay.x - 2.3,
    outdoorCafeBay.x + 2.3,
    outdoorCafeBay.z - 1.3,
    outdoorCafeBay.z + 1.3,
    'Bay Kopi Senja'
  );

  // Landmark 1c: Basecamp Kopdar Anak Motor (open hangout arch, weekend custom motorbike meetup plaza!).
  const kopdarPos = gridToWorld(61.5, 62.2);
  const kopdarMesh = createKopdarBasecamp(mats, texPack);
  kopdarMesh.position.set(kopdarPos.x, 0, kopdarPos.z);
  const kopdarChunk = getChunkAtWorld(kopdarPos.x, kopdarPos.z);
  kopdarChunk.group.add(kopdarMesh);
  registerObjectMeshesAsFadeable(kopdarMesh, 1.5, kopdarChunk);
  reserveBox(
    kopdarPos.x - 4.4,
    kopdarPos.x + 4.4,
    kopdarPos.z - 3.2,
    kopdarPos.z + 3.2,
    'Basecamp Kopdar Anak Motor'
  );
  // Solid collider only on back arch & benches so biker plaza stays open to ride up & socialize!
  colliders.push({
    minX: kopdarPos.x - 3.6,
    maxX: kopdarPos.x + 3.6,
    minZ: kopdarPos.z - 2.8,
    maxZ: kopdarPos.z - 1.7,
    kind: 'prop',
    solid: true,
    tag: 'Basecamp Kopdar Anak Motor',
  });
  totalBuildingsCount++;
  namedBuildingsCount++;

  // Landmark 2: SPBU Tirtawangi inside dedicated OFF-ROAD forecourt (Block gx 17..28, gz 12..22)!
  const spbuCenter = gridToWorld(22.5, 17.5);
  const spbuBuilt = createSpbuStation(mats, texPack);
  spbuBuilt.mesh.position.set(spbuCenter.x, 0, spbuCenter.z);
  const spbuChunk = getChunkAtWorld(spbuCenter.x, spbuCenter.z);
  spbuChunk.group.add(spbuBuilt.mesh);
  // Reserve the entire SPBU forecourt compound so NO procedural building or prop ever invades it!
  reserveBox(
    gridToWorld(16.8, 11.5).x,
    gridToWorld(28.4, 22.8).x,
    gridToWorld(16.8, 11.5).z,
    gridToWorld(28.4, 22.8).z,
    'Area SPBU Sinarjaya'
  );
  totalBuildingsCount++;
  namedBuildingsCount++;
  // Only the center pump island is solid; North & South lanes inside SPBU are drive-through!
  colliders.push({
    minX: spbuCenter.x - 2.45,
    maxX: spbuCenter.x + 2.45,
    minZ: spbuCenter.z - 0.62,
    maxZ: spbuCenter.z + 0.62,
    kind: 'prop',
    solid: true,
    tag: 'Dispenser SPBU',
  });
  spbuChunk.fadeables.push({
    mesh: spbuBuilt.mesh,
    bounds: new THREE.Box3(
      new THREE.Vector3(spbuCenter.x - 4.5, 0, spbuCenter.z - 4.1),
      new THREE.Vector3(spbuCenter.x + 4.5, 4.5, spbuCenter.z + 4.1)
    ),
    opaqueMaterials: spbuBuilt.opaqueMaterials,
    cutawayMaterials: spbuBuilt.cutawayMaterials,
    isFaded: false,
  });
  // Dedicated player refuel bay right beside the East dispenser under the South SPBU canopy!
  const spbuBay = { x: spbuCenter.x + 1.35, z: spbuCenter.z + 2.02 };
  const spbuRing = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.54, 20),
    new THREE.MeshBasicMaterial({
      color: '#d9423a',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  spbuRing.rotation.x = -Math.PI / 2;
  spbuRing.position.set(spbuBay.x, 0.048, spbuBay.z);
  spbuChunk.group.add(spbuRing);

  // Anchor index 0 is the exact SPBU center; remaining slots seed initial dual-lane live queue positions.
  const spbuQueueAnchors: { x: number; z: number; yaw: number }[] = [
    { x: spbuCenter.x, z: spbuCenter.z, yaw: Math.PI / 2 },
  ];

  // Landmark 3: Sekolah Negeri Tirtawangi (Block gx 35..50, gz 11..22).
  const schoolBuild = gridToWorld(42.5, 14.2);
  placeFadeableBuilding(
    createSchoolBuilding(mats, texPack),
    schoolBuild.x,
    schoolBuild.z,
    4.8,
    4.3,
    2.4,
    0,
    'Sekolah Negeri Sinarjaya',
    true,
    true
  );
  const schoolBay = gridToWorld(42.5, 21.0);

  // Landmark 4: Bengkel Kang Ujang (Block gx 57..66, gz 51..59).
  const bengkelPos = gridToWorld(61.5, 53.5);
  placeFadeableBuilding(
    createBengkelStall(mats, texPack),
    bengkelPos.x,
    bengkelPos.z,
    2.5,
    3.6,
    2.1,
    0,
    'Bengkel Kang Ujang',
    true,
    true
  );
  const bengkelZonePos = gridToWorld(61.5, 57.2);
  const bengkelPad = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 2.0, 20),
    new THREE.MeshBasicMaterial({
      color: '#e89b3c',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
  );
  bengkelPad.rotation.x = -Math.PI / 2;
  bengkelPad.position.set(bengkelZonePos.x, 0.048, bengkelZonePos.z);
  getChunkAtWorld(bengkelZonePos.x, bengkelZonePos.z).group.add(bengkelPad);
  reserveBox(
    bengkelZonePos.x - 2.6,
    bengkelZonePos.x + 2.6,
    bengkelZonePos.z - 2.0,
    bengkelZonePos.z + 2.0,
    'Bay Bengkel'
  );

  const bengkelMechanic = createHumanNpcRig(texPack, mats, {
    shirt: '#265885',
    vestAccent: '#e89b3c',
    pants: '#222a38',
    skin: '#d9a47c',
    hair: '#221d1a',
    hatColor: '#e89b3c',
    seed: 99,
  });
  const mechPos = gridToWorld(59.0, 56.2);
  bengkelMechanic.root.position.set(mechPos.x, 0, mechPos.z);
  bengkelMechanic.root.rotation.y = Math.PI * 0.35;
  getChunkAtWorld(mechPos.x, mechPos.z).group.add(bengkelMechanic.root);

  // Landmark 5 & 6: Two Named Warkop / Pangkalan Ojol Hangouts!
  const warkop1Build = gridToWorld(61.5, 74.0);
  placeFadeableBuilding(
    createWarkopHangout(mats, texPack, 'WARKOP MANG ODING'),
    warkop1Build.x,
    warkop1Build.z,
    2.6,
    3.1,
    2.0,
    0,
    'Warkop Mang Oding',
    true,
    true
  );
  const warkop1Bay = gridToWorld(61.5, 77.8);

  const warkop2Build = gridToWorld(61.5, 13.8);
  placeFadeableBuilding(
    createWarkopHangout(mats, texPack, 'PANGKALAN CEMARA'),
    warkop2Build.x,
    warkop2Build.z,
    2.6,
    3.1,
    2.0,
    0,
    'Pangkalan Ojol Cemara',
    true,
    true
  );
  const warkop2Bay = gridToWorld(61.5, 17.5);

  const warkopSpots: WarkopSpot[] = [
    { id: 'warkop_oding', name: 'Warkop Mang Oding', x: warkop1Bay.x, z: warkop1Bay.z, radius: 3.1 },
    { id: 'warkop_cemara', name: 'Pangkalan Ojol Cemara', x: warkop2Bay.x, z: warkop2Bay.z, radius: 3.1 },
    { id: 'kopi_senja', name: 'Kopi Senja Outdoor', x: outdoorCafeBay.x, z: outdoorCafeBay.z, radius: 3.4 },
  ];

  // Landmark 7: Warung Makan Bu Tati (Block gx 35..50, gz 71..82).
  const warungBuild = gridToWorld(39.0, 74.2);
  placeFadeableBuilding(
    createWarungMakan(mats, texPack),
    warungBuild.x,
    warungBuild.z,
    2.6,
    3.3,
    2.1,
    0,
    'Warung Makan Bu Tati',
    true,
    true
  );
  const warungBay = gridToWorld(39.0, 78.2);
  const warungRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.85, 20),
    new THREE.MeshBasicMaterial({
      color: '#f2c14e',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
  );
  warungRing.rotation.x = -Math.PI / 2;
  warungRing.position.set(warungBay.x, 0.048, warungBay.z);
  getChunkAtWorld(warungBay.x, warungBay.z).group.add(warungRing);
  reserveBox(warungBay.x - 2.4, warungBay.x + 2.4, warungBay.z - 2.0, warungBay.z + 2.0, 'Bay Warung');

  // Landmark 8: Kontrakan RT 04 (Home Base H) in Gang Tikus RT 04 + Ibu Kontrakan NPC.
  const kontrakanBuild = gridToWorld(74.4, 54.6);
  placeFadeableBuilding(
    createKontrakanHouse(mats, texPack),
    kontrakanBuild.x,
    kontrakanBuild.z,
    2.5,
    3.5,
    2.3,
    -Math.PI / 2,
    'Kontrakan RT 04',
    true,
    true
  );
  const homeBay = gridToWorld(71.2, 54.6);
  const homeRing = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 1.8, 20),
    new THREE.MeshBasicMaterial({
      color: '#eb7d34',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
  );
  homeRing.rotation.x = -Math.PI / 2;
  homeRing.position.set(homeBay.x, 0.048, homeBay.z);
  getChunkAtWorld(homeBay.x, homeBay.z).group.add(homeRing);
  reserveBox(homeBay.x - 1.8, homeBay.x + 1.8, homeBay.z - 2.6, homeBay.z + 2.6, 'Bay Kontrakan');

  const ibuKontrakan = createHumanNpcRig(texPack, mats, {
    shirt: '#a84b6e',
    pants: '#2e2636',
    skin: '#e0b08a',
    hair: '#221b18',
    hasLongHair: true,
    seed: 311,
  });
  const ibuPos = gridToWorld(71.8, 56.8);
  ibuKontrakan.root.position.set(ibuPos.x, 0, ibuPos.z);
  ibuKontrakan.root.rotation.y = -Math.PI * 0.55;
  getChunkAtWorld(ibuPos.x, ibuPos.z).group.add(ibuKontrakan.root);

  // Landmark 9 & 10: Two Named Minimarkets (SINARMART 24J), 2 Musholas, Pos Ronda, & 2 Bensin Eceran!
  const mini1Pos = gridToWorld(59.6, 35.5);
  placeFadeableBuilding(
    createModernShopBuilding(mats, 4.2, 3.6, 3.0, 0, texPack, {
      text: 'SINARMART 24J',
      bg: '#1c4d96',
      fg: '#ffffff',
      accent: '#f2b84b',
    }),
    mini1Pos.x,
    mini1Pos.z,
    2.1,
    3.6,
    1.55,
    -Math.PI / 2,
    'Sinarmart Sinar 24J',
    true
  );

  const mini2Pos = gridToWorld(20.0, 31.0);
  placeFadeableBuilding(
    createModernShopBuilding(mats, 4.2, 3.6, 3.0, 1, texPack, {
      text: 'SINARMART 24J',
      bg: '#b8322a',
      fg: '#ffffff',
      accent: '#f2c14e',
    }),
    mini2Pos.x,
    mini2Pos.z,
    2.1,
    3.6,
    1.55,
    Math.PI,
    'Sinarmart Barat 24J',
    true
  );

  // Landmark 9b: Klinik & Apotek Sinar 24J (dedicated architectural medical clinic + glowing red cross facing Jl. Taman Tengah!).
  const clinicPos = gridToWorld(25.4, 32.0);
  placeFadeableBuilding(
    createClinicBuilding(mats, texPack),
    clinicPos.x,
    clinicPos.z,
    2.9,
    4.5,
    2.65,
    Math.PI / 2,
    'Klinik & Apotek Sinar 24J',
    true,
    true
  );

  // Landmark 10: Masjid Agung Sinarjaya (grand emerald dome & minaret tower!).
  const mushola1Pos = gridToWorld(74.4, 35.5);
  placeFadeableBuilding(
    createGrandMosqueBuilding(mats, texPack),
    mushola1Pos.x,
    mushola1Pos.z,
    3.2,
    9.5,
    2.9,
    -Math.PI / 2,
    'Masjid Agung Sinarjaya',
    true,
    true
  );

  // --- 5a. MASSIVE FULL-BLOCK DRIVE-IN COMPOUNDS: TERMINAL BUS SINARJAYA & TB. SINAR BANGUNAN! ---
  const terminalCenter = gridToWorld(22.0, 77.2);
  const terminalBuilt = createMegaTerminalCompound(mats, texPack);
  terminalBuilt.root.position.set(terminalCenter.x, 0, terminalCenter.z);
  const terminalChunk = getChunkAtWorld(terminalCenter.x, terminalCenter.z);
  terminalChunk.group.add(terminalBuilt.root);
  registerObjectMeshesAsFadeable(terminalBuilt.root, 1.5, terminalChunk);
  // Reserve full 18.8m x 18.8m block so random infill shops/trees NEVER spawn inside the bus emplasemen!
  reserveBox(
    terminalCenter.x - 9.4,
    terminalCenter.x + 9.4,
    terminalCenter.z - 9.4,
    terminalCenter.z + 9.4,
    'Kompleks Terminal Bus Sinarjaya'
  );
  for (const sc of terminalBuilt.subColliders) {
    colliders.push({
      minX: terminalCenter.x + sc.minX,
      maxX: terminalCenter.x + sc.maxX,
      minZ: terminalCenter.z + sc.minZ,
      maxZ: terminalCenter.z + sc.maxZ,
      kind: sc.kind,
      solid: true,
      tag: sc.tag,
    });
  }
  totalBuildingsCount += 2;
  namedBuildingsCount += 1;
  const terminalBay = { x: terminalCenter.x + 0.8, z: terminalCenter.z + 5.8 };

  const materialCenter = gridToWorld(22.5, 55.95);
  const materialBuilt = createMegaMaterialDepotCompound(mats, texPack);
  materialBuilt.root.position.set(materialCenter.x, 0, materialCenter.z);
  const materialChunk = getChunkAtWorld(materialCenter.x, materialCenter.z);
  materialChunk.group.add(materialBuilt.root);
  registerObjectMeshesAsFadeable(materialBuilt.root, 1.5, materialChunk);
  // Reserve full 18.8m x 15.6m compound so infill buildings/props NEVER overlap the drive-in material yard!
  reserveBox(
    materialCenter.x - 9.4,
    materialCenter.x + 9.4,
    materialCenter.z - 7.8,
    materialCenter.z + 7.8,
    'Kompleks TB. Sinar Bangunan'
  );
  for (const sc of materialBuilt.subColliders) {
    colliders.push({
      minX: materialCenter.x + sc.minX,
      maxX: materialCenter.x + sc.maxX,
      minZ: materialCenter.z + sc.minZ,
      maxZ: materialCenter.z + sc.maxZ,
      kind: sc.kind,
      solid: true,
      tag: sc.tag,
    });
  }
  totalBuildingsCount += 2;
  namedBuildingsCount += 1;
  const materialBay = { x: materialCenter.x - 2.2, z: materialCenter.z - 0.5 };
  const clinicBay = { x: clinicPos.x + 3.4, z: clinicPos.z };

  // --- 5b. LARGE PERIMETER ANCHOR COMPLEXES & MEGA PARKING YARDS (Utilizes Every Empty Edge of the Map!) ---
  const placeMegaCompound = (
    built: {
      root: THREE.Group;
      fadeableBuilding?: {
        mesh: THREE.Mesh;
        opaqueMaterials: THREE.Material[];
        cutawayMaterials: THREE.Material[];
        localBounds: THREE.Box3;
      };
      subColliders: {
        minX: number;
        maxX: number;
        minZ: number;
        maxZ: number;
        kind: 'building' | 'prop';
        tag: string;
      }[];
    },
    cx: number,
    cz: number,
    halfReserveX: number,
    halfReserveZ: number,
    tag: string
  ) => {
    built.root.position.set(cx, 0, cz);
    const targetChunk = getChunkAtWorld(
      Math.max(-WORLD_HALF + 2, Math.min(WORLD_HALF - 2, cx)),
      Math.max(-WORLD_HALF + 2, Math.min(WORLD_HALF - 2, cz))
    );
    targetChunk.group.add(built.root);
    if (built.fadeableBuilding) {
      const fb = built.fadeableBuilding;
      registeredFadeMeshes.add(fb.mesh);
      const worldBounds = fb.localBounds.clone().translate(new THREE.Vector3(cx, 0, cz));
      targetChunk.fadeables.push({
        mesh: fb.mesh,
        bounds: worldBounds,
        opaqueMaterials: fb.opaqueMaterials,
        cutawayMaterials: fb.cutawayMaterials,
        isFaded: false,
      });
    }
    registerObjectMeshesAsFadeable(built.root, 1.5, targetChunk);
    const innerBound = WORLD_HALF - 1.92;
    reserveBox(
      Math.max(-innerBound, cx - halfReserveX),
      Math.min(innerBound, cx + halfReserveX),
      Math.max(-innerBound, cz - halfReserveZ),
      Math.min(innerBound, cz + halfReserveZ),
      tag
    );
    for (const sc of built.subColliders) {
      const cMinX = Math.max(-innerBound, cx + sc.minX);
      const cMaxX = Math.min(innerBound, cx + sc.maxX);
      const cMinZ = Math.max(-innerBound, cz + sc.minZ);
      const cMaxZ = Math.min(innerBound, cz + sc.maxZ);
      if (cMaxX > cMinX + 0.2 && cMaxZ > cMinZ + 0.2) {
        colliders.push({
          minX: cMinX,
          maxX: cMaxX,
          minZ: cMinZ,
          maxZ: cMaxZ,
          kind: sc.kind,
          solid: true,
          tag: sc.tag,
        });
      }
    }
    totalBuildingsCount += 1;
    namedBuildingsCount += 1;
  };

  // NORTH SHOWCASE BOULEVARD (facing SOUTH +Z straight into ISO camera — ZERO roof obstruction!):
  // North Edge Mega Lot #1: SINARMART GROSIR 24J + Wide Drive-In Parking Lot & ATM Center!
  const grosirCenter = gridToWorld(62.5, 2.55);
  placeMegaCompound(
    createMegaSupermarketCompound(mats, texPack),
    grosirCenter.x,
    grosirCenter.z,
    11.9,
    3.5,
    'Sinarmart Grosir 24J'
  );
  const grosirBay = { x: grosirCenter.x, z: grosirCenter.z + 1.4 };

  // North Edge Mega Lot #2: Pasar Pagi & Parkir Wisata Utara!
  const pasarUtaraCenter = gridToWorld(81.5, 2.65);
  placeMegaCompound(
    createPerimeterParkingYard(mats, texPack, 'market_park'),
    pasarUtaraCenter.x,
    pasarUtaraCenter.z,
    11.0,
    3.4,
    'Pasar Pagi & Parkir Utara'
  );

  const placePerimeterComplex = (
    mesh: THREE.Mesh,
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    rotY: number,
    tag: string
  ) => {
    const swap = Math.abs(Math.sin(rotY)) > 0.7;
    const rx = swap ? halfD : halfW;
    const rz = swap ? halfW : halfD;
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    const periChunk = getChunkAtWorld(
      Math.max(-WORLD_HALF + 2, Math.min(WORLD_HALF - 2, x)),
      Math.max(-WORLD_HALF + 2, Math.min(WORLD_HALF - 2, z))
    );
    periChunk.group.add(mesh);
    registerObjectMeshesAsFadeable(mesh, 1.5, periChunk);

    // Clamp solid collider strictly inside the playable boundary (-74.9..+74.9) so it never overlaps outer walls!
    const innerBound = WORLD_HALF - 1.92;
    const cMinX = Math.max(-innerBound, x - rx);
    const cMaxX = Math.min(innerBound, x + rx);
    const cMinZ = Math.max(-innerBound, z - rz);
    const cMaxZ = Math.min(innerBound, z + rz);
    if (cMaxX > cMinX + 0.3 && cMaxZ > cMinZ + 0.3) {
      reserveBox(cMinX, cMaxX, cMinZ, cMaxZ, tag);
      colliders.push({
        minX: cMinX,
        maxX: cMaxX,
        minZ: cMinZ,
        maxZ: cMaxZ,
        kind: 'building',
        solid: true,
        tag,
      });
    }
    totalBuildingsCount++;
    namedBuildingsCount++;
    addBuildingAccessWalkway(x, z, halfD, rotY, 2);
  };

  // WEST SHOWCASE BOULEVARD (facing EAST +X straight into ISO camera — lively public hubs swapped from South edge!):
  const pasarIndukPos = { x: -75.0, z: gridToWorld(0, 17.5).z };
  placePerimeterComplex(
    createWholesaleMarketComplex(mats, texPack),
    pasarIndukPos.x,
    pasarIndukPos.z,
    5.6,
    2.6,
    Math.PI / 2,
    'Pasar Induk Sinar'
  );
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'east_park').root.children[0] as THREE.Mesh,
    -75.0,
    gridToWorld(0, 27.0).z,
    5.4,
    2.5,
    Math.PI / 2,
    'Parkir Pasar Induk Barat'
  );
  const restBaratCenter = { x: -75.0, z: gridToWorld(0, 36.8).z };
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'west_rest').root.children[0] as THREE.Mesh,
    restBaratCenter.x,
    restBaratCenter.z,
    7.0,
    2.9,
    Math.PI / 2,
    'Rest Area & Kuliner Barat'
  );
  const restUtaraBay = { x: -71.0, z: restBaratCenter.z };
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'east_park').root.children[0] as THREE.Mesh,
    -75.0,
    gridToWorld(0, 46.8).z,
    5.4,
    2.5,
    Math.PI / 2,
    'Parkir Warga Barat'
  );
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'west_dock').root.children[0] as THREE.Mesh,
    -75.0,
    gridToWorld(0, 56.5).z,
    5.4,
    2.5,
    Math.PI / 2,
    'Parkir Truk Material Barat'
  );
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'east_park').root.children[0] as THREE.Mesh,
    -75.0,
    gridToWorld(0, 66.0).z,
    5.4,
    2.5,
    Math.PI / 2,
    'Parkir Singgah Kaliwangi'
  );
  // Parkir & Pool Terminal Barat directly facing EAST +X next to Terminal Bus Sinarjaya!
  const termParkCenter = { x: -75.0, z: gridToWorld(0, 76.2).z };
  placePerimeterComplex(
    createTerminalParkingHubCompound(mats, texPack),
    termParkCenter.x,
    termParkCenter.z,
    7.4,
    3.0,
    Math.PI / 2,
    'Lahan Parkir & Pool Terminal Barat'
  );

  // North-West Edge (GOR Sinarjaya facing Jl. Bukit Cemara!).
  const gorPos = gridToWorld(7.4, 2.0);
  placePerimeterComplex(
    createGorStadiumComplex(mats, texPack),
    gorPos.x,
    gorPos.z,
    5.6,
    2.5,
    0,
    'GOR Sinarjaya'
  );

  // SOUTH BACK-OF-HOUSE LOGISTICS & WAREHOUSE CORRIDOR (relocated warehouses so roofs never block busy shoppers/parking!):
  const ekspedisiSelatanPos = gridToWorld(7.0, 92.4);
  placePerimeterComplex(
    createLogisticsWarehouseComplex(mats, texPack),
    ekspedisiSelatanPos.x,
    ekspedisiSelatanPos.z,
    6.8,
    2.9,
    Math.PI,
    'Gudang Ekspedisi Sinar'
  );
  const depoSelatanPos = gridToWorld(22.0, 92.4);
  placePerimeterComplex(
    createLogisticsWarehouseComplex(mats, texPack),
    depoSelatanPos.x,
    depoSelatanPos.z,
    6.8,
    2.9,
    Math.PI,
    'Depo Logistik Selatan'
  );
  const sembakoSelatanPos = gridToWorld(31.5, 92.4);
  placePerimeterComplex(
    createPerimeterIndustrialComplex(mats, texPack, 'sembako'),
    sembakoSelatanPos.x,
    sembakoSelatanPos.z,
    6.3,
    2.7,
    Math.PI,
    'Gudang Sembako Selatan'
  );
  const grosirGudangSelatanPos = gridToWorld(44.5, 92.4);
  placePerimeterComplex(
    createLogisticsWarehouseComplex(mats, texPack),
    grosirGudangSelatanPos.x,
    grosirGudangSelatanPos.z,
    6.8,
    2.9,
    Math.PI,
    'Gudang Distribusi Selatan'
  );
  const tekstilSelatanPos = gridToWorld(54.5, 92.4);
  placePerimeterComplex(
    createPerimeterIndustrialComplex(mats, texPack, 'tekstil'),
    tekstilSelatanPos.x,
    tekstilSelatanPos.z,
    6.3,
    2.7,
    Math.PI,
    'Gudang Tekstil Selatan'
  );
  const poolAngkotPos = gridToWorld(85.2, 92.2);
  placePerimeterComplex(
    createPerimeterIndustrialComplex(mats, texPack, 'pool'),
    poolAngkotPos.x,
    poolAngkotPos.z,
    6.3,
    2.7,
    Math.PI,
    'Pool Angkot Selatan'
  );

  // East Edge (along Gang Timur gx 90..91, front flush right along sidewalk gx 92 at x = +72.1!).
  placePerimeterComplex(
    createPerimeterIndustrialComplex(mats, texPack, 'tekstil'),
    74.9,
    gridToWorld(0, 17.5).z,
    6.3,
    2.7,
    -Math.PI / 2,
    'Pabrik Tekstil Melati'
  );
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'east_park').root.children[0] as THREE.Mesh,
    75.0,
    gridToWorld(0, 27.5).z,
    5.4,
    2.5,
    -Math.PI / 2,
    'Parkir Warga Timur Utara'
  );
  placePerimeterComplex(
    createPerimeterIndustrialComplex(mats, texPack, 'sembako'),
    74.9,
    gridToWorld(0, 38.0).z,
    6.3,
    2.7,
    -Math.PI / 2,
    'Gudang Sembako Timur'
  );
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'east_park').root.children[0] as THREE.Mesh,
    75.0,
    gridToWorld(0, 50.0).z,
    5.4,
    2.5,
    -Math.PI / 2,
    'Parkir Warga Timur Tengah'
  );
  placePerimeterComplex(
    createLogisticsWarehouseComplex(mats, texPack),
    75.0,
    gridToWorld(0, 62.5).z,
    6.8,
    2.9,
    -Math.PI / 2,
    'Gudang Logistik Timur'
  );
  placePerimeterComplex(
    createPerimeterParkingYard(mats, texPack, 'east_park').root.children[0] as THREE.Mesh,
    75.0,
    gridToWorld(0, 76.5).z,
    5.4,
    2.5,
    -Math.PI / 2,
    'Parkir Warga Timur Selatan'
  );

  const mushola2Pos = gridToWorld(22.5, 2.5);
  placeFadeableBuilding(
    createMusholaBuilding(mats, texPack),
    mushola2Pos.x,
    mushola2Pos.z,
    2.2,
    5.2,
    2.2,
    0,
    'Mushola Bukit Cemara',
    true,
    true
  );

  const posRondaBuild = gridToWorld(84.8, 35.5);
  placeProp(createPosRondaGazebo(mats, texPack), posRondaBuild.x, posRondaBuild.z, 1.3, 1.3, -Math.PI / 2, 'Pos Ronda Melati');

  const eceran1Pos = gridToWorld(71.5, 73.5);
  placeProp(createEceranStall(mats, texPack), eceran1Pos.x, eceran1Pos.z, 0.85, 0.65, -Math.PI / 2, 'Bensin Eceran Melati');
  const eceran2Pos = gridToWorld(20.5, 81.2);
  placeProp(createEceranStall(mats, texPack), eceran2Pos.x, eceran2Pos.z, 0.85, 0.65, 0, 'Bensin Eceran Selatan');

  // --- 6. DYNAMIC TIME-OF-DAY SCHEDULED STREET VENDORS (PAGI / SIANG / MALAM!) ---
  // 5 dedicated street-food pads that transform authentically across Pagi -> Siang -> Sore/Malam,
  // plus 1 extra evening Pasar Malam pad (total 16 authentic Indonesian roadside culinary stalls!).
  const vendorPadRaw: {
    padId: string;
    gx: number;
    gz: number;
    rotY: number;
    shifts: {
      id: string;
      shift: 'pagi' | 'siang' | 'malam';
      openHour: number;
      closeHour: number;
      name: string;
      signText: string;
      tarpColorIdx: number;
      signBg: string;
      signFg: string;
      signAccent: string;
      menu: { dishName: string; cost: number; staminaGain: number; desc: string };
    }[];
  }[] = [
    {
      // Corner 1: Tepi Jl. Balai Utara / Gerbang Sekolah (faces South toward Jl. Balai Utara).
      padId: 'pad_sekolah',
      gx: 37.8,
      gz: 22.0,
      rotY: 0,
      shifts: [
        {
          id: 'v_bubur_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Bubur Ayam Kang Asep',
          signText: 'BUBUR AYAM PAGI',
          tarpColorIdx: 3,
          signBg: '#235e3c',
          signFg: '#fff7e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Bubur Ayam Komplit + Teh Hangat',
            cost: 8000,
            staminaGain: 45,
            desc: 'Sarapan hangat sebelum order pagi membludak',
          },
        },
        {
          id: 'v_siomay_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Siomay & Batagor Mang Ujang',
          signText: 'SIOMAY BATAGOR',
          tarpColorIdx: 0,
          signBg: '#1c4d8a',
          signFg: '#ffffff',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Siomay Batagor Bumbu Kacang',
            cost: 9000,
            staminaGain: 48,
            desc: 'Jajanan favorit anak sekolah & ojol siang hari',
          },
        },
        {
          id: 'v_martabak_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Martabak Manis & Telor Jaya',
          signText: 'MARTABAK MANIS',
          tarpColorIdx: 1,
          signBg: '#9e2e24',
          signFg: '#fff7e0',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Martabak Cokelat Keju Hangat',
            cost: 12000,
            staminaGain: 58,
            desc: 'Camilan manis pengisi tenaga saat narik malam',
          },
        },
      ],
    },
    {
      // Corner 2: Tepi Alun-Alun Timur menghadap Koridor Kencana (faces East toward Koridor Kencana).
      padId: 'pad_alun',
      gx: 49.4,
      gz: 36.2,
      rotY: Math.PI / 2,
      shifts: [
        {
          id: 'v_nasiuduk_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Nasi Uduk & Gorengan Bu Siti',
          signText: 'NASI UDUK PAGI',
          tarpColorIdx: 2,
          signBg: '#27664b',
          signFg: '#fff8e8',
          signAccent: '#e8a23c',
          menu: {
            dishName: 'Nasi Uduk + Bakwan & Tempe Hangat',
            cost: 9000,
            staminaGain: 50,
            desc: 'Sarapan gurih khas pagi Kota Sinarjaya',
          },
        },
        {
          id: 'v_eskelapa_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Es Kelapa Muda & Dawet Segar',
          signText: 'ES KELAPA MUDA',
          tarpColorIdx: 2,
          signBg: '#166e63',
          signFg: '#ffffff',
          signAccent: '#9ce8c2',
          menu: {
            dishName: 'Es Kelapa Muda Gula Aren',
            cost: 6000,
            staminaGain: 40,
            desc: 'Penghilang dahaga paling segar di terik siang',
          },
        },
        {
          id: 'v_pecellele_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Pecel Lele Tenda Lamongan',
          signText: 'PECEL LELE TENDA',
          tarpColorIdx: 1,
          signBg: '#b83924',
          signFg: '#fff8e0',
          signAccent: '#f5c445',
          menu: {
            dishName: 'Pecel Lele Sambal Terasi + Nasi Hangat',
            cost: 13000,
            staminaGain: 72,
            desc: 'Makan malam tenda kaki lima paling rame di Kencana',
          },
        },
      ],
    },
    {
      // Corner 3: Koridor Kencana Selatan (faces East toward Koridor Kencana).
      padId: 'pad_kencana_selatan',
      gx: 49.4,
      gz: 58.0,
      rotY: Math.PI / 2,
      shifts: [
        {
          id: 'v_kupattahu_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Kupat Tahu Pagi Mang Endang',
          signText: 'KUPAT TAHU PAGI',
          tarpColorIdx: 3,
          signBg: '#7a4a24',
          signFg: '#fff6e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Kupat Tahu Bumbu Kacang & Kerupuk',
            cost: 8000,
            staminaGain: 46,
            desc: 'Sarapan ringan legendaris tepi Koridor Kencana',
          },
        },
        {
          id: 'v_bakso_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Bakso & Mie Ayam Mas Eko',
          signText: 'BAKSO MIE AYAM',
          tarpColorIdx: 0,
          signBg: '#1c4d7a',
          signFg: '#ffffff',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Mie Ayam Bakso Urat Kuah Panas',
            cost: 11000,
            staminaGain: 60,
            desc: 'Makan siang nikmat sebelum cuaca berubah',
          },
        },
        {
          id: 'v_sate_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Sate Ayam Madura Cak Mat',
          signText: 'SATE MADURA',
          tarpColorIdx: 1,
          signBg: '#8f2920',
          signFg: '#fff6e0',
          signAccent: '#f5b942',
          menu: {
            dishName: 'Sate Ayam Madura 10 Tusuk + Lontong',
            cost: 14000,
            staminaGain: 74,
            desc: 'Aroma asap sate hangat menggoda sepanjang malam',
          },
        },
      ],
    },
    {
      // Corner 4: Pasar Malam Selatan Promenade (faces South toward Jl. Pasar Selatan).
      padId: 'pad_pasar_a',
      gx: 43.2,
      gz: 81.8,
      rotY: 0,
      shifts: [
        {
          id: 'v_lontong_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Lontong Sayur Bu Ijah',
          signText: 'LONTONG SAYUR',
          tarpColorIdx: 2,
          signBg: '#225e43',
          signFg: '#fff7e0',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Lontong Sayur Labu & Telur Balado',
            cost: 9000,
            staminaGain: 52,
            desc: 'Kuah santan hangat favorit warga Pasar Selatan',
          },
        },
        {
          id: 'v_cendol_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Es Cendol & Rujak Buah Segar',
          signText: 'ES CENDOL DAWET',
          tarpColorIdx: 3,
          signBg: '#26694a',
          signFg: '#ffffff',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Es Cendol Nangka + Rujak Buah',
            cost: 7000,
            staminaGain: 42,
            desc: 'Segar dingin di pinggir Taman Pasar Selatan',
          },
        },
        {
          id: 'v_nasgor_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Nasi Goreng Tek-Tek Mas Budi',
          signText: 'NASGOR TEK-TEK',
          tarpColorIdx: 0,
          signBg: '#223d66',
          signFg: '#fff7e0',
          signAccent: '#f2a83b',
          menu: {
            dishName: 'Nasi Goreng Tek-Tek Telor Ceplok',
            cost: 12000,
            staminaGain: 68,
            desc: 'Wajan panas ngebul andalan kurir lembur malam',
          },
        },
      ],
    },
    {
      // Corner 5: Depan Gang Tikus RT 04 (faces East toward Gang RT 04!).
      padId: 'pad_gang_rt04',
      gx: 66.2,
      gz: 55.5,
      rotY: Math.PI / 2,
      shifts: [
        {
          id: 'v_gorengan_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Gorengan & Kopi Pagi RT 04',
          signText: 'GORENGAN HANGAT',
          tarpColorIdx: 3,
          signBg: '#8c5322',
          signFg: '#fff8e6',
          signAccent: '#f5c445',
          menu: {
            dishName: 'Gehu Pedas + Pisang Goreng & Teh',
            cost: 6000,
            staminaGain: 38,
            desc: 'Pas keluar kontrakan langsung nemu gorengan hangat!',
          },
        },
        {
          id: 'v_gadogado_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Gado-Gado & Es Teh Bu Neneng',
          signText: 'GADO-GADO SEGAR',
          tarpColorIdx: 2,
          signBg: '#236646',
          signFg: '#ffffff',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Gado-Gado Lontong + Es Teh Manis',
            cost: 10000,
            staminaGain: 55,
            desc: 'Bumbu kacang ulek dadakan dekat Gang RT 04',
          },
        },
        {
          id: 'v_rotibakar_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Roti Bakar & STMJ Gang Melati',
          signText: 'ROTI BAKAR STMJ',
          tarpColorIdx: 1,
          signBg: '#7a2e38',
          signFg: '#fff6e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Roti Bakar Cokelat + Susu Jahe Hangat',
            cost: 11000,
            staminaGain: 62,
            desc: 'Penghangat badan sebelum pulang ke kontrakan',
          },
        },
      ],
    },
    {
      // Corner 6: Extra Evening-Only Stall at Pasar Malam Selatan (East side of promenade)!
      padId: 'pad_pasar_b',
      gx: 48.2,
      gz: 81.8,
      rotY: 0,
      shifts: [
        {
          id: 'v_angkr_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Angkringan & Wedang Jahe',
          signText: 'ANGKRINGAN MALAM',
          tarpColorIdx: 3,
          signBg: '#6b3b1e',
          signFg: '#fff7e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Nasi Kucing + Sate Usus & Wedang Jahe',
            cost: 9000,
            staminaGain: 54,
            desc: 'Tempat nongkrong malam paling akrab di Pasar Selatan',
          },
        },
      ],
    },
    {
      // Corner 7: Arteri Barat Perkantoran (faces West toward Arteri Barat).
      padId: 'pad_arteri_kantor',
      gx: 16.8,
      gz: 36.2,
      rotY: -Math.PI / 2,
      shifts: [
        {
          id: 'v_soto_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Soto Ayam Lamongan Pagi',
          signText: 'SOTO AYAM PAGI',
          tarpColorIdx: 2,
          signBg: '#236647',
          signFg: '#fff8e6',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Soto Ayam Koya + Nasi Hangat',
            cost: 10000,
            staminaGain: 54,
            desc: 'Kuah kuning gurih penghangat pagi di Arteri Barat',
          },
        },
        {
          id: 'v_ketoprak_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Ketoprak & Es Jeruk Mas Anton',
          signText: 'KETOPRAK ES JERUK',
          tarpColorIdx: 0,
          signBg: '#1d568a',
          signFg: '#ffffff',
          signAccent: '#f5b942',
          menu: {
            dishName: 'Ketoprak Telor + Es Jeruk Peras',
            cost: 10000,
            staminaGain: 56,
            desc: 'Favorit karyawan & ojol Arteri Barat saat jam makan siang',
          },
        },
        {
          id: 'v_tahubulat_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Tahu Bulat & Sosis Bakar',
          signText: 'TAHU BULAT SOSIS',
          tarpColorIdx: 1,
          signBg: '#a33524',
          signFg: '#fff8e6',
          signAccent: '#f5c445',
          menu: {
            dishName: 'Tahu Bulat Dadakan + Sosis Bakar Pedas',
            cost: 8000,
            staminaGain: 45,
            desc: 'Digoreng dadakan hangat-hangat buat pengganjal malam',
          },
        },
      ],
    },
    {
      // Corner 8: Jl. Bukit Cemara Utara (faces North toward Jl. Bukit Cemara).
      padId: 'pad_cemara_utara',
      gx: 27.2,
      gz: 11.8,
      rotY: Math.PI,
      shifts: [
        {
          id: 'v_pancong_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Kue Pancong & Kopi Cemara',
          signText: 'KUE PANCONG',
          tarpColorIdx: 3,
          signBg: '#6e4024',
          signFg: '#fff7e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Kue Pancong Lumer + Kopi Susu',
            cost: 8000,
            staminaGain: 46,
            desc: 'Camilan hangat di udara sejuk Bukit Cemara',
          },
        },
        {
          id: 'v_seblak_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Seblak Ceker Teh Yanti',
          signText: 'SEBLAK CEKER',
          tarpColorIdx: 1,
          signBg: '#a32c2c',
          signFg: '#ffffff',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Seblak Ceker Kerupuk Level 2 + Es Teh',
            cost: 11000,
            staminaGain: 58,
            desc: 'Pedas gurih bikin melek lanjut narik siang',
          },
        },
        {
          id: 'v_jagung_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Jagung Bakar & Bandrek Utara',
          signText: 'JAGUNG BAKAR',
          tarpColorIdx: 2,
          signBg: '#27593d',
          signFg: '#fff8e6',
          signAccent: '#f5b942',
          menu: {
            dishName: 'Jagung Bakar Mentega + Bandrek Susu',
            cost: 9000,
            staminaGain: 52,
            desc: 'Hangat nikmat melawan angin malam Bukit Cemara',
          },
        },
      ],
    },
    {
      // Corner 9: Jl. Kaliwangi Barat (clear West of Bunderan Sinarjaya, faces South toward road).
      padId: 'pad_kaliwangi',
      gx: 23.0,
      gz: 63.6,
      rotY: 0,
      shifts: [
        {
          id: 'v_nasikuning_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Nasi Kuning Bu Rani',
          signText: 'NASI KUNING PAGI',
          tarpColorIdx: 3,
          signBg: '#8c5a18',
          signFg: '#fff9e6',
          signAccent: '#f5c445',
          menu: {
            dishName: 'Nasi Kuning Orek Tempe + Telor Balado',
            cost: 9000,
            staminaGain: 52,
            desc: 'Sarapan komplit super laris di tepi Jl. Kaliwangi',
          },
        },
        {
          id: 'v_pempek_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Pempek Kapal Selam Mang Dedi',
          signText: 'PEMPEK CUCOK',
          tarpColorIdx: 0,
          signBg: '#1c4d7a',
          signFg: '#ffffff',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Pempek Kapal Selam Kuah Cuko Segar',
            cost: 11000,
            staminaGain: 58,
            desc: 'Gurih ikan tenggiri dengan cuko pedas manis',
          },
        },
        {
          id: 'v_ayamgoreng_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Nasi Uduk Ayam Goreng Kaliwangi',
          signText: 'AYAM GORENG UDUK',
          tarpColorIdx: 1,
          signBg: '#963124',
          signFg: '#fff8e0',
          signAccent: '#f5c445',
          menu: {
            dishName: 'Nasi Uduk + Ayam Goreng Kremes Lalapan',
            cost: 13000,
            staminaGain: 70,
            desc: 'Makan malam kenyang favorit kurir lintas Kaliwangi',
          },
        },
      ],
    },
    {
      // Corner 10: Jl. Taman Tengah Selatan (faces West toward Jl. Taman Tengah).
      padId: 'pad_taman_tengah',
      gx: 34.8,
      gz: 56.5,
      rotY: -Math.PI / 2,
      shifts: [
        {
          id: 'v_surabi_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Surabi Oncom & Kinca Pagi',
          signText: 'SURABI ONCOM',
          tarpColorIdx: 2,
          signBg: '#2b6147',
          signFg: '#fff7e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Surabi Oncom Pedas + Teh Tawar Hangat',
            cost: 7000,
            staminaGain: 42,
            desc: 'Aroma tungku tanah liat khas pagi hari',
          },
        },
        {
          id: 'v_cilok_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Cilok Goang & Cimol Bojot',
          signText: 'CILOK CIMOL',
          tarpColorIdx: 3,
          signBg: '#8c4420',
          signFg: '#ffffff',
          signAccent: '#f5c445',
          menu: {
            dishName: 'Cilok Bumbu Kacang + Cimol Daun Jeruk',
            cost: 7000,
            staminaGain: 40,
            desc: 'Jajanan kenyal gurih cepat saji sambil lewat',
          },
        },
        {
          id: 'v_ronde_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Wedang Ronde & Sekoteng Hangat',
          signText: 'WEDANG RONDE',
          tarpColorIdx: 0,
          signBg: '#233b66',
          signFg: '#fff7e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Wedang Ronde Jahe Kacang Hangat',
            cost: 8000,
            staminaGain: 48,
            desc: 'Cocok banget diminum pas udara malam dingin',
          },
        },
      ],
    },
    {
      // Corner 11: Alun-Alun Barat Promenade (faces West toward Jl. Taman Tengah).
      padId: 'pad_alun_barat',
      gx: 35.4,
      gz: 36.2,
      rotY: -Math.PI / 2,
      shifts: [
        {
          id: 'v_burjo_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Bubur Kacang Ijo & Ketan Hitam',
          signText: 'BUBUR KACANG IJO',
          tarpColorIdx: 2,
          signBg: '#215c45',
          signFg: '#fff8e6',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Burjo Santan Hangat + Roti Tawar',
            cost: 8000,
            staminaGain: 46,
            desc: 'Manis hangat penuh energi di tepi Alun-Alun Barat',
          },
        },
        {
          id: 'v_escampur_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Es Campur & Rujak Cuka Segar',
          signText: 'ES CAMPUR SEGAR',
          tarpColorIdx: 0,
          signBg: '#1b5f7a',
          signFg: '#ffffff',
          signAccent: '#80e5c8',
          menu: {
            dishName: 'Es Campur Alpukat Tape Susu',
            cost: 8000,
            staminaGain: 46,
            desc: 'Dingin segar di bawah pohon rindang Alun-Alun',
          },
        },
        {
          id: 'v_bakmi_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Bakmi Jawa Godog Pak Slamet',
          signText: 'BAKMI JAWA GODOG',
          tarpColorIdx: 1,
          signBg: '#8c3123',
          signFg: '#fff7e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Bakmi Jawa Godog Arang Telor Bebek',
            cost: 13000,
            staminaGain: 72,
            desc: 'Masak pakai anglo arang, harumnya sampai seberang jalan!',
          },
        },
      ],
    },
    {
      // Corner 12: Gang Kampung Melati Tengah (faces East toward Gang Melati).
      padId: 'pad_melati_timur',
      gx: 78.0,
      gz: 55.5,
      rotY: Math.PI / 2,
      shifts: [
        {
          id: 'v_lontongkari_pagi',
          shift: 'pagi',
          openHour: 6.0,
          closeHour: 10.75,
          name: 'Lontong Kari Sapi Bu Eni',
          signText: 'LONTONG KARI',
          tarpColorIdx: 3,
          signBg: '#804b1e',
          signFg: '#fff8e6',
          signAccent: '#f2c14e',
          menu: {
            dishName: 'Lontong Kari Sapi Emping Melinjo',
            cost: 10000,
            staminaGain: 55,
            desc: 'Sarapan khas kampung Melati yang selalu ramai tetangga',
          },
        },
        {
          id: 'v_esdoger_siang',
          shift: 'siang',
          openHour: 10.75,
          closeHour: 16.0,
          name: 'Es Doger & Gorengan Melati',
          signText: 'ES DOGER MELATI',
          tarpColorIdx: 1,
          signBg: '#9c3658',
          signFg: '#ffffff',
          signAccent: '#ffd166',
          menu: {
            dishName: 'Es Doger Kelapa + Bala-Bala Hangat',
            cost: 7000,
            staminaGain: 42,
            desc: 'Manis segar pas banget mampir lewat jalur gang',
          },
        },
        {
          id: 'v_mietektek_malam',
          shift: 'malam',
          openHour: 16.0,
          closeHour: 24.5,
          name: 'Mie Tek-Tek Kuah Kampung Melati',
          signText: 'MIE TEK-TEK',
          tarpColorIdx: 0,
          signBg: '#23426b',
          signFg: '#fff7e0',
          signAccent: '#f2b84b',
          menu: {
            dishName: 'Mie Tek-Tek Kuah Pedas Sawi Telor',
            cost: 11000,
            staminaGain: 62,
            desc: 'Andalan warga Kampung Melati saat lapar tengah malam',
          },
        },
      ],
    },
  ];

  const scheduledVendors: ScheduledVendorRig[] = [];
  const staticBuyMarkers: { rig: BuyableMarkerRig; x: number; z: number }[] = [];
  const vendorColliders = new Map<string, ColliderBox>();
  const vendorFacilities: FacilitySpot[] = [];

  for (const pad of vendorPadRaw) {
    const pt = gridToWorld(pad.gx, pad.gz);
    const swap = Math.abs(Math.sin(pad.rotY)) > 0.7;
    const rx = swap ? 1.45 : 1.75;
    const rz = swap ? 1.75 : 1.45;
    if (
      !canReserveBox(pt.x - rx - 0.25, pt.x + rx + 0.25, pt.z - rz - 0.25, pt.z + rz + 0.25, {
        margin: 0.15,
        forbidRoad: true,
        forbidFlyover: true,
      })
    ) {
      continue;
    }
    // Reserve the entire vendor pad ONCE in global spatialRegistry so NOTHING ever overlaps it!
    reserveBox(pt.x - rx - 0.25, pt.x + rx + 0.25, pt.z - rz - 0.25, pt.z + rz + 0.25, `Lapak ${pad.padId}`);

    const ch = getChunkAtWorld(pt.x, pt.z);
    for (const s of pad.shifts) {
      const spec: ScheduledVendorSpec = {
        id: s.id,
        name: s.name,
        signText: s.signText,
        shift: s.shift,
        openHour: s.openHour,
        closeHour: s.closeHour,
        x: pt.x,
        z: pt.z,
        rotY: pad.rotY,
        tarpColorIdx: s.tarpColorIdx,
        signBg: s.signBg,
        signFg: s.signFg,
        signAccent: s.signAccent,
        menu: s.menu,
      };
      const rig = createScheduledVendorStall(texPack, mats, spec);
      ch.group.add(rig.root);
      scheduledVendors.push(rig);

      const col: ColliderBox = {
        minX: pt.x - rx,
        maxX: pt.x + rx,
        minZ: pt.z - rz,
        maxZ: pt.z + rz,
        kind: 'prop',
        solid: false,
        tag: s.name,
      };
      colliders.push(col);
      vendorColliders.set(s.id, col);

      // Interaction bay sits directly in front of the stall (+local Z rotated by rotY).
      const frontX = pt.x + Math.sin(pad.rotY) * 2.1;
      const frontZ = pt.z + Math.cos(pad.rotY) * 2.1;
      vendorFacilities.push({
        id: `fac_${s.id}`,
        type: 'vendor_stall',
        name: s.name,
        x: frontX,
        z: frontZ,
        radius: 3.4,
        openHour: s.openHour,
        closeHour: s.closeHour,
        vendorId: s.id,
        vendorShift: s.shift,
        vendorMenu: s.menu,
      });
    }
  }

  // Attach unmistakable 3D Ground + Floating Buyable Markers to EVERY static buyable/service facility!
  const addStaticBuyMarker = (
    x: number,
    z: number,
    label: string,
    sublabel: string,
    bgHex: string,
    accentHex: string,
    pinHeight = 3.25
  ) => {
    const m = createBuyableMarkerRig(label, sublabel, bgHex, accentHex, pinHeight);
    m.root.position.set(x, 0, z);
    getChunkAtWorld(x, z).group.add(m.root);
    staticBuyMarkers.push({ rig: m, x, z });
  };

  addStaticBuyMarker(spbuBay.x, spbuBay.z, 'BENSIN', 'SPBU Resmi', '#1b2333', '#56c4ff', 3.6);
  addStaticBuyMarker(eceran1Pos.x - 1.5, eceran1Pos.z, 'BENSIN', 'Eceran Rp9rb', '#1b2333', '#ff7b6b', 2.85);
  addStaticBuyMarker(eceran2Pos.x, eceran2Pos.z + 1.6, 'BENSIN', 'Eceran Rp9rb', '#1b2333', '#ff7b6b', 2.85);
  addStaticBuyMarker(warungBay.x, warungBay.z, 'WARUNG', 'Makan Rp12rb', '#1b2333', '#f5c147', 3.45);
  addStaticBuyMarker(warkop1Bay.x, warkop1Bay.z, 'KOPI', 'Warkop Rp4rb', '#1b2333', '#f2a83b', 3.2);
  addStaticBuyMarker(warkop2Bay.x, warkop2Bay.z, 'KOPI', 'Warkop Rp4rb', '#1b2333', '#f2a83b', 3.2);
  addStaticBuyMarker(outdoorCafeBay.x, outdoorCafeBay.z, 'KOPI SENJA', 'Cafe Outdoor', '#2b1e1a', '#f2b149', 3.4);
  addStaticBuyMarker(bengkelZonePos.x, bengkelZonePos.z, 'SERVIS', 'Bengkel Motor', '#1b2333', '#f59c42', 3.5);
  addStaticBuyMarker(mini1Pos.x - 2.8, mini1Pos.z, 'BELI 24J', 'Sinarmart', '#182b47', '#53e0a1', 3.55);
  addStaticBuyMarker(mini2Pos.x, mini2Pos.z - 2.8, 'BELI 24J', 'Sinarmart', '#182b47', '#53e0a1', 3.55);
  addStaticBuyMarker(terminalBay.x, terminalBay.z, 'TERMINAL', 'Kios & Peron', '#153d73', '#f2be42', 3.6);
  addStaticBuyMarker(materialBay.x, materialBay.z, 'MATERIAL', 'Alat & Kasir', '#73291b', '#f2b84b', 3.55);
  addStaticBuyMarker(clinicBay.x, clinicBay.z, 'APOTEK', 'Vitamin 24J', '#165e46', '#7ce3b4', 3.4);
  addStaticBuyMarker(grosirBay.x, grosirBay.z, 'GROSIR 24J', 'Sinarmart', '#184b96', '#f2bd3a', 3.65);
  addStaticBuyMarker(restUtaraBay.x, restUtaraBay.z, 'REST AREA', 'Kopi & Parkir', '#1e5c3e', '#f2c14e', 3.4);
  addStaticBuyMarker(homeBay.x, homeBay.z, 'RUMAH', 'Kontrakan', '#2b1e1b', '#f2924b', 3.25);

  const updateScheduledVendors = (
    currentHour: number,
    elapsed: number,
    duskGlow: number,
    playerX = 9999,
    playerZ = 9999
  ): void => {
    for (const m of staticBuyMarkers) {
      const hidePin = Math.hypot(playerX - m.x, playerZ - m.z) < 5.0;
      m.rig.updateAnim(elapsed, hidePin);
    }
    for (const v of scheduledVendors) {
      const isOpen = currentHour >= v.spec.openHour && currentHour < v.spec.closeHour;
      v.active = isOpen;
      v.root.visible = isOpen;
      const col = vendorColliders.get(v.spec.id);
      if (col) col.solid = isOpen;
      if (!isOpen) continue;

      const glowOpacity = v.spec.shift === 'malam' ? 0.55 + duskGlow * 0.4 : 0.15 + duskGlow * 0.55;
      (v.bulbHalo.material as THREE.SpriteMaterial).opacity = glowOpacity;
      const frontX = v.spec.x + Math.sin(v.spec.rotY) * 2.1;
      const frontZ = v.spec.z + Math.cos(v.spec.rotY) * 2.1;
      const hidePin = Math.hypot(playerX - frontX, playerZ - frontZ) < 5.0;
      v.buyMarker.updateAnim(elapsed + v.spec.x * 0.13, hidePin);
      const seed = v.spec.x * 0.31 + v.spec.z * 0.17;
      v.vendorNpc.rightArmPivot.rotation.x = -0.72 + Math.sin(elapsed * 4.2 + seed) * 0.3;
      v.vendorNpc.leftArmPivot.rotation.x = -0.35 + Math.cos(elapsed * 2.8 + seed) * 0.18;
      v.vendorNpc.torsoPivot.rotation.z = Math.sin(elapsed * 1.6 + seed) * 0.045;
      v.vendorNpc.bodyPivot.position.y = Math.sin(elapsed * 3.2 + seed) * 0.015;
      v.vendorNpc.expression.update(0.016, elapsed, Math.sin(elapsed * 0.85 + seed) * 0.38);
    }
  };
  // Initialize morning state cleanly.
  updateScheduledVendors(8.0, 0, 0);

  // --- 7. ZEBRA CROSSINGS (RESERVED FIRST SO NO LAMP OR PARKED CAR EVER CLIPS THEM!) ---
  const zebraCoords: [number, number, number][] = [
    [53.5, 22.4, 0],
    [53.5, 43.8, 0],
    [53.5, 63.6, 0],
    [53.5, 81.8, 0],
    [13.5, 22.4, 0],
    [13.5, 63.6, 0],
    [31.5, 22.4, 0],
    [31.5, 63.6, 0],
    [42.5, 25.5, Math.PI / 2],
    [42.5, 85.5, Math.PI / 2],
  ];
  zebraCoords.forEach(([gx, gz, rotY]) => {
    const p = gridToWorld(gx, gz);
    const m = createZebraCrossingMesh(4.4);
    m.position.set(p.x, 0.02, p.z);
    m.rotation.y = rotY;
    getChunkAtWorld(p.x, p.z).group.add(m);
    // Reserve buffer around every zebra crossing so NO lamp or parked car can ever overlap it!
    reserveBox(p.x - 2.6, p.x + 2.6, p.z - 2.2, p.z + 2.2, 'Zebra Crossing');
  });

  // --- 8. ROAD HAZARDS (POTHOLES & POLISI TIDUR) ---
  const roadHazards: RoadHazardSpec[] = [];
  const potholeCoords: [number, number, boolean][] = [
    [13.0, 35.0, true],
    [14.2, 57.5, false],
    [31.0, 35.5, false],
    [32.0, 76.0, true],
    [53.0, 56.5, false],
    [54.2, 74.5, true],
    [22.0, 7.5, false],
    [41.5, 67.5, true],
    [22.5, 85.5, false],
    [5.0, 37.0, true],
    [5.0, 75.0, false],
    [68.5, 61.5, false],
  ];
  potholeCoords.forEach(([gx, gz, cone], idx) => {
    const p = gridToWorld(gx, gz);
    const m = createPotholeMesh(cone);
    m.position.set(p.x, 0.01, p.z);
    getChunkAtWorld(p.x, p.z).group.add(m);
    roadHazards.push({ id: `pothole_${idx}`, kind: 'pothole', x: p.x, z: p.z, radius: 0.95, rotY: 0 });
  });

  const bumpCoords: [number, number, number][] = [
    [68.5, 34.0, 0],
    [68.5, 43.0, 0],
    [68.5, 75.5, 0],
    [80.5, 34.0, 0],
    [80.5, 58.0, 0],
    [36.5, 25.5, Math.PI / 2],
    [48.5, 25.5, Math.PI / 2],
    [53.5, 36.0, 0],
  ];
  bumpCoords.forEach(([gx, gz, rotY], idx) => {
    const p = gridToWorld(gx, gz);
    const m = createSpeedBumpMesh(gx >= 66 ? 2.6 : 4.2);
    m.position.set(p.x, 0.015, p.z);
    m.rotation.y = rotY;
    getChunkAtWorld(p.x, p.z).group.add(m);
    roadHazards.push({ id: `bump_${idx}`, kind: 'speedbump', x: p.x, z: p.z, radius: 1.05, rotY });
  });

  // --- 9. CURATED NAMED COMMERCIAL SHOPS & STREET FRONTAGES (EVERY MAJOR BUILDING LABELED!) ---
  // Reserve 8 dynamic rotating Construction Plots FIRST so infill never takes over their dedicated lots!
  const constructionPlotRaw: {
    id: string;
    districtName: string;
    buildingName: string;
    signText: string;
    signBg: string;
    signFg: string;
    signAccent: string;
    archKind: 'modern' | 'ruko' | 'office';
    gx: number;
    gz: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    seed: number;
    initProgress?: number;
  }[] = [
    {
      id: 'proj_kencana_sel',
      districtName: 'Jl. Kaliwangi Tengah',
      buildingName: 'Kafe Senja Baru',
      signText: 'KAFE SENJA BARU',
      signBg: '#4f3224',
      signFg: '#fff7e0',
      signAccent: '#f2b84b',
      archKind: 'modern',
      gx: 42.6,
      gz: 62.0,
      w: 3.8,
      h: 4.1,
      d: 2.8,
      rotY: 0,
      seed: 1,
      initProgress: 0.56,
    },
    {
      id: 'proj_kaliwangi',
      districtName: 'Jl. Kaliwangi',
      buildingName: 'Studio Foto Kota',
      signText: 'STUDIO FOTO KOTA',
      signBg: '#1e4b82',
      signFg: '#ffffff',
      signAccent: '#f2c14e',
      archKind: 'ruko',
      gx: 36.2,
      gz: 62.0,
      w: 3.8,
      h: 4.0,
      d: 2.8,
      rotY: 0,
      seed: 2,
      initProgress: 0.14,
    },
    {
      id: 'proj_taman_tengah',
      districtName: 'Jl. Taman Tengah',
      buildingName: 'Klinik Sinar Jaya',
      signText: 'KLINIK SINAR JAYA',
      signBg: '#196b54',
      signFg: '#ffffff',
      signAccent: '#80e5b8',
      archKind: 'modern',
      gx: 25.4,
      gz: 42.0,
      w: 3.8,
      h: 4.2,
      d: 2.8,
      rotY: Math.PI / 2,
      seed: 0,
    },
    {
      id: 'proj_cemara_timur',
      districtName: 'Bukit Cemara Timur',
      buildingName: 'Toko Elektronik',
      signText: 'TOKO ELEKTRONIK',
      signBg: '#233b6e',
      signFg: '#ffffff',
      signAccent: '#54c4ff',
      archKind: 'modern',
      gx: 61.5,
      gz: 21.8,
      w: 3.8,
      h: 3.9,
      d: 2.8,
      rotY: -Math.PI / 2,
      seed: 3,
    },
    {
      id: 'proj_barat_selatan',
      districtName: 'Koridor Selatan Timur',
      buildingName: 'Resto Bakmi Baru',
      signText: 'RESTO BAKMI BARU',
      signBg: '#993424',
      signFg: '#fff8e6',
      signAccent: '#f2c14e',
      archKind: 'ruko',
      gx: 61.5,
      gz: 81.0,
      w: 3.8,
      h: 4.0,
      d: 2.8,
      rotY: 0,
      seed: 4,
    },
    {
      id: 'proj_gang_rt04',
      districtName: 'Gang Tikus RT 04',
      buildingName: 'Coworking Sinar',
      signText: 'COWORKING SINAR',
      signBg: '#2b4f4a',
      signFg: '#fff8e8',
      signAccent: '#f2b84b',
      archKind: 'modern',
      gx: 74.4,
      gz: 63.0,
      w: 3.6,
      h: 3.7,
      d: 2.6,
      rotY: -Math.PI / 2,
      seed: 1,
    },
    {
      id: 'proj_arteri_barat',
      districtName: 'Arteri Barat',
      buildingName: 'Apotek Nusantara',
      signText: 'APOTEK NUSANTARA',
      signBg: '#1c6b4e',
      signFg: '#ffffff',
      signAccent: '#7ce3b4',
      archKind: 'modern',
      gx: 20.0,
      gz: 42.0,
      w: 3.8,
      h: 4.3,
      d: 2.8,
      rotY: -Math.PI / 2,
      seed: 2,
    },
    {
      id: 'proj_selatan_timur',
      districtName: 'Pasar Selatan Timur',
      buildingName: 'Toko Roti Anggrek',
      signText: 'TOKO ROTI ANGGREK',
      signBg: '#7d3a2c',
      signFg: '#fff6e0',
      signAccent: '#f5c445',
      archKind: 'ruko',
      gx: 61.5,
      gz: 81.8,
      w: 3.8,
      h: 3.9,
      d: 2.8,
      rotY: 0,
      seed: 0,
    },
  ];

  const constructionSites: ConstructionSiteRig[] = [];
  for (const cp of constructionPlotRaw) {
    const pt = gridToWorld(cp.gx, cp.gz);
    const swap = Math.abs(Math.sin(cp.rotY)) > 0.7;
    const rx = (swap ? cp.d : cp.w) * 0.5 + 0.35;
    const rz = (swap ? cp.w : cp.d) * 0.5 + 0.35;
    if (
      !canReserveBox(pt.x - rx, pt.x + rx, pt.z - rz, pt.z + rz, {
        margin: 0.4,
        forbidRoad: true,
        forbidPlaza: true,
        forbidFlyover: true,
      })
    ) {
      continue;
    }

    const spec: ConstructionPlotSpec = {
      id: cp.id,
      districtName: cp.districtName,
      buildingName: cp.buildingName,
      signText: cp.signText,
      signBg: cp.signBg,
      signFg: cp.signFg,
      signAccent: cp.signAccent,
      archKind: cp.archKind,
      x: pt.x,
      z: pt.z,
      width: cp.w,
      height: cp.h,
      depth: cp.d,
      rotY: cp.rotY,
      styleSeed: cp.seed,
    };

    const siteRig = createConstructionSiteRig(texPack, mats, spec);
    const ch = getChunkAtWorld(pt.x, pt.z);
    ch.group.add(siteRig.root);
    registeredFadeMeshes.add(siteRig.finishedFadeable.mesh);
    reserveBox(pt.x - rx, pt.x + rx, pt.z - rz, pt.z + rz, `Proyek ${cp.buildingName}`);
    colliders.push({
      minX: pt.x - rx,
      maxX: pt.x + rx,
      minZ: pt.z - rz,
      maxZ: pt.z + rz,
      kind: 'building',
      solid: true,
      tag: cp.buildingName,
    });
    ch.fadeables.push({
      mesh: siteRig.finishedFadeable.mesh,
      bounds: new THREE.Box3(
        new THREE.Vector3(pt.x - rx - 0.1, 0, pt.z - rz - 0.1),
        new THREE.Vector3(pt.x + rx + 0.1, cp.h + 0.6, pt.z + rz + 0.1)
      ),
      opaqueMaterials: siteRig.finishedFadeable.opaqueMaterials,
      cutawayMaterials: siteRig.finishedFadeable.cutawayMaterials,
      isFaded: false,
    });
    totalBuildingsCount++;
    namedBuildingsCount++;

    siteRig.setStage('vacant', false);
    constructionSites.push(siteRig);
  }

  // Always start 2 staggered projects actively building (one mid-way Struktur, one fresh Pondasi) so city growth is immediately visible!
  if (constructionSites[0]) {
    constructionSites[0].progress = 0.52;
    constructionSites[0].setStage('stage1', false);
  }
  if (constructionSites[1]) {
    constructionSites[1].progress = 0.14;
    constructionSites[1].setStage('stage0', false);
  }

  const updateConstructionSites = (
    dt: number,
    elapsed: number,
    duskGlow: number,
    playerX: number,
    playerZ: number
  ): { completedName: string; completedDistrict: string; nextDistrict: string; x: number; z: number } | null => {
    let completionEvent: {
      completedName: string;
      completedDistrict: string;
      nextDistrict: string;
      x: number;
      z: number;
    } | null = null;

    // 1 full building completes smoothly over ~80 seconds so players actively witness growth across shifts!
    const progressPerSec = 1 / 80;

    for (const site of constructionSites) {
      if (site.stage === 'finished') {
        site.completedAgeSec += dt;
        if (site.completedAgeSec > 28) {
          site.setStage('finished', false);
        }
        continue;
      }
      if (site.stage === 'vacant') continue;

      site.progress = Math.min(1, site.progress + progressPerSec * dt);
      site.updateAnim(dt, elapsed, duskGlow);

      if (site.progress >= 1) {
        site.completedAgeSec = 0;
        site.setStage('finished', true);

        // Immediately start a brand-new construction project on another lot (vacant first, else oldest finished far from player!).
        const vacantCandidates = constructionSites.filter((s) => s.stage === 'vacant');
        let nextSite: ConstructionSiteRig | null = null;
        if (vacantCandidates.length > 0) {
          nextSite = vacantCandidates[0];
        } else {
          const finishedOthers = constructionSites
            .filter(
              (s) =>
                s !== site &&
                s.stage === 'finished' &&
                Math.hypot(s.spec.x - playerX, s.spec.z - playerZ) > 16
            )
            .sort((a, b) => b.completedAgeSec - a.completedAgeSec);
          nextSite = finishedOthers[0] ?? null;
        }
        if (nextSite) {
          nextSite.progress = 0.02;
          nextSite.completedAgeSec = 0;
          nextSite.setStage('stage0', false);
        }

        completionEvent = {
          completedName: site.spec.buildingName,
          completedDistrict: site.spec.districtName,
          nextDistrict: nextSite ? nextSite.spec.districtName : 'Kota Sinarjaya',
          x: site.spec.x,
          z: site.spec.z,
        };
      } else {
        const nextStage = site.progress < 0.28 ? 'stage0' : site.progress < 0.62 ? 'stage1' : 'stage2';
        if (nextStage !== site.stage) {
          site.setStage(nextStage, false);
        }
      }
    }

    return completionEvent;
  };

  // --- 9b. DYNAMIC ROTATING ROADWORK SYSTEM (Perbaikan Jalan -> Penggalian -> Hotmix -> Marka -> Relokasi!) ---
  const roadworkDefs: {
    id: string;
    roadName: string;
    gx: number;
    gz: number;
    yaw: number;
    axis: 'x' | 'z';
    dirX: number;
    dirZ: number;
  }[] = [
    {
      id: 'rw_arteri_utara',
      roadName: 'Jl. Arteri Melati Utara',
      gx: 14.25,
      gz: 32.5,
      yaw: 0,
      axis: 'z',
      dirX: 0,
      dirZ: 1,
    },
    {
      id: 'rw_sinar_selatan',
      roadName: 'Koridor Sinar Selatan',
      gx: 54.25,
      gz: 60.2,
      yaw: 0,
      axis: 'z',
      dirX: 0,
      dirZ: 1,
    },
    {
      id: 'rw_cemara',
      roadName: 'Jl. Bukit Cemara',
      gx: 21.5,
      gz: 6.75,
      yaw: Math.PI / 2,
      axis: 'x',
      dirX: 1,
      dirZ: 0,
    },
    {
      id: 'rw_taman_tengah',
      roadName: 'Jl. Taman Tengah Utara',
      gx: 32.25,
      gz: 38.8,
      yaw: 0,
      axis: 'z',
      dirX: 0,
      dirZ: 1,
    },
    {
      id: 'rw_pasar_barat',
      roadName: 'Jl. Pasar Selatan',
      gx: 22.5,
      gz: 86.25,
      yaw: -Math.PI / 2,
      axis: 'x',
      dirX: -1,
      dirZ: 0,
    },
    {
      id: 'rw_kaliwangi_timur',
      roadName: 'Jl. Kaliwangi Timur',
      gx: 43.0,
      gz: 66.75,
      yaw: Math.PI / 2,
      axis: 'x',
      dirX: 1,
      dirZ: 0,
    },
  ];

  const roadworkSites: RoadworkSiteRig[] = roadworkDefs.map((rd) => {
    const pt = gridToWorld(rd.gx, rd.gz);
    const spec: RoadworkPlotSpec = {
      id: rd.id,
      roadName: rd.roadName,
      x: pt.x,
      z: pt.z,
      yaw: rd.yaw,
      axis: rd.axis,
      dirX: rd.dirX,
      dirZ: rd.dirZ,
    };
    const rig = createRoadworkSiteRig(texPack, mats, spec);
    getChunkAtWorld(pt.x, pt.z).group.add(rig.root);
    return rig;
  });

  const roadworkCollider: ColliderBox = {
    minX: 0,
    maxX: 0,
    minZ: 0,
    maxZ: 0,
    kind: 'prop',
    solid: false,
    tag: 'Proyek Perbaikan Jalan',
  };

  let activeRoadworkIdx = -1;
  const syncRoadworkCollider = (site: RoadworkSiteRig | null) => {
    if (!site || site.stage === 'inactive' || site.stage === 'fresh') {
      roadworkCollider.solid = false;
      return;
    }
    const halfX = site.spec.axis === 'z' ? 1.15 : 2.65;
    const halfZ = site.spec.axis === 'z' ? 2.65 : 1.15;
    roadworkCollider.minX = site.spec.x - halfX;
    roadworkCollider.maxX = site.spec.x + halfX;
    roadworkCollider.minZ = site.spec.z - halfZ;
    roadworkCollider.maxZ = site.spec.z + halfZ;
    roadworkCollider.solid = true;
    roadworkCollider.tag = `Perbaikan ${site.spec.roadName}`;
  };

  // Start with 1 live roadwork site active on an avenue away from Kontrakan RT 04!
  activeRoadworkIdx = 3; // Jl. Taman Tengah Utara (visible mid-city, clear of player spawn!)
  roadworkSites[activeRoadworkIdx].progress = 0.16;
  roadworkSites[activeRoadworkIdx].setStage('digging');
  syncRoadworkCollider(roadworkSites[activeRoadworkIdx]);

  const getActiveRoadwork = (): ActiveRoadworkInfo | null => {
    if (activeRoadworkIdx < 0) return null;
    const s = roadworkSites[activeRoadworkIdx];
    if (!s || s.stage === 'inactive' || s.stage === 'fresh') return null;
    const stageLabel =
      s.stage === 'digging'
        ? 'Pembongkaran Aspal'
        : s.stage === 'paving'
          ? 'Pengaspalan Hotmix'
          : 'Finishing Marka';
    return {
      id: s.spec.id,
      roadName: s.spec.roadName,
      stage: s.stage,
      stageLabel,
      progressPct: Math.round(s.progress * 100),
      x: s.spec.x,
      z: s.spec.z,
      halfW: s.spec.axis === 'z' ? 1.2 : 2.7,
      halfD: s.spec.axis === 'z' ? 2.7 : 1.2,
      dirX: s.spec.dirX,
      dirZ: s.spec.dirZ,
    };
  };

  const updateRoadworkSites = (
    dt: number,
    elapsed: number,
    duskGlow: number,
    playerX: number,
    playerZ: number
  ): { completedRoad: string; nextRoad: string; x: number; z: number } | null => {
    let completionEvent: { completedRoad: string; nextRoad: string; x: number; z: number } | null = null;
    const progressPerSec = 1 / 75;

    for (let i = 0; i < roadworkSites.length; i++) {
      const site = roadworkSites[i];
      if (site.stage === 'fresh') {
        site.freshAgeSec += dt;
        if (site.freshAgeSec > 22) {
          site.setStage('inactive');
        }
        continue;
      }
      if (site.stage === 'inactive') continue;

      site.progress = Math.min(1, site.progress + progressPerSec * dt);
      site.updateAnim(dt, elapsed, duskGlow);

      if (site.progress >= 1) {
        site.freshAgeSec = 0;
        site.setStage('fresh');

        // Relocate roadwork to a DIFFERENT random avenue strictly >= 32m away from player!
        const farCandidates = roadworkSites
          .map((s, idx) => ({ s, idx }))
          .filter(
            ({ s, idx }) =>
              idx !== i &&
              s.stage === 'inactive' &&
              Math.hypot(s.spec.x - playerX, s.spec.z - playerZ) >= 32
          );
        const fallbackCandidates = roadworkSites
          .map((s, idx) => ({ s, idx }))
          .filter(({ idx }) => idx !== i);
        const pool = farCandidates.length > 0 ? farCandidates : fallbackCandidates;
        const picked = pool[Math.floor(Math.random() * pool.length)];

        if (picked) {
          activeRoadworkIdx = picked.idx;
          picked.s.progress = 0.01;
          picked.s.freshAgeSec = 0;
          picked.s.setStage('digging');
          syncRoadworkCollider(picked.s);
        } else {
          activeRoadworkIdx = -1;
          syncRoadworkCollider(null);
        }

        completionEvent = {
          completedRoad: site.spec.roadName,
          nextRoad: picked ? picked.s.spec.roadName : 'Kota Sinarjaya',
          x: site.spec.x,
          z: site.spec.z,
        };
        break;
      } else {
        const nextStage =
          site.progress < 0.34 ? 'digging' : site.progress < 0.74 ? 'paving' : 'marking';
        if (nextStage !== site.stage) {
          site.setStage(nextStage);
        }
      }
    }
    return completionEvent;
  };

  const namedFrontageSpecs: {
    gx: number;
    gz: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    seed: number;
    kind: 'modern' | 'ruko' | 'office' | 'kampung';
    sign?: SignSpec;
  }[] = [
    // Koridor Kencana West Frontage (facing East toward Koridor Kencana gx 52..55).
    { gx: 48.2, gz: 53.6, w: 3.8, h: 4.1, d: 2.8, rotY: Math.PI / 2, seed: 0, kind: 'modern', sign: { text: 'APOTEK SEHAT', bg: '#186b4c', fg: '#ffffff', accent: '#7ce3b4' } },
    { gx: 48.2, gz: 62.6, w: 3.8, h: 4.3, d: 2.8, rotY: Math.PI / 2, seed: 2, kind: 'ruko', sign: { text: 'TOKO ROTI KLASIK', bg: '#7d3e24', fg: '#fff6e0', accent: '#f2b84b' } },
    // Koridor Kencana East Frontage (facing West toward Koridor Kencana gx 52..55).
    { gx: 59.6, gz: 29.8, w: 3.8, h: 4.2, d: 2.8, rotY: -Math.PI / 2, seed: 1, kind: 'ruko', sign: { text: 'DISTRO KENCANA', bg: '#273859', fg: '#ffffff', accent: '#e89b3c' } },
    { gx: 59.6, gz: 41.2, w: 3.8, h: 4.0, d: 2.8, rotY: -Math.PI / 2, seed: 3, kind: 'modern', sign: { text: 'KAFE KENCANA', bg: '#4a3228', fg: '#fff6e0', accent: '#e89b3c' } },
    // Arteri Barat & Pusat Bisnis (Block gx 17..28, gz 29..43).
    { gx: 20.0, gz: 38.0, w: 4.0, h: 5.8, d: 2.8, rotY: -Math.PI / 2, seed: 4, kind: 'office' },
    { gx: 25.4, gz: 38.0, w: 4.0, h: 6.2, d: 2.8, rotY: Math.PI / 2, seed: 0, kind: 'office' },
    // Arteri Barat West Frontage (between Lingkar Barat & Arteri Barat, gx 8..10).
    { gx: 9.0, gz: 14.5, w: 3.8, h: 5.2, d: 2.5, rotY: Math.PI / 2, seed: 0, kind: 'office' },
    { gx: 9.0, gz: 20.0, w: 3.8, h: 3.8, d: 2.5, rotY: Math.PI / 2, seed: 1, kind: 'modern', sign: { text: 'LAUNDRY KILOAN', bg: '#265c96', fg: '#ffffff', accent: '#80d8ff' } },
    { gx: 9.0, gz: 32.5, w: 3.8, h: 5.4, d: 2.5, rotY: Math.PI / 2, seed: 3, kind: 'office' },
    { gx: 9.0, gz: 38.5, w: 3.8, h: 3.9, d: 2.5, rotY: Math.PI / 2, seed: 2, kind: 'modern', sign: { text: 'OPTIK SINAR', bg: '#253954', fg: '#ffffff', accent: '#f2b84b' } },
    { gx: 9.0, gz: 54.5, w: 3.8, h: 4.1, d: 2.5, rotY: Math.PI / 2, seed: 4, kind: 'ruko', sign: { text: 'PERCETAKAN JAYA', bg: '#73352b', fg: '#fff6e0', accent: '#f2b84b' } },
    { gx: 9.0, gz: 60.5, w: 3.8, h: 4.8, d: 2.5, rotY: Math.PI / 2, seed: 1, kind: 'office' },
    { gx: 9.0, gz: 73.5, w: 3.8, h: 3.8, d: 2.5, rotY: Math.PI / 2, seed: 0, kind: 'modern', sign: { text: 'TOKO BUKU KOTA', bg: '#245e45', fg: '#ffffff', accent: '#f2c14e' } },
    { gx: 9.0, gz: 79.5, w: 3.8, h: 4.0, d: 2.5, rotY: Math.PI / 2, seed: 3, kind: 'ruko', sign: { text: 'BAKMI SINAR', bg: '#993626', fg: '#fff8e8', accent: '#f2c14e' } },
    // Jl. Bukit Cemara North Strip (facing South toward Jl. Bukit Cemara gz 6..9).
    { gx: 14.0, gz: 2.5, w: 4.0, h: 3.6, d: 2.5, rotY: 0, seed: 2, kind: 'modern', sign: { text: 'KAFE CEMARA', bg: '#384f3c', fg: '#fff6e0', accent: '#e89b3c' } },
    { gx: 31.5, gz: 2.5, w: 4.0, h: 3.6, d: 2.5, rotY: 0, seed: 1, kind: 'ruko', sign: { text: 'ROASTERY UTARA', bg: '#5e3726', fg: '#fff6e0', accent: '#f2b84b' } },
    { gx: 40.5, gz: 2.5, w: 4.0, h: 3.5, d: 2.5, rotY: 0, seed: 3, kind: 'modern', sign: { text: 'BARBERSHOP KOTA', bg: '#233245', fg: '#ffffff', accent: '#d9534f' } },
    { gx: 49.5, gz: 2.5, w: 4.0, h: 3.7, d: 2.5, rotY: 0, seed: 0, kind: 'ruko', sign: { text: 'RESTO SUNDA', bg: '#266341', fg: '#fff8e6', accent: '#f2b84b' } },
    // Jl. Kaliwangi South Shops (South of TB. Sinar Bangunan mega compound!).
    { gx: 20.0, gz: 62.2, w: 3.8, h: 4.0, d: 2.8, rotY: 0, seed: 0, kind: 'modern', sign: { text: 'AGEN PAKET', bg: '#1e5b7a', fg: '#ffffff', accent: '#f2b84b' } },
    { gx: 25.4, gz: 62.2, w: 3.8, h: 3.9, d: 2.8, rotY: 0, seed: 4, kind: 'ruko', sign: { text: 'TOKO SEMBAKO', bg: '#2b6b45', fg: '#fff6e0', accent: '#f2c14e' } },
    { gx: 47.0, gz: 62.5, w: 3.8, h: 3.9, d: 2.8, rotY: 0, seed: 0, kind: 'modern', sign: { text: 'TOKO OBAT 24J', bg: '#1a5a8a', fg: '#ffffff', accent: '#7ce3b4' } },
    // Jl. Pasar Selatan Outer South Strip (flanking relocated South logistics warehouses!).
    { gx: 14.0, gz: 91.5, w: 4.0, h: 3.6, d: 2.5, rotY: Math.PI, seed: 2, kind: 'ruko', sign: { text: 'PASAR BUAH', bg: '#2b6b42', fg: '#ffffff', accent: '#f5b942' } },
    { gx: 61.8, gz: 91.5, w: 4.0, h: 3.6, d: 2.5, rotY: Math.PI, seed: 1, kind: 'ruko', sign: { text: 'TOKO KUE LAMA', bg: '#8a3e38', fg: '#fff6e0', accent: '#f2c14e' } },
    { gx: 68.5, gz: 91.5, w: 4.0, h: 3.6, d: 2.5, rotY: Math.PI, seed: 2, kind: 'modern', sign: { text: 'KEDAI KOPI', bg: '#4f3526', fg: '#fff6e0', accent: '#e89b3c' } },
    { gx: 75.2, gz: 91.5, w: 4.0, h: 3.6, d: 2.5, rotY: Math.PI, seed: 3, kind: 'modern', sign: { text: 'MARTABAK BOS', bg: '#a33524', fg: '#ffffff', accent: '#f5c445' } },
  ];

  for (const b of namedFrontageSpecs) {
    const pos = gridToWorld(b.gx, b.gz);
    let built;
    if (b.kind === 'modern') {
      built = createModernShopBuilding(mats, b.w, b.h, b.d, b.seed, texPack, b.sign);
    } else if (b.kind === 'office') {
      built = createCityOfficeTower(mats, b.w, b.h, b.d, b.seed);
    } else if (b.kind === 'kampung') {
      built = createKampungHouse(mats, b.w, b.h, b.d, b.seed);
    } else {
      built = createColonialRuko(mats, b.w, b.h, b.d, b.seed, texPack, b.sign);
    }
    placeFadeableBuilding(
      built,
      pos.x,
      pos.z,
      b.w * 0.5,
      b.h,
      b.d * 0.5,
      b.rotY,
      b.sign?.text ?? 'Gedung Komersial',
      Boolean(b.sign),
      false,
      0.52
    );
  }

  // --- 10. CLEAN ZERO-OVERLAP DENSE BLOCK INFILL (Fills Empty Blocks with Varied Architecture & Pocket Trees) ---
  const getNearestRoadFacingAngle = (cx: number, cz: number): number => {
    for (let r = 2; r <= 9; r++) {
      if (isTileRoad(cx, cz + r)) return 0;
      if (isTileRoad(cx, cz - r)) return Math.PI;
      if (isTileRoad(cx + r, cz)) return Math.PI / 2;
      if (isTileRoad(cx - r, cz)) return -Math.PI / 2;
    }
    return 0;
  };

  const extraShopSigns: SignSpec[] = [
    { text: 'WARUNG KOPI', bg: '#3e2d24', fg: '#fff6e0', accent: '#e89b3c' },
    { text: 'TOKO KELONTONG', bg: '#265c42', fg: '#ffffff', accent: '#f2c14e' },
    { text: 'FOTOKOPI KILAT', bg: '#1e4b82', fg: '#ffffff', accent: '#75c4ff' },
    { text: 'PENJAHIT RAPI', bg: '#69324d', fg: '#fff6e0', accent: '#f2b84b' },
    { text: 'TOKO PULSA', bg: '#1d5e7a', fg: '#ffffff', accent: '#f2c14e' },
    { text: 'SALON MELATI', bg: '#8a3552', fg: '#ffffff', accent: '#f5c445' },
    { text: 'DEPOT AIR ISI', bg: '#1c5a9c', fg: '#ffffff', accent: '#8ee3ff' },
    { text: 'BENGKEL TAMBAL', bg: '#5c3c24', fg: '#fff6e0', accent: '#f2a83b' },
  ];

  let infillSeed = 17;
  const fillUrbanBlocks = (step: number, span: number, maxW: number, maxD: number) => {
    for (let gz = 11; gz < GRID_SIZE - 11; gz += step) {
      for (let gx = 8; gx < GRID_SIZE - 7; gx += step) {
        infillSeed = (infillSeed * 1103515245 + 12345) & 0x7fffffff;
        // Ensure entire grass footprint is strictly grass!
        let allGrass = true;
        for (let z = gz; z < gz + span && allGrass; z++) {
          for (let x = gx; x < gx + span; x++) {
            if (grid[z][x] !== 'grass') {
              allGrass = false;
              break;
            }
          }
        }
        if (!allGrass) continue;

        const cGx = gx + (span - 1) * 0.5;
        const cGz = gz + (span - 1) * 0.5;
        const center = gridToWorld(cGx, cGz);
        const inGang = gx >= 66;
        const inNorth = gz < 24;
        const inWest = gx < 30;

        // Keep ~14% leafy Angsana pocket trees so dense neighborhoods breathe naturally.
        if (infillSeed % 7 === 0) {
          const tree = createAngsanaTree(mats, 1.0 + (infillSeed % 3) * 0.12, infillSeed * 0.01);
          const ch = placeProp(tree.root, center.x, center.z, 0.5, 0.5, 0, 'Pohon Rindang', {
            margin: 0.75,
          });
          if (ch) ch.trees.push(tree);
          continue;
        }

        const rotY = getNearestRoadFacingAngle(Math.round(cGx), Math.round(cGz));
        const w = Math.min(maxW, (span * TILE_SIZE) - 1.15);
        const d = Math.min(maxD, (span * TILE_SIZE) - 1.45);
        const h = inGang
          ? 2.6 + (infillSeed % 3) * 0.35
          : inWest
            ? 4.4 + (infillSeed % 4) * 0.65
            : inNorth
              ? 3.2 + (infillSeed % 3) * 0.4
              : 3.4 + (infillSeed % 3) * 0.5;

        const sign = !inGang && infillSeed % 3 === 0
          ? extraShopSigns[infillSeed % extraShopSigns.length]
          : undefined;

        let built;
        if (inGang) {
          built =
            infillSeed % 3 === 0
              ? createColonialRuko(mats, w, h, d, infillSeed % 5, texPack, sign)
              : createKampungHouse(mats, w, h, d, infillSeed % 5);
        } else if (inWest) {
          built =
            infillSeed % 3 === 0
              ? createModernShopBuilding(mats, w, h * 0.8, d, infillSeed % 5, texPack, sign)
              : createCityOfficeTower(mats, w, h, d, infillSeed % 5);
        } else {
          const pick = infillSeed % 3;
          built =
            pick === 0
              ? createModernShopBuilding(mats, w, h, d, infillSeed % 5, texPack, sign)
              : pick === 1
                ? createKampungHouse(mats, w, h * 0.85, d, infillSeed % 5)
                : createColonialRuko(mats, w, h, d, infillSeed % 5, texPack, sign);
        }

        placeFadeableBuilding(
          built,
          center.x,
          center.z,
          w * 0.5,
          h,
          d * 0.5,
          rotY,
          sign?.text ?? (inGang ? 'Rumah Kampung' : 'Ruko Kota'),
          Boolean(sign),
          false,
          0.55
        );
      }
    }
  };

  // Pass 1: Neat 3x3 blocks (max 3.6 x 2.8, >= 0.55u clearance -> ZERO Z-fighting ever!).
  fillUrbanBlocks(3, 3, 3.6, 2.8);
  // Pass 2: Compact 2x2 infill shops & kampung homes.
  fillUrbanBlocks(2, 2, 2.35, 2.05);

  paveAccessPadAt(mini1Pos.x - 2.8, mini1Pos.z, 1);
  paveAccessPadAt(mini2Pos.x, mini2Pos.z - 2.8, 1);
  paveAccessPadAt(warkop1Bay.x, warkop1Bay.z, 1);
  paveAccessPadAt(warkop2Bay.x, warkop2Bay.z, 1);
  paveAccessPadAt(outdoorCafeBay.x, outdoorCafeBay.z, 1);
  paveAccessPadAt(bengkelZonePos.x, bengkelZonePos.z, 1);

  // Render all automatic shop & landmark entrance access walkways (warm conblock paving linking door -> sidewalk!).
  if (accessWalkwayTiles.length > 0) {
    const accessWalkwayMat = new THREE.MeshLambertMaterial({
      map: texPack.sidewalkMap,
      color: '#e5d8c0',
    });
    const perChunkWalkways = new Map<WorldChunk, { x: number; z: number }[]>();
    for (const pt of accessWalkwayTiles) {
      const ch = getChunkAtWorld(pt.x, pt.z);
      let arr = perChunkWalkways.get(ch);
      if (!arr) {
        arr = [];
        perChunkWalkways.set(ch, arr);
      }
      arr.push(pt);
    }
    for (const [ch, pts] of perChunkWalkways) {
      const inst = new THREE.InstancedMesh(tileGeom, accessWalkwayMat, pts.length);
      inst.receiveShadow = true;
      pts.forEach((pt, idx) => {
        dummy.position.set(pt.x, 0.023, pt.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      ch.group.add(inst);
    }
  }

  // --- 11. SEAMLESS HORIZON PERIMETER SKYLINE RING (Hides Map Borders Completely!) ---
  let rimSeed = 41;
  const addHorizonBackdrop = (x: number, z: number, rotY: number, tallBoost = 0) => {
    rimSeed = (rimSeed * 1103515245 + 12345) & 0x7fffffff;
    const ch = getChunkAtWorld(
      Math.max(-WORLD_HALF + 2, Math.min(WORLD_HALF - 2, x)),
      Math.max(-WORLD_HALF + 2, Math.min(WORLD_HALF - 2, z))
    );
    if (rimSeed % 5 === 0) {
      const tree = createAngsanaTree(mats, 1.25 + (rimSeed % 3) * 0.2, rimSeed * 0.02);
      tree.root.position.set(x, 0, z);
      ch.group.add(tree.root);
      return;
    }
    const w = 4.6 + (rimSeed % 3) * 0.7;
    const d = 3.2 + ((rimSeed >> 2) % 2) * 0.5;
    const h = 4.2 + (rimSeed % 5) * 0.8 + tallBoost;
    const built =
      rimSeed % 3 === 0
        ? createCityOfficeTower(mats, w, h, d, rimSeed % 5)
        : rimSeed % 3 === 1
          ? createModernShopBuilding(mats, w, h * 0.78, d, rimSeed % 5)
          : createColonialRuko(mats, w, h * 0.85, d, rimSeed % 5);
    built.mesh.position.set(x, 0, z);
    built.mesh.rotation.y = rotY;
    ch.group.add(built.mesh);
  };

  for (let row = 0; row < 2; row++) {
    const offset = WORLD_HALF + 4.0 + row * 7.8;
    const tall = row * 1.4;
    for (let pos = -WORLD_HALF - 10; pos <= WORLD_HALF + 10; pos += 6.4) {
      addHorizonBackdrop(pos, -offset, 0, tall);
      addHorizonBackdrop(pos, offset, Math.PI, tall);
      addHorizonBackdrop(-offset, pos, Math.PI / 2, tall);
      addHorizonBackdrop(offset, pos, -Math.PI / 2, tall);
    }
  }

  // --- 12. SHADY BOULEVARD TREES, STREETLAMPS, GAPURAS, & GROUNDED CLOTHESLINES ---
  const treeCoords: [number, number, number][] = [
    [36.5, 31.2, 1.15],
    [48.5, 31.2, 1.15],
    [36.5, 42.2, 1.1],
    [48.5, 42.2, 1.1],
    [36.5, 18.2, 1.05],
    [48.5, 18.2, 1.05],
    [18.0, 2.8, 1.15],
    [27.0, 2.8, 1.15],
    [36.0, 2.8, 1.15],
    [45.0, 2.8, 1.15],
    [55.5, 2.8, 1.15],
    [43.6, 72.8, 1.02],
    [48.8, 72.8, 1.02],
    [62.5, 81.8, 1.05],
    [74.5, 22.0, 1.05],
  ];
  treeCoords.forEach(([gx, gz, sc], i) => {
    const pos = gridToWorld(gx, gz);
    const tree = createAngsanaTree(mats, sc, i * 0.7);
    const ch = placeProp(tree.root, pos.x, pos.z, 0.42 * sc, 0.42 * sc, 0, 'Pohon Rindang', {
      margin: 0.45,
    });
    if (ch) ch.trees.push(tree);
  });

  // Streetlamps strictly on clean sidewalk edges, checked against Zebra Crossings & Vendor Pads!
  const lampSpecs: [number, number, number][] = [
    [51.2, 15.0, Math.PI / 2],
    [56.2, 20.0, -Math.PI / 2],
    [51.2, 32.0, Math.PI / 2],
    [56.2, 38.5, -Math.PI / 2],
    [51.2, 52.5, Math.PI / 2],
    [56.2, 60.0, -Math.PI / 2],
    [51.2, 74.0, Math.PI / 2],
    [56.2, 79.0, -Math.PI / 2],
    [16.2, 33.5, -Math.PI / 2],
    [16.2, 56.0, -Math.PI / 2],
    [16.2, 75.5, -Math.PI / 2],
    [29.2, 16.0, Math.PI / 2],
    [29.2, 35.5, Math.PI / 2],
    [29.2, 58.0, Math.PI / 2],
    [29.2, 76.0, Math.PI / 2],
    [22.0, 10.2, Math.PI],
    [42.5, 10.2, Math.PI],
    [22.0, 28.2, Math.PI],
    [42.5, 28.2, Math.PI],
    [22.0, 70.2, Math.PI],
    [42.5, 70.2, Math.PI],
    [22.0, 88.2, Math.PI],
    [42.5, 88.2, Math.PI],
    [67.2, 31.0, Math.PI / 2],
    [67.2, 62.0, Math.PI / 2],
    [79.2, 40.0, Math.PI / 2],
  ];
  lampSpecs.forEach(([gx, gz, rotY]) => {
    const pos = gridToWorld(gx, gz);
    const placed = placeProp(createStreetLamp(mats), pos.x, pos.z, 0.28, 0.28, rotY, 'Tiang Lampu', {
      margin: 0.35,
    });
    if (placed) {
      lampPositions.push({ x: pos.x, z: pos.z });
    }
  });

  // --- 12b. CONNECTED INDONESIAN PLN UTILITY POLES & SAGGING OVERHEAD POWER WIRES ---
  // Exact shared corner junction coordinates (gz = 22.8 & gz = 70.4) so N-S & E-W wires meet seamlessly at 4-way poles!
  interface PoleLineDef {
    axis: 'z' | 'x';
    rotY: number;
    hasTrafoEvery: number;
    coords: [number, number][];
  }
  const poleLines: PoleLineDef[] = [
    // Koridor Kencana East Sidewalk (North -> South continuous line).
    {
      axis: 'z',
      rotY: 0,
      hasTrafoEvery: 4,
      coords: [
        [56.4, 11.4],
        [56.4, 22.8],
        [56.4, 31.8],
        [56.4, 41.4],
        [56.4, 51.5],
        [56.4, 62.6],
        [56.4, 70.4],
        [56.4, 82.2],
      ],
    },
    // Arteri Barat West Sidewalk (North -> South continuous line).
    {
      axis: 'z',
      rotY: 0,
      hasTrafoEvery: 4,
      coords: [
        [10.8, 11.4],
        [10.8, 22.8],
        [10.8, 31.8],
        [10.8, 41.4],
        [10.8, 51.5],
        [10.8, 62.6],
        [10.8, 70.4],
        [10.8, 82.2],
      ],
    },
    // Jl. Taman Tengah West Sidewalk (stops cleanly before Flyover and resumes South of Flyover!).
    {
      axis: 'z',
      rotY: 0,
      hasTrafoEvery: 5,
      coords: [
        [29.0, 11.4],
        [29.0, 22.8],
        [29.0, 31.8],
        [29.0, 40.2],
      ],
    },
    {
      axis: 'z',
      rotY: 0,
      hasTrafoEvery: 5,
      coords: [
        [29.0, 53.5],
        [29.0, 82.2],
      ],
    },
    // Jl. Balai Utara North Sidewalk (West -> East continuous horizontal feeder!).
    {
      axis: 'x',
      rotY: Math.PI / 2,
      hasTrafoEvery: 4,
      coords: [
        [10.8, 22.8],
        [17.8, 22.8],
        [29.0, 22.8],
        [35.4, 22.8],
        [49.8, 22.8],
        [56.4, 22.8],
        [67.0, 22.8],
        [79.0, 22.8],
      ],
    },
    // Jl. Kaliwangi South Sidewalk (West -> East clear around Bunderan Sinarjaya!).
    {
      axis: 'x',
      rotY: Math.PI / 2,
      hasTrafoEvery: 4,
      coords: [
        [10.8, 70.4],
        [19.5, 70.4],
        [40.2, 70.4],
        [50.6, 70.4],
        [56.4, 70.4],
        [67.0, 70.4],
        [79.0, 70.4],
      ],
    },
    // Gang Tikus RT 04 West Sidewalk (kampung distribution line linking straight into Balai Utara & Kaliwangi!).
    {
      axis: 'z',
      rotY: 0,
      hasTrafoEvery: 4,
      coords: [
        [67.0, 11.4],
        [67.0, 22.8],
        [67.0, 34.0],
        [67.0, 43.8],
        [67.0, 51.5],
        [67.0, 63.2],
        [67.0, 70.4],
        [67.0, 82.2],
      ],
    },
  ];

  // Detect shared intersection corner coordinates so corner poles automatically receive 4-way cross-arms!
  const poleCoordCounts = new Map<string, number>();
  for (const line of poleLines) {
    for (const [gx, gz] of line.coords) {
      const k = `${Math.round(gx * 2)}_${Math.round(gz * 2)}`;
      poleCoordCounts.set(k, (poleCoordCounts.get(k) ?? 0) + 1);
    }
  }

  let utilityPolesCount = 0;
  const placedPolesByKey = new Map<string, { x: number; z: number }>();
  const wireSpans: { x1: number; z1: number; x2: number; z2: number }[] = [];

  for (const line of poleLines) {
    let prevPt: { x: number; z: number } | null = null;
    line.coords.forEach(([gx, gz], idx) => {
      const key = `${Math.round(gx * 2)}_${Math.round(gz * 2)}`;
      const existing = placedPolesByKey.get(key);
      let curPt: { x: number; z: number } | null = existing ?? null;

      if (!curPt) {
        const isJunction = (poleCoordCounts.get(key) ?? 0) > 1;
        const hasTrafo = !isJunction && idx > 0 && idx % line.hasTrafoEvery === 0;
        // Try exact coordinate first, then gentle ±1.0 tile nudge along corridor if a lamp sits right there!
        const offsets = [0, 1.0, -1.0, 1.8, -1.8];
        for (const off of offsets) {
          const tryGx = line.axis === 'x' ? gx + off : gx;
          const tryGz = line.axis === 'z' ? gz + off : gz;
          const pt = gridToWorld(tryGx, tryGz);
          const poleMesh = createUtilityPoleMesh(mats, hasTrafo, isJunction);
          const ch = placeProp(poleMesh, pt.x, pt.z, 0.24, 0.24, line.rotY, 'Tiang Listrik PLN', {
            margin: 0.18,
          });
          if (ch) {
            curPt = pt;
            placedPolesByKey.set(key, pt);
            utilityPolesCount++;
            break;
          }
        }
      }

      if (curPt && prevPt) {
        const dist = Math.hypot(curPt.x - prevPt.x, curPt.z - prevPt.z);
        // Never string overhead wires across the Flyover deck!
        const midX = (curPt.x + prevPt.x) * 0.5;
        const midZ = (curPt.z + prevPt.z) * 0.5;
        const hitsFlyover =
          midX > flyoverNoBuild.minX &&
          midX < flyoverNoBuild.maxX &&
          midZ > flyoverNoBuild.minZ &&
          midZ < flyoverNoBuild.maxZ;
        if (dist <= 40 && !hitsFlyover) {
          wireSpans.push({ x1: prevPt.x, z1: prevPt.z, x2: curPt.x, z2: curPt.z });
        }
      }
      if (curPt) prevPt = curPt;
    });
  }

  const wireNetworkMesh = createOverheadWireNetworkMesh(wireSpans);
  if (wireNetworkMesh) {
    worldGroup.add(wireNetworkMesh);
  }

  // --- 12c. 4 AUTHENTIC HALTE ANGKOT TRANSIT SHELTERS + CEKUNGAN KALIWANGI STORM DRAINS ---
  const halteDefs: {
    id: string;
    name: string;
    label: string;
    gx: number;
    gz: number;
    stopGx: number;
    stopGz: number;
    dirX: number;
    dirZ: number;
    rotY: number;
  }[] = [
    {
      id: 'halte_sekolah',
      name: 'Halte Sekolah Negeri',
      label: 'HALTE SEKOLAH',
      gx: 46.8,
      gz: 22.8,
      stopGx: 46.8,
      stopGz: 24.75,
      dirX: 1,
      dirZ: 0,
      rotY: 0,
    },
    {
      id: 'halte_alun',
      name: 'Halte Alun-Alun',
      label: 'HALTE ALUN-ALUN',
      gx: 50.6,
      gz: 39.8,
      stopGx: 52.75,
      stopGz: 39.8,
      dirX: 0,
      dirZ: -1,
      rotY: Math.PI / 2,
    },
    {
      id: 'halte_arteri',
      name: 'Halte Arteri Barat',
      label: 'HALTE ARTERI',
      gx: 16.4,
      gz: 41.2,
      stopGx: 14.25,
      stopGz: 41.2,
      dirX: 0,
      dirZ: 1,
      rotY: -Math.PI / 2,
    },
    {
      id: 'halte_pasar',
      name: 'Halte Pasar Selatan',
      label: 'HALTE PASAR',
      gx: 37.8,
      gz: 88.4,
      stopGx: 37.8,
      stopGz: 86.25,
      dirX: -1,
      dirZ: 0,
      rotY: Math.PI,
    },
  ];
  const halteSpots: HalteAngkotSpot[] = [];
  for (const hd of halteDefs) {
    const sp = gridToWorld(hd.gx, hd.gz);
    const stopPt = gridToWorld(hd.stopGx, hd.stopGz);
    const shelterMesh = createHalteAngkot(mats, texPack, hd.label);
    const placed = placeProp(shelterMesh, sp.x, sp.z, 1.72, 0.78, hd.rotY, hd.name, {
      margin: 0.16,
      force: true,
    });
    if (placed) {
      halteSpots.push({
        id: hd.id,
        name: hd.name,
        shelterX: sp.x,
        shelterZ: sp.z,
        stopX: stopPt.x,
        stopZ: stopPt.z,
        dirX: hd.dirX,
        dirZ: hd.dirZ,
        shelterYaw: hd.rotY,
      });
    }
  }

  // Roadside storm drain grates (selokan) + flood warning cones & sandbags in Cekungan Kaliwangi!
  const drainCoords: [number, number, number, boolean][] = [
    [12.0, 62.6, Math.PI / 2, true],
    [15.0, 62.6, -Math.PI / 2, false],
    [12.0, 66.2, Math.PI / 2, false],
    [15.0, 69.2, -Math.PI / 2, true],
    [20.5, 65.8, 0, false],
    [25.5, 69.2, Math.PI, false],
  ];
  for (const [dgx, dgz, drot, withCones] of drainCoords) {
    const dp = gridToWorld(dgx, dgz);
    const grate = createStormDrainGrate(mats, withCones);
    grate.position.set(dp.x, 0.015, dp.z);
    grate.rotation.y = drot;
    getChunkAtWorld(dp.x, dp.z).group.add(grate);
  }

  // Gapura Gang RT 04 archways spanning cleanly across scooter alley entrances!
  const gapuraPlacements: [number, number, number][] = [
    [63.5, 47.5, Math.PI / 2],
    [63.5, 67.5, Math.PI / 2],
    [68.5, 11.5, 0],
    [80.5, 11.5, 0],
  ];
  gapuraPlacements.forEach(([gx, gz, rotY]) => {
    const pos = gridToWorld(gx, gz);
    const span = 3.8;
    const gapura = createGapuraGang(mats, span);
    gapura.position.set(pos.x, 0, pos.z);
    gapura.rotation.y = rotY;
    getChunkAtWorld(pos.x, pos.z).group.add(gapura);

    const halfSpan = span * 0.5;
    for (const sign of [-1, 1]) {
      const px = pos.x + Math.cos(rotY) * halfSpan * sign;
      const pz = pos.z - Math.sin(rotY) * halfSpan * sign;
      colliders.push({
        minX: px - 0.26,
        maxX: px + 0.26,
        minZ: pz - 0.26,
        maxZ: pz + 0.26,
        kind: 'prop',
        solid: true,
        tag: 'Gapura RT 04',
      });
    }
  });

  // Grounded Clotheslines with wooden posts spanning cleanly across Gang RT 04 & Melati (NEVER floating!).
  const clotheslinePlacements: [number, number, number][] = [
    [68.5, 31.5, 0],
    [68.5, 60.5, 0],
    [80.5, 31.5, 0],
    [80.5, 59.5, 0],
    [90.5, 36.5, 0],
    [90.5, 58.5, 0],
  ];
  clotheslinePlacements.forEach(([gx, gz, rotY], idx) => {
    const pos = gridToWorld(gx, gz);
    const line = createClothesline(mats, 3.6, idx * 1.3);
    line.root.position.set(pos.x, 0, pos.z);
    line.root.rotation.y = rotY;
    const chunk = getChunkAtWorld(pos.x, pos.z);
    chunk.group.add(line.root);
    chunk.clotheslines.push(line);
  });

  // Visual coffee hangout pads & parked rival scooters next to both Warkops!
  const coffeeRingMat = new THREE.MeshBasicMaterial({
    color: '#c98a4b',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  warkopSpots.forEach((ws, idx) => {
    const pad = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.85, 20), coffeeRingMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ws.x, 0.048, ws.z);
    const ch = getChunkAtWorld(ws.x, ws.z);
    ch.group.add(pad);

    if (ws.id === 'kopi_senja') return;

    const parked = createRivalScooterRig(
      texPack,
      mats,
      idx === 0
        ? { jacket: '#2ea853', helmet: '#248f44', bike: '#23362a' }
        : { jacket: '#e06d24', helmet: '#c75914', bike: '#3b2920' },
      false
    );
    parked.root.position.set(ws.x + 2.6, 0, ws.z - 0.5);
    parked.root.rotation.y = -0.6;
    ch.group.add(parked.root);
    colliders.push({
      minX: ws.x + 2.0,
      maxX: ws.x + 3.2,
      minZ: ws.z - 1.2,
      maxZ: ws.z + 0.2,
      kind: 'prop',
      solid: true,
      tag: 'Motor Ojol Ngetem',
    });
  });

  // --- 13. VERIFIED ROADSIDE PARKED VEHICLES (STRICTLY CLEAR OF STALLS, LAMPS, ZEBRA, & FLYOVER!) ---
  const rawParked: {
    gx: number;
    gz: number;
    yaw: number;
    isCar: boolean;
    pal: number;
    sched: ParkedVehicleSpec['schedule'];
  }[] = [
    { gx: 55.2, gz: 52.8, yaw: Math.PI, isCar: true, pal: 0, sched: 'always' },
    { gx: 55.2, gz: 57.5, yaw: Math.PI, isCar: false, pal: 1, sched: 'lunch_evening' },
    { gx: 52.1, gz: 73.0, yaw: 0, isCar: true, pal: 2, sched: 'lunch_evening' },
    { gx: 55.2, gz: 33.5, yaw: Math.PI, isCar: true, pal: 3, sched: 'lunch_evening' },
    { gx: 49.4, gz: 23.8, yaw: Math.PI / 2, isCar: false, pal: 2, sched: 'school' },
    { gx: 12.1, gz: 32.5, yaw: 0, isCar: true, pal: 1, sched: 'always' },
    { gx: 15.2, gz: 59.0, yaw: Math.PI, isCar: true, pal: 5, sched: 'lunch_evening' },
    { gx: 38.5, gz: 84.1, yaw: Math.PI / 2, isCar: true, pal: 0, sched: 'night_market' },
    { gx: 46.5, gz: 84.1, yaw: Math.PI / 2, isCar: false, pal: 3, sched: 'night_market' },
    { gx: 22.5, gz: 69.1, yaw: Math.PI / 2, isCar: false, pal: 1, sched: 'lunch_evening' },
  ];
  const parkedSlots: ParkedVehicleSpec[] = [];
  rawParked.forEach((p, idx) => {
    const pt = gridToWorld(p.gx, p.gz);
    const facingZ = Math.abs(Math.cos(p.yaw)) > 0.5;
    const rx = facingZ ? (p.isCar ? 0.85 : 0.4) : p.isCar ? 1.65 : 0.8;
    const rz = facingZ ? (p.isCar ? 1.65 : 0.8) : p.isCar ? 0.85 : 0.4;
    if (
      canReserveBox(pt.x - rx, pt.x + rx, pt.z - rz, pt.z + rz, {
        margin: 0.25,
        forbidRoad: false,
        forbidFlyover: true,
      })
    ) {
      reserveBox(pt.x - rx, pt.x + rx, pt.z - rz, pt.z + rz, `Parkir ${idx}`);
      parkedSlots.push({
        id: `parked_${idx}`,
        x: pt.x,
        z: pt.z,
        yaw: p.yaw,
        isCar: p.isCar,
        paletteIdx: p.pal,
        schedule: p.sched,
      });
    }
  });

  // Outer perimeter invisible walls.
  const wallLimit = WORLD_HALF - 1.8;
  colliders.push(
    { minX: -WORLD_HALF - 4, maxX: -wallLimit, minZ: -WORLD_HALF, maxZ: WORLD_HALF, kind: 'building', solid: true },
    { minX: wallLimit, maxX: WORLD_HALF + 4, minZ: -WORLD_HALF, maxZ: WORLD_HALF, kind: 'building', solid: true },
    { minX: -WORLD_HALF, maxX: WORLD_HALF, minZ: -WORLD_HALF - 4, maxZ: -wallLimit, kind: 'building', solid: true },
    { minX: -WORLD_HALF, maxX: WORLD_HALF, minZ: wallLimit, maxZ: WORLD_HALF + 4, kind: 'building', solid: true }
  );

  // --- 14. POLICE CHECKPOINTS, FACILITIES, SHELTERS, & CURB-SNAPPED ORDER SPOTS ---
  // All 4 Polantas stand cleanly on spacious intersection sidewalks (never inside stalls or on asphalt!).
  const policePosts: PolicePost[] = [
    { id: 'pol_kencana', name: 'Pos Simpang Kencana', ...gridToWorld(56.3, 45.2), radius: 13.0 },
    { id: 'pol_balai', name: 'Pos Simpang Balai', ...gridToWorld(50.8, 28.3), radius: 12.5 },
    { id: 'pol_barat', name: 'Pos Simpang Barat', ...gridToWorld(16.2, 50.4), radius: 13.0 },
    { id: 'pol_selatan', name: 'Pos Pasar Selatan', ...gridToWorld(50.8, 83.2), radius: 12.5 },
  ];

  // --- 14c. LIVING STOREFRONT & COMPOUND ACTORS (22 Animated Staff, Kuli, Passengers & Customers!) ---
  const livingShopActors: LivingShopActor[] = [];
  const addLivingShopActor = (spec: {
    id: string;
    name: string;
    role: LivingShopActor['role'];
    x: number;
    z: number;
    yaw: number;
    patrolEndX?: number;
    patrolEndZ?: number;
    greeting: string;
    shirt: string;
    pants: string;
    skin?: string;
    hair?: string;
    vestAccent?: string;
    hatColor?: string;
    hasBackpack?: boolean;
    hasBriefcase?: boolean;
    hasBasket?: boolean;
    hasCoffeeCup?: boolean;
    hasBroom?: boolean;
    hasCrate?: boolean;
    hasLongHair?: boolean;
    seed: number;
  }) => {
    const rig = createHumanNpcRig(texPack, mats, {
      shirt: spec.shirt,
      pants: spec.pants,
      skin: spec.skin ?? '#e0af89',
      hair: spec.hair ?? '#1e1917',
      vestAccent: spec.vestAccent,
      hatColor: spec.hatColor,
      hasBackpack: spec.hasBackpack,
      hasBriefcase: spec.hasBriefcase,
      hasBasket: spec.hasBasket,
      hasCoffeeCup: spec.hasCoffeeCup,
      hasBroom: spec.hasBroom,
      hasCrate: spec.hasCrate,
      hasLongHair: spec.hasLongHair,
      seed: spec.seed,
    });
    rig.root.position.set(spec.x, 0, spec.z);
    rig.root.rotation.y = spec.yaw;
    if (spec.role === 'sit') {
      rig.bodyPivot.position.y = -0.22;
      rig.leftLegPivot.rotation.x = -1.25;
      rig.rightLegPivot.rotation.x = -1.25;
    }
    getChunkAtWorld(spec.x, spec.z).group.add(rig.root);
    livingShopActors.push({
      id: spec.id,
      name: spec.name,
      rig,
      role: spec.role,
      baseX: spec.x,
      baseZ: spec.z,
      baseYaw: spec.yaw,
      patrolEndX: spec.patrolEndX,
      patrolEndZ: spec.patrolEndZ,
      greeting: spec.greeting,
      phase: (spec.seed * 0.73) % (Math.PI * 2),
    });
  };

  // A. TERMINAL BUS SINARJAYA LIVE CREW (8 animated staff, kernet & passengers!)
  addLivingShopActor({
    id: 'term_loket',
    name: 'Petugas Loket Terminal',
    role: 'wave',
    x: terminalCenter.x - 1.8,
    z: terminalCenter.z - 5.2,
    yaw: 0,
    greeting: 'Loket AKAP buka Kang! Ada paket kiriman bus juga di sini.',
    shirt: '#1d4f8a',
    pants: '#222b3a',
    hatColor: '#153d73',
    seed: 701,
  });
  addLivingShopActor({
    id: 'term_kernet',
    name: 'Kernet Bus AKAP',
    role: 'wave',
    x: terminalCenter.x - 2.6,
    z: terminalCenter.z + 2.8,
    yaw: 0.25,
    greeting: 'Sinarjaya - Selatan! Langsung berangkat Kang, gak pakai ngetem!',
    shirt: '#d97828',
    pants: '#252c38',
    vestAccent: '#f2be42',
    hatColor: '#222a36',
    seed: 702,
  });
  addLivingShopActor({
    id: 'term_kios',
    name: 'Penjual Kios Terminal',
    role: 'wave',
    x: terminalCenter.x + 4.2,
    z: terminalCenter.z - 5.1,
    yaw: 0,
    greeting: 'Mampir dulu Kang, kopi panas & roti peron buat ganjal perut!',
    shirt: '#b84b36',
    pants: '#2c303c',
    hasLongHair: true,
    hasCoffeeCup: true,
    seed: 703,
  });
  addLivingShopActor({
    id: 'term_retribusi',
    name: 'Petugas Pos Retribusi',
    role: 'wave',
    x: terminalCenter.x - 5.4,
    z: terminalCenter.z + 6.4,
    yaw: Math.PI * 0.45,
    greeting: 'Masuk pelan-pelan Kang, banyak bus besar parkir di dalam!',
    shirt: '#235a9c',
    pants: '#1d2432',
    vestAccent: '#f2c14e',
    hatColor: '#153d73',
    seed: 704,
  });
  addLivingShopActor({
    id: 'term_pass_sit1',
    name: 'Penumpang Bus',
    role: 'sit',
    x: terminalCenter.x - 4.6,
    z: terminalCenter.z - 5.5,
    yaw: 0,
    greeting: 'Lagi nunggu Bus AKAP Biru berangkat ke kota sebelah.',
    shirt: '#3b7d64',
    pants: '#283040',
    hasBackpack: true,
    seed: 705,
  });
  addLivingShopActor({
    id: 'term_pass_sit2',
    name: 'Penumpang Bus',
    role: 'sit',
    x: terminalCenter.x + 6.8,
    z: terminalCenter.z - 5.5,
    yaw: 0,
    greeting: 'Enak sekarang Terminal Sinarjaya luas dan teduh ya Kang!',
    shirt: '#8c4e75',
    pants: '#282d38',
    hasLongHair: true,
    seed: 706,
  });
  addLivingShopActor({
    id: 'term_pass_walk1',
    name: 'Penumpang Koper',
    role: 'pace',
    x: terminalCenter.x - 3.4,
    z: terminalCenter.z - 4.0,
    yaw: Math.PI / 2,
    patrolEndX: terminalCenter.x + 2.4,
    patrolEndZ: terminalCenter.z - 4.0,
    greeting: 'Permisi Kang, mau cari bus Patas jurusan Selatan!',
    shirt: '#3c6896',
    pants: '#242b38',
    hasBriefcase: true,
    seed: 707,
  });
  addLivingShopActor({
    id: 'term_pass_walk2',
    name: 'Penumpang Ransel',
    role: 'pace',
    x: terminalCenter.x + 1.4,
    z: terminalCenter.z + 3.4,
    yaw: Math.PI / 2,
    patrolEndX: terminalCenter.x + 5.2,
    patrolEndZ: terminalCenter.z + 3.4,
    greeting: 'Baru turun bus nih Kang, rame banget terminal hari ini.',
    shirt: '#c45b43',
    pants: '#2a2e38',
    hasBackpack: true,
    hasLongHair: true,
    seed: 708,
  });
  // Extra bustling Terminal Bus Sinarjaya crowd (+7 live people -> 15 total at Terminal!)
  addLivingShopActor({
    id: 'term_pass_sit3',
    name: 'Penumpang Tunggu',
    role: 'sit',
    x: terminalCenter.x + 0.6,
    z: terminalCenter.z - 5.5,
    yaw: 0,
    greeting: 'Bus Patas jurusan kota sebelah bentar lagi berangkat.',
    shirt: '#4c759e',
    pants: '#252c3a',
    hasBriefcase: true,
    seed: 731,
  });
  addLivingShopActor({
    id: 'term_pass_sit4',
    name: 'Penumpang Ibu',
    role: 'sit',
    x: terminalCenter.x + 1.65,
    z: terminalCenter.z - 5.5,
    yaw: 0,
    greeting: 'Nunggu di peron adem banget, gak kena panas.',
    shirt: '#d1784b',
    pants: '#2d2834',
    hasLongHair: true,
    hasBasket: true,
    seed: 732,
  });
  addLivingShopActor({
    id: 'term_asongan',
    name: 'Pedagang Asongan Terminal',
    role: 'pace',
    x: terminalCenter.x - 4.4,
    z: terminalCenter.z + 3.5,
    yaw: Math.PI / 2,
    patrolEndX: terminalCenter.x + 0.5,
    patrolEndZ: terminalCenter.z + 3.5,
    greeting: 'Mizone, kacang, tahu sumedang! Buat bekal di bus Kang!',
    shirt: '#d98a2b',
    pants: '#2b303c',
    hatColor: '#233245',
    hasBasket: true,
    seed: 733,
  });
  addLivingShopActor({
    id: 'term_boarding1',
    name: 'Penumpang Naik Bus Biru',
    role: 'pace',
    x: terminalCenter.x - 5.0,
    z: terminalCenter.z - 3.6,
    yaw: 0,
    patrolEndX: terminalCenter.x - 4.6,
    patrolEndZ: terminalCenter.z - 1.3,
    greeting: 'Permisi Kang, mau naik Bus AKAP Biru dulu!',
    shirt: '#2b7a5e',
    pants: '#232a36',
    hasBackpack: true,
    seed: 734,
  });
  addLivingShopActor({
    id: 'term_boarding2',
    name: 'Penumpang Naik Bus Merah',
    role: 'pace',
    x: terminalCenter.x + 0.2,
    z: terminalCenter.z - 3.6,
    yaw: 0,
    patrolEndX: terminalCenter.x + 0.4,
    patrolEndZ: terminalCenter.z - 1.4,
    greeting: 'Tiketnya udah siap, tinggal naik bus!',
    shirt: '#8c5385',
    pants: '#262b38',
    hasLongHair: true,
    hasBriefcase: true,
    seed: 735,
  });
  addLivingShopActor({
    id: 'term_driver_emerald',
    name: 'Sopir Bus Pariwisata',
    role: 'wave',
    x: terminalCenter.x + 5.6,
    z: terminalCenter.z - 2.2,
    yaw: 0,
    greeting: 'Lagi cek mesin Bus Hijau sebelum jalan nih Kang!',
    shirt: '#1d6e52',
    pants: '#1f2633',
    hatColor: '#1a2230',
    seed: 736,
  });
  addLivingShopActor({
    id: 'term_ojol_standby',
    name: 'Rekan Ojol Terminal',
    role: 'wave',
    x: terminalCenter.x - 2.8,
    z: terminalCenter.z + 7.2,
    yaw: 0.3,
    greeting: 'Gacor di sini Kang, penumpang turun bus terus!',
    shirt: '#2ea853',
    pants: '#222a36',
    vestAccent: '#f2c14e',
    hatColor: '#1f7a3d',
    seed: 737,
  });

  // A2. LAHAN PARKIR & POOL TERMINAL BARAT LIVE CREW (6 animated NPCs facing EAST +X straight into ISO camera!)
  addLivingShopActor({
    id: 'tpark_tukang_parkir',
    name: 'Juru Parkir Terminal',
    role: 'wave',
    x: -71.3,
    z: termParkCenter.z - 5.4,
    yaw: Math.PI / 2,
    greeting: 'Terus... terus... parkir terminal aman di sini Kang!',
    shirt: '#233b5c',
    pants: '#222936',
    vestAccent: '#f28c28',
    hatColor: '#1b355c',
    seed: 741,
  });
  addLivingShopActor({
    id: 'tpark_driver1',
    name: 'Pengemudi Mobil Parkir',
    role: 'pace',
    x: -71.4,
    z: termParkCenter.z - 2.6,
    yaw: 0,
    patrolEndX: -71.4,
    patrolEndZ: termParkCenter.z + 1.4,
    greeting: 'Lagi jemput keluarga yang turun di Terminal Sinarjaya.',
    shirt: '#547396',
    pants: '#252c38',
    seed: 742,
  });
  addLivingShopActor({
    id: 'tpark_wait1',
    name: 'Penunggu Jemputan',
    role: 'wave',
    x: -71.5,
    z: termParkCenter.z + 2.6,
    yaw: Math.PI / 2,
    greeting: 'Enak banget ada gazebo parkir seberang Jl. Lingkar Barat.',
    shirt: '#b85b48',
    pants: '#2c303c',
    hasLongHair: true,
    seed: 743,
  });
  addLivingShopActor({
    id: 'tpark_wait2',
    name: 'Penumpang Istirahat',
    role: 'browse',
    x: -71.5,
    z: termParkCenter.z + 4.1,
    yaw: Math.PI / 2,
    greeting: 'Lagi ngopi bentar sambil nunggu bus cadangan.',
    shirt: '#3b7562',
    pants: '#262b38',
    hasCoffeeCup: true,
    seed: 744,
  });
  addLivingShopActor({
    id: 'tpark_bus_crew',
    name: 'Kru Pool Bus',
    role: 'wave',
    x: -71.6,
    z: termParkCenter.z + 5.6,
    yaw: Math.PI / 2,
    greeting: 'Cek ban bus cadangan buat shift sore nanti.',
    shirt: '#1d4f8a',
    pants: '#202633',
    hatColor: '#f2be42',
    seed: 745,
  });
  addLivingShopActor({
    id: 'tpark_walker',
    name: 'Warga Parkir',
    role: 'pace',
    x: -71.2,
    z: termParkCenter.z + 6.4,
    yaw: Math.PI,
    patrolEndX: -71.2,
    patrolEndZ: termParkCenter.z + 2.8,
    greeting: 'Rame banget parkir barat terminal hari ini!',
    shirt: '#8a5d3b',
    pants: '#262c38',
    hasBackpack: true,
    seed: 746,
  });

  // B. TB. SINAR BANGUNAN (TOKO MATERIAL BESAR) LIVE CREW (6 animated workers, kuli & buyers!)
  addLivingShopActor({
    id: 'mat_mandor',
    name: 'Mandor TB. Sinar Bangunan',
    role: 'wave',
    x: materialCenter.x - 1.8,
    z: materialCenter.z - 1.9,
    yaw: 0,
    greeting: 'Cari semen, cat, atau kunci tambal darurat Kang? Parkir sini aja!',
    shirt: '#7a3324',
    pants: '#2b2d36',
    vestAccent: '#f28c28',
    hatColor: '#f2c14e',
    seed: 711,
  });
  addLivingShopActor({
    id: 'mat_kuli_pasir',
    name: 'Kuli Pasir Material',
    role: 'shovel',
    x: materialCenter.x - 3.3,
    z: materialCenter.z + 1.9,
    yaw: -2.2,
    greeting: 'Lagi ngayak pasir cor buat truk Colt Diesel nih Kang!',
    shirt: '#4f5d6b',
    pants: '#36312c',
    vestAccent: '#e89b3c',
    hatColor: '#d9534f',
    hasBroom: true,
    seed: 712,
  });
  addLivingShopActor({
    id: 'mat_kuli_semen',
    name: 'Kuli Angkut Semen',
    role: 'carry',
    x: materialCenter.x + 4.2,
    z: materialCenter.z - 1.5,
    yaw: 0,
    patrolEndX: materialCenter.x + 4.0,
    patrolEndZ: materialCenter.z + 1.4,
    greeting: 'Hati-hati Kang, lagi muat sak semen ke truk Engkel!',
    shirt: '#546b5c',
    pants: '#2b2d35',
    vestAccent: '#f2c14e',
    hatColor: '#f2b84b',
    hasCrate: true,
    seed: 713,
  });
  addLivingShopActor({
    id: 'mat_sopir',
    name: 'Sopir Truk Colt Diesel',
    role: 'wave',
    x: materialCenter.x + 2.9,
    z: materialCenter.z + 4.2,
    yaw: -Math.PI * 0.4,
    greeting: 'Siap kirim pasir ke proyek kota nih Kang, gass!',
    shirt: '#2a5a82',
    pants: '#222836',
    hatColor: '#252c38',
    seed: 714,
  });
  addLivingShopActor({
    id: 'mat_buyer1',
    name: 'Pembeli Cat & Pipa',
    role: 'browse',
    x: materialCenter.x - 6.2,
    z: materialCenter.z - 1.85,
    yaw: Math.PI,
    greeting: 'Lagi pilih cat tembok sama pipa PVC buat renovasi rumah.',
    shirt: '#2e7054',
    pants: '#2a303d',
    seed: 715,
  });
  addLivingShopActor({
    id: 'mat_buyer2',
    name: 'Tukang Borongan',
    role: 'browse',
    x: materialCenter.x + 0.6,
    z: materialCenter.z - 1.85,
    yaw: Math.PI,
    greeting: 'Komplit banget nih di TB. Sinar Bangunan, semua barang proyek ada.',
    shirt: '#8f5d32',
    pants: '#2e2b29',
    hatColor: '#424752',
    seed: 716,
  });
  // Extra bustling TB. Sinar Bangunan crew (+6 live workers & buyers -> 12 total!)
  addLivingShopActor({
    id: 'mat_kasir',
    name: 'Kasir TB. Sinar Bangunan',
    role: 'wave',
    x: materialCenter.x - 3.8,
    z: materialCenter.z - 2.1,
    yaw: 0,
    greeting: 'Nota proyek & perkakas darurat langsung bayar di sini ya Kang!',
    shirt: '#c95b3c',
    pants: '#262c38',
    hasLongHair: true,
    seed: 751,
  });
  addLivingShopActor({
    id: 'mat_kuli_bata',
    name: 'Kuli Angkut Bata',
    role: 'carry',
    x: materialCenter.x - 2.3,
    z: materialCenter.z + 5.8,
    yaw: Math.PI / 2,
    patrolEndX: materialCenter.x - 2.2,
    patrolEndZ: materialCenter.z + 2.3,
    greeting: 'Lagi susun bata merah sama pasir buat kiriman siang!',
    shirt: '#6b4d38',
    pants: '#2e2b28',
    vestAccent: '#f28c28',
    hatColor: '#e8a82e',
    hasCrate: true,
    seed: 752,
  });
  addLivingShopActor({
    id: 'mat_kuli_batu',
    name: 'Kuli Batu Split',
    role: 'shovel',
    x: materialCenter.x - 5.2,
    z: materialCenter.z + 1.8,
    yaw: -2.8,
    greeting: 'Batu split sama pasir cor baru turun satu truk tadi pagi.',
    shirt: '#47596b',
    pants: '#2e2c2a',
    vestAccent: '#f2c14e',
    hasBroom: true,
    seed: 753,
  });
  addLivingShopActor({
    id: 'mat_sopir_engkel',
    name: 'Sopir Truk Engkel',
    role: 'wave',
    x: materialCenter.x + 8.3,
    z: materialCenter.z + 3.4,
    yaw: -Math.PI / 2,
    greeting: 'Bentar lagi truk Engkel berangkat bawa semen & besi beton!',
    shirt: '#236875',
    pants: '#202633',
    hatColor: '#222a36',
    seed: 754,
  });
  addLivingShopActor({
    id: 'mat_buyer3',
    name: 'Pemborong Pickup',
    role: 'browse',
    x: materialCenter.x + 4.8,
    z: materialCenter.z - 0.1,
    yaw: Math.PI / 2,
    greeting: 'Muat cat tembok sama paralon ke Pickup L300 dulu.',
    shirt: '#3b6b8c',
    pants: '#252c38',
    hatColor: '#363b47',
    seed: 755,
  });
  addLivingShopActor({
    id: 'mat_buyer4',
    name: 'Warga Beli Perkakas',
    role: 'pace',
    x: materialCenter.x - 7.8,
    z: materialCenter.z + 0.5,
    yaw: Math.PI / 2,
    patrolEndX: materialCenter.x - 4.4,
    patrolEndZ: materialCenter.z + 0.5,
    greeting: 'Beli kuas, cat, sama semen instan di TB. Sinar Bangunan.',
    shirt: '#7a4b68',
    pants: '#282e3b',
    hasBasket: true,
    seed: 756,
  });

  // B2. SINARMART GROSIR 24J (NORTH SHOWCASE BOULEVARD — 100% OPEN TO ISOMETRIC CAMERA, 8 animated NPCs!)
  addLivingShopActor({
    id: 'grosir_satpam',
    name: 'Satpam Sinarmart Grosir',
    role: 'wave',
    x: grosirCenter.x - 2.9,
    z: grosirCenter.z + 0.45,
    yaw: 0,
    greeting: 'Selamat datang di Sinarmart Grosir 24J! Parkir luas & aman.',
    shirt: '#1c3e75',
    pants: '#1a2230',
    hatColor: '#152e59',
    seed: 761,
  });
  addLivingShopActor({
    id: 'grosir_kasir',
    name: 'Kasir Sinarmart Grosir',
    role: 'wave',
    x: grosirCenter.x + 2.8,
    z: grosirCenter.z + 0.45,
    yaw: 0,
    greeting: 'Promo minuman dingin & paket grosir 24 jam Kang!',
    shirt: '#184b96',
    pants: '#1e2536',
    vestAccent: '#f2bd3a',
    hasLongHair: true,
    seed: 762,
  });
  addLivingShopActor({
    id: 'grosir_shopper1',
    name: 'Pembeli Grosir 1',
    role: 'pace',
    x: grosirCenter.x - 4.4,
    z: grosirCenter.z + 2.1,
    yaw: Math.PI / 2,
    patrolEndX: grosirCenter.x - 0.8,
    patrolEndZ: grosirCenter.z + 1.2,
    greeting: 'Belanja bulanan di Sinarmart Grosir praktis, parkirnya gede!',
    shirt: '#c45447',
    pants: '#282e3b',
    hasLongHair: true,
    hasBasket: true,
    seed: 763,
  });
  addLivingShopActor({
    id: 'grosir_shopper2',
    name: 'Pembeli Grosir 2',
    role: 'pace',
    x: grosirCenter.x + 4.2,
    z: grosirCenter.z + 2.2,
    yaw: -Math.PI / 2,
    patrolEndX: grosirCenter.x + 1.1,
    patrolEndZ: grosirCenter.z + 1.1,
    greeting: 'Borong air mineral sama roti buat stok rumah.',
    shirt: '#2e7858',
    pants: '#242b38',
    hasBasket: true,
    seed: 764,
  });
  addLivingShopActor({
    id: 'grosir_atm_user',
    name: 'Nasabah ATM 24J',
    role: 'browse',
    x: grosirCenter.x - 9.8,
    z: grosirCenter.z - 0.4,
    yaw: Math.PI,
    greeting: 'Enak ada ATM 24 jam di sebelah Sinarmart Grosir.',
    shirt: '#4a6b8f',
    pants: '#252c38',
    seed: 765,
  });
  addLivingShopActor({
    id: 'grosir_promo_buyer',
    name: 'Pembeli Promo Minuman',
    role: 'browse',
    x: grosirCenter.x - 4.5,
    z: grosirCenter.z + 0.55,
    yaw: Math.PI,
    greeting: 'Lagi liat promo minuman dingin di rak depan.',
    shirt: '#9c5a38',
    pants: '#282d38',
    hasLongHair: true,
    seed: 766,
  });
  addLivingShopActor({
    id: 'grosir_parkir',
    name: 'Juru Parkir Grosir',
    role: 'wave',
    x: grosirCenter.x + 9.4,
    z: grosirCenter.z - 0.4,
    yaw: 0,
    greeting: 'Parkir motor & mobil rapi di sebelah sini ya Kang!',
    shirt: '#233b5c',
    pants: '#1e2536',
    vestAccent: '#f28c28',
    hatColor: '#1b355c',
    seed: 767,
  });
  addLivingShopActor({
    id: 'grosir_loader',
    name: 'Karyawan Stok Grosir',
    role: 'carry',
    x: grosirCenter.x + 6.4,
    z: grosirCenter.z + 0.35,
    yaw: -Math.PI / 2,
    patrolEndX: grosirCenter.x + 4.0,
    patrolEndZ: grosirCenter.z + 0.35,
    greeting: 'Restok kardus minuman ke rak grosir!',
    shirt: '#184b96',
    pants: '#1f2634',
    hasCrate: true,
    seed: 768,
  });

  // B3. WEST REST AREA & NORTH PASAR PAGI LIVE CROWD (8 animated NPCs facing directly into ISO camera!)
  addLivingShopActor({
    id: 'rest_kios',
    name: 'Penjual Kopi Rest Area',
    role: 'wave',
    x: -71.5,
    z: restBaratCenter.z,
    yaw: Math.PI / 2,
    greeting: 'Ngopi hangat dulu Kang di Rest Area & Kuliner Barat!',
    shirt: '#266341',
    pants: '#282e3b',
    hasCoffeeCup: true,
    hasLongHair: true,
    seed: 771,
  });
  addLivingShopActor({
    id: 'rest_driver1',
    name: 'Sopir Truk Istirahat',
    role: 'wave',
    x: -71.4,
    z: restBaratCenter.z - 3.6,
    yaw: Math.PI / 2,
    greeting: 'Baru istirahat abis kirim logistik lewat Jl. Lingkar Barat.',
    shirt: '#a86b28',
    pants: '#232a36',
    hatColor: '#252c38',
    seed: 772,
  });
  addLivingShopActor({
    id: 'rest_driver2',
    name: 'Sopir Truk Box',
    role: 'browse',
    x: -71.4,
    z: restBaratCenter.z + 3.6,
    yaw: Math.PI / 2,
    greeting: 'Cek muatan truk dulu sambil ngopi di Rest Area Barat.',
    shirt: '#266f7a',
    pants: '#242b38',
    seed: 773,
  });
  addLivingShopActor({
    id: 'rest_parkir',
    name: 'Petugas Parkir Rest Area',
    role: 'pace',
    x: -71.2,
    z: restBaratCenter.z - 2.0,
    yaw: 0,
    patrolEndX: -71.2,
    patrolEndZ: restBaratCenter.z + 2.0,
    greeting: 'Parkiran Rest Area Barat aman terkendali Kang!',
    shirt: '#1e3c6b',
    pants: '#1e2536',
    vestAccent: '#f28c28',
    seed: 774,
  });
  addLivingShopActor({
    id: 'pasar_utara_seller1',
    name: 'Pedagang Pasar Pagi 1',
    role: 'wave',
    x: pasarUtaraCenter.x - 6.8,
    z: pasarUtaraCenter.z - 0.85,
    yaw: 0,
    greeting: 'Sayur segar & buah Bukit Cemara masih seger-seger!',
    shirt: '#b84b36',
    pants: '#2c303c',
    hasLongHair: true,
    seed: 775,
  });
  addLivingShopActor({
    id: 'pasar_utara_seller2',
    name: 'Pedagang Pasar Pagi 2',
    role: 'wave',
    x: pasarUtaraCenter.x,
    z: pasarUtaraCenter.z - 0.85,
    yaw: 0,
    greeting: 'Mampir Kang, jajanan pasar hangat baru mateng!',
    shirt: '#276b4c',
    pants: '#252c38',
    seed: 776,
  });
  addLivingShopActor({
    id: 'pasar_utara_buyer1',
    name: 'Pembeli Pasar Pagi 1',
    role: 'pace',
    x: pasarUtaraCenter.x - 4.2,
    z: pasarUtaraCenter.z + 0.5,
    yaw: Math.PI / 2,
    patrolEndX: pasarUtaraCenter.x + 3.8,
    patrolEndZ: pasarUtaraCenter.z + 0.5,
    greeting: 'Rame banget Pasar Pagi Bukit Cemara!',
    shirt: '#8c5385',
    pants: '#282d38',
    hasBasket: true,
    hasLongHair: true,
    seed: 777,
  });
  addLivingShopActor({
    id: 'pasar_utara_buyer2',
    name: 'Pembeli Pasar Pagi 2',
    role: 'browse',
    x: pasarUtaraCenter.x + 6.8,
    z: pasarUtaraCenter.z - 0.4,
    yaw: Math.PI,
    greeting: 'Pilih jajanan dulu buat sarapan keluarga.',
    shirt: '#3b6b94',
    pants: '#252c38',
    hasBasket: true,
    seed: 778,
  });

  // B4. WEST & EAST PERIMETER LOADING/PARKING CREW (6 animated workers & residents!)
  const westDock1Pt = { x: -71.5, z: gridToWorld(0, 27.0).z };
  addLivingShopActor({
    id: 'west_dock_worker1',
    name: 'Petugas Bongkar Muat Barat',
    role: 'wave',
    x: westDock1Pt.x,
    z: westDock1Pt.z,
    yaw: Math.PI / 2,
    greeting: 'Lagi bongkar paket logistik di Jl. Lingkar Barat!',
    shirt: '#2b5485',
    pants: '#202633',
    vestAccent: '#f2c14e',
    hasCrate: true,
    seed: 781,
  });
  const westDock2Pt = { x: -71.5, z: gridToWorld(0, 46.5).z };
  addLivingShopActor({
    id: 'west_dock_worker2',
    name: 'Sopir Truk Logistik Barat',
    role: 'wave',
    x: westDock2Pt.x,
    z: westDock2Pt.z,
    yaw: Math.PI / 2,
    greeting: 'Banyak truk parkir antre bongkar barang di sini Kang.',
    shirt: '#8f5d32',
    pants: '#242b38',
    hatColor: '#252c38',
    seed: 782,
  });
  const westDock3Pt = { x: -71.5, z: gridToWorld(0, 66.2).z };
  addLivingShopActor({
    id: 'west_dock_worker3',
    name: 'Kurir Gudang Ekspedisi',
    role: 'browse',
    x: westDock3Pt.x,
    z: westDock3Pt.z,
    yaw: Math.PI / 2,
    greeting: 'Paket-paket gudang barat udah siap disortir!',
    shirt: '#1d4f8a',
    pants: '#202633',
    vestAccent: '#f28c28',
    seed: 783,
  });
  const eastPark1Pt = { x: 71.5, z: gridToWorld(0, 27.5).z };
  addLivingShopActor({
    id: 'east_park_res1',
    name: 'Warga Parkir Timur',
    role: 'wave',
    x: eastPark1Pt.x,
    z: eastPark1Pt.z,
    yaw: -Math.PI / 2,
    greeting: 'Enak sekarang pinggir Gang Timur ada tempat parkir rapi!',
    shirt: '#3b7d64',
    pants: '#282e3b',
    seed: 784,
  });
  const eastPark2Pt = { x: 71.5, z: gridToWorld(0, 50.0).z };
  addLivingShopActor({
    id: 'east_park_res2',
    name: 'Penjaga Parkir Warga',
    role: 'wave',
    x: eastPark2Pt.x,
    z: eastPark2Pt.z,
    yaw: -Math.PI / 2,
    greeting: 'Santai sore di parkiran warga Gang Timur Kang!',
    shirt: '#b85b48',
    pants: '#2a2e38',
    hasCoffeeCup: true,
    seed: 785,
  });
  const eastPark3Pt = { x: 71.5, z: gridToWorld(0, 76.5).z };
  addLivingShopActor({
    id: 'east_park_res3',
    name: 'Pekerja Logistik Timur',
    role: 'browse',
    x: eastPark3Pt.x,
    z: eastPark3Pt.z,
    yaw: -Math.PI / 2,
    greeting: 'Lagi siapin mobil barang di ujung selatan timur.',
    shirt: '#4c6b8f',
    pants: '#242b38',
    hatColor: '#f2c14e',
    seed: 786,
  });

  // C. CITYWIDE LIVING STOREFRONTS (8 clerks, pharmacists, baristas & shoppers so shops feel alive!)
  addLivingShopActor({
    id: 'shop_mini1_clerk',
    name: 'Kasir Sinarmart 24J',
    role: 'wave',
    x: mini1Pos.x - 1.9,
    z: mini1Pos.z - 1.2,
    yaw: -Math.PI / 2,
    greeting: 'Selamat datang di Sinarmart 24J! Minuman dingin & roti ready Kang.',
    shirt: '#1c4d96',
    pants: '#1e2536',
    vestAccent: '#f2b84b',
    hasLongHair: true,
    seed: 721,
  });
  addLivingShopActor({
    id: 'shop_mini1_buyer',
    name: 'Pembeli Sinarmart',
    role: 'pace',
    x: mini1Pos.x - 3.6,
    z: mini1Pos.z - 0.8,
    yaw: 0,
    patrolEndX: mini1Pos.x - 3.6,
    patrolEndZ: mini1Pos.z + 1.4,
    greeting: 'Beli minum dingin dulu, panas banget jalanan siang ini.',
    shirt: '#c45b43',
    pants: '#252c38',
    hasBasket: true,
    seed: 722,
  });
  addLivingShopActor({
    id: 'shop_mini2_clerk',
    name: 'Kasir Sinarmart Barat',
    role: 'wave',
    x: mini2Pos.x + 1.2,
    z: mini2Pos.z - 1.9,
    yaw: Math.PI,
    greeting: 'Buka 24 jam Kang, silakan mampir belanja!',
    shirt: '#b8322a',
    pants: '#1e2536',
    vestAccent: '#f2c14e',
    seed: 723,
  });
  addLivingShopActor({
    id: 'shop_clinic_nurse',
    name: 'Apoteker Klinik 24J',
    role: 'wave',
    x: clinicPos.x + 2.8,
    z: clinicPos.z + 1.2,
    yaw: Math.PI / 2,
    greeting: 'Jaga kesehatan Kang! Ada vitamin & tolak angin 24 jam di sini.',
    shirt: '#eef4f7',
    pants: '#264f47',
    vestAccent: '#2ab37a',
    hasLongHair: true,
    seed: 724,
  });
  addLivingShopActor({
    id: 'shop_mosque_jamaah',
    name: 'Pengurus Masjid Agung',
    role: 'wave',
    x: mushola1Pos.x - 3.4,
    z: mushola1Pos.z + 1.5,
    yaw: -Math.PI / 2,
    greeting: 'Silakan rehat sejenak di serambi Masjid Agung ya Kang.',
    shirt: '#eef2eb',
    pants: '#26332c',
    hatColor: '#1a1c24',
    seed: 725,
  });
  const kafeKencanaPt = gridToWorld(57.2, 41.2);
  addLivingShopActor({
    id: 'shop_kafe_barista',
    name: 'Barista Kafe Kencana',
    role: 'wave',
    x: kafeKencanaPt.x,
    z: kafeKencanaPt.z,
    yaw: -Math.PI / 2,
    greeting: 'Kopi susu gula aren baru diseduh nih Kang, orderan lancar!',
    shirt: '#4f3526',
    pants: '#232833',
    vestAccent: '#d9913b',
    hasCoffeeCup: true,
    seed: 726,
  });
  const tokoRotiPt = gridToWorld(50.4, 62.6);
  addLivingShopActor({
    id: 'shop_roti_clerk',
    name: 'Penjual Toko Roti Klasik',
    role: 'wave',
    x: tokoRotiPt.x,
    z: tokoRotiPt.z,
    yaw: Math.PI / 2,
    greeting: 'Roti hangat baru keluar oven nih, harumnya sampai jalan raya!',
    shirt: '#c96f2e',
    pants: '#2b2d38',
    hatColor: '#f5f0e4',
    hasLongHair: true,
    seed: 727,
  });
  const distroPt = gridToWorld(57.2, 29.8);
  addLivingShopActor({
    id: 'shop_distro_staff',
    name: 'Penjaga Distro Kencana',
    role: 'browse',
    x: distroPt.x,
    z: distroPt.z,
    yaw: -Math.PI / 2,
    greeting: 'Banyak paket kaus distro siap kirim hari ini Kang!',
    shirt: '#2a4a73',
    pants: '#1f2430',
    hatColor: '#d9534f',
    seed: 728,
  });
  // Extra citywide shop, clinic, school, warung, market & GOR crowd (+11 live people!)
  addLivingShopActor({
    id: 'shop_mini2_buyer',
    name: 'Pembeli Sinarmart Barat',
    role: 'pace',
    x: mini2Pos.x - 1.6,
    z: mini2Pos.z - 2.6,
    yaw: Math.PI / 2,
    patrolEndX: mini2Pos.x + 1.4,
    patrolEndZ: mini2Pos.z - 2.6,
    greeting: 'Habis beli minum dingin di Sinarmart Barat.',
    shirt: '#d47432',
    pants: '#282e3b',
    hasBasket: true,
    seed: 791,
  });
  addLivingShopActor({
    id: 'shop_clinic_visitor',
    name: 'Pengunjung Klinik 24J',
    role: 'pace',
    x: clinicPos.x + 3.6,
    z: clinicPos.z - 1.4,
    yaw: 0,
    patrolEndX: clinicPos.x + 3.6,
    patrolEndZ: clinicPos.z + 1.4,
    greeting: 'Beli vitamin di Klinik 24J biar fit terus.',
    shirt: '#4c759e',
    pants: '#252c38',
    hasLongHair: true,
    seed: 792,
  });
  addLivingShopActor({
    id: 'school_student1',
    name: 'Siswa Sekolah Negeri 1',
    role: 'wave',
    x: schoolBay.x - 2.2,
    z: schoolBay.z - 1.0,
    yaw: 0,
    greeting: 'Pagi Kang kurir! Semangat nariknya!',
    shirt: '#f0f4fa',
    pants: '#233b6e',
    hasBackpack: true,
    seed: 793,
  });
  addLivingShopActor({
    id: 'school_student2',
    name: 'Siswa Sekolah Negeri 2',
    role: 'pace',
    x: schoolBay.x + 1.2,
    z: schoolBay.z - 0.8,
    yaw: Math.PI / 2,
    patrolEndX: schoolBay.x + 3.6,
    patrolEndZ: schoolBay.z - 0.8,
    greeting: 'Nunggu jemputan ojek di gerbang sekolah nih!',
    shirt: '#f0f4fa',
    pants: '#233b6e',
    hasBackpack: true,
    hasLongHair: true,
    seed: 794,
  });
  addLivingShopActor({
    id: 'warung_patron1',
    name: 'Pelanggan Warung Bu Tati',
    role: 'wave',
    x: warungBay.x - 2.0,
    z: warungBay.z - 1.1,
    yaw: 0.3,
    greeting: 'Nasi rames Bu Tati juaranya di Pasar Selatan Kang!',
    shirt: '#3b7562',
    pants: '#282e3b',
    hasCoffeeCup: true,
    seed: 795,
  });
  addLivingShopActor({
    id: 'warung_patron2',
    name: 'Pembeli Warung Bu Tati',
    role: 'browse',
    x: warungBay.x + 2.1,
    z: warungBay.z - 1.0,
    yaw: -0.3,
    greeting: 'Lagi bungkus nasi buat makan siang di kantor.',
    shirt: '#b84b36',
    pants: '#262b38',
    hasLongHair: true,
    seed: 796,
  });
  addLivingShopActor({
    id: 'pasar_induk_porter',
    name: 'Kuli Pasar Induk',
    role: 'carry',
    x: -71.5,
    z: pasarIndukPos.z - 2.4,
    yaw: 0,
    patrolEndX: -71.5,
    patrolEndZ: pasarIndukPos.z + 2.4,
    greeting: 'Sayur & buah segar baru turun di Pasar Induk Sinar!',
    shirt: '#2b7858',
    pants: '#262c38',
    hatColor: '#f2c14e',
    hasCrate: true,
    seed: 797,
  });
  addLivingShopActor({
    id: 'pasar_induk_seller',
    name: 'Pedagang Pasar Induk',
    role: 'wave',
    x: -71.6,
    z: pasarIndukPos.z + 0.6,
    yaw: Math.PI / 2,
    greeting: 'Buah & sayur segar grosiran langsung dari Pasar Induk!',
    shirt: '#c45b43',
    pants: '#2a2e38',
    hasLongHair: true,
    seed: 802,
  });
  addLivingShopActor({
    id: 'pasar_induk_buyer',
    name: 'Pembeli Pasar Induk',
    role: 'browse',
    x: -71.3,
    z: pasarIndukPos.z - 3.6,
    yaw: -Math.PI / 2,
    greeting: 'Borong buah buat warung di Pasar Induk Sinar.',
    shirt: '#4c759e',
    pants: '#252c38',
    hasBasket: true,
    seed: 803,
  });
  addLivingShopActor({
    id: 'gor_visitor1',
    name: 'Pengunjung GOR Sinarjaya',
    role: 'pace',
    x: gorPos.x - 2.2,
    z: gorPos.z + 3.2,
    yaw: Math.PI / 2,
    patrolEndX: gorPos.x + 2.4,
    patrolEndZ: gorPos.z + 3.2,
    greeting: 'Habis main badminton di GOR Sinarjaya, seger!',
    shirt: '#2f8fd4',
    pants: '#1f2533',
    hasBackpack: true,
    seed: 798,
  });
  addLivingShopActor({
    id: 'shop_barber_staff',
    name: 'Barber Kota Utara',
    role: 'wave',
    x: gridToWorld(40.5, 4.4).x,
    z: gridToWorld(40.5, 4.4).z,
    yaw: 0,
    greeting: 'Cukur rapi biar makin ganteng narik ojol Kang!',
    shirt: '#233245',
    pants: '#1e2536',
    vestAccent: '#d9534f',
    seed: 799,
  });
  addLivingShopActor({
    id: 'shop_laundry_staff',
    name: 'Penjaga Laundry Barat',
    role: 'wave',
    x: gridToWorld(10.4, 20.0).x,
    z: gridToWorld(10.4, 20.0).z,
    yaw: Math.PI / 2,
    greeting: 'Laundry kilat wangi seharian di Arteri Barat!',
    shirt: '#4b6c94',
    pants: '#252c38',
    hasLongHair: true,
    seed: 800,
  });
  addLivingShopActor({
    id: 'shop_agen_paket',
    name: 'Petugas Agen Paket',
    role: 'wave',
    x: gridToWorld(20.0, 64.4).x,
    z: gridToWorld(20.0, 64.4).z,
    yaw: 0,
    greeting: 'Banyak paket kiriman siap dijemput dari Agen Kaliwangi!',
    shirt: '#1e5b7a',
    pants: '#202633',
    hasCrate: true,
    seed: 801,
  });

  const updateLivingShopActors = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    currentHour = 12,
    isWeekend = false
  ) => {
    const nightQuietCutoff = isWeekend ? 21.75 : 20.5;
    const isQuietNight = currentHour >= nightQuietCutoff;
    for (const actor of livingShopActors) {
      if (!actor.rig.root.parent?.visible) continue;
      const r = actor.rig;
      const is24hSpot =
        actor.id.startsWith('term_') ||
        actor.id.startsWith('klinik_') ||
        actor.id.startsWith('mini_') ||
        actor.id.startsWith('grosir_') ||
        actor.id.includes('kasir') ||
        actor.id.includes('satpam');
      if (isQuietNight && !is24hSpot) {
        r.root.visible = false;
        continue;
      }
      r.root.visible = true;
      const pos = r.root.position;
      const dist = Math.hypot(playerX - pos.x, playerZ - pos.z);
      const t = elapsed + actor.phase;

      if (actor.role === 'pace' || actor.role === 'carry') {
        const endX = actor.patrolEndX ?? actor.baseX + 2.5;
        const endZ = actor.patrolEndZ ?? actor.baseZ;
        const cycleSpeed = actor.role === 'carry' ? 0.24 : 0.28;
        const pingPong = 0.5 - 0.5 * Math.cos(t * cycleSpeed * Math.PI);
        const velSign = Math.sin(t * cycleSpeed * Math.PI);
        const nx = actor.baseX + (endX - actor.baseX) * pingPong;
        const nz = actor.baseZ + (endZ - actor.baseZ) * pingPong;
        pos.x = nx;
        pos.z = nz;
        const dirX = (endX - actor.baseX) * (velSign >= 0 ? 1 : -1);
        const dirZ = (endZ - actor.baseZ) * (velSign >= 0 ? 1 : -1);
        if (Math.hypot(dirX, dirZ) > 0.01) {
          r.root.rotation.y = Math.atan2(dirX, dirZ);
        }
        const stride = Math.min(1, Math.abs(velSign) * 1.8);
        const walkSwing = Math.sin(t * 7.2) * 0.52 * stride;
        r.leftLegPivot.rotation.x = walkSwing;
        r.rightLegPivot.rotation.x = -walkSwing;
        if (actor.role === 'carry') {
          r.leftArmPivot.rotation.x = -0.95;
          r.rightArmPivot.rotation.x = -0.95;
          r.torsoPivot.rotation.x = 0.08;
        } else {
          r.leftArmPivot.rotation.x = -walkSwing * 0.55;
          r.rightArmPivot.rotation.x = walkSwing * 0.55;
        }
        r.bodyPivot.position.y = Math.abs(Math.sin(t * 7.2)) * 0.045 * stride;
        r.expression.update(dt, elapsed, 0);
      } else if (actor.role === 'shovel') {
        const scoop = Math.sin(t * 3.1);
        r.torsoPivot.rotation.x = 0.18 + Math.max(0, scoop) * 0.28;
        r.rightArmPivot.rotation.x = -0.55 - scoop * 0.65;
        r.leftArmPivot.rotation.x = -0.45 - scoop * 0.45;
        r.bodyPivot.position.y = Math.abs(scoop) * 0.02;
        r.expression.update(dt, elapsed, Math.sin(t * 0.8) * 0.2);
      } else if (actor.role === 'sit') {
        let yaw = Math.sin(t * 0.65) * 0.35;
        if (dist < 8.5) {
          yaw = Math.atan2(playerX - pos.x, playerZ - pos.z) - r.root.rotation.y;
          while (yaw > Math.PI) yaw -= Math.PI * 2;
          while (yaw < -Math.PI) yaw += Math.PI * 2;
        }
        r.torsoPivot.rotation.z = Math.sin(t * 1.1) * 0.028;
        r.leftArmPivot.rotation.x = -0.32 + Math.sin(t * 1.4) * 0.05;
        r.rightArmPivot.rotation.x = -0.32 - Math.sin(t * 1.4) * 0.05;
        r.expression.update(dt, elapsed, yaw);
      } else if (actor.role === 'browse') {
        let yaw = Math.sin(t * 0.9) * 0.38;
        if (dist < 6.5) {
          yaw = Math.atan2(playerX - pos.x, playerZ - pos.z) - r.root.rotation.y;
          while (yaw > Math.PI) yaw -= Math.PI * 2;
          while (yaw < -Math.PI) yaw += Math.PI * 2;
        }
        r.rightArmPivot.rotation.x = -0.38 + Math.sin(t * 2.1) * 0.22;
        r.leftArmPivot.rotation.x = Math.sin(t * 1.4) * 0.08;
        r.torsoPivot.rotation.z = Math.sin(t * 1.1) * 0.03;
        r.bodyPivot.position.y = Math.sin(t * 2.0) * 0.012;
        r.expression.update(dt, elapsed, yaw);
      } else {
        // 'wave' — warm shopkeeper / kernet / mandor waving when player approaches!
        let yaw = Math.sin(t * 0.8) * 0.28;
        if (dist < 10.5) {
          yaw = Math.atan2(playerX - pos.x, playerZ - pos.z) - r.root.rotation.y;
          while (yaw > Math.PI) yaw -= Math.PI * 2;
          while (yaw < -Math.PI) yaw += Math.PI * 2;
        }
        const wantRightX = dist < 8.5 ? -2.05 : -0.15 + Math.sin(t * 1.9) * 0.1;
        const wantRightZ = dist < 8.5 ? Math.sin(t * 7.4) * 0.34 : -0.06;
        r.rightArmPivot.rotation.x += (wantRightX - r.rightArmPivot.rotation.x) * Math.min(1, dt * 8);
        r.rightArmPivot.rotation.z += (wantRightZ - r.rightArmPivot.rotation.z) * Math.min(1, dt * 8);
        r.leftArmPivot.rotation.x = Math.sin(t * 1.5) * 0.08;
        r.torsoPivot.rotation.z = Math.sin(t * 1.15) * 0.032;
        r.bodyPivot.position.y = Math.sin(t * 2.3) * 0.012;
        r.expression.update(dt, elapsed, yaw);
      }
    }
  };

  const homePoint: FacilitySpot = {
    id: 'home_kontrakan',
    type: 'home',
    name: 'Kontrakan RT 04',
    x: homeBay.x,
    z: homeBay.z,
    radius: 3.1,
  };
  const spbuPoint: FacilitySpot = {
    id: 'spbu_barat',
    type: 'spbu',
    name: 'SPBU Sinarjaya',
    x: spbuBay.x,
    z: spbuBay.z,
    radius: 4.2,
  };

  const facilities: FacilitySpot[] = [
    homePoint,
    spbuPoint,
    { id: 'eceran_melati', type: 'eceran', name: 'Bensin Eceran Melati', x: eceran1Pos.x - 1.5, z: eceran1Pos.z, radius: 2.8 },
    { id: 'eceran_selatan', type: 'eceran', name: 'Bensin Eceran Selatan', x: eceran2Pos.x, z: eceran2Pos.z + 1.6, radius: 2.8 },
    { id: 'warung_selatan', type: 'warung', name: 'Warung Makan Bu Tati', x: warungBay.x, z: warungBay.z, radius: 3.2 },
    { id: 'warkop_oding', type: 'warkop', name: 'Warkop Mang Oding', x: warkop1Bay.x, z: warkop1Bay.z, radius: 3.2 },
    { id: 'warkop_cemara', type: 'warkop', name: 'Pangkalan Ojol Sinar Utara', x: warkop2Bay.x, z: warkop2Bay.z, radius: 3.2 },
    { id: 'kopi_senja', type: 'warkop', name: 'Kopi Senja Outdoor', x: outdoorCafeBay.x, z: outdoorCafeBay.z, radius: 3.5 },
    { id: 'bengkel_ujang', type: 'bengkel', name: 'Bengkel Kang Ujang', x: bengkelZonePos.x, z: bengkelZonePos.z, radius: 3.1 },
    { id: 'sekolah_negeri', type: 'school', name: 'Sekolah Negeri Sinarjaya', x: schoolBay.x, z: schoolBay.z, radius: 3.5 },
    { id: 'mini_kencana', type: 'minimarket', name: 'Sinarmart Sinar 24J', x: mini1Pos.x - 2.8, z: mini1Pos.z, radius: 3.4 },
    { id: 'mini_barat', type: 'minimarket', name: 'Sinarmart Barat 24J', x: mini2Pos.x, z: mini2Pos.z - 2.8, radius: 3.4 },
    { id: 'mini_grosir', type: 'minimarket', name: 'Sinarmart Grosir 24J', x: grosirBay.x, z: grosirBay.z, radius: 4.2 },
    { id: 'rest_utara', type: 'warkop', name: 'Rest Area & Kuliner Barat', x: restUtaraBay.x, z: restUtaraBay.z, radius: 4.0 },
    { id: 'terminal_bus', type: 'terminal', name: 'Terminal Bus Sinarjaya', x: terminalBay.x, z: terminalBay.z, radius: 4.4 },
    { id: 'toko_material', type: 'material', name: 'TB. Sinar Bangunan', x: materialBay.x, z: materialBay.z, radius: 4.2 },
    { id: 'klinik_24j', type: 'clinic', name: 'Klinik & Apotek Sinar 24J', x: clinicBay.x, z: clinicBay.z, radius: 3.4 },
    { id: 'mushola_rt04', type: 'mushola', name: 'Masjid Agung Sinarjaya', x: mushola1Pos.x - 3.6, z: mushola1Pos.z, radius: 3.6 },
    { id: 'mushola_cemara', type: 'mushola', name: 'Mushola Bukit Cemara', x: mushola2Pos.x, z: mushola2Pos.z + 3.2, radius: 3.4 },
    { id: 'pos_ronda_melati', type: 'pos_ronda', name: 'Pos Ronda Kampung Melati', x: posRondaBuild.x - 2.4, z: posRondaBuild.z, radius: 3.4 },
    { id: 'taman_alun', type: 'taman', name: 'Taman Alun-Alun Balai', x: alunFountainPos.x, z: alunFountainPos.z + 3.2, radius: 3.8 },
    { id: 'taman_selatan', type: 'taman', name: 'Lapangan Basket Pasar Selatan', x: miniCourtPos.x, z: miniCourtPos.z + 3.5, radius: 3.8 },
    ...vendorFacilities,
  ];

  const shelterZones = [
    { x: warkop1Bay.x, z: warkop1Bay.z, radius: 4.2, name: 'Warkop Mang Oding' },
    { x: warkop2Bay.x, z: warkop2Bay.z, radius: 4.2, name: 'Pangkalan Ojol Cemara' },
    { x: outdoorCafeBay.x, z: outdoorCafeBay.z, radius: 4.6, name: 'Kopi Senja Outdoor' },
    { x: warungBay.x, z: warungBay.z, radius: 4.2, name: 'Warung Bu Tati' },
    { x: spbuCenter.x, z: spbuCenter.z, radius: 4.8, name: 'Kanopi SPBU Sinarjaya' },
    { x: homeBay.x, z: homeBay.z, radius: 3.6, name: 'Teras Kontrakan RT 04' },
    { x: bengkelZonePos.x, z: bengkelZonePos.z, radius: 3.8, name: 'Kanopi Bengkel Kang Ujang' },
    { x: terminalCenter.x, z: terminalCenter.z - 4.8, radius: 7.5, name: 'Kanopi Peron Terminal Bus Sinarjaya' },
    { x: materialCenter.x - 2.5, z: materialCenter.z - 2.2, radius: 5.5, name: 'Kanopi TB. Sinar Bangunan' },
    ...halteSpots.map((h) => ({ x: h.shelterX, z: h.shelterZ, radius: 3.0, name: h.name })),
  ];

  // Snap EVERY pickup & dropoff marker strictly onto a drivable curb road tile!
  const snapToRoadCurb = (gx: number, gz: number): { x: number; z: number } => {
    const rx = Math.round(gx);
    const rz = Math.round(gz);
    if (isTileRoad(rx, rz)) return gridToWorld(gx, gz);
    let bestPt: { x: number; z: number } | null = null;
    let bestD = Infinity;
    for (let r = 1; r <= 8; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const tx = rx + dx;
          const tz = rz + dz;
          if (!isTileRoad(tx, tz)) continue;
          const d = dx * dx + dz * dz;
          if (d < bestD) {
            bestD = d;
            bestPt = gridToWorld(tx, tz);
          }
        }
      }
      if (bestPt) return bestPt;
    }
    return gridToWorld(gx, gz);
  };

  // 13 Curbside Pickup Merchants matching the new clean grid!
  const rawMerchants: {
    id: string;
    name: string;
    zone: ZoneId;
    gx: number;
    gz: number;
    facingAngle: number;
    shirt: string;
    isPkl?: boolean;
    isSchool?: boolean;
  }[] = [
    { id: 'm_kencana_kopi', name: 'Kafe Kencana', zone: 'pusat', gx: 55.0, gz: 41.2, facingAngle: -Math.PI / 2, shirt: '#8f4c32' },
    { id: 'm_kencana_roti', name: 'Toko Roti Klasik', zone: 'pusat', gx: 52.0, gz: 62.6, facingAngle: Math.PI / 2, shirt: '#c96f2e' },
    { id: 'm_kencana_distro', name: 'Distro Kencana', zone: 'pusat', gx: 55.0, gz: 29.8, facingAngle: -Math.PI / 2, shirt: '#345e82' },
    { id: 'm_pkl_alun', name: 'Kuliner Tepi Alun-Alun', zone: 'pusat', gx: 52.0, gz: 36.2, facingAngle: Math.PI / 2, shirt: '#d47432', isPkl: true },
    { id: 'm_pkl_sekolah', name: 'Jajan Depan Sekolah', zone: 'utara', gx: 37.8, gz: 24.4, facingAngle: 0, shirt: '#2b7d5e', isPkl: true, isSchool: true },
    { id: 'm_sekolah_gate', name: 'Gerbang Sekolah Negeri', zone: 'utara', gx: 42.5, gz: 24.4, facingAngle: 0, shirt: '#3a6b9e', isSchool: true },
    { id: 'm_cemara_roastery', name: 'Roastery Bukit Cemara', zone: 'utara', gx: 31.5, gz: 6.4, facingAngle: 0, shirt: '#2f6e56' },
    { id: 'm_cemara_resto', name: 'Resto Sunda Cemara', zone: 'utara', gx: 49.5, gz: 6.4, facingAngle: 0, shirt: '#7d4a68' },
    { id: 'm_barat_tirtamart', name: 'Sinarmart Arteri Barat', zone: 'barat', gx: 20.0, gz: 27.0, facingAngle: Math.PI, shirt: '#b84b3a' },
    { id: 'm_barat_agen', name: 'Agen Paket Kaliwangi', zone: 'barat', gx: 20.0, gz: 66.2, facingAngle: 0, shirt: '#3b6485' },
    { id: 'm_gang_kuliner', name: 'Lapak Kuliner Gang RT 04', zone: 'timur', gx: 68.5, gz: 55.5, facingAngle: Math.PI / 2, shirt: '#c45447', isPkl: true },
    { id: 'm_selatan_martabak', name: 'Kuliner Pasar Selatan', zone: 'selatan', gx: 43.2, gz: 84.4, facingAngle: 0, shirt: '#d4862f', isPkl: true },
    { id: 'm_selatan_warung', name: 'Warung Makan Bu Tati', zone: 'selatan', gx: 39.0, gz: 84.4, facingAngle: 0, shirt: '#2b7858', isPkl: true },
    { id: 'm_barat_material', name: 'TB. Sinar Bangunan (Material)', zone: 'barat', gx: 15.2, gz: 55.5, facingAngle: Math.PI / 2, shirt: '#b84b36' },
    { id: 'm_barat_terminal', name: 'Loket Paket Terminal Bus', zone: 'barat', gx: 22.0, gz: 84.4, facingAngle: Math.PI, shirt: '#1d4f8a' },
    { id: 'm_barat_ekspedisi', name: 'Gudang Ekspedisi Sinar', zone: 'selatan', gx: 7.0, gz: 87.2, facingAngle: Math.PI, shirt: '#2b5485' },
    { id: 'm_selatan_grosir', name: 'Sinarmart Grosir 24J', zone: 'utara', gx: 62.5, gz: 6.4, facingAngle: 0, shirt: '#184b96' },
    { id: 'm_selatan_induk', name: 'Pasar Induk Sinar', zone: 'barat', gx: 4.5, gz: 17.5, facingAngle: Math.PI / 2, shirt: '#2b7858' },
  ];

  const merchantSpots: DeliverySpot[] = rawMerchants.map((m) => {
    const pt = snapToRoadCurb(m.gx, m.gz);
    return {
      id: m.id,
      name: m.name,
      zone: m.zone,
      x: pt.x,
      z: pt.z,
      facingAngle: m.facingAngle,
      isMerchant: true,
      isPkl: m.isPkl,
      isSchool: m.isSchool,
      customerPalette: { shirt: m.shirt, pants: '#283142', skin: '#e2b18c', hair: '#1e1917' },
    };
  });

  // 18 Curbside Customer Dropoff Destinations cleanly mapped onto our new avenues & alleys!
  const rawSpots: {
    id: string;
    name: string;
    zone: ZoneId;
    gx: number;
    gz: number;
    facingAngle: number;
    shirt: string;
  }[] = [
    { id: 'c_balai', name: 'Teras Balai Menara', zone: 'pusat', gx: 42.5, gz: 27.2, facingAngle: Math.PI, shirt: '#3e628e' },
    { id: 'c_apotek', name: 'Apotek Sehat Kencana', zone: 'pusat', gx: 52.0, gz: 53.6, facingAngle: Math.PI / 2, shirt: '#3f7d63' },
    { id: 'c_konter', name: 'Basecamp Kopdar Motor', zone: 'pusat', gx: 55.0, gz: 62.2, facingAngle: -Math.PI / 2, shirt: '#d49a3a' },
    { id: 'c_kopi_senja', name: 'Kopi Senja Outdoor', zone: 'pusat', gx: 41.5, gz: 66.2, facingAngle: Math.PI, shirt: '#7d4a36' },
    { id: 'c_tirtamart_k', name: 'Sinarmart Kencana 24J', zone: 'pusat', gx: 55.0, gz: 35.5, facingAngle: -Math.PI / 2, shirt: '#6a5382' },
    { id: 'c_cemara_kafe', name: 'Kafe Bukit Cemara', zone: 'utara', gx: 14.0, gz: 6.4, facingAngle: 0, shirt: '#c85b42' },
    { id: 'c_cemara_barber', name: 'Barbershop Kota Utara', zone: 'utara', gx: 40.5, gz: 6.4, facingAngle: 0, shirt: '#4a7a9c' },
    { id: 'c_cemara_timur', name: 'Pangkalan Ojol Cemara', zone: 'utara', gx: 61.5, gz: 7.5, facingAngle: 0, shirt: '#387d5e' },
    { id: 'c_barat_laundry', name: 'Laundry Arteri Barat', zone: 'barat', gx: 12.2, gz: 20.0, facingAngle: Math.PI / 2, shirt: '#4b6c94' },
    { id: 'c_barat_klinik', name: 'Klinik & Apotek Sinar 24J', zone: 'barat', gx: 30.2, gz: 32.0, facingAngle: Math.PI / 2, shirt: '#2f7a5c' },
    { id: 'c_barat_optik', name: 'Optik Tirta Barat', zone: 'barat', gx: 12.2, gz: 38.5, facingAngle: Math.PI / 2, shirt: '#c45248' },
    { id: 'c_kaliwangi_cetak', name: 'Percetakan Kaliwangi', zone: 'barat', gx: 12.2, gz: 54.5, facingAngle: Math.PI / 2, shirt: '#c78836' },
    { id: 'c_gang_mushola', name: 'Masjid Agung Sinarjaya', zone: 'timur', gx: 69.0, gz: 35.5, facingAngle: -Math.PI / 2, shirt: '#b95566' },
    { id: 'c_gang_kosan', name: 'Kosan Gang RT 04', zone: 'timur', gx: 69.0, gz: 62.5, facingAngle: -Math.PI / 2, shirt: '#4e7c9e' },
    { id: 'c_gang_pos', name: 'Pos Ronda Melati', zone: 'timur', gx: 81.0, gz: 35.5, facingAngle: -Math.PI / 2, shirt: '#3c7a58' },
    { id: 'c_gang_timur', name: 'Rumah Ujung Gang Timur', zone: 'timur', gx: 90.5, gz: 41.0, facingAngle: -Math.PI / 2, shirt: '#d48238' },
    { id: 'c_selatan_buah', name: 'Pasar Buah Selatan', zone: 'selatan', gx: 14.0, gz: 87.0, facingAngle: Math.PI, shirt: '#3f6e8f' },
    { id: 'c_selatan_taman', name: 'Taman Pasar Selatan', zone: 'selatan', gx: 46.2, gz: 84.4, facingAngle: 0, shirt: '#c95c40' },
    { id: 'c_selatan_grosir', name: 'Sinarmart Grosir 24J', zone: 'utara', gx: 62.5, gz: 6.4, facingAngle: 0, shirt: '#184b96' },
    { id: 'c_selatan_kopi', name: 'Kedai Kopi Selatan', zone: 'selatan', gx: 68.5, gz: 87.0, facingAngle: Math.PI, shirt: '#347d5a' },
    { id: 'c_barat_terminal', name: 'Terminal Bus Sinarjaya', zone: 'selatan', gx: 15.2, gz: 76.8, facingAngle: Math.PI / 2, shirt: '#24588a' },
    { id: 'c_barat_material', name: 'Mandor TB. Sinar Bangunan', zone: 'barat', gx: 30.2, gz: 55.5, facingAngle: -Math.PI / 2, shirt: '#8a3d2b' },
    { id: 'c_utara_gor', name: 'GOR Sinarjaya', zone: 'utara', gx: 7.5, gz: 6.4, facingAngle: 0, shirt: '#1f6e68' },
  ];

  const deliverySpots: DeliverySpot[] = rawSpots.map((s, idx) => {
    const pt = snapToRoadCurb(s.gx, s.gz);
    return {
      id: s.id,
      name: s.name,
      zone: s.zone,
      x: pt.x,
      z: pt.z,
      facingAngle: s.facingAngle,
      customerPalette: {
        shirt: s.shirt,
        pants: idx % 2 === 0 ? '#283040' : '#38322e',
        skin: idx % 2 === 0 ? '#e6b892' : '#d8a27c',
        hair: '#1e1917',
      },
    };
  });

  const remoteNightSpots: DeliverySpot[] = [
    {
      id: 'ghost_drop_beringin',
      name: 'Beringin Kosong Bukit Cemara',
      zone: 'utara',
      ...snapToRoadCurb(74.0, 7.5),
      facingAngle: Math.PI,
      isRemoteNight: true,
      customerPalette: { shirt: '#d8f3fa', pants: '#2a3545', skin: '#cfe8f0', hair: '#161b24' },
    },
    {
      id: 'ghost_drop_kaliwangi',
      name: 'Tepi Gelap Kaliwangi',
      zone: 'barat',
      ...snapToRoadCurb(5.0, 62.0),
      facingAngle: Math.PI / 2,
      isRemoteNight: true,
      customerPalette: { shirt: '#d8f3fa', pants: '#2a3545', skin: '#cfe8f0', hair: '#161b24' },
    },
    {
      id: 'ghost_drop_melati',
      name: 'Ujung Gelap Gang Melati',
      zone: 'timur',
      ...snapToRoadCurb(90.5, 76.0),
      facingAngle: -Math.PI / 2,
      isRemoteNight: true,
      customerPalette: { shirt: '#d8f3fa', pants: '#2a3545', skin: '#cfe8f0', hair: '#161b24' },
    },
  ];

  const kencanaCenter = gridToWorld(53.5, 47.5);
  const safeHavens = [
    { x: kencanaCenter.x, z: kencanaCenter.z, radius: 13.0, name: 'Keramaian Kencana' },
    { x: alunFountainPos.x, z: alunFountainPos.z, radius: 14.0, name: 'Alun-Alun Balai Menara' },
    { x: bengkelZonePos.x, z: bengkelZonePos.z, radius: 9.5, name: 'Bengkel Kang Ujang' },
    { x: posRondaBuild.x, z: posRondaBuild.z, radius: 9.5, name: 'Pos Ronda Melati' },
    { x: warkop1Bay.x, z: warkop1Bay.z, radius: 9.5, name: 'Warkop Mang Oding' },
    { x: outdoorCafeBay.x, z: outdoorCafeBay.z, radius: 10.5, name: 'Kopi Senja Outdoor' },
    { x: kopdarPos.x, z: kopdarPos.z, radius: 10.5, name: 'Basecamp Kopdar Motor' },
    { x: spbuCenter.x, z: spbuCenter.z, radius: 11.0, name: 'SPBU Sinarjaya' },
    { x: terminalCenter.x, z: terminalCenter.z, radius: 13.5, name: 'Terminal Bus Sinarjaya' },
    { x: materialCenter.x, z: materialCenter.z, radius: 12.5, name: 'TB. Sinar Bangunan' },
    { x: grosirCenter.x, z: grosirCenter.z, radius: 13.0, name: 'Sinarmart Grosir 24J' },
    { x: restBaratCenter.x + 4.0, z: restBaratCenter.z, radius: 11.0, name: 'Rest Area & Kuliner Barat' },
    { x: homeBay.x, z: homeBay.z, radius: 9.5, name: 'Kontrakan RT 04' },
  ];

  // --- 15. AUTOMATED ZERO-OVERLAP WORLD AUDIT ---
  const bBoxes = colliders.filter(
    (c) => c.kind === 'building' && c.minX > -WORLD_HALF && c.maxX < WORLD_HALF && c.minZ > -WORLD_HALF && c.maxZ < WORLD_HALF
  );
  const pBoxes = colliders.filter((c) => c.kind === 'prop' && c.solid);
  let buildingOverlaps = 0;
  let propBuildingOverlaps = 0;
  let buildingOnRoad = 0;
  let flyoverIntrusions = 0;

  for (let i = 0; i < bBoxes.length; i++) {
    const a = bBoxes[i];
    if (boxesOverlap(a, flyoverNoBuild, -0.05)) flyoverIntrusions++;
    if (
      boxTouchesTile(
        a.minX + 0.15,
        a.maxX - 0.15,
        a.minZ + 0.15,
        a.maxZ - 0.15,
        (k) => k === 'asphalt' || k === 'cobble' || k === 'alley'
      )
    ) {
      buildingOnRoad++;
    }
    for (let j = i + 1; j < bBoxes.length; j++) {
      if (boxesOverlap(a, bBoxes[j], -0.05)) buildingOverlaps++;
    }
    for (const p of pBoxes) {
      if (boxesOverlap(a, p, -0.05)) propBuildingOverlaps++;
    }
  }

  const overlapAudit: WorldOverlapAudit = {
    buildingOverlaps,
    propBuildingOverlaps,
    buildingOnRoad,
    flyoverIntrusions,
    totalBuildings: totalBuildingsCount,
    namedBuildings: namedBuildingsCount,
    scheduledVendors: scheduledVendors.length,
    utilityPoles: utilityPolesCount,
    wireSpans: wireSpans.length,
    constructionPlots: constructionSites.length,
  };

  const instancedCity = buildInstancedCityProps({
    grid,
    colliders,
    trafficLights,
    flyoverBounds: flyoverNoBuild,
    buildingRoofs,
    gridToWorld,
  });
  worldGroup.add(instancedCity.group);

  // Daily spawn right outside Kontrakan RT 04 facing straight up Gang RT 04!
  const spawnPt = gridToWorld(69.0, 54.6);

  return {
    worldGroup,
    chunks,
    grid,
    colliders,
    merchantSpots,
    deliverySpots,
    remoteNightSpots,
    facilities,
    homePoint,
    spbuPoint,
    spbuQueueAnchors,
    shelterZones,
    parkedSlots,
    roadHazards,
    scheduledVendors,
    updateScheduledVendors,
    constructionSites,
    updateConstructionSites,
    roadworkSites,
    roadworkCollider,
    getActiveRoadwork,
    updateRoadworkSites,
    bengkelPoint: { x: bengkelZonePos.x, z: bengkelZonePos.z, radius: 3.0 },
    bengkelMechanic,
    ibuKontrakan,
    livingShopActors,
    updateLivingShopActors,
    warkopSpots,
    halteSpots,
    outdoorCafePos,
    kopdarPos,
    policePosts,
    roundabout,
    trafficLights,
    updateTrafficLights,
    flyover,
    safeHavens,
    floodRect,
    floodWaterMesh,
    floodUniforms,
    lampPositions,
    wireNetworkMesh,
    instancedDetailMeshes: instancedCity.microDetailMeshes,
    roadMaterials: {
      asphalt: asphaltMat,
      cobble: cobbleMat,
      alley: alleyMat,
      sidewalk: sidewalkMat,
      grass: baseGroundMat,
    },
    spawnPoint: { x: spawnPt.x, z: spawnPt.z, yaw: Math.PI },
    overlapAudit,
  };
}
