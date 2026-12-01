import { type SpriteFrame } from '../engine/tile-engine';

// NES 2×2 tile layout: TL at (0,0), TR at (8,0), BL at (0,8), BR at (8,8)

function frame2x2(tl: number, bl: number, tr: number, br: number, palette: number): SpriteFrame {
  return {
    tiles: [
      { tileIndex: tl, offsetX: 0, offsetY: 0 },
      { tileIndex: tr, offsetX: 8, offsetY: 0 },
      { tileIndex: bl, offsetX: 0, offsetY: 8 },
      { tileIndex: br, offsetX: 8, offsetY: 8 },
    ],
    palette, width: 16, height: 16,
  };
}

// CHR 0x00-0x0B: Mario walking poses (OBJ pal0)
export const MARIO_STAND_R = frame2x2(0x00, 0x01, 0x02, 0x03, 0);
export const MARIO_WALK1_R = frame2x2(0x04, 0x05, 0x06, 0x07, 0);
export const MARIO_WALK2_R = frame2x2(0x08, 0x09, 0x0A, 0x0B, 0);
export const MARIO_JUMP_R = frame2x2(0x2C, 0x2D, 0x2E, 0x2F, 0);
export const MARIO_CLIMB1 = frame2x2(0x68, 0x69, 0x6A, 0x6B, 0);
export const MARIO_CLIMB2 = frame2x2(0x6C, 0x6D, 0x6E, 0x6F, 0);
export const MARIO_HAMMER1 = frame2x2(0x70, 0x71, 0x72, 0x73, 0);
export const MARIO_HAMMER2 = frame2x2(0x74, 0x75, 0x76, 0x77, 0);
export const MARIO_DEATH = frame2x2(0x24, 0x25, 0x26, 0x27, 0);

export function getMarioWalkFrame(tick: number): SpriteFrame {
  const f = Math.floor(tick / 8) % 3;
  return [MARIO_STAND_R, MARIO_WALK1_R, MARIO_WALK2_R][f];
}

export function getMarioClimbFrame(tick: number): SpriteFrame {
  return (Math.floor(tick / 8) % 2 === 0) ? MARIO_CLIMB1 : MARIO_CLIMB2;
}

// CHR 0x44-0x53: DK (OBJ pal3), 4×4 tiles = 32×32px
function frameDK(baseTiles: number[]): SpriteFrame {
  const tiles = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const idx = row * 4 + col;
      if (idx < baseTiles.length) {
        tiles.push({ tileIndex: baseTiles[idx], offsetX: col * 8, offsetY: row * 8 });
      }
    }
  }
  return { tiles, palette: 3, width: 32, height: 32 };
}

export const DK_STAND = frameDK([
  0x44, 0x46, 0x48, 0x4A,
  0x45, 0x47, 0x49, 0x4B,
  0x4C, 0x4E, 0x50, 0x52,
  0x4D, 0x4F, 0x51, 0x53,
]);

export const DK_CHEST1 = frameDK([
  0x44, 0x46, 0x48, 0x4A,
  0x45, 0x47, 0x49, 0x4B,
  0x50, 0x52, 0x4C, 0x4E,
  0x51, 0x53, 0x4D, 0x4F,
]);

export const DK_CHEST2 = frameDK([
  0x48, 0x4A, 0x44, 0x46,
  0x49, 0x4B, 0x45, 0x47,
  0x4C, 0x4E, 0x50, 0x52,
  0x4D, 0x4F, 0x51, 0x53,
]);

export function getDKFrame(tick: number): SpriteFrame {
  const f = Math.floor(tick / 20) % 3;
  return [DK_STAND, DK_CHEST1, DK_CHEST2][f];
}

// CHR 0x80-0x8F: Barrel rotation (OBJ pal2)
export const BARREL_FRAME1 = frame2x2(0x80, 0x81, 0x82, 0x83, 2);
export const BARREL_FRAME2 = frame2x2(0x84, 0x85, 0x86, 0x87, 2);
export const BARREL_FRAME3 = frame2x2(0x88, 0x89, 0x8A, 0x8B, 2);
export const BARREL_FRAME4 = frame2x2(0x8C, 0x8D, 0x8E, 0x8F, 2);

export function getBarrelFrame(tick: number): SpriteFrame {
  const f = Math.floor(tick / 4) % 4;
  return [BARREL_FRAME1, BARREL_FRAME2, BARREL_FRAME3, BARREL_FRAME4][f];
}

// CHR 0x90-0x97: Fireball (OBJ pal3)
export const FIREBALL_FRAME1 = frame2x2(0x90, 0x91, 0x92, 0x93, 3);
export const FIREBALL_FRAME2 = frame2x2(0x94, 0x95, 0x96, 0x97, 3);

export function getFireballFrame(tick: number): SpriteFrame {
  return (Math.floor(tick / 6) % 2 === 0) ? FIREBALL_FRAME1 : FIREBALL_FRAME2;
}

// CHR 0x98-0x9F: Pauline (OBJ pal1), 2×3 = 16×24px
export const PAULINE: SpriteFrame = {
  tiles: [
    { tileIndex: 0x98, offsetX: 0, offsetY: 0 },
    { tileIndex: 0x9A, offsetX: 8, offsetY: 0 },
    { tileIndex: 0x99, offsetX: 0, offsetY: 8 },
    { tileIndex: 0x9B, offsetX: 8, offsetY: 8 },
    { tileIndex: 0x9C, offsetX: 0, offsetY: 16 },
    { tileIndex: 0x9E, offsetX: 8, offsetY: 16 },
  ],
  palette: 1, width: 16, height: 24,
};

export const HAMMER: SpriteFrame = {
  tiles: [
    { tileIndex: 0xA2, offsetX: 0, offsetY: 0 },
  ],
  palette: 2, width: 8, height: 8,
};

export const OIL_DRUM: SpriteFrame = {
  tiles: [
    { tileIndex: 0xA0, offsetX: 0, offsetY: 0 },
    { tileIndex: 0xA1, offsetX: 0, offsetY: 8 },
  ],
  palette: 2, width: 8, height: 16,
};
