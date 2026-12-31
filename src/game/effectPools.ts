import * as THREE from 'three';
import { getSharedBoxGeometry, getSharedPlaneGeometry } from './geometryPool';
import { ObjectPool } from './objectPool';

interface SkidMarkSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface WorldEffectParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  growRate: number;
  baseScale: number;
  age: number;
  maxAge: number;
  baseOpacity: number;
}

// Dedicated zero-GC object pools for tire skid marks, rain spray, exhaust backfire sparks, and PKL food steam.
export class CityEffectPools {
  public readonly group = new THREE.Group();
  private readonly skidPool: ObjectPool<SkidMarkSlot>;
  private readonly particlePool: ObjectPool<WorldEffectParticle>;
  private skidCooldown = 0;
  private steamCooldown = 0;
  private backfireCooldown = 0;

  constructor() {
    const skidGeo = getSharedPlaneGeometry(0.18, 0.56);
    this.skidPool = new ObjectPool<SkidMarkSlot>(44, () => {
      const mat = new THREE.MeshBasicMaterial({
        color: '#171b24',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(skidGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.group.add(mesh);
      return { mesh, mat, age: 0, maxAge: 4.0 };
    });

    const pGeo = getSharedBoxGeometry(0.13, 0.13, 0.13);
    this.particlePool = new ObjectPool<WorldEffectParticle>(84, () => {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      return {
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        growRate: 0,
        baseScale: 1,
        age: 0,
        maxAge: 0.6,
        baseOpacity: 0.6,
      };
    });
  }

  public spawnSkidMark(x: number, y: number, z: number, yaw: number, wet: boolean): void {
    const { item } = this.skidPool.acquire();
    item.age = 0;
    item.maxAge = wet ? 2.4 : 4.6;
    item.mat.color.set(wet ? '#28364a' : '#14171f');
    item.mat.opacity = wet ? 0.34 : 0.48;
    item.mesh.position.set(x, y + 0.036, z);
    item.mesh.rotation.set(-Math.PI / 2, 0, -yaw);
    item.mesh.visible = true;
  }

  public spawnParticle(opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    color: string;
    scale: number;
    growRate: number;
    gravity: number;
    maxAge: number;
    opacity: number;
  }): void {
    const { item } = this.particlePool.acquire();
    item.age = 0;
    item.maxAge = opts.maxAge;
    item.vx = opts.vx;
    item.vy = opts.vy;
    item.vz = opts.vz;
    item.gravity = opts.gravity;
    item.growRate = opts.growRate;
    item.baseScale = opts.scale;
    item.baseOpacity = opts.opacity;
    item.mat.color.set(opts.color);
    item.mat.opacity = opts.opacity;
    item.mesh.position.set(opts.x, opts.y, opts.z);
    item.mesh.scale.set(opts.scale, opts.scale, opts.scale);
    item.mesh.visible = true;
  }

  public emitBikeEffects(params: {
    dt: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    drifting: boolean;
    braking: boolean;
    wetness: number;
    inFlood: boolean;
    exhaustLevel: number;
    deceleratingHard: boolean;
  }): void {
    const { dt, x, y, z, yaw, speed, drifting, braking, wetness, inFlood, exhaustLevel, deceleratingHard } =
      params;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const rearX = x - fwdX * 0.54;
    const rearZ = z - fwdZ * 0.54;

    this.skidCooldown = Math.max(0, this.skidCooldown - dt);
    if ((drifting || (braking && speed > 3.4)) && this.skidCooldown <= 0) {
      this.skidCooldown = 0.045;
      this.spawnSkidMark(rearX, y, rearZ, yaw, wetness > 0.35 || inFlood);
      this.spawnParticle({
        x: rearX + (Math.random() - 0.5) * 0.16,
        y: y + 0.14,
        z: rearZ + (Math.random() - 0.5) * 0.16,
        vx: -fwdX * 0.9 + (Math.random() - 0.5) * 0.8,
        vy: 0.75 + Math.random() * 0.55,
        vz: -fwdZ * 0.9 + (Math.random() - 0.5) * 0.8,
        color: wetness > 0.35 || inFlood ? '#a9d4f5' : '#cfc9bc',
        scale: 0.95,
        growRate: 1.4,
        gravity: wetness > 0.35 ? -3.4 : 0.4,
        maxAge: 0.48,
        opacity: 0.56,
      });
    }

    // Wet tire water spray behind rear wheel on rainy roads or flood basin.
    if ((wetness > 0.32 || inFlood) && Math.abs(speed) > 1.8 && Math.random() < dt * (inFlood ? 22 : 11)) {
      this.spawnParticle({
        x: rearX + (Math.random() - 0.5) * 0.2,
        y: y + 0.12,
        z: rearZ + (Math.random() - 0.5) * 0.2,
        vx: -fwdX * (1.2 + Math.abs(speed) * 0.25) + (Math.random() - 0.5) * 0.7,
        vy: 1.1 + Math.random() * 0.9,
        vz: -fwdZ * (1.2 + Math.abs(speed) * 0.25) + (Math.random() - 0.5) * 0.7,
        color: '#b7dbf7',
        scale: inFlood ? 0.9 : 0.65,
        growRate: 0.6,
        gravity: -7.5,
        maxAge: 0.36,
        opacity: 0.62,
      });
    }

    // Lv.3 Brong Sport deceleration backfire blue/amber spark pop + subtle exhaust wisp.
    this.backfireCooldown = Math.max(0, this.backfireCooldown - dt);
    if (exhaustLevel >= 3 && deceleratingHard && speed > 2.2 && this.backfireCooldown <= 0) {
      this.backfireCooldown = 0.24;
      const exX = x - fwdX * 0.68 - rightX * 0.32;
      const exZ = z - fwdZ * 0.68 - rightZ * 0.32;
      for (let i = 0; i < 3; i++) {
        this.spawnParticle({
          x: exX,
          y: y + 0.34,
          z: exZ,
          vx: -fwdX * (2.6 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.4,
          vy: 0.2 + Math.random() * 0.35,
          vz: -fwdZ * (2.6 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.4,
          color: i === 0 ? '#74b9ff' : '#ffbe55',
          scale: i === 0 ? 0.85 : 0.6,
          growRate: -0.5,
          gravity: 0,
          maxAge: 0.18,
          opacity: 0.92,
        });
      }
    }
  }

  public emitVendorSteam(
    dt: number,
    sources: readonly { x: number; z: number; active: boolean }[],
    playerX: number,
    playerZ: number,
    strength: number
  ): void {
    if (strength <= 0.15) return;
    this.steamCooldown -= dt;
    if (this.steamCooldown > 0) return;
    this.steamCooldown = 0.28;

    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      if (!src.active) continue;
      const dx = src.x - playerX;
      const dz = src.z - playerZ;
      if (dx * dx + dz * dz > 24 * 24) continue;
      if (Math.random() > 0.45 * strength) continue;
      this.spawnParticle({
        x: src.x + (Math.random() - 0.5) * 0.5,
        y: 1.32,
        z: src.z + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * 0.18,
        vy: 0.55 + Math.random() * 0.3,
        vz: (Math.random() - 0.5) * 0.18,
        color: '#f2ece1',
        scale: 0.72,
        growRate: 1.25,
        gravity: 0.18,
        maxAge: 1.25,
        opacity: 0.34 * strength,
      });
    }
  }

  public update(dt: number): void {
    this.skidPool.forEachActive((slot, idx) => {
      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.mesh.visible = false;
        this.skidPool.release(idx);
        return;
      }
      const p = slot.age / slot.maxAge;
      slot.mat.opacity = (1 - p) * 0.42;
    });

    this.particlePool.forEachActive((pt, idx) => {
      pt.age += dt;
      if (pt.age >= pt.maxAge) {
        pt.mesh.visible = false;
        this.particlePool.release(idx);
        return;
      }
      pt.vy += pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.04, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const p = pt.age / pt.maxAge;
      const sc = Math.max(0.05, pt.baseScale * (1 + pt.growRate * p) * (1 - p * 0.45));
      pt.mesh.scale.set(sc, sc, sc);
      pt.mat.opacity = pt.baseOpacity * (1 - p);
    });
  }

  public clear(): void {
    this.skidPool.releaseAll((s) => {
      s.mesh.visible = false;
    });
    this.particlePool.releaseAll((p) => {
      p.mesh.visible = false;
    });
  }

  public getStats(): { activeSkids: number; activeParticles: number; skidCap: number; particleCap: number } {
    return {
      activeSkids: this.skidPool.getActiveCount(),
      activeParticles: this.particlePool.getActiveCount(),
      skidCap: this.skidPool.capacity,
      particleCap: this.particlePool.capacity,
    };
  }
}
