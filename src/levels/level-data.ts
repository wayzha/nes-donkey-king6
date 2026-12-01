import { Renderer } from '../engine/renderer';
import { COLORS, SCREEN_WIDTH, SCREEN_HEIGHT } from '../engine/constants';

export interface Platform {
  x: number;
  y: number;
  width: number;
  slope: number;
}

export interface Ladder {
  x: number;
  y: number;
  height: number;
  broken?: boolean;
}

export interface LevelData {
  platforms: Platform[];
  ladders: Ladder[];
  marioStart: { x: number; y: number };
  dkPosition: { x: number; y: number };
  paulinePosition: { x: number; y: number };
  hammerPositions: { x: number; y: number }[];
}

export const LEVEL_1_DATA: LevelData = {
  platforms: [
    { x: 0, y: 152, width: 240, slope: 0 },

    { x: 16, y: 128, width: 208, slope: -0.04 },

    { x: 16, y: 104, width: 208, slope: 0.04 },

    { x: 16, y: 80, width: 208, slope: -0.04 },

    { x: 16, y: 56, width: 208, slope: 0.04 },

    { x: 40, y: 32, width: 160, slope: 0 },

    { x: 56, y: 20, width: 80, slope: 0 },
  ],
  ladders: [
    { x: 100, y: 128, height: 24 },
    { x: 180, y: 128, height: 24 },

    { x: 60, y: 104, height: 24 },
    { x: 140, y: 104, height: 24 },

    { x: 100, y: 80, height: 24 },
    { x: 200, y: 80, height: 24 },

    { x: 60, y: 56, height: 24 },
    { x: 160, y: 56, height: 24 },

    { x: 120, y: 32, height: 24 },

    { x: 90, y: 20, height: 12 },
  ],
  marioStart: { x: 32, y: 136 },
  dkPosition: { x: 32, y: 16 },
  paulinePosition: { x: 112, y: 8 },
  hammerPositions: [
    { x: 24, y: 72 },
    { x: 200, y: 120 },
  ],
};

export function getPlatformYAtX(platform: Platform, x: number): number {
  return platform.y + (x - platform.x) * platform.slope;
}

export function isOnPlatform(platforms: Platform[], x: number, y: number, width: number): Platform | null {
  for (const p of platforms) {
    if (x + width > p.x && x < p.x + p.width) {
      const py = getPlatformYAtX(p, x + width / 2);
      if (Math.abs(y - py) < 4) {
        return p;
      }
    }
  }
  return null;
}

export function isOnLadder(ladders: Ladder[], x: number, y: number, width: number): Ladder | null {
  const cx = x + width / 2;
  for (const l of ladders) {
    if (Math.abs(cx - (l.x + 4)) < 8 && y >= l.y && y <= l.y + l.height) {
      return l;
    }
  }
  return null;
}

export function renderLevel(renderer: Renderer, level: LevelData): void {
  for (const p of level.platforms) {
    for (let x = p.x; x < p.x + p.width; x++) {
      const y = Math.floor(getPlatformYAtX(p, x));
      const stripe = (x % 4) < 2;
      renderer.fillRect(x, y, 1, 1, stripe ? COLORS.GIRDER : COLORS.GIRDER_DARK);
      renderer.fillRect(x, y + 1, 1, 1, stripe ? COLORS.GIRDER_DARK : COLORS.GIRDER);
      renderer.fillRect(x, y + 2, 1, 1, stripe ? COLORS.GIRDER : COLORS.GIRDER_DARK);
      renderer.fillRect(x, y + 3, 1, 1, stripe ? COLORS.GIRDER_DARK : COLORS.GIRDER);
    }
  }

  for (const l of level.ladders) {
    renderer.fillRect(l.x, l.y, 2, l.height, COLORS.LADDER);
    renderer.fillRect(l.x + 6, l.y, 2, l.height, COLORS.LADDER);
    for (let ry = 0; ry < l.height; ry += 4) {
      renderer.fillRect(l.x, l.y + ry, 8, 1, COLORS.LADDER);
    }
  }
}
