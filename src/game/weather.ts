import * as THREE from 'three';
import type { WeatherPhaseId } from '../types';
import { sharedRimUniforms, sharedSssUniforms } from './shaders';
import type { SharedMaterialLibrary } from './models';
import { createSkyDome, type BakedLightingUniforms, type SkyDomeRig } from './worldLighting';
import type { RoadMaterials, WorldBuildResult } from './worldMap';

interface WeatherPreset {
  sky: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rain: number;
  wetness: number;
  flood: number;
  duskGlow: number;
  rimColor: THREE.Color;
  rimStrength: number;
  sssStrength: number;
}

const PRESETS: Record<WeatherPhaseId, WeatherPreset> = {
  pagi: {
    sky: new THREE.Color('#95c4eb'),
    fogDensity: 0.006,
    sunColor: new THREE.Color('#ffe8bc'),
    sunIntensity: 2.15,
    sunPos: new THREE.Vector3(28, 34, 18),
    hemiSky: new THREE.Color('#d2ecff'),
    hemiGround: new THREE.Color('#7a7e6e'),
    hemiIntensity: 1.35,
    rain: 0,
    wetness: 0.05,
    flood: 0,
    duskGlow: 0.0,
    rimColor: new THREE.Color('#fff0cc'),
    rimStrength: 0.16,
    sssStrength: 0.48,
  },
  siang: {
    // Crisp bright daytime sun so roads and buildings look lively and well-lit.
    sky: new THREE.Color('#7db8eb'),
    fogDensity: 0.0052,
    sunColor: new THREE.Color('#fff6e0'),
    sunIntensity: 2.45,
    sunPos: new THREE.Vector3(14, 44, 14),
    hemiSky: new THREE.Color('#def0ff'),
    hemiGround: new THREE.Color('#8a8678'),
    hemiIntensity: 1.5,
    rain: 0,
    wetness: 0.0,
    flood: 0,
    duskGlow: 0.0,
    rimColor: new THREE.Color('#e0f0ff'),
    rimStrength: 0.14,
    sssStrength: 0.52,
  },
  sore_hujan: {
    sky: new THREE.Color('#536a91'),
    fogDensity: 0.0095,
    sunColor: new THREE.Color('#c2d6f0'),
    sunIntensity: 1.25,
    sunPos: new THREE.Vector3(-18, 24, 16),
    hemiSky: new THREE.Color('#93add1'),
    hemiGround: new THREE.Color('#4f596b'),
    hemiIntensity: 1.05,
    rain: 0.72,
    wetness: 0.85,
    flood: 0.35,
    duskGlow: 0.52,
    rimColor: new THREE.Color('#8bc0f2'),
    rimStrength: 0.45,
    sssStrength: 0.28,
  },
  banjir: {
    sky: new THREE.Color('#3f5478'),
    fogDensity: 0.0115,
    sunColor: new THREE.Color('#a4bede'),
    sunIntensity: 1.05,
    sunPos: new THREE.Vector3(-22, 20, 14),
    hemiSky: new THREE.Color('#7b94ba'),
    hemiGround: new THREE.Color('#404c61'),
    hemiIntensity: 0.96,
    rain: 1.0,
    wetness: 1.0,
    flood: 1.0,
    duskGlow: 0.68,
    rimColor: new THREE.Color('#7eb9f5'),
    rimStrength: 0.5,
    sssStrength: 0.22,
  },
  senja: {
    // Signature Cozy Rainy Dusk: indigo sky + warm amber glow contrast.
    sky: new THREE.Color('#2d3c61'),
    fogDensity: 0.009,
    sunColor: new THREE.Color('#ffb166'),
    sunIntensity: 1.55,
    sunPos: new THREE.Vector3(-30, 15, 16),
    hemiSky: new THREE.Color('#768fc4'),
    hemiGround: new THREE.Color('#5d4c54'),
    hemiIntensity: 1.08,
    rain: 0.36,
    wetness: 0.92,
    flood: 0.55,
    duskGlow: 0.95,
    rimColor: new THREE.Color('#82b8ff'),
    rimStrength: 0.62,
    sssStrength: 0.38,
  },
  malam: {
    sky: new THREE.Color('#1d2845'),
    fogDensity: 0.0105,
    sunColor: new THREE.Color('#93b4e6'),
    sunIntensity: 0.95,
    sunPos: new THREE.Vector3(-16, 26, -18),
    hemiSky: new THREE.Color('#546ca1'),
    hemiGround: new THREE.Color('#423b4f'),
    hemiIntensity: 0.88,
    rain: 0.14,
    wetness: 0.62,
    flood: 0.18,
    duskGlow: 1.0,
    rimColor: new THREE.Color('#7db3fa'),
    rimStrength: 0.66,
    sssStrength: 0.2,
  },
  larut: {
    // Late-night overtime mist (22:00 - 24:00) where Begal and Hantu roam quiet streets.
    sky: new THREE.Color('#11182c'),
    fogDensity: 0.0145,
    sunColor: new THREE.Color('#6f96c8'),
    sunIntensity: 0.72,
    sunPos: new THREE.Vector3(-18, 22, -20),
    hemiSky: new THREE.Color('#3a4f7a'),
    hemiGround: new THREE.Color('#2a2838'),
    hemiIntensity: 0.72,
    rain: 0.08,
    wetness: 0.5,
    flood: 0.0,
    duskGlow: 1.0,
    rimColor: new THREE.Color('#70c6f0'),
    rimStrength: 0.78,
    sssStrength: 0.14,
  },
};

// Daylight schedule strictly controls sun/sky lighting by clock hour; rain & flooding roll randomly across ANY hour!
const DAYLIGHT_SCHEDULE: { hour: number; phase: WeatherPhaseId }[] = [
  { hour: 6.0, phase: 'pagi' },
  { hour: 10.5, phase: 'siang' },
  { hour: 16.8, phase: 'senja' },
  { hour: 19.0, phase: 'malam' },
  { hour: 22.0, phase: 'larut' },
];

type RandomRainMode = 'clear' | 'drizzle' | 'heavy';

export interface WeatherState {
  phase: WeatherPhaseId;
  rainIntensity: number;
  wetness: number;
  floodDepth: number;
  duskGlow: number;
  windStrength: number;
  isLateNight: boolean;
}

interface PuddleRipple {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface FpvCloudItem {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  angle: number;
  radius: number;
  baseY: number;
  angularSpeed: number;
  baseOpacity: number;
  seed: number;
}

function createSoftCloudTexture(variant: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Soft overlapping painterly puffs with radial feathered alpha -> genuinely soft dreamy clouds!
  const puffs: [number, number, number, number, number][] =
    variant === 0
      ? [
          [78, 72, 54, 34, 0.52],
          [128, 56, 68, 44, 0.68],
          [178, 70, 52, 32, 0.5],
          [106, 78, 56, 28, 0.48],
          [154, 78, 54, 28, 0.46],
        ]
      : variant === 1
        ? [
            [68, 74, 48, 24, 0.45],
            [118, 64, 66, 30, 0.58],
            [172, 68, 62, 26, 0.52],
            [208, 76, 38, 18, 0.36],
          ]
        : [
            [92, 68, 60, 38, 0.58],
            [144, 58, 62, 42, 0.65],
            [184, 74, 46, 28, 0.44],
            [126, 80, 68, 26, 0.48],
          ];

  for (const [cx, cy, rx, ry, alpha] of puffs) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.45, `rgba(255, 255, 255, ${alpha * 0.68})`);
    grad.addColorStop(0.78, `rgba(255, 255, 255, ${alpha * 0.22})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createCelestialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.22, 'rgba(255, 248, 232, 0.58)');
  grad.addColorStop(0.55, 'rgba(255, 236, 200, 0.16)');
  grad.addColorStop(1, 'rgba(255, 236, 200, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class BandungWeatherSystem {
  public readonly state: WeatherState = {
    phase: 'senja',
    rainIntensity: 0.35,
    wetness: 0.85,
    floodDepth: 0.0,
    duskGlow: 0.85,
    windStrength: 0.5,
    isLateNight: false,
  };

  private readonly rainCount = 340;
  private readonly rainPositions: Float32Array;
  private readonly rainSeeds: Float32Array;
  private readonly rainGeometry: THREE.BufferGeometry;
  private readonly rainMaterial: THREE.LineBasicMaterial;
  public readonly rainLines: THREE.LineSegments;

  private readonly ripples: PuddleRipple[] = [];
  private readonly rippleGroup = new THREE.Group();

  // Living FPP Sky Layer: soft drifting painterly clouds, sun/moon glow, & subtle night stars.
  private readonly fpvSkyGroup = new THREE.Group();
  private readonly fpvClouds: FpvCloudItem[] = [];
  private readonly celestialSprite: THREE.Sprite;
  private readonly celestialMat: THREE.SpriteMaterial;
  private readonly starPoints: THREE.Points;
  private readonly starMat: THREE.PointsMaterial;
  private readonly skyDome: SkyDomeRig;
  private skyElapsed = 0;
  private floodElapsed = 0;
  private rainMode: RandomRainMode = 'clear';
  private rainSpellSecLeft = 48;
  private dryStreakSec = 0;
  private organicFlood = 0;
  private readonly stormSkyCol = new THREE.Color('#4d6285');
  private readonly stormSunCol = new THREE.Color('#b4cae6');

  private readonly tmpSky = new THREE.Color();
  private readonly tmpSun = new THREE.Color();
  private readonly tmpHemiSky = new THREE.Color();
  private readonly tmpHemiGround = new THREE.Color();
  private readonly tmpRim = new THREE.Color();
  private readonly tmpCloudCol = new THREE.Color();
  private readonly tmpSunCol = new THREE.Color();
  private readonly tmpSunPos = new THREE.Vector3();
  private readonly tmpSunDir = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.rainPositions = new Float32Array(this.rainCount * 2 * 3);
    this.rainSeeds = new Float32Array(this.rainCount * 3);

    for (let i = 0; i < this.rainCount; i++) {
      this.rainSeeds[i * 3] = (Math.random() - 0.5) * 32;
      this.rainSeeds[i * 3 + 1] = Math.random() * 17;
      this.rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }

    this.rainGeometry = new THREE.BufferGeometry();
    this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMaterial = new THREE.LineBasicMaterial({
      color: '#b8d4f4',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeometry, this.rainMaterial);
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);

    const ringGeom = new THREE.RingGeometry(0.08, 0.13, 12);
    ringGeom.rotateX(-Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#b9daf7',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeom, mat);
      mesh.position.y = 0.045;
      mesh.visible = false;
      this.rippleGroup.add(mesh);
      this.ripples.push({
        mesh,
        age: Math.random() * 0.9,
        maxAge: 0.65 + Math.random() * 0.4,
      });
    }
    scene.add(this.rippleGroup);

    // Build soft drifting FPP sky clouds (visible in FPP camera so horizon looks alive & airy).
    const cloudTex = [
      createSoftCloudTexture(0),
      createSoftCloudTexture(1),
      createSoftCloudTexture(2),
    ];
    const totalClouds = 28;
    for (let i = 0; i < totalClouds; i++) {
      const upper = i >= 16;
      const angle = (i / (upper ? 12 : 16)) * Math.PI * 2 + (upper ? 0.22 : 0) + Math.random() * 0.24;
      const radius = upper ? 48 + Math.random() * 8 : 41 + Math.random() * 7;
      const baseY = upper ? 17.5 + Math.random() * 8.5 : 9.2 + Math.random() * 6.8;
      const mat = new THREE.SpriteMaterial({
        map: cloudTex[i % cloudTex.length],
        color: '#ffffff',
        transparent: true,
        opacity: upper ? 0.48 : 0.7,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      const scaleW = upper ? 22 + Math.random() * 12 : 16 + Math.random() * 10;
      const scaleH = upper ? 6.5 + Math.random() * 3.5 : 7.5 + Math.random() * 4.5;
      sprite.scale.set(scaleW, scaleH, 1);
      sprite.renderOrder = -10;
      sprite.frustumCulled = false;
      this.fpvSkyGroup.add(sprite);
      this.fpvClouds.push({
        sprite,
        mat,
        angle,
        radius,
        baseY,
        angularSpeed: (upper ? 0.008 : 0.014) + Math.random() * 0.008,
        baseOpacity: upper ? 0.52 : 0.78,
        seed: i * 1.91,
      });
    }

    this.celestialMat = new THREE.SpriteMaterial({
      map: createCelestialGlowTexture(),
      color: '#fff4d6',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.celestialSprite = new THREE.Sprite(this.celestialMat);
    this.celestialSprite.scale.set(14, 14, 1);
    this.celestialSprite.renderOrder = -11;
    this.celestialSprite.frustumCulled = false;
    this.fpvSkyGroup.add(this.celestialSprite);

    const starCount = 42;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 52 + Math.random() * 6;
      starPos[i * 3] = Math.cos(a) * r;
      starPos[i * 3 + 1] = 16 + Math.random() * 24;
      starPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: '#e8f1ff',
      size: 0.55,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.starPoints.renderOrder = -12;
    this.starPoints.frustumCulled = false;
    this.fpvSkyGroup.add(this.starPoints);

    this.skyDome = createSkyDome();
    scene.add(this.skyDome.mesh);

    this.fpvSkyGroup.visible = false;
    scene.add(this.fpvSkyGroup);
    this.rollNextRandomRain(true);
  }

  public rollNextRandomRain(initial = false, forceMode?: RandomRainMode): RandomRainMode {
    if (forceMode) {
      this.rainMode = forceMode;
      this.rainSpellSecLeft = forceMode === 'clear' ? 52 : 42;
      if (forceMode === 'clear') this.dryStreakSec = 0;
      return this.rainMode;
    }
    const r = Math.random();
    if (initial) {
      this.rainMode = r < 0.68 ? 'clear' : r < 0.9 ? 'drizzle' : 'heavy';
      this.rainSpellSecLeft = 36 + Math.random() * 44;
      return this.rainMode;
    }
    if (this.rainMode === 'clear') {
      // Rain can break out randomly at morning, noon, dusk, or night (higher chance if dry for a long stretch).
      const rainChance = this.dryStreakSec > 120 ? 0.68 : 0.46;
      if (r < rainChance) {
        this.rainMode = Math.random() < 0.42 ? 'heavy' : 'drizzle';
        this.dryStreakSec = 0;
      } else {
        this.rainMode = 'clear';
      }
      this.rainSpellSecLeft = this.rainMode === 'clear' ? 42 + Math.random() * 46 : 32 + Math.random() * 34;
    } else if (this.rainMode === 'drizzle') {
      this.rainMode = r < 0.48 ? 'clear' : r < 0.82 ? 'heavy' : 'drizzle';
      this.rainSpellSecLeft = 28 + Math.random() * 32;
    } else {
      // Heavy storm eases to light drizzle or clears out cleanly.
      this.rainMode = r < 0.56 ? 'drizzle' : 'clear';
      this.rainSpellSecLeft = 26 + Math.random() * 30;
    }
    return this.rainMode;
  }

  public getWeatherDebug(): {
    phase: WeatherPhaseId;
    rainMode: RandomRainMode;
    rainIntensity: number;
    floodDepth: number;
    spellSecLeft: number;
  } {
    return {
      phase: this.state.phase,
      rainMode: this.rainMode,
      rainIntensity: Number(this.state.rainIntensity.toFixed(2)),
      floodDepth: Number(this.state.floodDepth.toFixed(2)),
      spellSecLeft: Math.round(this.rainSpellSecLeft),
    };
  }

  public getDaylightPhaseForHour(hour: number): WeatherPhaseId {
    let chosen: WeatherPhaseId = 'pagi';
    for (const slot of DAYLIGHT_SCHEDULE) {
      if (hour >= slot.hour) chosen = slot.phase;
    }
    return chosen;
  }

  public getPhaseForHour(hour: number, fixedWeather: WeatherPhaseId | 'auto'): WeatherPhaseId {
    if (fixedWeather !== 'auto') return fixedWeather;
    if (this.state.floodDepth > 0.52) return 'banjir';
    if (this.state.rainIntensity > 0.3) return 'sore_hujan';
    return this.getDaylightPhaseForHour(hour);
  }

  public update(
    dt: number,
    hour: number,
    fixedWeather: WeatherPhaseId | 'auto',
    focusX: number,
    focusZ: number,
    scene: THREE.Scene,
    isoFog: THREE.FogExp2,
    fpvFog: THREE.Fog,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    world: WorldBuildResult,
    mats: SharedMaterialLibrary,
    isFpv = false,
    bakedUniforms?: BakedLightingUniforms
  ): void {
    const isAuto = fixedWeather === 'auto';
    if (isAuto) {
      this.rainSpellSecLeft -= dt;
      if (this.rainMode === 'clear') this.dryStreakSec += dt;
      if (this.rainSpellSecLeft <= 0) {
        this.rollNextRandomRain(false);
      }
      // Organic flood fills slowly ONLY during sustained heavy downpour and drains back down when rain stops!
      if (this.rainMode === 'heavy') {
        this.organicFlood = Math.min(1.0, this.organicFlood + dt * 0.024);
      } else if (this.rainMode === 'drizzle') {
        this.organicFlood = Math.max(0, this.organicFlood - dt * 0.008);
      } else {
        this.organicFlood = Math.max(0, this.organicFlood - dt * 0.03);
      }
    }

    const baseDaylightPhase = isAuto ? this.getDaylightPhaseForHour(hour) : fixedWeather;
    let presetA = PRESETS[baseDaylightPhase];
    let presetB = presetA;
    let blend = 0;

    if (isAuto) {
      for (let i = 0; i < DAYLIGHT_SCHEDULE.length - 1; i++) {
        const cur = DAYLIGHT_SCHEDULE[i];
        const next = DAYLIGHT_SCHEDULE[i + 1];
        if (hour >= cur.hour && hour < next.hour) {
          presetA = PRESETS[cur.phase];
          presetB = PRESETS[next.phase];
          const span = next.hour - cur.hour;
          const local = (hour - cur.hour) / span;
          blend = Math.max(0, Math.min(1, (local - 0.64) / 0.36));
          break;
        }
      }
    }

    const targetRain = isAuto
      ? this.rainMode === 'heavy'
        ? 0.92
        : this.rainMode === 'drizzle'
          ? 0.38
          : 0.0
      : presetA.rain;
    const targetFlood = isAuto ? this.organicFlood : presetA.flood;
    const targetWet = isAuto
      ? Math.min(1.0, Math.max(targetRain * 1.15, targetFlood * 1.2, this.state.wetness - dt * 0.035))
      : presetA.wetness;
    const targetDusk = THREE.MathUtils.lerp(presetA.duskGlow, presetB.duskGlow, blend);

    const lerpRate = Math.min(1, dt * 2.4);
    this.state.rainIntensity += (targetRain - this.state.rainIntensity) * lerpRate;
    this.state.wetness += (targetWet - this.state.wetness) * lerpRate;
    this.state.floodDepth += (targetFlood - this.state.floodDepth) * lerpRate;
    this.state.duskGlow += (targetDusk - this.state.duskGlow) * lerpRate;
    this.state.windStrength = 0.35 + this.state.rainIntensity * 0.9;

    const targetPhase = this.getPhaseForHour(hour, fixedWeather);
    this.state.phase = targetPhase;
    // Begal and Hantu strictly activate during overtime (>= 22:00) or explicit late-night mode.
    this.state.isLateNight = targetPhase === 'larut' || (isAuto && hour >= 22.0);

    // Overcast storm blend dims daylight sky & sun naturally whenever random rain falls at ANY hour!
    const overcast = isAuto ? Math.min(0.68, this.state.rainIntensity * 0.68) : 0;

    this.tmpSky.copy(presetA.sky).lerp(presetB.sky, blend);
    if (overcast > 0.01) this.tmpSky.lerp(this.stormSkyCol, overcast);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(this.tmpSky, lerpRate);
    } else {
      scene.background = this.tmpSky.clone();
    }
    const bgCol = scene.background as THREE.Color;
    isoFog.color.copy(bgCol);
    const targetFogDensity =
      THREE.MathUtils.lerp(presetA.fogDensity, presetB.fogDensity, blend) + overcast * 0.0045;
    isoFog.density += (targetFogDensity - isoFog.density) * lerpRate;

    // Seamless FPP linear horizon fog: dissolves distant chunks smoothly into sky mist BEFORE far clip!
    fpvFog.color.copy(bgCol);
    const isHazy =
      this.state.rainIntensity > 0.3 ||
      targetPhase === 'sore_hujan' ||
      targetPhase === 'banjir' ||
      targetPhase === 'malam' ||
      targetPhase === 'larut';
    const targetNear = isHazy ? 13.5 : 17.5;
    const targetFar = isHazy ? 39.0 : 44.5;
    fpvFog.near += (targetNear - fpvFog.near) * lerpRate;
    fpvFog.far += (targetFar - fpvFog.far) * lerpRate;

    this.tmpSun.copy(presetA.sunColor).lerp(presetB.sunColor, blend);
    if (overcast > 0.01) this.tmpSun.lerp(this.stormSunCol, overcast * 0.8);
    sunLight.color.lerp(this.tmpSun, lerpRate);
    const targetSunInt =
      THREE.MathUtils.lerp(presetA.sunIntensity, presetB.sunIntensity, blend) * (1 - overcast * 0.48);
    sunLight.intensity += (targetSunInt - sunLight.intensity) * lerpRate;

    this.tmpSunPos.copy(presetA.sunPos).lerp(presetB.sunPos, blend);
    sunLight.position.set(focusX + this.tmpSunPos.x, this.tmpSunPos.y, focusZ + this.tmpSunPos.z);
    sunLight.target.position.set(focusX, 0, focusZ);
    sunLight.target.updateMatrixWorld();

    this.tmpHemiSky.copy(presetA.hemiSky).lerp(presetB.hemiSky, blend);
    this.tmpHemiGround.copy(presetA.hemiGround).lerp(presetB.hemiGround, blend);
    hemiLight.color.lerp(this.tmpHemiSky, lerpRate);
    hemiLight.groundColor.lerp(this.tmpHemiGround, lerpRate);
    const targetHemiInt =
      THREE.MathUtils.lerp(presetA.hemiIntensity, presetB.hemiIntensity, blend) * (1 - overcast * 0.25);
    hemiLight.intensity += (targetHemiInt - hemiLight.intensity) * lerpRate;

    this.tmpRim.copy(presetA.rimColor).lerp(presetB.rimColor, blend);
    sharedRimUniforms.uRimColor.value.lerp(this.tmpRim, lerpRate);
    const targetRimStr = THREE.MathUtils.lerp(presetA.rimStrength, presetB.rimStrength, blend);
    sharedRimUniforms.uRimStrength.value +=
      (targetRimStr - sharedRimUniforms.uRimStrength.value) * lerpRate;
    const targetSss = THREE.MathUtils.lerp(presetA.sssStrength, presetB.sssStrength, blend);
    sharedSssUniforms.uSssStrength.value +=
      (targetSss - sharedSssUniforms.uSssStrength.value) * lerpRate;
    sharedSssUniforms.uSssLightDir.value.copy(this.tmpSunPos).normalize();

    this.applyRoadAndLampEffects(dt, world.roadMaterials, world, mats, bakedUniforms);
    this.updateRainAndRipples(dt, focusX, focusZ);
    const skyPhase = isAuto && hour >= 18.5 ? baseDaylightPhase : targetPhase;
    this.updateFpvSkyClouds(dt, focusX, focusZ, isFpv, skyPhase);
  }

  private updateFpvSkyClouds(
    dt: number,
    focusX: number,
    focusZ: number,
    isFpv: boolean,
    phase: WeatherPhaseId
  ): void {
    this.fpvSkyGroup.visible = isFpv;
    if (!isFpv) return;

    this.skyElapsed += dt;
    this.fpvSkyGroup.position.set(focusX, 0, focusZ);

    // Choose atmospheric cloud tint and visibility per time-of-day & rain state.
    let cloudHex = '#ffffff';
    let opacityMult = 0.88;
    let sunHex = '#fff6df';
    let sunOpacity = 0.65;
    let starOpacity = 0;

    if (phase === 'pagi') {
      cloudHex = '#fff8ee';
      opacityMult = 0.86;
      sunHex = '#ffe7b8';
      sunOpacity = 0.75;
    } else if (phase === 'siang') {
      cloudHex = '#ffffff';
      opacityMult = 0.92;
      sunHex = '#fffbe8';
      sunOpacity = 0.68;
    } else if (phase === 'sore_hujan') {
      cloudHex = '#b2c2d9';
      opacityMult = 0.96;
      sunOpacity = 0.14;
    } else if (phase === 'banjir') {
      cloudHex = '#8ea0bc';
      opacityMult = 1.0;
      sunOpacity = 0.06;
    } else if (phase === 'senja') {
      cloudHex = '#f7be98';
      opacityMult = 0.84;
      sunHex = '#ffb470';
      sunOpacity = 0.85;
      starOpacity = 0.12;
    } else if (phase === 'malam') {
      cloudHex = '#586e96';
      opacityMult = 0.5;
      sunHex = '#d8e7ff';
      sunOpacity = 0.48;
      starOpacity = 0.65;
    } else {
      cloudHex = '#3c4d70';
      opacityMult = 0.42;
      sunHex = '#c5dcff';
      sunOpacity = 0.36;
      starOpacity = 0.8;
    }

    this.tmpCloudCol.set(cloudHex);
    const windMult = 0.8 + this.state.windStrength * 1.15;
    const rate = Math.min(1, dt * 2.5);

    for (const c of this.fpvClouds) {
      c.angle += c.angularSpeed * windMult * dt;
      const bobY = Math.sin(this.skyElapsed * 0.4 + c.seed) * 0.32;
      c.sprite.position.set(
        Math.cos(c.angle) * c.radius,
        c.baseY + bobY,
        Math.sin(c.angle) * c.radius
      );
      c.mat.color.lerp(this.tmpCloudCol, rate);
      const targetOp = Math.min(0.95, c.baseOpacity * opacityMult);
      c.mat.opacity += (targetOp - c.mat.opacity) * rate;
    }

    this.tmpSunDir.copy(this.tmpSunPos).normalize();
    this.skyDome.update(dt, phase, this.tmpSunDir, focusX, focusZ, isFpv);
    this.celestialSprite.position.set(
      this.tmpSunDir.x * 54,
      Math.max(12, this.tmpSunDir.y * 44),
      this.tmpSunDir.z * 54
    );
    this.tmpSunCol.set(sunHex);
    this.celestialMat.color.lerp(this.tmpSunCol, rate);
    this.celestialMat.opacity += (sunOpacity - this.celestialMat.opacity) * rate;

    const twinkle = 0.85 + Math.sin(this.skyElapsed * 2.1) * 0.15;
    this.starMat.opacity += (starOpacity * twinkle - this.starMat.opacity) * rate;
    this.starPoints.visible = this.starMat.opacity > 0.03;
  }

  private applyRoadAndLampEffects(
    dt: number,
    roads: RoadMaterials,
    world: WorldBuildResult,
    mats: SharedMaterialLibrary,
    bakedUniforms?: BakedLightingUniforms
  ): void {
    const wet = this.state.wetness;
    const dusk = this.state.duskGlow;
    this.floodElapsed += dt;

    if (bakedUniforms) {
      bakedUniforms.uBakedNightStrength.value = dusk * 0.92;
      bakedUniforms.uBakedWetBoost.value = wet;
    }

    roads.asphalt.roughness = THREE.MathUtils.lerp(0.88, 0.24, wet);
    roads.asphalt.metalness = THREE.MathUtils.lerp(0.05, 0.24, wet);
    roads.cobble.roughness = THREE.MathUtils.lerp(0.84, 0.26, wet);
    roads.cobble.metalness = THREE.MathUtils.lerp(0.06, 0.22, wet);
    roads.alley.roughness = THREE.MathUtils.lerp(0.86, 0.34, wet);

    // Update all streetlamps, windows, and vehicle headlight halos in O(1) via shared materials.
    mats.windowMat.emissiveIntensity = 0.06 + dusk * 1.45;
    mats.windowCutawayMat.emissiveIntensity = 0.06 + dusk * 1.45;
    mats.lampBulbMat.emissiveIntensity = 0.2 + dusk * 1.85;
    mats.lampHaloMat.opacity = dusk * 0.78;
    mats.lampReflectMat.opacity = wet * (0.28 + dusk * 0.55);
    mats.carHaloMat.opacity = 0.1 + dusk * 0.68;

    const fu = world.floodUniforms;
    fu.uTime.value = this.floodElapsed;
    fu.uFloodDepth.value = this.state.floodDepth;
    fu.uRainIntensity.value = this.state.rainIntensity;
    fu.uDuskGlow.value = dusk;
    if (this.state.floodDepth > 0.03) {
      world.floodWaterMesh.visible = true;
      world.floodWaterMesh.position.y = 0.028 + this.state.floodDepth * 0.045;
    } else {
      world.floodWaterMesh.visible = false;
    }
  }

  private updateRainAndRipples(dt: number, focusX: number, focusZ: number): void {
    const rain = this.state.rainIntensity;
    if (rain < 0.03) {
      this.rainLines.visible = false;
      this.rippleGroup.visible = false;
      return;
    }

    this.rainLines.visible = true;
    this.rainMaterial.opacity = Math.min(0.46, rain * 0.45);
    const fallSpeed = 16 + rain * 8;
    const slantX = -0.26 * (0.6 + rain * 0.5);
    const streakLen = 0.72 + rain * 0.42;

    for (let i = 0; i < this.rainCount; i++) {
      let ry = this.rainSeeds[i * 3 + 1] - fallSpeed * dt;
      if (ry < 0) {
        ry = 16 + Math.random() * 2;
        this.rainSeeds[i * 3] = (Math.random() - 0.5) * 32;
        this.rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 32;
      }
      this.rainSeeds[i * 3 + 1] = ry;

      const wx = focusX + this.rainSeeds[i * 3];
      const wz = focusZ + this.rainSeeds[i * 3 + 2];
      const baseIdx = i * 6;
      this.rainPositions[baseIdx] = wx;
      this.rainPositions[baseIdx + 1] = ry;
      this.rainPositions[baseIdx + 2] = wz;
      this.rainPositions[baseIdx + 3] = wx + slantX;
      this.rainPositions[baseIdx + 4] = ry - streakLen;
      this.rainPositions[baseIdx + 5] = wz + 0.08;
    }
    this.rainGeometry.attributes.position.needsUpdate = true;

    this.rippleGroup.visible = true;
    for (const r of this.ripples) {
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.age = 0;
        r.mesh.position.x = focusX + (Math.random() - 0.5) * 20;
        r.mesh.position.z = focusZ + (Math.random() - 0.5) * 20;
      }
      const p = r.age / r.maxAge;
      const scale = 0.5 + p * 3.0;
      r.mesh.scale.set(scale, scale, 1);
      r.mesh.visible = true;
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * rain * 0.42;
    }
  }
}
