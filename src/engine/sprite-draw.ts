// 1:1 translation of SpriteDrawingEngine_F096 from dk_annotated.asm
// This is the core OAM writing engine used by ALL entity drawing in the game.
//
// NES OAM layout: 64 entries × 4 bytes = 256 bytes at $0200
//   byte 0 = Y position
//   byte 1 = Tile index
//   byte 2 = Properties (palette, flip, priority)
//   byte 3 = X position
//
// The sprite drawing engine writes multiple OAM entries for multi-tile sprites.
// Tiles are arranged in COLUMN-MAJOR order:
//   For a 2×2 sprite (cols=2, rows=2), OAM slots are filled:
//     slot+0 = col0,row0 (top-left)      tile+0
//     slot+1 = col0,row1 (bottom-left)    tile+1
//     slot+2 = col1,row0 (top-right)      tile+2
//     slot+3 = col1,row1 (bottom-right)   tile+3

import type { GameState } from '../game/state';
import { OAMProp_XFlip, OAMProp_YFlip } from '../data/constants';

/**
 * Draw mode 0: update tiles and positions, no flip.
 * Corresponds to SpriteDrawingEngine_UpdateTilesNoFlip_F11E +
 *               SpriteDrawingEngine_UpdateTilePositions_F139
 */
export function spriteDrawNoFlip(
  s: GameState,
  oamSlot: number,
  tileBase: number,
  x: number,
  y: number,
  rows: number,
  cols: number
): void {
  const total = rows * cols;

  // UpdateTilesNoFlip: set tile indices and clear flip bits
  let tile = tileBase;
  for (let i = 0; i < total; i++) {
    const idx = oamSlot + i;
    s.oamTile[idx] = tile & 0xFF;
    s.oamProp[idx] = s.oamProp[idx] & ~(OAMProp_XFlip | OAMProp_YFlip);
    tile++;
  }

  // UpdateTilePositions: column-major layout
  let slotIdx = 0;
  let curX = x;
  for (let c = 0; c < cols; c++) {
    let curY = y;
    for (let r = 0; r < rows; r++) {
      const idx = oamSlot + slotIdx;
      s.oamY[idx] = curY & 0xFF;
      s.oamX[idx] = curX & 0xFF;
      curY = (curY + 8) & 0xFF;
      slotIdx++;
    }
    curX = (curX + 8) & 0xFF;
  }
}

/**
 * Draw mode 1: update tiles and positions, X-flipped.
 * Corresponds to SpriteDrawingEngine_UpdateTilesXFlip_F161 +
 *               SpriteDrawingEngine_UpdateTilePositions_F139
 *
 * X-flip reverses column order while keeping tile numbering the same:
 *   For 2×2: OAM slot 0,1 get tiles from LAST column, slot 2,3 from FIRST column
 *   Each tile also gets OAMProp_XFlip set.
 */
export function spriteDrawXFlip(
  s: GameState,
  oamSlot: number,
  tileBase: number,
  x: number,
  y: number,
  rows: number,
  cols: number
): void {
  const total = rows * cols;

  // UpdateTilesXFlip: reverse column order, set XFlip bit
  let oamOffset = 0;
  let tileOffset = total - rows; // start from last column's first tile
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const idx = oamSlot + oamOffset;
      s.oamTile[idx] = (tileBase + tileOffset + r) & 0xFF;
      s.oamProp[idx] = (s.oamProp[idx] & ~(OAMProp_XFlip | OAMProp_YFlip)) | OAMProp_XFlip;
      oamOffset++;
    }
    tileOffset -= rows; // move to previous column
  }

  // UpdateTilePositions: same as no-flip (positions are NOT reversed)
  let slotIdx = 0;
  let curX = x;
  for (let c = 0; c < cols; c++) {
    let curY = y;
    for (let r = 0; r < rows; r++) {
      const idx = oamSlot + slotIdx;
      s.oamY[idx] = curY & 0xFF;
      s.oamX[idx] = curX & 0xFF;
      curY = (curY + 8) & 0xFF;
      slotIdx++;
    }
    curX = (curX + 8) & 0xFF;
  }
}

/**
 * Draw mode $04: init sprite tiles (keep hidden, store props).
 * Corresponds to CODE_F10A.
 * Sets all OAM Y to $FF (offscreen) and stores prop value.
 */
export function spriteInit(
  s: GameState,
  oamSlot: number,
  numTiles: number,
  prop: number
): void {
  for (let i = 0; i < numTiles; i++) {
    const idx = oamSlot + i;
    s.oamY[idx] = 0xFF;
    s.oamProp[idx] = prop;
  }
}

/**
 * Draw mode $0F / other: erase tiles (move offscreen).
 * Corresponds to SpriteDrawingEngine_RemoveTiles_F195.
 */
export function spriteErase(
  s: GameState,
  oamSlot: number,
  numTiles: number
): void {
  for (let i = 0; i < numTiles; i++) {
    s.oamY[oamSlot + i] = 0xFF;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// High-level draw functions matching the ASM entry points
// ─────────────────────────────────────────────────────────────────────────────

/** CODE_F070: Draw Jumpman with tile, using direction_horz for flip.
 *  Also calls JumpmanPosToScratch (gets X/Y from OAM[0]). */
export function drawEntity16x16(
  s: GameState,
  oamSlot: number,
  tileBase: number,
  x: number,
  y: number,
  flipped: boolean
): void {
  if (flipped) {
    spriteDrawXFlip(s, oamSlot, tileBase, x, y, 2, 2);
  } else {
    spriteDrawNoFlip(s, oamSlot, tileBase, x, y, 2, 2);
  }
}

/** Generic draw for any rows×cols sprite. */
export function drawEntitySprite(
  s: GameState,
  oamSlot: number,
  tileBase: number,
  x: number,
  y: number,
  rows: number,
  cols: number,
  flipped: boolean
): void {
  if (flipped) {
    spriteDrawXFlip(s, oamSlot, tileBase, x, y, rows, cols);
  } else {
    spriteDrawNoFlip(s, oamSlot, tileBase, x, y, rows, cols);
  }
}

/**
 * Process entity init entries from EntityInitByPhase.
 * Mirrors InitEntities_CCC1 → SpriteDrawingEngine_F096.
 *
 * Each entry has:
 *   x, y, tile (also used as OAM prop in init mode), rowsCols, oamSlot (byte offset), drawMode
 *
 * drawMode values:
 *   0x04 = init (hide sprites, set OAM prop) — CODE_F10A
 *   0x00 = draw no flip
 *   0x01 = draw X-flip
 *   other = erase (move offscreen)
 */
export function processEntityInit(
  s: GameState,
  entries: { x: number; y: number; tile: number; rowsCols: number; oamSlot: number; drawMode: number }[]
): void {
  for (const e of entries) {
    const slotIndex = e.oamSlot >> 2; // byte offset → slot index

    if (e.drawMode === 0x04) {
      // Init mode: GFXSize = raw tile count, tile byte = OAM prop
      const count = e.rowsCols;
      const prop = e.tile;
      for (let i = 0; i < count; i++) {
        s.oamY[slotIndex + i] = 0xFF;
        s.oamProp[slotIndex + i] = prop;
      }
    } else {
      const cols = e.rowsCols & 0x0F;
      const rows = (e.rowsCols >> 4) & 0x0F;

      if (e.drawMode === 0x00) {
        spriteDrawNoFlip(s, slotIndex, e.tile, e.x, e.y, rows, cols);
      } else if (e.drawMode === 0x01) {
        spriteDrawXFlip(s, slotIndex, e.tile, e.x, e.y, rows, cols);
      } else {
        // Erase
        const total = rows * cols;
        spriteErase(s, slotIndex, total);
      }
    }
  }
}
