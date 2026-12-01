import { Renderer } from '../engine/renderer';
import { SCREEN_WIDTH, SCREEN_HEIGHT, TILE_SIZE } from '../engine/constants';
import { BG_PALETTES, type Palette } from '../engine/tile-engine';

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

    { x: 40, y: 36, width: 160, slope: 0 },
  ],
  ladders: [
    { x: 200, y: 128, height: 24 },
    { x: 56, y: 104, height: 24 },
    { x: 120, y: 104, height: 24, broken: true },
    { x: 176, y: 80, height: 24 },
    { x: 56, y: 56, height: 24 },
    { x: 136, y: 56, height: 24 },
    { x: 72, y: 36, height: 20 },
    { x: 200, y: 56, height: 24 },
    { x: 40, y: 128, height: 24 },
    { x: 136, y: 128, height: 24 },
    { x: 100, y: 80, height: 24 },
    { x: 40, y: 80, height: 24, broken: true },
  ],
  marioStart: { x: 24, y: 136 },
  dkPosition: { x: 24, y: 8 },
  paulinePosition: { x: 112, y: 12 },
  hammerPositions: [
    { x: 24, y: 80 },
    { x: 200, y: 56 },
  ],
};

// CHR PT1 girder tile index and ladder tile index (from reverse analysis)
const GIRDER_TILE = 0x14C;
const LADDER_TILE_L = 0x16A;
const LADDER_TILE_R = 0x16B;

const GIRDER_PALETTE: Palette = [[0,0,0], [16,239,255], [255,222,181], [82,74,255]];
const LADDER_PALETTE: Palette = [[0,0,0], [255,255,0], [255,255,0], [255,255,0]];

export function getPlatformYAtX(platform: Platform, x: number): number {
  return platform.y + (x - platform.x) * platform.slope;
}

export function isOnPlatform(
  platforms: Platform[],
  x: number,
  y: number,
  width: number,
): Platform | null {
  for (const p of platforms) {
    const platY = getPlatformYAtX(p, x + width / 2);
    if (y >= platY - 2 && y <= platY + 6 &&
        x + width > p.x && x < p.x + p.width) {
      return p;
    }
  }
  return null;
}

export function isOnLadder(
  ladders: Ladder[],
  x: number,
  y: number,
  width: number,
): Ladder | null {
  for (const l of ladders) {
    if (l.broken) continue;
    if (x + width > l.x && x < l.x + 16 &&
        y >= l.y && y <= l.y + l.height + 8) {
      return l;
    }
  }
  return null;
}

export function drawGirder(renderer: Renderer, platform: Platform): void {
  const tilesWide = Math.ceil(platform.width / TILE_SIZE);
  for (let i = 0; i < tilesWide; i++) {
    const tx = platform.x + i * TILE_SIZE;
    const ty = Math.round(getPlatformYAtX(platform, tx + 4));
    renderer.drawTile(GIRDER_TILE, GIRDER_PALETTE, tx, ty, false, false, false);
  }
}

export function drawLadder(renderer: Renderer, ladder: Ladder): void {
  const tilesHigh = Math.ceil(ladder.height / TILE_SIZE);
  for (let i = 0; i < tilesHigh; i++) {
    const ty = ladder.y + i * TILE_SIZE;
    renderer.drawTile(LADDER_TILE_L, LADDER_PALETTE, ladder.x, ty, false, false, false);
    renderer.drawTile(LADDER_TILE_R, LADDER_PALETTE, ladder.x + TILE_SIZE, ty, false, false, false);
  }
}

export function drawLevel(renderer: Renderer, data: LevelData): void {
  for (const p of data.platforms) {
    drawGirder(renderer, p);
  }
  for (const l of data.ladders) {
    if (!l.broken) {
      drawLadder(renderer, l);
    }
  }
}
