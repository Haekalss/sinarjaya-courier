import * as THREE from 'three';

// Shared geometry cache keyed by quantized dimensions so repeated voxel parts share GPU vertex buffers.
const boxCache = new Map<string, THREE.BoxGeometry>();
const cylCache = new Map<string, THREE.CylinderGeometry>();
const planeCache = new Map<string, THREE.PlaneGeometry>();
const sphereCache = new Map<string, THREE.SphereGeometry>();
const coneCache = new Map<string, THREE.ConeGeometry>();

function q(n: number): string {
  return (Math.round(n * 1000) / 1000).toString();
}

export function getSharedBoxGeometry(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${q(w)}_${q(h)}_${q(d)}`;
  let geo = boxCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    boxCache.set(key, geo);
  }
  return geo;
}

export function getSharedCylinderGeometry(
  rt: number,
  rb: number,
  h: number,
  radialSegments = 8,
  openEnded = false
): THREE.CylinderGeometry {
  const key = `${q(rt)}_${q(rb)}_${q(h)}_${radialSegments}_${openEnded ? 1 : 0}`;
  let geo = cylCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(rt, rb, h, radialSegments, 1, openEnded);
    cylCache.set(key, geo);
  }
  return geo;
}

export function getSharedPlaneGeometry(w: number, h: number): THREE.PlaneGeometry {
  const key = `${q(w)}_${q(h)}`;
  let geo = planeCache.get(key);
  if (!geo) {
    geo = new THREE.PlaneGeometry(w, h);
    planeCache.set(key, geo);
  }
  return geo;
}

export function getSharedSphereGeometry(r: number, wSeg = 8, hSeg = 6): THREE.SphereGeometry {
  const key = `${q(r)}_${wSeg}_${hSeg}`;
  let geo = sphereCache.get(key);
  if (!geo) {
    geo = new THREE.SphereGeometry(r, wSeg, hSeg);
    sphereCache.set(key, geo);
  }
  return geo;
}

export function getSharedConeGeometry(r: number, h: number, seg = 6): THREE.ConeGeometry {
  const key = `${q(r)}_${q(h)}_${seg}`;
  let geo = coneCache.get(key);
  if (!geo) {
    geo = new THREE.ConeGeometry(r, h, seg);
    coneCache.set(key, geo);
  }
  return geo;
}

export function getGeometryPoolStats(): {
  boxes: number;
  cylinders: number;
  planes: number;
  spheres: number;
  cones: number;
  total: number;
} {
  return {
    boxes: boxCache.size,
    cylinders: cylCache.size,
    planes: planeCache.size,
    spheres: sphereCache.size,
    cones: coneCache.size,
    total: boxCache.size + cylCache.size + planeCache.size + sphereCache.size + coneCache.size,
  };
}

export function disposeSharedGeometryPool(): void {
  for (const g of boxCache.values()) g.dispose();
  for (const g of cylCache.values()) g.dispose();
  for (const g of planeCache.values()) g.dispose();
  for (const g of sphereCache.values()) g.dispose();
  for (const g of coneCache.values()) g.dispose();
  boxCache.clear();
  cylCache.clear();
  planeCache.clear();
  sphereCache.clear();
  coneCache.clear();
}
