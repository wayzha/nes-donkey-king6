import { Renderer } from '../engine/renderer';
import { COLORS, SCREEN_WIDTH } from '../engine/constants';
import { LevelData } from './level-data';

export interface Elevator {
  x: number;
  yMin: number;
  yMax: number;
  y: number;
  width: number;
  speed: number;
  direction: 1 | -1;
}

export interface Level3Data extends LevelData {
  elevators: Elevator[];
}

export const LEVEL_3_DATA: Level3Data = {
  platforms: [
    { x: 0, y: 152, width: 240, slope: 0 },
    { x: 16, y: 120, width: 80, slope: 0 },
    { x: 144, y: 120, width: 80, slope: 0 },
    { x: 16, y: 88, width: 80, slope: 0 },
    { x: 144, y: 88, width: 80, slope: 0 },
    { x: 16, y: 56, width: 80, slope: 0 },
    { x: 144, y: 56, width: 80, slope: 0 },
    { x: 56, y: 28, width: 128, slope: 0 },
    { x: 72, y: 16, width: 64, slope: 0 },
  ],
  elevators: [
    { x: 104, yMin: 32, yMax: 148, y: 60, width: 16, speed: 0.8, direction: -1 },
    { x: 128, yMin: 32, yMax: 148, y: 120, width: 16, speed: 0.8, direction: 1 },
  ],
  ladders: [
    { x: 60, y: 120, height: 32 },
    { x: 190, y: 120, height: 32 },
    { x: 30, y: 88, height: 32 },
    { x: 170, y: 88, height: 32 },
    { x: 60, y: 56, height: 32 },
    { x: 190, y: 56, height: 32 },
    { x: 100, y: 16, height: 12 },
  ],
  marioStart: { x: 32, y: 136 },
  dkPosition: { x: 40, y: 12 },
  paulinePosition: { x: 112, y: 4 },
  hammerPositions: [{ x: 20, y: 48 }],
};

export function updateElevators(elevators: Elevator[]): void {
  for (const e of elevators) {
    e.y += e.speed * e.direction;
    if (e.y <= e.yMin) { e.y = e.yMax; }
    if (e.y >= e.yMax) { e.y = e.yMin; }
  }
}

export function renderElevators(renderer: Renderer, elevators: Elevator[]): void {
  for (const e of elevators) {
    renderer.fillRect(e.x, e.y, e.width, 4, COLORS.WHITE);
    renderer.fillRect(e.x + 2, e.y + 1, e.width - 4, 2, COLORS.BLUE);
  }
}

export function isOnElevator(elevators: Elevator[], x: number, y: number, width: number): Elevator | null {
  for (const e of elevators) {
    if (x + width > e.x && x < e.x + e.width && Math.abs(y - e.y) < 4) {
      return e;
    }
  }
  return null;
}
