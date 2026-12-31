import * as THREE from 'three';
import type { FaceState } from '../types';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePixelTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  useMipmap = false,
  anisotropy = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  if (useMipmap) {
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = anisotropy;
  } else {
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
  }
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  if (isColor) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

function makeSoftTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  isColor = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (isColor) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

function shadeHex(hex: string, delta: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `rgb(${r},${g},${b})`;
}

export interface FaceTextureSet {
  normal: THREE.CanvasTexture;
  blink: THREE.CanvasTexture;
  happy: THREE.CanvasTexture;
  surprised: THREE.CanvasTexture;
  angry: THREE.CanvasTexture;
}

export interface ProceduralTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  cobbleRough: THREE.CanvasTexture;
  alleyMap: THREE.CanvasTexture;
  alleyBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  plasterCreams: THREE.CanvasTexture[];
  gedungSateMap: THREE.CanvasTexture;
  awningMaps: THREE.CanvasTexture[];
  windowDayMap: THREE.CanvasTexture;
  windowGlowMap: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  foliageLowerMap: THREE.CanvasTexture;
  foliageUpperMap: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  tarpMaps: THREE.CanvasTexture[];
  gapuraPillarMap: THREE.CanvasTexture;
  gapuraArchMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  wheelHubMap: THREE.CanvasTexture;
  angkotSideMaps: THREE.CanvasTexture[];
  carSideMaps: THREE.CanvasTexture[];
  vehicleFrontMap: THREE.CanvasTexture;
  vehicleRearMap: THREE.CanvasTexture;
  vehicleRoofMap: THREE.CanvasTexture;
  scooterBodyMap: THREE.CanvasTexture;
  fabricOverlayMap: THREE.CanvasTexture;
  clothPatternMaps: THREE.CanvasTexture[];
  boxRegulerMap: THREE.CanvasTexture;
  boxMakananMap: THREE.CanvasTexture;
  boxPecahMap: THREE.CanvasTexture;
  contactAoMap: THREE.CanvasTexture;
  haloWarmMap: THREE.CanvasTexture;
  haloCoolMap: THREE.CanvasTexture;
  wetReflectionMap: THREE.CanvasTexture;
  catFaces: FaceTextureSet;
  createHumanFaces: (skinHex: string, hairHex: string, hasGlasses?: boolean) => FaceTextureSet;
  createSignTexture: (
    text: string,
    bgHex?: string,
    fgHex?: string,
    accentHex?: string
  ) => THREE.CanvasTexture;
}

function buildHumanFaceTexture(
  skinHex: string,
  hairHex: string,
  state: FaceState,
  hasGlasses = false
): THREE.CanvasTexture {
  return makePixelTexture(
    8,
    8,
    (ctx) => {
      ctx.fillStyle = skinHex;
      ctx.fillRect(0, 0, 8, 8);
      ctx.fillStyle = hairHex;
      ctx.fillRect(0, 0, 8, 2);
      ctx.fillRect(0, 2, 1, 2);
      ctx.fillRect(7, 2, 1, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 7, 8, 1);

      const eyeColor = '#171c28';
      const white = '#f7f5ef';

      if (state === 'normal') {
        ctx.fillStyle = eyeColor;
        ctx.fillRect(2, 3, 1, 2);
        ctx.fillRect(5, 3, 1, 2);
        ctx.fillStyle = white;
        ctx.fillRect(2, 3, 1, 1);
        ctx.fillRect(5, 3, 1, 1);
        ctx.fillStyle = '#8d4d42';
        ctx.fillRect(3, 6, 2, 1);
      } else if (state === 'blink') {
        ctx.fillStyle = eyeColor;
        ctx.fillRect(2, 4, 1, 1);
        ctx.fillRect(5, 4, 1, 1);
        ctx.fillStyle = '#8d4d42';
        ctx.fillRect(3, 6, 2, 1);
      } else if (state === 'happy') {
        ctx.fillStyle = eyeColor;
        ctx.fillRect(1, 3, 2, 1);
        ctx.fillRect(5, 3, 2, 1);
        ctx.fillStyle = '#d97a6c';
        ctx.fillRect(1, 5, 1, 1);
        ctx.fillRect(6, 5, 1, 1);
        ctx.fillStyle = '#7c2e28';
        ctx.fillRect(2, 6, 4, 1);
        ctx.fillStyle = white;
        ctx.fillRect(3, 6, 2, 1);
      } else if (state === 'surprised') {
        ctx.fillStyle = white;
        ctx.fillRect(1, 3, 2, 2);
        ctx.fillRect(5, 3, 2, 2);
        ctx.fillStyle = eyeColor;
        ctx.fillRect(2, 4, 1, 1);
        ctx.fillRect(5, 4, 1, 1);
        ctx.fillStyle = '#5a1e1a';
        ctx.fillRect(3, 5, 2, 2);
      } else if (state === 'angry') {
        ctx.fillStyle = '#c83e32';
        ctx.fillRect(0, 2, 8, 1);
        ctx.fillStyle = eyeColor;
        ctx.fillRect(1, 3, 2, 1);
        ctx.fillRect(5, 3, 2, 1);
        ctx.fillRect(2, 4, 1, 1);
        ctx.fillRect(5, 4, 1, 1);
        ctx.fillStyle = '#5a1816';
        ctx.fillRect(2, 6, 4, 1);
        ctx.fillStyle = white;
        ctx.fillRect(3, 6, 2, 1);
      }

      if (hasGlasses) {
        ctx.fillStyle = '#1b2434';
        ctx.fillRect(1, 3, 2, 2);
        ctx.fillRect(5, 3, 2, 2);
        ctx.fillRect(3, 3, 2, 1);
        ctx.fillStyle = '#4e7aa8';
        ctx.fillRect(1, 3, 1, 1);
        ctx.fillRect(5, 3, 1, 1);
      }
    },
    1,
    1,
    true
  );
}

function buildCatFaceTexture(state: FaceState): THREE.CanvasTexture {
  return makePixelTexture(
    8,
    8,
    (ctx) => {
      ctx.fillStyle = '#d88a3c';
      ctx.fillRect(0, 0, 8, 8);
      ctx.fillStyle = '#f5ead6';
      ctx.fillRect(2, 4, 4, 4);
      ctx.fillStyle = '#a35b1c';
      ctx.fillRect(1, 0, 2, 1);
      ctx.fillRect(5, 0, 2, 1);

      ctx.fillStyle = '#191d26';
      if (state === 'blink' || state === 'happy') {
        ctx.fillRect(1, 3, 2, 1);
        ctx.fillRect(5, 3, 2, 1);
      } else if (state === 'surprised') {
        ctx.fillStyle = '#f8f5ec';
        ctx.fillRect(1, 2, 2, 2);
        ctx.fillRect(5, 2, 2, 2);
        ctx.fillStyle = '#191d26';
        ctx.fillRect(2, 3, 1, 1);
        ctx.fillRect(5, 3, 1, 1);
      } else {
        ctx.fillRect(2, 3, 1, 2);
        ctx.fillRect(5, 3, 1, 2);
      }
      ctx.fillStyle = '#d46b75';
      ctx.fillRect(3, 5, 2, 1);
    },
    1,
    1,
    true
  );
}

export function createProceduralTexturePack(maxAnisotropy = 4): ProceduralTexturePack {
  const aniso = Math.max(1, Math.min(8, Math.floor(maxAnisotropy)));
  // Apply mipmap + anisotropic filtering on world surfaces to eliminate distant road/paving shimmering while keeping crisp pixel magFilter.
  const applySurfaceMipmaps = (tex: THREE.CanvasTexture) => {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
  };
  const rand = mulberry32(20260417);

  // Asphalt with organic aggregate grain and subtle tire-wear patches.
  const asphaltMap = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const wear = Math.sin(x * 0.25) * 4;
          const v = Math.floor((rand() - 0.5) * 22 + wear);
          ctx.fillStyle = `rgb(${56 + v},${62 + v},${75 + v})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Occasional tiny aggregate speckles and hairline cracks.
      ctx.fillStyle = 'rgba(24, 28, 36, 0.45)';
      ctx.fillRect(6, 10, 6, 1);
      ctx.fillRect(11, 11, 4, 1);
      ctx.fillRect(21, 24, 5, 1);
    },
    1,
    1,
    true
  );

  const asphaltBump = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const lum = 95 + Math.floor(rand() * 90);
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    1,
    1,
    false
  );

  const asphaltRough = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const patch = Math.sin(x * 0.4) * Math.cos(y * 0.4) * 24;
          const lum = Math.max(95, Math.min(245, Math.floor(185 + patch + (rand() - 0.5) * 38)));
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    1,
    1,
    false
  );

  // Braga historic cobblestone with mortar shadow and stone edge highlights.
  const cobbleMap = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#2d2b30';
      ctx.fillRect(0, 0, w, h);
      const stonePalette = ['#635e5a', '#70685f', '#59575c', '#7a7063', '#525158'];
      for (let row = 0; row < 8; row++) {
        const offset = (row % 2) * 3;
        for (let col = 0; col < 6; col++) {
          const bx = (col * 6 + offset) % w;
          const by = row * 4;
          ctx.fillStyle = stonePalette[Math.floor(rand() * stonePalette.length)];
          ctx.fillRect(bx, by, 5, 3);
          ctx.fillStyle = 'rgba(255,244,225,0.14)';
          ctx.fillRect(bx, by, 5, 1);
          ctx.fillStyle = 'rgba(18,16,20,0.22)';
          ctx.fillRect(bx, by + 2, 5, 1);
        }
      }
    },
    1,
    1,
    true
  );

  const cobbleBump = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#222222';
      ctx.fillRect(0, 0, w, h);
      for (let row = 0; row < 8; row++) {
        const offset = (row % 2) * 3;
        for (let col = 0; col < 6; col++) {
          const bx = (col * 6 + offset) % w;
          const by = row * 4;
          const lum = 175 + Math.floor(rand() * 55);
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
          ctx.fillRect(bx, by, 5, 3);
        }
      }
    },
    1,
    1,
    false
  );

  const cobbleRough = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#e5e5e5';
      ctx.fillRect(0, 0, w, h);
      for (let row = 0; row < 8; row++) {
        const offset = (row % 2) * 3;
        for (let col = 0; col < 6; col++) {
          const bx = (col * 6 + offset) % w;
          const by = row * 4;
          const lum = 120 + Math.floor(rand() * 55);
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
          ctx.fillRect(bx, by, 5, 3);
        }
      }
    },
    1,
    1,
    false
  );

  // Gang RT 04 conblock paving with subtle moss specks in joints.
  const alleyMap = makePixelTexture(
    24,
    24,
    (ctx, w, h) => {
      ctx.fillStyle = '#383d3a';
      ctx.fillRect(0, 0, w, h);
      const colors = ['#706f6c', '#636260', '#7a7770', '#5d6063'];
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 6) {
          const shift = ((y / 4) % 2) * 3;
          const px = (x + shift) % w;
          ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
          ctx.fillRect(px, y, 5, 3);
          ctx.fillStyle = 'rgba(255,250,240,0.08)';
          ctx.fillRect(px, y, 5, 1);
          if (rand() > 0.8) {
            ctx.fillStyle = '#3d5c3b';
            ctx.fillRect(px, y + 3, 2, 1);
          }
        }
      }
    },
    1,
    1,
    true
  );

  const alleyBump = makePixelTexture(
    24,
    24,
    (ctx, w, h) => {
      ctx.fillStyle = '#2d2d2d';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 6) {
          const shift = ((y / 4) % 2) * 3;
          ctx.fillStyle = '#cccccc';
          ctx.fillRect((x + shift) % w, y, 5, 3);
        }
      }
    },
    1,
    1,
    false
  );

  const sidewalkMap = makePixelTexture(
    16,
    16,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const grain = Math.floor((rand() - 0.5) * 18);
          ctx.fillStyle = `rgb(${144 + grain},${140 + grain},${130 + grain})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = '#5e5b54';
      ctx.fillRect(0, 0, w, 1);
      ctx.fillRect(0, 0, 1, h);
      ctx.fillRect(0, 8, w, 1);
      ctx.fillRect(8, 0, 1, h);
      ctx.fillStyle = 'rgba(255,250,235,0.14)';
      ctx.fillRect(1, 1, w - 1, 1);
      ctx.fillRect(1, 9, w - 1, 1);
    },
    1,
    1,
    true
  );

  const sidewalkBump = makePixelTexture(
    16,
    16,
    (ctx, w, h) => {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#484848';
      ctx.fillRect(0, 0, w, 1);
      ctx.fillRect(0, 0, 1, h);
      ctx.fillRect(0, 8, w, 1);
      ctx.fillRect(8, 0, 1, h);
    },
    1,
    1,
    false
  );

  const grassMap = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const n = rand();
          if (n > 0.968) {
            ctx.fillStyle = n > 0.985 ? '#f2dfa8' : '#e4a498';
          } else {
            const tuft = ((x + y * 3) % 5 === 0 ? -8 : 6);
            const g = 92 + tuft + Math.floor(rand() * 24);
            const r = 52 + Math.floor(rand() * 16);
            const b = 48 + Math.floor(rand() * 14);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    1,
    1,
    true
  );

  const grassBump = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const lum = 100 + Math.floor(rand() * 90);
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    1,
    1,
    false
  );

  // Detailed Bandung colonial plaster facades (32x32) with cornice trim, pilasters, rain weathering, & stone plinth.
  const plasterBump = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const lum = 120 + Math.floor(rand() * 40);
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = '#e8e8e8';
      ctx.fillRect(0, 0, w, 3);
      ctx.fillRect(0, 15, w, 2);
      ctx.fillStyle = '#686868';
      ctx.fillRect(0, 3, w, 1);
      ctx.fillRect(0, 17, w, 1);
      ctx.fillRect(0, 26, w, 1);
    },
    1,
    1,
    false
  );

  const plasterBases: [number, number, number][] = [
    [224, 212, 189], // Warm Braga cream
    [214, 184, 144], // Ochre colonial
    [182, 198, 176], // Vintage sage
    [198, 152, 128], // Dusty terracotta
    [206, 204, 196], // Limestone grey-white
  ];

  const plasterCreams = plasterBases.map(([br, bg, bb]) =>
    makePixelTexture(
      32,
      32,
      (ctx, w, h) => {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const streak = Math.sin(x * 0.7) * 5 * (y < 7 ? 1 : 0.2);
            const v = Math.floor((rand() - 0.5) * 18 - streak);
            ctx.fillStyle = `rgb(${br + v},${bg + v},${bb + v})`;
            ctx.fillRect(x, y, 1, 1);
          }
        }
        // Top cornice molding + drop shadow.
        ctx.fillStyle = 'rgba(255, 250, 240, 0.35)';
        ctx.fillRect(0, 0, w, 2);
        ctx.fillStyle = 'rgba(42, 34, 28, 0.25)';
        ctx.fillRect(0, 2, w, 2);
        // Mid-story Art Deco belt course.
        ctx.fillStyle = 'rgba(255, 250, 240, 0.28)';
        ctx.fillRect(0, 15, w, 1);
        ctx.fillStyle = 'rgba(48, 40, 34, 0.22)';
        ctx.fillRect(0, 16, w, 1);
        // Side corner pilasters.
        ctx.fillStyle = 'rgba(255, 250, 240, 0.14)';
        ctx.fillRect(0, 0, 2, h);
        ctx.fillRect(w - 2, 0, 2, h);
        // Stone wainscoting & ground splash weathering at base.
        for (let y = 26; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const g = Math.floor((rand() - 0.5) * 16);
            ctx.fillStyle = `rgb(${112 + g},${108 + g},${102 + g})`;
            ctx.fillRect(x, y, 1, 1);
          }
        }
        ctx.fillStyle = 'rgba(32, 28, 24, 0.32)';
        ctx.fillRect(0, 26, w, 1);
        for (let x = 0; x < w; x += 8) {
          ctx.fillRect(x, 26, 1, 6);
        }
      },
      1,
      1,
      true
    )
  );

  // Dressed heritage sandstone texture for Miniatur Gedung Sate.
  const gedungSateMap = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = Math.floor((rand() - 0.5) * 14);
          ctx.fillStyle = `rgb(${232 + v},${226 + v},${212 + v})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(95, 86, 74, 0.22)';
      for (let y = 0; y < h; y += 6) {
        ctx.fillRect(0, y, w, 1);
        const shift = ((y / 6) % 2) * 4;
        for (let x = shift; x < w; x += 8) {
          ctx.fillRect(x, y, 1, 6);
        }
      }
      ctx.fillStyle = 'rgba(72, 66, 58, 0.28)';
      ctx.fillRect(0, 28, w, 4);
    },
    1,
    1,
    true
  );

  // Woven striped canvas shop awnings (no flat plastic slabs!).
  const awningColors = ['#23694b', '#b54534', '#c98834', '#2c5178'];
  const awningMaps = awningColors.map((col) =>
    makePixelTexture(
      32,
      16,
      (ctx, w, h) => {
        for (let x = 0; x < w; x += 4) {
          const isMain = (x / 4) % 2 === 0;
          ctx.fillStyle = isMain ? col : '#efe6d5';
          ctx.fillRect(x, 0, 4, h);
        }
        // Subtle cloth weave grain and shadowed hem.
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if ((x + y) % 3 === 0) {
              ctx.fillStyle = 'rgba(0,0,0,0.08)';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(0, h - 2, w, 2);
      },
      1,
      1,
      true
    )
  );

  const windowDayMap = makePixelTexture(
    16,
    16,
    (ctx) => {
      ctx.fillStyle = '#473c34';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#3c526b';
      ctx.fillRect(2, 2, 5, 5);
      ctx.fillRect(9, 2, 5, 5);
      ctx.fillRect(2, 9, 5, 5);
      ctx.fillRect(9, 9, 5, 5);
      ctx.fillStyle = '#7393b2';
      ctx.fillRect(2, 2, 2, 2);
      ctx.fillRect(9, 2, 2, 2);
      ctx.fillStyle = '#2b394a';
      ctx.fillRect(2, 6, 5, 1);
      ctx.fillRect(9, 6, 5, 1);
      ctx.fillRect(2, 13, 5, 1);
      ctx.fillRect(9, 13, 5, 1);
    },
    1,
    1,
    true
  );

  const windowGlowMap = makePixelTexture(
    16,
    16,
    (ctx) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#ffb85c';
      ctx.fillRect(2, 2, 5, 5);
      ctx.fillRect(9, 2, 5, 5);
      ctx.fillRect(2, 9, 5, 5);
      ctx.fillRect(9, 9, 5, 5);
      ctx.fillStyle = '#ffe5a8';
      ctx.fillRect(3, 3, 3, 2);
      ctx.fillRect(10, 10, 3, 2);
    },
    1,
    1,
    true
  );

  // Overlapping Indonesian terracotta roof tiles (genteng) with sun highlights & dark shadow overlaps.
  const roofTileMap = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#632b20';
      ctx.fillRect(0, 0, w, h);
      const tileCols = ['#944734', '#863d2c', '#a1523c', '#7a3526'];
      for (let y = 0; y < h; y += 4) {
        const shift = ((y / 4) % 2) * 2;
        for (let x = 0; x < w; x += 4) {
          const tx = (x + shift) % w;
          ctx.fillStyle = tileCols[Math.floor(rand() * tileCols.length)];
          ctx.fillRect(tx, y, 3, 3);
          ctx.fillStyle = 'rgba(255, 224, 190, 0.16)';
          ctx.fillRect(tx, y, 3, 1);
          ctx.fillStyle = 'rgba(28, 12, 8, 0.34)';
          ctx.fillRect(tx, y + 3, 4, 1);
        }
      }
    },
    1,
    1,
    true
  );

  const roofTileBump = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#383838';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        const shift = ((y / 4) % 2) * 2;
        for (let x = 0; x < w; x += 4) {
          ctx.fillStyle = '#d4d4d4';
          ctx.fillRect((x + shift) % w, y, 3, 3);
        }
      }
    },
    1,
    1,
    false
  );

  // Angsana tree bark with vertical fissures, warm highlights, and mossy base hints.
  const barkMap = makePixelTexture(
    16,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const ridge = Math.sin(x * 1.45 + Math.sin(y * 0.35)) * 16;
          const v = Math.floor((rand() - 0.5) * 16 + ridge);
          const moss = y > 24 && rand() > 0.55;
          if (moss) {
            ctx.fillStyle = `rgb(${54 + v / 3},${76 + v / 3},${48 + v / 3})`;
          } else {
            ctx.fillStyle = `rgb(${84 + v},${63 + v},${48 + v})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    1,
    1,
    true
  );

  // Multi-layered pixel foliage clusters with leaf depth and tiny golden Angsana blooms.
  const buildFoliageTexture = (sunlit: boolean) =>
    makePixelTexture(
      32,
      32,
      (ctx, w, h) => {
        ctx.fillStyle = sunlit ? '#275938' : '#1d452b';
        ctx.fillRect(0, 0, w, h);
        const palette = sunlit
          ? ['#2d6640', '#3d7d4c', '#4f9454', '#65a85d', '#245233']
          : ['#214d31', '#2d6640', '#3b7a4a', '#498c52', '#193b25'];

        // Draw overlapping 3x3 / 4x3 pixel leaf clusters for rich organic botanical canopy.
        for (let i = 0; i < 150; i++) {
          const lx = Math.floor(rand() * w);
          const ly = Math.floor(rand() * h);
          ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
          ctx.fillRect(lx, ly, 3, 2);
          ctx.fillRect((lx + 1) % w, (ly + 1) % h, 2, 2);
        }
        // Subtle dark gaps & tiny yellow Angsana flower speckles.
        for (let i = 0; i < 36; i++) {
          ctx.fillStyle = 'rgba(12, 28, 18, 0.45)';
          ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
        }
        if (sunlit) {
          for (let i = 0; i < 16; i++) {
            ctx.fillStyle = '#dec054';
            ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 1, 1);
          }
        }
      },
      1,
      1,
      true
    );

  const foliageLowerMap = buildFoliageTexture(false);
  const foliageUpperMap = buildFoliageTexture(true);

  // Wood planks for Gerobak Cilok and Warung Tenda counters.
  const woodPlankMap = makePixelTexture(
    32,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        const plankTone = ((Math.floor(y / 8) % 2) * 10) - 5;
        for (let x = 0; x < w; x++) {
          const grain = Math.sin(x * 0.45 + y * 0.15) * 8 + (rand() - 0.5) * 12;
          ctx.fillStyle = `rgb(${138 + plankTone + grain},${90 + plankTone + grain * 0.7},${54 + grain * 0.5})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(34, 20, 12, 0.55)';
      for (let y = 0; y < h; y += 8) {
        ctx.fillRect(0, y, w, 1);
      }
      ctx.fillStyle = '#332820';
      for (let y = 3; y < h; y += 8) {
        ctx.fillRect(2, y, 1, 1);
        ctx.fillRect(w - 3, y, 1, 1);
      }
    },
    1,
    1,
    true
  );

  // Creased woven tarpaulin (terpal) for Warung Tenda Kaki Lima.
  const tarpColors = ['#2b6da3', '#c85c34', '#2e7c58', '#c99032'];
  const tarpMaps = tarpColors.map((hex) =>
    makePixelTexture(
      32,
      32,
      (ctx, w, h) => {
        ctx.fillStyle = hex;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const weave = ((x % 2) ^ (y % 2)) ? 6 : -6;
            const fold = Math.sin((x + y * 0.4) * 0.42) * 10;
            ctx.fillStyle = shadeHex(hex, Math.round(weave + fold));
            ctx.fillRect(x, y, 1, 1);
          }
        }
        ctx.fillStyle = 'rgba(255,248,230,0.22)';
        ctx.fillRect(0, 0, w, 2);
        ctx.fillStyle = 'rgba(12,16,24,0.34)';
        ctx.fillRect(0, h - 2, w, 2);
      },
      1,
      1,
      true
    )
  );

  // Gapura RT 04 painted masonry pillars & decorated green archway.
  const gapuraPillarMap = makePixelTexture(
    16,
    32,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = Math.floor((rand() - 0.5) * 14);
          ctx.fillStyle = `rgb(${236 + v},${226 + v},${206 + v})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = '#23694b';
      ctx.fillRect(0, 8, w, 5);
      ctx.fillStyle = '#e89b3c';
      ctx.fillRect(0, 13, w, 2);
      ctx.fillStyle = 'rgba(40,36,32,0.28)';
      ctx.fillRect(0, 26, w, 6);
    },
    1,
    1,
    true
  );

  const gapuraArchMap = makePixelTexture(
    48,
    16,
    (ctx, w, h) => {
      ctx.fillStyle = '#23694b';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (rand() > 0.72) {
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      ctx.strokeStyle = '#f4ede0';
      ctx.lineWidth = 1;
      ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
      ctx.fillStyle = '#f4ede0';
      // Crisp pixel lettering "RT 04" centered on archway.
      ctx.fillRect(14, 5, 1, 6);
      ctx.fillRect(15, 5, 2, 1);
      ctx.fillRect(17, 6, 1, 2);
      ctx.fillRect(15, 8, 2, 1);
      ctx.fillRect(17, 9, 1, 2);
      ctx.fillRect(20, 5, 3, 1);
      ctx.fillRect(21, 6, 1, 5);
      ctx.fillRect(26, 5, 3, 6);
      ctx.fillStyle = '#23694b';
      ctx.fillRect(27, 6, 1, 4);
      ctx.fillStyle = '#f4ede0';
      ctx.fillRect(31, 5, 1, 4);
      ctx.fillRect(32, 8, 2, 1);
      ctx.fillRect(33, 5, 1, 6);
    },
    1,
    1,
    true
  );

  // Grooved rubber tire tread and spoked alloy wheel hub.
  const tireTreadMap = makePixelTexture(
    16,
    16,
    (ctx, w, h) => {
      ctx.fillStyle = '#1d2129';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        ctx.fillStyle = '#2e3440';
        ctx.fillRect(0, y, w, 1);
        ctx.fillStyle = '#12151b';
        ctx.fillRect(0, y + 1, w, 1);
      }
    },
    1,
    1,
    true
  );

  const wheelHubMap = makePixelTexture(
    16,
    16,
    (ctx) => {
      ctx.fillStyle = '#1a1e26';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#9aa6b8';
      ctx.fillRect(4, 4, 8, 8);
      ctx.fillStyle = '#485263';
      ctx.fillRect(5, 5, 2, 2);
      ctx.fillRect(9, 5, 2, 2);
      ctx.fillRect(5, 9, 2, 2);
      ctx.fillRect(9, 9, 2, 2);
      ctx.fillStyle = '#cfd7e3';
      ctx.fillRect(7, 7, 2, 2);
    },
    1,
    1,
    true
  );

  // Detailed Bandung Angkot side textures (panels, door lines, windows, yellow/cream route band, weathering).
  const angkotDefs = [
    { main: '#2a8559', stripe: '#f0c543' },
    { main: '#2c6aa0', stripe: '#f0c543' },
    { main: '#388e5a', stripe: '#f4ede0' },
    { main: '#c95c38', stripe: '#f4e095' },
  ];

  const angkotSideMaps = angkotDefs.map(({ main, stripe }) =>
    makePixelTexture(
      48,
      24,
      (ctx, w, h) => {
        ctx.fillStyle = main;
        ctx.fillRect(0, 0, w, h);
        // Subtle painted sheet-metal grain.
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (rand() > 0.78) {
              ctx.fillStyle = shadeHex(main, rand() > 0.5 ? 8 : -8);
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
        // Upper window band with tinted glass reflections & window pillars.
        ctx.fillStyle = '#203145';
        ctx.fillRect(2, 2, w - 4, 8);
        ctx.fillStyle = '#5c82a8';
        ctx.fillRect(4, 3, 6, 2);
        ctx.fillRect(15, 3, 8, 2);
        ctx.fillRect(28, 3, 8, 2);
        ctx.fillStyle = main;
        ctx.fillRect(12, 2, 2, 8);
        ctx.fillRect(25, 2, 2, 8);
        ctx.fillRect(38, 2, 2, 8);
        // Iconic Bandung Angkot horizontal racing stripe & route text bar.
        ctx.fillStyle = stripe;
        ctx.fillRect(0, 12, w, 4);
        ctx.fillStyle = '#1c2430';
        ctx.fillRect(14, 13, 18, 2);
        // Door seams, handle, wheel arches, and lower street dust.
        ctx.fillStyle = 'rgba(15,20,28,0.45)';
        ctx.fillRect(13, 10, 1, 12);
        ctx.fillRect(27, 10, 1, 12);
        ctx.fillStyle = '#202632';
        ctx.fillRect(0, 21, w, 3);
        ctx.fillStyle = '#12151c';
        ctx.fillRect(6, 18, 8, 6);
        ctx.fillRect(34, 18, 8, 6);
      },
      1,
      1,
      true
    )
  );

  // Detailed civilian car side panels (body line, door seam, handles, rub strip, dust).
  const carColors = ['#c8c6be', '#354963', '#8c3b3a', '#4a5561', '#d6c6a8', '#2a3748', '#5e7366'];
  const carSideMaps = carColors.map((col) =>
    makePixelTexture(
      48,
      16,
      (ctx, w, h) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (rand() > 0.76) {
              ctx.fillStyle = shadeHex(col, rand() > 0.5 ? 7 : -7);
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
        // Upper shoulder highlight & mid rubber molding strip.
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(0, 1, w, 1);
        ctx.fillStyle = '#222834';
        ctx.fillRect(0, 9, w, 2);
        // Door seams & handles.
        ctx.fillStyle = 'rgba(10,14,22,0.45)';
        ctx.fillRect(15, 2, 1, 12);
        ctx.fillRect(29, 2, 1, 12);
        ctx.fillStyle = '#1b202b';
        ctx.fillRect(18, 5, 3, 1);
        ctx.fillRect(32, 5, 3, 1);
        // Wheel wells & lower skirt shadow.
        ctx.fillStyle = '#151921';
        ctx.fillRect(6, 10, 8, 6);
        ctx.fillRect(34, 10, 8, 6);
        ctx.fillRect(0, 14, w, 2);
      },
      1,
      1,
      true
    )
  );

  // Detailed front grille, headlights, Indonesian plate, and rear taillights.
  const vehicleFrontMap = makePixelTexture(
    32,
    16,
    (ctx, w, h) => {
      ctx.fillStyle = '#434b59';
      ctx.fillRect(0, 0, w, h);
      // Radiator grille slats.
      ctx.fillStyle = '#1b2029';
      ctx.fillRect(9, 4, 14, 6);
      ctx.fillStyle = '#5c6678';
      ctx.fillRect(10, 5, 12, 1);
      ctx.fillRect(10, 7, 12, 1);
      // Headlight housings with pixel glow core.
      ctx.fillStyle = '#fff0c4';
      ctx.fillRect(2, 4, 6, 4);
      ctx.fillRect(24, 4, 6, 4);
      ctx.fillStyle = '#f2b857';
      ctx.fillRect(2, 7, 2, 1);
      ctx.fillRect(28, 7, 2, 1);
      // Black Indonesian license plate (Bandung D / Jakarta B).
      ctx.fillStyle = '#12151c';
      ctx.fillRect(11, 11, 10, 4);
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(12, 12, 8, 1);
      ctx.fillRect(13, 14, 6, 1);
      // Lower bumper.
      ctx.fillStyle = '#252b36';
      ctx.fillRect(0, 11, 10, 5);
      ctx.fillRect(22, 11, 10, 5);
    },
    1,
    1,
    true
  );

  const vehicleRearMap = makePixelTexture(
    32,
    16,
    (ctx, w, h) => {
      ctx.fillStyle = '#3d4554';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d93f35';
      ctx.fillRect(2, 4, 6, 4);
      ctx.fillRect(24, 4, 6, 4);
      ctx.fillStyle = '#f2a444';
      ctx.fillRect(6, 4, 2, 2);
      ctx.fillRect(24, 4, 2, 2);
      ctx.fillStyle = '#12151c';
      ctx.fillRect(11, 8, 10, 4);
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(12, 9, 8, 1);
      ctx.fillStyle = '#242a36';
      ctx.fillRect(0, 12, w, 4);
    },
    1,
    1,
    true
  );

  const vehicleRoofMap = makePixelTexture(
    24,
    24,
    (ctx, w, h) => {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = Math.floor((rand() - 0.5) * 14);
          ctx.fillStyle = `rgb(${212 + v},${212 + v},${212 + v})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.strokeStyle = 'rgba(30,36,48,0.22)';
      ctx.strokeRect(2.5, 2.5, w - 5, h - 5);
    },
    1,
    1,
    true
  );

  // Retro Vespa-matic courier body enamel with pinstripe, engine louvers, and slight splash wear.
  const scooterBodyMap = makePixelTexture(
    24,
    24,
    (ctx, w, h) => {
      ctx.fillStyle = '#2b7a5b';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (rand() > 0.72) {
            ctx.fillStyle = shadeHex('#2b7a5b', rand() > 0.5 ? 9 : -9);
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Cream Vespa side pinstripe + air vents.
      ctx.fillStyle = '#efe5d1';
      ctx.fillRect(0, 9, w, 3);
      ctx.fillStyle = '#1b4f3b';
      ctx.fillRect(5, 14, 14, 1);
      ctx.fillRect(5, 16, 14, 1);
      ctx.fillRect(5, 18, 14, 1);
      ctx.fillStyle = 'rgba(28,24,20,0.32)';
      ctx.fillRect(0, 21, w, 3);
    },
    1,
    1,
    true
  );

  // Subtle woven cotton/denim pixel fabric map (tinted via material.color for zero plastic shine!).
  const fabricOverlayMap = makePixelTexture(
    16,
    16,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const weave = ((x + y) % 2 === 0 ? 10 : -10) + Math.floor((rand() - 0.5) * 14);
          const lum = 220 + weave;
          ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Subtle center seam & hem shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(7, 0, 1, h);
      ctx.fillRect(0, h - 2, w, 2);
    },
    1,
    1,
    true
  );

  // Patterned shirts for Gang RT 04 clotheslines (plaid, striped, batik dots).
  const clothPalette = ['#d95f4b', '#e8c468', '#4f86b8', '#f2ede0', '#3f8a67'];
  const clothPatternMaps = clothPalette.map((col, idx) =>
    makePixelTexture(
      12,
      14,
      (ctx, w, h) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(20,25,35,0.22)';
        for (let y = 2; y < h; y += 3) ctx.fillRect(0, y, w, 1);
        if (idx % 2 === 1) {
          for (let x = 2; x < w; x += 3) ctx.fillRect(x, 0, 1, h);
        }
      },
      1,
      1,
      true
    )
  );

  const boxRegulerMap = makePixelTexture(
    16,
    16,
    (ctx) => {
      ctx.fillStyle = '#b9834c';
      ctx.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (rand() > 0.7) {
            ctx.fillStyle = 'rgba(72,44,18,0.14)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      ctx.fillStyle = '#996838';
      ctx.fillRect(0, 14, 16, 2);
      ctx.fillStyle = '#e5cfa5';
      ctx.fillRect(7, 0, 2, 16);
      ctx.fillStyle = '#f2ede1';
      ctx.fillRect(2, 3, 4, 3);
    },
    1,
    1,
    true
  );

  const boxMakananMap = makePixelTexture(
    16,
    16,
    (ctx) => {
      ctx.fillStyle = '#c84b31';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#f2cf7e';
      ctx.fillRect(0, 6, 16, 4);
      ctx.fillStyle = '#992f1e';
      ctx.fillRect(0, 14, 16, 2);
    },
    1,
    1,
    true
  );

  const boxPecahMap = makePixelTexture(
    16,
    16,
    (ctx) => {
      ctx.fillStyle = '#d3c2a3';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#b53d34';
      ctx.fillRect(0, 0, 16, 3);
      ctx.fillRect(0, 13, 16, 3);
      ctx.fillStyle = '#2a303f';
      ctx.fillRect(6, 5, 4, 6);
    },
    1,
    1,
    true
  );

  const contactAoMap = makeSoftTexture(
    48,
    (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(8, 12, 22, 0.58)');
      g.addColorStop(0.6, 'rgba(8, 12, 22, 0.28)');
      g.addColorStop(1, 'rgba(8, 12, 22, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    false
  );

  const haloWarmMap = makeSoftTexture(
    48,
    (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(255, 222, 148, 0.92)');
      g.addColorStop(0.35, 'rgba(244, 162, 68, 0.48)');
      g.addColorStop(1, 'rgba(232, 130, 42, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    true
  );

  const haloCoolMap = makeSoftTexture(
    48,
    (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(182, 232, 255, 0.85)');
      g.addColorStop(0.45, 'rgba(92, 168, 220, 0.35)');
      g.addColorStop(1, 'rgba(52, 108, 175, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    true
  );

  const wetReflectionMap = makeSoftTexture(
    48,
    (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(255, 198, 112, 0.72)');
      g.addColorStop(0.45, 'rgba(235, 145, 64, 0.32)');
      g.addColorStop(0.8, 'rgba(72, 118, 176, 0.14)');
      g.addColorStop(1, 'rgba(30, 50, 88, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    true
  );

  const faceCache = new Map<string, FaceTextureSet>();
  const createHumanFaces = (
    skinHex: string,
    hairHex: string,
    hasGlasses = false
  ): FaceTextureSet => {
    const key = `${skinHex}|${hairHex}|${hasGlasses ? 'g' : 'n'}`;
    const existing = faceCache.get(key);
    if (existing) return existing;
    const set: FaceTextureSet = {
      normal: buildHumanFaceTexture(skinHex, hairHex, 'normal', hasGlasses),
      blink: buildHumanFaceTexture(skinHex, hairHex, 'blink', hasGlasses),
      happy: buildHumanFaceTexture(skinHex, hairHex, 'happy', hasGlasses),
      surprised: buildHumanFaceTexture(skinHex, hairHex, 'surprised', hasGlasses),
      angry: buildHumanFaceTexture(skinHex, hairHex, 'angry', hasGlasses),
    };
    faceCache.set(key, set);
    return set;
  };

  const catFaces: FaceTextureSet = {
    normal: buildCatFaceTexture('normal'),
    blink: buildCatFaceTexture('blink'),
    happy: buildCatFaceTexture('happy'),
    surprised: buildCatFaceTexture('surprised'),
    angry: buildCatFaceTexture('angry'),
  };

  const signCache = new Map<string, THREE.CanvasTexture>();
  const createSignTexture = (
    text: string,
    bgHex = '#1b2b3d',
    fgHex = '#f7f1e1',
    accentHex = '#e89b3c'
  ): THREE.CanvasTexture => {
    const key = `${text}|${bgHex}|${fgHex}|${accentHex}`;
    const existing = signCache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 64);

    // Subtle top & bottom painted sign trim strips.
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 7);
    ctx.fillRect(0, 57, 256, 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 10, 248, 44);

    const upper = text.toUpperCase();
    const fontSize = upper.length > 16 ? 20 : upper.length > 13 ? 23 : 27;
    ctx.font = `900 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(upper, 129, 36, 232);
    ctx.fillStyle = fgHex;
    ctx.fillText(upper, 128, 34, 232);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    signCache.set(key, tex);
    return tex;
  };

  for (const t of [
    asphaltMap,
    asphaltBump,
    asphaltRough,
    cobbleMap,
    cobbleBump,
    cobbleRough,
    alleyMap,
    alleyBump,
    sidewalkMap,
    sidewalkBump,
    grassMap,
    grassBump,
    plasterBump,
    ...plasterCreams,
    gedungSateMap,
    ...awningMaps,
    windowDayMap,
    windowGlowMap,
    roofTileMap,
    roofTileBump,
    barkMap,
    foliageLowerMap,
    foliageUpperMap,
    woodPlankMap,
    ...tarpMaps,
    gapuraPillarMap,
    gapuraArchMap,
  ]) {
    applySurfaceMipmaps(t);
  }

  return {
    asphaltMap,
    asphaltBump,
    asphaltRough,
    cobbleMap,
    cobbleBump,
    cobbleRough,
    alleyMap,
    alleyBump,
    sidewalkMap,
    sidewalkBump,
    grassMap,
    grassBump,
    plasterBump,
    plasterCreams,
    gedungSateMap,
    awningMaps,
    windowDayMap,
    windowGlowMap,
    roofTileMap,
    roofTileBump,
    barkMap,
    foliageLowerMap,
    foliageUpperMap,
    woodPlankMap,
    tarpMaps,
    gapuraPillarMap,
    gapuraArchMap,
    tireTreadMap,
    wheelHubMap,
    angkotSideMaps,
    carSideMaps,
    vehicleFrontMap,
    vehicleRearMap,
    vehicleRoofMap,
    scooterBodyMap,
    fabricOverlayMap,
    clothPatternMaps,
    boxRegulerMap,
    boxMakananMap,
    boxPecahMap,
    contactAoMap,
    haloWarmMap,
    haloCoolMap,
    wetReflectionMap,
    catFaces,
    createHumanFaces,
    createSignTexture,
  };
}
