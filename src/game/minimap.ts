import type {
  ActiveHotspotZone,
  ActiveJamInfo,
  ActiveOrder,
  ActiveRoadworkInfo,
  ColliderBox,
  EmergencyCompassTarget,
  FacilitySpot,
  FloodZoneRect,
  FlyoverGeometrySpec,
  GpsGuidanceInfo,
  RoundaboutSpec,
  TrafficLightState,
} from '../types';
import { GRID_SIZE, TILE_SIZE, WORLD_HALF } from './constants';
import { gridToWorld, worldToGrid, type PolicePost, type TileKind } from './worldMap';

const BASE_PX_PER_TILE = 8;
const BASE_MAP_SIZE = GRID_SIZE * BASE_PX_PER_TILE; // 768x768 crisp high-DPI offscreen city map
const ZOOM_VIEW_TILES = 28; // Zoomed Google Maps view showing ~28x28 tiles (~45m x 45m around player!)

export interface GpsNavigationResult {
  guidance: GpsGuidanceInfo | null;
  nextSteerX: number | null;
  nextSteerZ: number | null;
  routeMeters: number;
  waypointCount: number;
}

export class BandungMinimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly baseCanvas: HTMLCanvasElement;
  private readonly tileCost: Float32Array;
  private readonly spbuPos: { x: number; z: number } | null;

  // Reusable flat buffers for zero-GC sub-millisecond A* road pathfinding.
  private readonly gScore = new Float32Array(GRID_SIZE * GRID_SIZE);
  private readonly fScore = new Float32Array(GRID_SIZE * GRID_SIZE);
  private readonly cameFrom = new Int32Array(GRID_SIZE * GRID_SIZE);
  private readonly closed = new Uint8Array(GRID_SIZE * GRID_SIZE);
  private readonly inOpen = new Uint8Array(GRID_SIZE * GRID_SIZE);
  private readonly heapNodes = new Int32Array(GRID_SIZE * GRID_SIZE);

  // Cached simplified road route in world coordinates.
  private lastStartKey = -1;
  private lastGoalKey = -1;
  private cachedRouteWorld: { x: number; z: number }[] = [];
  private cachedRouteMeters = 0;

  constructor(
    canvas: HTMLCanvasElement,
    grid: TileKind[][],
    facilities: FacilitySpot[],
    policePosts: PolicePost[],
    flyover: FlyoverGeometrySpec,
    colliders: ColliderBox[] = [],
    roundabout?: RoundaboutSpec
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    const spbu = facilities.find((f) => f.type === 'spbu') ?? null;
    this.spbuPos = spbu ? { x: spbu.x, z: spbu.z } : null;

    // Precompute traversal cost per tile so A* strictly follows paved avenues & Gang Tikus alleys!
    this.tileCost = new Float32Array(GRID_SIZE * GRID_SIZE);
    for (let gz = 0; gz < GRID_SIZE; gz++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const k = grid[gz][gx];
        let cost = 48.0; // Grass/blocks strongly avoided
        if (k === 'asphalt' || k === 'cobble') cost = 1.0;
        else if (k === 'alley') cost = 1.15;
        else if (k === 'sidewalk' || k === 'plaza') cost = 8.5;
        this.tileCost[gz * GRID_SIZE + gx] = cost;
      }
    }

    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = BASE_MAP_SIZE;
    this.baseCanvas.height = BASE_MAP_SIZE;
    this.bakeStaticMap(grid, facilities, policePosts, flyover, colliders, roundabout);
  }

  private worldToBasePx(x: number, z: number): { bx: number; by: number } {
    const u = (x + WORLD_HALF) / (GRID_SIZE * TILE_SIZE);
    const v = (z + WORLD_HALF) / (GRID_SIZE * TILE_SIZE);
    return {
      bx: u * BASE_MAP_SIZE,
      by: v * BASE_MAP_SIZE,
    };
  }

  private drawBaseBadge(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    letter: string,
    bg: string,
    fg: string,
    border?: string
  ): void {
    const r = 8.5;
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.fillStyle = fg;
    ctx.font = letter.length >= 2 ? '900 8px system-ui, sans-serif' : '900 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, bx, by + 0.6);
    ctx.restore();
  }

  private bakeStaticMap(
    grid: TileKind[][],
    facilities: FacilitySpot[],
    policePosts: PolicePost[],
    flyover: FlyoverGeometrySpec,
    colliders: ColliderBox[],
    roundabout?: RoundaboutSpec
  ): void {
    const ctx = this.baseCanvas.getContext('2d')!;
    const cell = BASE_PX_PER_TILE;

    // Google Maps Night-Drive palette: calm deep slate ground + crisp high-contrast streets!
    ctx.fillStyle = '#18242e';
    ctx.fillRect(0, 0, BASE_MAP_SIZE, BASE_MAP_SIZE);

    const tileColor: Record<TileKind, string> = {
      grass: '#1d312c',
      sidewalk: '#2a3747',
      plaza: '#38485c',
      asphalt: '#4d6078',
      cobble: '#756a5d',
      alley: '#53675b',
    };

    for (let gz = 0; gz < GRID_SIZE; gz++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        ctx.fillStyle = tileColor[grid[gz][gx]];
        ctx.fillRect(gx * cell, gz * cell, cell, cell);
      }
    }

    // Crisp subtle road centerlines so zoomed-in streets look authentically like Google Maps!
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 234, 245, 0.22)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 6]);
    for (const gx of [5.0, 13.5, 31.5, 53.5]) {
      const px = (gx + 0.5) * cell;
      ctx.beginPath();
      ctx.moveTo(px, 6 * cell);
      ctx.lineTo(px, 88 * cell);
      ctx.stroke();
    }
    for (const gz of [7.5, 25.5, 47.5, 67.5, 85.5]) {
      const py = (gz + 0.5) * cell;
      ctx.beginPath();
      ctx.moveTo(4 * cell, py);
      ctx.lineTo(56 * cell, py);
      ctx.stroke();
    }
    ctx.restore();

    // Render crisp Google Maps style architectural building footprints!
    ctx.fillStyle = '#253445';
    ctx.strokeStyle = '#384c63';
    ctx.lineWidth = 1;
    for (const box of colliders) {
      if (box.kind !== 'building') continue;
      if (box.minX <= -WORLD_HALF || box.maxX >= WORLD_HALF) continue;
      const p0 = this.worldToBasePx(box.minX, box.minZ);
      const p1 = this.worldToBasePx(box.maxX, box.maxZ);
      const rw = p1.bx - p0.bx;
      const rh = p1.by - p0.by;
      if (rw > 2 && rh > 2) {
        ctx.fillRect(p0.bx, p0.by, rw, rh);
        ctx.strokeRect(p0.bx, p0.by, rw, rh);
      }
    }

    // Elevated Flyover concrete deck with crisp border.
    const f0 = this.worldToBasePx(flyover.rampWestMinX, flyover.minZ);
    const f1 = this.worldToBasePx(flyover.rampEastMaxX, flyover.maxZ);
    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(f0.bx, f0.by, f1.bx - f0.bx, f1.by - f0.by);
    ctx.strokeStyle = '#e8c468';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(f0.bx, f0.by, f1.bx - f0.bx, f1.by - f0.by);

    // Bunderan Sinarjaya iconic roundabout monument ring!
    if (roundabout) {
      const rbc = this.worldToBasePx(roundabout.x, roundabout.z);
      const pxPerWorld = BASE_MAP_SIZE / (GRID_SIZE * TILE_SIZE);
      ctx.save();
      ctx.beginPath();
      ctx.arc(rbc.bx, rbc.by, roundabout.innerRadius * pxPerWorld, 0, Math.PI * 2);
      ctx.fillStyle = '#244f38';
      ctx.fill();
      ctx.strokeStyle = '#e64d45';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rbc.bx, rbc.by, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f2c14e';
      ctx.fill();
      ctx.restore();
    }

    // Police checkpoints (blue P).
    for (const pp of policePosts) {
      const p = this.worldToBasePx(pp.x, pp.z);
      this.drawBaseBadge(ctx, p.bx, p.by, 'P', '#1d5bbf', '#ffffff', '#dbeafe');
    }

    // Facility POI markers (deduplicated vendor corners).
    const seenVendorCorners = new Set<string>();
    for (const f of facilities) {
      const p = this.worldToBasePx(f.x, f.z);
      if (f.type === 'home') this.drawBaseBadge(ctx, p.bx, p.by, 'H', '#e0722b', '#ffffff', '#f4ede0');
      else if (f.type === 'spbu') this.drawBaseBadge(ctx, p.bx, p.by, 'S', '#c93832', '#ffffff', '#f4ede0');
      else if (f.type === 'warung') this.drawBaseBadge(ctx, p.bx, p.by, 'W', '#e8b93c', '#141824', '#141824');
      else if (f.type === 'school') this.drawBaseBadge(ctx, p.bx, p.by, 'E', '#2f8fd4', '#ffffff', '#dbeafe');
      else if (f.type === 'minimarket') this.drawBaseBadge(ctx, p.bx, p.by, 'M', '#1d4f9c', '#ffffff', '#f2c14e');
      else if (f.type === 'terminal') this.drawBaseBadge(ctx, p.bx, p.by, 'T', '#153d73', '#ffffff', '#f2be42');
      else if (f.type === 'material') this.drawBaseBadge(ctx, p.bx, p.by, 'TB', '#8f301e', '#fff6e0', '#f2be42');
      else if (f.type === 'clinic') this.drawBaseBadge(ctx, p.bx, p.by, '+', '#167a54', '#ffffff', '#9cf2cc');
      else if (f.type === 'vendor_stall') {
        const key = `${Math.round(p.bx / 10)}_${Math.round(p.by / 10)}`;
        if (!seenVendorCorners.has(key)) {
          seenVendorCorners.add(key);
          this.drawBaseBadge(ctx, p.bx, p.by, 'J', '#d98a2b', '#141824', '#fff5d6');
        }
      } else if (f.type === 'warkop') this.drawBaseBadge(ctx, p.bx, p.by, 'K', '#8f5529', '#f4ede0', '#f4ede0');
      else if (f.type === 'bengkel') this.drawBaseBadge(ctx, p.bx, p.by, 'B', '#e89b3c', '#141824', '#141824');
    }
  }

  // Fast 4-neighbor A* on 96x96 road/alley grid -> follows REAL streets & turns like Google Maps!
  private computeRoadRoute(
    startX: number,
    startZ: number,
    goalX: number,
    goalZ: number
  ): { x: number; z: number }[] {
    const sg = worldToGrid(startX, startZ);
    const gg = worldToGrid(goalX, goalZ);
    const startIdx = sg.gz * GRID_SIZE + sg.gx;
    const goalIdx = gg.gz * GRID_SIZE + gg.gx;

    if (startIdx === this.lastStartKey && goalIdx === this.lastGoalKey && this.cachedRouteWorld.length > 0) {
      this.cachedRouteWorld[0].x = startX;
      this.cachedRouteWorld[0].z = startZ;
      return this.cachedRouteWorld;
    }

    this.lastStartKey = startIdx;
    this.lastGoalKey = goalIdx;

    if (startIdx === goalIdx) {
      this.cachedRouteWorld = [
        { x: startX, z: startZ },
        { x: goalX, z: goalZ },
      ];
      this.cachedRouteMeters = Math.round(Math.hypot(goalX - startX, goalZ - startZ));
      return this.cachedRouteWorld;
    }

    this.gScore.fill(1e9);
    this.fScore.fill(1e9);
    this.cameFrom.fill(-1);
    this.closed.fill(0);
    this.inOpen.fill(0);

    let heapSize = 0;
    const pushHeap = (node: number) => {
      let i = heapSize++;
      this.heapNodes[i] = node;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (this.fScore[this.heapNodes[parent]] <= this.fScore[this.heapNodes[i]]) break;
        const tmp = this.heapNodes[parent];
        this.heapNodes[parent] = this.heapNodes[i];
        this.heapNodes[i] = tmp;
        i = parent;
      }
    };
    const popHeap = (): number => {
      const top = this.heapNodes[0];
      const last = this.heapNodes[--heapSize];
      if (heapSize > 0) {
        let i = 0;
        this.heapNodes[0] = last;
        while (true) {
          const l = (i << 1) + 1;
          const r = l + 1;
          let smallest = i;
          if (l < heapSize && this.fScore[this.heapNodes[l]] < this.fScore[this.heapNodes[smallest]]) {
            smallest = l;
          }
          if (r < heapSize && this.fScore[this.heapNodes[r]] < this.fScore[this.heapNodes[smallest]]) {
            smallest = r;
          }
          if (smallest === i) break;
          const tmp = this.heapNodes[i];
          this.heapNodes[i] = this.heapNodes[smallest];
          this.heapNodes[smallest] = tmp;
          i = smallest;
        }
      }
      return top;
    };

    this.gScore[startIdx] = 0;
    this.fScore[startIdx] = Math.abs(gg.gx - sg.gx) + Math.abs(gg.gz - sg.gz);
    pushHeap(startIdx);
    this.inOpen[startIdx] = 1;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let found = false;
    while (heapSize > 0) {
      const cur = popHeap();
      if (this.closed[cur]) continue;
      if (cur === goalIdx) {
        found = true;
        break;
      }
      this.closed[cur] = 1;

      const cx = cur % GRID_SIZE;
      const cz = (cur - cx) / GRID_SIZE;
      const prev = this.cameFrom[cur];
      const prevDx = prev >= 0 ? cx - (prev % GRID_SIZE) : 0;
      const prevDz = prev >= 0 ? cz - Math.floor(prev / GRID_SIZE) : 0;
      const curG = this.gScore[cur];

      for (let d = 0; d < 4; d++) {
        const nx = cx + dirs[d][0];
        const nz = cz + dirs[d][1];
        if (nx < 2 || nz < 2 || nx >= GRID_SIZE - 2 || nz >= GRID_SIZE - 2) continue;
        const nIdx = nz * GRID_SIZE + nx;
        if (this.closed[nIdx]) continue;

        // Slight turn penalty keeps GPS lines sleek & straight down avenues rather than stair-stepping!
        const turnPenalty =
          prev >= 0 && (dirs[d][0] !== prevDx || dirs[d][1] !== prevDz) ? 0.22 : 0;
        const stepCost = this.tileCost[nIdx] + turnPenalty;
        const tentativeG = curG + stepCost;
        if (tentativeG < this.gScore[nIdx]) {
          this.cameFrom[nIdx] = cur;
          this.gScore[nIdx] = tentativeG;
          this.fScore[nIdx] = tentativeG + Math.abs(gg.gx - nx) + Math.abs(gg.gz - nz);
          pushHeap(nIdx);
          this.inOpen[nIdx] = 1;
        }
      }
    }

    if (!found) {
      this.cachedRouteWorld = [
        { x: startX, z: startZ },
        { x: goalX, z: goalZ },
      ];
      this.cachedRouteMeters = Math.round(Math.hypot(goalX - startX, goalZ - startZ));
      return this.cachedRouteWorld;
    }

    // Reconstruct raw grid tile chain and collapse collinear tiles into crisp corner waypoints!
    const rawTiles: { gx: number; gz: number }[] = [];
    let cur = goalIdx;
    while (cur >= 0) {
      const x = cur % GRID_SIZE;
      const z = (cur - x) / GRID_SIZE;
      rawTiles.push({ gx: x, gz: z });
      if (cur === startIdx) break;
      cur = this.cameFrom[cur];
    }
    rawTiles.reverse();

    const simplified: { x: number; z: number }[] = [{ x: startX, z: startZ }];
    for (let i = 1; i < rawTiles.length - 1; i++) {
      const prev = rawTiles[i - 1];
      const curr = rawTiles[i];
      const next = rawTiles[i + 1];
      const dx1 = curr.gx - prev.gx;
      const dz1 = curr.gz - prev.gz;
      const dx2 = next.gx - curr.gx;
      const dz2 = next.gz - curr.gz;
      if (dx1 !== dx2 || dz1 !== dz2) {
        simplified.push(gridToWorld(curr.gx, curr.gz));
      }
    }
    simplified.push({ x: goalX, z: goalZ });

    let totalLen = 0;
    for (let i = 1; i < simplified.length; i++) {
      totalLen += Math.hypot(
        simplified[i].x - simplified[i - 1].x,
        simplified[i].z - simplified[i - 1].z
      );
    }
    this.cachedRouteWorld = simplified;
    this.cachedRouteMeters = Math.max(1, Math.round(totalLen));
    return simplified;
  }

  private evaluateTurnGuidance(
    route: { x: number; z: number }[],
    playerX: number,
    playerZ: number,
    playerYaw: number,
    tone: GpsGuidanceInfo['tone']
  ): GpsNavigationResult {
    if (route.length < 2) {
      return { guidance: null, nextSteerX: null, nextSteerZ: null, routeMeters: 0, waypointCount: 0 };
    }

    const goal = route[route.length - 1];
    const directGoalDist = Math.hypot(goal.x - playerX, goal.z - playerZ);
    if (directGoalDist <= 6.5) {
      return {
        guidance: {
          instruction: 'Tiba di tujuan',
          arrow: 'arrived',
          routeMeters: Math.round(directGoalDist),
          tone,
        },
        nextSteerX: goal.x,
        nextSteerZ: goal.z,
        routeMeters: Math.round(directGoalDist),
        waypointCount: route.length,
      };
    }

    // Pick a smooth 3D steering target ~10m ahead ALONG the actual street route!
    let accum = 0;
    let nextSteerX = route[1].x;
    let nextSteerZ = route[1].z;
    for (let i = 1; i < route.length; i++) {
      const segLen = Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
      if (accum + segLen >= 9.5) {
        const frac = Math.max(0, Math.min(1, (9.5 - accum) / Math.max(0.01, segLen)));
        nextSteerX = route[i - 1].x + (route[i].x - route[i - 1].x) * frac;
        nextSteerZ = route[i - 1].z + (route[i].z - route[i - 1].z) * frac;
        break;
      }
      accum += segLen;
      nextSteerX = route[i].x;
      nextSteerZ = route[i].z;
    }

    // Determine next upcoming turn (Belok Kiri / Belok Kanan / Putar Balik / Lurus)!
    const fwdX = Math.sin(playerYaw);
    const fwdZ = Math.cos(playerYaw);
    // Find first meaningful route segment (> 2.5m from player).
    let segIdx = 1;
    while (
      segIdx < route.length - 1 &&
      Math.hypot(route[segIdx].x - playerX, route[segIdx].z - playerZ) < 3.0
    ) {
      segIdx++;
    }
    const wp = route[segIdx];
    const dToWp = Math.hypot(wp.x - playerX, wp.z - playerZ);
    const toWpX = (wp.x - playerX) / Math.max(0.01, dToWp);
    const toWpZ = (wp.z - playerZ) / Math.max(0.01, dToWp);
    const dotHeading = fwdX * toWpX + fwdZ * toWpZ;

    // Cross product in Three.js Y-up coords: fwdX*toZ - fwdZ*toX > 0 => target is to the LEFT!
    const crossNow = fwdX * toWpZ - fwdZ * toWpX;

    let arrow: GpsGuidanceInfo['arrow'] = 'straight';
    let instruction = `Lurus ${this.cachedRouteMeters}m`;

    if (dotHeading < -0.55) {
      arrow = 'uturn';
      instruction = 'Putar balik';
    } else if (dotHeading < 0.42) {
      arrow = crossNow > 0 ? 'left' : 'right';
      instruction = arrow === 'left' ? 'Belok kiri' : 'Belok kanan';
    } else if (segIdx < route.length - 1) {
      // Look ahead at the NEXT corner bend along our street!
      const nextWp = route[segIdx + 1];
      const nextDx = nextWp.x - wp.x;
      const nextDz = nextWp.z - wp.z;
      const nextLen = Math.max(0.01, Math.hypot(nextDx, nextDz));
      const crossTurn = toWpX * (nextDz / nextLen) - toWpZ * (nextDx / nextLen);
      const distTurn = Math.max(3, Math.round(dToWp));
      if (Math.abs(crossTurn) > 0.45 && distTurn <= 52) {
        arrow = crossTurn > 0 ? 'left' : 'right';
        instruction = arrow === 'left' ? `Kiri ${distTurn}m` : `Kanan ${distTurn}m`;
      } else {
        arrow = 'straight';
        instruction = `Lurus ${distTurn}m`;
      }
    } else {
      arrow = 'straight';
      instruction = `Lurus ${Math.round(dToWp)}m`;
    }

    return {
      guidance: {
        instruction,
        arrow,
        routeMeters: this.cachedRouteMeters,
        tone,
      },
      nextSteerX,
      nextSteerZ,
      routeMeters: this.cachedRouteMeters,
      waypointCount: route.length,
    };
  }

  public render(params: {
    playerX: number;
    playerZ: number;
    playerYaw: number;
    scooterX: number;
    scooterZ: number;
    onFoot: boolean;
    order: ActiveOrder | null;
    emergencyCompass: EmergencyCompassTarget | null;
    spbuBusy: boolean;
    floodRect: FloodZoneRect;
    floodDepth: number;
    activeJam: ActiveJamInfo | null;
    activeRoadwork?: ActiveRoadworkInfo | null;
    hotspot?: ActiveHotspotZone | null;
    trafficLights?: TrafficLightState[];
    ojols: { x: number; z: number; racing: boolean }[];
    begals: { x: number; z: number; chasing: boolean }[];
    ghosts: { x: number; z: number }[];
    constructions?: { x: number; z: number }[];
    elapsed: number;
  }): GpsNavigationResult {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#18242e';
    ctx.fillRect(0, 0, cw, ch);

    // Google Maps Driving Mode (Heading-Up!): map smoothly rotates with scooter so UP = forward, LEFT = press A, RIGHT = press D!
    const viewBaseSpan = ZOOM_VIEW_TILES * BASE_PX_PER_TILE; // 224px on 768px map
    const scale = cw / viewBaseSpan;
    const playerBase = this.worldToBasePx(params.playerX, params.playerZ);
    const anchorX = cw * 0.5;
    const anchorY = ch * 0.62; // Classic Google Maps forward-looking offset!
    const mapRot = params.playerYaw - Math.PI;
    const cosR = Math.cos(mapRot);
    const sinR = Math.sin(mapRot);

    const toScreen = (wx: number, wz: number): { sx: number; sy: number } => {
      const b = this.worldToBasePx(wx, wz);
      const dx = (b.bx - playerBase.bx) * scale;
      const dy = (b.by - playerBase.by) * scale;
      return {
        sx: anchorX + dx * cosR - dy * sinR,
        sy: anchorY + dx * sinR + dy * cosR,
      };
    };

    // Draw Heading-Up rotated city base layer!
    ctx.save();
    ctx.translate(anchorX, anchorY);
    ctx.rotate(mapRot);
    ctx.scale(scale, scale);
    ctx.drawImage(this.baseCanvas, -playerBase.bx, -playerBase.by);

    // Flood overlay in map space.
    if (params.floodDepth > 0.15) {
      const f0 = this.worldToBasePx(params.floodRect.minX, params.floodRect.minZ);
      const f1 = this.worldToBasePx(params.floodRect.maxX, params.floodRect.maxZ);
      ctx.fillStyle = `rgba(56, 152, 224, ${0.24 + params.floodDepth * 0.34})`;
      ctx.fillRect(f0.bx - playerBase.bx, f0.by - playerBase.by, f1.bx - f0.bx, f1.by - f0.by);
    }

    // Dynamic Zona Gacor golden surge zone in map space!
    if (params.hotspot) {
      const hc = this.worldToBasePx(params.hotspot.x, params.hotspot.z);
      const pxPerWorld = BASE_MAP_SIZE / (GRID_SIZE * TILE_SIZE);
      const rPx = params.hotspot.radius * pxPerWorld;
      const pulse = 0.16 + Math.sin(params.elapsed * 3.4) * 0.06;
      ctx.beginPath();
      ctx.arc(hc.bx - playerBase.bx, hc.by - playerBase.by, rPx, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245, 185, 66, ${pulse})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 193, 71, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active Traffic Jam corridor overlay in map space (vivid red Google Maps traffic strip!).
    if (params.activeJam) {
      const j0 = this.worldToBasePx(params.activeJam.minX, params.activeJam.minZ);
      const j1 = this.worldToBasePx(params.activeJam.maxX, params.activeJam.maxZ);
      const pulseAlpha = 0.38 + Math.sin(params.elapsed * 5) * 0.14;
      ctx.fillStyle = `rgba(232, 68, 56, ${pulseAlpha})`;
      ctx.fillRect(
        j0.bx - playerBase.bx,
        j0.by - playerBase.by,
        Math.max(8, j1.bx - j0.bx),
        Math.max(8, j1.by - j0.by)
      );
    }
    ctx.restore();

    // Live Traffic Light status dots!
    if (params.trafficLights) {
      for (const tl of params.trafficLights) {
        const tp = toScreen(tl.x, tl.z);
        if (tp.sx < -12 || tp.sx > cw + 12 || tp.sy < -12 || tp.sy > ch + 12) continue;
        const movingNS = Math.abs(Math.cos(params.playerYaw)) > Math.abs(Math.sin(params.playerYaw));
        const sig = movingNS ? tl.nsSignal : tl.ewSignal;
        ctx.beginPath();
        ctx.arc(tp.sx, tp.sy, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = sig === 'red' ? '#ff4038' : sig === 'yellow' ? '#ffd13b' : '#2ee878';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // SPBU queue indicator dot.
    if (this.spbuPos) {
      const sp = toScreen(this.spbuPos.x, this.spbuPos.z);
      if (sp.sx >= -12 && sp.sx <= cw + 12 && sp.sy >= -12 && sp.sy <= ch + 12) {
        ctx.beginPath();
        ctx.arc(sp.sx + 7, sp.sy - 7, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = params.spbuBusy ? '#ff5447' : '#4ce08a';
        ctx.fill();
      }
    }

    // Active Construction site 'C' markers.
    if (params.constructions) {
      for (const c of params.constructions) {
        const cp = toScreen(c.x, c.z);
        if (cp.sx < -14 || cp.sx > cw + 14 || cp.sy < -14 || cp.sy > ch + 14) continue;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cp.sx, cp.sy, 8.2, 0, Math.PI * 2);
        ctx.fillStyle = '#f2b830';
        ctx.fill();
        ctx.strokeStyle = '#141824';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#141824';
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('C', cp.sx, cp.sy + 0.5);
        ctx.restore();
      }
    }

    // Active Roadwork '!' orange-black warning diamond marker!
    if (params.activeRoadwork) {
      const rp = toScreen(params.activeRoadwork.x, params.activeRoadwork.z);
      if (rp.sx >= -14 && rp.sx <= cw + 14 && rp.sy >= -14 && rp.sy <= ch + 14) {
        ctx.save();
        ctx.translate(rp.sx, rp.sy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-6.2, -6.2, 12.4, 12.4);
        ctx.strokeStyle = '#141824';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-6.2, -6.2, 12.4, 12.4);
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = '#141824';
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 0.5);
        ctx.restore();
      }
    }

    // Nearby Rival Ojols, Begals, Ghosts.
    for (const o of params.ojols) {
      const op = toScreen(o.x, o.z);
      if (op.sx < -8 || op.sx > cw + 8 || op.sy < -8 || op.sy > ch + 8) continue;
      ctx.beginPath();
      ctx.arc(op.sx, op.sy, o.racing ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = o.racing ? '#ff9f43' : '#63b8e8';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    for (const b of params.begals) {
      const bp = toScreen(b.x, b.z);
      if (bp.sx < -10 || bp.sx > cw + 10 || bp.sy < -10 || bp.sy > ch + 10) continue;
      ctx.beginPath();
      ctx.arc(bp.sx, bp.sy, b.chasing ? 5.5 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#e04238';
      ctx.fill();
    }
    for (const g of params.ghosts) {
      const gp = toScreen(g.x, g.z);
      if (gp.sx < -10 || gp.sx > cw + 10 || gp.sy < -10 || gp.sy > ch + 10) continue;
      ctx.beginPath();
      ctx.arc(gp.sx, gp.sy, 4.0, 0, Math.PI * 2);
      ctx.fillStyle = '#9cf0ff';
      ctx.fill();
    }

    // --- GOOGLE MAPS ROAD-FOLLOWING GPS ROUTE POLYLINE ---
    let navResult: GpsNavigationResult = {
      guidance: null,
      nextSteerX: null,
      nextSteerZ: null,
      routeMeters: 0,
      waypointCount: 0,
    };

    let navTargetX: number | null = null;
    let navTargetZ: number | null = null;
    let destLabel = '';
    let routeColor = '#3b82f6';
    let routeCoreColor = '#93c5fd';
    let routeTone: GpsGuidanceInfo['tone'] = 'pickup';

    if (params.order) {
      const isPickup = params.order.stage === 'pickup';
      const isOjek = params.order.orderType !== 'package';
      navTargetX = isPickup ? params.order.pickupX : params.order.x;
      navTargetZ = isPickup ? params.order.pickupZ : params.order.z;
      destLabel = isPickup ? `Ambil: ${params.order.pickupName}` : `Antar: ${params.order.spotName}`;
      if (isOjek) {
        routeColor = '#2563eb';
        routeCoreColor = '#60a5fa';
        routeTone = 'ojek';
      } else if (isPickup) {
        routeColor = '#d97706';
        routeCoreColor = '#fbbf24';
        routeTone = 'pickup';
      } else if (params.order.isLate) {
        routeColor = '#dc2626';
        routeCoreColor = '#f87171';
        routeTone = 'late';
      } else {
        routeColor = '#16a34a';
        routeCoreColor = '#4ade80';
        routeTone = 'deliver';
      }
    } else if (params.emergencyCompass) {
      navTargetX = params.emergencyCompass.x;
      navTargetZ = params.emergencyCompass.z;
      destLabel = params.emergencyCompass.label;
      routeColor = params.emergencyCompass.kind === 'fuel' ? '#dc2626' : '#d97706';
      routeCoreColor = params.emergencyCompass.kind === 'fuel' ? '#fca5a5' : '#fde68a';
      routeTone = 'emergency';
    }

    if (navTargetX !== null && navTargetZ !== null) {
      const route = this.computeRoadRoute(params.playerX, params.playerZ, navTargetX, navTargetZ);
      navResult = this.evaluateTurnGuidance(
        route,
        params.playerX,
        params.playerZ,
        params.playerYaw,
        routeTone
      );
      if (navResult.guidance) {
        navResult.guidance.destinationLabel = destLabel;
      }

      const pts = route.map((pt) => toScreen(pt.x, pt.z));
      if (pts.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(pts[0].sx, pts[0].sy);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
        ctx.strokeStyle = '#0c1322';
        ctx.lineWidth = 10.5;
        ctx.stroke();

        ctx.strokeStyle = routeColor;
        ctx.lineWidth = 7.2;
        ctx.stroke();

        ctx.strokeStyle = routeCoreColor;
        ctx.lineWidth = 3.0;
        ctx.setLineDash([7, 9]);
        ctx.lineDashOffset = -(params.elapsed * 32);
        ctx.stroke();
        ctx.restore();
      }

      const destPt = toScreen(navTargetX, navTargetZ);
      const inFrame = destPt.sx >= 10 && destPt.sx <= cw - 10 && destPt.sy >= 10 && destPt.sy <= ch - 10;
      if (inFrame) {
        const pulse = 8 + Math.sin(params.elapsed * 6) * 2.5;
        ctx.beginPath();
        ctx.arc(destPt.sx, destPt.sy, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = routeCoreColor;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.save();
        ctx.translate(destPt.sx, destPt.sy);
        ctx.beginPath();
        ctx.arc(0, -6, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = routeColor;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -6, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
      } else {
        const ang = Math.atan2(destPt.sy - anchorY, destPt.sx - anchorX);
        const edgeX = Math.max(12, Math.min(cw - 12, anchorX + Math.cos(ang) * (cw * 0.44)));
        const edgeY = Math.max(12, Math.min(ch - 12, anchorY + Math.sin(ang) * (ch * 0.44)));
        ctx.save();
        ctx.translate(edgeX, edgeY);
        ctx.rotate(ang);
        ctx.fillStyle = routeCoreColor;
        ctx.strokeStyle = '#0c1322';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-5, -5.5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-5, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    if (params.onFoot) {
      const sp = toScreen(params.scooterX, params.scooterZ);
      ctx.fillStyle = '#e89b3c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sp.sx, sp.sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Crisp Heading-Up Google Maps Cursor: ALWAYS points straight UP so left/right on map matches A/D!
    ctx.save();
    ctx.translate(anchorX, anchorY);

    const grad = ctx.createRadialGradient(0, 0, 2, 0, -16, 28);
    grad.addColorStop(0, 'rgba(96, 165, 250, 0.52)');
    grad.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 28, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(0, -6.4);
    ctx.lineTo(4.6, 4.4);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.6, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Small North ('U') compass puck in top-left corner rotating cleanly to show true North!
    ctx.save();
    ctx.translate(16, 16);
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 237, 224, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.rotate(mapRot);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(3, -1);
    ctx.lineTo(-3, -1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, 7.5);
    ctx.lineTo(3, 1);
    ctx.lineTo(-3, 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    return navResult;
  }

  // Upright Full-City Map Overview rendered inside the clickable Map & Legend modal (M)!
  public renderFullOverview(
    targetCanvas: HTMLCanvasElement,
    params: {
      playerX: number;
      playerZ: number;
      playerYaw: number;
      activeJam: ActiveJamInfo | null;
      activeRoadwork?: ActiveRoadworkInfo | null;
      hotspot?: ActiveHotspotZone | null;
      order: ActiveOrder | null;
      emergencyCompass: EmergencyCompassTarget | null;
    }
  ): void {
    const fctx = targetCanvas.getContext('2d');
    if (!fctx) return;
    const fw = targetCanvas.width;
    const fh = targetCanvas.height;
    fctx.clearRect(0, 0, fw, fh);
    fctx.drawImage(this.baseCanvas, 0, 0, fw, fh);

    const sx = (wx: number) => ((wx + WORLD_HALF) / (GRID_SIZE * TILE_SIZE)) * fw;
    const sy = (wz: number) => ((wz + WORLD_HALF) / (GRID_SIZE * TILE_SIZE)) * fh;

    // District name labels positioned cleanly clear of Kontrakan spawn & icons.
    const labels: [string, number, number][] = [
      ['BUKIT SINAR', 34, 6],
      ['ARTERI MELATI', 13, 38],
      ['ALUN-ALUN', 42, 36],
      ['FLYOVER', 33, 47.5],
      ['BUNDERAN', 31.5, 67.5],
      ['KORIDOR SINAR', 53.5, 52],
      ['GANG RT 04', 81, 41],
      ['PASAR SELATAN', 41, 86],
    ];
    fctx.save();
    fctx.font = '800 11px system-ui, sans-serif';
    fctx.textAlign = 'center';
    fctx.textBaseline = 'middle';
    for (const [txt, gx, gz] of labels) {
      const wp = gridToWorld(gx, gz);
      const px = sx(wp.x);
      const py = sy(wp.z);
      const w = fctx.measureText(txt).width + 10;
      fctx.fillStyle = 'rgba(12, 19, 34, 0.82)';
      fctx.fillRect(px - w * 0.5, py - 8, w, 16);
      fctx.fillStyle = '#f4ede0';
      fctx.fillText(txt, px, py + 0.5);
    }
    fctx.restore();

    if (params.hotspot) {
      const hx = sx(params.hotspot.x);
      const hy = sy(params.hotspot.z);
      const hr = (params.hotspot.radius / (GRID_SIZE * TILE_SIZE)) * fw;
      fctx.save();
      fctx.beginPath();
      fctx.arc(hx, hy, hr, 0, Math.PI * 2);
      fctx.fillStyle = 'rgba(245, 185, 66, 0.22)';
      fctx.fill();
      fctx.strokeStyle = '#f5c147';
      fctx.lineWidth = 2;
      fctx.setLineDash([5, 4]);
      fctx.stroke();
      fctx.setLineDash([]);
      fctx.font = '800 9.5px system-ui, sans-serif';
      fctx.textAlign = 'center';
      fctx.fillStyle = '#fef08a';
      fctx.fillText('ZONA GACOR +25%', hx, Math.max(12, hy - hr - 5));
      fctx.restore();
    }

    if (params.activeJam) {
      fctx.fillStyle = 'rgba(232, 68, 56, 0.45)';
      fctx.fillRect(
        sx(params.activeJam.minX),
        sy(params.activeJam.minZ),
        Math.max(8, sx(params.activeJam.maxX) - sx(params.activeJam.minX)),
        Math.max(8, sy(params.activeJam.maxZ) - sy(params.activeJam.minZ))
      );
    }

    if (params.activeRoadwork) {
      const rx = sx(params.activeRoadwork.x);
      const ry = sy(params.activeRoadwork.z);
      fctx.save();
      fctx.translate(rx, ry);
      fctx.rotate(Math.PI / 4);
      fctx.fillStyle = '#f97316';
      fctx.fillRect(-7, -7, 14, 14);
      fctx.strokeStyle = '#141824';
      fctx.lineWidth = 2;
      fctx.strokeRect(-7, -7, 14, 14);
      fctx.rotate(-Math.PI / 4);
      fctx.fillStyle = '#141824';
      fctx.font = '900 11px system-ui, sans-serif';
      fctx.textAlign = 'center';
      fctx.textBaseline = 'middle';
      fctx.fillText('!', 0, 0.5);
      fctx.restore();
    }

    // Active route polyline on full map.
    if (this.cachedRouteWorld.length >= 2 && (params.order || params.emergencyCompass)) {
      fctx.save();
      fctx.beginPath();
      fctx.moveTo(sx(this.cachedRouteWorld[0].x), sy(this.cachedRouteWorld[0].z));
      for (let i = 1; i < this.cachedRouteWorld.length; i++) {
        fctx.lineTo(sx(this.cachedRouteWorld[i].x), sy(this.cachedRouteWorld[i].z));
      }
      fctx.strokeStyle = params.emergencyCompass?.kind === 'pin' && !params.order ? '#38bdf8' : '#60a5fa';
      fctx.lineWidth = 3.5;
      fctx.stroke();
      fctx.restore();
    }

    // Destination marker for manual GPS pin or emergency compass target.
    if (params.emergencyCompass) {
      const tx = sx(params.emergencyCompass.x);
      const ty = sy(params.emergencyCompass.z);
      const pinCol =
        params.emergencyCompass.kind === 'pin'
          ? '#38bdf8'
          : params.emergencyCompass.kind === 'fuel'
            ? '#ef4444'
            : '#f59e0b';
      fctx.save();
      fctx.beginPath();
      fctx.arc(tx, ty, 10, 0, Math.PI * 2);
      fctx.fillStyle = `${pinCol}44`;
      fctx.fill();
      fctx.strokeStyle = pinCol;
      fctx.lineWidth = 2.4;
      fctx.stroke();
      fctx.beginPath();
      fctx.arc(tx, ty, 4, 0, Math.PI * 2);
      fctx.fillStyle = '#ffffff';
      fctx.fill();
      fctx.restore();
    }

    // Player live marker on full map.
    const px = sx(params.playerX);
    const py = sy(params.playerZ);
    fctx.save();
    fctx.translate(px, py);
    fctx.rotate(-params.playerYaw + Math.PI);
    fctx.beginPath();
    fctx.arc(0, 0, 8, 0, Math.PI * 2);
    fctx.fillStyle = '#ffffff';
    fctx.fill();
    fctx.strokeStyle = '#1d4ed8';
    fctx.lineWidth = 2.2;
    fctx.stroke();
    fctx.fillStyle = '#1d4ed8';
    fctx.beginPath();
    fctx.moveTo(0, -5);
    fctx.lineTo(4, 3.5);
    fctx.lineTo(0, 1.5);
    fctx.lineTo(-4, 3.5);
    fctx.closePath();
    fctx.fill();
    fctx.restore();
  }
}
