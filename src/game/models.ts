import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  ConstructionPlotSpec,
  ConstructionStage,
  CourierProfile,
  FaceState,
  HelmetStyleId,
  JacketStyleId,
  PackageType,
  RoadworkPlotSpec,
  RoadworkStage,
  ScheduledVendorSpec,
  SignalColor,
  TwistPerkId,
  UpgradeLevels,
} from '../types';
import { applyFresnelRim } from './shaders';
import { getSharedBoxGeometry, getSharedConeGeometry, getSharedCylinderGeometry, getSharedPlaneGeometry } from './geometryPool';
import type { FaceTextureSet, ProceduralTexturePack } from './textures';

export interface ExpressiveController {
  headPivot: THREE.Object3D;
  torsoPivot: THREE.Object3D;
  setBaseState: (state: FaceState) => void;
  triggerState: (state: FaceState, durationSec: number) => void;
  update: (dt: number, elapsed: number, lookYaw?: number) => void;
}

export interface FadeableStructure {
  mesh: THREE.Mesh;
  bounds: THREE.Box3;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
  isFaded: boolean;
  fadeAlpha?: number;
}

export interface ScooterRig {
  root: THREE.Group;
  chassisPivot: THREE.Group;
  handlebarPivot: THREE.Group;
  frontWheelPivot: THREE.Group;
  rearWheelPivot: THREE.Group;
  boxPivot: THREE.Group;
  riderPivot: THREE.Group;
  headPivot: THREE.Group;
  boxMesh: THREE.Mesh;
  headlightHalo: THREE.Sprite;
  headlightBeam: THREE.Mesh;
  exhaustMesh: THREE.Mesh;
  rackGuard: THREE.Mesh;
  expression: ExpressiveController;
  setPackageVisual: (type: PackageType | null) => void;
  setPassengerVisual: (kind: 'none' | 'normal' | 'student' | 'ghost', shirtColor?: string) => void;
  applyUpgrades: (upgrades: UpgradeLevels) => void;
  applyProfile: (profile: CourierProfile) => void;
  applyPerks: (perks: TwistPerkId[]) => void;
  setFirstPersonMode: (isFpv: boolean) => void;
  setPushState: (isPushing: boolean, moveSpeed: number, elapsed: number, dt?: number) => void;
  setRideMotion: (params: {
    dt: number;
    elapsed: number;
    speed: number;
    maxSpeed: number;
    steerAngle: number;
    throttle: number;
    braking: boolean;
    drifting: boolean;
  }) => void;
  setDuskGlow: (glowFactor: number) => void;
}

export interface OnFootRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  heldBoxMesh: THREE.Mesh;
  expression: ExpressiveController;
  setPackageVisual: (type: PackageType | null) => void;
  applyProfile: (profile: CourierProfile) => void;
  setFirstPersonMode: (isFpv: boolean) => void;
  updateLocomotion: (params: {
    dt: number;
    elapsed: number;
    moveSpeed: number;
    maxSpeed: number;
    turnDelta: number;
    holdingPackage: boolean;
  }) => void;
}

export interface HumanNpcRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  umbrellaPivot: THREE.Group | null;
  flashSprite: THREE.Sprite | null;
  expression: ExpressiveController;
}

export interface VehicleRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  wheelPivots: THREE.Group[];
  isAngkot: boolean;
  halfWidth: number;
  halfLength: number;
  setBraking: (braking: boolean) => void;
  setHazardBlink: (active: boolean, blinkOn: boolean) => void;
  setTurnSignal: (dir: 'none' | 'left' | 'right' | 'hazard', blinkOn: boolean) => void;
  triggerHonkVisual: () => void;
  updateHonkVisual: (dt: number) => void;
}

export interface JamBottleneckRig {
  root: THREE.Group;
  updateAnim: (dt: number, elapsed: number) => void;
}

export interface BuyableMarkerRig {
  root: THREE.Group;
  updateAnim: (elapsed: number, hidePin?: boolean) => void;
}

export interface TrafficLightRig {
  root: THREE.Group;
  setSignals: (ns: SignalColor, ew: SignalColor) => void;
}

export interface RivalScooterRig {
  root: THREE.Group;
  chassisPivot: THREE.Group;
  frontWheelPivot: THREE.Group;
  rearWheelPivot: THREE.Group;
  headPivot: THREE.Group;
  boxMesh: THREE.Mesh;
  expression: ExpressiveController | null;
}

export interface GhostRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  auraHalo: THREE.Sprite;
  kind: 'pocong' | 'kuntilanak';
}

export interface CatRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  expression: ExpressiveController;
}

export interface TreeRig {
  root: THREE.Group;
  canopyPivot: THREE.Group;
  phase: number;
}

export interface ClotheslineRig {
  root: THREE.Group;
  clotheslinePivot: THREE.Group;
  phase: number;
}

export interface ScheduledVendorRig {
  spec: ScheduledVendorSpec;
  root: THREE.Group;
  vendorNpc: HumanNpcRig;
  bulbMesh: THREE.Mesh;
  bulbHalo: THREE.Sprite;
  buyMarker: BuyableMarkerRig;
  active: boolean;
}

export interface ConstructionSiteRig {
  spec: ConstructionPlotSpec;
  root: THREE.Group;
  stage: ConstructionStage;
  progress: number;
  completedAgeSec: number;
  setStage: (stage: ConstructionStage, showOpeningRibbon?: boolean) => void;
  updateAnim: (dt: number, elapsed: number, duskGlow: number) => void;
  finishedFadeable: {
    mesh: THREE.Mesh;
    opaqueMaterials: THREE.Material[];
    cutawayMaterials: THREE.Material[];
  };
}

export interface SignSpec {
  text: string;
  bg?: string;
  fg?: string;
  accent?: string;
}

function attachSignboard(
  parent: THREE.Object3D,
  texPack: ProceduralTexturePack,
  sign: SignSpec,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Mesh {
  const tex = texPack.createSignTexture(sign.text, sign.bg, sign.fg, sign.accent);
  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  const frameMat = sharedDarkMetalMat;
  const board = new THREE.Mesh(getSharedBoxGeometry(width, height, 0.08), [
    frameMat,
    frameMat,
    frameMat,
    frameMat,
    faceMat,
    frameMat,
  ]);
  board.position.set(x, y, z);
  board.rotation.y = rotY;
  parent.add(board);
  return board;
}

// Global shared materials prevent per-object shader bloat and keep WebGL draw batches fast.
export interface SharedMaterialLibrary {
  contactAoMat: THREE.MeshBasicMaterial;
  lampBulbMat: THREE.MeshLambertMaterial;
  lampHaloMat: THREE.SpriteMaterial;
  lampReflectMat: THREE.MeshBasicMaterial;
  carHaloMat: THREE.SpriteMaterial;
  begalHaloMat: THREE.SpriteMaterial;
  poleMat: THREE.MeshLambertMaterial;
  barkMat: THREE.MeshLambertMaterial;
  foliageLowerMat: THREE.MeshLambertMaterial;
  foliageUpperMat: THREE.MeshLambertMaterial;
  tireMats: [THREE.MeshLambertMaterial, THREE.MeshLambertMaterial, THREE.MeshLambertMaterial];
  windowMat: THREE.MeshLambertMaterial;
  windowCutawayMat: THREE.MeshLambertMaterial;
  roofMat: THREE.MeshLambertMaterial;
  roofCutawayMat: THREE.MeshLambertMaterial;
  rukoWallMats: THREE.MeshLambertMaterial[];
  rukoWallCutawayMats: THREE.MeshLambertMaterial[];
  awningMats: THREE.MeshLambertMaterial[];
  awningCutawayMats: THREE.MeshLambertMaterial[];
  gedungSateMat: THREE.MeshLambertMaterial;
  gedungSateCutawayMat: THREE.MeshLambertMaterial;
  stoneTrimMat: THREE.MeshLambertMaterial;
  stoneTrimCutawayMat: THREE.MeshLambertMaterial;
  spireGoldMat: THREE.MeshLambertMaterial;
  woodPlankMat: THREE.MeshLambertMaterial;
  woodPlankCutawayMat: THREE.MeshLambertMaterial;
  tarpMats: THREE.MeshLambertMaterial[];
  tarpCutawayMats: THREE.MeshLambertMaterial[];
  bengkelRoofMat: THREE.MeshLambertMaterial;
  bengkelRoofCutawayMat: THREE.MeshLambertMaterial;
  bengkelSignMat: THREE.MeshLambertMaterial;
  gapuraPillarMat: THREE.MeshLambertMaterial;
  gapuraArchMat: THREE.MeshLambertMaterial;
  clothMats: THREE.MeshLambertMaterial[];
  angkotBodyMats: THREE.MeshLambertMaterial[][];
  carBodyMats: THREE.MeshLambertMaterial[][];
  carCabinMat: THREE.MeshLambertMaterial;
  getFabricMat: (colorHex: string) => THREE.MeshLambertMaterial;
}

const SHARED_SCOOTER_WHEEL_GEO = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 8);
SHARED_SCOOTER_WHEEL_GEO.rotateZ(Math.PI / 2);
const SHARED_CAR_WHEEL_GEO = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8);
SHARED_CAR_WHEEL_GEO.rotateZ(Math.PI / 2);
const SHARED_AO_GEO = new THREE.PlaneGeometry(1, 1);
SHARED_AO_GEO.rotateX(-Math.PI / 2);

const sharedDarkMetalMat = new THREE.MeshLambertMaterial({ color: '#272e3a' });
const sharedLampWarmMat = new THREE.MeshLambertMaterial({
  color: '#fff1c7',
  emissive: '#ffbe62',
  emissiveIntensity: 0.9,
});
const sharedTailRedMat = new THREE.MeshLambertMaterial({
  color: '#d43f35',
  emissive: '#d43f35',
  emissiveIntensity: 0.75,
});

function makeCutaway(src: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  const m = src.clone();
  m.transparent = true;
  m.opacity = 0.22;
  m.depthWrite = false;
  return m;
}

function mergeTaggedBoxes(
  parts: { geom: THREE.BufferGeometry; matIdx: number; pos?: [number, number, number]; rot?: [number, number, number] }[]
): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  const matIndices: number[] = [];

  for (const p of parts) {
    const g = p.geom.index ? p.geom.toNonIndexed() : p.geom.clone();
    g.clearGroups();
    if (p.rot) {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rot[0], p.rot[1], p.rot[2]));
      g.applyMatrix4(m);
    }
    if (p.pos) {
      g.translate(p.pos[0], p.pos[1], p.pos[2]);
    }
    prepared.push(g);
    matIndices.push(p.matIdx);
  }

  const merged = mergeGeometries(prepared, true);
  if (!merged) {
    throw new Error('Failed to merge voxel building geometry.');
  }
  merged.groups.forEach((grp, idx) => {
    grp.materialIndex = matIndices[idx];
  });
  for (const g of prepared) g.dispose();
  return merged;
}

export function createSharedMaterialLibrary(texPack: ProceduralTexturePack): SharedMaterialLibrary {
  const contactAoMat = new THREE.MeshBasicMaterial({
    map: texPack.contactAoMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });

  const lampBulbMat = new THREE.MeshLambertMaterial({
    color: '#ffe5b0',
    emissive: '#ffab44',
    emissiveIntensity: 1.2,
  });

  const lampHaloMat = new THREE.SpriteMaterial({
    map: texPack.haloWarmMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.65,
  });

  const lampReflectMat = new THREE.MeshBasicMaterial({
    map: texPack.wetReflectionMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  });

  const carHaloMat = new THREE.SpriteMaterial({
    map: texPack.haloWarmMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.35,
  });

  const begalHaloMat = new THREE.SpriteMaterial({
    map: texPack.haloWarmMap,
    color: '#ff4a3d',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.72,
  });

  const poleMat = new THREE.MeshLambertMaterial({ color: '#1f2e2b' });
  const barkMat = new THREE.MeshLambertMaterial({ map: texPack.barkMap });
  const foliageLowerMat = new THREE.MeshLambertMaterial({ map: texPack.foliageLowerMap });
  const foliageUpperMat = new THREE.MeshLambertMaterial({ map: texPack.foliageUpperMap });

  const tireTread = new THREE.MeshLambertMaterial({ map: texPack.tireTreadMap });
  const tireCap = new THREE.MeshLambertMaterial({ map: texPack.wheelHubMap });
  const tireMats: [THREE.MeshLambertMaterial, THREE.MeshLambertMaterial, THREE.MeshLambertMaterial] = [
    tireTread,
    tireCap,
    tireCap,
  ];

  const windowMat = new THREE.MeshLambertMaterial({
    map: texPack.windowDayMap,
    emissiveMap: texPack.windowGlowMap,
    emissive: new THREE.Color('#ffba66'),
    emissiveIntensity: 0.15,
  });
  const windowCutawayMat = makeCutaway(windowMat);

  const roofMat = new THREE.MeshLambertMaterial({ map: texPack.roofTileMap });
  const roofCutawayMat = makeCutaway(roofMat);

  const rukoWallMats = texPack.plasterCreams.map(
    (tex) => new THREE.MeshLambertMaterial({ map: tex })
  );
  const rukoWallCutawayMats = rukoWallMats.map(makeCutaway);

  const awningMats = texPack.awningMaps.map(
    (tex) => new THREE.MeshLambertMaterial({ map: tex })
  );
  const awningCutawayMats = awningMats.map(makeCutaway);

  const gedungSateMat = new THREE.MeshLambertMaterial({ map: texPack.gedungSateMap });
  const gedungSateCutawayMat = makeCutaway(gedungSateMat);

  const stoneTrimMat = new THREE.MeshLambertMaterial({ color: '#6b5e50', map: texPack.sidewalkMap });
  const stoneTrimCutawayMat = makeCutaway(stoneTrimMat);

  const spireGoldMat = new THREE.MeshLambertMaterial({ color: '#d9aa4e' });

  const woodPlankMat = new THREE.MeshLambertMaterial({ map: texPack.woodPlankMap });
  const woodPlankCutawayMat = makeCutaway(woodPlankMat);

  const tarpMats = texPack.tarpMaps.map((tex) => new THREE.MeshLambertMaterial({ map: tex }));
  const tarpCutawayMats = tarpMats.map(makeCutaway);

  const bengkelRoofMat = new THREE.MeshLambertMaterial({
    color: '#2b678f',
    map: texPack.tarpMaps[0],
  });
  const bengkelRoofCutawayMat = makeCutaway(bengkelRoofMat);

  const bengkelSignMat = new THREE.MeshLambertMaterial({
    color: '#e89b3c',
    emissive: '#e89b3c',
    emissiveIntensity: 0.45,
  });

  const gapuraPillarMat = new THREE.MeshLambertMaterial({ map: texPack.gapuraPillarMap });
  const gapuraArchMat = new THREE.MeshLambertMaterial({ map: texPack.gapuraArchMap });

  const clothMats = texPack.clothPatternMaps.map(
    (tex) => new THREE.MeshLambertMaterial({ map: tex })
  );

  // Textured 6-face material arrays for Angkots & Cars (+x, -x, +y, -y, +z front, -z rear).
  const vehicleFrontMat = new THREE.MeshLambertMaterial({ map: texPack.vehicleFrontMap });
  const vehicleRearMat = new THREE.MeshLambertMaterial({ map: texPack.vehicleRearMap });
  const vehicleUnderMat = new THREE.MeshLambertMaterial({ color: '#1b2029' });

  const angkotRoofColors = ['#2a8559', '#2c6aa0', '#388e5a', '#c95c38'];
  const angkotBodyMats = texPack.angkotSideMaps.map((sideTex, i) => {
    const sideMat = new THREE.MeshLambertMaterial({ map: sideTex });
    const roofMatV = new THREE.MeshLambertMaterial({
      color: angkotRoofColors[i % angkotRoofColors.length],
      map: texPack.vehicleRoofMap,
    });
    return [sideMat, sideMat, roofMatV, vehicleUnderMat, vehicleFrontMat, vehicleRearMat];
  });

  const carPaintColors = ['#c8c6be', '#354963', '#8c3b3a', '#4a5561', '#d6c6a8', '#2a3748', '#5e7366'];
  const carBodyMats = texPack.carSideMaps.map((sideTex, i) => {
    const sideMat = new THREE.MeshLambertMaterial({ map: sideTex });
    const roofMatV = new THREE.MeshLambertMaterial({
      color: carPaintColors[i % carPaintColors.length],
      map: texPack.vehicleRoofMap,
    });
    return [sideMat, sideMat, roofMatV, vehicleUnderMat, vehicleFrontMat, vehicleRearMat];
  });

  const carCabinMat = new THREE.MeshLambertMaterial({
    color: '#46617d',
    map: texPack.windowDayMap,
  });

  const fabricCache = new Map<string, THREE.MeshLambertMaterial>();
  const getFabricMat = (colorHex: string) => {
    const existing = fabricCache.get(colorHex);
    if (existing) return existing;
    const mat = new THREE.MeshLambertMaterial({
      color: colorHex,
      map: texPack.fabricOverlayMap,
    });
    fabricCache.set(colorHex, mat);
    return mat;
  };

  return {
    contactAoMat,
    lampBulbMat,
    lampHaloMat,
    lampReflectMat,
    carHaloMat,
    begalHaloMat,
    poleMat,
    barkMat,
    foliageLowerMat,
    foliageUpperMat,
    tireMats,
    windowMat,
    windowCutawayMat,
    roofMat,
    roofCutawayMat,
    rukoWallMats,
    rukoWallCutawayMats,
    awningMats,
    awningCutawayMats,
    gedungSateMat,
    gedungSateCutawayMat,
    stoneTrimMat,
    stoneTrimCutawayMat,
    spireGoldMat,
    woodPlankMat,
    woodPlankCutawayMat,
    tarpMats,
    tarpCutawayMats,
    bengkelRoofMat,
    bengkelRoofCutawayMat,
    bengkelSignMat,
    gapuraPillarMat,
    gapuraArchMat,
    clothMats,
    angkotBodyMats,
    carBodyMats,
    carCabinMat,
    getFabricMat,
  };
}

function createContactAo(
  mats: SharedMaterialLibrary,
  width: number,
  depth: number,
  y = 0.025
): THREE.Mesh {
  const mesh = new THREE.Mesh(SHARED_AO_GEO, mats.contactAoMat);
  mesh.scale.set(width, 1, depth);
  mesh.position.y = y;
  return mesh;
}

function createExpressiveHead(
  faces: FaceTextureSet,
  skinColor: string,
  hairColor: string,
  size = 0.36
): {
  headPivot: THREE.Group;
  faceMat: THREE.MeshLambertMaterial;
} {
  const headPivot = new THREE.Group();
  const skinMat = new THREE.MeshLambertMaterial({ color: skinColor });
  const hairMat = new THREE.MeshLambertMaterial({ color: hairColor });
  const faceMat = new THREE.MeshLambertMaterial({ map: faces.normal });

  const headMesh = new THREE.Mesh(getSharedBoxGeometry(size, size, size), [
    skinMat,
    skinMat,
    hairMat,
    skinMat,
    faceMat,
    hairMat,
  ]);
  headMesh.position.y = size * 0.5;
  headPivot.add(headMesh);

  return { headPivot, faceMat };
}

function attachExpressiveController(
  headPivot: THREE.Object3D,
  torsoPivot: THREE.Object3D,
  faceMat: THREE.MeshLambertMaterial,
  faces: FaceTextureSet,
  seedOffset = 0
): ExpressiveController {
  let baseState: FaceState = 'normal';
  let overrideState: FaceState | null = null;
  let overrideTimer = 0;
  let blinkCountdown = 2.0 + ((seedOffset * 1.37) % 3.0);
  let blinkActiveTimer = 0;
  let currentApplied: FaceState = 'normal';
  const breathPhase = seedOffset * 2.1;

  const applyFace = (next: FaceState) => {
    if (currentApplied === next) return;
    currentApplied = next;
    faceMat.map = faces[next];
    faceMat.needsUpdate = true;
  };

  return {
    headPivot,
    torsoPivot,
    setBaseState(state: FaceState) {
      baseState = state;
      if (!overrideState) applyFace(state);
    },
    triggerState(state: FaceState, durationSec: number) {
      overrideState = state;
      overrideTimer = durationSec;
      applyFace(state);
    },
    update(dt: number, elapsed: number, lookYaw = 0) {
      if (overrideState) {
        overrideTimer -= dt;
        if (overrideTimer <= 0) {
          overrideState = null;
          applyFace(baseState);
        }
      } else if (baseState === 'normal') {
        if (blinkActiveTimer > 0) {
          blinkActiveTimer -= dt;
          if (blinkActiveTimer <= 0) applyFace('normal');
        } else {
          blinkCountdown -= dt;
          if (blinkCountdown <= 0) {
            blinkActiveTimer = 0.14;
            blinkCountdown = 2.2 + Math.random() * 2.8;
            applyFace('blink');
          }
        }
      } else {
        applyFace(baseState);
      }

      const clampedYaw = Math.max(-0.68, Math.min(0.68, lookYaw));
      headPivot.rotation.y += (clampedYaw - headPivot.rotation.y) * Math.min(1, dt * 7.5);
      const subtleTilt = Math.sin(elapsed * 1.15 + breathPhase) * 0.035;
      headPivot.rotation.z += (subtleTilt - headPivot.rotation.z) * Math.min(1, dt * 5);
      torsoPivot.scale.y = 1 + Math.sin(elapsed * 2.3 + breathPhase) * 0.022;
    },
  };
}

function buildCourierHelmetRig(
  headPivot: THREE.Group,
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  scaleFactor = 1.0
) {
  const helmetMat = new THREE.MeshLambertMaterial({
    color: '#e89b3c',
    map: texPack.fabricOverlayMap,
  });
  const leatherTrimMat = new THREE.MeshLambertMaterial({ color: '#6b4226' });
  const goggleStrapMat = new THREE.MeshLambertMaterial({ color: '#1b2230' });
  const goggleLensMat = new THREE.MeshLambertMaterial({
    color: '#f5a623',
    emissive: '#d97706',
    emissiveIntensity: 0.35,
  });
  const darkVisorMat = new THREE.MeshLambertMaterial({
    color: '#162436',
    emissive: '#284a6e',
    emissiveIntensity: 0.25,
  });
  const racingAccentMat = new THREE.MeshLambertMaterial({ color: '#eef2f6' });

  const container = new THREE.Group();
  container.scale.setScalar(scaleFactor);
  headPivot.add(container);

  // 1. Half-Face Ojol (standar)
  const standarGroup = new THREE.Group();
  const stdShell = new THREE.Mesh(getSharedBoxGeometry(0.4, 0.22, 0.4), helmetMat);
  stdShell.position.set(0, 0.29, -0.01);
  standarGroup.add(stdShell);
  const stdVisor = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.06, 0.12), sharedDarkMetalMat);
  stdVisor.position.set(0, 0.23, 0.21);
  standarGroup.add(stdVisor);
  container.add(standarGroup);

  // 2. Bogo Retro (rounded dome + brown leather rim + convex bubble glass)
  const bogoGroup = new THREE.Group();
  const bogoBase = new THREE.Mesh(getSharedBoxGeometry(0.42, 0.19, 0.42), helmetMat);
  bogoBase.position.set(0, 0.28, -0.01);
  bogoGroup.add(bogoBase);
  const bogoDome = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.08, 0.36), helmetMat);
  bogoDome.position.set(0, 0.40, -0.01);
  bogoGroup.add(bogoDome);
  const bogoRim = new THREE.Mesh(getSharedBoxGeometry(0.44, 0.05, 0.44), leatherTrimMat);
  bogoRim.position.set(0, 0.19, -0.01);
  bogoGroup.add(bogoRim);
  const bogoBubble = new THREE.Mesh(getSharedBoxGeometry(0.35, 0.16, 0.11), darkVisorMat);
  bogoBubble.position.set(0, 0.15, 0.21);
  bogoGroup.add(bogoBubble);
  const bogoStripe = new THREE.Mesh(getSharedBoxGeometry(0.08, 0.1, 0.43), racingAccentMat);
  bogoStripe.position.set(0, 0.40, -0.01);
  bogoGroup.add(bogoStripe);
  bogoGroup.visible = false;
  container.add(bogoGroup);

  // 3. Full-Face Racing (sleek aero shell + full chin guard + dark racing visor)
  const fullfaceGroup = new THREE.Group();
  const ffTop = new THREE.Mesh(getSharedBoxGeometry(0.42, 0.24, 0.44), helmetMat);
  ffTop.position.set(0, 0.29, -0.01);
  fullfaceGroup.add(ffTop);
  const ffCrest = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.06, 0.34), racingAccentMat);
  ffCrest.position.set(0, 0.42, -0.03);
  fullfaceGroup.add(ffCrest);
  for (const sx of [-0.19, 0.19]) {
    const cheek = new THREE.Mesh(getSharedBoxGeometry(0.07, 0.16, 0.28), helmetMat);
    cheek.position.set(sx, 0.13, 0.06);
    fullfaceGroup.add(cheek);
  }
  const ffChin = new THREE.Mesh(getSharedBoxGeometry(0.41, 0.12, 0.2), helmetMat);
  ffChin.position.set(0, 0.055, 0.14);
  fullfaceGroup.add(ffChin);
  const ffVent = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.05, 0.05), sharedDarkMetalMat);
  ffVent.position.set(0, 0.06, 0.24);
  fullfaceGroup.add(ffVent);
  const ffVisor = new THREE.Mesh(getSharedBoxGeometry(0.4, 0.13, 0.08), darkVisorMat);
  ffVisor.position.set(0, 0.175, 0.205);
  fullfaceGroup.add(ffVisor);
  fullfaceGroup.visible = false;
  container.add(fullfaceGroup);

  // 4. Helm Cross Peak (extended sun peak + pointed jaw bar + off-road goggles)
  const trailHelmGroup = new THREE.Group();
  const trShell = new THREE.Mesh(getSharedBoxGeometry(0.4, 0.23, 0.42), helmetMat);
  trShell.position.set(0, 0.29, -0.01);
  trailHelmGroup.add(trShell);
  const trPeak = new THREE.Mesh(getSharedBoxGeometry(0.32, 0.05, 0.28), helmetMat);
  trPeak.position.set(0, 0.34, 0.27);
  trPeak.rotation.x = -0.2;
  trailHelmGroup.add(trPeak);
  const trPeakStripe = new THREE.Mesh(getSharedBoxGeometry(0.1, 0.06, 0.24), racingAccentMat);
  trPeakStripe.position.set(0, 0.35, 0.24);
  trPeakStripe.rotation.x = -0.2;
  trailHelmGroup.add(trPeakStripe);
  const trJaw = new THREE.Mesh(getSharedBoxGeometry(0.34, 0.11, 0.24), helmetMat);
  trJaw.position.set(0, 0.06, 0.19);
  trJaw.rotation.x = 0.08;
  trailHelmGroup.add(trJaw);
  const trStrap = new THREE.Mesh(getSharedBoxGeometry(0.43, 0.07, 0.44), goggleStrapMat);
  trStrap.position.set(0, 0.19, -0.01);
  trailHelmGroup.add(trStrap);
  const trGoggles = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.11, 0.07), goggleLensMat);
  trGoggles.position.set(0, 0.19, 0.22);
  trailHelmGroup.add(trGoggles);
  trailHelmGroup.visible = false;
  container.add(trailHelmGroup);

  // Upgrade overlays (Helm Pelindung Lv1-3)
  const helmGlassVisor = new THREE.Mesh(getSharedBoxGeometry(0.38, 0.12, 0.06), darkVisorMat);
  helmGlassVisor.position.set(0, 0.16, 0.2);
  helmGlassVisor.visible = false;
  container.add(helmGlassVisor);

  const helmChinGuard = new THREE.Mesh(
    getSharedBoxGeometry(0.39, 0.11, 0.16),
    mats.getFabricMat('#253145')
  );
  helmChinGuard.position.set(0, 0.05, 0.14);
  helmChinGuard.visible = false;
  container.add(helmChinGuard);

  const helmSpoiler = new THREE.Mesh(
    getSharedBoxGeometry(0.28, 0.08, 0.16),
    new THREE.MeshLambertMaterial({ color: '#f5c147', emissive: '#e09a24', emissiveIntensity: 0.35 })
  );
  helmSpoiler.position.set(0, 0.36, -0.22);
  helmSpoiler.rotation.x = 0.28;
  helmSpoiler.visible = false;
  container.add(helmSpoiler);

  let currentStyle: HelmetStyleId = 'standar';
  let currentUpgradeLevel = 0;

  const refreshOverlays = () => {
    standarGroup.visible = currentStyle === 'standar';
    bogoGroup.visible = currentStyle === 'bogo';
    fullfaceGroup.visible = currentStyle === 'fullface';
    trailHelmGroup.visible = currentStyle === 'trail';
    helmGlassVisor.visible = currentStyle === 'standar' && currentUpgradeLevel >= 1;
    helmChinGuard.visible = currentStyle === 'standar' && currentUpgradeLevel >= 2;
    helmSpoiler.visible = currentUpgradeLevel >= 3;
  };

  return {
    container,
    applyStyle(style: HelmetStyleId, colorHex: string) {
      currentStyle = style;
      helmetMat.color.set(colorHex);
      refreshOverlays();
    },
    applyUpgradeLevel(level: number) {
      currentUpgradeLevel = level;
      refreshOverlays();
    },
  };
}

function buildCourierJacketStyleGroup(
  torsoParent: THREE.Group,
  jacketMat: THREE.Material,
  mats: SharedMaterialLibrary,
  torsoOffsetY: number
) {
  const stripeMat = mats.getFabricMat('#e89b3c');
  const darkRibMat = mats.getFabricMat('#1f2633');
  const lightTrimMat = mats.getFabricMat('#eef3f8');
  const goldTrimMat = mats.getFabricMat('#f2b844');

  const container = new THREE.Group();
  container.position.y = torsoOffsetY;
  torsoParent.add(container);

  // 1. Jaket Ojol Reflektif
  const ojolGroup = new THREE.Group();
  const ojolBand = new THREE.Mesh(getSharedBoxGeometry(0.44, 0.09, 0.3), stripeMat);
  ojolBand.position.y = -0.04;
  ojolGroup.add(ojolBand);
  const ojolPatch = new THREE.Mesh(getSharedBoxGeometry(0.11, 0.07, 0.02), lightTrimMat);
  ojolPatch.position.set(0.11, 0.12, 0.15);
  ojolGroup.add(ojolPatch);
  container.add(ojolGroup);

  // 2. Bomber Street (thick collar + hem rib + chest zipper & pockets)
  const bomberGroup = new THREE.Group();
  const bomberCollar = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.09, 0.29), darkRibMat);
  bomberCollar.position.y = 0.24;
  bomberGroup.add(bomberCollar);
  const bomberHem = new THREE.Mesh(getSharedBoxGeometry(0.44, 0.09, 0.3), darkRibMat);
  bomberHem.position.y = -0.22;
  bomberGroup.add(bomberHem);
  const bomberZip = new THREE.Mesh(getSharedBoxGeometry(0.05, 0.44, 0.03), lightTrimMat);
  bomberZip.position.set(0, 0.0, 0.145);
  bomberGroup.add(bomberZip);
  for (const sx of [-0.12, 0.12]) {
    const pocket = new THREE.Mesh(getSharedBoxGeometry(0.11, 0.09, 0.03), darkRibMat);
    pocket.position.set(sx, -0.08, 0.145);
    bomberGroup.add(pocket);
  }
  bomberGroup.visible = false;
  container.add(bomberGroup);

  // 3. Parka Anti-Hujan (folded rear hood + storm flap + extended coat hem)
  const parkaGroup = new THREE.Group();
  const parkaHood = new THREE.Mesh(getSharedBoxGeometry(0.34, 0.17, 0.17), jacketMat);
  parkaHood.position.set(0, 0.18, -0.17);
  parkaHood.rotation.x = 0.18;
  parkaGroup.add(parkaHood);
  const parkaHoodTrim = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.05, 0.18), darkRibMat);
  parkaHoodTrim.position.set(0, 0.25, -0.16);
  parkaGroup.add(parkaHoodTrim);
  const parkaFlap = new THREE.Mesh(getSharedBoxGeometry(0.11, 0.49, 0.04), darkRibMat);
  parkaFlap.position.set(0, 0.0, 0.145);
  parkaGroup.add(parkaFlap);
  const parkaLower = new THREE.Mesh(getSharedBoxGeometry(0.44, 0.13, 0.3), jacketMat);
  parkaLower.position.y = -0.25;
  parkaGroup.add(parkaLower);
  const parkaDraw = new THREE.Mesh(getSharedBoxGeometry(0.45, 0.04, 0.31), goldTrimMat);
  parkaDraw.position.y = -0.14;
  parkaGroup.add(parkaDraw);
  parkaGroup.visible = false;
  container.add(parkaGroup);

  // 4. Jaket Touring Balap (shoulder armor + twin vertical racing stripes + stand collar)
  const racingGroup = new THREE.Group();
  const racingCollar = new THREE.Mesh(getSharedBoxGeometry(0.32, 0.09, 0.27), darkRibMat);
  racingCollar.position.y = 0.25;
  racingGroup.add(racingCollar);
  for (const sx of [-0.21, 0.21]) {
    const pad = new THREE.Mesh(getSharedBoxGeometry(0.13, 0.12, 0.31), darkRibMat);
    pad.position.set(sx, 0.2, 0);
    racingGroup.add(pad);
    const padAccent = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.04, 0.32), goldTrimMat);
    padAccent.position.set(sx, 0.15, 0);
    racingGroup.add(padAccent);
  }
  for (const sx of [-0.09, 0.09]) {
    const stripe = new THREE.Mesh(getSharedBoxGeometry(0.055, 0.49, 0.3), lightTrimMat);
    stripe.position.set(sx, 0.0, 0);
    racingGroup.add(stripe);
  }
  const belt = new THREE.Mesh(getSharedBoxGeometry(0.44, 0.07, 0.3), darkRibMat);
  belt.position.y = -0.22;
  racingGroup.add(belt);
  racingGroup.visible = false;
  container.add(racingGroup);

  return {
    container,
    applyStyle(style: JacketStyleId) {
      ojolGroup.visible = style === 'ojol';
      bomberGroup.visible = style === 'bomber';
      parkaGroup.visible = style === 'parka';
      racingGroup.visible = style === 'racing';
    },
  };
}

export function createScooterRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary
): ScooterRig {
  const root = new THREE.Group();
  root.add(createContactAo(mats, 1.35, 2.05));

  const chassisPivot = new THREE.Group();
  root.add(chassisPivot);

  // Hero courier keeps Fresnel rim lighting + neutral micro-grain map so any chosen bike color renders true.
  const bodyMat = applyFresnelRim(
    new THREE.MeshStandardMaterial({
      color: '#2b7a62',
      map: texPack.fabricOverlayMap,
      roughness: 0.56,
      metalness: 0.14,
    })
  );
  const creamTrimMat = new THREE.MeshLambertMaterial({ color: '#efe5d1', map: texPack.fabricOverlayMap });
  const seatMat = new THREE.MeshLambertMaterial({ color: '#3b2c25', map: texPack.fabricOverlayMap });

  const floorboard = new THREE.Mesh(getSharedBoxGeometry(0.56, 0.14, 1.1), sharedDarkMetalMat);
  floorboard.position.set(0, 0.3, 0.02);
  floorboard.castShadow = true;
  chassisPivot.add(floorboard);

  // Three switchable 3D motorcycle silhouettes (Vespa Klasik, Skutik Matic, Bebek Tangguh).
  const vespaGroup = new THREE.Group();
  const rearBody = new THREE.Mesh(getSharedBoxGeometry(0.64, 0.36, 0.68), bodyMat);
  rearBody.position.set(0, 0.52, -0.32);
  rearBody.castShadow = true;
  vespaGroup.add(rearBody);
  const frontShield = new THREE.Mesh(getSharedBoxGeometry(0.56, 0.62, 0.22), bodyMat);
  frontShield.position.set(0, 0.64, 0.45);
  frontShield.rotation.x = -0.18;
  frontShield.castShadow = true;
  vespaGroup.add(frontShield);
  const frontTrim = new THREE.Mesh(getSharedBoxGeometry(0.2, 0.52, 0.25), creamTrimMat);
  frontTrim.position.set(0, 0.64, 0.47);
  frontTrim.rotation.x = -0.18;
  vespaGroup.add(frontTrim);
  const vespaFender = new THREE.Mesh(getSharedBoxGeometry(0.28, 0.14, 0.4), bodyMat);
  vespaFender.position.set(0, 0.44, 0.56);
  vespaGroup.add(vespaFender);
  chassisPivot.add(vespaGroup);

  const maticGroup = new THREE.Group();
  const maticRear = new THREE.Mesh(getSharedBoxGeometry(0.5, 0.34, 0.72), bodyMat);
  maticRear.position.set(0, 0.54, -0.3);
  maticRear.castShadow = true;
  maticGroup.add(maticRear);
  const maticNose = new THREE.Mesh(getSharedBoxGeometry(0.46, 0.56, 0.28), bodyMat);
  maticNose.position.set(0, 0.62, 0.46);
  maticNose.rotation.x = -0.28;
  maticNose.castShadow = true;
  maticGroup.add(maticNose);
  const maticAccent = new THREE.Mesh(getSharedBoxGeometry(0.5, 0.12, 0.32), sharedDarkMetalMat);
  maticAccent.position.set(0, 0.74, 0.48);
  maticGroup.add(maticAccent);
  const maticSideStripe = new THREE.Mesh(getSharedBoxGeometry(0.54, 0.08, 0.52), creamTrimMat);
  maticSideStripe.position.set(0, 0.56, -0.28);
  maticGroup.add(maticSideStripe);
  maticGroup.visible = false;
  chassisPivot.add(maticGroup);

  const bebekGroup = new THREE.Group();
  const bebekSpine = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.22, 0.92), bodyMat);
  bebekSpine.position.set(0, 0.54, 0.0);
  bebekSpine.castShadow = true;
  bebekGroup.add(bebekSpine);
  const bebekTail = new THREE.Mesh(getSharedBoxGeometry(0.38, 0.24, 0.58), bodyMat);
  bebekTail.position.set(0, 0.64, -0.34);
  bebekTail.castShadow = true;
  bebekGroup.add(bebekTail);
  const bebekWingL = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.42, 0.28), creamTrimMat);
  bebekWingL.position.set(0.2, 0.56, 0.38);
  bebekWingL.rotation.x = -0.22;
  bebekGroup.add(bebekWingL);
  const bebekWingR = bebekWingL.clone();
  bebekWingR.position.x = -0.2;
  bebekGroup.add(bebekWingR);
  const bebekHighFender = new THREE.Mesh(getSharedBoxGeometry(0.22, 0.1, 0.46), bodyMat);
  bebekHighFender.position.set(0, 0.52, 0.58);
  bebekGroup.add(bebekHighFender);
  bebekGroup.visible = false;
  chassisPivot.add(bebekGroup);

  // 4. Maxi Skutik Bongsor (nmax): wide boomerang fairing, center tunnel, tall tinted windshield.
  const nmaxGroup = new THREE.Group();
  const silverAccentMat = new THREE.MeshLambertMaterial({ color: '#c8d1dc' });
  const windshieldMat = new THREE.MeshLambertMaterial({
    color: '#1b2b3d',
    transparent: true,
    opacity: 0.78,
  });
  const nmaxRear = new THREE.Mesh(getSharedBoxGeometry(0.72, 0.4, 0.86), bodyMat);
  nmaxRear.position.set(0, 0.52, -0.26);
  nmaxRear.castShadow = true;
  nmaxGroup.add(nmaxRear);
  const nmaxTunnel = new THREE.Mesh(getSharedBoxGeometry(0.26, 0.24, 0.44), sharedDarkMetalMat);
  nmaxTunnel.position.set(0, 0.44, 0.14);
  nmaxGroup.add(nmaxTunnel);
  for (const sx of [-0.37, 0.37]) {
    const boomerang = new THREE.Mesh(getSharedBoxGeometry(0.06, 0.22, 0.62), silverAccentMat);
    boomerang.position.set(sx, 0.54, -0.14);
    nmaxGroup.add(boomerang);
  }
  const nmaxCowl = new THREE.Mesh(getSharedBoxGeometry(0.68, 0.64, 0.34), bodyMat);
  nmaxCowl.position.set(0, 0.65, 0.44);
  nmaxCowl.rotation.x = -0.24;
  nmaxCowl.castShadow = true;
  nmaxGroup.add(nmaxCowl);
  const nmaxWindshield = new THREE.Mesh(getSharedBoxGeometry(0.46, 0.44, 0.05), windshieldMat);
  nmaxWindshield.position.set(0, 1.12, 0.44);
  nmaxWindshield.rotation.x = -0.38;
  nmaxGroup.add(nmaxWindshield);
  for (const sx of [-0.18, 0.18]) {
    const brow = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.07, 0.08), sharedLampWarmMat);
    brow.position.set(sx, 0.77, 0.6);
    nmaxGroup.add(brow);
  }
  nmaxGroup.visible = false;
  chassisPivot.add(nmaxGroup);

  // 5. Motor Trail Off-Road (trail): high motocross beak fender, USD gold forks, slim tank & side plates.
  const trailGroup = new THREE.Group();
  const usdGoldMat = new THREE.MeshLambertMaterial({ color: '#dfa428' });
  const plateWhiteMat = new THREE.MeshLambertMaterial({ color: '#eef2f6' });
  const trailFrame = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.28, 0.78), sharedDarkMetalMat);
  trailFrame.position.set(0, 0.54, -0.02);
  trailGroup.add(trailFrame);
  const trailSkid = new THREE.Mesh(getSharedBoxGeometry(0.28, 0.1, 0.38), silverAccentMat);
  trailSkid.position.set(0, 0.36, 0.06);
  trailGroup.add(trailSkid);
  const trailTank = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.3, 0.46), bodyMat);
  trailTank.position.set(0, 0.82, 0.18);
  trailTank.rotation.x = 0.14;
  trailTank.castShadow = true;
  trailGroup.add(trailTank);
  for (const sx of [-0.21, 0.21]) {
    const shroud = new THREE.Mesh(getSharedBoxGeometry(0.08, 0.24, 0.34), bodyMat);
    shroud.position.set(sx, 0.74, 0.26);
    shroud.rotation.x = -0.18;
    trailGroup.add(shroud);
    const numPlate = new THREE.Mesh(getSharedBoxGeometry(0.07, 0.2, 0.34), plateWhiteMat);
    numPlate.position.set(sx, 0.66, -0.34);
    trailGroup.add(numPlate);
    const fork = new THREE.Mesh(getSharedCylinderGeometry(0.036, 0.032, 0.68, 6), usdGoldMat);
    fork.position.set(sx * 0.72, 0.66, 0.48);
    fork.rotation.x = -0.26;
    trailGroup.add(fork);
  }
  const trailBeak = new THREE.Mesh(getSharedBoxGeometry(0.22, 0.07, 0.56), bodyMat);
  trailBeak.position.set(0, 0.78, 0.64);
  trailBeak.rotation.x = -0.12;
  trailBeak.castShadow = true;
  trailGroup.add(trailBeak);
  const trailTail = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.08, 0.52), bodyMat);
  trailTail.position.set(0, 0.79, -0.56);
  trailTail.rotation.x = 0.18;
  trailGroup.add(trailTail);
  trailGroup.visible = false;
  chassisPivot.add(trailGroup);

  // 6. Sport Naked 150cc (sport): muscular fuel tank, engine block, belly pan, swept racing tail & mask.
  const sportGroup = new THREE.Group();
  const sportEngine = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.3, 0.38), sharedDarkMetalMat);
  sportEngine.position.set(0, 0.47, 0.04);
  sportEngine.castShadow = true;
  sportGroup.add(sportEngine);
  const sportBelly = new THREE.Mesh(getSharedBoxGeometry(0.34, 0.14, 0.46), bodyMat);
  sportBelly.position.set(0, 0.29, 0.14);
  sportGroup.add(sportBelly);
  const sportTank = new THREE.Mesh(getSharedBoxGeometry(0.52, 0.34, 0.52), bodyMat);
  sportTank.position.set(0, 0.84, 0.15);
  sportTank.castShadow = true;
  sportGroup.add(sportTank);
  const sportTankTop = new THREE.Mesh(getSharedBoxGeometry(0.2, 0.06, 0.44), sharedDarkMetalMat);
  sportTankTop.position.set(0, 1.02, 0.15);
  sportGroup.add(sportTankTop);
  for (const sx of [-0.27, 0.27]) {
    const radCowl = new THREE.Mesh(getSharedBoxGeometry(0.08, 0.28, 0.32), bodyMat);
    radCowl.position.set(sx, 0.68, 0.34);
    radCowl.rotation.x = -0.24;
    sportGroup.add(radCowl);
    const trellis = new THREE.Mesh(getSharedBoxGeometry(0.06, 0.12, 0.48), silverAccentMat);
    trellis.position.set(sx * 0.82, 0.62, -0.02);
    trellis.rotation.x = -0.22;
    sportGroup.add(trellis);
  }
  const sportMask = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.24, 0.22), bodyMat);
  sportMask.position.set(0, 0.84, 0.53);
  sportMask.rotation.x = -0.22;
  sportGroup.add(sportMask);
  const sportTail = new THREE.Mesh(getSharedBoxGeometry(0.4, 0.2, 0.58), bodyMat);
  sportTail.position.set(0, 0.77, -0.45);
  sportTail.rotation.x = 0.22;
  sportTail.castShadow = true;
  sportGroup.add(sportTail);
  sportGroup.visible = false;
  chassisPivot.add(sportGroup);

  // Sparepart visual upgrade: Tangki Jumbo & Eco (touring auxiliary canister on right chassis frame).
  const tankUpgradeGroup = new THREE.Group();
  const ecoCanister = new THREE.Mesh(
    getSharedCylinderGeometry(0.06, 0.06, 0.36, 8),
    silverAccentMat
  );
  ecoCanister.rotation.x = Math.PI / 2;
  ecoCanister.position.set(0.35, 0.44, -0.26);
  tankUpgradeGroup.add(ecoCanister);
  const touringPod = new THREE.Mesh(
    getSharedBoxGeometry(0.14, 0.22, 0.34),
    new THREE.MeshLambertMaterial({ color: '#c43b31' })
  );
  touringPod.position.set(0.36, 0.56, -0.34);
  touringPod.visible = false;
  tankUpgradeGroup.add(touringPod);
  const touringCap = new THREE.Mesh(getSharedBoxGeometry(0.16, 0.06, 0.1), silverAccentMat);
  touringCap.position.set(0.36, 0.69, -0.34);
  touringCap.visible = false;
  tankUpgradeGroup.add(touringCap);
  tankUpgradeGroup.visible = false;
  chassisPivot.add(tankUpgradeGroup);

  const seat = new THREE.Mesh(getSharedBoxGeometry(0.46, 0.16, 0.62), seatMat);
  seat.position.set(0, 0.76, -0.2);
  chassisPivot.add(seat);

  const tailLightMat = sharedTailRedMat.clone();
  const tailLight = new THREE.Mesh(getSharedBoxGeometry(0.32, 0.1, 0.06), tailLightMat);
  tailLight.position.set(0, 0.6, -0.68);
  chassisPivot.add(tailLight);

  const exhaustMesh = new THREE.Mesh(getSharedBoxGeometry(0.11, 0.12, 0.46), sharedDarkMetalMat);
  exhaustMesh.position.set(-0.34, 0.32, -0.42);
  exhaustMesh.rotation.x = 0.16;
  chassisPivot.add(exhaustMesh);

  const makeWheel = () => {
    const pivot = new THREE.Group();
    pivot.add(new THREE.Mesh(SHARED_SCOOTER_WHEEL_GEO, mats.tireMats));
    return pivot;
  };

  const frontWheelPivot = makeWheel();
  frontWheelPivot.position.set(0, 0.24, 0.56);
  chassisPivot.add(frontWheelPivot);

  const rearWheelPivot = makeWheel();
  rearWheelPivot.position.set(0, 0.24, -0.48);
  chassisPivot.add(rearWheelPivot);

  const handlebarPivot = new THREE.Group();
  handlebarPivot.position.set(0, 0.96, 0.4);
  chassisPivot.add(handlebarPivot);

  handlebarPivot.add(new THREE.Mesh(getSharedBoxGeometry(0.14, 0.18, 0.16), creamTrimMat));
  const bar = new THREE.Mesh(getSharedBoxGeometry(0.76, 0.08, 0.08), sharedDarkMetalMat);
  bar.position.set(0, 0.06, -0.02);
  handlebarPivot.add(bar);

  // Sculpted handlebar grips + backlit LED speedometer console visible in First-Person POV.
  const gripMat = new THREE.MeshLambertMaterial({ color: '#151922' });
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(getSharedCylinderGeometry(0.048, 0.048, 0.16, 8), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.34, 0.06, -0.02);
    handlebarPivot.add(grip);
  }

  const speedoGroup = new THREE.Group();
  speedoGroup.position.set(0, 0.165, -0.055);
  speedoGroup.rotation.x = 0.52;
  handlebarPivot.add(speedoGroup);

  const speedoDash = new THREE.Mesh(
    getSharedBoxGeometry(0.32, 0.11, 0.08),
    new THREE.MeshLambertMaterial({ color: '#141c2b' })
  );
  speedoGroup.add(speedoDash);

  const speedoScreen = new THREE.Mesh(
    getSharedPlaneGeometry(0.27, 0.075),
    new THREE.MeshBasicMaterial({ color: '#0b1420' })
  );
  speedoScreen.position.set(0, 0, -0.042);
  speedoScreen.rotation.y = Math.PI;
  speedoGroup.add(speedoScreen);

  const speedoSegMats: THREE.MeshBasicMaterial[] = [];
  for (let si = 0; si < 6; si++) {
    const segColor = si < 3 ? '#34d399' : si < 5 ? '#f59e0b' : '#ef4444';
    const sm = new THREE.MeshBasicMaterial({ color: segColor, transparent: true, opacity: 0.24 });
    const segH = 0.024 + si * 0.0055;
    const seg = new THREE.Mesh(getSharedPlaneGeometry(0.03, segH), sm);
    // In scooter local coords looking +Z, +X is rider's left -> bars fill left-to-right.
    seg.position.set(0.092 - si * 0.036, -0.022 + segH * 0.5, -0.045);
    seg.rotation.y = Math.PI;
    speedoGroup.add(seg);
    speedoSegMats.push(sm);
  }

  const mirrorGlassMat = new THREE.MeshLambertMaterial({ color: '#9ec4e0' });
  const mirrorPassengerMat = new THREE.MeshLambertMaterial({ color: '#3b4f6e' });
  const mirrorRefls: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(getSharedBoxGeometry(0.03, 0.18, 0.03), sharedDarkMetalMat);
    stalk.position.set(side * 0.28, 0.16, -0.02);
    stalk.rotation.z = -side * 0.22;
    handlebarPivot.add(stalk);
    const mirror = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.09, 0.04), mirrorGlassMat);
    mirror.position.set(side * 0.32, 0.26, -0.02);
    handlebarPivot.add(mirror);
    // Subtle pillion silhouette reflected inside POV side mirrors (vanishes during ghost climax!).
    const refl = new THREE.Mesh(getSharedBoxGeometry(0.055, 0.055, 0.015), mirrorPassengerMat);
    refl.position.set(side * 0.31, 0.265, -0.045);
    refl.visible = false;
    handlebarPivot.add(refl);
    mirrorRefls.push(refl);
  }

  const headLampMat = sharedLampWarmMat.clone();
  const headLamp = new THREE.Mesh(getSharedBoxGeometry(0.2, 0.18, 0.12), headLampMat);
  headLamp.position.set(0, 0.06, 0.11);
  handlebarPivot.add(headLamp);

  // Sparepart visual upgrade: Lampu LED & Klakson Keong (twin LED pods + high-output projector).
  const ledSpotMat = new THREE.MeshStandardMaterial({
    color: '#e6f7ff',
    emissive: '#9be7ff',
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const ledSpotGroup = new THREE.Group();
  for (const sx of [-0.22, 0.22]) {
    const podHousing = new THREE.Mesh(getSharedBoxGeometry(0.1, 0.1, 0.12), sharedDarkMetalMat);
    podHousing.position.set(sx, -0.02, 0.1);
    ledSpotGroup.add(podHousing);
    const podLens = new THREE.Mesh(getSharedBoxGeometry(0.08, 0.08, 0.04), ledSpotMat);
    podLens.position.set(sx, -0.02, 0.17);
    ledSpotGroup.add(podLens);
  }
  const ledCenterBezel = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.14, 0.06), ledSpotMat);
  ledCenterBezel.position.set(0, 0.06, 0.16);
  ledCenterBezel.visible = false;
  ledSpotGroup.add(ledCenterBezel);
  ledSpotGroup.visible = false;
  handlebarPivot.add(ledSpotGroup);

  const headlightHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texPack.haloWarmMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  headlightHalo.scale.set(1.15, 1.15, 1);
  headlightHalo.position.set(0, 0.06, 0.24);
  handlebarPivot.add(headlightHalo);

  const beamMat = new THREE.MeshBasicMaterial({
    map: texPack.wetReflectionMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.25,
    color: '#ffe0a8',
  });
  const headlightBeam = new THREE.Mesh(getSharedPlaneGeometry(2.5, 5.4), beamMat);
  headlightBeam.rotation.x = -Math.PI / 2;
  headlightBeam.position.set(0, -0.89, 3.0);
  handlebarPivot.add(headlightBeam);

  const boxPivot = new THREE.Group();
  boxPivot.position.set(0, 0.78, -0.62);
  chassisPivot.add(boxPivot);

  boxPivot.add(new THREE.Mesh(getSharedBoxGeometry(0.54, 0.07, 0.5), sharedDarkMetalMat));

  const boxMat = new THREE.MeshLambertMaterial({ map: texPack.boxRegulerMap });
  const boxMesh = new THREE.Mesh(getSharedBoxGeometry(0.48, 0.42, 0.44), boxMat);
  boxMesh.position.y = 0.24;
  boxMesh.castShadow = true;
  boxMesh.visible = false;
  boxPivot.add(boxMesh);

  const rackGuard = new THREE.Mesh(
    getSharedBoxGeometry(0.56, 0.12, 0.52),
    mats.getFabricMat('#e89b3c')
  );
  rackGuard.position.y = 0.09;
  rackGuard.visible = false;
  boxPivot.add(rackGuard);

  const riderPivot = new THREE.Group();
  riderPivot.position.set(0, 0.78, -0.14);
  chassisPivot.add(riderPivot);

  const jacketMat = applyFresnelRim(
    new THREE.MeshStandardMaterial({
      color: '#1f6e52',
      map: texPack.fabricOverlayMap,
      roughness: 0.88,
    })
  );
  const pantsMat = mats.getFabricMat('#273144');
  const hairMat = mats.getFabricMat('#201a17');

  // Gloved forearms mounted to handlebars for First-Person POV cockpit immersion.
  const fpvHandsGroup = new THREE.Group();
  for (const side of [-1, 1]) {
    const sleeve = new THREE.Mesh(getSharedBoxGeometry(0.11, 0.11, 0.34), jacketMat);
    sleeve.position.set(side * 0.33, 0.04, -0.2);
    sleeve.rotation.x = 0.15;
    fpvHandsGroup.add(sleeve);
    const glove = new THREE.Mesh(getSharedBoxGeometry(0.12, 0.11, 0.12), sharedDarkMetalMat);
    glove.position.set(side * 0.34, 0.06, -0.02);
    fpvHandsGroup.add(glove);
  }
  fpvHandsGroup.visible = false;
  handlebarPivot.add(fpvHandsGroup);

  const riderTorso = new THREE.Group();
  riderPivot.add(riderTorso);

  const torsoMesh = new THREE.Mesh(getSharedBoxGeometry(0.42, 0.5, 0.28), jacketMat);
  torsoMesh.position.y = 0.28;
  torsoMesh.castShadow = true;
  riderTorso.add(torsoMesh);

  const jacketStyles = buildCourierJacketStyleGroup(riderTorso, jacketMat, mats, 0.28);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0.16, 0.04, 0.05);
  const leftLeg = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.44, 0.16), pantsMat);
  leftLeg.position.set(0, -0.2, 0.08);
  leftLeg.rotation.x = -0.55;
  leftLegPivot.add(leftLeg);
  riderPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(-0.16, 0.04, 0.05);
  const rightLeg = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.44, 0.16), pantsMat);
  rightLeg.position.set(0, -0.2, 0.08);
  rightLeg.rotation.x = -0.55;
  rightLegPivot.add(rightLeg);
  riderPivot.add(rightLegPivot);

  const leftArm = new THREE.Mesh(getSharedBoxGeometry(0.12, 0.12, 0.42), jacketMat);
  leftArm.position.set(0.24, 0.36, 0.26);
  leftArm.rotation.x = 0.25;
  riderTorso.add(leftArm);

  const rightArm = leftArm.clone();
  rightArm.position.x = -0.24;
  riderTorso.add(rightArm);

  const courierFaces = texPack.createHumanFaces('#e6b690', '#201a17');
  const { headPivot, faceMat } = createExpressiveHead(courierFaces, '#e6b690', '#201a17', 0.34);
  headPivot.position.set(0, 0.54, 0.02);
  riderTorso.add(headPivot);

  const helmetRig = buildCourierHelmetRig(headPivot, texPack, mats, 1.0);

  // Sparepart visual upgrades: Knalpot racing canister tip & golden rear shock springs.
  const exhaustTipMat = new THREE.MeshLambertMaterial({
    color: '#c8d2dc',
    emissive: '#3888e0',
    emissiveIntensity: 0.0,
  });
  const exhaustTip = new THREE.Mesh(getSharedCylinderGeometry(0.065, 0.075, 0.28, 8), exhaustTipMat);
  exhaustTip.rotation.x = Math.PI / 2;
  exhaustTip.position.set(0, 0, -0.34);
  exhaustTip.visible = false;
  exhaustMesh.add(exhaustTip);

  const shockSpringMat = new THREE.MeshLambertMaterial({ color: '#f2b830' });
  const shockCoilGroup = new THREE.Group();
  for (const sx of [-0.26, 0.26]) {
    const spring = new THREE.Mesh(getSharedCylinderGeometry(0.05, 0.05, 0.28, 6), shockSpringMat);
    spring.position.set(sx, 0.42, -0.44);
    spring.rotation.x = 0.24;
    shockCoilGroup.add(spring);
  }
  shockCoilGroup.visible = false;
  chassisPivot.add(shockCoilGroup);

  // Female courier hair silhouette (ponytail + side bangs tucked below helmet).
  const femaleHairGroup = new THREE.Group();
  const ponytail = new THREE.Mesh(getSharedBoxGeometry(0.16, 0.32, 0.14), hairMat);
  ponytail.position.set(0, 0.06, -0.22);
  ponytail.rotation.x = 0.28;
  femaleHairGroup.add(ponytail);
  for (const side of [-1, 1]) {
    const sideLock = new THREE.Mesh(getSharedBoxGeometry(0.06, 0.22, 0.1), hairMat);
    sideLock.position.set(side * 0.18, 0.1, 0.04);
    femaleHairGroup.add(sideLock);
  }
  femaleHairGroup.visible = false;
  headPivot.add(femaleHairGroup);

  // Unlockable Twist Perk cosmetics: Gold twin shocks + storm-proof helmet chin guard.
  const modifGroup = new THREE.Group();
  const goldMat = mats.spireGoldMat;
  for (const side of [-1, 1]) {
    const shock = new THREE.Mesh(getSharedCylinderGeometry(0.038, 0.038, 0.34, 6), goldMat);
    shock.position.set(side * 0.26, 0.42, -0.44);
    shock.rotation.x = 0.22;
    modifGroup.add(shock);
  }
  modifGroup.visible = false;
  chassisPivot.add(modifGroup);

  const stormGearGroup = new THREE.Group();
  const chinGuard = new THREE.Mesh(getSharedBoxGeometry(0.38, 0.1, 0.14), sharedDarkMetalMat);
  chinGuard.position.set(0, 0.08, 0.16);
  stormGearGroup.add(chinGuard);
  const rainTrim = new THREE.Mesh(getSharedBoxGeometry(0.46, 0.06, 0.32), mats.bengkelSignMat);
  rainTrim.position.set(0, 0.48, 0);
  riderTorso.add(rainTrim);
  rainTrim.visible = false;
  stormGearGroup.visible = false;
  headPivot.add(stormGearGroup);

  // Pillion Passenger Rig (Ojek normal, Pelajar, or eerie translucent Ghost passenger!).
  const passengerPivot = new THREE.Group();
  passengerPivot.position.set(0, 0.8, -0.48);
  const passShirtMat = new THREE.MeshLambertMaterial({
    color: '#4674a6',
    map: texPack.fabricOverlayMap,
    transparent: false,
    opacity: 1,
  });
  const passSkinMat = new THREE.MeshLambertMaterial({ color: '#e5b892' });
  const passHelmetMat = new THREE.MeshLambertMaterial({ color: '#2b5f9c' });
  const passTorso = new THREE.Mesh(getSharedBoxGeometry(0.38, 0.46, 0.24), passShirtMat);
  passTorso.position.y = 0.26;
  passengerPivot.add(passTorso);
  const passHead = new THREE.Mesh(getSharedBoxGeometry(0.31, 0.31, 0.31), passSkinMat);
  passHead.position.y = 0.65;
  passengerPivot.add(passHead);
  const passHelmet = new THREE.Mesh(getSharedBoxGeometry(0.35, 0.18, 0.35), passHelmetMat);
  passHelmet.position.y = 0.77;
  passengerPivot.add(passHelmet);
  for (const side of [-1, 1]) {
    const pLeg = new THREE.Mesh(getSharedBoxGeometry(0.13, 0.38, 0.14), pantsMat);
    pLeg.position.set(side * 0.21, -0.06, 0.04);
    pLeg.rotation.x = -0.35;
    passengerPivot.add(pLeg);
    const pArm = new THREE.Mesh(getSharedBoxGeometry(0.1, 0.1, 0.34), passShirtMat);
    pArm.position.set(side * 0.21, 0.32, 0.22);
    passengerPivot.add(pArm);
  }
  passengerPivot.visible = false;
  chassisPivot.add(passengerPivot);

  const expression = attachExpressiveController(headPivot, riderTorso, faceMat, courierFaces, 1);

  let isFpvActive = false;
  let isPushingActive = false;
  let lampuLevel = 0;
  let riderSeatY = 0.78;
  let passengerKind: 'none' | 'normal' | 'student' | 'ghost' = 'none';

  const refreshMirrorRefls = () => {
    const showRefl = isFpvActive && passengerKind !== 'none';
    for (const r of mirrorRefls) r.visible = showRefl;
  };

  let footDownBlend = 0;
  let pushBlend = 0;
  let pushPhase = 0;
  let passSwayZ = 0;
  let passPitchX = 0;

  return {
    root,
    chassisPivot,
    handlebarPivot,
    frontWheelPivot,
    rearWheelPivot,
    boxPivot,
    riderPivot,
    headPivot,
    boxMesh,
    headlightHalo,
    headlightBeam,
    exhaustMesh,
    rackGuard,
    expression,
    setPackageVisual(type: PackageType | null) {
      boxMesh.visible = type !== null && passengerKind === 'none';
      if (!type) return;
      if (type === 'makanan') boxMat.map = texPack.boxMakananMap;
      else if (type === 'pecah_belah') boxMat.map = texPack.boxPecahMap;
      else boxMat.map = texPack.boxRegulerMap;
      boxMat.needsUpdate = true;
    },
    setPassengerVisual(kind: 'none' | 'normal' | 'student' | 'ghost', shirtColor?: string) {
      passengerKind = kind;
      passengerPivot.visible = kind !== 'none';
      if (kind !== 'none') boxMesh.visible = false;
      if (kind === 'ghost') {
        passShirtMat.color.set('#d8f3fa');
        passShirtMat.emissive.set('#62cfe0');
        passShirtMat.emissiveIntensity = 0.6;
        passShirtMat.transparent = true;
        passShirtMat.opacity = 0.78;
        passSkinMat.color.set('#cfe8f0');
        passHelmet.visible = false;
        mirrorPassengerMat.color.set('#b8f4ff');
      } else if (kind === 'student') {
        passShirtMat.color.set('#eef2f8');
        passShirtMat.emissive.set('#000000');
        passShirtMat.emissiveIntensity = 0;
        passShirtMat.transparent = false;
        passShirtMat.opacity = 1;
        passSkinMat.color.set('#e5b892');
        passHelmetMat.color.set('#2c5c8f');
        passHelmet.visible = true;
        mirrorPassengerMat.color.set('#eef2f8');
      } else if (kind === 'normal') {
        passShirtMat.color.set(shirtColor ?? '#d47448');
        passShirtMat.emissive.set('#000000');
        passShirtMat.emissiveIntensity = 0;
        passShirtMat.transparent = false;
        passShirtMat.opacity = 1;
        passSkinMat.color.set('#dfb08a');
        passHelmetMat.color.set('#23694b');
        passHelmet.visible = true;
        mirrorPassengerMat.color.set(shirtColor ?? '#d47448');
      }
      refreshMirrorRefls();
    },
    applyUpgrades(upgrades: UpgradeLevels) {
      const tireScale = 1 + upgrades.ban * 0.06;
      frontWheelPivot.scale.set(tireScale, tireScale, tireScale);
      rearWheelPivot.scale.set(tireScale, tireScale, tireScale);

      // Knalpot 3D upgrade: Lv0 slim -> Lv1 bobokan -> Lv2 chrome racing -> Lv3 carbon brong with blue titanium tip!
      exhaustMesh.position.y = 0.32 + upgrades.knalpot * 0.09;
      exhaustMesh.rotation.x = 0.16 + upgrades.knalpot * 0.2;
      const exThick = 1 + upgrades.knalpot * 0.16;
      exhaustMesh.scale.set(exThick, exThick, 1 + upgrades.knalpot * 0.12);
      exhaustTip.visible = upgrades.knalpot >= 1;
      if (upgrades.knalpot >= 3) {
        exhaustTipMat.color.set('#4698f0');
        exhaustTipMat.emissiveIntensity = 0.65;
      } else if (upgrades.knalpot === 2) {
        exhaustTipMat.color.set('#e0e6ee');
        exhaustTipMat.emissiveIntensity = 0.15;
      } else {
        exhaustTipMat.color.set('#8f99a6');
        exhaustTipMat.emissiveIntensity = 0;
      }

      // Helm 3D upgrade overlays (works seamlessly across all 4 helmet styles).
      helmetRig.applyUpgradeLevel(upgrades.helm);

      // Lampu LED & Klakson visual pods + stronger beam.
      lampuLevel = upgrades.lampu ?? 0;
      ledSpotGroup.visible = lampuLevel >= 1 && !isFpvActive;
      ledCenterBezel.visible = lampuLevel >= 2;
      if (lampuLevel >= 3) {
        ledSpotMat.color.set('#fff5cc');
        ledSpotMat.emissive.set('#6ee7ff');
        beamMat.color.set('#dff6ff');
      } else if (lampuLevel >= 1) {
        ledSpotMat.color.set('#e6f7ff');
        ledSpotMat.emissive.set('#9be7ff');
        beamMat.color.set('#eef8ff');
      } else {
        beamMat.color.set('#ffe0a8');
      }
      headlightBeam.scale.set(1 + lampuLevel * 0.26, 1 + lampuLevel * 0.22, 1);

      // Tangki Jumbo & Eco side touring canister.
      const tangkiLvl = upgrades.tangki ?? 0;
      tankUpgradeGroup.visible = tangkiLvl >= 1;
      touringPod.visible = tangkiLvl >= 2;
      touringCap.visible = tangkiLvl >= 3;

      // Suspensi golden shock absorber coils.
      shockCoilGroup.visible = upgrades.suspensi >= 1;

      rackGuard.visible = upgrades.tas > 0;
      const boxScale = 1 + upgrades.tas * 0.07;
      boxMesh.scale.set(boxScale, boxScale, boxScale);
    },
    applyProfile(profile: CourierProfile) {
      jacketMat.color.set(profile.jacketColor);
      bodyMat.color.set(profile.bikeColor);
      vespaGroup.visible = profile.bikeModel === 'vespa';
      maticGroup.visible = profile.bikeModel === 'matic';
      bebekGroup.visible = profile.bikeModel === 'bebek';
      nmaxGroup.visible = profile.bikeModel === 'nmax';
      trailGroup.visible = profile.bikeModel === 'trail';
      sportGroup.visible = profile.bikeModel === 'sport';
      femaleHairGroup.visible = profile.gender === 'cewe';
      helmetRig.applyStyle(profile.helmetStyle ?? 'standar', profile.helmetColor ?? '#e89b3c');
      jacketStyles.applyStyle(profile.jacketStyle ?? 'ojol');

      const isTrail = profile.bikeModel === 'trail';
      const isSport = profile.bikeModel === 'sport';
      const isBebek = profile.bikeModel === 'bebek';
      const isNmax = profile.bikeModel === 'nmax';
      floorboard.visible = !isTrail && !isSport;
      floorboard.position.y = isBebek ? 0.36 : 0.3;
      seat.position.set(0, isTrail ? 0.85 : isSport ? 0.82 : 0.76, isNmax ? -0.18 : -0.2);
      seat.scale.set(isNmax ? 1.15 : isTrail ? 0.74 : isSport ? 0.86 : 1.0, 1, isNmax ? 1.16 : 1.0);
      riderSeatY = isTrail ? 0.86 : isSport ? 0.83 : 0.78;
      handlebarPivot.position.set(0, isTrail ? 1.05 : isSport ? 0.94 : 0.96, isSport ? 0.44 : 0.4);
    },
    applyPerks(perks: TwistPerkId[]) {
      modifGroup.visible = perks.includes('modif_motor');
      const hasStorm = perks.includes('jaket_badai');
      stormGearGroup.visible = hasStorm;
      rainTrim.visible = hasStorm;
    },
    setFirstPersonMode(isFpv: boolean) {
      isFpvActive = isFpv;
      riderPivot.visible = !isFpv;
      fpvHandsGroup.visible = isFpv && !isPushingActive;
      // Hide front-facing headlamp flare in POV so the backlit handlebar speedometer stays glare-free.
      headlightHalo.visible = !isFpv;
      headLamp.visible = !isFpv;
      ledSpotGroup.visible = lampuLevel >= 1 && !isFpv;
      refreshMirrorRefls();
    },
    setPushState(isPushing: boolean, moveSpeed: number, elapsed: number, dt = 0.016) {
      isPushingActive = isPushing;
      fpvHandsGroup.visible = isFpvActive && !isPushing;
      const targetPush = isPushing ? 1 : 0;
      pushBlend += (targetPush - pushBlend) * Math.min(1, dt * 9);
      if (isPushing) {
        const absSpd = Math.abs(moveSpeed);
        const moving = absSpd > 0.08;
        if (moving) pushPhase += absSpd * dt * 3.8;
        const stride = moving ? Math.sin(pushPhase) * 0.58 : 0;
        const bounce = moving ? Math.abs(Math.sin(pushPhase)) * 0.052 : Math.sin(elapsed * 2.2) * 0.01;
        const heave = moving ? Math.sin(pushPhase * 2) * 0.045 : 0;
        // Smoothly stand beside the left side of the scooter pushing handlebars with rhythmic effort!
        riderPivot.position.set(
          THREE.MathUtils.lerp(0, 0.56, pushBlend),
          THREE.MathUtils.lerp(0.78, 0.44 + bounce, pushBlend),
          THREE.MathUtils.lerp(-0.14, 0.06, pushBlend)
        );
        riderPivot.rotation.y = THREE.MathUtils.lerp(0, -0.24, pushBlend);
        riderTorso.rotation.set(moving ? 0.28 + heave : 0.12, moving ? -stride * 0.14 : 0, moving ? Math.cos(pushPhase) * 0.05 : 0);
        leftLeg.position.set(0, -0.22, 0);
        leftLeg.rotation.x = 0;
        rightLeg.position.set(0, -0.22, 0);
        rightLeg.rotation.x = 0;
        leftLegPivot.position.set(0.11, 0.04, 0);
        rightLegPivot.position.set(-0.11, 0.04, 0);
        leftLegPivot.rotation.set(stride, 0, 0);
        rightLegPivot.rotation.set(-stride, 0, 0);
        leftArm.position.set(0.22, 0.36, 0.24);
        leftArm.rotation.set(0.1 + heave, -0.35, 0);
        rightArm.position.set(-0.24, 0.38, 0.28);
        rightArm.rotation.set(0.08 - heave * 0.5, -0.45, 0);
      }
    },
    setRideMotion({ dt, elapsed, speed, maxSpeed, steerAngle, throttle, braking, drifting }) {
      if (isPushingActive) return;
      const rate = Math.min(1, dt * 8.5);
      const absSpd = Math.abs(speed);
      const speedRatio = Math.min(1, absSpd / Math.max(1, maxSpeed));

      // Drive backlit handlebar LED speedometer bars + bright brake light flare.
      const litBars = Math.round(speedRatio * speedoSegMats.length);
      for (let si = 0; si < speedoSegMats.length; si++) {
        speedoSegMats[si].opacity = si < litBars ? 0.96 : 0.16;
      }
      if (braking && absSpd > 0.25) {
        tailLightMat.emissiveIntensity = 2.35;
      }

      // Natural foot-down asphalt balance when stopped at red lights or curbs!
      const wantsFootDown = absSpd < 0.52 ? 1 : 0;
      footDownBlend += (wantsFootDown - footDownBlend) * Math.min(1, dt * 6.5);

      const idleBreathY = Math.sin(elapsed * 2.4) * 0.012 * (1 - speedRatio * 0.5);
      const idleSwayZ = Math.sin(elapsed * 1.15) * 0.025 * footDownBlend;

      // Rider body leans naturally into corners, tucks slightly at speed, and braces on braking!
      const targetRiderX = 0.05 * footDownBlend - steerAngle * speedRatio * 0.09;
      const targetRiderY = riderSeatY + idleBreathY - footDownBlend * 0.025;
      riderPivot.position.x += (targetRiderX - riderPivot.position.x) * rate;
      riderPivot.position.y += (targetRiderY - riderPivot.position.y) * rate;
      riderPivot.position.z += (-0.14 - riderPivot.position.z) * rate;
      riderPivot.rotation.y += (steerAngle * 0.2 - riderPivot.rotation.y) * rate;

      const targetTorsoPitch =
        braking && speed > 0.6
          ? -0.11
          : throttle > 0
            ? 0.08 + speedRatio * 0.11
            : 0.04 * speedRatio + Math.sin(elapsed * 2.1) * 0.015;
      const targetTorsoRoll =
        idleSwayZ - steerAngle * (drifting ? 0.42 : 0.28) * (0.35 + speedRatio * 0.65);
      const targetTorsoYaw = steerAngle * 0.24;

      riderTorso.rotation.x += (targetTorsoPitch - riderTorso.rotation.x) * rate;
      riderTorso.rotation.y += (targetTorsoYaw - riderTorso.rotation.y) * rate;
      riderTorso.rotation.z += (targetTorsoRoll - riderTorso.rotation.z) * rate;

      // Left leg lowers gently onto asphalt when stopped, then tucks smoothly back onto floorboard!
      leftLegPivot.position.set(
        THREE.MathUtils.lerp(0.16, 0.28, footDownBlend),
        0.04,
        THREE.MathUtils.lerp(0.05, 0.02, footDownBlend)
      );
      rightLegPivot.position.set(-0.16, 0.04, 0.05);
      leftLegPivot.rotation.set(
        THREE.MathUtils.lerp(0, 0.16, footDownBlend),
        0,
        THREE.MathUtils.lerp(0, 0.26, footDownBlend)
      );
      rightLegPivot.rotation.set(0, 0, 0);
      leftLeg.position.set(0, THREE.MathUtils.lerp(-0.2, -0.27, footDownBlend), THREE.MathUtils.lerp(0.08, 0.02, footDownBlend));
      leftLeg.rotation.x = THREE.MathUtils.lerp(-0.55, 0.08, footDownBlend);
      rightLeg.position.set(0, -0.2, 0.08);
      rightLeg.rotation.x = -0.55;

      // Hands follow handlebar push/pull as scooter steers left/right!
      const gripShift = steerAngle * 0.18;
      leftArm.position.set(0.24, 0.36, 0.26 - gripShift);
      leftArm.rotation.set(0.25 - targetTorsoPitch * 0.45, steerAngle * 0.32, 0);
      rightArm.position.set(-0.24, 0.36, 0.26 + gripShift);
      rightArm.rotation.set(0.25 - targetTorsoPitch * 0.45, steerAngle * 0.32, 0);

      // Pillion passenger sways with realistic lag during turns & throttle!
      if (passengerPivot.visible) {
        const pRate = Math.min(1, dt * 5.2);
        const wantPassRoll = -steerAngle * speedRatio * 0.32 + Math.sin(elapsed * 2.2) * 0.02;
        const wantPassPitch = braking && speed > 0.6 ? 0.16 : throttle > 0 ? -0.14 * speedRatio : 0.02;
        passSwayZ += (wantPassRoll - passSwayZ) * pRate;
        passPitchX += (wantPassPitch - passPitchX) * pRate;
        passengerPivot.rotation.z = passSwayZ;
        passengerPivot.rotation.x = passPitchX;
      }
    },
    setDuskGlow(glowFactor: number) {
      const ledBoost = 1 + lampuLevel * 0.28;
      headLampMat.emissiveIntensity = (0.55 + glowFactor * 1.5) * ledBoost;
      ledSpotMat.emissiveIntensity = 0.75 + glowFactor * (1.2 + lampuLevel * 0.45);
      (headlightHalo.material as THREE.SpriteMaterial).opacity = Math.min(
        1,
        (0.15 + glowFactor * 0.78) * (1 + lampuLevel * 0.14)
      );
      (headlightBeam.material as THREE.MeshBasicMaterial).opacity = Math.min(
        0.88,
        glowFactor * (0.52 + lampuLevel * 0.12)
      );
      tailLightMat.emissiveIntensity = 0.45 + glowFactor * 0.95;
    },
  };
}

export function createOnFootRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary
): OnFootRig {
  const root = new THREE.Group();
  root.add(createContactAo(mats, 0.75, 0.75));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const jacketMat = new THREE.MeshLambertMaterial({
    color: '#1f6e52',
    map: texPack.fabricOverlayMap,
  });
  const pantsMat = mats.getFabricMat('#273144');
  const hairMat = mats.getFabricMat('#201a17');

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0.11, 0.42, 0);
  const leftLegMesh = new THREE.Mesh(getSharedBoxGeometry(0.15, 0.42, 0.16), pantsMat);
  leftLegMesh.position.y = -0.21;
  leftLegPivot.add(leftLegMesh);
  bodyPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(-0.11, 0.42, 0);
  rightLegPivot.add(leftLegMesh.clone());
  bodyPivot.add(rightLegPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.42, 0);
  bodyPivot.add(torsoPivot);

  const torsoMesh = new THREE.Mesh(getSharedBoxGeometry(0.4, 0.48, 0.26), jacketMat);
  torsoMesh.position.y = 0.24;
  torsoMesh.castShadow = true;
  torsoPivot.add(torsoMesh);

  const onFootJacketStyles = buildCourierJacketStyleGroup(torsoPivot, jacketMat, mats, 0.24);
  onFootJacketStyles.container.scale.set(0.95, 0.96, 0.94);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.25, 0.42, 0);
  const armGeom = getSharedBoxGeometry(0.11, 0.36, 0.12);
  const leftArm = new THREE.Mesh(armGeom, jacketMat);
  leftArm.position.y = -0.15;
  leftArmPivot.add(leftArm);
  torsoPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.25, 0.42, 0);
  const rightArm = new THREE.Mesh(armGeom, jacketMat);
  rightArm.position.y = -0.15;
  rightArmPivot.add(rightArm);
  torsoPivot.add(rightArmPivot);

  const heldBoxMat = new THREE.MeshLambertMaterial({ map: texPack.boxRegulerMap });
  const heldBoxMesh = new THREE.Mesh(getSharedBoxGeometry(0.36, 0.3, 0.32), heldBoxMat);
  heldBoxMesh.position.set(0, 0.32, 0.34);
  heldBoxMesh.visible = false;
  torsoPivot.add(heldBoxMesh);

  const courierFaces = texPack.createHumanFaces('#e6b690', '#201a17');
  const { headPivot, faceMat } = createExpressiveHead(courierFaces, '#e6b690', '#201a17', 0.34);
  headPivot.position.set(0, 0.49, 0);
  torsoPivot.add(headPivot);

  const onFootHelmetRig = buildCourierHelmetRig(headPivot, texPack, mats, 0.97);

  const femaleHairGroup = new THREE.Group();
  const ponytail = new THREE.Mesh(getSharedBoxGeometry(0.16, 0.32, 0.14), hairMat);
  ponytail.position.set(0, 0.06, -0.22);
  ponytail.rotation.x = 0.26;
  femaleHairGroup.add(ponytail);
  for (const side of [-1, 1]) {
    const sideLock = new THREE.Mesh(getSharedBoxGeometry(0.06, 0.22, 0.1), hairMat);
    sideLock.position.set(side * 0.18, 0.1, 0.04);
    femaleHairGroup.add(sideLock);
  }
  femaleHairGroup.visible = false;
  headPivot.add(femaleHairGroup);

  const expression = attachExpressiveController(headPivot, torsoPivot, faceMat, courierFaces, 2);

  let walkPhase = 0;
  let speedBlend = 0;
  let carryBlend = 0;

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    heldBoxMesh,
    expression,
    setPackageVisual(type: PackageType | null) {
      heldBoxMesh.visible = type !== null;
      if (!type) return;
      if (type === 'makanan') heldBoxMat.map = texPack.boxMakananMap;
      else if (type === 'pecah_belah') heldBoxMat.map = texPack.boxPecahMap;
      else heldBoxMat.map = texPack.boxRegulerMap;
      heldBoxMat.needsUpdate = true;
    },
    applyProfile(profile: CourierProfile) {
      jacketMat.color.set(profile.jacketColor);
      femaleHairGroup.visible = profile.gender === 'cewe';
      onFootHelmetRig.applyStyle(profile.helmetStyle ?? 'standar', profile.helmetColor ?? '#e89b3c');
      onFootJacketStyles.applyStyle(profile.jacketStyle ?? 'ojol');
    },
    setFirstPersonMode(isFpv: boolean) {
      leftLegPivot.visible = !isFpv;
      rightLegPivot.visible = !isFpv;
      torsoMesh.visible = !isFpv;
      onFootJacketStyles.container.visible = !isFpv;
      leftArmPivot.visible = !isFpv;
      rightArmPivot.visible = !isFpv;
      headPivot.visible = !isFpv;
      if (isFpv) {
        heldBoxMesh.position.set(-0.24, 0.68, 0.56);
      } else {
        heldBoxMesh.position.set(0, 0.32, 0.34);
      }
    },
    updateLocomotion({ dt, elapsed, moveSpeed, maxSpeed, turnDelta, holdingPackage }) {
      const rate = Math.min(1, dt * 10);
      const targetBlend = Math.min(1, moveSpeed / Math.max(0.2, maxSpeed));
      speedBlend += (targetBlend - speedBlend) * rate;
      carryBlend += ((holdingPackage ? 1 : 0) - carryBlend) * Math.min(1, dt * 9);

      if (moveSpeed > 0.05) {
        walkPhase += moveSpeed * dt * 3.25;
      }

      const stride = Math.sin(walkPhase) * 0.68 * speedBlend;
      const bounce = Math.abs(Math.sin(walkPhase)) * 0.068 * speedBlend;
      const idleBreathY = Math.sin(elapsed * 2.2) * 0.012 * (1 - speedBlend);

      leftLegPivot.rotation.x += (stride - leftLegPivot.rotation.x) * Math.min(1, dt * 14);
      rightLegPivot.rotation.x += (-stride - rightLegPivot.rotation.x) * Math.min(1, dt * 14);
      bodyPivot.position.y += (bounce + idleBreathY - bodyPivot.position.y) * Math.min(1, dt * 14);

      // Opposite arm swing when hands free, smooth cradle up to hold box when carrying package!
      const freeLeftArmX = -stride * 0.85 + Math.sin(elapsed * 1.9) * 0.035 * (1 - speedBlend);
      const freeRightArmX = stride * 0.85 - Math.sin(elapsed * 1.9) * 0.035 * (1 - speedBlend);
      const carryBounce = Math.sin(walkPhase * 2) * 0.05 * speedBlend;
      const wantLeftArmX = THREE.MathUtils.lerp(freeLeftArmX, -1.08 + carryBounce, carryBlend);
      const wantRightArmX = THREE.MathUtils.lerp(freeRightArmX, -1.08 + carryBounce, carryBlend);

      leftArmPivot.rotation.x += (wantLeftArmX - leftArmPivot.rotation.x) * Math.min(1, dt * 12);
      rightArmPivot.rotation.x += (wantRightArmX - rightArmPivot.rotation.x) * Math.min(1, dt * 12);
      leftArmPivot.rotation.z = THREE.MathUtils.lerp(0.06 + speedBlend * 0.04, -0.14, carryBlend);
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(-0.06 - speedBlend * 0.04, 0.14, carryBlend);

      // Expressive torso lean, shoulder counter-twist, and bank on quick turns!
      const wantTorsoPitch = 0.095 * speedBlend + 0.05 * carryBlend;
      const wantTorsoYaw = Math.sin(walkPhase) * 0.16 * speedBlend * (1 - carryBlend * 0.6);
      const wantTorsoRoll =
        Math.cos(walkPhase) * 0.055 * speedBlend +
        THREE.MathUtils.clamp(-turnDelta * 0.35, -0.16, 0.16) +
        Math.sin(elapsed * 1.1) * 0.02 * (1 - speedBlend);

      torsoPivot.rotation.x += (wantTorsoPitch - torsoPivot.rotation.x) * rate;
      torsoPivot.rotation.y += (wantTorsoYaw - torsoPivot.rotation.y) * rate;
      torsoPivot.rotation.z += (wantTorsoRoll - torsoPivot.rotation.z) * rate;
      if (heldBoxMesh.visible) {
        heldBoxMesh.position.y = 0.32 + Math.abs(Math.sin(walkPhase)) * 0.025 * speedBlend;
      }
    },
  };
}

export function createRivalScooterRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  palette: { jacket: string; helmet: string; bike: string; skin?: string; hair?: string },
  isBegal = false
): RivalScooterRig {
  const root = new THREE.Group();
  root.add(createContactAo(mats, 1.3, 1.95));

  const chassisPivot = new THREE.Group();
  root.add(chassisPivot);

  const bikeMat = mats.getFabricMat(palette.bike);
  const trimMat = mats.getFabricMat(isBegal ? '#2e313b' : '#efe5d1');
  const jacketMat = mats.getFabricMat(palette.jacket);
  const stripeMat = mats.getFabricMat(isBegal ? '#b53d34' : '#f4ede0');
  const pantsMat = mats.getFabricMat('#232b3b');
  const helmetMat = mats.getFabricMat(palette.helmet);

  // Detailed merged scooter + articulated seated rider torso, arms, legs, handlebars, lamps.
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Scooter chassis, floorboard, front shield, seat, handlebar, lamps.
    { geom: getSharedBoxGeometry(0.54, 0.14, 1.08), matIdx: 5, pos: [0, 0.29, 0.02] },
    { geom: getSharedBoxGeometry(0.6, 0.34, 0.66), matIdx: 0, pos: [0, 0.5, -0.3] },
    { geom: getSharedBoxGeometry(0.63, 0.09, 0.56), matIdx: 1, pos: [0, 0.5, -0.3] },
    { geom: getSharedBoxGeometry(0.52, 0.58, 0.2), matIdx: 0, pos: [0, 0.62, 0.44], rot: [-0.18, 0, 0] },
    { geom: getSharedBoxGeometry(0.18, 0.48, 0.23), matIdx: 1, pos: [0, 0.62, 0.46], rot: [-0.18, 0, 0] },
    { geom: getSharedBoxGeometry(0.44, 0.14, 0.58), matIdx: 5, pos: [0, 0.74, -0.18] },
    { geom: getSharedBoxGeometry(0.72, 0.07, 0.07), matIdx: 5, pos: [0, 0.99, 0.37] },
    { geom: getSharedBoxGeometry(0.18, 0.16, 0.1), matIdx: 6, pos: [0, 0.99, 0.5] },
    { geom: getSharedBoxGeometry(0.28, 0.09, 0.06), matIdx: 7, pos: [0, 0.58, -0.65] },
    // Detailed human rider: jacket torso, company chest stripe, seated legs, arms gripping handlebars.
    { geom: getSharedBoxGeometry(0.4, 0.48, 0.26), matIdx: 2, pos: [0, 1.02, -0.14] },
    { geom: getSharedBoxGeometry(0.42, 0.09, 0.28), matIdx: 3, pos: [0, 0.99, -0.14] },
    { geom: getSharedBoxGeometry(0.14, 0.4, 0.15), matIdx: 4, pos: [0.17, 0.64, 0.04], rot: [-0.55, 0, 0] },
    { geom: getSharedBoxGeometry(0.14, 0.4, 0.15), matIdx: 4, pos: [-0.17, 0.64, 0.04], rot: [-0.55, 0, 0] },
    { geom: getSharedBoxGeometry(0.11, 0.11, 0.4), matIdx: 2, pos: [0.23, 1.1, 0.12], rot: [0.22, 0, 0] },
    { geom: getSharedBoxGeometry(0.11, 0.11, 0.4), matIdx: 2, pos: [-0.23, 1.1, 0.12], rot: [0.22, 0, 0] },
  ];

  const matArr: THREE.Material[] = [
    bikeMat,
    trimMat,
    jacketMat,
    stripeMat,
    pantsMat,
    sharedDarkMetalMat,
    sharedLampWarmMat,
    sharedTailRedMat,
  ];

  const hull = new THREE.Mesh(mergeTaggedBoxes(parts), matArr);
  hull.castShadow = true;
  chassisPivot.add(hull);

  // Expressive head + detailed visor helmet so rival ojols look like real riders, not plain cubes.
  let headPivot: THREE.Group;
  let expression: ExpressiveController | null = null;

  if (isBegal) {
    headPivot = new THREE.Group();
    headPivot.position.set(0, 1.28, -0.12);
    const skull = new THREE.Mesh(getSharedBoxGeometry(0.35, 0.34, 0.35), helmetMat);
    skull.position.y = 0.17;
    headPivot.add(skull);
    const redVisor = new THREE.Mesh(
      getSharedBoxGeometry(0.37, 0.09, 0.14),
      new THREE.MeshLambertMaterial({ color: '#ff3b30', emissive: '#ff2b20', emissiveIntensity: 1.4 })
    );
    redVisor.position.set(0, 0.2, 0.14);
    headPivot.add(redVisor);
    chassisPivot.add(headPivot);
  } else {
    const skin = palette.skin ?? '#e2b18c';
    const hair = palette.hair ?? '#1e1917';
    const faces = texPack.createHumanFaces(skin, hair);
    const builtHead = createExpressiveHead(faces, skin, hair, 0.32);
    headPivot = builtHead.headPivot;
    headPivot.position.set(0, 1.28, -0.12);

    const helmetShell = new THREE.Mesh(getSharedBoxGeometry(0.38, 0.2, 0.38), helmetMat);
    helmetShell.position.set(0, 0.27, -0.01);
    headPivot.add(helmetShell);

    const visor = new THREE.Mesh(getSharedBoxGeometry(0.34, 0.05, 0.11), sharedDarkMetalMat);
    visor.position.set(0, 0.21, 0.19);
    headPivot.add(visor);

    chassisPivot.add(headPivot);
    expression = attachExpressiveController(headPivot, chassisPivot, builtHead.faceMat, faces);
  }

  const frontWheelPivot = new THREE.Group();
  frontWheelPivot.position.set(0, 0.24, 0.54);
  frontWheelPivot.add(new THREE.Mesh(SHARED_SCOOTER_WHEEL_GEO, mats.tireMats));
  chassisPivot.add(frontWheelPivot);

  const rearWheelPivot = new THREE.Group();
  rearWheelPivot.position.set(0, 0.24, -0.46);
  rearWheelPivot.add(new THREE.Mesh(SHARED_SCOOTER_WHEEL_GEO, mats.tireMats));
  chassisPivot.add(rearWheelPivot);

  const boxMesh = new THREE.Mesh(
    getSharedBoxGeometry(0.46, 0.4, 0.42),
    isBegal ? sharedDarkMetalMat : new THREE.MeshLambertMaterial({ map: texPack.boxRegulerMap })
  );
  boxMesh.position.set(0, 0.96, -0.62);
  boxMesh.visible = !isBegal;
  chassisPivot.add(boxMesh);

  const halo = new THREE.Sprite(isBegal ? mats.begalHaloMat : mats.carHaloMat);
  halo.scale.set(isBegal ? 1.5 : 1.0, isBegal ? 1.5 : 1.0, 1);
  halo.position.set(0, 0.96, 0.62);
  chassisPivot.add(halo);

  return { root, chassisPivot, frontWheelPivot, rearWheelPivot, headPivot, boxMesh, expression };
}

export function createGhostRig(
  texPack: ProceduralTexturePack,
  kind: 'pocong' | 'kuntilanak'
): GhostRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shroudMat = new THREE.MeshLambertMaterial({
    color: kind === 'pocong' ? '#e8eef5' : '#dff5f8',
    map: texPack.fabricOverlayMap,
    emissive: kind === 'pocong' ? '#70b2cc' : '#6be0eb',
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.86,
  });

  const darkEyeMat = new THREE.MeshLambertMaterial({ color: '#0e131c' });

  if (kind === 'pocong') {
    const geom = mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(0.42, 1.05, 0.36), matIdx: 0, pos: [0, 0.65, 0] },
      { geom: getSharedBoxGeometry(0.36, 0.38, 0.34), matIdx: 0, pos: [0, 1.38, 0] },
      { geom: getSharedConeGeometry(0.14, 0.32, 6), matIdx: 0, pos: [0, 1.72, 0] },
      { geom: getSharedBoxGeometry(0.07, 0.08, 0.04), matIdx: 1, pos: [0.08, 1.4, 0.17] },
      { geom: getSharedBoxGeometry(0.07, 0.08, 0.04), matIdx: 1, pos: [-0.08, 1.4, 0.17] },
    ]);
    bodyPivot.add(new THREE.Mesh(geom, [shroudMat, darkEyeMat]));
  } else {
    const hairMat = new THREE.MeshLambertMaterial({
      color: '#141923',
      transparent: true,
      opacity: 0.9,
    });
    const geom = mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(0.46, 1.18, 0.34), matIdx: 0, pos: [0, 0.82, 0] },
      { geom: getSharedBoxGeometry(0.32, 0.34, 0.3), matIdx: 0, pos: [0, 1.56, 0] },
      { geom: getSharedBoxGeometry(0.42, 0.92, 0.22), matIdx: 2, pos: [0, 1.32, -0.14] },
      { geom: getSharedBoxGeometry(0.38, 0.14, 0.36), matIdx: 2, pos: [0, 1.74, -0.02] },
      { geom: getSharedBoxGeometry(0.06, 0.06, 0.04), matIdx: 1, pos: [0.07, 1.56, 0.15] },
      { geom: getSharedBoxGeometry(0.06, 0.06, 0.04), matIdx: 1, pos: [-0.07, 1.56, 0.15] },
    ]);
    bodyPivot.add(new THREE.Mesh(geom, [shroudMat, darkEyeMat, hairMat]));
  }

  const auraHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texPack.haloCoolMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  auraHalo.scale.set(2.4, 2.8, 1);
  auraHalo.position.y = 1.15;
  bodyPivot.add(auraHalo);

  return { root, bodyPivot, auraHalo, kind };
}

export function createHumanNpcRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  options: {
    shirt: string;
    pants: string;
    skin: string;
    hair: string;
    vestAccent?: string;
    hatColor?: string;
    hasUmbrella?: boolean;
    umbrellaColor?: string;
    hasPhone?: boolean;
    hasCamera?: boolean;
    hasGlasses?: boolean;
    hasPoliceHelmet?: boolean;
    hasBasket?: boolean;
    hasBackpack?: boolean;
    hasGuitar?: boolean;
    hasCoffeeCup?: boolean;
    hasBriefcase?: boolean;
    hasBroom?: boolean;
    hasNozzle?: boolean;
    hasCrate?: boolean;
    hasLongHair?: boolean;
    seed?: number;
  }
): HumanNpcRig {
  const root = new THREE.Group();
  root.add(createContactAo(mats, 0.72, 0.72));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shirtMat = mats.getFabricMat(options.shirt);
  const pantsMat = mats.getFabricMat(options.pants);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0.1, 0.4, 0);
  const legMesh = new THREE.Mesh(getSharedBoxGeometry(0.14, 0.4, 0.15), pantsMat);
  legMesh.position.y = -0.2;
  leftLegPivot.add(legMesh);
  bodyPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(-0.1, 0.4, 0);
  rightLegPivot.add(legMesh.clone());
  bodyPivot.add(rightLegPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.4, 0);
  bodyPivot.add(torsoPivot);

  const torsoMesh = new THREE.Mesh(getSharedBoxGeometry(0.38, 0.46, 0.24), shirtMat);
  torsoMesh.position.y = 0.23;
  torsoPivot.add(torsoMesh);

  if (options.vestAccent) {
    const vestStripe = new THREE.Mesh(
      getSharedBoxGeometry(0.4, 0.08, 0.26),
      new THREE.MeshLambertMaterial({
        color: options.vestAccent,
        emissive: options.vestAccent,
        emissiveIntensity: 0.35,
      })
    );
    vestStripe.position.y = 0.25;
    torsoPivot.add(vestStripe);
  }

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.24, 0.4, 0);
  const armMesh = new THREE.Mesh(getSharedBoxGeometry(0.11, 0.34, 0.12), shirtMat);
  armMesh.position.y = -0.14;
  leftArmPivot.add(armMesh);
  torsoPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.24, 0.4, 0);
  rightArmPivot.add(armMesh.clone());
  torsoPivot.add(rightArmPivot);

  if (options.hasPhone) {
    leftArmPivot.rotation.x = -0.85;
    rightArmPivot.rotation.x = -0.85;
    const phone = new THREE.Mesh(
      getSharedBoxGeometry(0.14, 0.03, 0.2),
      new THREE.MeshLambertMaterial({
        color: '#202632',
        emissive: '#78d2ff',
        emissiveIntensity: 1.1,
      })
    );
    phone.position.set(0, 0.26, 0.3);
    torsoPivot.add(phone);
  }

  let flashSprite: THREE.Sprite | null = null;
  if (options.hasCamera) {
    leftArmPivot.rotation.x = -1.2;
    rightArmPivot.rotation.x = -1.2;
    const camBody = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.16, 0.14), sharedDarkMetalMat);
    camBody.position.set(0, 0.46, 0.26);
    torsoPivot.add(camBody);

    flashSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texPack.haloCoolMap,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0,
      })
    );
    flashSprite.scale.set(1.6, 1.6, 1);
    flashSprite.position.set(0, 0.52, 0.44);
    torsoPivot.add(flashSprite);
  }

  let umbrellaPivot: THREE.Group | null = null;
  if (options.hasUmbrella) {
    umbrellaPivot = new THREE.Group();
    umbrellaPivot.position.set(0.26, 0.44, 0.04);
    const pole = new THREE.Mesh(getSharedBoxGeometry(0.04, 0.72, 0.04), sharedDarkMetalMat);
    pole.position.y = 0.36;
    umbrellaPivot.add(pole);

    const canopy = new THREE.Mesh(
      getSharedConeGeometry(0.56, 0.22, 8),
      mats.getFabricMat(options.umbrellaColor || '#d46b4c')
    );
    canopy.position.y = 0.72;
    umbrellaPivot.add(canopy);
    umbrellaPivot.scale.set(0.001, 0.001, 0.001);
    umbrellaPivot.visible = false;
    torsoPivot.add(umbrellaPivot);
  }

  if (options.hasBasket) {
    const basket = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.22, 0.22), mats.woodPlankMat);
    basket.position.set(0.32, 0.08, 0.1);
    torsoPivot.add(basket);
  }

  if (options.hasBackpack) {
    const pack = new THREE.Mesh(getSharedBoxGeometry(0.3, 0.34, 0.16), mats.getFabricMat('#3a5c88'));
    pack.position.set(0, 0.24, -0.18);
    torsoPivot.add(pack);
  }

  if (options.hasGuitar) {
    const body = new THREE.Mesh(getSharedBoxGeometry(0.22, 0.3, 0.08), mats.woodPlankMat);
    body.position.set(0.05, 0.2, 0.19);
    body.rotation.z = -0.5;
    torsoPivot.add(body);
    const neck = new THREE.Mesh(getSharedBoxGeometry(0.06, 0.34, 0.05), sharedDarkMetalMat);
    neck.position.set(-0.14, 0.34, 0.19);
    neck.rotation.z = -0.5;
    torsoPivot.add(neck);
  }

  if (options.hasCoffeeCup) {
    rightArmPivot.rotation.x = -0.75;
    const cup = new THREE.Mesh(getSharedCylinderGeometry(0.05, 0.04, 0.11, 6), mats.getFabricMat('#f4ede0'));
    cup.position.set(-0.22, 0.28, 0.24);
    torsoPivot.add(cup);
  }

  if (options.hasBriefcase) {
    const bag = new THREE.Mesh(getSharedBoxGeometry(0.08, 0.22, 0.3), sharedDarkMetalMat);
    bag.position.set(0.3, 0.05, 0.04);
    torsoPivot.add(bag);
  }

  if (options.hasBroom) {
    // Traditional Indonesian street sweeper broom (sapu lidi) attached to right arm so sweeping animates naturally.
    const stick = new THREE.Mesh(getSharedCylinderGeometry(0.025, 0.025, 0.96, 6), mats.woodPlankMat);
    stick.position.set(0, -0.36, 0.16);
    stick.rotation.x = 0.35;
    rightArmPivot.add(stick);
    const bristles = new THREE.Mesh(
      getSharedConeGeometry(0.16, 0.32, 6),
      mats.getFabricMat('#b89452')
    );
    bristles.position.set(0, -0.78, 0.32);
    bristles.rotation.x = 0.35;
    rightArmPivot.add(bristles);
  }

  if (options.hasNozzle) {
    // SPBU red fuel nozzle held by Petugas SPBU.
    const grip = new THREE.Mesh(getSharedBoxGeometry(0.07, 0.16, 0.07), sharedDarkMetalMat);
    grip.position.set(0, -0.3, 0.06);
    rightArmPivot.add(grip);
    const spout = new THREE.Mesh(getSharedBoxGeometry(0.05, 0.06, 0.26), mats.getFabricMat('#d9382e'));
    spout.position.set(0, -0.26, 0.18);
    rightArmPivot.add(spout);
  }

  if (options.hasCrate) {
    // Wooden market goods crate carried in front by Pasar porters (kuli panggul / pedagang pasar).
    leftArmPivot.rotation.x = -0.95;
    rightArmPivot.rotation.x = -0.95;
    const crate = new THREE.Mesh(getSharedBoxGeometry(0.42, 0.26, 0.3), mats.woodPlankMat);
    crate.position.set(0, 0.22, 0.27);
    torsoPivot.add(crate);
    const produce = new THREE.Mesh(getSharedBoxGeometry(0.34, 0.1, 0.22), mats.getFabricMat('#4b8c4f'));
    produce.position.set(0, 0.36, 0.27);
    torsoPivot.add(produce);
  }

  const faces = texPack.createHumanFaces(options.skin, options.hair, Boolean(options.hasGlasses));
  const { headPivot, faceMat } = createExpressiveHead(faces, options.skin, options.hair, 0.33);
  headPivot.position.set(0, 0.47, 0);
  torsoPivot.add(headPivot);

  if (options.hasLongHair) {
    const hMat = mats.getFabricMat(options.hair);
    const tail = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.28, 0.1), hMat);
    tail.position.set(0, 0.08, -0.18);
    headPivot.add(tail);
  }

  if (options.hasPoliceHelmet) {
    const whiteMat = mats.getFabricMat('#f4f6fa');
    const blueBand = mats.getFabricMat('#1f58a8');
    const polGeom = mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(0.39, 0.18, 0.39), matIdx: 0, pos: [0, 0.31, 0] },
      { geom: getSharedBoxGeometry(0.41, 0.05, 0.41), matIdx: 1, pos: [0, 0.24, 0] },
      { geom: getSharedBoxGeometry(0.35, 0.04, 0.13), matIdx: 1, pos: [0, 0.21, 0.21] },
    ]);
    headPivot.add(new THREE.Mesh(polGeom, [whiteMat, blueBand]));
  } else if (options.hatColor) {
    const hatMat = mats.getFabricMat(options.hatColor);
    const hatGeom = mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(0.36, 0.12, 0.36), matIdx: 0, pos: [0, 0.35, 0] },
      { geom: getSharedBoxGeometry(0.36, 0.04, 0.18), matIdx: 0, pos: [0, 0.3, 0.2] },
    ]);
    headPivot.add(new THREE.Mesh(hatGeom, [hatMat]));
  }

  const expression = attachExpressiveController(
    headPivot,
    torsoPivot,
    faceMat,
    faces,
    options.seed ?? Math.random() * 10
  );

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    umbrellaPivot,
    flashSprite,
    expression,
  };
}

export function createCilokCart(mats: SharedMaterialLibrary): {
  cartGroup: THREE.Group;
  wheels: THREE.Group[];
} {
  const cartGroup = new THREE.Group();
  cartGroup.add(createContactAo(mats, 1.05, 1.35));

  const glassMat = new THREE.MeshLambertMaterial({
    color: '#cce4f0',
    transparent: true,
    opacity: 0.5,
  });
  const metalMat = new THREE.MeshLambertMaterial({ color: '#c4ccd6' });

  const geom = mergeTaggedBoxes([
    { geom: getSharedBoxGeometry(0.76, 0.68, 1.05), matIdx: 0, pos: [0, 0.66, 0] },
    { geom: getSharedBoxGeometry(0.66, 0.44, 0.56), matIdx: 1, pos: [0, 1.22, 0.16] },
    { geom: getSharedBoxGeometry(0.92, 0.08, 1.18), matIdx: 2, pos: [0, 1.52, 0] },
    { geom: getSharedCylinderGeometry(0.18, 0.16, 0.32, 8), matIdx: 3, pos: [0, 1.12, -0.26] },
  ]);
  cartGroup.add(new THREE.Mesh(geom, [mats.woodPlankMat, glassMat, mats.tarpMats[3], metalMat]));

  const wheels: THREE.Group[] = [];
  for (const side of [-0.42, 0.42]) {
    const wp = new THREE.Group();
    wp.position.set(side, 0.3, 0.05);
    wp.add(new THREE.Mesh(SHARED_CAR_WHEEL_GEO, mats.tireMats));
    cartGroup.add(wp);
    wheels.push(wp);
  }

  return { cartGroup, wheels };
}

export function createVehicleRig(
  mats: SharedMaterialLibrary,
  isAngkot: boolean,
  paletteIdx: number
): VehicleRig {
  const root = new THREE.Group();
  const halfWidth = isAngkot ? 0.82 : 0.86;
  const halfLength = isAngkot ? 1.65 : 1.75;

  root.add(createContactAo(mats, halfWidth * 2.35, halfLength * 2.25));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  if (isAngkot) {
    // 1 single textured Angkot hull mesh (side windows, racing stripe, grille, headlights, plates).
    const angkotMats = mats.angkotBodyMats[paletteIdx % mats.angkotBodyMats.length];
    const hull = new THREE.Mesh(getSharedBoxGeometry(1.54, 1.28, 3.06), angkotMats);
    hull.position.y = 0.96;
    hull.castShadow = true;
    bodyPivot.add(hull);

    // Classic roof route board.
    const routeBoard = new THREE.Mesh(
      getSharedBoxGeometry(0.92, 0.16, 0.14),
      mats.bengkelSignMat
    );
    routeBoard.position.set(0, 1.68, 1.15);
    bodyPivot.add(routeBoard);
  } else {
    // Detailed sedan/SUV hull (door lines, grille, headlights, Indonesian plate) + glazed cabin.
    const carMats = mats.carBodyMats[paletteIdx % mats.carBodyMats.length];
    const lower = new THREE.Mesh(getSharedBoxGeometry(1.62, 0.62, 3.26), carMats);
    lower.position.y = 0.6;
    lower.castShadow = true;
    bodyPivot.add(lower);

    const cabin = new THREE.Mesh(getSharedBoxGeometry(1.42, 0.56, 1.68), [
      mats.carCabinMat,
      mats.carCabinMat,
      carMats[2],
      carMats[3],
      mats.carCabinMat,
      mats.carCabinMat,
    ]);
    cabin.position.set(0, 1.16, -0.1);
    bodyPivot.add(cabin);
  }

  // Rear brake light strip + amber hazard blinkers + roof honk soundwave ring for realistic traffic jams.
  const brakeMat = new THREE.MeshLambertMaterial({
    color: '#d43f35',
    emissive: '#ff2b20',
    emissiveIntensity: 0.35,
  });
  const brakeBar = new THREE.Mesh(getSharedBoxGeometry(1.36, 0.14, 0.06), brakeMat);
  brakeBar.position.set(0, 0.68, -halfLength - 0.01);
  bodyPivot.add(brakeBar);

  const leftBlinkerMat = new THREE.MeshLambertMaterial({
    color: '#b87a1a',
    emissive: '#ffae24',
    emissiveIntensity: 0.08,
  });
  const rightBlinkerMat = new THREE.MeshLambertMaterial({
    color: '#b87a1a',
    emissive: '#ffae24',
    emissiveIntensity: 0.08,
  });
  // In +Z forward space, +X is the vehicle's left side and -X is the vehicle's right side.
  for (const sx of [-0.64, 0.64]) {
    const bMat = sx > 0 ? leftBlinkerMat : rightBlinkerMat;
    for (const sz of [halfLength + 0.01, -halfLength - 0.01]) {
      const blinker = new THREE.Mesh(getSharedBoxGeometry(0.18, 0.12, 0.06), bMat);
      blinker.position.set(sx, 0.56, sz);
      bodyPivot.add(blinker);
    }
  }

  const honkRingMat = new THREE.MeshBasicMaterial({
    color: '#ffd166',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const honkRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.52, 18), honkRingMat);
  honkRing.rotation.x = -Math.PI / 2;
  honkRing.position.set(0, isAngkot ? 2.15 : 1.72, 0.35);
  honkRing.visible = false;
  root.add(honkRing);

  for (const sx of [-0.52, 0.52]) {
    const halo = new THREE.Sprite(mats.carHaloMat);
    halo.scale.set(0.9, 0.9, 1);
    halo.position.set(sx, 0.62, halfLength + 0.08);
    bodyPivot.add(halo);
  }

  const wheelPivots: THREE.Group[] = [];
  for (const [wx, wz] of [
    [-0.78, 1.0],
    [0.78, 1.0],
    [-0.78, -1.0],
    [0.78, -1.0],
  ]) {
    const wp = new THREE.Group();
    wp.position.set(wx, 0.28, wz);
    wp.add(new THREE.Mesh(SHARED_CAR_WHEEL_GEO, mats.tireMats));
    root.add(wp);
    wheelPivots.push(wp);
  }

  let brakingState = false;
  let leftLitState = false;
  let rightLitState = false;
  let honkAge = 99;
  const applyBlinkers = (leftOn: boolean, rightOn: boolean) => {
    if (leftOn !== leftLitState) {
      leftLitState = leftOn;
      leftBlinkerMat.emissiveIntensity = leftOn ? 2.6 : 0.08;
    }
    if (rightOn !== rightLitState) {
      rightLitState = rightOn;
      rightBlinkerMat.emissiveIntensity = rightOn ? 2.6 : 0.08;
    }
  };
  return {
    root,
    bodyPivot,
    wheelPivots,
    isAngkot,
    halfWidth,
    halfLength,
    setBraking(braking: boolean) {
      if (braking === brakingState) return;
      brakingState = braking;
      brakeMat.emissiveIntensity = braking ? 2.6 : 0.35;
    },
    setHazardBlink(active: boolean, blinkOn: boolean) {
      const lit = active && blinkOn;
      applyBlinkers(lit, lit);
    },
    setTurnSignal(dir: 'none' | 'left' | 'right' | 'hazard', blinkOn: boolean) {
      if (!blinkOn || dir === 'none') {
        applyBlinkers(false, false);
      } else if (dir === 'hazard') {
        applyBlinkers(true, true);
      } else if (dir === 'left') {
        applyBlinkers(true, false);
      } else {
        applyBlinkers(false, true);
      }
    },
    triggerHonkVisual() {
      honkAge = 0;
      honkRing.visible = true;
      honkRing.scale.set(1, 1, 1);
      honkRingMat.opacity = 0.9;
    },
    updateHonkVisual(dt: number) {
      if (honkAge >= 0.48) return;
      honkAge += dt;
      if (honkAge >= 0.48) {
        honkRing.visible = false;
        honkRingMat.opacity = 0;
        return;
      }
      const p = honkAge / 0.48;
      const sc = 1 + p * 3.1;
      honkRing.scale.set(sc, sc, 1);
      honkRingMat.opacity = (1 - p) * 0.88;
    },
  };
}

// Visible Realistic Traffic Jam Incident Rig: stalled Angkot mogok + hazard cones + blinking lights + mechanic/driver!
export function createJamBottleneckRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary
): JamBottleneckRig {
  const root = new THREE.Group();

  const stalledVeh = createVehicleRig(mats, true, 1);
  stalledVeh.setBraking(true);
  root.add(stalledVeh.root);

  // Orange road safety cones & reflective warning triangle behind the stalled vehicle.
  const coneMat = new THREE.MeshLambertMaterial({ color: '#f06a24' });
  const stripeMat = new THREE.MeshLambertMaterial({ color: '#f7f4eb' });
  const triMat = new THREE.MeshLambertMaterial({
    color: '#e83830',
    emissive: '#ff3b30',
    emissiveIntensity: 0.7,
  });

  const hazardProps: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Rear cone
    { geom: getSharedBoxGeometry(0.42, 0.08, 0.42), matIdx: 0, pos: [0.1, 0.04, -2.55] },
    { geom: getSharedBoxGeometry(0.28, 0.36, 0.28), matIdx: 0, pos: [0.1, 0.26, -2.55] },
    { geom: getSharedBoxGeometry(0.3, 0.09, 0.3), matIdx: 1, pos: [0.1, 0.3, -2.55] },
    // Front cone
    { geom: getSharedBoxGeometry(0.42, 0.08, 0.42), matIdx: 0, pos: [-0.25, 0.04, 2.35] },
    { geom: getSharedBoxGeometry(0.28, 0.36, 0.28), matIdx: 0, pos: [-0.25, 0.26, 2.35] },
    { geom: getSharedBoxGeometry(0.3, 0.09, 0.3), matIdx: 1, pos: [-0.25, 0.3, 2.35] },
    // Warning triangle stand
    { geom: getSharedBoxGeometry(0.55, 0.42, 0.07), matIdx: 2, pos: [-0.55, 0.24, -2.25] },
  ];
  const propsMesh = new THREE.Mesh(mergeTaggedBoxes(hazardProps), [coneMat, stripeMat, triMat]);
  propsMesh.castShadow = true;
  root.add(propsMesh);

  // Driver standing beside the stalled vehicle gesturing traffic to pass slowly.
  const driver = createHumanNpcRig(texPack, mats, {
    shirt: '#d67834',
    vestAccent: '#f2c14e',
    pants: '#252d3c',
    skin: '#d9a47c',
    hair: '#1e1917',
    hatColor: '#24344d',
    seed: 707,
  });
  driver.root.position.set(1.1, 0, 0.6);
  driver.root.rotation.y = Math.PI * 0.72;
  root.add(driver.root);

  return {
    root,
    updateAnim(dt: number, elapsed: number) {
      const blinkOn = Math.floor(elapsed * 2.6) % 2 === 0;
      stalledVeh.setHazardBlink(true, blinkOn);
      driver.rightArmPivot.rotation.x = -2.1;
      driver.rightArmPivot.rotation.z = Math.sin(elapsed * 7.0) * 0.38;
      driver.expression.update(dt, elapsed, 0);
    },
  };
}

// High-Visibility In-World Buyable/Interactable Marker (Glowing Ground Pad + Bobbing 3D Pin Badge!).
const buyMarkerTexCache = new Map<string, THREE.CanvasTexture>();

function getBuyMarkerTexture(
  label: string,
  sublabel: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const key = `${label}|${sublabel}|${bgHex}|${accentHex}`;
  const existing = buyMarkerTexCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 224;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Rounded high-contrast badge pill + crisp downward chevron pointer.
  const bx = 10;
  const by = 8;
  const bw = 204;
  const bh = 64;
  const r = 16;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + bw - r, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  ctx.lineTo(bx + bw, by + bh - r);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  ctx.lineTo(126, by + bh);
  ctx.lineTo(112, 90);
  ctx.lineTo(98, by + bh);
  ctx.lineTo(bx + r, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();

  ctx.fillStyle = bgHex;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accentHex;
  ctx.stroke();
  ctx.restore();

  // Key badge [G] on left inside pill.
  ctx.fillStyle = accentHex;
  ctx.fillRect(22, 22, 34, 36);
  ctx.fillStyle = '#11161f';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const keyChar = label === 'SERVIS' ? 'B' : label === 'RUMAH' ? 'H' : 'G';
  ctx.fillText(keyChar, 39, 41);

  // Primary bold label + secondary price/tag.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(label, 66, sublabel ? 32 : 41);

  if (sublabel) {
    ctx.fillStyle = accentHex;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(sublabel, 66, 54);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  buyMarkerTexCache.set(key, tex);
  return tex;
}

export function createBuyableMarkerRig(
  label: string,
  sublabel: string,
  bgHex: string,
  accentHex: string,
  pinHeight = 3.15
): BuyableMarkerRig {
  const root = new THREE.Group();

  // 1. Soft inner ground pad + crisp animated outer ring right on the pavement/curb!
  const padMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const padMesh = new THREE.Mesh(new THREE.CircleGeometry(1.18, 22), padMat);
  padMesh.rotation.x = -Math.PI / 2;
  padMesh.position.y = 0.045;
  root.add(padMesh);

  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.38, 24), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.055;
  root.add(ringMesh);

  // 2. Crisp floating billboard badge visible from isometric AND first-person angles!
  const spriteTex = getBuyMarkerTexture(label, sublabel, bgHex, accentHex);
  const spriteMat = new THREE.SpriteMaterial({
    map: spriteTex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const pinSprite = new THREE.Sprite(spriteMat);
  pinSprite.scale.set(2.15, 0.92, 1);
  pinSprite.position.set(0, pinHeight, 0);
  root.add(pinSprite);

  return {
    root,
    updateAnim(elapsed: number, hidePin = false) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
      const rScale = 0.96 + pulse * 0.1;
      ringMesh.scale.set(rScale, rScale, 1);
      ringMat.opacity = 0.68 + pulse * 0.28;
      padMat.opacity = 0.14 + pulse * 0.14;
      pinSprite.visible = !hidePin;
      if (!hidePin) {
        pinSprite.position.y = pinHeight + Math.sin(elapsed * 2.8) * 0.14;
      }
    },
  };
}

// Live 4-Way Indonesian Traffic Light Intersection (2 diagonal cantilever poles + glowing Red/Yellow/Green lenses!).
export function createTrafficLightRig(): TrafficLightRig {
  const root = new THREE.Group();
  const poleMat = new THREE.MeshLambertMaterial({ color: '#394352' });
  const stripeWhite = new THREE.MeshLambertMaterial({ color: '#edeae0' });
  const housingMat = new THREE.MeshLambertMaterial({ color: '#171c26' });

  const makeLensMat = (color: string) =>
    new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.08 });

  const nsRedMat = makeLensMat('#ff3b30');
  const nsYelMat = makeLensMat('#ffd13b');
  const nsGrnMat = makeLensMat('#28e070');

  const ewRedMat = makeLensMat('#ff3b30');
  const ewYelMat = makeLensMat('#ffd13b');
  const ewGrnMat = makeLensMat('#28e070');

  const addCornerPole = (px: number, pz: number, armDirX: number, armDirZ: number) => {
    const g = new THREE.Group();
    g.position.set(px, 0, pz);

    const base = new THREE.Mesh(getSharedBoxGeometry(0.26, 0.7, 0.26), stripeWhite);
    base.position.y = 0.35;
    g.add(base);

    const mast = new THREE.Mesh(getSharedBoxGeometry(0.2, 4.3, 0.2), poleMat);
    mast.position.y = 2.6;
    mast.castShadow = true;
    g.add(mast);

    const arm = new THREE.Mesh(getSharedBoxGeometry(1.75, 0.14, 0.14), poleMat);
    arm.position.set(armDirX * 0.85, 4.45, 0);
    g.add(arm);

    const nsBox = new THREE.Mesh(getSharedBoxGeometry(0.42, 1.06, 0.34), housingMat);
    nsBox.position.set(armDirX * 1.45, 4.15, 0);
    g.add(nsBox);

    const lensGeo = getSharedBoxGeometry(0.24, 0.24, 0.38);
    const nsR = new THREE.Mesh(lensGeo, nsRedMat);
    nsR.position.set(armDirX * 1.45, 4.45, 0);
    const nsY = new THREE.Mesh(lensGeo, nsYelMat);
    nsY.position.set(armDirX * 1.45, 4.15, 0);
    const nsG = new THREE.Mesh(lensGeo, nsGrnMat);
    nsG.position.set(armDirX * 1.45, 3.85, 0);
    g.add(nsR, nsY, nsG);

    const ewBox = new THREE.Mesh(getSharedBoxGeometry(0.34, 1.06, 0.42), housingMat);
    ewBox.position.set(0, 3.85, armDirZ * 0.42);
    g.add(ewBox);

    const lensGeoEW = getSharedBoxGeometry(0.38, 0.24, 0.24);
    const ewR = new THREE.Mesh(lensGeoEW, ewRedMat);
    ewR.position.set(0, 4.15, armDirZ * 0.42);
    const ewY = new THREE.Mesh(lensGeoEW, ewYelMat);
    ewY.position.set(0, 3.85, armDirZ * 0.42);
    const ewG = new THREE.Mesh(lensGeoEW, ewGrnMat);
    ewG.position.set(0, 3.55, armDirZ * 0.42);
    g.add(ewR, ewY, ewG);

    root.add(g);
  };

  addCornerPole(-3.9, -3.9, 1, 1);
  addCornerPole(3.9, 3.9, -1, -1);

  let lastKey = '';
  return {
    root,
    setSignals(ns: SignalColor, ew: SignalColor) {
      const k = `${ns}_${ew}`;
      if (k === lastKey) return;
      lastKey = k;
      nsRedMat.emissiveIntensity = ns === 'red' ? 2.6 : 0.08;
      nsYelMat.emissiveIntensity = ns === 'yellow' ? 2.6 : 0.08;
      nsGrnMat.emissiveIntensity = ns === 'green' ? 2.6 : 0.08;
      ewRedMat.emissiveIntensity = ew === 'red' ? 2.6 : 0.08;
      ewYelMat.emissiveIntensity = ew === 'yellow' ? 2.6 : 0.08;
      ewGrnMat.emissiveIntensity = ew === 'green' ? 2.6 : 0.08;
    },
  };
}

// Iconic Indonesian City Roundabout ("Bunderan Sinarjaya") with circular curb, dashed lane ring, greenery & Tugu Monument!
export function createRoundaboutIslandRig(
  mats: SharedMaterialLibrary,
  texPack: ProceduralTexturePack
): THREE.Group {
  const root = new THREE.Group();

  const dashMat = new THREE.MeshBasicMaterial({
    color: '#e8e4d8',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  const dashCount = 20;
  for (let i = 0; i < dashCount; i++) {
    const ang = (i / dashCount) * Math.PI * 2;
    const dash = new THREE.Mesh(getSharedPlaneGeometry(0.18, 0.95), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.rotation.z = -ang;
    dash.position.set(Math.cos(ang) * 6.05, 0.035, Math.sin(ang) * 6.05);
    root.add(dash);
  }

  const curbRed = new THREE.MeshLambertMaterial({ color: '#c43a32' });
  const curbWhite = new THREE.MeshLambertMaterial({ color: '#f2eee4' });
  const curbSegments = 24;
  for (let i = 0; i < curbSegments; i++) {
    const ang = (i / curbSegments) * Math.PI * 2;
    const blk = new THREE.Mesh(
      getSharedBoxGeometry(0.32, 0.24, 0.88),
      i % 2 === 0 ? curbRed : curbWhite
    );
    blk.position.set(Math.cos(ang) * 3.25, 0.12, Math.sin(ang) * 3.25);
    blk.rotation.y = -ang;
    blk.castShadow = true;
    root.add(blk);
  }

  const turfMesh = new THREE.Mesh(
    getSharedCylinderGeometry(3.12, 3.18, 0.2, 24),
    mats.foliageLowerMat
  );
  turfMesh.position.y = 0.1;
  turfMesh.receiveShadow = true;
  root.add(turfMesh);

  const waterRing = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 2.25, 24),
    new THREE.MeshStandardMaterial({
      color: '#469cd4',
      emissive: '#215c8a',
      emissiveIntensity: 0.35,
      roughness: 0.14,
      side: THREE.DoubleSide,
    })
  );
  waterRing.rotation.x = -Math.PI / 2;
  waterRing.position.y = 0.23;
  root.add(waterRing);

  const stoneMat = mats.stoneTrimMat;
  const creamMat = mats.gedungSateMat;
  const goldMat = new THREE.MeshLambertMaterial({
    color: '#f2c14e',
    emissive: '#e89b3c',
    emissiveIntensity: 0.55,
  });

  const tuguParts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(2.4, 0.45, 2.4), matIdx: 0, pos: [0, 0.42, 0] },
    { geom: getSharedBoxGeometry(1.65, 0.55, 1.65), matIdx: 1, pos: [0, 0.92, 0] },
    { geom: getSharedBoxGeometry(0.95, 2.55, 0.95), matIdx: 1, pos: [0, 2.45, 0] },
    { geom: getSharedBoxGeometry(1.18, 0.22, 1.18), matIdx: 2, pos: [0, 3.78, 0] },
    { geom: getSharedBoxGeometry(0.54, 1.05, 0.54), matIdx: 2, pos: [0, 4.4, 0] },
    { geom: getSharedBoxGeometry(0.28, 0.55, 0.28), matIdx: 3, pos: [0, 5.18, 0] },
  ];
  const tuguMesh = new THREE.Mesh(mergeTaggedBoxes(tuguParts), [
    stoneMat,
    creamMat,
    goldMat,
    sharedLampWarmMat,
  ]);
  tuguMesh.castShadow = true;
  tuguMesh.receiveShadow = true;
  root.add(tuguMesh);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bush = new THREE.Mesh(getSharedBoxGeometry(0.76, 0.58, 0.76), mats.foliageUpperMat);
    bush.position.set(Math.cos(a) * 2.55, 0.46, Math.sin(a) * 2.55);
    bush.castShadow = true;
    root.add(bush);
  }

  const crownHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texPack.haloWarmMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  crownHalo.scale.set(3.2, 3.2, 1);
  crownHalo.position.set(0, 5.15, 0);
  root.add(crownHalo);

  return root;
}

export function createCatRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  seed: number
): CatRig {
  const root = new THREE.Group();
  root.add(createContactAo(mats, 0.55, 0.65));

  const furMat = mats.getFabricMat('#d88a3c');
  const bellyMat = mats.getFabricMat('#f5ead6');

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.22;
  root.add(torsoPivot);

  torsoPivot.add(new THREE.Mesh(getSharedBoxGeometry(0.26, 0.22, 0.42), furMat));
  const chest = new THREE.Mesh(getSharedBoxGeometry(0.2, 0.16, 0.14), bellyMat);
  chest.position.set(0, -0.02, 0.16);
  torsoPivot.add(chest);

  const faceMat = new THREE.MeshLambertMaterial({ map: texPack.catFaces.normal });
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.14, 0.22);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.22, 0.22), [
    furMat,
    furMat,
    furMat,
    furMat,
    faceMat,
    furMat,
  ]);
  head.position.y = 0.08;
  headPivot.add(head);

  for (const ex of [-0.08, 0.08]) {
    const ear = new THREE.Mesh(getSharedBoxGeometry(0.07, 0.08, 0.06), furMat);
    ear.position.set(ex, 0.22, 0.01);
    headPivot.add(ear);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.06, -0.2);
  const tail = new THREE.Mesh(getSharedBoxGeometry(0.06, 0.28, 0.06), furMat);
  tail.position.set(0, 0.12, -0.04);
  tail.rotation.x = -0.35;
  tailPivot.add(tail);
  torsoPivot.add(tailPivot);

  const expression = attachExpressiveController(
    headPivot,
    torsoPivot,
    faceMat,
    texPack.catFaces,
    seed
  );

  return { root, torsoPivot, headPivot, tailPivot, expression };
}

export function createAngsanaTree(
  mats: SharedMaterialLibrary,
  scale = 1.0,
  seed = 0
): TreeRig {
  const root = new THREE.Group();
  root.add(createContactAo(mats, 2.5 * scale, 2.5 * scale));

  const variant = Math.abs(Math.round(seed * 13)) % 3;
  const s = scale;

  // Grounded square stone planter box (bak pohon kotak) + chunky branching voxel bark trunk!
  const trunkParts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(1.18 * s, 0.24 * s, 1.18 * s), matIdx: 1, pos: [0, 0.12 * s, 0] },
    { geom: getSharedBoxGeometry(0.92 * s, 0.18 * s, 0.92 * s), matIdx: 2, pos: [0, 0.2 * s, 0] },
    { geom: getSharedBoxGeometry(0.42 * s, 2.25 * s, 0.42 * s), matIdx: 0, pos: [0, 1.25 * s, 0] },
  ];
  if (variant === 0) {
    // Sturdy angled voxel side branches supporting broad Angsana shade crown.
    trunkParts.push(
      { geom: getSharedBoxGeometry(0.24 * s, 0.65 * s, 0.24 * s), matIdx: 0, pos: [0.34 * s, 2.05 * s, 0.14 * s], rot: [0, 0, -0.45] },
      { geom: getSharedBoxGeometry(0.24 * s, 0.62 * s, 0.24 * s), matIdx: 0, pos: [-0.32 * s, 1.98 * s, -0.16 * s], rot: [0, 0, 0.42] }
    );
  } else if (variant === 1) {
    // Forked twin-branch voxel Tabebuya flowering street tree.
    trunkParts.push(
      { geom: getSharedBoxGeometry(0.24 * s, 0.78 * s, 0.24 * s), matIdx: 0, pos: [-0.28 * s, 2.15 * s, 0.22 * s], rot: [0.32, 0, 0.35] },
      { geom: getSharedBoxGeometry(0.24 * s, 0.72 * s, 0.24 * s), matIdx: 0, pos: [0.28 * s, 2.1 * s, -0.2 * s], rot: [-0.3, 0, -0.35] }
    );
  }
  const soilDark = mats.getFabricMat('#4a3a2b');
  const trunk = new THREE.Mesh(mergeTaggedBoxes(trunkParts), [mats.barkMat, mats.stoneTrimMat, soilDark]);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  root.add(trunk);

  // Strictly blocky voxel multi-cluster foliage canopies (3 distinct Indonesian urban tree species!).
  const canopyPivot = new THREE.Group();
  canopyPivot.position.y = 2.15 * s;
  root.add(canopyPivot);

  if (variant === 0) {
    // Species A: Lush multi-cluster voxel Angsana shade tree (7 asymmetrical stepped cubes!).
    const canopyGeom = mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(2.25 * s, 0.78 * s, 2.15 * s), matIdx: 0, pos: [0, 0.42 * s, 0] },
      { geom: getSharedBoxGeometry(1.35 * s, 0.72 * s, 1.35 * s), matIdx: 0, pos: [0.78 * s, 0.52 * s, 0.45 * s] },
      { geom: getSharedBoxGeometry(1.25 * s, 0.68 * s, 1.3 * s), matIdx: 0, pos: [-0.75 * s, 0.48 * s, -0.42 * s] },
      { geom: getSharedBoxGeometry(1.75 * s, 0.72 * s, 1.65 * s), matIdx: 1, pos: [0.12 * s, 1.05 * s, -0.08 * s] },
      { geom: getSharedBoxGeometry(1.12 * s, 0.58 * s, 1.12 * s), matIdx: 1, pos: [-0.55 * s, 1.12 * s, 0.48 * s] },
      { geom: getSharedBoxGeometry(1.05 * s, 0.52 * s, 1.05 * s), matIdx: 1, pos: [0.22 * s, 1.56 * s, 0.1 * s] },
    ]);
    const canopyMesh = new THREE.Mesh(canopyGeom, [mats.foliageLowerMat, mats.foliageUpperMat]);
    canopyMesh.castShadow = true;
    canopyPivot.add(canopyMesh);
  } else if (variant === 1) {
    // Species B: Voxel Tabebuya tree dotted with crisp blocky yellow/pink flower clusters!
    const blossomMat = mats.getFabricMat(Math.round(seed * 7) % 2 === 0 ? '#f0c446' : '#e88aa6');
    const canopyGeom = mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(2.1 * s, 0.7 * s, 2.05 * s), matIdx: 0, pos: [0, 0.45 * s, 0] },
      { geom: getSharedBoxGeometry(1.55 * s, 0.66 * s, 1.55 * s), matIdx: 1, pos: [-0.15 * s, 1.02 * s, 0.12 * s] },
      { geom: getSharedBoxGeometry(0.95 * s, 0.48 * s, 0.95 * s), matIdx: 1, pos: [0.2 * s, 1.48 * s, -0.1 * s] },
      // Blocky blossom accents across crown corners
      { geom: getSharedBoxGeometry(0.68 * s, 0.36 * s, 0.68 * s), matIdx: 2, pos: [0.85 * s, 0.72 * s, 0.58 * s] },
      { geom: getSharedBoxGeometry(0.64 * s, 0.36 * s, 0.64 * s), matIdx: 2, pos: [-0.82 * s, 0.75 * s, -0.45 * s] },
      { geom: getSharedBoxGeometry(0.58 * s, 0.34 * s, 0.58 * s), matIdx: 2, pos: [-0.35 * s, 1.38 * s, 0.55 * s] },
      { geom: getSharedBoxGeometry(0.54 * s, 0.32 * s, 0.54 * s), matIdx: 2, pos: [0.48 * s, 1.32 * s, -0.52 * s] },
    ]);
    const canopyMesh = new THREE.Mesh(canopyGeom, [mats.foliageLowerMat, mats.foliageUpperMat, blossomMat]);
    canopyMesh.castShadow = true;
    canopyPivot.add(canopyMesh);
  } else {
    // Species C: Tall stepped Ketapang Kencana / Cemara voxel tier tree (4 crisp layered square tiers!).
    const canopyGeom = mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(2.35 * s, 0.46 * s, 2.35 * s), matIdx: 0, pos: [0, 0.25 * s, 0] },
      { geom: getSharedBoxGeometry(1.85 * s, 0.46 * s, 1.85 * s), matIdx: 0, pos: [0, 0.82 * s, 0] },
      { geom: getSharedBoxGeometry(1.32 * s, 0.44 * s, 1.32 * s), matIdx: 1, pos: [0, 1.36 * s, 0] },
      { geom: getSharedBoxGeometry(0.76 * s, 0.44 * s, 0.76 * s), matIdx: 1, pos: [0, 1.86 * s, 0] },
    ]);
    const canopyMesh = new THREE.Mesh(canopyGeom, [mats.foliageLowerMat, mats.foliageUpperMat]);
    canopyMesh.castShadow = true;
    canopyPivot.add(canopyMesh);
  }

  return { root, canopyPivot, phase: seed };
}

export function createStreetLamp(mats: SharedMaterialLibrary): THREE.Group {
  const root = new THREE.Group();

  // Merged cast-iron lamp post + lantern bulb into 1 mesh using shared global materials.
  const lampGeom = mergeTaggedBoxes([
    { geom: getSharedBoxGeometry(0.32, 0.4, 0.32), matIdx: 0, pos: [0, 0.2, 0] },
    { geom: getSharedBoxGeometry(0.14, 3.1, 0.14), matIdx: 0, pos: [0, 1.85, 0] },
    { geom: getSharedBoxGeometry(0.12, 0.12, 0.72), matIdx: 0, pos: [0, 3.32, 0.32] },
    { geom: getSharedBoxGeometry(0.28, 0.32, 0.28), matIdx: 1, pos: [0, 3.16, 0.62] },
  ]);
  root.add(new THREE.Mesh(lampGeom, [mats.poleMat, mats.lampBulbMat]));

  const halo = new THREE.Sprite(mats.lampHaloMat);
  halo.scale.set(2.3, 2.3, 1);
  halo.position.set(0, 3.16, 0.62);
  root.add(halo);

  const wetReflection = new THREE.Mesh(getSharedPlaneGeometry(2.8, 3.6), mats.lampReflectMat);
  wetReflection.rotation.x = -Math.PI / 2;
  wetReflection.position.set(0, 0.032, 0.75);
  root.add(wetReflection);

  return root;
}

export function createGapuraGang(mats: SharedMaterialLibrary, width: number): THREE.Mesh {
  const half = width * 0.5;
  const geom = mergeTaggedBoxes([
    { geom: getSharedBoxGeometry(0.44, 3.3, 0.44), matIdx: 0, pos: [-half, 1.65, 0] },
    { geom: getSharedBoxGeometry(0.44, 3.3, 0.44), matIdx: 0, pos: [half, 1.65, 0] },
    { geom: getSharedBoxGeometry(width + 0.5, 0.64, 0.48), matIdx: 1, pos: [0, 3.35, 0] },
    { geom: getSharedBoxGeometry(width * 0.58, 0.26, 0.52), matIdx: 2, pos: [0, 3.78, 0] },
  ]);
  const mesh = new THREE.Mesh(geom, [mats.gapuraPillarMat, mats.gapuraArchMat, mats.bengkelSignMat]);
  mesh.castShadow = true;
  return mesh;
}

export function createClothesline(
  mats: SharedMaterialLibrary,
  span: number,
  seed: number
): ClotheslineRig {
  const root = new THREE.Group();
  const half = span * 0.5;
  // Two sturdy grounded bamboo/iron posts keep the line anchored on earth (never floating!).
  const postsGeom = mergeTaggedBoxes([
    { geom: getSharedBoxGeometry(0.11, 3.08, 0.11), matIdx: 0, pos: [-half, 1.54, 0] },
    { geom: getSharedBoxGeometry(0.11, 3.08, 0.11), matIdx: 0, pos: [half, 1.54, 0] },
    { geom: getSharedBoxGeometry(0.24, 0.18, 0.24), matIdx: 1, pos: [-half, 0.09, 0] },
    { geom: getSharedBoxGeometry(0.24, 0.18, 0.24), matIdx: 1, pos: [half, 0.09, 0] },
    { geom: getSharedBoxGeometry(span, 0.04, 0.04), matIdx: 1, pos: [0, 2.95, 0] },
  ]);
  root.add(new THREE.Mesh(postsGeom, [mats.barkMat, sharedDarkMetalMat]));

  const clotheslinePivot = new THREE.Group();
  clotheslinePivot.position.y = 2.95;
  root.add(clotheslinePivot);

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [];
  const count = 4;
  for (let i = 0; i < count; i++) {
    const t = -span * 0.34 + (i / (count - 1)) * span * 0.68;
    parts.push({
      geom: getSharedBoxGeometry(0.42, 0.54, 0.08),
      matIdx: (i + Math.floor(seed)) % mats.clothMats.length,
      pos: [t, -0.3, 0],
    });
  }
  clotheslinePivot.add(new THREE.Mesh(mergeTaggedBoxes(parts), mats.clothMats));

  return { root, clotheslinePivot, phase: seed };
}

export function createGedungSateLandmark(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(11.6, 0.6, 6.2), matIdx: 2, pos: [0, 0.3, 0] },
    { geom: getSharedBoxGeometry(10.8, 3.6, 5.2), matIdx: 0, pos: [0, 2.4, 0] },
    { geom: getSharedBoxGeometry(11.2, 0.9, 5.6), matIdx: 1, pos: [0, 4.65, 0] },
    { geom: getSharedBoxGeometry(3.4, 2.4, 3.4), matIdx: 0, pos: [0, 6.1, 0] },
    { geom: getSharedConeGeometry(2.6, 1.7, 4), matIdx: 1, pos: [0, 8.15, 0], rot: [0, Math.PI / 4, 0] },
    { geom: getSharedBoxGeometry(0.16, 2.2, 0.16), matIdx: 4, pos: [0, 9.9, 0] },
  ];
  for (let i = 0; i < 6; i++) {
    parts.push({ geom: getSharedBoxGeometry(0.32, 0.14, 0.32), matIdx: 4, pos: [0, 9.15 + i * 0.26, 0] });
  }
  for (let ix = -4; ix <= 4; ix += 2) {
    parts.push({ geom: getSharedBoxGeometry(1.05, 1.35, 0.16), matIdx: 3, pos: [ix, 2.55, 2.62] });
    parts.push({ geom: getSharedBoxGeometry(1.05, 1.35, 0.16), matIdx: 3, pos: [ix, 2.55, -2.62] });
  }

  const opaqueMaterials: THREE.Material[] = [
    mats.gedungSateMat,
    mats.roofMat,
    mats.stoneTrimMat,
    mats.windowMat,
    mats.spireGoldMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.gedungSateCutawayMat,
    mats.roofCutawayMat,
    mats.stoneTrimCutawayMat,
    mats.windowCutawayMat,
    mats.spireGoldMat,
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'BALAI MENARA', bg: '#1e3545', fg: '#f7f1e1', accent: '#d9aa4e' },
      4.4,
      0.72,
      0,
      4.02,
      2.72
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

export function createColonialRuko(
  mats: SharedMaterialLibrary,
  width: number,
  height: number,
  depth: number,
  styleSeed: number,
  texPack?: ProceduralTexturePack,
  sign?: SignSpec
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const wallIdx = styleSeed % mats.rukoWallMats.length;
  const awningIdx = styleSeed % mats.awningMats.length;

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(width, height, depth), matIdx: 0, pos: [0, height * 0.5, 0] },
    { geom: getSharedBoxGeometry(width + 0.12, 0.34, depth + 0.12), matIdx: 1, pos: [0, height + 0.16, 0] },
    {
      geom: getSharedBoxGeometry(width * 0.84, 0.16, 0.68),
      matIdx: 2,
      pos: [0, 1.78, depth * 0.5 + 0.26],
      rot: [0.25, 0, 0],
    },
  ];

  const windowCols = Math.max(1, Math.floor(width / 1.9));
  for (let i = 0; i < windowCols; i++) {
    const wx =
      -width * 0.34 +
      (windowCols === 1 ? width * 0.34 : (i / (windowCols - 1)) * width * 0.68);
    parts.push({
      geom: getSharedBoxGeometry(0.85, 0.92, 0.14),
      matIdx: 3,
      pos: [wx, Math.max(2.3, height - 1.15), depth * 0.5 + 0.04],
    });
    parts.push({
      geom: getSharedBoxGeometry(0.95, 1.05, 0.14),
      matIdx: 3,
      pos: [wx, 0.92, depth * 0.5 + 0.04],
    });
  }

  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[wallIdx],
    mats.roofMat,
    mats.awningMats[awningIdx],
    mats.windowMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[wallIdx],
    mats.roofCutawayMat,
    mats.awningCutawayMats[awningIdx],
    mats.windowCutawayMat,
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack && sign) {
    attachSignboard(
      mesh,
      texPack,
      sign,
      Math.max(1.8, width - 0.32),
      0.54,
      0,
      2.18,
      depth * 0.5 + 0.14
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

export function createWarungTenda(
  mats: SharedMaterialLibrary,
  styleSeed: number
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const tIdx = styleSeed % mats.tarpMats.length;
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(2.8, 0.95, 1.2), matIdx: 0, pos: [0, 0.48, -0.3] },
    { geom: getSharedBoxGeometry(3.4, 0.26, 2.4), matIdx: 1, pos: [0, 2.35, 0] },
    { geom: getSharedBoxGeometry(0.1, 2.3, 0.1), matIdx: 2, pos: [-1.55, 1.15, -1.05] },
    { geom: getSharedBoxGeometry(0.1, 2.3, 0.1), matIdx: 2, pos: [1.55, 1.15, -1.05] },
    { geom: getSharedBoxGeometry(0.1, 2.3, 0.1), matIdx: 2, pos: [-1.55, 1.15, 1.05] },
    { geom: getSharedBoxGeometry(0.1, 2.3, 0.1), matIdx: 2, pos: [1.55, 1.15, 1.05] },
    { geom: getSharedBoxGeometry(0.24, 0.24, 0.24), matIdx: 3, pos: [0, 2.1, 0.2] },
  ];

  const opaqueMaterials: THREE.Material[] = [
    mats.woodPlankMat,
    mats.tarpMats[tIdx],
    sharedDarkMetalMat,
    sharedLampWarmMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.woodPlankCutawayMat,
    mats.tarpCutawayMats[tIdx],
    sharedDarkMetalMat,
    sharedLampWarmMat,
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  return { mesh, opaqueMaterials, cutawayMaterials };
}

export function createBengkelStall(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(4.4, 2.9, 3.0), matIdx: 0, pos: [0, 1.45, -0.4] },
    { geom: getSharedBoxGeometry(5.0, 0.24, 4.4), matIdx: 1, pos: [0, 3.0, 0.35] },
    { geom: getSharedBoxGeometry(2.1, 1.5, 0.14), matIdx: 3, pos: [0, 1.35, 1.12] },
  ];

  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[4],
    mats.bengkelRoofMat,
    mats.bengkelSignMat,
    mats.windowMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[4],
    mats.bengkelRoofCutawayMat,
    mats.bengkelSignMat,
    mats.windowCutawayMat,
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'BENGKEL KANG UJANG', bg: '#1e3a59', fg: '#ffffff', accent: '#f2a83b' },
      4.3,
      0.68,
      0,
      3.48,
      2.52
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

export function createWarkopHangout(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack,
  signText = 'WARKOP MANG ODING'
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  // Cozy roadside Warkop & Ojol hangout with tarpaulin roof, counter, coffee pots, and long benches.
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(4.2, 0.98, 1.3), matIdx: 0, pos: [0, 0.49, -1.1] },
    { geom: getSharedBoxGeometry(5.0, 0.24, 3.8), matIdx: 1, pos: [0, 2.55, -0.2] },
    { geom: getSharedBoxGeometry(0.12, 2.5, 0.12), matIdx: 2, pos: [-2.35, 1.25, -1.9] },
    { geom: getSharedBoxGeometry(0.12, 2.5, 0.12), matIdx: 2, pos: [2.35, 1.25, -1.9] },
    { geom: getSharedBoxGeometry(0.12, 2.5, 0.12), matIdx: 2, pos: [-2.35, 1.25, 1.5] },
    { geom: getSharedBoxGeometry(0.12, 2.5, 0.12), matIdx: 2, pos: [2.35, 1.25, 1.5] },
    // Long wooden ojol benches (bangku panjang).
    { geom: getSharedBoxGeometry(3.4, 0.14, 0.46), matIdx: 0, pos: [0, 0.48, 0.72] },
    { geom: getSharedBoxGeometry(0.16, 0.46, 0.4), matIdx: 0, pos: [-1.4, 0.23, 0.72] },
    { geom: getSharedBoxGeometry(0.16, 0.46, 0.4), matIdx: 0, pos: [1.4, 0.23, 0.72] },
    { geom: getSharedBoxGeometry(0.28, 0.28, 0.28), matIdx: 4, pos: [0, 2.26, 0.15] },
  ];

  const opaqueMaterials: THREE.Material[] = [
    mats.woodPlankMat,
    mats.tarpMats[2],
    sharedDarkMetalMat,
    mats.bengkelSignMat,
    sharedLampWarmMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.woodPlankCutawayMat,
    mats.tarpCutawayMats[2],
    sharedDarkMetalMat,
    mats.bengkelSignMat,
    sharedLampWarmMat,
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: signText, bg: '#214d3a', fg: '#fff6e0', accent: '#e89b3c' },
      3.9,
      0.62,
      0,
      2.96,
      1.68
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

export function createFlyoverStructure(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  spec: {
    deckMinX: number;
    deckMaxX: number;
    rampWestMinX: number;
    rampEastMaxX: number;
    minZ: number;
    maxZ: number;
    deckHeight: number;
  }
): { group: THREE.Group; pillarPositions: { x: number; z: number }[] } {
  const group = new THREE.Group();
  const deckW = spec.deckMaxX - spec.deckMinX;
  const deckZ = (spec.minZ + spec.maxZ) * 0.5;
  const widthZ = spec.maxZ - spec.minZ;
  const deckCenterX = (spec.deckMinX + spec.deckMaxX) * 0.5;

  const roadTex = texPack.asphaltMap.clone();
  roadTex.repeat.set(10, 2);
  roadTex.needsUpdate = true;
  const deckRoadMat = new THREE.MeshLambertMaterial({ map: roadTex });
  const concreteMat = mats.stoneTrimMat;
  const guardrailMat = mats.getFabricMat('#d8d3c8');
  const stripeAmberMat = mats.bengkelSignMat;

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [];
  const pillarPositions: { x: number; z: number }[] = [];

  // Elevated deck slab + asphalt surface + safety guardrails.
  parts.push({
    geom: getSharedBoxGeometry(deckW, 0.42, widthZ),
    matIdx: 1,
    pos: [deckCenterX, spec.deckHeight - 0.22, deckZ],
  });
  parts.push({
    geom: getSharedBoxGeometry(deckW, 0.06, widthZ - 0.4),
    matIdx: 0,
    pos: [deckCenterX, spec.deckHeight + 0.01, deckZ],
  });
  for (const side of [-1, 1]) {
    parts.push({
      geom: getSharedBoxGeometry(deckW, 0.52, 0.24),
      matIdx: 2,
      pos: [deckCenterX, spec.deckHeight + 0.26, deckZ + side * (widthZ * 0.5 - 0.14)],
    });
    parts.push({
      geom: getSharedBoxGeometry(deckW, 0.12, 0.28),
      matIdx: 3,
      pos: [deckCenterX, spec.deckHeight + 0.42, deckZ + side * (widthZ * 0.5 - 0.14)],
    });
  }

  // Smoothly angled West & East access ramps.
  const westLen = spec.deckMinX - spec.rampWestMinX;
  const westHyp = Math.hypot(westLen, spec.deckHeight);
  const westSlope = Math.atan2(spec.deckHeight, westLen);
  const westMidX = (spec.rampWestMinX + spec.deckMinX) * 0.5;

  parts.push({
    geom: getSharedBoxGeometry(westHyp, 0.36, widthZ),
    matIdx: 1,
    pos: [westMidX, spec.deckHeight * 0.5 - 0.18, deckZ],
    rot: [0, 0, westSlope],
  });
  parts.push({
    geom: getSharedBoxGeometry(westHyp, 0.06, widthZ - 0.4),
    matIdx: 0,
    pos: [westMidX, spec.deckHeight * 0.5 + 0.02, deckZ],
    rot: [0, 0, westSlope],
  });

  const eastLen = spec.rampEastMaxX - spec.deckMaxX;
  const eastHyp = Math.hypot(eastLen, spec.deckHeight);
  const eastSlope = -Math.atan2(spec.deckHeight, eastLen);
  const eastMidX = (spec.deckMaxX + spec.rampEastMaxX) * 0.5;

  parts.push({
    geom: getSharedBoxGeometry(eastHyp, 0.36, widthZ),
    matIdx: 1,
    pos: [eastMidX, spec.deckHeight * 0.5 - 0.18, deckZ],
    rot: [0, 0, eastSlope],
  });
  parts.push({
    geom: getSharedBoxGeometry(eastHyp, 0.06, widthZ - 0.4),
    matIdx: 0,
    pos: [eastMidX, spec.deckHeight * 0.5 + 0.02, deckZ],
    rot: [0, 0, eastSlope],
  });

  // Sturdy support piers placed ONLY at edges so traffic flows freely underneath.
  const pierXs = [spec.deckMinX + 1.2, spec.deckMaxX - 1.2];
  for (const px of pierXs) {
    for (const side of [-1, 1]) {
      const pz = deckZ + side * (widthZ * 0.5 - 0.5);
      parts.push({
        geom: getSharedBoxGeometry(0.95, spec.deckHeight - 0.2, 0.95),
        matIdx: 1,
        pos: [px, (spec.deckHeight - 0.2) * 0.5, pz],
      });
      pillarPositions.push({ x: px, z: pz });
    }
  }

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    deckRoadMat,
    concreteMat,
    guardrailMat,
    stripeAmberMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return { group, pillarPositions };
}

// Fase 8: Cozy Kontrakan home base in Gang Tikus RT 04 with terrace canopy & plastic stools.
export function createKontrakanHouse(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(4.6, 3.0, 3.4), matIdx: 0, pos: [0, 1.5, -0.4] },
    { geom: getSharedBoxGeometry(5.0, 0.45, 3.8), matIdx: 1, pos: [0, 3.2, -0.4] },
    // Front terrace awning & posts.
    { geom: getSharedBoxGeometry(4.4, 0.16, 1.6), matIdx: 2, pos: [0, 2.38, 2.0], rot: [0.16, 0, 0] },
    { geom: getSharedBoxGeometry(0.12, 2.3, 0.12), matIdx: 3, pos: [-2.0, 1.15, 2.65] },
    { geom: getSharedBoxGeometry(0.12, 2.3, 0.12), matIdx: 3, pos: [2.0, 1.15, 2.65] },
    // Wooden door, glowing window, & porch lamp.
    { geom: getSharedBoxGeometry(0.95, 1.85, 0.12), matIdx: 4, pos: [-0.9, 0.92, 1.32] },
    { geom: getSharedBoxGeometry(1.15, 0.95, 0.12), matIdx: 5, pos: [1.05, 1.48, 1.32] },
    { geom: getSharedBoxGeometry(0.24, 0.24, 0.24), matIdx: 6, pos: [0, 2.18, 1.55] },
    // Two cozy plastic terrace stools.
    { geom: getSharedBoxGeometry(0.42, 0.42, 0.42), matIdx: 2, pos: [1.1, 0.21, 2.05] },
    { geom: getSharedBoxGeometry(0.42, 0.42, 0.42), matIdx: 2, pos: [1.75, 0.21, 2.05] },
  ];

  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[0],
    mats.roofMat,
    mats.awningMats[0],
    sharedDarkMetalMat,
    mats.woodPlankMat,
    mats.windowMat,
    sharedLampWarmMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[0],
    mats.roofCutawayMat,
    mats.awningCutawayMats[0],
    sharedDarkMetalMat,
    mats.woodPlankCutawayMat,
    mats.windowCutawayMat,
    sharedLampWarmMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'KONTRAKAN RT 04', bg: '#8a3e24', fg: '#fff6e0', accent: '#f2b857' },
      3.5,
      0.56,
      0,
      2.75,
      2.65
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Fase 8: SPBU Tirtawangi red-white station canopy + 2 glowing dispenser islands (open forecourt!).
export function createSpbuStation(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const redMat = mats.getFabricMat('#c4352e');
  const redCut = makeCutaway(redMat);
  const whiteMat = mats.getFabricMat('#f2efe8');
  const whiteCut = makeCutaway(whiteMat);
  const blueMat = mats.getFabricMat('#1f589c');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Elevated red-white canopy roof (widened for full dual car + motorbike drive-through lanes).
    { geom: getSharedBoxGeometry(8.6, 0.56, 7.8), matIdx: 0, pos: [0, 3.9, 0] },
    { geom: getSharedBoxGeometry(8.8, 0.16, 8.0), matIdx: 1, pos: [0, 3.55, 0] },
    // 4 corner canopy pillars clear of North car bay (-1.98) and South motorbike bay (+2.02).
    { geom: getSharedBoxGeometry(0.42, 3.55, 0.42), matIdx: 1, pos: [-3.75, 1.77, -3.35] },
    { geom: getSharedBoxGeometry(0.42, 3.55, 0.42), matIdx: 1, pos: [3.75, 1.77, -3.35] },
    { geom: getSharedBoxGeometry(0.42, 3.55, 0.42), matIdx: 1, pos: [-3.75, 1.77, 3.35] },
    { geom: getSharedBoxGeometry(0.42, 3.55, 0.42), matIdx: 1, pos: [3.75, 1.77, 3.35] },
    // Central pump island + 2 glowing fuel dispensers + safety APAR extinguisher box.
    { geom: getSharedBoxGeometry(4.8, 0.24, 1.05), matIdx: 1, pos: [0, 0.12, 0] },
    { geom: getSharedBoxGeometry(0.75, 1.55, 0.56), matIdx: 0, pos: [-1.35, 0.98, 0] },
    { geom: getSharedBoxGeometry(0.75, 1.55, 0.56), matIdx: 2, pos: [1.35, 0.98, 0] },
    { geom: getSharedBoxGeometry(0.54, 0.34, 0.6), matIdx: 3, pos: [-1.35, 1.32, 0] },
    { geom: getSharedBoxGeometry(0.54, 0.34, 0.6), matIdx: 3, pos: [1.35, 1.32, 0] },
    { geom: getSharedBoxGeometry(0.32, 0.72, 0.32), matIdx: 0, pos: [0, 0.6, 0] },
    // Glowing canopy downlights over both drive-through lanes.
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.5), matIdx: 3, pos: [-1.9, 3.45, -1.6] },
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.5), matIdx: 3, pos: [1.9, 3.45, -1.6] },
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.5), matIdx: 3, pos: [-1.9, 3.45, 1.6] },
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.5), matIdx: 3, pos: [1.9, 3.45, 1.6] },
  ];

  const opaqueMaterials: THREE.Material[] = [redMat, whiteMat, blueMat, sharedLampWarmMat];
  const cutawayMaterials: THREE.Material[] = [redCut, whiteCut, blueMat, sharedLampWarmMat];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'SPBU SINARJAYA', bg: '#b82520', fg: '#ffffff', accent: '#1f589c' },
      5.8,
      0.74,
      0,
      3.92,
      3.95
    );
    attachSignboard(
      mesh,
      texPack,
      { text: 'SPBU SINARJAYA', bg: '#b82520', fg: '#ffffff', accent: '#1f589c' },
      5.8,
      0.74,
      0,
      3.92,
      -3.95,
      Math.PI
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Fase 8: Roadside Pertamini / bottled fuel eceran stall (fast emergency refill).
export function createEceranStall(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): THREE.Mesh {
  const redMat = mats.getFabricMat('#c4352e');
  const bottleMat = mats.getFabricMat('#e8b243');
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(1.4, 1.25, 0.8), matIdx: 0, pos: [0, 0.62, 0] },
    { geom: getSharedBoxGeometry(1.6, 0.14, 1.1), matIdx: 1, pos: [0, 1.85, 0] },
    { geom: getSharedBoxGeometry(0.08, 1.8, 0.08), matIdx: 2, pos: [-0.68, 0.9, -0.35] },
    { geom: getSharedBoxGeometry(0.08, 1.8, 0.08), matIdx: 2, pos: [0.68, 0.9, -0.35] },
    { geom: getSharedBoxGeometry(0.18, 0.36, 0.18), matIdx: 3, pos: [-0.36, 1.42, 0.12] },
    { geom: getSharedBoxGeometry(0.18, 0.36, 0.18), matIdx: 3, pos: [0, 1.42, 0.12] },
    { geom: getSharedBoxGeometry(0.18, 0.36, 0.18), matIdx: 3, pos: [0.36, 1.42, 0.12] },
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.woodPlankMat,
    redMat,
    sharedDarkMetalMat,
    bottleMat,
  ]);
  mesh.castShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'BENSIN ECERAN', bg: '#b82822', fg: '#ffffff', accent: '#f2c14e' },
      1.55,
      0.38,
      0,
      2.12,
      0.56
    );
  }
  return mesh;
}

// Fase 8: Warung Makan Tirtawangi with food glass showcase & rain shelter canopy.
export function createWarungMakan(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(4.8, 2.8, 3.2), matIdx: 0, pos: [0, 1.4, -0.4] },
    { geom: getSharedBoxGeometry(5.2, 0.42, 3.6), matIdx: 1, pos: [0, 3.0, -0.4] },
    { geom: getSharedBoxGeometry(4.9, 0.18, 2.0), matIdx: 2, pos: [0, 2.38, 1.9], rot: [0.14, 0, 0] },
    { geom: getSharedBoxGeometry(2.4, 1.15, 0.72), matIdx: 3, pos: [-0.6, 0.58, 1.55] },
    { geom: getSharedBoxGeometry(0.26, 0.26, 0.26), matIdx: 5, pos: [0, 2.15, 1.85] },
  ];
  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[1],
    mats.roofMat,
    mats.awningMats[1],
    mats.woodPlankMat,
    mats.bengkelSignMat,
    sharedLampWarmMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[1],
    mats.roofCutawayMat,
    mats.awningCutawayMats[1],
    mats.woodPlankCutawayMat,
    mats.bengkelSignMat,
    sharedLampWarmMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'WARUNG BU TATI', bg: '#9e3525', fg: '#fff8e6', accent: '#f2c14e' },
      3.9,
      0.64,
      0,
      2.82,
      2.85
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Fase 8: Sekolah Negeri Tirtawangi (cream/green classroom wing, portico & flagpole).
export function createSchoolBuilding(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const greenTrim = mats.getFabricMat('#267052');
  const greenCut = makeCutaway(greenTrim);
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(9.2, 3.6, 4.2), matIdx: 0, pos: [0, 1.8, -0.5] },
    { geom: getSharedBoxGeometry(9.6, 0.65, 4.6), matIdx: 1, pos: [0, 3.92, -0.5] },
    { geom: getSharedBoxGeometry(9.3, 0.42, 4.3), matIdx: 2, pos: [0, 0.21, -0.5] },
    // Front entrance portico.
    { geom: getSharedBoxGeometry(3.2, 0.32, 1.8), matIdx: 2, pos: [0, 2.65, 2.4] },
    { geom: getSharedBoxGeometry(0.24, 2.6, 0.24), matIdx: 0, pos: [-1.4, 1.3, 3.1] },
    { geom: getSharedBoxGeometry(0.24, 2.6, 0.24), matIdx: 0, pos: [1.4, 1.3, 3.1] },
    // Flagpole + fluttering school flag in courtyard.
    { geom: getSharedBoxGeometry(0.08, 5.2, 0.08), matIdx: 5, pos: [3.6, 2.6, 2.8] },
    { geom: getSharedBoxGeometry(1.05, 0.34, 0.06), matIdx: 6, pos: [4.12, 4.95, 2.8] },
    { geom: getSharedBoxGeometry(1.05, 0.34, 0.06), matIdx: 0, pos: [4.12, 4.61, 2.8] },
    // Courtyard mini basketball hoop on west wing.
    { geom: getSharedBoxGeometry(0.12, 3.1, 0.12), matIdx: 5, pos: [-3.9, 1.55, 2.9] },
    { geom: getSharedBoxGeometry(1.15, 0.72, 0.08), matIdx: 0, pos: [-3.9, 3.05, 3.02] },
    { geom: getSharedBoxGeometry(0.45, 0.08, 0.42), matIdx: 6, pos: [-3.9, 2.84, 3.24] },
  ];
  for (const wx of [-3.4, -1.8, 1.8, 3.4]) {
    parts.push({ geom: getSharedBoxGeometry(1.1, 1.15, 0.14), matIdx: 3, pos: [wx, 1.95, 1.62] });
  }
  const flagRedMat = mats.getFabricMat('#c9342c');
  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[0],
    mats.roofMat,
    greenTrim,
    mats.windowMat,
    mats.bengkelSignMat,
    sharedDarkMetalMat,
    flagRedMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[0],
    mats.roofCutawayMat,
    greenCut,
    mats.windowCutawayMat,
    mats.bengkelSignMat,
    sharedDarkMetalMat,
    flagRedMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'SEKOLAH NEGERI', bg: '#1d5a42', fg: '#ffffff', accent: '#f2c14e' },
      4.1,
      0.66,
      0,
      3.16,
      3.28
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Fase 8: Colorful PKL Culinary Stall / Gerobak with warm hanging bulb (single draw call!).
export function createPklStall(mats: SharedMaterialLibrary, variant: number): THREE.Mesh {
  const tarpIdx = variant % mats.tarpMats.length;
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(2.1, 0.92, 0.95), matIdx: 0, pos: [0, 0.46, 0] },
    { geom: getSharedBoxGeometry(2.45, 0.18, 1.65), matIdx: 1, pos: [0, 2.15, 0.08] },
    { geom: getSharedBoxGeometry(0.08, 2.1, 0.08), matIdx: 2, pos: [-1.05, 1.05, -0.5] },
    { geom: getSharedBoxGeometry(0.08, 2.1, 0.08), matIdx: 2, pos: [1.05, 1.05, -0.5] },
    { geom: getSharedBoxGeometry(0.08, 2.1, 0.08), matIdx: 2, pos: [-1.05, 1.05, 0.65] },
    { geom: getSharedBoxGeometry(0.08, 2.1, 0.08), matIdx: 2, pos: [1.05, 1.05, 0.65] },
    { geom: getSharedBoxGeometry(0.22, 0.22, 0.22), matIdx: 3, pos: [0, 1.92, 0.15] },
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.woodPlankMat,
    mats.tarpMats[tarpIdx],
    sharedDarkMetalMat,
    sharedLampWarmMat,
  ]);
  mesh.castShadow = true;
  return mesh;
}

// Fase 10: Lightweight single-mesh roadside parked vehicle (car or motor) for chaotic roadside parking.
export function createParkedVehicle(
  mats: SharedMaterialLibrary,
  isCar: boolean,
  paletteIdx: number
): THREE.Mesh {
  if (!isCar) {
    const bodyColors = ['#2e6e58', '#a84239', '#2b4d78', '#333b4a'];
    const bikeMat = mats.getFabricMat(bodyColors[paletteIdx % bodyColors.length]);
    const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
      { geom: getSharedBoxGeometry(0.52, 0.52, 1.35), matIdx: 0, pos: [0, 0.46, 0] },
      { geom: getSharedBoxGeometry(0.68, 0.08, 0.08), matIdx: 1, pos: [0, 0.92, 0.36] },
      { geom: getSharedBoxGeometry(0.2, 0.38, 0.38), matIdx: 1, pos: [0, 0.2, 0.48] },
      { geom: getSharedBoxGeometry(0.2, 0.38, 0.38), matIdx: 1, pos: [0, 0.2, -0.44] },
    ];
    const m = new THREE.Mesh(mergeTaggedBoxes(parts), [bikeMat, sharedDarkMetalMat]);
    m.castShadow = true;
    return m;
  }

  const carColors = ['#c8c6be', '#354963', '#8c3b3a', '#4a5561', '#d6c6a8', '#5e7366'];
  const paintMat = mats.getFabricMat(carColors[paletteIdx % carColors.length]);
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(1.52, 0.58, 3.05), matIdx: 0, pos: [0, 0.56, 0] },
    { geom: getSharedBoxGeometry(1.32, 0.5, 1.56), matIdx: 1, pos: [0, 1.08, -0.08] },
    { geom: getSharedBoxGeometry(1.62, 0.42, 0.46), matIdx: 2, pos: [0, 0.24, 0.92] },
    { geom: getSharedBoxGeometry(1.62, 0.42, 0.46), matIdx: 2, pos: [0, 0.24, -0.92] },
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    paintMat,
    mats.carCabinMat,
    sharedDarkMetalMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// --- Architectural Variety: 4 Distinct Indonesian Building Styles + Street Details + Cozy Bedroom Diorama ---

// Style B: Modern Minimarket / Named Commercial Shop (strictly within width bounds so adjacent shops never Z-fight!).
export function createModernShopBuilding(
  mats: SharedMaterialLibrary,
  width: number,
  height: number,
  depth: number,
  styleSeed: number,
  texPack?: ProceduralTexturePack,
  sign?: SignSpec
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const wallIdx = (styleSeed + 2) % mats.rukoWallMats.length;
  const accentHexes = ['#2462a8', '#c94c38', '#237558', '#d48628'];
  const fasciaMat = new THREE.MeshLambertMaterial({
    color: accentHexes[styleSeed % accentHexes.length],
  });
  const fasciaCut = new THREE.MeshLambertMaterial({
    color: accentHexes[styleSeed % accentHexes.length],
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(width, height, depth), matIdx: 0, pos: [0, height * 0.5, 0] },
    // Flat parapet roof cap strictly flush within width to guarantee zero neighbor clipping.
    { geom: getSharedBoxGeometry(width + 0.08, 0.28, depth + 0.08), matIdx: 2, pos: [0, height + 0.14, 0] },
    // Colorful modern fascia bar kept strictly inset from side edges.
    { geom: getSharedBoxGeometry(Math.max(1.2, width - 0.12), 0.54, 0.16), matIdx: 1, pos: [0, 2.38, depth * 0.5 + 0.08] },
    // Wide bright glass storefront.
    { geom: getSharedBoxGeometry(width * 0.78, 1.55, 0.14), matIdx: 3, pos: [0, 0.96, depth * 0.5 + 0.04] },
    // Rooftop AC unit detail.
    { geom: getSharedBoxGeometry(0.68, 0.46, 0.56), matIdx: 4, pos: [width * 0.28, height + 0.44, -depth * 0.22] },
  ];
  if (height >= 4.0) {
    parts.push({
      geom: getSharedBoxGeometry(width * 0.72, 0.82, 0.14),
      matIdx: 3,
      pos: [0, height - 0.85, depth * 0.5 + 0.04],
    });
  }

  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[wallIdx],
    fasciaMat,
    mats.stoneTrimMat,
    mats.windowMat,
    sharedDarkMetalMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[wallIdx],
    fasciaCut,
    mats.stoneTrimCutawayMat,
    mats.windowCutawayMat,
    sharedDarkMetalMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack && sign) {
    attachSignboard(
      mesh,
      texPack,
      sign,
      Math.max(1.8, width - 0.22),
      0.56,
      0,
      2.38,
      depth * 0.5 + 0.19
    );
    // 4-sided rooftop neon-box sign so minimarkets remain 100% readable from every isometric & FPP angle!
    if (sign.text.includes('SINARMART')) {
      const boxTex = texPack.createSignTexture(sign.text, sign.bg, sign.fg, sign.accent);
      const boxFace = new THREE.MeshBasicMaterial({ map: boxTex });
      const neonBox = new THREE.Mesh(
        getSharedBoxGeometry(Math.max(2.2, width - 0.5), 0.62, Math.max(1.8, depth - 0.5)),
        [boxFace, boxFace, sharedDarkMetalMat, sharedDarkMetalMat, boxFace, boxFace]
      );
      neonBox.position.set(0, height + 0.58, 0);
      mesh.add(neonBox);
    }
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Style C: Cozy Indonesian Kampung House (limasan pitched roof, porch overhang, veranda pillars, tiled front).
export function createKampungHouse(
  mats: SharedMaterialLibrary,
  width: number,
  height: number,
  depth: number,
  styleSeed: number
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const wallIdx = (styleSeed + 1) % mats.rukoWallMats.length;
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Foundation porch plinth
    { geom: getSharedBoxGeometry(width + 0.2, 0.26, depth + 0.75), matIdx: 3, pos: [0, 0.13, 0.26] },
    // Main house body
    { geom: getSharedBoxGeometry(width, height, depth * 0.82), matIdx: 0, pos: [0, height * 0.5 + 0.12, -0.18] },
    // Tiered limasan pitched terracotta roof
    { geom: getSharedBoxGeometry(width + 0.45, 0.34, depth + 0.7), matIdx: 1, pos: [0, height + 0.24, 0.12] },
    { geom: getSharedBoxGeometry(width * 0.72, 0.52, depth * 0.72), matIdx: 1, pos: [0, height + 0.64, -0.08] },
    // Veranda support pillars
    { geom: getSharedBoxGeometry(0.16, height - 0.1, 0.16), matIdx: 3, pos: [-width * 0.42, height * 0.5, depth * 0.42] },
    { geom: getSharedBoxGeometry(0.16, height - 0.1, 0.16), matIdx: 3, pos: [width * 0.42, height * 0.5, depth * 0.42] },
    // Wooden front door & warm window
    { geom: getSharedBoxGeometry(0.76, 1.48, 0.12), matIdx: 4, pos: [-width * 0.2, 0.96, depth * 0.24] },
    { geom: getSharedBoxGeometry(0.84, 0.84, 0.12), matIdx: 2, pos: [width * 0.22, 1.28, depth * 0.24] },
  ];

  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[wallIdx],
    mats.roofMat,
    mats.windowMat,
    mats.stoneTrimMat,
    mats.woodPlankMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[wallIdx],
    mats.roofCutawayMat,
    mats.windowCutawayMat,
    mats.stoneTrimCutawayMat,
    mats.woodPlankCutawayMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Style D: Multi-Story Commercial Office / Apartment Tower (stepped silhouette, window rows, rooftop water tank).
export function createCityOfficeTower(
  mats: SharedMaterialLibrary,
  width: number,
  height: number,
  depth: number,
  styleSeed: number
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const wallIdx = styleSeed % mats.rukoWallMats.length;
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(width, height, depth), matIdx: 0, pos: [0, height * 0.5, 0] },
    { geom: getSharedBoxGeometry(width + 0.18, 0.34, depth + 0.18), matIdx: 1, pos: [0, height + 0.17, 0] },
    { geom: getSharedBoxGeometry(width * 0.55, 0.85, depth * 0.55), matIdx: 1, pos: [-width * 0.1, height + 0.72, 0] },
    // Rooftop antenna & water tank cylinder
    { geom: getSharedCylinderGeometry(0.32, 0.32, 0.72, 8), matIdx: 3, pos: [width * 0.28, height + 0.68, -depth * 0.18] },
  ];

  const floors = Math.max(2, Math.floor(height / 1.55));
  for (let f = 0; f < floors; f++) {
    const wy = 1.05 + f * 1.48;
    if (wy > height - 0.55) break;
    for (let ix = -1; ix <= 1; ix++) {
      parts.push({
        geom: getSharedBoxGeometry(0.76, 0.84, 0.12),
        matIdx: 2,
        pos: [ix * (width * 0.28), wy, depth * 0.5 + 0.04],
      });
    }
    // Add cantilevered balcony + dark metal railing on alternating commercial towers for richer silhouette variety!
    if (f === 1 && styleSeed % 2 === 1 && height >= 4.2) {
      parts.push(
        { geom: getSharedBoxGeometry(width * 0.86, 0.14, 0.56), matIdx: 1, pos: [0, wy - 0.46, depth * 0.5 + 0.26] },
        { geom: getSharedBoxGeometry(width * 0.86, 0.08, 0.08), matIdx: 3, pos: [0, wy - 0.06, depth * 0.5 + 0.5] }
      );
    }
  }

  const opaqueMaterials: THREE.Material[] = [
    mats.rukoWallMats[wallIdx],
    mats.stoneTrimMat,
    mats.windowMat,
    sharedDarkMetalMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.rukoWallCutawayMats[wallIdx],
    mats.stoneTrimCutawayMat,
    mats.windowCutawayMat,
    sharedDarkMetalMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Style E: Neighborhood Mushola (Indonesian tiered tajug pyramid roof + golden finial + serene porch).
export function createMusholaBuilding(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const greenRoof = new THREE.MeshLambertMaterial({ color: '#1f6e52' });
  const greenCut = new THREE.MeshLambertMaterial({
    color: '#1f6e52',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(4.2, 0.34, 4.2), matIdx: 2, pos: [0, 0.17, 0] },
    { geom: getSharedBoxGeometry(3.4, 2.35, 3.4), matIdx: 0, pos: [0, 1.5, 0] },
    // Tiered Javanese tajug pyramid roof
    { geom: getSharedConeGeometry(3.2, 1.25, 4), matIdx: 1, pos: [0, 3.25, 0], rot: [0, Math.PI / 4, 0] },
    { geom: getSharedConeGeometry(1.9, 1.15, 4), matIdx: 1, pos: [0, 4.15, 0], rot: [0, Math.PI / 4, 0] },
    { geom: getSharedBoxGeometry(0.18, 0.65, 0.18), matIdx: 4, pos: [0, 4.95, 0] },
    { geom: getSharedBoxGeometry(1.0, 1.35, 0.14), matIdx: 3, pos: [0, 1.25, 1.72] },
  ];
  const opaqueMaterials: THREE.Material[] = [
    mats.gedungSateMat,
    greenRoof,
    mats.stoneTrimMat,
    mats.windowMat,
    mats.spireGoldMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.gedungSateCutawayMat,
    greenCut,
    mats.stoneTrimCutawayMat,
    mats.windowCutawayMat,
    mats.spireGoldMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'MUSHOLA AL-IKHLAS', bg: '#16523b', fg: '#ffffff', accent: '#d9aa4e' },
      3.1,
      0.5,
      0,
      2.38,
      1.78
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Style F: Neighborhood Pos Ronda Gazebo (wood pillars, raised deck, kentongan, warm bulb).
export function createPosRondaGazebo(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): THREE.Mesh {
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(2.3, 0.42, 2.3), matIdx: 0, pos: [0, 0.21, 0] },
    { geom: getSharedBoxGeometry(0.14, 1.9, 0.14), matIdx: 0, pos: [-0.95, 1.25, -0.95] },
    { geom: getSharedBoxGeometry(0.14, 1.9, 0.14), matIdx: 0, pos: [0.95, 1.25, -0.95] },
    { geom: getSharedBoxGeometry(0.14, 1.9, 0.14), matIdx: 0, pos: [-0.95, 1.25, 0.95] },
    { geom: getSharedBoxGeometry(0.14, 1.9, 0.14), matIdx: 0, pos: [0.95, 1.25, 0.95] },
    { geom: getSharedConeGeometry(2.15, 0.95, 4), matIdx: 1, pos: [0, 2.6, 0], rot: [0, Math.PI / 4, 0] },
    { geom: getSharedBoxGeometry(0.22, 0.22, 0.22), matIdx: 2, pos: [0, 2.05, 0] },
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.woodPlankMat,
    mats.roofMat,
    sharedLampWarmMat,
  ]);
  mesh.castShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'POS RONDA RT 04', bg: '#25394d', fg: '#fff6e0', accent: '#e89b3c' },
      2.15,
      0.42,
      0,
      2.22,
      1.18
    );
  }
  return mesh;
}

// Style G: Kopi Senja Outdoor Cafe (timber espresso bar, pergola beams, warm string lights, outdoor patio tables & umbrellas!).
export function createOutdoorCafeLandmark(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const darkWood = mats.getFabricMat('#4a3426');
  const darkWoodCut = makeCutaway(darkWood);
  const sageMat = mats.getFabricMat('#2c6b4e');
  const sageCut = makeCutaway(sageMat);
  const creamUmbrella = mats.getFabricMat('#efe5d0');
  const terracotta = mats.getFabricMat('#c45b38');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Raised warm timber patio deck
    { geom: getSharedBoxGeometry(9.2, 0.18, 6.8), matIdx: 0, pos: [0, 0.09, 0] },
    // Back espresso kiosk container & serving counter
    { geom: getSharedBoxGeometry(5.6, 2.75, 2.2), matIdx: 1, pos: [0, 1.55, -2.0] },
    { geom: getSharedBoxGeometry(5.9, 0.26, 2.7), matIdx: 0, pos: [0, 3.04, -1.85] },
    { geom: getSharedBoxGeometry(4.2, 1.05, 0.45), matIdx: 2, pos: [0, 0.72, -0.78] },
    { geom: getSharedBoxGeometry(4.0, 1.05, 0.12), matIdx: 4, pos: [0, 1.85, -0.88] },
    // Open wooden pergola posts + overhead crossbeams spanning the outdoor seating garden
    { geom: getSharedBoxGeometry(0.18, 3.0, 0.18), matIdx: 1, pos: [-4.2, 1.65, -2.9] },
    { geom: getSharedBoxGeometry(0.18, 3.0, 0.18), matIdx: 1, pos: [4.2, 1.65, -2.9] },
    { geom: getSharedBoxGeometry(0.18, 3.0, 0.18), matIdx: 1, pos: [-4.2, 1.65, 2.9] },
    { geom: getSharedBoxGeometry(0.18, 3.0, 0.18), matIdx: 1, pos: [4.2, 1.65, 2.9] },
    { geom: getSharedBoxGeometry(8.6, 0.14, 0.14), matIdx: 1, pos: [0, 3.12, 2.9] },
    { geom: getSharedBoxGeometry(0.14, 0.14, 5.9), matIdx: 1, pos: [-4.2, 3.12, 0] },
    { geom: getSharedBoxGeometry(0.14, 0.14, 5.9), matIdx: 1, pos: [4.2, 3.12, 0] },
    // Planter hedges bordering the cafe patio
    { geom: getSharedBoxGeometry(2.6, 0.56, 0.55), matIdx: 2, pos: [-2.8, 0.44, 3.0] },
    { geom: getSharedBoxGeometry(2.6, 0.56, 0.55), matIdx: 2, pos: [2.8, 0.44, 3.0] },
  ];

  // Warm glowing hanging Edison string-light bulbs across the outdoor cafe!
  for (let bx = -3.4; bx <= 3.4; bx += 1.36) {
    parts.push(
      { geom: getSharedBoxGeometry(0.18, 0.18, 0.18), matIdx: 5, pos: [bx, 2.96, 2.85] },
      { geom: getSharedBoxGeometry(0.16, 0.16, 0.16), matIdx: 5, pos: [bx, 2.88, 0.65] }
    );
  }

  // 3 Outdoor Patio Cafe Tables + Stools + Umbrellas!
  const tablePositions: [number, number, number][] = [
    [-2.7, 1.2, 3],
    [0.0, 1.5, 6],
    [2.7, 1.2, 3],
  ];
  for (const [tx, tz, umbMat] of tablePositions) {
    parts.push(
      { geom: getSharedCylinderGeometry(0.56, 0.56, 0.1, 8), matIdx: 0, pos: [tx, 0.84, tz] },
      { geom: getSharedCylinderGeometry(0.08, 0.12, 0.72, 6), matIdx: 7, pos: [tx, 0.45, tz] },
      { geom: getSharedCylinderGeometry(0.04, 0.04, 2.15, 6), matIdx: 7, pos: [tx, 1.55, tz] },
      { geom: getSharedConeGeometry(1.18, 0.44, 8), matIdx: umbMat, pos: [tx, 2.66, tz] },
      // 2 Stools flanking each table
      { geom: getSharedBoxGeometry(0.36, 0.46, 0.36), matIdx: 1, pos: [tx - 0.72, 0.38, tz] },
      { geom: getSharedBoxGeometry(0.36, 0.46, 0.36), matIdx: 1, pos: [tx + 0.72, 0.38, tz] }
    );
  }

  const opaqueMaterials: THREE.Material[] = [
    mats.woodPlankMat,
    darkWood,
    sageMat,
    creamUmbrella,
    mats.windowMat,
    sharedLampWarmMat,
    terracotta,
    sharedDarkMetalMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.woodPlankCutawayMat,
    darkWoodCut,
    sageCut,
    creamUmbrella,
    mats.windowCutawayMat,
    sharedLampWarmMat,
    terracotta,
    sharedDarkMetalMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'KOPI SENJA OUTDOOR', bg: '#3d281e', fg: '#fff6e0', accent: '#f2b149' },
      4.8,
      0.66,
      0,
      3.48,
      -0.65
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Style H: Basecamp Kopdar Anak Motor (open hangout arch, glowing string lights, tire-stack decor, & benches).
export function createKopdarBasecamp(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): THREE.Mesh {
  const accentAmber = mats.getFabricMat('#e08a28');
  const redTrim = mats.getFabricMat('#b8342b');
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Entry steel arch framing the biker hangout plaza
    { geom: getSharedBoxGeometry(0.26, 3.4, 0.26), matIdx: 0, pos: [-3.4, 1.7, -2.5] },
    { geom: getSharedBoxGeometry(0.26, 3.4, 0.26), matIdx: 0, pos: [3.4, 1.7, -2.5] },
    { geom: getSharedBoxGeometry(7.2, 0.28, 0.34), matIdx: 0, pos: [0, 3.45, -2.5] },
    { geom: getSharedBoxGeometry(7.0, 0.14, 0.36), matIdx: 2, pos: [0, 3.25, -2.5] },
    // Back timber hangout benches + coolbox drink booth
    { geom: getSharedBoxGeometry(3.2, 0.48, 0.65), matIdx: 1, pos: [-1.7, 0.24, -2.1] },
    { geom: getSharedBoxGeometry(2.6, 0.48, 0.65), matIdx: 1, pos: [1.9, 0.24, -2.1] },
    // Painted racing tire stacks flanking the kopdar corner
    { geom: getSharedCylinderGeometry(0.38, 0.38, 0.24, 10), matIdx: 0, pos: [-3.7, 0.12, 2.2] },
    { geom: getSharedCylinderGeometry(0.38, 0.38, 0.24, 10), matIdx: 3, pos: [-3.7, 0.36, 2.2] },
    { geom: getSharedCylinderGeometry(0.38, 0.38, 0.24, 10), matIdx: 0, pos: [3.7, 0.12, 2.2] },
    { geom: getSharedCylinderGeometry(0.38, 0.38, 0.24, 10), matIdx: 2, pos: [3.7, 0.36, 2.2] },
  ];
  for (let bx = -2.8; bx <= 2.8; bx += 1.4) {
    parts.push({ geom: getSharedBoxGeometry(0.2, 0.2, 0.2), matIdx: 4, pos: [bx, 3.08, -2.42] });
  }
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    sharedDarkMetalMat,
    mats.woodPlankMat,
    accentAmber,
    redTrim,
    sharedLampWarmMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'KOPDAR ANAK MOTOR', bg: '#1e2536', fg: '#ffd166', accent: '#d94436' },
      4.8,
      0.66,
      0,
      3.85,
      -2.32
    );
  }
  return mesh;
}

// Style I: Klinik & Apotek Sinar 24J (modern crisp white-mint facade, ambulance portico, glowing red medical cross!).
export function createClinicBuilding(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const whiteWall = mats.getFabricMat('#eef2f6');
  const whiteCut = makeCutaway(whiteWall);
  const mintTrim = mats.getFabricMat('#1c8a6b');
  const mintCut = makeCutaway(mintTrim);
  const crossRed = new THREE.MeshLambertMaterial({
    color: '#e0352b',
    emissive: '#ff3b30',
    emissiveIntensity: 0.55,
  });

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(5.6, 4.2, 3.6), matIdx: 0, pos: [0, 2.1, -0.2] },
    { geom: getSharedBoxGeometry(5.8, 0.45, 3.8), matIdx: 1, pos: [0, 4.35, -0.2] },
    // Ambulance drop-off portico
    { geom: getSharedBoxGeometry(3.2, 0.24, 1.5), matIdx: 1, pos: [0, 2.45, 2.25] },
    { geom: getSharedBoxGeometry(0.2, 2.4, 0.2), matIdx: 0, pos: [-1.42, 1.2, 2.85] },
    { geom: getSharedBoxGeometry(0.2, 2.4, 0.2), matIdx: 0, pos: [1.42, 1.2, 2.85] },
    // Glowing red medical cross emblem on upper gable
    { geom: getSharedBoxGeometry(0.92, 0.28, 0.14), matIdx: 3, pos: [0, 3.45, 1.66] },
    { geom: getSharedBoxGeometry(0.28, 0.92, 0.14), matIdx: 3, pos: [0, 3.45, 1.66] },
    // Wide glass reception windows
    { geom: getSharedBoxGeometry(1.6, 1.4, 0.14), matIdx: 2, pos: [0, 1.1, 1.64] },
    { geom: getSharedBoxGeometry(1.0, 1.1, 0.14), matIdx: 2, pos: [-1.9, 1.35, 1.64] },
    { geom: getSharedBoxGeometry(1.0, 1.1, 0.14), matIdx: 2, pos: [1.9, 1.35, 1.64] },
  ];

  const opaqueMaterials: THREE.Material[] = [whiteWall, mintTrim, mats.windowMat, crossRed];
  const cutawayMaterials: THREE.Material[] = [whiteCut, mintCut, mats.windowCutawayMat, crossRed];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'KLINIK & APOTEK 24J', bg: '#156e54', fg: '#ffffff', accent: '#ff6b61' },
      4.4,
      0.58,
      0,
      2.85,
      3.02
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Style J: Masjid Agung Sinarjaya (grand emerald dome, tall minaret tower, colonnade porch & gold crescent finial!).
export function createGrandMosqueBuilding(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): {
  mesh: THREE.Mesh;
  opaqueMaterials: THREE.Material[];
  cutawayMaterials: THREE.Material[];
} {
  const emeraldDome = mats.getFabricMat('#1b7a58');
  const emeraldCut = makeCutaway(emeraldDome);
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Stepped stone courtyard plinth
    { geom: getSharedBoxGeometry(6.4, 0.36, 5.8), matIdx: 2, pos: [0, 0.18, 0] },
    // Main prayer hall
    { geom: getSharedBoxGeometry(5.2, 3.3, 4.6), matIdx: 0, pos: [-0.3, 2.0, 0] },
    // Central emerald dome + drum + gold finial
    { geom: getSharedCylinderGeometry(1.65, 1.75, 0.55, 10), matIdx: 0, pos: [-0.3, 3.9, 0] },
    { geom: getSharedConeGeometry(1.85, 1.8, 10), matIdx: 1, pos: [-0.3, 5.05, 0] },
    { geom: getSharedCylinderGeometry(0.08, 0.1, 0.72, 6), matIdx: 4, pos: [-0.3, 6.25, 0] },
    // Tall slender minaret tower on right corner
    { geom: getSharedBoxGeometry(1.05, 7.6, 1.05), matIdx: 0, pos: [2.45, 4.0, 1.85] },
    { geom: getSharedBoxGeometry(1.38, 0.24, 1.38), matIdx: 2, pos: [2.45, 6.7, 1.85] },
    { geom: getSharedConeGeometry(0.75, 1.25, 8), matIdx: 1, pos: [2.45, 8.4, 1.85] },
    { geom: getSharedCylinderGeometry(0.06, 0.08, 0.55, 6), matIdx: 4, pos: [2.45, 9.2, 1.85] },
    // Warm glowing arched front windows
    { geom: getSharedBoxGeometry(0.85, 1.65, 0.14), matIdx: 3, pos: [-1.7, 1.75, 2.34] },
    { geom: getSharedBoxGeometry(1.1, 1.95, 0.14), matIdx: 3, pos: [-0.3, 1.65, 2.34] },
    { geom: getSharedBoxGeometry(0.85, 1.65, 0.14), matIdx: 3, pos: [1.1, 1.75, 2.34] },
  ];

  const opaqueMaterials: THREE.Material[] = [
    mats.gedungSateMat,
    emeraldDome,
    mats.stoneTrimMat,
    mats.windowMat,
    mats.spireGoldMat,
  ];
  const cutawayMaterials: THREE.Material[] = [
    mats.gedungSateCutawayMat,
    emeraldCut,
    mats.stoneTrimCutawayMat,
    mats.windowCutawayMat,
    mats.spireGoldMat,
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), opaqueMaterials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'MASJID AGUNG SINAR', bg: '#155c42', fg: '#ffffff', accent: '#f2c14e' },
      4.2,
      0.56,
      -0.3,
      3.55,
      2.42
    );
  }
  return { mesh, opaqueMaterials, cutawayMaterials };
}

// Style K: Community Mini Basketball Half-Court (painted surface, court lines, hoop & spectator bench).
export function createMiniSportsCourt(mats: SharedMaterialLibrary): THREE.Mesh {
  const courtGreen = mats.getFabricMat('#2c6b54');
  const keyTerracotta = mats.getFabricMat('#b85239');
  const lineWhite = mats.getFabricMat('#ece8dd');
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(7.2, 0.05, 5.4), matIdx: 0, pos: [0, 0.025, 0] },
    { geom: getSharedBoxGeometry(2.8, 0.06, 2.3), matIdx: 1, pos: [0, 0.032, -1.45] },
    { geom: getSharedBoxGeometry(7.0, 0.07, 0.1), matIdx: 2, pos: [0, 0.036, 2.55] },
    { geom: getSharedBoxGeometry(7.0, 0.07, 0.1), matIdx: 2, pos: [0, 0.036, -2.55] },
    { geom: getSharedBoxGeometry(0.1, 0.07, 5.2), matIdx: 2, pos: [-3.45, 0.036, 0] },
    { geom: getSharedBoxGeometry(0.1, 0.07, 5.2), matIdx: 2, pos: [3.45, 0.036, 0] },
    // Basketball pole + white backboard + orange rim
    { geom: getSharedBoxGeometry(0.14, 3.2, 0.14), matIdx: 3, pos: [0, 1.6, -2.55] },
    { geom: getSharedBoxGeometry(1.35, 0.85, 0.08), matIdx: 2, pos: [0, 3.05, -2.38] },
    { geom: getSharedBoxGeometry(0.48, 0.08, 0.44), matIdx: 1, pos: [0, 2.82, -2.14] },
    // Spectator timber bench
    { geom: getSharedBoxGeometry(2.2, 0.44, 0.48), matIdx: 4, pos: [2.2, 0.22, 2.95] },
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    courtGreen,
    keyTerracotta,
    lineWhite,
    sharedDarkMetalMat,
    mats.woodPlankMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Style L: Authentic Indonesian Halte Angkot Shelter (blue-yellow transit roof, bench, & boarding sign!).
export function createHalteAngkot(
  mats: SharedMaterialLibrary,
  texPack: ProceduralTexturePack,
  label: string
): THREE.Mesh {
  const transitBlue = mats.getFabricMat('#1f5a9c');
  const transitYellow = mats.getFabricMat('#e8a832');
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(3.2, 0.14, 1.25), matIdx: 0, pos: [0, 0.07, 0] },
    { geom: getSharedBoxGeometry(3.4, 0.2, 1.5), matIdx: 1, pos: [0, 2.42, 0.05] },
    { geom: getSharedBoxGeometry(3.44, 0.08, 1.54), matIdx: 2, pos: [0, 2.28, 0.05] },
    { geom: getSharedBoxGeometry(0.12, 2.28, 0.12), matIdx: 3, pos: [-1.45, 1.18, -0.45] },
    { geom: getSharedBoxGeometry(0.12, 2.28, 0.12), matIdx: 3, pos: [1.45, 1.18, -0.45] },
    { geom: getSharedBoxGeometry(2.9, 1.45, 0.08), matIdx: 1, pos: [0, 1.25, -0.5] },
    { geom: getSharedBoxGeometry(2.2, 0.44, 0.42), matIdx: 4, pos: [-0.2, 0.3, -0.18] },
    // Tall route sign pole on right edge
    { geom: getSharedBoxGeometry(0.08, 2.95, 0.08), matIdx: 3, pos: [1.65, 1.48, 0.35] },
    { geom: getSharedBoxGeometry(0.46, 0.46, 0.08), matIdx: 2, pos: [1.65, 2.85, 0.35] },
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.stoneTrimMat,
    transitBlue,
    transitYellow,
    sharedDarkMetalMat,
    mats.woodPlankMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  attachSignboard(
    mesh,
    texPack,
    { text: label.toUpperCase(), bg: '#16467a', fg: '#ffffff', accent: '#f2be42' },
    3.0,
    0.42,
    0,
    2.64,
    0.8
  );
  return mesh;
}

// Style M: Roadside Storm Drain Grate (selokan) + optional flood warning cones & sandbags for organic flood realism.
export function createStormDrainGrate(mats: SharedMaterialLibrary, withCones = false): THREE.Mesh {
  const coneOrange = mats.getFabricMat('#eb6826');
  const sandbagTan = mats.getFabricMat('#b8a47c');
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(1.15, 0.04, 0.65), matIdx: 0, pos: [0, 0.02, 0] },
    { geom: getSharedBoxGeometry(0.95, 0.05, 0.08), matIdx: 1, pos: [0, 0.028, -0.18] },
    { geom: getSharedBoxGeometry(0.95, 0.05, 0.08), matIdx: 1, pos: [0, 0.028, 0] },
    { geom: getSharedBoxGeometry(0.95, 0.05, 0.08), matIdx: 1, pos: [0, 0.028, 0.18] },
  ];
  if (withCones) {
    parts.push(
      { geom: getSharedConeGeometry(0.18, 0.56, 6), matIdx: 2, pos: [-0.85, 0.28, -0.45] },
      { geom: getSharedBoxGeometry(0.62, 0.18, 0.28), matIdx: 3, pos: [0.85, 0.09, -0.5] },
      { geom: getSharedBoxGeometry(0.54, 0.16, 0.26), matIdx: 3, pos: [0.88, 0.25, -0.5] }
    );
  }
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.stoneTrimMat,
    sharedDarkMetalMat,
    coneOrange,
    sandbagTan,
  ]);
  mesh.receiveShadow = true;
  return mesh;
}

// Dynamic Time-of-Day Roadside Street Vendor Stall (Bubur Pagi / Es Kelapa & Siomay Siang / Pecel Lele & Sate Malam!).
export function createScheduledVendorStall(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  spec: ScheduledVendorSpec
): ScheduledVendorRig {
  const root = new THREE.Group();
  const tarpIdx = spec.tarpColorIdx % mats.tarpMats.length;
  const accentMat = mats.getFabricMat(spec.signAccent);
  const potMat = new THREE.MeshLambertMaterial({ color: '#b7c2cf' });

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Wooden street stall counter & glass display box.
    { geom: getSharedBoxGeometry(2.6, 0.96, 0.98), matIdx: 0, pos: [0, 0.48, 0.15] },
    { geom: getSharedBoxGeometry(1.15, 0.56, 0.62), matIdx: 3, pos: [-0.55, 1.24, 0.2] },
    // Steaming soup pot / wok / drink jar on counter.
    { geom: getSharedCylinderGeometry(0.26, 0.24, 0.34, 8), matIdx: 4, pos: [0.68, 1.13, 0.2] },
    // Tarpaulin tent canopy & 4 slim corner poles.
    { geom: getSharedBoxGeometry(3.2, 0.22, 2.35), matIdx: 1, pos: [0, 2.36, -0.05] },
    { geom: getSharedBoxGeometry(0.09, 2.3, 0.09), matIdx: 2, pos: [-1.45, 1.15, -1.1] },
    { geom: getSharedBoxGeometry(0.09, 2.3, 0.09), matIdx: 2, pos: [1.45, 1.15, -1.1] },
    { geom: getSharedBoxGeometry(0.09, 2.3, 0.09), matIdx: 2, pos: [-1.45, 1.15, 1.0] },
    { geom: getSharedBoxGeometry(0.09, 2.3, 0.09), matIdx: 2, pos: [1.45, 1.15, 1.0] },
    // Front awning skirt trim & two roadside dining stools for evening/lunch customers.
    { geom: getSharedBoxGeometry(3.15, 0.14, 0.06), matIdx: 5, pos: [0, 2.18, 1.12] },
    { geom: getSharedBoxGeometry(0.38, 0.4, 0.38), matIdx: 5, pos: [-0.75, 0.2, 1.12] },
    { geom: getSharedBoxGeometry(0.38, 0.4, 0.38), matIdx: 5, pos: [0.75, 0.2, 1.12] },
  ];

  const stallMesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.woodPlankMat,
    mats.tarpMats[tarpIdx],
    sharedDarkMetalMat,
    mats.windowMat,
    potMat,
    accentMat,
  ]);
  stallMesh.castShadow = true;
  stallMesh.receiveShadow = true;
  root.add(stallMesh);

  // Crisp readable 3D culinary signboard mounted on front canopy beam.
  attachSignboard(
    root,
    texPack,
    { text: spec.signText, bg: spec.signBg, fg: spec.signFg, accent: spec.signAccent },
    3.05,
    0.58,
    0,
    2.62,
    1.15
  );

  // Warm glowing hanging bulb + soft halo (lights up automatically in evening/night!).
  const bulbMat = sharedLampWarmMat.clone();
  const bulbMesh = new THREE.Mesh(getSharedBoxGeometry(0.24, 0.24, 0.24), bulbMat);
  bulbMesh.position.set(0, 2.08, 0.25);
  root.add(bulbMesh);

  const bulbHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texPack.haloWarmMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: spec.shift === 'malam' ? 0.85 : 0.25,
    })
  );
  bulbHalo.scale.set(2.2, 2.2, 1);
  bulbHalo.position.set(0, 2.08, 0.25);
  root.add(bulbHalo);

  // Live Vendor NPC standing behind the counter wearing a distinctive apron & cap.
  const vendorNpc = createHumanNpcRig(texPack, mats, {
    shirt: spec.shift === 'pagi' ? '#e8ebe0' : spec.shift === 'siang' ? '#3d7da8' : '#b84b36',
    vestAccent: spec.signAccent,
    pants: '#283040',
    skin: spec.tarpColorIdx % 2 === 0 ? '#dca882' : '#e6b892',
    hair: '#1e1917',
    hatColor: spec.signBg,
    seed: 500 + spec.tarpColorIdx * 17 + spec.signText.length,
  });
  vendorNpc.root.position.set(0, 0, -0.58);
  vendorNpc.root.rotation.y = 0;
  root.add(vendorNpc.root);

  // High-visibility buyable marker (ground pad + floating [G] JAJAN pin) right in front of the stall!
  const priceK = Math.round(spec.menu.cost / 1000);
  const buyMarker = createBuyableMarkerRig(
    'JAJAN',
    `Rp${priceK}rb`,
    '#1b2333',
    '#f5c147',
    3.15
  );
  buyMarker.root.position.set(0, 0, 2.05);
  root.add(buyMarker.root);

  root.position.set(spec.x, 0, spec.z);
  root.rotation.y = spec.rotY;

  return {
    spec,
    root,
    vendorNpc,
    bulbMesh,
    bulbHalo,
    buyMarker,
    active: false,
  };
}

// Connected Indonesian PLN Utility Power Pole (concrete pole, black-white base stripe, cross-arms, insulators, optional transformer & 4-way corner junction arm).
export function createUtilityPoleMesh(
  mats: SharedMaterialLibrary,
  hasTransformer = false,
  isJunction = false
): THREE.Mesh {
  const concreteMat = mats.stoneTrimMat;
  const whitePaintMat = new THREE.MeshLambertMaterial({ color: '#ebe7dc' });
  const blackPaintMat = new THREE.MeshLambertMaterial({ color: '#1b1f27' });
  const ceramicMat = new THREE.MeshLambertMaterial({ color: '#d8e3ec' });
  const trafoMat = new THREE.MeshLambertMaterial({ color: '#586675' });

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Lower black-white Indonesian street pole safety stripes (0..1.05u).
    { geom: getSharedBoxGeometry(0.24, 0.35, 0.24), matIdx: 2, pos: [0, 0.175, 0] },
    { geom: getSharedBoxGeometry(0.24, 0.35, 0.24), matIdx: 1, pos: [0, 0.525, 0] },
    { geom: getSharedBoxGeometry(0.24, 0.35, 0.24), matIdx: 2, pos: [0, 0.875, 0] },
    // Tall concrete shaft (1.05..5.45u).
    { geom: getSharedBoxGeometry(0.2, 4.4, 0.2), matIdx: 0, pos: [0, 3.25, 0] },
    // Upper & lower steel cross-arms (aligned along local X axis).
    { geom: getSharedBoxGeometry(1.36, 0.1, 0.1), matIdx: 3, pos: [0, 5.05, 0] },
    { geom: getSharedBoxGeometry(1.06, 0.08, 0.08), matIdx: 3, pos: [0, 4.55, 0] },
    // Diagonal steel brace struts under top cross-arm.
    { geom: getSharedBoxGeometry(0.06, 0.45, 0.06), matIdx: 3, pos: [-0.34, 4.86, 0], rot: [0, 0, -0.78] },
    { geom: getSharedBoxGeometry(0.06, 0.45, 0.06), matIdx: 3, pos: [0.34, 4.86, 0], rot: [0, 0, 0.78] },
    // Ceramic pin insulators where overhead wires attach.
    { geom: getSharedBoxGeometry(0.11, 0.16, 0.11), matIdx: 4, pos: [-0.56, 5.16, 0] },
    { geom: getSharedBoxGeometry(0.11, 0.16, 0.11), matIdx: 4, pos: [0.56, 5.16, 0] },
    { geom: getSharedBoxGeometry(0.11, 0.14, 0.11), matIdx: 4, pos: [-0.42, 4.64, 0] },
    { geom: getSharedBoxGeometry(0.11, 0.14, 0.11), matIdx: 4, pos: [0.42, 4.64, 0] },
  ];

  // Perpendicular cross-arm on intersection junction poles where N-S and E-W power lines connect!
  if (isJunction) {
    parts.push(
      { geom: getSharedBoxGeometry(0.1, 0.1, 1.36), matIdx: 3, pos: [0, 5.05, 0] },
      { geom: getSharedBoxGeometry(0.08, 0.08, 1.06), matIdx: 3, pos: [0, 4.55, 0] },
      { geom: getSharedBoxGeometry(0.11, 0.16, 0.11), matIdx: 4, pos: [0, 5.16, -0.56] },
      { geom: getSharedBoxGeometry(0.11, 0.16, 0.11), matIdx: 4, pos: [0, 5.16, 0.56] },
      { geom: getSharedBoxGeometry(0.11, 0.14, 0.11), matIdx: 4, pos: [0, 4.64, -0.42] },
      { geom: getSharedBoxGeometry(0.11, 0.14, 0.11), matIdx: 4, pos: [0, 4.64, 0.42] }
    );
  }

  if (hasTransformer) {
    parts.push(
      { geom: getSharedBoxGeometry(0.62, 0.78, 0.52), matIdx: 5, pos: [0.34, 3.65, 0] },
      { geom: getSharedBoxGeometry(0.76, 0.08, 0.56), matIdx: 3, pos: [0.34, 3.22, 0] }
    );
  }

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    concreteMat,
    whitePaintMat,
    blackPaintMat,
    sharedDarkMetalMat,
    ceramicMat,
    trafoMat,
  ]);
  mesh.castShadow = true;
  return mesh;
}

// Merged Overhead Catenary Power Wire Mesh using exact 3D quaternion alignment so EVERY N-S & E-W cable is 100% seamless!
export function createOverheadWireNetworkMesh(
  spans: { x1: number; z1: number; x2: number; z2: number }[]
): THREE.Mesh | null {
  if (spans.length === 0) return null;
  const wireMat = new THREE.MeshBasicMaterial({
    color: '#171b24',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const prepared: THREE.BufferGeometry[] = [];
  const segments = 8;
  const zAxis = new THREE.Vector3(0, 0, 1);
  const segDir = new THREE.Vector3();
  const midPos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scaleOne = new THREE.Vector3(1, 1, 1);
  const mat4 = new THREE.Matrix4();

  for (const sp of spans) {
    const dx = sp.x2 - sp.x1;
    const dz = sp.z2 - sp.z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.0) continue;
    // Perpendicular unit vector matching cross-arm orientation.
    const perpX = -dz / dist;
    const perpZ = dx / dist;

    // 3 slender sagging catenary cables per span so overhead wires stay realistic without cutting focus in ISO.
    const cables: [number, number, number, number][] = [
      [-0.52, 5.2, Math.min(0.56, dist * 0.028), 0.022],
      [0.52, 5.2, Math.min(0.56, dist * 0.028), 0.022],
      [0.36, 4.66, Math.min(0.72, dist * 0.036), 0.03],
    ];

    for (const [lat, baseY, sag, thickness] of cables) {
      for (let i = 0; i < segments; i++) {
        const t0 = i / segments;
        const t1 = (i + 1) / segments;
        const ax = sp.x1 + dx * t0 + perpX * lat;
        const az = sp.z1 + dz * t0 + perpZ * lat;
        const ay = baseY - 4 * sag * t0 * (1 - t0);
        const bx = sp.x1 + dx * t1 + perpX * lat;
        const bz = sp.z1 + dz * t1 + perpZ * lat;
        const by = baseY - 4 * sag * t1 * (1 - t1);

        segDir.set(bx - ax, by - ay, bz - az);
        const segLen = segDir.length();
        if (segLen < 0.001) continue;
        segDir.divideScalar(segLen);

        // Exact 3D vector-to-vector quaternion avoids Euler XYZ pitch/yaw axis gimbal bugs on horizontal wires!
        quat.setFromUnitVectors(zAxis, segDir);
        midPos.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
        mat4.compose(midPos, quat, scaleOne);

        const segGeo = getSharedBoxGeometry(thickness, thickness, segLen + 0.04);
        const nonIdx = segGeo.index ? segGeo.toNonIndexed() : segGeo.clone();
        nonIdx.clearGroups();
        nonIdx.applyMatrix4(mat4);
        prepared.push(nonIdx);
      }
    }
  }

  if (prepared.length === 0) return null;
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, wireMat);
  mesh.frustumCulled = false;
  return mesh;
}

// Progressive 4-Stage Construction Site Rig (Vacant -> Pondasi -> Struktur/Perancah -> Finishing -> Finished Named Building!).
export function createConstructionSiteRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  spec: ConstructionPlotSpec
): ConstructionSiteRig {
  const root = new THREE.Group();
  root.position.set(spec.x, 0, spec.z);
  root.rotation.y = spec.rotY;

  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;
  const halfW = w * 0.5;
  const halfD = d * 0.5;

  const zincBlueMat = new THREE.MeshLambertMaterial({ color: '#2b5d8c' });
  const cautionYellowMat = new THREE.MeshLambertMaterial({ color: '#ebae2f' });
  const concreteSlabMat = new THREE.MeshLambertMaterial({ color: '#7e848c' });
  const brickRedMat = new THREE.MeshLambertMaterial({ color: '#a84e3b' });
  const sandMat = new THREE.MeshLambertMaterial({ color: '#c4a46c' });
  const bambooMat = new THREE.MeshLambertMaterial({ color: '#b59254' });
  const orangeMixerMat = new THREE.MeshLambertMaterial({ color: '#e06c24' });
  const ribbonRedMat = new THREE.MeshLambertMaterial({ color: '#d93d34' });
  const ribbonGoldMat = new THREE.MeshLambertMaterial({ color: '#f2c14e' });

  // Helper to build blue corrugated zinc construction perimeter fence (leaves front-right access gap).
  const buildFenceParts = (): Parameters<typeof mergeTaggedBoxes>[0] => [
    // Back fence (-Z)
    { geom: getSharedBoxGeometry(w + 0.5, 1.05, 0.09), matIdx: 0, pos: [0, 0.52, -halfD - 0.25] },
    { geom: getSharedBoxGeometry(w + 0.5, 0.16, 0.11), matIdx: 1, pos: [0, 0.92, -halfD - 0.25] },
    // Left fence (-X)
    { geom: getSharedBoxGeometry(0.09, 1.05, d + 0.5), matIdx: 0, pos: [-halfW - 0.25, 0.52, 0] },
    { geom: getSharedBoxGeometry(0.11, 0.16, d + 0.5), matIdx: 1, pos: [-halfW - 0.25, 0.92, 0] },
    // Right fence (+X)
    { geom: getSharedBoxGeometry(0.09, 1.05, d + 0.5), matIdx: 0, pos: [halfW + 0.25, 0.52, 0] },
    { geom: getSharedBoxGeometry(0.11, 0.16, d + 0.5), matIdx: 1, pos: [halfW + 0.25, 0.92, 0] },
    // Partial front fence (+Z, left section)
    { geom: getSharedBoxGeometry(w * 0.52, 1.05, 0.09), matIdx: 0, pos: [-w * 0.24, 0.52, halfD + 0.25] },
    { geom: getSharedBoxGeometry(w * 0.52, 0.16, 0.11), matIdx: 1, pos: [-w * 0.24, 0.92, halfD + 0.25] },
  ];

  // --- VACANT LOT (Idle waiting plot) ---
  const vacantGroup = new THREE.Group();
  const vacantBase = new THREE.Mesh(
    mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(w + 0.2, 0.08, d + 0.2), matIdx: 0, pos: [0, 0.04, 0] },
      { geom: getSharedBoxGeometry(0.12, 0.72, 0.12), matIdx: 1, pos: [-halfW, 0.36, -halfD] },
      { geom: getSharedBoxGeometry(0.12, 0.72, 0.12), matIdx: 1, pos: [halfW, 0.36, -halfD] },
      { geom: getSharedBoxGeometry(0.12, 0.72, 0.12), matIdx: 1, pos: [-halfW, 0.36, halfD] },
      { geom: getSharedBoxGeometry(0.12, 0.72, 0.12), matIdx: 1, pos: [halfW, 0.36, halfD] },
    ]),
    [sandMat, mats.woodPlankMat]
  );
  vacantGroup.add(vacantBase);
  root.add(vacantGroup);

  // --- STAGE 0: GALIAN & PONDASI (0%..28%) ---
  const stage0Group = new THREE.Group();
  const s0Parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    ...buildFenceParts(),
    // Concrete foundation slab + rebar pillars.
    { geom: getSharedBoxGeometry(w * 0.88, 0.28, d * 0.82), matIdx: 2, pos: [0, 0.14, -0.08] },
    { geom: getSharedBoxGeometry(0.24, 1.35, 0.24), matIdx: 2, pos: [-w * 0.36, 0.72, -d * 0.3] },
    { geom: getSharedBoxGeometry(0.24, 1.35, 0.24), matIdx: 2, pos: [w * 0.36, 0.72, -d * 0.3] },
    { geom: getSharedBoxGeometry(0.24, 1.15, 0.24), matIdx: 2, pos: [-w * 0.36, 0.62, d * 0.26] },
    { geom: getSharedBoxGeometry(0.24, 1.15, 0.24), matIdx: 2, pos: [w * 0.36, 0.62, d * 0.26] },
    // Sand mound & red brick stack.
    { geom: getSharedConeGeometry(0.72, 0.56, 6), matIdx: 4, pos: [-w * 0.12, 0.42, 0.2] },
    { geom: getSharedBoxGeometry(0.82, 0.46, 0.56), matIdx: 3, pos: [w * 0.18, 0.44, -0.1] },
  ];
  const s0Mesh = new THREE.Mesh(mergeTaggedBoxes(s0Parts), [
    zincBlueMat,
    cautionYellowMat,
    concreteSlabMat,
    brickRedMat,
    sandMat,
  ]);
  s0Mesh.castShadow = true;
  stage0Group.add(s0Mesh);
  attachSignboard(
    stage0Group,
    texPack,
    { text: 'PROYEK: PONDASI', bg: '#1e354d', fg: '#fff6d6', accent: '#f2b830' },
    2.45,
    0.5,
    -w * 0.2,
    1.32,
    halfD + 0.32
  );
  root.add(stage0Group);

  // --- STAGE 1: STRUKTUR LANTAI 1 & PERANCAH (28%..62%) ---
  const stage1Group = new THREE.Group();
  const s1Parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    ...buildFenceParts(),
    // Concrete floor slab & rising brick first-floor walls.
    { geom: getSharedBoxGeometry(w * 0.94, 0.28, d * 0.9), matIdx: 2, pos: [0, 0.14, 0] },
    { geom: getSharedBoxGeometry(w * 0.92, 2.05, 0.26), matIdx: 3, pos: [0, 1.25, -d * 0.38] },
    { geom: getSharedBoxGeometry(0.26, 2.05, d * 0.8), matIdx: 3, pos: [-w * 0.42, 1.25, 0] },
    { geom: getSharedBoxGeometry(0.26, 2.05, d * 0.8), matIdx: 3, pos: [w * 0.42, 1.25, 0] },
    // Second-floor concrete deck slab & corner pillars reaching up.
    { geom: getSharedBoxGeometry(w * 0.94, 0.24, d * 0.88), matIdx: 2, pos: [0, 2.34, 0] },
    { geom: getSharedBoxGeometry(0.26, 3.1, 0.26), matIdx: 2, pos: [-w * 0.4, 1.65, d * 0.36] },
    { geom: getSharedBoxGeometry(0.26, 3.1, 0.26), matIdx: 2, pos: [w * 0.4, 1.65, d * 0.36] },
    // Bamboo/steel scaffolding poles & plank walkways along front.
    { geom: getSharedBoxGeometry(0.08, 3.0, 0.08), matIdx: 5, pos: [-w * 0.44, 1.5, halfD + 0.14] },
    { geom: getSharedBoxGeometry(0.08, 3.0, 0.08), matIdx: 5, pos: [0, 1.5, halfD + 0.14] },
    { geom: getSharedBoxGeometry(0.08, 3.0, 0.08), matIdx: 5, pos: [w * 0.44, 1.5, halfD + 0.14] },
    { geom: getSharedBoxGeometry(w * 0.92, 0.09, 0.34), matIdx: 5, pos: [0, 2.15, halfD + 0.12] },
  ];
  const s1Mesh = new THREE.Mesh(mergeTaggedBoxes(s1Parts), [
    zincBlueMat,
    cautionYellowMat,
    concreteSlabMat,
    brickRedMat,
    sandMat,
    bambooMat,
  ]);
  s1Mesh.castShadow = true;
  stage1Group.add(s1Mesh);
  attachSignboard(
    stage1Group,
    texPack,
    { text: 'PROYEK: STRUKTUR', bg: '#1e354d', fg: '#fff6d6', accent: '#f2b830' },
    2.45,
    0.5,
    -w * 0.2,
    1.32,
    halfD + 0.34
  );
  root.add(stage1Group);

  // --- STAGE 2: STRUKTUR ATAS & FINISHING (62%..99%) ---
  const stage2Group = new THREE.Group();
  const s2Parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    ...buildFenceParts(),
    // Nearly complete plastered multi-story structure + framing roof beams.
    { geom: getSharedBoxGeometry(w * 0.96, h * 0.88, d * 0.92), matIdx: 2, pos: [0, h * 0.44, 0] },
    { geom: getSharedBoxGeometry(w * 0.98, 0.28, d * 0.96), matIdx: 3, pos: [0, h * 0.9, 0] },
    // Tall bamboo scaffolding & upper work platforms.
    { geom: getSharedBoxGeometry(0.08, h + 0.35, 0.08), matIdx: 5, pos: [-w * 0.46, (h + 0.35) * 0.5, halfD + 0.15] },
    { geom: getSharedBoxGeometry(0.08, h + 0.35, 0.08), matIdx: 5, pos: [0, (h + 0.35) * 0.5, halfD + 0.15] },
    { geom: getSharedBoxGeometry(0.08, h + 0.35, 0.08), matIdx: 5, pos: [w * 0.46, (h + 0.35) * 0.5, halfD + 0.15] },
    { geom: getSharedBoxGeometry(w * 0.95, 0.09, 0.34), matIdx: 5, pos: [0, 2.2, halfD + 0.12] },
    { geom: getSharedBoxGeometry(w * 0.95, 0.09, 0.34), matIdx: 5, pos: [0, Math.min(h - 0.3, 3.6), halfD + 0.12] },
  ];
  const s2Mesh = new THREE.Mesh(mergeTaggedBoxes(s2Parts), [
    zincBlueMat,
    cautionYellowMat,
    mats.rukoWallMats[spec.styleSeed % mats.rukoWallMats.length],
    mats.roofMat,
    sandMat,
    bambooMat,
  ]);
  s2Mesh.castShadow = true;
  stage2Group.add(s2Mesh);
  attachSignboard(
    stage2Group,
    texPack,
    { text: 'PROYEK: FINISHING', bg: '#1d4f3c', fg: '#fff8e0', accent: '#f2b830' },
    2.55,
    0.5,
    -w * 0.2,
    1.32,
    halfD + 0.34
  );
  root.add(stage2Group);

  // Shared active construction actors (spinning concrete mixer + 2 animated Tukang Proyek + dusk floodlight!).
  const activeCrewGroup = new THREE.Group();
  const mixerPivot = new THREE.Group();
  mixerPivot.position.set(halfW * 0.62, 0.65, halfD * 0.52);
  const mixerStand = new THREE.Mesh(getSharedBoxGeometry(0.55, 0.55, 0.55), sharedDarkMetalMat);
  mixerStand.position.set(halfW * 0.62, 0.28, halfD * 0.52);
  activeCrewGroup.add(mixerStand);
  const mixerDrum = new THREE.Mesh(getSharedCylinderGeometry(0.32, 0.4, 0.68, 8), orangeMixerMat);
  mixerDrum.rotation.z = 0.58;
  mixerPivot.add(mixerDrum);
  activeCrewGroup.add(mixerPivot);

  // Bright work floodlight pole illuminating night shifts!
  const floodPole = new THREE.Mesh(getSharedBoxGeometry(0.08, 2.9, 0.08), sharedDarkMetalMat);
  floodPole.position.set(-halfW - 0.1, 1.45, halfD + 0.18);
  activeCrewGroup.add(floodPole);
  const floodBulb = new THREE.Mesh(getSharedBoxGeometry(0.34, 0.2, 0.14), sharedLampWarmMat);
  floodBulb.position.set(-halfW - 0.1, 2.95, halfD + 0.18);
  activeCrewGroup.add(floodBulb);
  const floodHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texPack.haloWarmMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.2,
    })
  );
  floodHalo.scale.set(2.4, 2.4, 1);
  floodHalo.position.set(-halfW - 0.1, 2.95, halfD + 0.26);
  activeCrewGroup.add(floodHalo);

  // Two animated Tukang Proyek NPCs wearing yellow safety helmets & reflective vests!
  const workers: HumanNpcRig[] = [];
  const workerOffsets: [number, number, number][] = [
    [halfW * 0.22, halfD + 0.12, Math.PI],
    [-halfW * 0.28, halfD * 0.2, 0.3],
  ];
  workerOffsets.forEach(([wx, wz, wyaw], idx) => {
    const rig = createHumanNpcRig(texPack, mats, {
      shirt: idx === 0 ? '#e67822' : '#3d5a80',
      vestAccent: '#d4f536',
      pants: '#28303d',
      skin: idx === 0 ? '#d9a47c' : '#c98e68',
      hair: '#1d1917',
      hatColor: '#f2c12e',
      seed: 700 + spec.styleSeed * 13 + idx,
    });
    rig.root.position.set(wx, 0, wz);
    rig.root.rotation.y = wyaw;
    activeCrewGroup.add(rig.root);
    workers.push(rig);
  });
  root.add(activeCrewGroup);

  // --- STAGE 3: FINISHED GLEAMING NAMED BUILDING! ---
  const signSpec: SignSpec = {
    text: spec.signText,
    bg: spec.signBg,
    fg: spec.signFg,
    accent: spec.signAccent,
  };
  const finishedBuilt =
    spec.archKind === 'modern'
      ? createModernShopBuilding(mats, w, h, d, spec.styleSeed, texPack, signSpec)
      : spec.archKind === 'office'
        ? createCityOfficeTower(mats, w, h, d, spec.styleSeed)
        : createColonialRuko(mats, w, h, d, spec.styleSeed, texPack, signSpec);

  // Always add double-sided rooftop plaque so newly finished buildings are proudly readable from any angle!
  attachSignboard(finishedBuilt.mesh, texPack, signSpec, Math.max(2.2, w - 0.4), 0.56, 0, h + 0.62, 0, 0);
  attachSignboard(
    finishedBuilt.mesh,
    texPack,
    signSpec,
    Math.max(2.2, w - 0.4),
    0.56,
    0,
    h + 0.62,
    0,
    Math.PI
  );

  const finishedGroup = new THREE.Group();
  finishedGroup.add(finishedBuilt.mesh);

  // Festive red-gold opening ribbon across front entrance (shown briefly after completion!).
  const openingRibbon = new THREE.Mesh(
    mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(w * 0.85, 0.14, 0.08), matIdx: 0, pos: [0, 1.35, halfD + 0.24] },
      { geom: getSharedBoxGeometry(0.24, 0.24, 0.12), matIdx: 1, pos: [0, 1.35, halfD + 0.26] },
    ]),
    [ribbonRedMat, ribbonGoldMat]
  );
  openingRibbon.visible = false;
  finishedGroup.add(openingRibbon);
  root.add(finishedGroup);

  const rigObj: ConstructionSiteRig = {
    spec,
    root,
    stage: 'vacant',
    progress: 0,
    completedAgeSec: 0,
    finishedFadeable: finishedBuilt,
    setStage(stage: ConstructionStage, showOpeningRibbon = false) {
      rigObj.stage = stage;
      vacantGroup.visible = stage === 'vacant';
      stage0Group.visible = stage === 'stage0';
      stage1Group.visible = stage === 'stage1';
      stage2Group.visible = stage === 'stage2';
      activeCrewGroup.visible = stage === 'stage0' || stage === 'stage1' || stage === 'stage2';
      finishedGroup.visible = stage === 'finished';
      openingRibbon.visible = stage === 'finished' && showOpeningRibbon;
    },
    updateAnim(dt: number, elapsed: number, duskGlow: number) {
      if (!activeCrewGroup.visible) return;
      mixerPivot.rotation.x += dt * 3.6;
      (floodHalo.material as THREE.SpriteMaterial).opacity = 0.18 + duskGlow * 0.72;
      workers.forEach((wk, i) => {
        const swing = Math.sin(elapsed * (6.2 + i * 1.4) + spec.x) * 0.55;
        wk.rightArmPivot.rotation.x = -0.95 + swing;
        wk.leftArmPivot.rotation.x = -0.45 - swing * 0.35;
        wk.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 4.5 + i)) * 0.035;
        wk.expression.update(dt, elapsed, Math.sin(elapsed * 0.9 + i) * 0.3);
      });
    },
  };

  rigObj.setStage('vacant', false);
  return rigObj;
}

// Street Surface Details: Pothole (Jalan Bolong) + optional hazard cone!
export function createPotholeMesh(withCone: boolean): THREE.Mesh {
  const pitMat = new THREE.MeshLambertMaterial({ color: '#1b1e26' });
  const rimMat = new THREE.MeshLambertMaterial({ color: '#4c515c' });
  const coneMat = new THREE.MeshLambertMaterial({ color: '#e85a2a' });
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedCylinderGeometry(0.68, 0.74, 0.04, 7), matIdx: 1, pos: [0, 0.025, 0] },
    { geom: getSharedCylinderGeometry(0.46, 0.5, 0.045, 7), matIdx: 0, pos: [0.06, 0.03, -0.04] },
  ];
  if (withCone) {
    parts.push({ geom: getSharedConeGeometry(0.18, 0.48, 5), matIdx: 2, pos: [0.76, 0.24, 0.35] });
  }
  const m = new THREE.Mesh(mergeTaggedBoxes(parts), [pitMat, rimMat, coneMat]);
  m.receiveShadow = true;
  return m;
}

// Street Surface Details: Polisi Tidur (yellow-black speed bump across gang/school road).
export function createSpeedBumpMesh(width = 2.6): THREE.Mesh {
  const yellowMat = new THREE.MeshLambertMaterial({ color: '#e5a92e' });
  const blackMat = new THREE.MeshLambertMaterial({ color: '#1e222b' });
  const stripes = 5;
  const sw = width / stripes;
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [];
  for (let i = 0; i < stripes; i++) {
    const x = -width * 0.5 + (i + 0.5) * sw;
    parts.push({
      geom: getSharedBoxGeometry(sw, 0.11, 0.36),
      matIdx: i % 2 === 0 ? 0 : 1,
      pos: [x, 0.055, 0],
    });
  }
  const m = new THREE.Mesh(mergeTaggedBoxes(parts), [yellowMat, blackMat]);
  m.receiveShadow = true;
  return m;
}

// Street Surface Details: Zebra Crossing stripes.
export function createZebraCrossingMesh(width = 4.2): THREE.Mesh {
  const stripeMat = new THREE.MeshLambertMaterial({ color: '#e2dfd5' });
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [];
  for (let i = -2; i <= 2; i++) {
    parts.push({
      geom: getSharedBoxGeometry(width * 0.14, 0.015, 1.35),
      matIdx: 0,
      pos: [i * (width * 0.2), 0.028, 0],
    });
  }
  const m = new THREE.Mesh(mergeTaggedBoxes(parts), [stripeMat]);
  m.receiveShadow = true;
  return m;
}

// Park Plaza Detail: Taman Fountain & Wooden Benches.
export function createParkFountainMesh(mats: SharedMaterialLibrary): THREE.Mesh {
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#3f96c4',
    roughness: 0.18,
    metalness: 0.2,
  });
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedCylinderGeometry(1.65, 1.8, 0.45, 8), matIdx: 0, pos: [0, 0.22, 0] },
    { geom: getSharedCylinderGeometry(1.42, 1.42, 0.38, 8), matIdx: 1, pos: [0, 0.28, 0] },
    { geom: getSharedCylinderGeometry(0.32, 0.42, 1.25, 6), matIdx: 0, pos: [0, 0.78, 0] },
    { geom: getSharedCylinderGeometry(0.72, 0.38, 0.26, 8), matIdx: 0, pos: [0, 1.32, 0] },
  ];
  const m = new THREE.Mesh(mergeTaggedBoxes(parts), [mats.stoneTrimMat, waterMat]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function createParkBenchMesh(mats: SharedMaterialLibrary): THREE.Mesh {
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(1.45, 0.1, 0.48), matIdx: 0, pos: [0, 0.44, 0] },
    { geom: getSharedBoxGeometry(1.45, 0.38, 0.08), matIdx: 0, pos: [0, 0.68, -0.2] },
    { geom: getSharedBoxGeometry(0.1, 0.44, 0.44), matIdx: 1, pos: [-0.6, 0.22, 0] },
    { geom: getSharedBoxGeometry(0.1, 0.44, 0.44), matIdx: 1, pos: [0.6, 0.22, 0] },
  ];
  const m = new THREE.Mesh(mergeTaggedBoxes(parts), [mats.woodPlankMat, sharedDarkMetalMat]);
  m.castShadow = true;
  return m;
}

// Cozy 3D Bedroom Kontrakan Interior Diorama for the non-scooter Story Intro Cutscene!
export interface IntroRoomDiorama {
  root: THREE.Group;
  characterPivot: THREE.Group;
  lampGlow: THREE.PointLight;
  updateProfile: (profile: CourierProfile) => void;
}

export function createIntroRoomDiorama(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary
): IntroRoomDiorama {
  const root = new THREE.Group();
  // Positioned off-stage cleanly away from the main city map.
  root.position.set(260, 0, 0);

  const floorMat = new THREE.MeshLambertMaterial({ color: '#9c7c5c' });
  const wallMat = new THREE.MeshLambertMaterial({ color: '#e6dcc8' });
  const accentWallMat = new THREE.MeshLambertMaterial({ color: '#355c4e' });
  const blanketMat = new THREE.MeshLambertMaterial({ color: '#2b5d8f' });
  const pillowMat = new THREE.MeshLambertMaterial({ color: '#f4ede0' });
  const noteMat = new THREE.MeshLambertMaterial({ color: '#f2ca52' });
  const noteRedMat = new THREE.MeshLambertMaterial({ color: '#d95b4c' });
  const sunWindowMat = new THREE.MeshBasicMaterial({ color: '#ffe5a8' });

  const roomParts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Cozy tiled bedroom floor (6.8 x 6.2)
    { geom: getSharedBoxGeometry(6.8, 0.24, 6.2), matIdx: 0, pos: [0, -0.12, 0] },
    // Back wall (-Z) & Left wall (-X) cutaway diorama walls
    { geom: getSharedBoxGeometry(6.8, 3.6, 0.24), matIdx: 1, pos: [0, 1.8, -3.0] },
    { geom: getSharedBoxGeometry(0.24, 3.6, 6.2), matIdx: 2, pos: [-3.3, 1.8, 0] },
    // Wooden bed frame, mattress, blanket & pillow (left-back corner)
    { geom: getSharedBoxGeometry(2.1, 0.36, 3.1), matIdx: 3, pos: [-2.0, 0.18, -1.1] },
    { geom: getSharedBoxGeometry(1.94, 0.26, 2.9), matIdx: 4, pos: [-2.0, 0.48, -1.1] },
    { geom: getSharedBoxGeometry(1.98, 0.28, 2.0), matIdx: 5, pos: [-2.0, 0.52, -0.6] },
    { geom: getSharedBoxGeometry(1.3, 0.2, 0.6), matIdx: 4, pos: [-2.0, 0.66, -2.1] },
    // Study/planning desk (right-back corner)
    { geom: getSharedBoxGeometry(2.1, 0.12, 1.05), matIdx: 3, pos: [1.55, 0.96, -2.25] },
    { geom: getSharedBoxGeometry(0.14, 0.96, 0.95), matIdx: 3, pos: [0.6, 0.48, -2.25] },
    { geom: getSharedBoxGeometry(0.14, 0.96, 0.95), matIdx: 3, pos: [2.5, 0.48, -2.25] },
    // Warm desk lamp & open Buku Catatan on desk
    { geom: getSharedBoxGeometry(0.24, 0.48, 0.24), matIdx: 6, pos: [2.25, 1.24, -2.45] },
    { geom: getSharedBoxGeometry(0.54, 0.05, 0.38), matIdx: 4, pos: [1.45, 1.05, -2.1] },
    // Pinned Debt & Rent sticky notes on back wall above desk!
    { geom: getSharedBoxGeometry(0.44, 0.44, 0.04), matIdx: 7, pos: [1.15, 2.02, -2.86] },
    { geom: getSharedBoxGeometry(0.44, 0.44, 0.04), matIdx: 8, pos: [1.72, 1.94, -2.86] },
    { geom: getSharedBoxGeometry(0.36, 0.36, 0.04), matIdx: 7, pos: [2.22, 2.1, -2.86] },
    // Glowing morning window on left wall
    { geom: getSharedBoxGeometry(0.14, 1.45, 1.85), matIdx: 9, pos: [-3.16, 1.95, 0.8] },
  ];

  const roomMesh = new THREE.Mesh(mergeTaggedBoxes(roomParts), [
    floorMat,
    wallMat,
    accentWallMat,
    mats.woodPlankMat,
    pillowMat,
    blanketMat,
    sharedLampWarmMat,
    noteMat,
    noteRedMat,
    sunWindowMat,
  ]);
  roomMesh.receiveShadow = true;
  root.add(roomMesh);

  // Warm desk point light illuminating the cozy bedroom interior.
  const lampGlow = new THREE.PointLight('#ffca7a', 2.4, 9.5);
  lampGlow.position.set(2.0, 1.75, -2.1);
  root.add(lampGlow);

  // Player character standing on foot inside bedroom getting ready (NOT on scooter!).
  const characterPivot = new THREE.Group();
  characterPivot.position.set(0.65, 0, -0.75);
  characterPivot.rotation.y = Math.PI * 0.82;
  root.add(characterPivot);

  const actor = createOnFootRig(texPack, mats);
  actor.root.visible = true;
  characterPivot.add(actor.root);

  return {
    root,
    characterPivot,
    lampGlow,
    updateProfile(profile: CourierProfile) {
      actor.applyProfile(profile);
    },
  };
}

// =============================================================================
// LARGE PERIMETER ANCHOR COMPLEXES (Terminal, Toko Material, Gudang, GOR, Pasar Induk, Pabrik/Pool)
// =============================================================================

export interface MegaCompoundBuilt {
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
}

// 1. MASSIVE Full-Block Drive-In Terminal Bus Sinarjaya (~18.4m x 18.4m: grand vaulted concourse, 9.4m clock tower, 3 AKAP Buses, Angkot, Loket, Kios & Pos Retribusi!).
export function createMegaTerminalCompound(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): MegaCompoundBuilt {
  const root = new THREE.Group();
  const transitBlue = mats.getFabricMat('#1b4c8a');
  const transitYellow = mats.getFabricMat('#f0b132');
  const concreteLight = mats.getFabricMat('#c7cdd4');
  const asphaltApron = mats.getFabricMat('#353e4a');
  const busBlue = mats.getFabricMat('#1d6c8c');
  const busRed = mats.getFabricMat('#b8342b');
  const busEmerald = mats.getFabricMat('#1e7a56');
  const angkotGreen = mats.getFabricMat('#20824d');
  const barrierRed = mats.getFabricMat('#d93829');
  const creamWhite = mats.getFabricMat('#f0ece0');
  const kiosOrange = mats.getFabricMat('#d97828');
  const boardLed = mats.getFabricMat('#182436');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Massive 18.4m x 18.4m dark asphalt bus emplasemen + yellow parking bay dividers & zebra crossing!
    { geom: getSharedBoxGeometry(18.4, 0.08, 18.4), matIdx: 3, pos: [0, 0.04, 0] },
    // Yellow bus bay lines & drive-through lane markings
    { geom: getSharedBoxGeometry(0.18, 0.1, 5.4), matIdx: 1, pos: [-8.1, 0.05, 0.7] },
    { geom: getSharedBoxGeometry(0.18, 0.1, 5.4), matIdx: 1, pos: [-2.75, 0.05, 0.7] },
    { geom: getSharedBoxGeometry(0.18, 0.1, 5.4), matIdx: 1, pos: [2.45, 0.05, 0.7] },
    { geom: getSharedBoxGeometry(0.18, 0.1, 5.4), matIdx: 1, pos: [8.0, 0.05, 0.7] },
    // White pedestrian zebra stripes linking Peron -> bus bays
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.34), matIdx: 9, pos: [-4.6, 0.052, -3.5] },
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.34), matIdx: 9, pos: [-2.6, 0.052, -3.5] },
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.34), matIdx: 9, pos: [-0.6, 0.052, -3.5] },
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.34), matIdx: 9, pos: [1.4, 0.052, -3.5] },
    { geom: getSharedBoxGeometry(1.1, 0.1, 0.34), matIdx: 9, pos: [3.4, 0.052, -3.5] },
    // Perimeter low safety curbs (leaving wide West entry & wide South drive-in exit completely open!)
    { geom: getSharedBoxGeometry(18.4, 0.24, 0.35), matIdx: 2, pos: [0, 0.12, -9.02] },
    { geom: getSharedBoxGeometry(0.35, 0.24, 18.4), matIdx: 2, pos: [9.02, 0.12, 0] },
    { geom: getSharedBoxGeometry(0.35, 0.24, 6.2), matIdx: 2, pos: [-9.02, 0.12, -6.1] },
    { geom: getSharedBoxGeometry(5.2, 0.24, 0.35), matIdx: 2, pos: [6.5, 0.12, 9.02] },

    // Elevated Concrete Boarding Peron along full North Concourse (16.4m wide!)
    { geom: getSharedBoxGeometry(16.4, 0.3, 3.6), matIdx: 2, pos: [0, 0.15, -6.7] },
    { geom: getSharedBoxGeometry(16.4, 0.08, 0.22), matIdx: 1, pos: [0, 0.31, -4.96] },

    // Grand Stepped Vaulted Terminal Roof Canopy spanning entire concourse + overhanging peron!
    { geom: getSharedBoxGeometry(16.8, 0.32, 6.2), matIdx: 0, pos: [0, 4.45, -6.1] },
    { geom: getSharedBoxGeometry(15.2, 0.52, 3.8), matIdx: 0, pos: [0, 4.92, -6.5] },
    { geom: getSharedBoxGeometry(17.0, 0.2, 6.3), matIdx: 1, pos: [0, 4.22, -6.1] },
    // Open steel-truss yellow terminal columns (airy, clearly a grand bus station!)
    { geom: getSharedBoxGeometry(0.34, 4.2, 0.34), matIdx: 1, pos: [-7.7, 2.1, -8.3] },
    { geom: getSharedBoxGeometry(0.34, 4.2, 0.34), matIdx: 1, pos: [-3.8, 2.1, -8.3] },
    { geom: getSharedBoxGeometry(0.34, 4.2, 0.34), matIdx: 1, pos: [0.2, 2.1, -8.3] },
    { geom: getSharedBoxGeometry(0.34, 4.2, 0.34), matIdx: 1, pos: [4.2, 2.1, -8.3] },
    { geom: getSharedBoxGeometry(0.34, 4.2, 0.34), matIdx: 1, pos: [7.7, 2.1, -8.3] },
    { geom: getSharedBoxGeometry(0.3, 4.2, 0.3), matIdx: 4, pos: [-7.7, 2.1, -3.5] },
    { geom: getSharedBoxGeometry(0.3, 4.2, 0.3), matIdx: 4, pos: [-2.5, 2.1, -3.5] },
    { geom: getSharedBoxGeometry(0.3, 4.2, 0.3), matIdx: 4, pos: [2.5, 2.1, -3.5] },
    { geom: getSharedBoxGeometry(0.3, 4.2, 0.3), matIdx: 4, pos: [7.7, 2.1, -3.5] },

    // Iconic 9.2m Tall Terminal Clock & Dispatch Control Tower (North-West!)
    { geom: getSharedBoxGeometry(2.8, 8.6, 2.6), matIdx: 9, pos: [-6.8, 4.3, -7.1] },
    { geom: getSharedBoxGeometry(3.15, 0.45, 2.95), matIdx: 0, pos: [-6.8, 8.8, -7.1] },
    { geom: getSharedBoxGeometry(3.2, 0.16, 3.0), matIdx: 1, pos: [-6.8, 8.48, -7.1] },
    // Clock face South + West + roof beacon spire
    { geom: getSharedBoxGeometry(1.75, 1.55, 0.16), matIdx: 5, pos: [-6.8, 7.1, -5.76] },
    { geom: getSharedBoxGeometry(0.14, 0.56, 0.2), matIdx: 4, pos: [-6.8, 7.28, -5.68] },
    { geom: getSharedBoxGeometry(0.46, 0.12, 0.2), matIdx: 4, pos: [-6.62, 7.1, -5.68] },
    { geom: getSharedBoxGeometry(0.16, 1.55, 1.75), matIdx: 5, pos: [-8.24, 7.1, -7.1] },
    { geom: getSharedBoxGeometry(0.22, 1.15, 0.22), matIdx: 4, pos: [-6.8, 9.55, -7.1] },
    { geom: getSharedBoxGeometry(0.42, 0.35, 0.42), matIdx: 10, pos: [-6.8, 10.15, -7.1] },

    // Open-front Loket Tiket AKAP & Informasi Hall (center-left peron)
    { geom: getSharedBoxGeometry(4.4, 2.6, 2.1), matIdx: 9, pos: [-1.8, 1.6, -7.25] },
    { geom: getSharedBoxGeometry(3.6, 1.15, 0.16), matIdx: 5, pos: [-1.8, 1.95, -6.16] },
    { geom: getSharedBoxGeometry(3.8, 0.18, 0.46), matIdx: 1, pos: [-1.8, 1.32, -6.02] },
    // Glowing LED Departure Schedule Board suspended above Peron
    { geom: getSharedBoxGeometry(3.4, 0.9, 0.18), matIdx: 12, pos: [1.1, 3.35, -5.85] },
    { geom: getSharedBoxGeometry(2.8, 0.12, 0.22), matIdx: 1, pos: [1.1, 3.55, -5.82] },
    { geom: getSharedBoxGeometry(2.4, 0.1, 0.22), matIdx: 5, pos: [0.9, 3.32, -5.82] },
    { geom: getSharedBoxGeometry(2.6, 0.1, 0.22), matIdx: 1, pos: [1.0, 3.1, -5.82] },

    // Kios Minuman & Roti Terminal (right peron, lively warm awning + wooden snack counter)
    { geom: getSharedBoxGeometry(3.8, 2.45, 2.0), matIdx: 9, pos: [4.2, 1.52, -7.25] },
    { geom: getSharedBoxGeometry(4.1, 0.28, 1.3), matIdx: 11, pos: [4.2, 2.68, -6.05] },
    { geom: getSharedBoxGeometry(3.4, 0.95, 0.65), matIdx: 11, pos: [4.2, 0.78, -6.0] },
    { geom: getSharedBoxGeometry(0.42, 0.55, 0.42), matIdx: 1, pos: [3.2, 1.48, -5.98] },
    { geom: getSharedBoxGeometry(0.38, 0.48, 0.38), matIdx: 6, pos: [3.85, 1.44, -5.98] },
    { geom: getSharedBoxGeometry(0.44, 0.52, 0.42), matIdx: 10, pos: [4.55, 1.46, -5.98] },

    // Orange Terminal Passenger Waiting Benches + Suitcases on Peron!
    { geom: getSharedBoxGeometry(2.3, 0.46, 0.56), matIdx: 1, pos: [-4.6, 0.53, -5.55] },
    { geom: getSharedBoxGeometry(2.3, 0.46, 0.56), matIdx: 1, pos: [1.1, 0.53, -5.55] },
    { geom: getSharedBoxGeometry(2.2, 0.46, 0.56), matIdx: 1, pos: [6.8, 0.53, -5.55] },
    { geom: getSharedBoxGeometry(0.54, 0.62, 0.34), matIdx: 6, pos: [-3.25, 0.61, -5.5] },
    { geom: getSharedBoxGeometry(0.48, 0.52, 0.32), matIdx: 10, pos: [7.95, 0.56, -5.45] },

    // Pos Retribusi & Red-White Entry Portal Gate at South-West Driveway!
    { geom: getSharedBoxGeometry(1.75, 2.35, 1.75), matIdx: 0, pos: [-7.0, 1.18, 6.8] },
    { geom: getSharedBoxGeometry(2.05, 0.24, 2.05), matIdx: 1, pos: [-7.0, 2.46, 6.8] },
    { geom: getSharedBoxGeometry(1.1, 0.85, 0.16), matIdx: 5, pos: [-7.0, 1.56, 7.68] },
    { geom: getSharedBoxGeometry(0.16, 0.85, 1.1), matIdx: 5, pos: [-6.12, 1.56, 6.8] },
    { geom: getSharedBoxGeometry(2.7, 0.14, 0.14), matIdx: 10, pos: [-4.9, 1.25, 7.15], rot: [0, 0, 0.26] },

    // BIG INTERCITY AKAP BUS #1: Executive Blue-Yellow AC Bus (Bay 1!)
    { geom: getSharedBoxGeometry(5.5, 2.15, 1.92), matIdx: 6, pos: [-5.4, 1.52, 0.8], rot: [0, 0.34, 0] },
    { geom: getSharedBoxGeometry(5.54, 0.28, 1.96), matIdx: 1, pos: [-5.4, 1.08, 0.8], rot: [0, 0.34, 0] },
    { geom: getSharedBoxGeometry(2.5, 0.32, 1.28), matIdx: 9, pos: [-5.4, 2.74, 0.8], rot: [0, 0.34, 0] },
    { geom: getSharedBoxGeometry(4.7, 0.72, 1.98), matIdx: 5, pos: [-5.4, 2.0, 0.8], rot: [0, 0.34, 0] },
    { geom: getSharedBoxGeometry(0.78, 0.64, 2.04), matIdx: 4, pos: [-6.95, 0.44, 1.35], rot: [0, 0.34, 0] },
    { geom: getSharedBoxGeometry(0.78, 0.64, 2.04), matIdx: 4, pos: [-3.85, 0.44, 0.25], rot: [0, 0.34, 0] },

    // BIG INTERCITY AKAP BUS #2: Red-Cream Patas Bus (Bay 2!)
    { geom: getSharedBoxGeometry(5.4, 2.1, 1.9), matIdx: 7, pos: [-0.2, 1.48, 0.6], rot: [0, 0.36, 0] },
    { geom: getSharedBoxGeometry(5.44, 0.34, 1.94), matIdx: 9, pos: [-0.2, 1.72, 0.6], rot: [0, 0.36, 0] },
    { geom: getSharedBoxGeometry(2.3, 0.28, 1.2), matIdx: 9, pos: [-0.2, 2.66, 0.6], rot: [0, 0.36, 0] },
    { geom: getSharedBoxGeometry(4.55, 0.68, 1.96), matIdx: 5, pos: [-0.2, 1.96, 0.6], rot: [0, 0.36, 0] },
    { geom: getSharedBoxGeometry(0.76, 0.62, 2.02), matIdx: 4, pos: [-1.72, 0.43, 1.18], rot: [0, 0.36, 0] },
    { geom: getSharedBoxGeometry(0.76, 0.62, 2.02), matIdx: 4, pos: [1.32, 0.43, 0.02], rot: [0, 0.36, 0] },

    // BIG INTERCITY AKAP BUS #3: Emerald-White Pariwisata Bus (Bay 3!)
    { geom: getSharedBoxGeometry(5.3, 2.05, 1.88), matIdx: 8, pos: [5.2, 1.46, 0.5], rot: [0, 0.3, 0] },
    { geom: getSharedBoxGeometry(5.34, 0.3, 1.92), matIdx: 9, pos: [5.2, 1.04, 0.5], rot: [0, 0.3, 0] },
    { geom: getSharedBoxGeometry(2.2, 0.26, 1.18), matIdx: 9, pos: [5.2, 2.6, 0.5], rot: [0, 0.3, 0] },
    { geom: getSharedBoxGeometry(4.5, 0.68, 1.94), matIdx: 5, pos: [5.2, 1.92, 0.5], rot: [0, 0.3, 0] },
    { geom: getSharedBoxGeometry(0.74, 0.6, 2.0), matIdx: 4, pos: [3.7, 0.42, 0.96], rot: [0, 0.3, 0] },
    { geom: getSharedBoxGeometry(0.74, 0.6, 2.0), matIdx: 4, pos: [6.7, 0.42, 0.04], rot: [0, 0.3, 0] },

    // Green Feeder Angkot parked at East Drop-off Bay!
    { geom: getSharedBoxGeometry(2.9, 1.38, 1.38), matIdx: 13, pos: [6.6, 1.02, 5.8], rot: [0, -0.22, 0] },
    { geom: getSharedBoxGeometry(2.94, 0.18, 1.42), matIdx: 1, pos: [6.6, 0.88, 5.8], rot: [0, -0.22, 0] },
    { geom: getSharedBoxGeometry(2.2, 0.44, 1.44), matIdx: 5, pos: [6.6, 1.34, 5.8], rot: [0, -0.22, 0] },
  ];

  const mainMesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    transitBlue,
    transitYellow,
    concreteLight,
    asphaltApron,
    sharedDarkMetalMat,
    mats.windowMat,
    busBlue,
    busRed,
    busEmerald,
    creamWhite,
    barrierRed,
    kiosOrange,
    boardLed,
    angkotGreen,
  ]);
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  root.add(mainMesh);

  if (texPack) {
    // Grand Front Terminal Fascia Board facing South (into the huge bus emplasemen & Jl. Pasar Selatan!)
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'TERMINAL BUS SINARJAYA', bg: '#153d73', fg: '#ffffff', accent: '#f2be42' },
      9.4,
      1.05,
      0.8,
      5.25,
      -2.92
    );
    // Secondary Side Signboard facing West toward Jl. Arteri Barat
    const sideSign = attachSignboard(
      mainMesh,
      texPack,
      { text: 'TERMINAL BUS', bg: '#153d73', fg: '#ffffff', accent: '#f2be42' },
      4.6,
      0.78,
      -8.55,
      4.95,
      -6.1
    );
    sideSign.rotation.y = -Math.PI / 2;
    // Loket & Kios sub-signs on peron
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'LOKET TIKET AKAP', bg: '#1b4c8a', fg: '#fff8e6', accent: '#f2be42' },
      3.4,
      0.48,
      -1.8,
      3.08,
      -6.1
    );
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'KIOS TERMINAL', bg: '#a84819', fg: '#fff8e6', accent: '#f5c445' },
      3.1,
      0.46,
      4.2,
      3.02,
      -5.42
    );
  }

  return {
    root,
    subColliders: [
      { minX: -8.3, maxX: 8.3, minZ: -8.6, maxZ: -4.8, kind: 'building', tag: 'Gedung Terminal Bus Sinarjaya' },
      { minX: -8.0, maxX: -6.0, minZ: 5.8, maxZ: 7.8, kind: 'building', tag: 'Pos Retribusi Terminal' },
      { minX: -7.9, maxX: -2.9, minZ: -0.9, maxZ: 2.5, kind: 'prop', tag: 'Bus AKAP Biru' },
      { minX: -2.6, maxX: 2.2, minZ: -1.1, maxZ: 2.3, kind: 'prop', tag: 'Bus AKAP Merah' },
      { minX: 2.7, maxX: 7.7, minZ: -1.2, maxZ: 2.2, kind: 'prop', tag: 'Bus AKAP Hijau' },
      { minX: 5.2, maxX: 8.0, minZ: 4.8, maxZ: 6.8, kind: 'prop', tag: 'Angkot Feeder Terminal' },
    ],
  };
}

// 2. MASSIVE Full-Block Dirty & Gritty TB. Sinar Bangunan (18.4m x 15.2m: muddy drive-in yard, warehouse + open hardware counter, open steel cement hangar, giant voxel sand/gravel quarry, red bricks, culvert pipes, 3 heavy trucks!).
export function createMegaMaterialDepotCompound(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): MegaCompoundBuilt {
  const root = new THREE.Group();
  const dirtySlab = mats.getFabricMat('#6e685f');
  const mudDirt = mats.getFabricMat('#614a34');
  const dustGray = mats.getFabricMat('#a39f97');
  const brickRed = mats.getFabricMat('#b8442e');
  const sandGold = mats.getFabricMat('#cfa45c');
  const roofRust = mats.getFabricMat('#823526');
  const wallWeathered = mats.getFabricMat('#d6ceb8');
  const truckYellow = mats.getFabricMat('#eab026');
  const truckTeal = mats.getFabricMat('#276c7a');
  const drumBlue = mats.getFabricMat('#2568a8');
  const paintRed = mats.getFabricMat('#d43f35');
  const truckWhite = mats.getFabricMat('#ecefe9');
  const gravelDark = mats.getFabricMat('#52565e');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Massive 18.4m x 15.2m stained dirty concrete builders' yard + muddy dirt spills, cement dust, sand trails & tire tracks!
    { geom: getSharedBoxGeometry(18.4, 0.1, 15.2), matIdx: 0, pos: [0, 0.05, 0] },
    { geom: getSharedBoxGeometry(6.8, 0.13, 4.4), matIdx: 1, pos: [-5.2, 0.065, 4.4] },
    { geom: getSharedBoxGeometry(5.6, 0.13, 3.6), matIdx: 1, pos: [1.4, 0.065, 4.6] },
    { geom: getSharedBoxGeometry(4.8, 0.13, 2.8), matIdx: 1, pos: [-5.5, 0.065, -0.6] },
    { geom: getSharedBoxGeometry(5.2, 0.14, 3.2), matIdx: 2, pos: [5.4, 0.07, -2.2] },
    { geom: getSharedBoxGeometry(4.6, 0.14, 2.4), matIdx: 4, pos: [-4.2, 0.07, 2.2] },
    { geom: getSharedBoxGeometry(3.8, 0.13, 1.9), matIdx: 2, pos: [-1.4, 0.065, -1.6] },
    // Muddy truck tire-track smears across the drive-in lane
    { geom: getSharedBoxGeometry(11.5, 0.125, 0.55), matIdx: 1, pos: [-1.8, 0.062, 0.8] },
    { geom: getSharedBoxGeometry(11.5, 0.125, 0.55), matIdx: 1, pos: [-1.8, 0.062, -0.4] },

    // GIANT Main Hardware Warehouse & Open Sales Counter (North-West 10.4m x 4.6m!)
    { geom: getSharedBoxGeometry(10.2, 3.9, 3.6), matIdx: 6, pos: [-3.4, 2.0, -5.2] },
    { geom: getSharedBoxGeometry(10.8, 0.65, 4.2), matIdx: 5, pos: [-3.4, 4.25, -5.2] },
    // Wide open front corrugated storefront awning sheltering display racks & cashier!
    { geom: getSharedBoxGeometry(10.6, 0.2, 2.0), matIdx: 5, pos: [-3.4, 3.18, -2.6] },
    { geom: getSharedBoxGeometry(0.22, 3.15, 0.22), matIdx: 10, pos: [-8.3, 1.62, -1.75] },
    { geom: getSharedBoxGeometry(0.22, 3.15, 0.22), matIdx: 10, pos: [-3.4, 1.62, -1.75] },
    { geom: getSharedBoxGeometry(0.22, 3.15, 0.22), matIdx: 10, pos: [1.5, 1.62, -1.75] },
    // Open iron rolling shutter & dusty sales counter desk + hardware displays
    { geom: getSharedBoxGeometry(4.2, 2.2, 0.16), matIdx: 2, pos: [-5.6, 1.25, -3.36] },
    { geom: getSharedBoxGeometry(3.4, 1.0, 0.72), matIdx: 11, pos: [-1.8, 0.58, -2.9] },
    // Stacks of colorful paint buckets (red, yellow, blue, white) & upright PVC pipe racks!
    { geom: getSharedBoxGeometry(0.46, 0.52, 0.46), matIdx: 13, pos: [-7.4, 0.36, -2.7] },
    { geom: getSharedBoxGeometry(0.46, 0.52, 0.46), matIdx: 7, pos: [-6.8, 0.36, -2.7] },
    { geom: getSharedBoxGeometry(0.46, 0.52, 0.46), matIdx: 9, pos: [-6.2, 0.36, -2.7] },
    { geom: getSharedBoxGeometry(0.44, 0.48, 0.44), matIdx: 14, pos: [-7.1, 0.86, -2.7] },
    { geom: getSharedBoxGeometry(0.44, 0.48, 0.44), matIdx: 13, pos: [-6.5, 0.86, -2.7] },
    { geom: getSharedBoxGeometry(0.22, 2.4, 0.22), matIdx: 14, pos: [0.6, 1.3, -2.8] },
    { geom: getSharedBoxGeometry(0.22, 2.6, 0.22), matIdx: 2, pos: [0.95, 1.4, -2.8] },
    { geom: getSharedBoxGeometry(0.22, 2.2, 0.22), matIdx: 14, pos: [1.28, 1.2, -2.8] },

    // TALL Open-Sided Steel Material Hangar / Los Semen (North-East 5.8m x 5.2m!)
    { geom: getSharedBoxGeometry(6.0, 0.28, 5.4), matIdx: 5, pos: [5.7, 4.45, -4.6] },
    { geom: getSharedBoxGeometry(0.26, 4.35, 0.26), matIdx: 10, pos: [2.9, 2.22, -7.0] },
    { geom: getSharedBoxGeometry(0.26, 4.35, 0.26), matIdx: 10, pos: [8.45, 2.22, -7.0] },
    { geom: getSharedBoxGeometry(0.26, 4.35, 0.26), matIdx: 10, pos: [2.9, 2.22, -2.1] },
    { geom: getSharedBoxGeometry(0.26, 4.35, 0.26), matIdx: 10, pos: [8.45, 2.22, -2.1] },
    // Towering Pallets of Gray Cement Sacks, Batako Concrete Blocks, Timber Beams & Blue Water Drums inside hangar!
    { geom: getSharedBoxGeometry(2.2, 1.45, 1.65), matIdx: 2, pos: [4.3, 0.82, -5.6] },
    { geom: getSharedBoxGeometry(2.0, 1.18, 1.5), matIdx: 2, pos: [6.8, 0.69, -5.6] },
    { geom: getSharedBoxGeometry(1.9, 1.05, 1.35), matIdx: 15, pos: [4.3, 0.62, -3.5] },
    { geom: getSharedBoxGeometry(2.4, 0.72, 1.1), matIdx: 11, pos: [6.9, 0.46, -3.6] },
    { geom: getSharedBoxGeometry(0.6, 0.92, 0.6), matIdx: 9, pos: [2.6, 0.56, -5.8] },
    { geom: getSharedBoxGeometry(0.6, 0.92, 0.6), matIdx: 9, pos: [2.6, 0.56, -4.95] },

    // MASSIVE Outdoor Quarry Stockpile Yard (South-West!)
    // 4-Tier Stepped VOXEL Golden Sand Mountain (Gunung Pasir Cor 4.2m x 3.2m x 2.25m!)
    { geom: getSharedBoxGeometry(4.2, 0.62, 3.2), matIdx: 4, pos: [-6.1, 0.4, 4.9] },
    { geom: getSharedBoxGeometry(3.2, 0.6, 2.4), matIdx: 4, pos: [-6.1, 1.0, 4.9] },
    { geom: getSharedBoxGeometry(2.1, 0.56, 1.6), matIdx: 4, pos: [-6.1, 1.58, 4.9] },
    { geom: getSharedBoxGeometry(1.1, 0.46, 0.9), matIdx: 4, pos: [-6.1, 2.08, 4.9] },
    // Wooden Sand Sieve (Ayakan Pasir) + Red Wheelbarrow (Gerobak Dorong) beside sand mound!
    { geom: getSharedBoxGeometry(1.15, 0.14, 1.55), matIdx: 11, pos: [-3.9, 0.78, 3.45], rot: [0.55, 0.2, 0] },
    { geom: getSharedBoxGeometry(0.86, 0.44, 0.62), matIdx: 13, pos: [-3.6, 0.48, 2.75], rot: [0, -0.4, 0] },
    { geom: getSharedBoxGeometry(0.32, 0.32, 0.22), matIdx: 10, pos: [-3.18, 0.22, 2.55] },
    // Dark Split-Stone Gravel Mound (Batu Split) + Stacked Red Bricks (Bata Merah) + Concrete Culvert Pipes!
    { geom: getSharedBoxGeometry(2.5, 0.58, 2.1), matIdx: 15, pos: [-6.8, 0.38, 2.7] },
    { geom: getSharedBoxGeometry(1.65, 0.5, 1.4), matIdx: 15, pos: [-6.8, 0.92, 2.7] },
    { geom: getSharedBoxGeometry(0.9, 0.38, 0.8), matIdx: 15, pos: [-6.8, 1.36, 2.7] },
    { geom: getSharedBoxGeometry(1.65, 1.05, 1.15), matIdx: 3, pos: [-3.3, 0.62, 6.1] },
    { geom: getSharedBoxGeometry(1.3, 0.78, 0.95), matIdx: 3, pos: [-4.9, 0.49, 6.4] },
    { geom: getSharedBoxGeometry(0.5, 0.26, 0.4), matIdx: 3, pos: [-4.1, 0.23, 6.95] },
    { geom: getSharedBoxGeometry(0.96, 0.96, 1.25), matIdx: 2, pos: [-8.1, 0.58, 5.8] },
    { geom: getSharedBoxGeometry(0.96, 0.96, 1.25), matIdx: 2, pos: [-8.1, 0.58, 4.4] },

    // HEAVY VEHICLE #1: Classic Yellow-Cab Indonesian Colt Diesel Dump Truck overflowing with sand!
    { geom: getSharedBoxGeometry(1.52, 1.78, 1.82), matIdx: 7, pos: [1.55, 1.36, 4.15], rot: [0, 0.2, 0] },
    { geom: getSharedBoxGeometry(0.18, 0.7, 1.62), matIdx: 12, pos: [2.32, 1.66, 4.0], rot: [0, 0.2, 0] },
    { geom: getSharedBoxGeometry(3.15, 1.28, 1.86), matIdx: 11, pos: [-0.72, 1.18, 4.62], rot: [0, 0.2, 0] },
    { geom: getSharedBoxGeometry(2.65, 0.62, 1.56), matIdx: 4, pos: [-0.72, 2.02, 4.62], rot: [0, 0.2, 0] },
    { geom: getSharedBoxGeometry(0.74, 0.66, 1.98), matIdx: 10, pos: [1.5, 0.46, 4.15], rot: [0, 0.2, 0] },
    { geom: getSharedBoxGeometry(0.74, 0.66, 1.98), matIdx: 10, pos: [-1.25, 0.46, 4.74], rot: [0, 0.2, 0] },

    // HEAVY VEHICLE #2: Teal Engkel Flatbed Material Truck loaded with cement sacks & long iron rebar!
    { geom: getSharedBoxGeometry(1.36, 1.56, 1.66), matIdx: 8, pos: [6.85, 1.22, 4.1], rot: [0, -0.34, 0] },
    { geom: getSharedBoxGeometry(0.16, 0.62, 1.46), matIdx: 12, pos: [7.52, 1.48, 4.35], rot: [0, -0.34, 0] },
    { geom: getSharedBoxGeometry(2.8, 0.64, 1.68), matIdx: 10, pos: [4.88, 0.82, 3.38], rot: [0, -0.34, 0] },
    { geom: getSharedBoxGeometry(2.15, 0.65, 1.3), matIdx: 2, pos: [4.88, 1.42, 3.38], rot: [0, -0.34, 0] },
    { geom: getSharedBoxGeometry(3.2, 0.18, 0.3), matIdx: 10, pos: [5.05, 1.84, 3.32], rot: [0, -0.34, 0] },
    { geom: getSharedBoxGeometry(0.66, 0.58, 1.8), matIdx: 10, pos: [6.75, 0.42, 4.05], rot: [0, -0.34, 0] },
    { geom: getSharedBoxGeometry(0.66, 0.58, 1.8), matIdx: 10, pos: [4.45, 0.42, 3.22], rot: [0, -0.34, 0] },

    // HEAVY VEHICLE #3: White Pickup L300 Material Delivery loaded with paint cans & PVC pipes!
    { geom: getSharedBoxGeometry(1.15, 1.32, 1.44), matIdx: 14, pos: [6.4, 1.02, -0.82], rot: [0, -1.52, 0] },
    { geom: getSharedBoxGeometry(1.85, 0.62, 1.44), matIdx: 14, pos: [6.48, 0.72, 0.62], rot: [0, -1.52, 0] },
    { geom: getSharedBoxGeometry(0.45, 0.48, 0.45), matIdx: 13, pos: [6.3, 1.24, 0.5] },
    { geom: getSharedBoxGeometry(0.45, 0.48, 0.45), matIdx: 7, pos: [6.75, 1.24, 0.68] },
    { geom: getSharedBoxGeometry(0.54, 0.48, 1.54), matIdx: 10, pos: [6.42, 0.36, -0.78], rot: [0, -1.52, 0] },
    { geom: getSharedBoxGeometry(0.54, 0.48, 1.54), matIdx: 10, pos: [6.48, 0.36, 0.75], rot: [0, -1.52, 0] },
  ];

  const mainMesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    dirtySlab,
    mudDirt,
    dustGray,
    brickRed,
    sandGold,
    roofRust,
    wallWeathered,
    truckYellow,
    truckTeal,
    drumBlue,
    sharedDarkMetalMat,
    mats.woodPlankMat,
    mats.windowMat,
    paintRed,
    truckWhite,
    gravelDark,
  ]);
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  root.add(mainMesh);

  if (texPack) {
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'TB. SINAR BANGUNAN', bg: '#73291b', fg: '#fff6e0', accent: '#f2b84b' },
      8.6,
      0.98,
      -3.4,
      4.95,
      -2.92
    );
    const westSign = attachSignboard(
      mainMesh,
      texPack,
      { text: 'TOKO MATERIAL', bg: '#73291b', fg: '#fff6e0', accent: '#f2b84b' },
      4.2,
      0.74,
      -8.75,
      4.55,
      -5.2
    );
    westSign.rotation.y = -Math.PI / 2;
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'GUDANG SEMEN & BESI', bg: '#3b3733', fg: '#fff6e0', accent: '#eab026' },
      4.4,
      0.56,
      5.7,
      4.85,
      -1.82
    );
  }

  return {
    root,
    subColliders: [
      { minX: -8.6, maxX: 1.8, minZ: -7.2, maxZ: -2.6, kind: 'building', tag: 'Toko Utama TB. Sinar Bangunan' },
      { minX: 2.8, maxX: 8.6, minZ: -7.2, maxZ: -2.0, kind: 'building', tag: 'Los Semen TB. Sinar Bangunan' },
      { minX: -8.6, maxX: -2.4, minZ: 2.4, maxZ: 7.0, kind: 'prop', tag: 'Gunung Pasir & Bata Material' },
      { minX: -2.0, maxX: 2.6, minZ: 2.8, maxZ: 6.2, kind: 'prop', tag: 'Truk Dump Colt Diesel' },
      { minX: 3.4, maxX: 8.0, minZ: 1.8, maxZ: 5.4, kind: 'prop', tag: 'Truk Engkel Material' },
      { minX: 5.2, maxX: 7.8, minZ: -1.6, maxZ: 1.4, kind: 'prop', tag: 'Pickup L300 Material' },
    ],
  };
}

// 2b. MASSIVE North-Edge Supermarket + Wide Drive-In Parking Lot (SINARMART GROSIR 24J, 23.6m x 7.2m, facing SOUTH +Z straight into the isometric camera!).
export function createMegaSupermarketCompound(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): MegaCompoundBuilt {
  const root = new THREE.Group();
  const lotAsphalt = mats.getFabricMat('#3a4350');
  const stripeWhite = mats.getFabricMat('#ebeff5');
  const facadeCream = mats.getFabricMat('#ebe6da');
  const brandBlue = mats.getFabricMat('#184b96');
  const brandRed = mats.getFabricMat('#c4322a');
  const brandYellow = mats.getFabricMat('#f2bd3a');
  const carWhite = mats.getFabricMat('#eef2f6');
  const carRed = mats.getFabricMat('#b83c34');
  const carSilver = mats.getFabricMat('#8a96a6');
  const bikeTeal = mats.getFabricMat('#2b8a78');
  const crateGreen = mats.getFabricMat('#2e8253');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Wide 23.6m x 7.0m paved drive-in parking & supermarket forecourt (building on North -Z, wide open parking on South +Z!)
    { geom: getSharedBoxGeometry(23.6, 0.08, 7.0), matIdx: 0, pos: [0, 0.04, 0.1] },
    // Crisp white parking bay lines along South front parking lot (100% open to isometric camera!)
    { geom: getSharedBoxGeometry(0.14, 0.1, 2.7), matIdx: 1, pos: [-10.6, 0.05, 1.9] },
    { geom: getSharedBoxGeometry(0.14, 0.1, 2.7), matIdx: 1, pos: [-8.0, 0.05, 1.9] },
    { geom: getSharedBoxGeometry(0.14, 0.1, 2.7), matIdx: 1, pos: [-5.4, 0.05, 1.9] },
    { geom: getSharedBoxGeometry(0.14, 0.1, 2.7), matIdx: 1, pos: [5.4, 0.05, 1.9] },
    { geom: getSharedBoxGeometry(0.14, 0.1, 2.7), matIdx: 1, pos: [8.0, 0.05, 1.9] },
    { geom: getSharedBoxGeometry(0.14, 0.1, 2.7), matIdx: 1, pos: [10.6, 0.05, 1.9] },
    // Pedestrian crosswalk leading straight into supermarket glass doors
    { geom: getSharedBoxGeometry(0.62, 0.1, 1.15), matIdx: 1, pos: [-1.8, 0.052, 2.4] },
    { geom: getSharedBoxGeometry(0.62, 0.1, 1.15), matIdx: 1, pos: [-0.6, 0.052, 2.4] },
    { geom: getSharedBoxGeometry(0.62, 0.1, 1.15), matIdx: 1, pos: [0.6, 0.052, 2.4] },
    { geom: getSharedBoxGeometry(0.62, 0.1, 1.15), matIdx: 1, pos: [1.8, 0.052, 2.4] },

    // MASSIVE Supermarket Hall along North back (15.8m wide x 3.0m deep x 4.4m tall, front doors face SOUTH +Z directly into camera)
    { geom: getSharedBoxGeometry(15.8, 3.8, 3.0), matIdx: 2, pos: [0, 1.9, -2.0] },
    // Bold Blue-Red-Yellow Supermarket Fascia Crown
    { geom: getSharedBoxGeometry(16.2, 0.78, 3.3), matIdx: 3, pos: [0, 4.08, -2.0] },
    { geom: getSharedBoxGeometry(16.3, 0.24, 3.36), matIdx: 4, pos: [0, 3.62, -2.0] },
    { geom: getSharedBoxGeometry(16.3, 0.2, 3.36), matIdx: 5, pos: [0, 3.4, -2.0] },
    // Bright glazed automatic double entrance doors + entrance awning (facing South -> z = -0.48)
    { geom: getSharedBoxGeometry(4.4, 2.45, 0.18), matIdx: 6, pos: [0, 1.3, -0.48] },
    { geom: getSharedBoxGeometry(5.6, 0.22, 1.45), matIdx: 3, pos: [0, 2.82, 0.22] },
    { geom: getSharedBoxGeometry(0.22, 2.75, 0.22), matIdx: 7, pos: [-2.6, 1.4, 0.85] },
    { geom: getSharedBoxGeometry(0.22, 2.75, 0.22), matIdx: 7, pos: [2.6, 1.4, 0.85] },
    // Panoramic storefront display windows left & right (100% visible in ISO!)
    { geom: getSharedBoxGeometry(4.4, 1.75, 0.16), matIdx: 6, pos: [-5.1, 1.62, -0.48] },
    { geom: getSharedBoxGeometry(4.4, 1.75, 0.16), matIdx: 6, pos: [5.1, 1.62, -0.48] },
    // Outdoor promo racks (water gallons, colorful drink crates, shopping carts corral!)
    { geom: getSharedBoxGeometry(1.5, 0.85, 0.68), matIdx: 12, pos: [-5.1, 0.48, -0.02] },
    { geom: getSharedBoxGeometry(1.3, 0.8, 0.68), matIdx: 4, pos: [-3.5, 0.45, -0.02] },
    { geom: getSharedBoxGeometry(2.0, 0.74, 0.76), matIdx: 10, pos: [4.6, 0.42, 0.02] },
    { geom: getSharedBoxGeometry(2.1, 0.12, 0.86), matIdx: 3, pos: [4.6, 0.84, 0.02] },

    // Dedicated ATM CENTER 24J glass kiosk on North-West wing (facing South!)
    { geom: getSharedBoxGeometry(2.5, 2.95, 2.2), matIdx: 3, pos: [-9.8, 1.48, -2.05] },
    { geom: getSharedBoxGeometry(2.7, 0.32, 2.4), matIdx: 5, pos: [-9.8, 3.1, -2.05] },
    { geom: getSharedBoxGeometry(1.75, 1.65, 0.16), matIdx: 6, pos: [-9.8, 1.42, -0.92] },

    // Pos Parkir booth on North-East wing (facing South!)
    { geom: getSharedBoxGeometry(1.6, 2.25, 1.6), matIdx: 3, pos: [9.8, 1.12, -2.05] },
    { geom: getSharedBoxGeometry(1.85, 0.22, 1.85), matIdx: 5, pos: [9.8, 2.34, -2.05] },
    { geom: getSharedBoxGeometry(1.0, 0.76, 0.14), matIdx: 6, pos: [9.8, 1.46, -1.22] },

    // 3 Parked Customer Cars with painted voxel roof caps in South front bays!
    // Car 1 (White MPV, West bay 1)
    { geom: getSharedBoxGeometry(1.68, 0.72, 2.7), matIdx: 8, pos: [-9.3, 0.54, 1.9] },
    { geom: getSharedBoxGeometry(1.48, 0.54, 1.7), matIdx: 6, pos: [-9.3, 1.12, 1.85] },
    { geom: getSharedBoxGeometry(1.52, 0.12, 1.76), matIdx: 8, pos: [-9.3, 1.44, 1.85] },
    { geom: getSharedBoxGeometry(1.78, 0.42, 0.54), matIdx: 7, pos: [-9.3, 0.25, 1.05] },
    { geom: getSharedBoxGeometry(1.78, 0.42, 0.54), matIdx: 7, pos: [-9.3, 0.25, 2.75] },
    // Car 2 (Red Sedan, West bay 2)
    { geom: getSharedBoxGeometry(1.66, 0.68, 2.65), matIdx: 9, pos: [-6.7, 0.52, 1.9] },
    { geom: getSharedBoxGeometry(1.46, 0.48, 1.5), matIdx: 6, pos: [-6.7, 1.06, 1.88] },
    { geom: getSharedBoxGeometry(1.5, 0.11, 1.56), matIdx: 9, pos: [-6.7, 1.35, 1.88] },
    { geom: getSharedBoxGeometry(1.76, 0.4, 0.52), matIdx: 7, pos: [-6.7, 0.24, 1.08] },
    { geom: getSharedBoxGeometry(1.76, 0.4, 0.52), matIdx: 7, pos: [-6.7, 0.24, 2.72] },
    // Car 3 (Silver Hatchback, East bay 1)
    { geom: getSharedBoxGeometry(1.66, 0.7, 2.65), matIdx: 10, pos: [6.7, 0.52, 1.9] },
    { geom: getSharedBoxGeometry(1.46, 0.5, 1.6), matIdx: 6, pos: [6.7, 1.08, 1.85] },
    { geom: getSharedBoxGeometry(1.5, 0.11, 1.66), matIdx: 10, pos: [6.7, 1.38, 1.85] },
    { geom: getSharedBoxGeometry(1.76, 0.4, 0.52), matIdx: 7, pos: [6.7, 0.24, 1.08] },
    { geom: getSharedBoxGeometry(1.76, 0.4, 0.52), matIdx: 7, pos: [6.7, 0.24, 2.72] },

    // 3 Parked Customer Motorbikes in East motorcycle bay!
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.4), matIdx: 11, pos: [8.6, 0.5, 1.95] },
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.4), matIdx: 4, pos: [9.45, 0.5, 1.95] },
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.4), matIdx: 3, pos: [10.3, 0.5, 1.95] },
  ];

  const mainMesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    lotAsphalt,
    stripeWhite,
    facadeCream,
    brandBlue,
    brandRed,
    brandYellow,
    mats.windowMat,
    sharedDarkMetalMat,
    carWhite,
    carRed,
    carSilver,
    bikeTeal,
    crateGreen,
  ]);
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  root.add(mainMesh);

  if (texPack) {
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'SINARMART GROSIR 24J', bg: '#184b96', fg: '#ffffff', accent: '#f2bd3a' },
      10.2,
      0.98,
      0,
      4.55,
      -0.32,
      0
    );
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'ATM 24J', bg: '#12366e', fg: '#ffffff', accent: '#f2bd3a' },
      2.3,
      0.48,
      -9.8,
      3.48,
      -0.84,
      0
    );
  }

  return {
    root,
    subColliders: [
      { minX: -8.0, maxX: 8.0, minZ: -3.4, maxZ: -0.4, kind: 'building', tag: 'Sinarmart Grosir 24J' },
      { minX: -11.1, maxX: -8.5, minZ: -3.1, maxZ: -0.8, kind: 'building', tag: 'ATM Center 24J' },
      { minX: 8.9, maxX: 10.7, minZ: -2.9, maxZ: -1.1, kind: 'building', tag: 'Pos Parkir Grosir' },
      { minX: -10.3, maxX: -5.6, minZ: 0.6, maxZ: 3.1, kind: 'prop', tag: 'Parkir Mobil Barat Grosir' },
      { minX: 5.7, maxX: 10.7, minZ: 0.6, maxZ: 3.1, kind: 'prop', tag: 'Parkir Mobil & Motor Timur Grosir' },
    ],
  };
}

// 2c. Lively West-Edge Terminal Overflow Parking & Bus Pool Bay (14.8m x 6.0m, rotated facing EAST +X directly toward the isometric camera & across from Terminal Bus!).
export function createTerminalParkingHubCompound(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): THREE.Mesh {
  const lotAsphalt = mats.getFabricMat('#363f4c');
  const stripeYellow = mats.getFabricMat('#f0b636');
  const stripeWhite = mats.getFabricMat('#e8edf5');
  const busBlue = mats.getFabricMat('#1f6e8f');
  const creamWhite = mats.getFabricMat('#f0ece0');
  const roofBlue = mats.getFabricMat('#1b4c8a');
  const carCharcoal = mats.getFabricMat('#475261');
  const carCream = mats.getFabricMat('#dcd2b8');
  const barrierRed = mats.getFabricMat('#d93829');
  const bikeGreen = mats.getFabricMat('#2b7556');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Wide 14.8m x 6.0m asphalt bus pool & public parking bay (back on -Z, open street entrance on +Z!)
    { geom: getSharedBoxGeometry(14.8, 0.1, 6.0), matIdx: 0, pos: [0, 0.05, 0] },
    // Crisp painted parking stripes
    { geom: getSharedBoxGeometry(0.16, 0.12, 3.8), matIdx: 1, pos: [-7.0, 0.06, 0.5] },
    { geom: getSharedBoxGeometry(0.16, 0.12, 3.8), matIdx: 1, pos: [-1.2, 0.06, 0.5] },
    { geom: getSharedBoxGeometry(0.14, 0.12, 3.4), matIdx: 2, pos: [1.6, 0.06, 0.7] },
    { geom: getSharedBoxGeometry(0.14, 0.12, 3.4), matIdx: 2, pos: [4.3, 0.06, 0.7] },

    // GIANT Standby Intercity Bus parked cleanly in Bay 1 (facing camera!)
    { geom: getSharedBoxGeometry(5.2, 2.05, 1.88), matIdx: 3, pos: [-4.1, 1.46, -0.3], rot: [0, 0.16, 0] },
    { geom: getSharedBoxGeometry(5.24, 0.28, 1.92), matIdx: 4, pos: [-4.1, 1.06, -0.3], rot: [0, 0.16, 0] },
    { geom: getSharedBoxGeometry(2.2, 0.26, 1.15), matIdx: 4, pos: [-4.1, 2.6, -0.3], rot: [0, 0.16, 0] },
    { geom: getSharedBoxGeometry(4.4, 0.66, 1.94), matIdx: 10, pos: [-4.1, 1.92, -0.3], rot: [0, 0.16, 0] },
    { geom: getSharedBoxGeometry(0.72, 0.58, 2.0), matIdx: 11, pos: [-5.5, 0.4, -0.08], rot: [0, 0.16, 0] },
    { geom: getSharedBoxGeometry(0.72, 0.58, 2.0), matIdx: 11, pos: [-2.7, 0.4, -0.52], rot: [0, 0.16, 0] },

    // Shaded Gazebo Tunggu & Signboard (center back!)
    { geom: getSharedBoxGeometry(4.2, 0.26, 2.5), matIdx: 5, pos: [1.4, 3.15, -1.45] },
    { geom: getSharedBoxGeometry(4.35, 0.14, 2.65), matIdx: 1, pos: [1.4, 2.98, -1.45] },
    { geom: getSharedBoxGeometry(0.2, 3.0, 0.2), matIdx: 11, pos: [-0.5, 1.5, -2.5] },
    { geom: getSharedBoxGeometry(0.2, 3.0, 0.2), matIdx: 11, pos: [3.3, 1.5, -2.5] },
    { geom: getSharedBoxGeometry(0.2, 3.0, 0.2), matIdx: 11, pos: [-0.5, 1.5, -0.4] },
    { geom: getSharedBoxGeometry(0.2, 3.0, 0.2), matIdx: 11, pos: [3.3, 1.5, -0.4] },
    { geom: getSharedBoxGeometry(3.0, 0.48, 0.62), matIdx: 1, pos: [1.4, 0.34, -1.85] },

    // 2 Parked Cars with painted roofs + 3 Scooters
    { geom: getSharedBoxGeometry(1.68, 0.7, 2.75), matIdx: 6, pos: [0.2, 0.52, 1.1] },
    { geom: getSharedBoxGeometry(1.48, 0.5, 1.6), matIdx: 10, pos: [0.2, 1.08, 1.08] },
    { geom: getSharedBoxGeometry(1.52, 0.11, 1.66), matIdx: 6, pos: [0.2, 1.38, 1.08] },
    { geom: getSharedBoxGeometry(1.68, 0.7, 2.75), matIdx: 7, pos: [2.95, 0.52, 1.1] },
    { geom: getSharedBoxGeometry(1.48, 0.5, 1.6), matIdx: 10, pos: [2.95, 1.08, 1.08] },
    { geom: getSharedBoxGeometry(1.52, 0.11, 1.66), matIdx: 7, pos: [2.95, 1.38, 1.08] },
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.38), matIdx: 1, pos: [4.8, 0.48, -1.5] },
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.38), matIdx: 9, pos: [5.65, 0.48, -1.5] },

    // Pos Parkir & Red-White Entry Barrier Gate (front right!)
    { geom: getSharedBoxGeometry(1.6, 2.25, 1.6), matIdx: 5, pos: [6.2, 1.12, 1.5] },
    { geom: getSharedBoxGeometry(1.85, 0.22, 1.85), matIdx: 1, pos: [6.2, 2.34, 1.5] },
    { geom: getSharedBoxGeometry(0.95, 0.75, 0.14), matIdx: 10, pos: [6.2, 1.46, 2.32] },
    { geom: getSharedBoxGeometry(2.3, 0.13, 0.13), matIdx: 8, pos: [4.4, 1.16, 2.0], rot: [0, 0, 0.22] },
  ];

  const mainMesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    lotAsphalt,
    stripeYellow,
    stripeWhite,
    busBlue,
    creamWhite,
    roofBlue,
    carCharcoal,
    carCream,
    barrierRed,
    bikeGreen,
    mats.windowMat,
    sharedDarkMetalMat,
  ]);
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;

  if (texPack) {
    attachSignboard(
      mainMesh,
      texPack,
      { text: 'PARKIR & POOL TERMINAL', bg: '#153d73', fg: '#ffffff', accent: '#f2be42' },
      5.2,
      0.66,
      1.4,
      3.55,
      -0.12,
      0
    );
  }
  return mainMesh;
}

// 2d. Versatile Perimeter Parking, Truck Rest Area & Loading Yards (eliminates empty grass stretches on North, West & East edges!).
export function createPerimeterParkingYard(
  mats: SharedMaterialLibrary,
  texPack: ProceduralTexturePack | undefined,
  variant: 'truck_rest' | 'market_park' | 'west_dock' | 'west_rest' | 'east_park'
): MegaCompoundBuilt {
  const root = new THREE.Group();
  const asphalt = mats.getFabricMat('#3a4350');
  const concrete = mats.getFabricMat('#8a8880');
  const yellow = mats.getFabricMat('#ebb332');
  const white = mats.getFabricMat('#eef2f6');
  const teal = mats.getFabricMat('#266f7a');
  const red = mats.getFabricMat('#b83c32');
  const green = mats.getFabricMat('#2a7852');
  const blue = mats.getFabricMat('#1f5a96');
  const brown = mats.getFabricMat('#9c6e44');

  if (variant === 'west_rest') {
    const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
      // 14.2m x 5.8m West-Edge Rest Area & Kuliner Barat (rotated facing EAST +X directly into ISO camera!)
      { geom: getSharedBoxGeometry(14.2, 0.1, 5.8), matIdx: 0, pos: [0, 0.05, 0] },
      { geom: getSharedBoxGeometry(0.16, 0.12, 3.8), matIdx: 2, pos: [-2.4, 0.06, 0.4] },
      { geom: getSharedBoxGeometry(0.16, 0.12, 3.8), matIdx: 2, pos: [2.8, 0.06, 0.4] },
      // Shaded Warung Kopi & Rest Shelter (center back)
      { geom: getSharedBoxGeometry(4.8, 2.55, 2.2), matIdx: 3, pos: [0.2, 1.32, -1.6] },
      { geom: getSharedBoxGeometry(5.4, 0.34, 3.1), matIdx: 6, pos: [0.2, 2.82, -1.35] },
      { geom: getSharedBoxGeometry(3.6, 0.82, 0.6), matIdx: 8, pos: [0.2, 0.46, -0.25] },
      // Parked Yellow-Cab Cargo Truck (left bay)
      { geom: getSharedBoxGeometry(1.38, 1.56, 1.65), matIdx: 2, pos: [-3.4, 1.18, 0.2] },
      { geom: getSharedBoxGeometry(2.9, 1.68, 1.7), matIdx: 3, pos: [-5.55, 1.28, 0.2] },
      { geom: getSharedBoxGeometry(0.64, 0.56, 1.8), matIdx: 9, pos: [-3.4, 0.38, 0.2] },
      { geom: getSharedBoxGeometry(0.64, 0.56, 1.8), matIdx: 9, pos: [-6.0, 0.38, 0.2] },
      // Parked Teal Truck + Benches (right bay)
      { geom: getSharedBoxGeometry(1.32, 1.48, 1.6), matIdx: 4, pos: [3.8, 1.12, 0.2] },
      { geom: getSharedBoxGeometry(2.6, 1.42, 1.64), matIdx: 7, pos: [5.75, 1.14, 0.2] },
      { geom: getSharedBoxGeometry(0.62, 0.54, 1.74), matIdx: 9, pos: [3.8, 0.36, 0.2] },
      { geom: getSharedBoxGeometry(0.62, 0.54, 1.74), matIdx: 9, pos: [6.0, 0.36, 0.2] },
    ];
    const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
      asphalt,
      concrete,
      yellow,
      white,
      teal,
      red,
      green,
      blue,
      brown,
      sharedDarkMetalMat,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    if (texPack) {
      attachSignboard(
        mesh,
        texPack,
        { text: 'REST AREA & KULINER BARAT', bg: '#1e5c3e', fg: '#fff8e6', accent: '#f2c14e' },
        5.2,
        0.62,
        0.2,
        3.32,
        0.24
      );
    }
    return {
      root,
      subColliders: [
        { minX: -6.8, maxX: 6.8, minZ: -2.6, maxZ: 2.6, kind: 'building', tag: 'Rest Area & Kuliner Barat' },
      ],
    };
  }

  if (variant === 'truck_rest') {
    const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
      // 21.6m x 6.4m North-Edge Truck Rest Area & Parking Lot
      { geom: getSharedBoxGeometry(21.6, 0.08, 6.4), matIdx: 0, pos: [0, 0.04, 0] },
      { geom: getSharedBoxGeometry(0.16, 0.1, 4.2), matIdx: 2, pos: [-9.8, 0.05, 0.2] },
      { geom: getSharedBoxGeometry(0.16, 0.1, 4.2), matIdx: 2, pos: [-3.8, 0.05, 0.2] },
      { geom: getSharedBoxGeometry(0.16, 0.1, 4.2), matIdx: 2, pos: [3.8, 0.05, 0.2] },
      { geom: getSharedBoxGeometry(0.16, 0.1, 4.2), matIdx: 2, pos: [9.8, 0.05, 0.2] },
      // Shaded Warung & Gazebo Rest Shelter (center back)
      { geom: getSharedBoxGeometry(5.6, 2.7, 2.4), matIdx: 3, pos: [0, 1.38, -1.8] },
      { geom: getSharedBoxGeometry(6.2, 0.35, 3.4), matIdx: 6, pos: [0, 2.95, -1.5] },
      { geom: getSharedBoxGeometry(4.2, 0.85, 0.65), matIdx: 8, pos: [0, 0.48, -0.35] },
      // Parked Yellow-Cab Cargo Truck (West bay)
      { geom: getSharedBoxGeometry(1.45, 1.65, 1.72), matIdx: 2, pos: [-5.2, 1.24, -0.35] },
      { geom: getSharedBoxGeometry(3.2, 1.75, 1.78), matIdx: 3, pos: [-7.55, 1.35, -0.35] },
      { geom: getSharedBoxGeometry(0.68, 0.6, 1.88), matIdx: 9, pos: [-5.2, 0.4, -0.35] },
      { geom: getSharedBoxGeometry(0.68, 0.6, 1.88), matIdx: 9, pos: [-8.1, 0.4, -0.35] },
      // Parked Teal Cargo Truck (East bay)
      { geom: getSharedBoxGeometry(1.4, 1.55, 1.68), matIdx: 4, pos: [5.4, 1.18, -0.35] },
      { geom: getSharedBoxGeometry(3.0, 1.55, 1.72), matIdx: 7, pos: [7.65, 1.22, -0.35] },
      { geom: getSharedBoxGeometry(0.66, 0.58, 1.82), matIdx: 9, pos: [5.4, 0.38, -0.35] },
      { geom: getSharedBoxGeometry(0.66, 0.58, 1.82), matIdx: 9, pos: [8.1, 0.38, -0.35] },
    ];
    const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
      asphalt,
      concrete,
      yellow,
      white,
      teal,
      red,
      green,
      blue,
      brown,
      sharedDarkMetalMat,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    if (texPack) {
      attachSignboard(
        mesh,
        texPack,
        { text: 'REST AREA & PARKIR TRUK', bg: '#1e5c3e', fg: '#fff8e6', accent: '#f2c14e' },
        5.8,
        0.64,
        0,
        3.48,
        0.25
      );
    }
    return {
      root,
      subColliders: [
        { minX: -3.0, maxX: 3.0, minZ: -3.0, maxZ: -0.2, kind: 'building', tag: 'Rest Area Utara' },
        { minX: -9.3, maxX: -4.3, minZ: -1.4, maxZ: 0.7, kind: 'prop', tag: 'Truk Parkir Rest Area Barat' },
        { minX: 4.5, maxX: 9.3, minZ: -1.4, maxZ: 0.7, kind: 'prop', tag: 'Truk Parkir Rest Area Timur' },
      ],
    };
  }

  if (variant === 'market_park') {
    const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
      // 21.6m x 6.4m North-East Market & Public Parking Plaza
      { geom: getSharedBoxGeometry(21.6, 0.08, 6.4), matIdx: 1, pos: [0, 0.04, 0] },
      // 3 Colorful Open-Air Market Canopies along back
      { geom: getSharedBoxGeometry(4.6, 0.24, 2.8), matIdx: 5, pos: [-6.8, 2.85, -1.6] },
      { geom: getSharedBoxGeometry(4.6, 0.24, 2.8), matIdx: 7, pos: [0, 2.85, -1.6] },
      { geom: getSharedBoxGeometry(4.6, 0.24, 2.8), matIdx: 6, pos: [6.8, 2.85, -1.6] },
      // Wooden market display counters underneath
      { geom: getSharedBoxGeometry(3.8, 0.92, 1.15), matIdx: 8, pos: [-6.8, 0.5, -1.8] },
      { geom: getSharedBoxGeometry(3.8, 0.92, 1.15), matIdx: 8, pos: [0, 0.5, -1.8] },
      { geom: getSharedBoxGeometry(3.8, 0.92, 1.15), matIdx: 8, pos: [6.8, 0.5, -1.8] },
      // Support posts
      { geom: getSharedBoxGeometry(0.18, 2.8, 0.18), matIdx: 9, pos: [-8.9, 1.4, -2.8] },
      { geom: getSharedBoxGeometry(0.18, 2.8, 0.18), matIdx: 9, pos: [-4.7, 1.4, -2.8] },
      { geom: getSharedBoxGeometry(0.18, 2.8, 0.18), matIdx: 9, pos: [-2.1, 1.4, -2.8] },
      { geom: getSharedBoxGeometry(0.18, 2.8, 0.18), matIdx: 9, pos: [2.1, 1.4, -2.8] },
      { geom: getSharedBoxGeometry(0.18, 2.8, 0.18), matIdx: 9, pos: [4.7, 1.4, -2.8] },
      { geom: getSharedBoxGeometry(0.18, 2.8, 0.18), matIdx: 9, pos: [8.9, 1.4, -2.8] },
      // Parked visitor car & 4 scooters on plaza edge
      { geom: getSharedBoxGeometry(3.0, 0.72, 1.65), matIdx: 3, pos: [-6.8, 0.52, 1.4] },
      { geom: getSharedBoxGeometry(1.75, 0.55, 1.48), matIdx: 9, pos: [-6.8, 1.12, 1.4] },
      { geom: getSharedBoxGeometry(0.55, 0.76, 1.4), matIdx: 2, pos: [4.6, 0.48, 1.4] },
      { geom: getSharedBoxGeometry(0.55, 0.76, 1.4), matIdx: 5, pos: [5.6, 0.48, 1.4] },
      { geom: getSharedBoxGeometry(0.55, 0.76, 1.4), matIdx: 4, pos: [6.6, 0.48, 1.4] },
      { geom: getSharedBoxGeometry(0.55, 0.76, 1.4), matIdx: 7, pos: [7.6, 0.48, 1.4] },
    ];
    const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
      asphalt,
      concrete,
      yellow,
      white,
      teal,
      red,
      green,
      blue,
      brown,
      sharedDarkMetalMat,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    if (texPack) {
      attachSignboard(
        mesh,
        texPack,
        { text: 'PASAR PAGI & PARKIR UTARA', bg: '#1e4b85', fg: '#ffffff', accent: '#f2c14e' },
        6.0,
        0.64,
        0,
        3.35,
        -0.18
      );
    }
    return {
      root,
      subColliders: [
        { minX: -9.0, maxX: -4.6, minZ: -2.9, maxZ: -1.1, kind: 'building', tag: 'Lapak Pasar Pagi Barat' },
        { minX: -2.2, maxX: 2.2, minZ: -2.9, maxZ: -1.1, kind: 'building', tag: 'Lapak Pasar Pagi Tengah' },
        { minX: 4.6, maxX: 9.0, minZ: -2.9, maxZ: -1.1, kind: 'building', tag: 'Lapak Pasar Pagi Timur' },
        { minX: -8.5, maxX: -5.1, minZ: 0.5, maxZ: 2.3, kind: 'prop', tag: 'Mobil Parkir Pasar Pagi' },
      ],
    };
  }

  if (variant === 'west_dock') {
    const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
      // 11.4m x 5.2m West Industrial Truck Loading & Parking Bay
      { geom: getSharedBoxGeometry(11.4, 0.1, 5.2), matIdx: 0, pos: [0, 0.05, 0] },
      { geom: getSharedBoxGeometry(0.16, 0.12, 3.8), matIdx: 2, pos: [-3.4, 0.06, 0.4] },
      { geom: getSharedBoxGeometry(0.16, 0.12, 3.8), matIdx: 2, pos: [3.4, 0.06, 0.4] },
      // Parked Box Cargo Truck
      { geom: getSharedBoxGeometry(1.35, 1.55, 1.62), matIdx: 2, pos: [1.6, 1.15, 0.45] },
      { geom: getSharedBoxGeometry(3.1, 1.8, 1.68), matIdx: 3, pos: [-0.65, 1.32, 0.45] },
      { geom: getSharedBoxGeometry(0.62, 0.54, 1.78), matIdx: 9, pos: [1.6, 0.36, 0.45] },
      { geom: getSharedBoxGeometry(0.62, 0.54, 1.78), matIdx: 9, pos: [-1.1, 0.36, 0.45] },
      // Stacked Wooden Shipping Pallets & Blue Drums
      { geom: getSharedBoxGeometry(1.45, 0.95, 1.25), matIdx: 8, pos: [-4.4, 0.56, -0.4] },
      { geom: getSharedBoxGeometry(1.2, 0.72, 1.1), matIdx: 8, pos: [4.3, 0.44, -0.5] },
      { geom: getSharedBoxGeometry(0.54, 0.85, 0.54), matIdx: 7, pos: [4.5, 0.5, 1.0] },
      { geom: getSharedBoxGeometry(0.54, 0.85, 0.54), matIdx: 7, pos: [3.85, 0.5, 1.0] },
    ];
    const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
      asphalt,
      concrete,
      yellow,
      white,
      teal,
      red,
      green,
      blue,
      brown,
      sharedDarkMetalMat,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return {
      root,
      subColliders: [
        { minX: -5.4, maxX: 5.4, minZ: -2.2, maxZ: 2.2, kind: 'building', tag: 'Parkir Truk Barat' },
      ],
    };
  }

  // 'east_park': Cozy Kampung Motorbike Carport & Community Yard along Gang Timur!
  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(11.4, 0.1, 5.2), matIdx: 1, pos: [0, 0.05, 0] },
    // Shaded corrugated motorbike carport
    { geom: getSharedBoxGeometry(6.2, 0.2, 2.8), matIdx: 6, pos: [-1.4, 2.55, -0.6] },
    { geom: getSharedBoxGeometry(0.18, 2.5, 0.18), matIdx: 9, pos: [-4.3, 1.28, -1.8] },
    { geom: getSharedBoxGeometry(0.18, 2.5, 0.18), matIdx: 9, pos: [1.5, 1.28, -1.8] },
    { geom: getSharedBoxGeometry(0.18, 2.5, 0.18), matIdx: 9, pos: [-4.3, 1.28, 0.6] },
    { geom: getSharedBoxGeometry(0.18, 2.5, 0.18), matIdx: 9, pos: [1.5, 1.28, 0.6] },
    // 3 Parked Scooters + 1 Pickup + Community Bench
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.4), matIdx: 5, pos: [-3.2, 0.48, -0.4] },
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.4), matIdx: 7, pos: [-2.1, 0.48, -0.4] },
    { geom: getSharedBoxGeometry(0.54, 0.76, 1.4), matIdx: 2, pos: [-1.0, 0.48, -0.4] },
    { geom: getSharedBoxGeometry(2.6, 1.15, 1.42), matIdx: 3, pos: [3.6, 0.85, 0.2] },
    { geom: getSharedBoxGeometry(2.2, 0.45, 0.55), matIdx: 8, pos: [-2.2, 0.3, 1.65] },
  ];
  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    asphalt,
    concrete,
    yellow,
    white,
    teal,
    red,
    green,
    blue,
    brown,
    sharedDarkMetalMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return {
    root,
    subColliders: [
      { minX: -5.4, maxX: 5.4, minZ: -2.2, maxZ: 2.2, kind: 'building', tag: 'Parkir Warga Timur' },
    ],
  };
}

// 3. Gudang Ekspedisi & Logistik Sinar (13.6m x 5.8m industrial hub with 3 loading docks, parcel pallets & box truck!).
export function createLogisticsWarehouseComplex(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): THREE.Mesh {
  const steelBlue = mats.getFabricMat('#2b4666');
  const wallLight = mats.getFabricMat('#d9dfe8');
  const shutterGray = mats.getFabricMat('#626d7d');
  const parcelBrown = mats.getFabricMat('#b88750');
  const accentAmber = mats.getFabricMat('#e89b3c');
  const truckWhite = mats.getFabricMat('#eef2f7');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Raised concrete freight yard & loading dock platform
    { geom: getSharedBoxGeometry(13.6, 0.22, 5.8), matIdx: 0, pos: [0, 0.11, 0] },
    { geom: getSharedBoxGeometry(12.8, 0.65, 1.35), matIdx: 0, pos: [0, 0.45, 0.55] },
    // Huge corrugated steel logistics hall
    { geom: getSharedBoxGeometry(12.8, 4.6, 3.3), matIdx: 1, pos: [0, 2.5, -1.2] },
    { geom: getSharedBoxGeometry(13.2, 0.65, 3.7), matIdx: 2, pos: [0, 5.05, -1.2] },
    { geom: getSharedBoxGeometry(13.2, 0.2, 3.74), matIdx: 5, pos: [0, 4.65, -1.2] },
    // 3 Wide steel roll-up loading bay doors + overhead rain canopy
    { geom: getSharedBoxGeometry(2.6, 2.4, 0.16), matIdx: 3, pos: [-4.1, 1.9, 0.48] },
    { geom: getSharedBoxGeometry(2.6, 2.4, 0.16), matIdx: 3, pos: [0, 1.9, 0.48] },
    { geom: getSharedBoxGeometry(2.6, 2.4, 0.16), matIdx: 3, pos: [4.1, 1.9, 0.48] },
    { geom: getSharedBoxGeometry(12.6, 0.18, 1.5), matIdx: 2, pos: [0, 3.35, 1.15] },
    // Stacked brown delivery cardboard parcel pallets on dock!
    { geom: getSharedBoxGeometry(1.1, 0.88, 0.9), matIdx: 4, pos: [-4.3, 1.2, 0.85] },
    { geom: getSharedBoxGeometry(0.95, 0.72, 0.85), matIdx: 4, pos: [-2.8, 1.12, 0.88] },
    { geom: getSharedBoxGeometry(1.2, 0.96, 0.9), matIdx: 4, pos: [4.1, 1.24, 0.85] },
    { geom: getSharedBoxGeometry(0.85, 0.64, 0.8), matIdx: 4, pos: [5.4, 1.08, 0.9] },
    // Parked Box Delivery Truck docked at center bay!
    { geom: getSharedBoxGeometry(2.6, 1.75, 1.48), matIdx: 6, pos: [-0.3, 1.38, 1.92] },
    { geom: getSharedBoxGeometry(2.64, 0.22, 1.52), matIdx: 5, pos: [-0.3, 1.38, 1.92] },
    { geom: getSharedBoxGeometry(1.05, 1.32, 1.44), matIdx: 2, pos: [1.52, 1.06, 1.92] },
    { geom: getSharedCylinderGeometry(0.28, 0.28, 1.56, 8), matIdx: 7, pos: [-1.1, 0.44, 1.92], rot: [Math.PI / 2, 0, 0] },
    { geom: getSharedCylinderGeometry(0.28, 0.28, 1.56, 8), matIdx: 7, pos: [1.45, 0.44, 1.92], rot: [Math.PI / 2, 0, 0] },
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.stoneTrimMat,
    wallLight,
    steelBlue,
    shutterGray,
    parcelBrown,
    accentAmber,
    truckWhite,
    sharedDarkMetalMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'GUDANG EKSPEDISI', bg: '#1e3554', fg: '#ffffff', accent: '#f2b149' },
      6.4,
      0.78,
      0,
      5.0,
      0.68
    );
  }
  return mesh;
}

// 4. GOR & Gedung Serbaguna Sinarjaya (11.2m x 5.0m grand vaulted civic sports arena!).
export function createGorStadiumComplex(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): THREE.Mesh {
  const arenaTeal = mats.getFabricMat('#1f615d');
  const wallCream = mats.getFabricMat('#ebe5d8');
  const goldAccent = mats.getFabricMat('#e5a535');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(11.2, 0.28, 5.0), matIdx: 0, pos: [0, 0.14, 0] },
    // Lower arena hall walls
    { geom: getSharedBoxGeometry(10.6, 3.6, 4.2), matIdx: 1, pos: [0, 2.05, -0.2] },
    // Stepped arched stadium dome crown
    { geom: getSharedBoxGeometry(10.9, 0.85, 4.4), matIdx: 2, pos: [0, 4.25, -0.2] },
    { geom: getSharedBoxGeometry(9.2, 0.9, 3.4), matIdx: 2, pos: [0, 5.1, -0.2] },
    { geom: getSharedBoxGeometry(7.2, 0.55, 2.4), matIdx: 3, pos: [0, 5.8, -0.2] },
    // Entrance colonnade porch & tall glowing lobby windows
    { geom: getSharedBoxGeometry(5.0, 0.26, 1.25), matIdx: 2, pos: [0, 2.6, 2.3] },
    { geom: getSharedBoxGeometry(0.28, 2.5, 0.28), matIdx: 0, pos: [-2.2, 1.35, 2.7] },
    { geom: getSharedBoxGeometry(0.28, 2.5, 0.28), matIdx: 0, pos: [2.2, 1.35, 2.7] },
    { geom: getSharedBoxGeometry(3.6, 1.65, 0.14), matIdx: 4, pos: [0, 1.35, 1.94] },
    { geom: getSharedBoxGeometry(1.8, 1.45, 0.14), matIdx: 4, pos: [-3.7, 2.1, 1.94] },
    { geom: getSharedBoxGeometry(1.8, 1.45, 0.14), matIdx: 4, pos: [3.7, 2.1, 1.94] },
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.stoneTrimMat,
    wallCream,
    arenaTeal,
    goldAccent,
    mats.windowMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'GOR SINARJAYA', bg: '#164d4a', fg: '#ffffff', accent: '#f2be42' },
      5.2,
      0.7,
      0,
      3.15,
      2.94
    );
  }
  return mesh;
}

// 5. Pasar Induk Sinar Selatan (11.2m x 5.2m twin-gabled wholesale produce market + colorful crates & pickup!).
export function createWholesaleMarketComplex(
  mats: SharedMaterialLibrary,
  texPack?: ProceduralTexturePack
): THREE.Mesh {
  const roofClay = mats.getFabricMat('#a1422e');
  const wallWarm = mats.getFabricMat('#ece0c8');
  const crateGreen = mats.getFabricMat('#3a8a4e');
  const crateOrange = mats.getFabricMat('#e07b28');
  const pickupTeal = mats.getFabricMat('#296e5a');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(11.2, 0.24, 5.2), matIdx: 0, pos: [0, 0.12, 0] },
    // Main wholesale market shed
    { geom: getSharedBoxGeometry(10.4, 3.2, 3.6), matIdx: 1, pos: [0, 1.8, -0.5] },
    // Iconic twin-gabled pitched roofs
    { geom: getSharedBoxGeometry(5.3, 0.9, 4.1), matIdx: 2, pos: [-2.65, 3.8, -0.5] },
    { geom: getSharedBoxGeometry(5.3, 0.9, 4.1), matIdx: 2, pos: [2.65, 3.8, -0.5] },
    { geom: getSharedBoxGeometry(4.0, 0.65, 3.2), matIdx: 2, pos: [-2.65, 4.5, -0.5] },
    { geom: getSharedBoxGeometry(4.0, 0.65, 3.2), matIdx: 2, pos: [2.65, 4.5, -0.5] },
    // Front awning & wide open vendor archways
    { geom: getSharedBoxGeometry(10.6, 0.22, 1.5), matIdx: 3, pos: [0, 2.75, 1.8] },
    { geom: getSharedBoxGeometry(2.4, 1.6, 0.14), matIdx: 5, pos: [-3.2, 1.2, 1.34] },
    { geom: getSharedBoxGeometry(2.4, 1.6, 0.14), matIdx: 5, pos: [0, 1.2, 1.34] },
    { geom: getSharedBoxGeometry(2.4, 1.6, 0.14), matIdx: 5, pos: [3.2, 1.2, 1.34] },
    // Vibrant produce crates (sayur & buah!) lined along front veranda
    { geom: getSharedBoxGeometry(1.1, 0.64, 0.8), matIdx: 3, pos: [-4.1, 0.56, 2.05] },
    { geom: getSharedBoxGeometry(1.1, 0.72, 0.8), matIdx: 4, pos: [-2.7, 0.6, 2.05] },
    { geom: getSharedBoxGeometry(1.1, 0.62, 0.8), matIdx: 4, pos: [3.8, 0.55, 2.05] },
    // Parked wholesale pickup truck loaded with green veggie baskets
    { geom: getSharedBoxGeometry(2.6, 0.85, 1.25), matIdx: 6, pos: [1.1, 0.78, 2.05] },
    { geom: getSharedBoxGeometry(1.05, 0.68, 1.22), matIdx: 6, pos: [1.85, 1.32, 2.05] },
    { geom: getSharedBoxGeometry(1.3, 0.45, 1.0), matIdx: 3, pos: [0.45, 1.35, 2.05] },
  ];

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.stoneTrimMat,
    wallWarm,
    roofClay,
    crateGreen,
    crateOrange,
    mats.windowMat,
    pickupTeal,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    attachSignboard(
      mesh,
      texPack,
      { text: 'PASAR INDUK SINAR', bg: '#7d2f1e', fg: '#fff8e6', accent: '#f5be42' },
      5.8,
      0.72,
      0,
      3.35,
      2.56
    );
  }
  return mesh;
}

// 6. Versatile East/South-East Perimeter Complex (Pabrik Tekstil / Gudang Sembako / Pool Angkot Selatan).
export function createPerimeterIndustrialComplex(
  mats: SharedMaterialLibrary,
  texPack: ProceduralTexturePack | undefined,
  variant: 'tekstil' | 'sembako' | 'pool'
): THREE.Mesh {
  const accentCol =
    variant === 'tekstil' ? '#8c3d35' : variant === 'sembako' ? '#1c639c' : '#266b4c';
  const accentMat = mats.getFabricMat(accentCol);
  const trimYellow = mats.getFabricMat('#e8a832');
  const wallMat = mats.getFabricMat('#e4dfd4');
  const gallonBlue = mats.getFabricMat('#4ea9e8');

  const parts: Parameters<typeof mergeTaggedBoxes>[0] = [
    { geom: getSharedBoxGeometry(12.6, 0.22, 5.4), matIdx: 0, pos: [0, 0.11, 0] },
    { geom: getSharedBoxGeometry(11.8, 3.8, 3.4), matIdx: 1, pos: [0, 2.1, -0.8] },
    { geom: getSharedBoxGeometry(12.2, 0.52, 3.8), matIdx: 2, pos: [0, 4.25, -0.8] },
    { geom: getSharedBoxGeometry(3.2, 1.8, 0.14), matIdx: 4, pos: [-3.4, 1.5, 0.94] },
    { geom: getSharedBoxGeometry(3.2, 1.8, 0.14), matIdx: 4, pos: [3.4, 1.5, 0.94] },
  ];

  if (variant === 'tekstil') {
    // Sawtooth industrial factory bays + twin brick smokestacks!
    parts.push(
      { geom: getSharedBoxGeometry(3.6, 1.15, 3.4), matIdx: 2, pos: [-3.6, 5.05, -0.8] },
      { geom: getSharedBoxGeometry(3.6, 1.15, 3.4), matIdx: 2, pos: [0.2, 5.05, -0.8] },
      { geom: getSharedBoxGeometry(3.6, 1.15, 3.4), matIdx: 2, pos: [4.0, 5.05, -0.8] },
      { geom: getSharedCylinderGeometry(0.42, 0.56, 3.4, 8), matIdx: 2, pos: [-4.8, 6.2, -1.8] },
      { geom: getSharedCylinderGeometry(0.38, 0.5, 2.8, 8), matIdx: 2, pos: [-3.4, 5.9, -1.8] }
    );
  } else if (variant === 'sembako') {
    // Stacked blue water gallon pallets + rice sacks out front!
    parts.push(
      { geom: getSharedBoxGeometry(11.4, 0.2, 1.6), matIdx: 2, pos: [0, 3.2, 1.55] },
      { geom: getSharedBoxGeometry(2.0, 0.9, 1.0), matIdx: 5, pos: [-4.2, 0.68, 1.75] },
      { geom: getSharedBoxGeometry(2.0, 0.9, 1.0), matIdx: 5, pos: [-1.8, 0.68, 1.75] },
      { geom: getSharedBoxGeometry(2.2, 0.82, 1.0), matIdx: 1, pos: [3.2, 0.64, 1.75] }
    );
  } else {
    // Pool Angkot Selatan: service canopy + 2 parked spare Angkots + tire stacks!
    parts.push(
      { geom: getSharedBoxGeometry(11.8, 0.24, 2.3), matIdx: 2, pos: [0, 3.5, 1.45] },
      { geom: getSharedBoxGeometry(2.7, 1.25, 1.3), matIdx: 2, pos: [-3.1, 0.95, 1.65] },
      { geom: getSharedBoxGeometry(2.74, 0.16, 1.34), matIdx: 3, pos: [-3.1, 0.82, 1.65] },
      { geom: getSharedBoxGeometry(2.7, 1.25, 1.3), matIdx: 2, pos: [2.8, 0.95, 1.65] },
      { geom: getSharedBoxGeometry(2.74, 0.16, 1.34), matIdx: 3, pos: [2.8, 0.82, 1.65] },
      { geom: getSharedCylinderGeometry(0.36, 0.36, 0.52, 8), matIdx: 6, pos: [0, 0.48, 1.8] }
    );
  }

  const mesh = new THREE.Mesh(mergeTaggedBoxes(parts), [
    mats.stoneTrimMat,
    wallMat,
    accentMat,
    trimYellow,
    mats.windowMat,
    gallonBlue,
    sharedDarkMetalMat,
  ]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (texPack) {
    const label =
      variant === 'tekstil'
        ? 'PABRIK TEKSTIL'
        : variant === 'sembako'
          ? 'GUDANG SEMBAKO'
          : 'POOL ANGKOT SELATAN';
    attachSignboard(
      mesh,
      texPack,
      { text: label, bg: accentCol, fg: '#ffffff', accent: '#f2c14e' },
      5.8,
      0.72,
      0,
      4.15,
      1.15
    );
  }
  return mesh;
}

// =============================================================================
// DYNAMIC ROTATING ROADWORK SITE (Perbaikan Jalan -> Penggalian -> Pengaspalan -> Marka -> Selesai!)
// =============================================================================

export interface RoadworkSiteRig {
  spec: RoadworkPlotSpec;
  root: THREE.Group;
  stage: RoadworkStage;
  progress: number;
  freshAgeSec: number;
  setStage: (stage: RoadworkStage) => void;
  updateAnim: (dt: number, elapsed: number, duskGlow: number) => void;
}

export function createRoadworkSiteRig(
  texPack: ProceduralTexturePack,
  mats: SharedMaterialLibrary,
  spec: RoadworkPlotSpec
): RoadworkSiteRig {
  const root = new THREE.Group();
  root.position.set(spec.x, 0, spec.z);
  root.rotation.y = spec.yaw;
  root.visible = false;

  const yellowWarn = mats.getFabricMat('#f2b632');
  const coneOrange = mats.getFabricMat('#eb5e28');
  const dirtDark = mats.getFabricMat('#4a392c');
  const gravelGray = mats.getFabricMat('#7a7e86');
  const hotmixMat = mats.getFabricMat('#1f232b');
  const stripeWhite = mats.getFabricMat('#f2f0e8');

  // 1. Active Work-Zone Perimeter (barricades, reflective cones, warning board, & blinking amber beacons!)
  const workGroup = new THREE.Group();
  const barrierParts: Parameters<typeof mergeTaggedBoxes>[0] = [
    // Front & rear yellow-black striped roadwork barricades (along +-Z local road axis!)
    { geom: getSharedBoxGeometry(2.15, 0.24, 0.14), matIdx: 0, pos: [0, 0.88, -2.55] },
    { geom: getSharedBoxGeometry(2.15, 0.22, 0.14), matIdx: 1, pos: [0, 0.6, -2.55] },
    { geom: getSharedBoxGeometry(0.12, 0.96, 0.12), matIdx: 1, pos: [-0.95, 0.48, -2.55] },
    { geom: getSharedBoxGeometry(0.12, 0.96, 0.12), matIdx: 1, pos: [0.95, 0.48, -2.55] },
    { geom: getSharedBoxGeometry(2.15, 0.24, 0.14), matIdx: 0, pos: [0, 0.88, 2.55] },
    { geom: getSharedBoxGeometry(2.15, 0.22, 0.14), matIdx: 1, pos: [0, 0.6, 2.55] },
    { geom: getSharedBoxGeometry(0.12, 0.96, 0.12), matIdx: 1, pos: [-0.95, 0.48, 2.55] },
    { geom: getSharedBoxGeometry(0.12, 0.96, 0.12), matIdx: 1, pos: [0.95, 0.48, 2.55] },
    // 4 Orange traffic cones lining the center-road edge (local -X side facing passing traffic!)
    { geom: getSharedConeGeometry(0.18, 0.56, 6), matIdx: 2, pos: [-1.08, 0.28, -1.75] },
    { geom: getSharedConeGeometry(0.18, 0.56, 6), matIdx: 2, pos: [-1.08, 0.28, -0.55] },
    { geom: getSharedConeGeometry(0.18, 0.56, 6), matIdx: 2, pos: [-1.08, 0.28, 0.65] },
    { geom: getSharedConeGeometry(0.18, 0.56, 6), matIdx: 2, pos: [-1.08, 0.28, 1.85] },
    // Approach tripod stand for PERBAIKAN JALAN signboard
    { geom: getSharedBoxGeometry(0.1, 1.65, 0.1), matIdx: 1, pos: [0.75, 0.82, -2.85] },
  ];
  const barrierMesh = new THREE.Mesh(mergeTaggedBoxes(barrierParts), [
    yellowWarn,
    sharedDarkMetalMat,
    coneOrange,
  ]);
  barrierMesh.castShadow = true;
  barrierMesh.receiveShadow = true;
  workGroup.add(barrierMesh);

  // Double-sided PERBAIKAN JALAN signboard so it reads crisply from both approach & isometric camera angles!
  const rwSignTex = texPack.createSignTexture('PERBAIKAN JALAN', '#e8a825', '#1a1e26', '#d93829');
  const rwSignFace = new THREE.MeshBasicMaterial({ map: rwSignTex });
  const rwSignBoard = new THREE.Mesh(getSharedBoxGeometry(2.15, 0.48, 0.09), [
    sharedDarkMetalMat,
    sharedDarkMetalMat,
    sharedDarkMetalMat,
    sharedDarkMetalMat,
    rwSignFace,
    rwSignFace,
  ]);
  rwSignBoard.position.set(0.1, 1.54, -2.72);
  workGroup.add(rwSignBoard);

  // Two blinking amber work-zone warning beacons on top of barricades!
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ffae2b' });
  const beaconA = new THREE.Mesh(getSharedBoxGeometry(0.22, 0.22, 0.22), beaconMat);
  beaconA.position.set(-0.95, 1.08, -2.55);
  const beaconB = new THREE.Mesh(getSharedBoxGeometry(0.22, 0.22, 0.22), beaconMat);
  beaconB.position.set(-0.95, 1.08, 2.55);
  workGroup.add(beaconA, beaconB);

  const haloMat = new THREE.SpriteMaterial({
    map: texPack.haloWarmMap,
    color: '#ff9d2b',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.7,
  });
  const beaconHaloA = new THREE.Sprite(haloMat);
  beaconHaloA.scale.set(1.9, 1.9, 1);
  beaconHaloA.position.copy(beaconA.position);
  const beaconHaloB = new THREE.Sprite(haloMat);
  beaconHaloB.scale.set(1.9, 1.9, 1);
  beaconHaloB.position.copy(beaconB.position);
  workGroup.add(beaconHaloA, beaconHaloB);

  // 2 Animated Road Workers in neon hi-vis vests & yellow hardhats!
  const workerWork = createHumanNpcRig(texPack, mats, {
    shirt: '#324052',
    vestAccent: '#d9ff36',
    pants: '#232a36',
    skin: '#d9a47c',
    hair: '#1e1917',
    hatColor: '#f2c138',
    seed: 620,
  });
  workerWork.root.position.set(0.55, 0, 0.35);
  workerWork.root.rotation.y = -Math.PI * 0.55;
  workGroup.add(workerWork.root);

  const workerFlag = createHumanNpcRig(texPack, mats, {
    shirt: '#324052',
    vestAccent: '#ff7b29',
    pants: '#232a36',
    skin: '#e5b892',
    hair: '#1e1917',
    hatColor: '#f2c138',
    seed: 625,
  });
  workerFlag.root.position.set(-0.62, 0, -2.05);
  workerFlag.root.rotation.y = Math.PI;
  // Bright orange traffic-control flag attached to worker's right hand!
  const flagStick = new THREE.Mesh(getSharedBoxGeometry(0.05, 0.62, 0.05), mats.woodPlankMat);
  flagStick.position.set(0, -0.45, 0.14);
  const flagCloth = new THREE.Mesh(getSharedBoxGeometry(0.04, 0.32, 0.42), coneOrange);
  flagCloth.position.set(0, -0.62, 0.34);
  workerFlag.rightArmPivot.add(flagStick, flagCloth);
  workGroup.add(workerFlag.root);
  root.add(workGroup);

  // Stage 0: Excavated road trench + gravel pile (Penggalian / Bongkar Aspal)
  const diggingGroup = new THREE.Mesh(
    mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(2.15, 0.04, 4.1), matIdx: 0, pos: [0, 0.025, 0] },
      { geom: getSharedConeGeometry(0.68, 0.54, 6), matIdx: 1, pos: [0.35, 0.28, -0.95] },
      { geom: getSharedConeGeometry(0.52, 0.42, 6), matIdx: 1, pos: [-0.25, 0.22, 1.05] },
    ]),
    [dirtDark, gravelGray]
  );
  diggingGroup.receiveShadow = true;
  root.add(diggingGroup);

  // Stage 1: Hotmix fresh asphalt + rolling yellow Mini Road Roller (Stoom Wals!)
  const pavingGroup = new THREE.Group();
  const hotmixPatch = new THREE.Mesh(getSharedBoxGeometry(2.22, 0.045, 4.2), hotmixMat);
  hotmixPatch.position.set(0, 0.026, 0);
  hotmixPatch.receiveShadow = true;
  pavingGroup.add(hotmixPatch);

  const rollerPivot = new THREE.Group();
  const rollerMesh = new THREE.Mesh(
    mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(0.95, 0.68, 1.25), matIdx: 0, pos: [0, 0.68, -0.15] },
      { geom: getSharedBoxGeometry(0.75, 0.42, 0.68), matIdx: 1, pos: [0, 1.18, -0.22] },
      // Heavy front steel compacting drum!
      { geom: getSharedCylinderGeometry(0.34, 0.34, 1.16, 10), matIdx: 2, pos: [0, 0.36, 0.68], rot: [0, 0, Math.PI / 2] },
      // Rear rubber tires
      { geom: getSharedCylinderGeometry(0.28, 0.28, 1.06, 8), matIdx: 1, pos: [0, 0.3, -0.58], rot: [0, 0, Math.PI / 2] },
    ]),
    [yellowWarn, sharedDarkMetalMat, gravelGray]
  );
  rollerMesh.castShadow = true;
  rollerPivot.add(rollerMesh);
  rollerPivot.position.set(-0.22, 0, 0);
  pavingGroup.add(rollerPivot);
  root.add(pavingGroup);

  // Stage 2 & Fresh: Smooth brand-new black asphalt patch + freshly painted white stripes!
  const freshPatchMesh = new THREE.Mesh(
    mergeTaggedBoxes([
      { geom: getSharedBoxGeometry(2.28, 0.04, 4.45), matIdx: 0, pos: [0, 0.024, 0] },
      { geom: getSharedBoxGeometry(0.14, 0.046, 1.2), matIdx: 1, pos: [-0.96, 0.026, -1.1] },
      { geom: getSharedBoxGeometry(0.14, 0.046, 1.2), matIdx: 1, pos: [-0.96, 0.026, 1.1] },
    ]),
    [hotmixMat, stripeWhite]
  );
  freshPatchMesh.receiveShadow = true;
  root.add(freshPatchMesh);

  let currentStage: RoadworkStage = 'inactive';

  const setStage = (next: RoadworkStage) => {
    currentStage = next;
    rig.stage = next;
    root.visible = next !== 'inactive';
    workGroup.visible = next === 'digging' || next === 'paving' || next === 'marking';
    diggingGroup.visible = next === 'digging';
    pavingGroup.visible = next === 'paving';
    freshPatchMesh.visible = next === 'marking' || next === 'fresh';
  };

  const rig: RoadworkSiteRig = {
    spec,
    root,
    stage: 'inactive',
    progress: 0,
    freshAgeSec: 0,
    setStage,
    updateAnim(dt, elapsed, duskGlow) {
      if (currentStage === 'inactive' || currentStage === 'fresh') return;
      // Blink amber warning beacons rhythmically (extra luminous at dusk & night!).
      const blink = Math.sin(elapsed * 5.8) > 0;
      const op = blink ? 0.55 + duskGlow * 0.45 : 0.08;
      haloMat.opacity = op;
      beaconMat.color.setHex(blink ? 0xffb733 : 0x6b4512);

      // Worker 1 active labor animation (digging shovel / operating / finishing).
      const workFreq = currentStage === 'digging' ? 6.2 : 3.8;
      workerWork.torsoPivot.rotation.x = 0.22 + Math.sin(elapsed * workFreq) * 0.14;
      workerWork.rightArmPivot.rotation.x = -0.95 + Math.sin(elapsed * workFreq) * 0.55;
      workerWork.leftArmPivot.rotation.x = -0.82 + Math.cos(elapsed * workFreq) * 0.35;
      workerWork.bodyPivot.position.y = Math.abs(Math.sin(elapsed * workFreq)) * 0.02;

      // Worker 2 flagging traffic calmly ("Pelan-pelan, bergantian lewat!").
      workerFlag.rightArmPivot.rotation.x = -1.75;
      workerFlag.rightArmPivot.rotation.z = -0.2 + Math.sin(elapsed * 5.2) * 0.45;
      workerFlag.leftArmPivot.rotation.x = -0.35;
      workerFlag.bodyPivot.position.y = Math.sin(elapsed * 2.4) * 0.012;

      if (currentStage === 'paving') {
        // Mini yellow road roller smoothly rolling forward & back over the fresh hotmix!
        rollerPivot.position.z = Math.sin(elapsed * 0.85) * 1.15;
        rollerPivot.position.y = Math.sin(elapsed * 26) * 0.012;
      }

      workerWork.expression.update(dt, elapsed, Math.sin(elapsed * 0.7) * 0.2);
      workerFlag.expression.update(dt, elapsed, Math.sin(elapsed * 0.9 + 1.2) * 0.35);
    },
  };

  setStage('inactive');
  return rig;
}
