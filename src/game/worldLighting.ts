import * as THREE from 'three';
import type {
  ColliderBox,
  FacilitySpot,
  FlyoverGeometrySpec,
  RoundaboutSpec,
  TrafficLightState,
  WeatherPhaseId,
} from '../types';
import { GRID_SIZE, TILE_SIZE, WORLD_HALF, WORLD_SIZE } from './constants';

export interface BakedLightingUniforms {
  uBakedAoMap: { value: THREE.Texture };
  uBakedNightMap: { value: THREE.Texture };
  uBakedAoStrength: { value: number };
  uBakedNightStrength: { value: number };
  uBakedWetBoost: { value: number };
  uWorldHalf: { value: number };
  uWorldInvSize: { value: number };
}

export interface BakedWorldLightingResult {
  aoTexture: THREE.CanvasTexture;
  nightTexture: THREE.CanvasTexture;
  uniforms: BakedLightingUniforms;
  dispose: () => void;
}

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  update: (
    dt: number,
    phase: WeatherPhaseId,
    sunDir: THREE.Vector3,
    focusX: number,
    focusZ: number,
    visible: boolean
  ) => void;
  dispose: () => void;
}

function worldToMapPx(x: number, z: number, size: number): { px: number; py: number } {
  const u = (x + WORLD_HALF) / WORLD_SIZE;
  const v = (z + WORLD_HALF) / WORLD_SIZE;
  return { px: u * size, py: v * size };
}

// Bakes static building/flyover/curb contact AO and night streetlamp/facility light pools once at startup.
export function createBakedWorldLighting(params: {
  grid: readonly (readonly string[])[];
  colliders: readonly ColliderBox[];
  lampPositions: readonly { x: number; z: number }[];
  facilities: readonly FacilitySpot[];
  trafficLights: readonly TrafficLightState[];
  flyover: FlyoverGeometrySpec;
  roundabout: RoundaboutSpec;
}): BakedWorldLightingResult {
  const size = 1024;
  const pxPerMeter = size / WORLD_SIZE;

  // 1. Baked Contact AO Map (white = fully lit, darker = occluded corners & under-flyover shadow).
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d')!;
  aoCtx.fillStyle = '#ffffff';
  aoCtx.fillRect(0, 0, size, size);

  // Soft curb ambient occlusion along sidewalk edges adjacent to roads.
  const cellPx = size / GRID_SIZE;
  aoCtx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let gz = 1; gz < GRID_SIZE - 1; gz++) {
    for (let gx = 1; gx < GRID_SIZE - 1; gx++) {
      const k = params.grid[gz][gx];
      if (k !== 'asphalt' && k !== 'cobble') continue;
      if (
        params.grid[gz][gx - 1] === 'sidewalk' ||
        params.grid[gz][gx + 1] === 'sidewalk' ||
        params.grid[gz - 1][gx] === 'sidewalk' ||
        params.grid[gz + 1][gx] === 'sidewalk'
      ) {
        aoCtx.fillRect(gx * cellPx, gz * cellPx, cellPx, cellPx);
      }
    }
  }

  // Soft multi-pass shadow apron around every building footprint so structures sit firmly grounded.
  for (let i = 0; i < params.colliders.length; i++) {
    const b = params.colliders[i];
    if (!b.solid || b.kind !== 'building') continue;
    if (b.minX <= -WORLD_HALF + 0.5 || b.maxX >= WORLD_HALF - 0.5) continue;
    const p0 = worldToMapPx(b.minX, b.minZ, size);
    const p1 = worldToMapPx(b.maxX, b.maxZ, size);
    const rw = Math.max(2, p1.px - p0.px);
    const rh = Math.max(2, p1.py - p0.py);

    // Outer soft contact penumbra
    const padOuter = 1.15 * pxPerMeter;
    aoCtx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    aoCtx.fillRect(p0.px - padOuter, p0.py - padOuter, rw + padOuter * 2, rh + padOuter * 2);

    // Inner tight wall-meet-ground crease
    const padInner = 0.45 * pxPerMeter;
    aoCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    aoCtx.fillRect(p0.px - padInner, p0.py - padInner, rw + padInner * 2, rh + padInner * 2);
  }

  // Deep realistic shadow under elevated Flyover deck.
  const f0 = worldToMapPx(params.flyover.deckMinX, params.flyover.minZ, size);
  const f1 = worldToMapPx(params.flyover.deckMaxX, params.flyover.maxZ, size);
  aoCtx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  aoCtx.fillRect(f0.px, f0.py - 2, f1.px - f0.px, f1.py - f0.py + 4);

  // Subtle contact ring around Bunderan Sinarjaya island curb.
  const rb = worldToMapPx(params.roundabout.x, params.roundabout.z, size);
  const rbRad = params.roundabout.innerRadius * pxPerMeter;
  const rbGrad = aoCtx.createRadialGradient(rb.px, rb.py, rbRad * 0.72, rb.px, rb.py, rbRad + 1.3 * pxPerMeter);
  rbGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rbGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.24)');
  rbGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  aoCtx.fillStyle = rbGrad;
  aoCtx.beginPath();
  aoCtx.arc(rb.px, rb.py, rbRad + 1.3 * pxPerMeter, 0, Math.PI * 2);
  aoCtx.fill();

  const aoTexture = new THREE.CanvasTexture(aoCanvas);
  aoTexture.minFilter = THREE.LinearFilter;
  aoTexture.magFilter = THREE.LinearFilter;
  aoTexture.wrapS = THREE.ClampToEdgeWrapping;
  aoTexture.wrapT = THREE.ClampToEdgeWrapping;
  aoTexture.needsUpdate = true;

  // 2. Baked Night Lightmap (black = unlit, additive warm/cool pools around lamps & hubs).
  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = size;
  nightCanvas.height = size;
  const nCtx = nightCanvas.getContext('2d')!;
  nCtx.fillStyle = '#000000';
  nCtx.fillRect(0, 0, size, size);
  nCtx.globalCompositeOperation = 'lighter';

  const paintGlow = (x: number, z: number, radiusM: number, r: number, g: number, b: number, strength: number) => {
    const p = worldToMapPx(x, z, size);
    const rad = radiusM * pxPerMeter;
    const grad = nCtx.createRadialGradient(p.px, p.py, rad * 0.06, p.px, p.py, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${strength.toFixed(3)})`);
    grad.addColorStop(0.42, `rgba(${r},${g},${b},${(strength * 0.44).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    nCtx.fillStyle = grad;
    nCtx.beginPath();
    nCtx.arc(p.px, p.py, rad, 0, Math.PI * 2);
    nCtx.fill();
  };

  // Warm sodium-amber pools around every streetlamp.
  for (let i = 0; i < params.lampPositions.length; i++) {
    const lp = params.lampPositions[i];
    paintGlow(lp.x, lp.z, 7.6, 255, 184, 96, 0.56);
  }

  // Distinct facility lighting hues (cool white SPBU/Sinarmart canopy, warm tungsten Warung/Warkop/Bengkel).
  for (let i = 0; i < params.facilities.length; i++) {
    const f = params.facilities[i];
    if (f.type === 'spbu') {
      paintGlow(f.x, f.z, 11.0, 210, 236, 255, 0.68);
    } else if (f.type === 'minimarket') {
      paintGlow(f.x, f.z, 7.5, 196, 228, 255, 0.52);
    } else if (f.type === 'bengkel') {
      paintGlow(f.x, f.z, 8.2, 255, 194, 108, 0.58);
    } else if (f.type === 'warung' || f.type === 'warkop' || f.type === 'home') {
      paintGlow(f.x, f.z, 7.2, 255, 178, 92, 0.52);
    } else if (f.type === 'vendor_stall') {
      paintGlow(f.x, f.z, 4.6, 255, 168, 84, 0.28);
    }
  }

  // Iconic warm golden torch spill at Bunderan Sinarjaya monument.
  paintGlow(params.roundabout.x, params.roundabout.z, 12.5, 255, 206, 118, 0.66);

  // Subtle ambient intersection glow at the 4 traffic light junctions.
  for (let i = 0; i < params.trafficLights.length; i++) {
    const tl = params.trafficLights[i];
    paintGlow(tl.x, tl.z, 7.0, 172, 210, 255, 0.3);
  }

  const nightTexture = new THREE.CanvasTexture(nightCanvas);
  nightTexture.minFilter = THREE.LinearFilter;
  nightTexture.magFilter = THREE.LinearFilter;
  nightTexture.colorSpace = THREE.SRGBColorSpace;
  nightTexture.wrapS = THREE.ClampToEdgeWrapping;
  nightTexture.wrapT = THREE.ClampToEdgeWrapping;
  nightTexture.needsUpdate = true;

  const uniforms: BakedLightingUniforms = {
    uBakedAoMap: { value: aoTexture },
    uBakedNightMap: { value: nightTexture },
    uBakedAoStrength: { value: 0.72 },
    uBakedNightStrength: { value: 0.0 },
    uBakedWetBoost: { value: 0.0 },
    uWorldHalf: { value: WORLD_HALF },
    uWorldInvSize: { value: 1 / (GRID_SIZE * TILE_SIZE) },
  };

  return {
    aoTexture,
    nightTexture,
    uniforms,
    dispose: () => {
      aoTexture.dispose();
      nightTexture.dispose();
    },
  };
}

// Injects world-space baked AO + night lightmap pools onto road/ground and building materials with zero extra lights.
export function applyBakedWorldLighting(
  material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  uniforms: BakedLightingUniforms,
  opts: { aoWeight?: number; nightWeight?: number; heightFalloff?: number } = {}
): void {
  const aoWeight = opts.aoWeight ?? 1.0;
  const nightWeight = opts.nightWeight ?? 1.0;
  const heightFalloff = opts.heightFalloff ?? 0.22;
  const prevCompile = material.onBeforeCompile;

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uBakedAoMap = uniforms.uBakedAoMap;
    shader.uniforms.uBakedNightMap = uniforms.uBakedNightMap;
    shader.uniforms.uBakedAoStrength = uniforms.uBakedAoStrength;
    shader.uniforms.uBakedNightStrength = uniforms.uBakedNightStrength;
    shader.uniforms.uBakedWetBoost = uniforms.uBakedWetBoost;
    shader.uniforms.uWorldHalf = uniforms.uWorldHalf;
    shader.uniforms.uWorldInvSize = uniforms.uWorldInvSize;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBakedWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 bakedWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          bakedWp = instanceMatrix * bakedWp;
        #endif
        vBakedWorldPos = (modelMatrix * bakedWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBakedWorldPos;
        uniform sampler2D uBakedAoMap;
        uniform sampler2D uBakedNightMap;
        uniform float uBakedAoStrength;
        uniform float uBakedNightStrength;
        uniform float uBakedWetBoost;
        uniform float uWorldHalf;
        uniform float uWorldInvSize;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec2 bakedUv = clamp(vec2((vBakedWorldPos.x + uWorldHalf) * uWorldInvSize, 1.0 - (vBakedWorldPos.z + uWorldHalf) * uWorldInvSize), 0.002, 0.998);
        float hMask = clamp(1.0 - max(0.0, vBakedWorldPos.y) * ${heightFalloff.toFixed(3)}, 0.0, 1.0);
        float bakedAo = texture2D(uBakedAoMap, bakedUv).r;
        gl_FragColor.rgb *= mix(1.0, bakedAo, uBakedAoStrength * ${aoWeight.toFixed(3)} * hMask);
        if (uBakedNightStrength > 0.005) {
          vec3 bakedNight = texture2D(uBakedNightMap, bakedUv).rgb;
          float wetFactor = 1.0 + uBakedWetBoost * 0.42;
          gl_FragColor.rgb += bakedNight * uBakedNightStrength * ${nightWeight.toFixed(3)} * hMask * wetFactor;
        }
        #include <dithering_fragment>`
      );
  };
  material.customProgramCacheKey = () =>
    `sinarjaya-baked-light-${aoWeight.toFixed(2)}-${nightWeight.toFixed(2)}-${heightFalloff.toFixed(2)}`;
  material.needsUpdate = true;
}

// Procedural studio-sky PMREM environment map for crisp windshield, helmet visor, and wet asphalt reflections.
export function createProceduralEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(20, 16, 12);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {},
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float y = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 ground = vec3(0.16, 0.20, 0.28);
          vec3 horizon = vec3(0.68, 0.78, 0.90);
          vec3 zenith = vec3(0.28, 0.52, 0.84);
          vec3 col = y < 0.5
            ? mix(ground, horizon, smoothstep(0.32, 0.5, y))
            : mix(horizon, zenith, smoothstep(0.5, 0.88, y));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));

    const rt = pmrem.fromScene(envScene, 0.04);
    skyGeo.dispose();
    skyMat.dispose();
    pmrem.dispose();
    return rt.texture;
  } catch {
    return null;
  }
}

interface SkyGradientPalette {
  top: string;
  horizon: string;
  bottom: string;
  sunGlow: string;
  sunPower: number;
}

const SKY_PALETTES: Record<WeatherPhaseId, SkyGradientPalette> = {
  pagi: { top: '#4b8fe0', horizon: '#cfe6ff', bottom: '#8aa4bf', sunGlow: '#ffe0a3', sunPower: 0.42 },
  siang: { top: '#2f74cc', horizon: '#a9d4f7', bottom: '#7999b5', sunGlow: '#fff4d4', sunPower: 0.36 },
  sore_hujan: { top: '#3c4e6b', horizon: '#778ca8', bottom: '#4d5d75', sunGlow: '#b8cbe0', sunPower: 0.1 },
  banjir: { top: '#2d3b54', horizon: '#5f738f', bottom: '#3c4a61', sunGlow: '#95aac4', sunPower: 0.06 },
  senja: { top: '#1d2b57', horizon: '#df8c5d', bottom: '#3c324a', sunGlow: '#ffad5c', sunPower: 0.58 },
  malam: { top: '#0c1328', horizon: '#24365c', bottom: '#141d33', sunGlow: '#7ca3db', sunPower: 0.16 },
  larut: { top: '#070b18', horizon: '#182442', bottom: '#0e1424', sunGlow: '#6188bf', sunPower: 0.12 },
};

// Atmospheric 3-stop gradient SkyDome with sun/moon horizon bloom for FPP mode.
export function createSkyDome(): SkyDomeRig {
  const geo = new THREE.SphereGeometry(68, 24, 14);
  const uniforms = {
    uTopColor: { value: new THREE.Color('#2f74cc') },
    uHorizonColor: { value: new THREE.Color('#a9d4f7') },
    uBottomColor: { value: new THREE.Color('#7999b5') },
    uSunGlowColor: { value: new THREE.Color('#fff4d4') },
    uSunDir: { value: new THREE.Vector3(0.3, 0.7, 0.4).normalize() },
    uSunStrength: { value: 0.36 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunGlowColor;
      uniform vec3 uSunDir;
      uniform float uSunStrength;

      void main() {
        float h = vDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.58))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));
        float sunDot = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 10.0) * 0.42 + pow(sunDot, 48.0) * 0.55;
        col += uSunGlowColor * halo * uSunStrength;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  mesh.visible = false;

  const tmpTop = new THREE.Color();
  const tmpHor = new THREE.Color();
  const tmpBot = new THREE.Color();
  const tmpGlow = new THREE.Color();

  return {
    mesh,
    update(dt, phase, sunDir, focusX, focusZ, visible) {
      mesh.visible = visible;
      if (!visible) return;
      mesh.position.set(focusX, 0, focusZ);
      const pal = SKY_PALETTES[phase];
      const rate = 1 - Math.exp(-2.8 * Math.max(0.001, dt));
      tmpTop.set(pal.top);
      tmpHor.set(pal.horizon);
      tmpBot.set(pal.bottom);
      tmpGlow.set(pal.sunGlow);
      uniforms.uTopColor.value.lerp(tmpTop, rate);
      uniforms.uHorizonColor.value.lerp(tmpHor, rate);
      uniforms.uBottomColor.value.lerp(tmpBot, rate);
      uniforms.uSunGlowColor.value.lerp(tmpGlow, rate);
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uSunStrength.value += (pal.sunPower - uniforms.uSunStrength.value) * rate;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
