import { Renderer } from '../engine/renderer';
import { COLORS } from '../engine/constants';
import { LevelData } from './level-data';

export interface Rivet {
  x: number;
  y: number;
  removed: boolean;
}

export interface Level4Data extends LevelData {
  rivets: Rivet[];
}

export const LEVEL_4_DATA: Level4Data = {
  platforms: [
    { x: 0, y: 152, width: 240, slope: 0 },
    { x: 16, y: 124, width: 208, slope: 0 },
    { x: 16, y: 96, width: 208, slope: 0 },
    { x: 16, y: 68, width: 208, slope: 0 },
    { x: 40, y: 40, width: 160, slope: 0 },
    { x: 56, y: 20, width: 80, slope: 0 },
  ],
  rivets: [
    { x: 20, y: 124, removed: false },
    { x: 216, y: 124, removed: false },
    { x: 20, y: 96, removed: false },
    { x: 216, y: 96, removed: false },
    { x: 20, y: 68, removed: false },
    { x: 216, y: 68, removed: false },
    { x: 44, y: 40, removed: false },
    { x: 192, y: 40, removed: false },
  ],
  ladders: [
    { x: 60, y: 124, height: 28 },
    { x: 170, y: 124, height: 28 },
    { x: 100, y: 96, height: 28 },
    { x: 140, y: 96, height: 28 },
    { x: 60, y: 68, height: 28 },
    { x: 170, y: 68, height: 28 },
    { x: 100, y: 40, height: 28 },
    { x: 90, y: 20, height: 20 },
  ],
  marioStart: { x: 32, y: 136 },
  dkPosition: { x: 32, y: 16 },
  paulinePosition: { x: 112, y: 8 },
  hammerPositions: [
    { x: 24, y: 60 },
    { x: 200, y: 116 },
  ],
};

export function renderRivets(renderer: Renderer, rivets: Rivet[]): void {
  for (const r of rivets) {
    if (!r.removed) {
      renderer.fillRect(r.x, r.y - 2, 4, 4, COLORS.YELLOW);
      renderer.fillRect(r.x + 1, r.y - 1, 2, 2, COLORS.RED);
    }
  }
}

export function checkRivetRemoval(rivets: Rivet[], x: number, y: number, width: number): boolean {
  let removed = false;
  for (const r of rivets) {
    if (!r.removed && Math.abs(x + width / 2 - r.x - 2) < 10 && Math.abs(y - r.y) < 8) {
      r.removed = true;
      removed = true;
    }
  }
  return removed;
}

export function allRivetsRemoved(rivets: Rivet[]): boolean {
  return rivets.every(r => r.removed);
}
