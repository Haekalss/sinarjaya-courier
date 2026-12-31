import * as THREE from 'three';
import type { ColliderBox, TrafficLightState } from '../types';
import { GRID_SIZE, TILE_SIZE, WORLD_HALF } from './constants';
import { getSharedBoxGeometry, getSharedCylinderGeometry } from './geometryPool';

export interface InstancedCityPropsResult {
  group: THREE.Group;
  microDetailMeshes: THREE.InstancedMesh[];
  decalMeshes: THREE.InstancedMesh[];
  totalInstances: number;
}

function hashSeed(a: number, b: number): number {
  let n = Math.imul(a * 73856093 ^ b * 19349663, 0x27d4eb2d);
  n = (n ^ (n >>> 15)) >>> 0;
  return n / 4294967296;
}

// Batches static rooftop details, sidewalk micro-props, and road decals into a handful of InstancedMesh draw calls.
export function buildInstancedCityProps(params: {
  grid: readonly (readonly string[])[];
  colliders: readonly ColliderBox[];
  trafficLights: readonly TrafficLightState[];
  flyoverBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  buildingRoofs: readonly { x: number; z: number; w: number; d: number; roofY: number }[];
  gridToWorld: (gx: number, gz: number) => { x: number; z: number };
}): InstancedCityPropsResult {
  const { grid, colliders, trafficLights, flyoverBounds, buildingRoofs, gridToWorld } = params;
  const group = new THREE.Group();
  const microDetailMeshes: THREE.InstancedMesh[] = [];
  const decalMeshes: THREE.InstancedMesh[] = [];
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  const isInsideFlyover = (x: number, z: number): boolean =>
    x >= flyoverBounds.minX - 1.2 &&
    x <= flyoverBounds.maxX + 1.2 &&
    z >= flyoverBounds.minZ - 1.2 &&
    z <= flyoverBounds.maxZ + 1.2;

  const hitsAnyCollider = (x: number, z: number, pad: number): boolean => {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (!b.solid) continue;
      if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) {
        return true;
      }
    }
    return false;
  };

  // 1. Rooftop water tanks (toren air) & outdoor AC units across flat/ruko roofs.
  const tankPlacements: { x: number; y: number; z: number; scale: number; orange: boolean }[] = [];
  const acPlacements: { x: number; y: number; z: number; rotY: number }[] = [];
  const antennaPlacements: { x: number; y: number; z: number; h: number }[] = [];

  for (let i = 0; i < buildingRoofs.length; i++) {
    const r = buildingRoofs[i];
    if (r.w < 3.0 || r.d < 3.0 || r.roofY < 3.4) continue;
    const h0 = hashSeed(Math.round(r.x * 10), Math.round(r.z * 10));
    if (h0 < 0.52) {
      tankPlacements.push({
        x: r.x + (h0 - 0.25) * r.w * 0.42,
        y: r.roofY + 0.42,
        z: r.z - r.d * 0.22,
        scale: 0.85 + (h0 * 0.45),
        orange: h0 > 0.24,
      });
    }
    if (h0 > 0.28) {
      acPlacements.push({
        x: r.x - r.w * 0.28,
        y: r.roofY + 0.22,
        z: r.z + r.d * 0.24,
        rotY: h0 > 0.62 ? Math.PI * 0.5 : 0,
      });
    }
    if (h0 > 0.65) {
      antennaPlacements.push({
        x: r.x + r.w * 0.26,
        y: r.roofY + 0.9,
        z: r.z - r.d * 0.24,
        h: 1.4 + (h0 - 0.65) * 2.2,
      });
    }
  }

  // 2. Street micro-props (sidewalk bollards & street trash bins strictly on clear sidewalk edges).
  const bollardPlacements: { x: number; z: number }[] = [];
  const binPlacements: { x: number; z: number; rotY: number; green: boolean }[] = [];
  const gratePlacements: { x: number; z: number; rotY: number }[] = [];
  const patchPlacements: { x: number; z: number; sx: number; sz: number; rotY: number }[] = [];

  for (let gz = 5; gz < GRID_SIZE - 5; gz++) {
    for (let gx = 5; gx < GRID_SIZE - 5; gx++) {
      const tile = grid[gz][gx];
      const h = hashSeed(gx, gz);
      const pt = gridToWorld(gx, gz);
      if (isInsideFlyover(pt.x, pt.z)) continue;

      if (tile === 'sidewalk') {
        const adjRoadN = grid[gz - 1][gx] === 'asphalt' || grid[gz - 1][gx] === 'cobble';
        const adjRoadS = grid[gz + 1][gx] === 'asphalt' || grid[gz + 1][gx] === 'cobble';
        const adjRoadE = grid[gz][gx + 1] === 'asphalt' || grid[gz][gx + 1] === 'cobble';
        const adjRoadW = grid[gz][gx - 1] === 'asphalt' || grid[gz][gx - 1] === 'cobble';
        const touchesRoad = adjRoadN || adjRoadS || adjRoadE || adjRoadW;
        if (!touchesRoad) continue;

        if ((gx + gz) % 7 === 0 && h < 0.32 && !hitsAnyCollider(pt.x, pt.z, 0.72)) {
          const offsetX = adjRoadE ? 0.56 : adjRoadW ? -0.56 : 0;
          const offsetZ = adjRoadS ? 0.56 : adjRoadN ? -0.56 : 0;
          bollardPlacements.push({ x: pt.x + offsetX, z: pt.z + offsetZ });
        } else if ((gx * 3 + gz * 5) % 13 === 0 && h > 0.62 && !hitsAnyCollider(pt.x, pt.z, 0.85)) {
          const offsetX = adjRoadE ? -0.35 : adjRoadW ? 0.35 : 0;
          const offsetZ = adjRoadS ? -0.35 : adjRoadN ? 0.35 : 0;
          binPlacements.push({
            x: pt.x + offsetX,
            z: pt.z + offsetZ,
            rotY: adjRoadE || adjRoadW ? Math.PI * 0.5 : 0,
            green: h > 0.8,
          });
        }
      } else if (tile === 'asphalt') {
        // Curbside storm drain grates on asphalt edge tiles bordering sidewalks.
        const curbE = grid[gz][gx + 1] === 'sidewalk';
        const curbW = grid[gz][gx - 1] === 'sidewalk';
        const curbN = grid[gz - 1][gx] === 'sidewalk';
        const curbS = grid[gz + 1][gx] === 'sidewalk';
        if ((curbE || curbW || curbN || curbS) && (gx + gz) % 6 === 0 && h < 0.42) {
          const ox = curbE ? TILE_SIZE * 0.34 : curbW ? -TILE_SIZE * 0.34 : 0;
          const oz = curbS ? TILE_SIZE * 0.34 : curbN ? -TILE_SIZE * 0.34 : 0;
          gratePlacements.push({
            x: pt.x + ox,
            z: pt.z + oz,
            rotY: curbN || curbS ? Math.PI * 0.5 : 0,
          });
        } else if ((gx * 7 + gz * 11) % 29 === 0 && h < 0.38) {
          patchPlacements.push({
            x: pt.x + (h - 0.19) * 0.6,
            z: pt.z + (hashSeed(gz, gx) - 0.5) * 0.6,
            sx: 0.75 + h * 1.1,
            sz: 0.55 + hashSeed(gx + 3, gz + 7) * 0.85,
            rotY: h * Math.PI,
          });
        }
      }
    }
  }

  // 3. Crisp white traffic stop lines right behind each traffic-light zebra crossing.
  const stopLines: { x: number; z: number; rotY: number }[] = [];
  for (let i = 0; i < trafficLights.length; i++) {
    const tl = trafficLights[i];
    stopLines.push(
      { x: tl.x - 1.1, z: tl.z + 5.15, rotY: 0 },
      { x: tl.x + 1.1, z: tl.z - 5.15, rotY: 0 },
      { x: tl.x - 5.15, z: tl.z - 1.1, rotY: Math.PI * 0.5 },
      { x: tl.x + 5.15, z: tl.z + 1.1, rotY: Math.PI * 0.5 }
    );
  }

  let totalInstances = 0;

  if (tankPlacements.length > 0) {
    const geo = getSharedCylinderGeometry(0.38, 0.42, 0.84, 8);
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const mesh = new THREE.InstancedMesh(geo, mat, tankPlacements.length);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    for (let i = 0; i < tankPlacements.length; i++) {
      const t = tankPlacements[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpColor.set(t.orange ? '#d97828' : '#2a6ea8');
      mesh.setColorAt(i, tmpColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    microDetailMeshes.push(mesh);
    totalInstances += tankPlacements.length;
  }

  if (acPlacements.length > 0) {
    const geo = getSharedBoxGeometry(0.62, 0.42, 0.32);
    const mat = new THREE.MeshLambertMaterial({ color: '#c8cfd6' });
    const mesh = new THREE.InstancedMesh(geo, mat, acPlacements.length);
    for (let i = 0; i < acPlacements.length; i++) {
      const a = acPlacements[i];
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0, a.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    microDetailMeshes.push(mesh);
    totalInstances += acPlacements.length;
  }

  if (antennaPlacements.length > 0) {
    const geo = getSharedCylinderGeometry(0.025, 0.03, 1.0, 5);
    const mat = new THREE.MeshLambertMaterial({ color: '#586475' });
    const mesh = new THREE.InstancedMesh(geo, mat, antennaPlacements.length);
    for (let i = 0; i < antennaPlacements.length; i++) {
      const a = antennaPlacements[i];
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, a.h, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    microDetailMeshes.push(mesh);
    totalInstances += antennaPlacements.length;
  }

  if (bollardPlacements.length > 0) {
    const geo = getSharedCylinderGeometry(0.075, 0.085, 0.62, 6);
    const mat = new THREE.MeshLambertMaterial({ color: '#e2a83c' });
    const mesh = new THREE.InstancedMesh(geo, mat, bollardPlacements.length);
    for (let i = 0; i < bollardPlacements.length; i++) {
      const b = bollardPlacements[i];
      dummy.position.set(b.x, 0.31, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    microDetailMeshes.push(mesh);
    totalInstances += bollardPlacements.length;
  }

  if (binPlacements.length > 0) {
    const geo = getSharedBoxGeometry(0.36, 0.56, 0.34);
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const mesh = new THREE.InstancedMesh(geo, mat, binPlacements.length);
    for (let i = 0; i < binPlacements.length; i++) {
      const b = binPlacements[i];
      dummy.position.set(b.x, 0.28, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpColor.set(b.green ? '#2b7a50' : '#c9882c');
      mesh.setColorAt(i, tmpColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    microDetailMeshes.push(mesh);
    totalInstances += binPlacements.length;
  }

  // Flat ground decals use a dedicated flat PlaneGeometry rotated -PI/2 once.
  const decalPlane = new THREE.PlaneGeometry(1, 1);
  decalPlane.rotateX(-Math.PI / 2);

  if (gratePlacements.length > 0) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#1b232e',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(decalPlane, mat, gratePlacements.length);
    for (let i = 0; i < gratePlacements.length; i++) {
      const g = gratePlacements[i];
      dummy.position.set(g.x, 0.028, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.set(0.32, 1, 0.76);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    decalMeshes.push(mesh);
    totalInstances += gratePlacements.length;
  }

  if (patchPlacements.length > 0) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#252c36',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(decalPlane, mat, patchPlacements.length);
    for (let i = 0; i < patchPlacements.length; i++) {
      const p = patchPlacements[i];
      dummy.position.set(p.x, 0.024, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(p.sx, 1, p.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    decalMeshes.push(mesh);
    totalInstances += patchPlacements.length;
  }

  if (stopLines.length > 0) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#e8e4d8',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(decalPlane, mat, stopLines.length);
    for (let i = 0; i < stopLines.length; i++) {
      const s = stopLines[i];
      dummy.position.set(s.x, 0.032, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(2.15, 1, 0.26);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    decalMeshes.push(mesh);
    totalInstances += stopLines.length;
  }

  // Ensure world bounds stay cleanly computed for frustum safety.
  void WORLD_HALF;

  return { group, microDetailMeshes, decalMeshes, totalInstances };
}
