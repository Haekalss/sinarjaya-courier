import { describe, expect, it, vi } from 'vitest';
import type { ActiveOrder, FlyoverGeometrySpec } from '../../types';
import { GRID_SIZE } from '../constants';
import { BandungMinimap } from '../minimap';
import { gridToWorld, type TileKind } from '../worldMap';

function makeMockCanvas(): HTMLCanvasElement {
  const noop = () => undefined;
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    lineCap: 'round',
    lineJoin: 'round',
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    fillText: noop,
    setLineDash: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    drawImage: noop,
    clip: noop,
    rect: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
    createLinearGradient: () => ({ addColorStop: noop }),
  };
  return {
    width: 224,
    height: 224,
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;
}

describe('BandungMinimap A* road navigation', () => {
  it('routes strictly along paved L-shaped road and reports turn-by-turn guidance', () => {
    const origDoc = globalThis.document;
    vi.stubGlobal('document', { createElement: () => makeMockCanvas() });

    try {
      const grid: TileKind[][] = Array.from({ length: GRID_SIZE }, () =>
        Array.from({ length: GRID_SIZE }, () => 'grass' as TileKind)
      );
      // Build an L-shaped paved street: North along gx=40 (gz 50->30), then West along gz=30 (gx 40->24).
      for (let gz = 30; gz <= 50; gz++) grid[gz][40] = 'asphalt';
      for (let gx = 24; gx <= 40; gx++) grid[30][gx] = 'asphalt';

      const flyover: FlyoverGeometrySpec = {
        rampWestMinX: -30,
        deckMinX: -20,
        deckMaxX: 10,
        rampEastMaxX: 20,
        minZ: -2,
        maxZ: 2,
        deckHeight: 4,
      };

      const mm = new BandungMinimap(makeMockCanvas(), grid, [], [], flyover, []);
      const start = gridToWorld(40, 48);
      const goal = gridToWorld(25, 30);

      const order: ActiveOrder = {
        id: 1,
        orderType: 'package',
        stage: 'deliver',
        pickupSpotId: 'p1',
        pickupName: 'Start',
        pickupZone: 'pusat',
        pickupX: start.x,
        pickupZ: start.z,
        spotId: 'd1',
        spotName: 'Tujuan Uji',
        zone: 'pusat',
        x: goal.x,
        z: goal.z,
        customerName: 'Teh Nisa',
        merchantName: 'Warung',
        itemLabel: 'Paket',
        packageType: 'reguler',
        timeLeft: 40,
        maxTime: 40,
        isLate: false,
        isContested: false,
        rivalName: null,
        integrity: 99,
        maxIntegrity: 99,
        baseReward: 15000,
        fastTip: 5000,
        nightBonus: 0,
        rainSurge: false,
        weekendMultiplier: 1,
        passengerBoarded: false,
      };

      const res = mm.render({
        playerX: start.x,
        playerZ: start.z,
        playerYaw: Math.PI, // Facing North (-Z) along gx=40
        scooterX: start.x,
        scooterZ: start.z,
        onFoot: false,
        order,
        emergencyCompass: null,
        spbuBusy: false,
        floodRect: { minX: -999, maxX: -998, minZ: -999, maxZ: -998 },
        floodDepth: 0,
        activeJam: null,
        trafficLights: [],
        ojols: [],
        begals: [],
        ghosts: [],
        elapsed: 1,
      });

      expect(res.guidance).not.toBeNull();
      expect(res.routeMeters).toBeGreaterThan(20);
      expect(res.waypointCount).toBeGreaterThanOrEqual(2);
      // Following L-road North then West should steer northward first (lower Z than start).
      expect(res.nextSteerZ).not.toBeNull();
      expect(res.nextSteerZ!).toBeLessThan(start.z);
    } finally {
      vi.stubGlobal('document', origDoc);
    }
  });
});
