import { Renderer } from '../engine/renderer';
import { SCREEN_WIDTH } from '../engine/constants';
import { LevelData, Platform, Ladder, getPlatformYAtX } from './level-data';

export interface Conveyor {
  x: number;
  y: number;
  width: number;
  direction: 1 | -1;
  speed: number;
}

export interface CementPie {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onConveyor: boolean;
  width: number;
  height: number;
}

export interface Level2Data extends LevelData {
  conveyors: Conveyor[];
}

export const LEVEL_2_DATA: Level2Data = {
  platforms: [
    { x: 0, y: 152, width: 240, slope: 0 },
    { x: 16, y: 124, width: 208, slope: 0 },
    { x: 16, y: 96, width: 208, slope: 0 },
    { x: 16, y: 68, width: 208, slope: 0 },
    { x: 32, y: 40, width: 176, slope: 0 },
    { x: 56, y: 20, width: 80, slope: 0 },
  ],
  conveyors: [
    { x: 16, y: 120, width: 208, direction: 1, speed: 0.5 },
    { x: 16, y: 92, width: 208, direction: -1, speed: 0.5 },
    { x: 16, y: 64, width: 208, direction: 1, speed: 0.5 },
  ],
  ladders: [
    { x: 40, y: 124, height: 28 },
    { x: 190, y: 124, height: 28 },
    { x: 100, y: 96, height: 28 },
    { x: 160, y: 96, height: 28 },
    { x: 60, y: 68, height: 28 },
    { x: 120, y: 68, height: 28 },
    { x: 100, y: 40, height: 28 },
    { x: 90, y: 20, height: 20 },
  ],
  marioStart: { x: 32, y: 136 },
  dkPosition: { x: 32, y: 16 },
  paulinePosition: { x: 112, y: 8 },
  hammerPositions: [{ x: 24, y: 60 }],
};

export function renderConveyors(renderer: Renderer, conveyors: Conveyor[], frame: number): void {
  for (const c of conveyors) {
    const offset = Math.floor(frame * c.speed * c.direction) % 8;
    for (let x = c.x; x < c.x + c.width; x++) {
      const pattern = ((x + offset) % 8) < 4;
      const [cr, cg, cb] = pattern ? [82, 74, 255] : [33, 33, 214];
      renderer.fillRect(x, c.y, 1, 2, cr, cg, cb);
    }
    for (let ax = c.x + 10; ax < c.x + c.width - 10; ax += 30) {
      renderer.fillRect(ax, c.y - 1, 4, 1, 255, 255, 255);
    }
  }
}

export function spawnCementPie(conveyors: Conveyor[]): CementPie | null {
  if (conveyors.length === 0) return null;
  const c = conveyors[Math.floor(Math.random() * conveyors.length)];
  return {
    x: c.direction > 0 ? c.x : c.x + c.width - 8,
    y: c.y - 8,
    vx: c.direction * c.speed * 2,
    vy: 0,
    onConveyor: true,
    width: 8,
    height: 8,
  };
}

export function updateCementPie(pie: CementPie, conveyors: Conveyor[]): boolean {
  pie.x += pie.vx;
  if (pie.x < -10 || pie.x > SCREEN_WIDTH + 10) return false;
  const conv = getConveyorAt(conveyors, pie.x + pie.width / 2, pie.y + pie.height);
  if (conv) {
    pie.vx = conv.direction * conv.speed * 2;
  }
  return true;
}

export function renderCementPie(renderer: Renderer, pie: CementPie): void {
  renderer.fillRect(pie.x, pie.y, pie.width, pie.height, 82, 74, 255);
  renderer.fillRect(pie.x + 1, pie.y + 1, pie.width - 2, pie.height - 2, 33, 33, 214);
}

export function getConveyorAt(conveyors: Conveyor[], x: number, y: number): Conveyor | null {
  for (const c of conveyors) {
    if (x >= c.x && x <= c.x + c.width && Math.abs(y - c.y) < 6) {
      return c;
    }
  }
  return null;
}
