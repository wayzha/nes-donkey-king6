// flame-enemies.ts
// Flame enemy AI — 1:1 translation of NES Donkey Kong ASM routines.
//
// Source: reverse/dk_annotated.asm
//   CODE_E1E5  / LOOP_E1E9      → handleFlameSpawning   (outer per-frame loop)
//   CODE_E250  / CODE_E254      → handleFlameEnemies     (per-enemy state dispatcher)
//   HandleFlameEnemy_State_AnimateInPlace_E2F9
//   HandleFlameEnemy_State_MoveHorz_E368
//   HandleFlameEnemy_State_Ladder_E41B
//   HandleFlameEnemy_State_Spawn_E538
//   FlameEnemyTiming_E806
//   CODE_E2B6  (RNG movement decision)
//   CODE_E5E8  (elevation point check, 25M)
//   CODE_E6A5  (platform edge / elevation dispatcher)
//   CODE_E626  (25M ladder entry check)
//   CODE_E7A3  (non-25M ladder destination setup)
//   CODE_E770  (100M bolt-gap check)
//
// KNOWN STATE.TS LIMITATIONS (non-breaking; noted for future fix):
//   • flameEnemyDontFollowFlag  — should be Uint8Array(4) but is a single number.
//     All four enemies share one flag; chasing fidelity is reduced to global.
//   • flameEnemyLadderEndYPos   — should be Uint8Array(4) but is a single number.
//     Only the most-recently written enemy's end-Y is preserved.
//
// All coordinate arithmetic is 8-bit unsigned (wraps at 256).

import { GameState } from './state';
import {
  Phase_25M,
  Phase_100M,
  Phase_75M,
  FlameEnemy_GFXFrame_Frame1,
  FlameEnemy_GFXFrame_Frame2,
  FlameEnemy100M_GFXFrame_Frame1,
  FlameEnemy100M_GFXFrame_Frame2,
  FlameEnemy_State_AnimateInPlace,
  FlameEnemy_State_MoveRight,
  FlameEnemy_State_MoveLeft,
  FlameEnemy_State_LadderUp,
  FlameEnemy_State_LadderDown,
  FlameEnemy_State_SpawnINIT,
  FlameEnemy_State_SpawnFromOil,
  FlameEnemy_State_GFXShiftUp,
  FlameEnemy_State_GFXShiftDown,
  FlameEnemy_State_NoGFXShift,
  OAMProp_XFlip,
  MAX_FLAME_ENEMIES,
  Flame_OAM_Slot,
  Flame_XPos,
  Flame_YPos,
  Flame_GFXFrame_Frame1,
  Flame_GFXFrame_Frame2,
  Time_ForFlameAnim,
} from '../data/constants';
import {
  BitValueTable,
  MaxFlameEnemiesPerPhase,
  Phase25M_FlameLadderFrequency,
  Phase100M_FlameLadderFrequency,
  PlatformYPositionsByPhase,
  Phase25M_FlameEdges_Platform2,
  Phase25M_FlameEdges_Platform1,
  Phase75M_FlameEdges,
  Phase100M_GapEdgeCollision,
  Phase100M_GapEdgeX,
  Phase25M_ShiftXPositions,
  Phase75M_FlameEnemyLadderIndexes,
  Phase75M_FlameEnemyLadderData,
  Phase100M_FlameEnemyLadderIndexes,
  Phase100M_FlameEnemyLadderData,
  Phase100M_FlameEnemySpawnPositions,
  Phase100M_FlameSpawnTimers,
} from '../data/level-tables';

// DATA_C79A / DATA_C79C  — 25M slope Y-adjustments indexed by move direction (0=right,1=left).
// DATA_C79A: move up when right / move down when left (platform slopes inward)
// DATA_C79C: move down when right / move up when left (platform slopes outward)
const SLOPE_ADJ_A: readonly number[] = [0xFF, 0x01]; // 0xFF = -1 as uint8
const SLOPE_ADJ_B: readonly number[] = [0x01, 0xFF];

// DATA_C3F2  — base platform edge X for 100M (bottom platform, indexed by direction)
// Part of the Phase75M_FlameEdges flat data at index [4].
const PHASE100M_BASE_EDGE_X: readonly number[] = Phase75M_FlameEdges[4]; // [0xED, 0x03]

// Timing pattern used by animate-in-place and move-horizontal: run every other frame.
// 0b01010101 = bits 0,2,4,6 set → run on counter frames 0,2,4,6 (8 out of 16)
const TIMING_EVERY_OTHER = 0x55;

// ─────────────────────────────────────────────────────────────
//  OAM helpers
// ─────────────────────────────────────────────────────────────

/** OAM sprite-index for the primary sprite of flame enemy `i`.
 *  NES: GetFlameEnemyOAM_EFDD → (index+1)<<4 bytes = OAM entry (index+1)*4.
 *  Matches state.ts getFlameEnemyX/Y: slot = FlameEnemy_OAM_Slot(4) + i*4 */
function flameSlot(i: number): number {
  return 4 + i * 4;
}

/** Read X/Y from OAM into local scratch and return them. */
function entityPosToScratch(s: GameState): [number, number] {
  const slot = flameSlot(s.flameEnemyCurrentIndex);
  return [s.oamX[slot], s.oamY[slot]];
}

/** Write temp position (and direction flip) back to OAM sprite.
 *  Equivalent to CODE_F082 (no flip) / CODE_F088 (X-flip) + SpriteDrawingEngine_F096.
 *  Flame enemies are 2-tile-wide × 1-tile-tall ($12 GFX size): two OAM entries
 *  placed side-by-side horizontally (second tile at X+8).
 */
function storeToOAM(s: GameState, x: number, y: number, tile: number, xFlip: boolean): void {
  const slot = flameSlot(s.flameEnemyCurrentIndex);
  const prop = xFlip ? OAMProp_XFlip : 0;
  s.oamX[slot] = x & 0xFF;
  s.oamY[slot] = y & 0xFF;
  s.oamTile[slot] = tile & 0xFF;
  s.oamProp[slot] = prop;
  s.oamX[slot + 1] = (x + 8) & 0xFF;
  s.oamY[slot + 1] = y & 0xFF;
  s.oamTile[slot + 1] = (tile + 1) & 0xFF;
  s.oamProp[slot + 1] = prop;
}

/** Toggle the flame animation tile for the current sprite slot.
 *  Mirrors the BCS / BEQ comparisons in CODE_E325, CODE_E3ED, CODE_E50C.
 *  Returns the new tile value. */
function toggleAnimTile(s: GameState): number {
  const slot = flameSlot(s.flameEnemyCurrentIndex);
  const cur = s.oamTile[slot];
  if (s.phaseNo === Phase_100M) {
    return cur >= FlameEnemy100M_GFXFrame_Frame2
      ? FlameEnemy100M_GFXFrame_Frame1
      : FlameEnemy100M_GFXFrame_Frame2;
  }
  return cur >= FlameEnemy_GFXFrame_Frame2
    ? FlameEnemy_GFXFrame_Frame1
    : FlameEnemy_GFXFrame_Frame2;
}

// ─────────────────────────────────────────────────────────────
//  FlameEnemyTiming_E806
// ─────────────────────────────────────────────────────────────

/** Bit-based frame timing, identical to PlatformAndBarrelTiming_DFE8.
 *  Increments the per-enemy 4-bit counter (0-15); tests bit `counter` of the
 *  16-bit pattern formed by (timing1 << 8 | timing0).
 *  Returns true if this frame should run the caller's logic. */
function flameEnemyTiming(s: GameState, timing0: number, timing1: number): boolean {
  const i = s.flameEnemyCurrentIndex;
  let counter = (s.flameEnemyTimingCounter[i] + 1) & 0xFF;
  if (counter >= 0x10) counter = 0;
  s.flameEnemyTimingCounter[i] = counter;

  const bit = BitValueTable[counter < 8 ? counter : counter - 8];
  const pattern = counter < 8 ? timing0 : timing1;
  return (pattern & bit) !== 0;
}

// ─────────────────────────────────────────────────────────────
//  GetEntitysPlatform_E016  (platform index from Y position)
// ─────────────────────────────────────────────────────────────

/** Returns 1-based platform index (1 = bottom, 7 = off-top) for a given Y position.
 *  Uses PlatformYPositionsByPhase which lists platforms from bottom (high Y) to top (low Y). */
function getEntityPlatform(s: GameState, y: number): number {
  const table = PlatformYPositionsByPhase[s.phaseNo - 1];
  if (!table) return 7;
  const y8 = y & 0xFF;
  let idx = 1;
  for (let i = 0; i < table.length; i++) {
    if (table[i] === 0xFF) return 7;
    // BEQ / BCC: if platformY <= entityY the entity is on or below this level
    if (table[i] <= y8) return idx;
    idx++;
  }
  return 7;
}

// ─────────────────────────────────────────────────────────────
//  GetCurrentDifficulty_EAF7
// ─────────────────────────────────────────────────────────────

function getCurrentDifficulty(s: GameState): number {
  return Math.min((s.gameMode & 1) + s.loopCount, 4);
}

// ─────────────────────────────────────────────────────────────
//  CODE_E5E8  — check if tempX is a 25M elevation shift point
// ─────────────────────────────────────────────────────────────

/** Returns 0 (is an elevation point → caller should adjust Y) or 1 (not an elevation point).
 *  Mirrors the loop in CODE_E5E8 that walks Phase25M_ShiftXPositions (DATA_C1C4). */
function checkElevationPoint(s: GameState, tempX: number, platformIndex: number): 0 | 1 {
  // Platforms 1 and 6 (bottom / near top) have fewer elevation points; skip first 4 entries.
  const startIdx = (platformIndex === 1 || platformIndex === 6) ? 4 : 0;

  for (let idx = startIdx; idx < Phase25M_ShiftXPositions.length; idx++) {
    if (Phase25M_ShiftXPositions[idx] === (tempX & 0xFF)) return 0;
    if (idx >= 8) break; // 9 entries total (indices 0-8)
  }
  return 1;
}

// ─────────────────────────────────────────────────────────────
//  CODE_E6A5  — edge/elevation check dispatcher (called from MoveHorz)
// ─────────────────────────────────────────────────────────────

/** Returns true if the flame enemy can continue moving; false if movement was stopped
 *  (FlameEnemy_State set to AnimateInPlace).
 *  Also updates FlameEnemy_CurrentPlatformIndex. */
function checkFlameEdges(s: GameState, tempX: number, tempY: number): boolean {
  const i = s.flameEnemyCurrentIndex;
  const dir = s.flameEnemyMoveDirection; // 0 = right, 1 = left

  // GetEntitysPlatform with foot offset (+0x0B)
  const platIdx = getEntityPlatform(s, (tempY + 0x0B) & 0xFF);
  s.flameEnemyCurrentPlatformIndex[i] = platIdx;

  if (s.phaseNo === Phase_25M) {
    return check25MEdges(s, tempX, tempY, platIdx, dir);
  } else if (s.phaseNo === Phase_75M) {
    return check75MEdges(s, tempX, dir, platIdx);
  } else {
    return check100MEdges(s, tempX, dir, platIdx);
  }
}

// CODE_E6C6  — 25M edge + slope adjustment
function check25MEdges(
  s: GameState,
  tempX: number,
  tempY: number,
  platIdx: number,
  dir: number,
): boolean {
  // Check if on an elevation shift point and apply Y-adjustment
  if (checkElevationPoint(s, tempX, platIdx) === 0) {
    // Even platforms slope one way; odd slope the other
    const adj = (platIdx & 1) !== 0 ? SLOPE_ADJ_A[dir] : SLOPE_ADJ_B[dir];
    // Caller is responsible for applying adjustment to their local tempY;
    // signal the adjustment through writing back via the state only (see MoveHorz handler).
    // We return an adjusted Y via a module-level side-channel — the original ASM modifies
    // TEMP_EntityYPosition in place, which we emulate by writing back to OAM Y (slot).
    const slot = flameSlot(s.flameEnemyCurrentIndex);
    s.oamY[slot] = (s.oamY[slot] + adj) & 0xFF;
  }

  // Check platform edge stop positions
  const edgeTable = platIdx === 1 ? Phase25M_FlameEdges_Platform1 : Phase25M_FlameEdges_Platform2;
  if ((tempX & 0xFF) === edgeTable[dir]) {
    s.flameEnemyState[s.flameEnemyCurrentIndex] = FlameEnemy_State_AnimateInPlace;
    return false;
  }
  return true;
}

// CODE_E702  — 75M edge check
function check75MEdges(s: GameState, tempX: number, dir: number, platIdx: number): boolean {
  const i = s.flameEnemyCurrentIndex;
  const x = tempX & 0xFF;

  if (platIdx === 2) {
    if (x === Phase75M_FlameEdges[0][dir] || x === Phase75M_FlameEdges[1][dir]) {
      s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
      return false;
    }
    return true;
  }

  // Other platforms
  if (dir === 1 && platIdx === 4) {
    // Near right boundary of level (CODE_E72E)
    if (x === 0xDB) {
      s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
      return false;
    }
    return true;
  }

  if (x === Phase75M_FlameEdges[2][dir] || x === Phase75M_FlameEdges[3][dir]) {
    s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
    return false;
  }
  return true;
}

// CODE_E73C  — 100M edge check (pyramid narrowing per platform)
function check100MEdges(s: GameState, tempX: number, dir: number, platIdx: number): boolean {
  const i = s.flameEnemyCurrentIndex;
  const x = tempX & 0xFF;

  // Calculate this platform's edge from the base (bottom platform) edge.
  // Each higher platform shifts by ±8px inward.
  let edge = PHASE100M_BASE_EDGE_X[dir];
  for (let level = platIdx - 1; level > 0; level--) {
    if (dir === 0) {
      edge = (edge + 8) & 0xFF; // right-mover: edge shifts left (smaller X)
    } else {
      edge = (edge - 8) & 0xFF; // left-mover: edge shifts right (larger X)
    }
  }

  if (x === edge) {
    // Also check if we're blocked by a bolt gap (CODE_E770)
    if (!check100MBoltGap(s, x, dir, platIdx)) {
      s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
    }
    return false; // stop either way at edge
  }

  // Check bolt gaps even when not at platform edge
  if (!check100MBoltGap(s, x, dir, platIdx)) {
    s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
    return false;
  }
  return true;
}

// CODE_E770  — check if the flame is at a bolt-gap in 100M.
// Returns true if movement is NOT blocked by a gap; false if blocked.
function check100MBoltGap(s: GameState, x: number, dir: number, platIdx: number): boolean {
  if (platIdx < 2) return true; // bottom platform has no bolts
  const boltBase = (platIdx - 2) * 2;

  // Check first bolt's gap
  if (s.boltRemovedFlag[boltBase] !== 0) {
    const gapX = Phase100M_GapEdgeX[dir * 2]; // DATA_C3DE indexed by dir
    if ((x & 0xFF) === gapX) return false;
  }
  // Check second bolt's gap
  if (s.boltRemovedFlag[boltBase + 1] !== 0) {
    const gapX = Phase100M_GapEdgeX[dir * 2 + 1];
    if ((x & 0xFF) === gapX) return false;
  }
  return true;
}

// ─────────────────────────────────────────────────────────────
//  CODE_E626  — 25M: check if flame enemy is at a ladder entry
// ─────────────────────────────────────────────────────────────

/** For Phase_25M only. Called when state = LadderUp.
 *  Checks current X position against known 25M ladder X positions.
 *  If found: sets FlameEnemy_LadderBoundary and keeps state LadderUp.
 *  If not found: sets state to AnimateInPlace. */
function check25MLadder(s: GameState): void {
  const i = s.flameEnemyCurrentIndex;

  // LadderDown state: continue climbing without check
  if (s.flameEnemyState[i] === FlameEnemy_State_LadderDown) return;

  const [tempX, tempY] = entityPosToScratch(s);
  const platIdx = s.flameEnemyCurrentPlatformIndex[i] !== 0
    ? s.flameEnemyCurrentPlatformIndex[i]
    : getEntityPlatform(s, (tempY + 0x0B) & 0xFF);

  if (platIdx === 1) {
    // Bottom platform ladders (CODE_E640)
    if ((tempX & 0xFF) === 0x5C) {
      s.flameEnemyLadderBoundary[i * 2] = 0xA6;     // top (broken ladder end)
      s.flameEnemyLadderBoundary[i * 2 + 1] = 0xC7; // bottom
      s.flameEnemyState[i] = FlameEnemy_State_LadderUp;
      return;
    }
    if ((tempX & 0xFF) === 0xC4) {
      s.flameEnemyLadderBoundary[i * 2] = 0xAB;     // top
      s.flameEnemyLadderBoundary[i * 2 + 1] = 0xC3; // bottom
      s.flameEnemyState[i] = FlameEnemy_State_LadderUp;
      return;
    }
    s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
    return;
  }

  // Second platform ladders (CODE_E66D)
  if ((tempX & 0xFF) === 0x2C) {
    s.flameEnemyLadderBoundary[i * 2] = 0x8D;
    s.flameEnemyLadderBoundary[i * 2 + 1] = 0xA4;
    s.flameEnemyState[i] = FlameEnemy_State_LadderUp;
    return;
  }
  if ((tempX & 0xFF) === 0x6C) {
    s.flameEnemyLadderBoundary[i * 2] = 0x8A;
    s.flameEnemyLadderBoundary[i * 2 + 1] = 0xA7;
    s.flameEnemyState[i] = FlameEnemy_State_LadderUp;
    return;
  }

  s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
}

// ─────────────────────────────────────────────────────────────
//  CODE_E7A3  — non-25M: find ladder destination for current X
// ─────────────────────────────────────────────────────────────

/** For Phase_75M / Phase_100M.
 *  Looks up the ladder data table for the current platform level and X position.
 *  If found: writes FlameEnemy_LadderEndYPos and updates state to LadderUp/LadderDown.
 *  If not found: sets state to AnimateInPlace. */
function setupLadderDestination(s: GameState, tempX: number): void {
  const i = s.flameEnemyCurrentIndex;

  // If destination already set, keep climbing (CODE_E7AE branch)
  if (s.flameEnemyLadderEndYPos !== 0) return;

  // Select index-range and ladder-data tables by phase
  let indexTable: readonly number[];
  let ladderData: readonly number[];
  if (s.phaseNo === Phase_75M) {
    indexTable = Phase75M_FlameEnemyLadderIndexes;
    ladderData = Phase75M_FlameEnemyLadderData;
  } else {
    // Phase_100M
    indexTable = Phase100M_FlameEnemyLadderIndexes;
    ladderData = Phase100M_FlameEnemyLadderData;
  }

  const platIdx = s.flameEnemyCurrentPlatformIndex[i];
  if (platIdx === 0) {
    // No ladders at platform 0
    s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
    return;
  }

  // Platform index range: start = indexTable[platIdx-1], end = indexTable[platIdx]
  const startIdx = indexTable[platIdx - 1];
  const endIdx = indexTable[platIdx];

  const x8 = tempX & 0xFF;
  let y = startIdx;

  while (y !== endIdx) {
    if (y >= ladderData.length) break;
    if (ladderData[y] === x8) {
      // Found ladder: read endY and state
      s.flameEnemyLadderEndYPos = ladderData[y + 1];
      s.flameEnemyState[i] = ladderData[y + 2];
      return;
    }
    y = (y + 3) & 0xFF;
  }

  // Ladder not found
  s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
}

// ─────────────────────────────────────────────────────────────
//  CODE_E2B6  — RNG-based movement decision (non-75M path)
// ─────────────────────────────────────────────────────────────

function decideMovementRNG(s: GameState): void {
  const i = s.flameEnemyCurrentIndex;

  // Update chasing direction if DontFollowFlag not set
  // NOTE: flameEnemyDontFollowFlag is a single value in state.ts; treated as global flag.
  if (s.flameEnemyDontFollowFlag === 0) {
    s.flameEnemyDontFollowFlag = 1;

    const slot = flameSlot(i);
    const flameX = s.oamX[slot];
    const playerX = s.getJumpmanX();
    // Right of player → chase right; left of player → chase left
    s.flameEnemyFollowDirection[i] = flameX < playerX
      ? FlameEnemy_State_MoveRight
      : FlameEnemy_State_MoveLeft;
  }

  const rngVal = s.rng[1 + i] & 0x07;
  s.flameEnemyState[i] = rngVal; // temporary; overwritten below

  let newState: number;
  if (rngVal < 4) {
    // Stay in RNG range 0-3 directly
    newState = rngVal;
  } else if (rngVal === 7) {
    // Guaranteed ladder up (if any available)
    newState = FlameEnemy_State_LadderUp;
  } else {
    // 4-6: use the follow direction
    newState = s.flameEnemyFollowDirection[i];
  }

  s.flameEnemyState[i] = newState;
}

// ─────────────────────────────────────────────────────────────
//  HandleFlameEnemy_State_AnimateInPlace_E2F9
// ─────────────────────────────────────────────────────────────

function handleAnimateInPlace(s: GameState): void {
  // Animate every other frame
  if (!flameEnemyTiming(s, TIMING_EVERY_OTHER, TIMING_EVERY_OTHER)) return;

  const i = s.flameEnemyCurrentIndex;
  let [tempX, tempY] = entityPosToScratch(s);
  const rawState = s.flameEnemyState[i];

  // NoGFXShift (0x20): transition to GFXShiftDown and return without moving
  if (rawState === FlameEnemy_State_NoGFXShift) {
    s.flameEnemyState[i] = FlameEnemy_State_GFXShiftDown;
    return;
  }

  // GFXShiftUp (0x10): move Y up 1px
  // Everything else (0x00, 0xFF): move Y down 1px
  if (rawState === FlameEnemy_State_GFXShiftUp) {
    tempY = (tempY + 1) & 0xFF; // INC
  } else {
    tempY = (tempY - 1) & 0xFF; // DEC
  }

  // Toggle animation tile
  const tile = toggleAnimTile(s);

  // Direction flip: use Direction field (1=right → no flip, 2=left → flip)
  const dir = s.flameEnemyDirection[i];
  const xFlip = (dir >> 1) !== 0; // LSR A: dir==2 → 1 (flip)

  storeToOAM(s, tempX, tempY, tile, xFlip);

  // Advance GFX state: GFXShiftUp → NoGFXShift; anything else → GFXShiftUp
  s.flameEnemyState[i] = rawState === FlameEnemy_State_GFXShiftUp
    ? FlameEnemy_State_NoGFXShift
    : FlameEnemy_State_GFXShiftUp;
}

// ─────────────────────────────────────────────────────────────
//  HandleFlameEnemy_State_MoveHorz_E368
// ─────────────────────────────────────────────────────────────

function handleMoveHorz(s: GameState): void {
  // Run every other frame
  if (!flameEnemyTiming(s, TIMING_EVERY_OTHER, TIMING_EVERY_OTHER)) return;

  const i = s.flameEnemyCurrentIndex;
  const dir = s.flameEnemyMoveDirection; // 0 = right, 1 = left
  let [tempX, tempY] = entityPosToScratch(s);

  // Move one pixel in direction
  if (dir === 0) {
    tempX = (tempX + 1) & 0xFF; // INC
  } else {
    tempX = (tempX - 1) & 0xFF; // DEC
  }

  // Vertical bob based on sub-tile X position (CODE_E387-E39B)
  const xLow = tempX & 0x0F;
  if (xLow === 0x04 || xLow === 0x0C) {
    // Move down 1 (CODE_E396)
    tempY = (tempY + 1) & 0xFF;
  } else {
    // Check sub-tile positions from DATA_C3E2 for up-bop (CODE_E39B)
    const edgeA = Phase100M_GapEdgeCollision[dir];       // [0]or[1]
    const edgeB = Phase100M_GapEdgeCollision[dir + 2];   // [2]or[3]
    if (xLow === edgeA || xLow === edgeB) {
      tempY = (tempY - 1) & 0xFF; // DEC (CODE_E3AA)
    }
  }

  // Set GFXShiftDown state flag when at bop-down X positions (CODE_E3BA)
  if (xLow === 0x04 || xLow === 0x0C) {
    s.flameEnemyState[i] = FlameEnemy_State_GFXShiftDown;
  }

  // Edge / platform check (CODE_E3C0 → CODE_E6A5)
  const keepMoving = checkFlameEdges(s, tempX, tempY);
  if (!keepMoving) {
    // State already set to AnimateInPlace inside checkFlameEdges
    return;
  }

  // Additional left-movement boundary checks (CODE_E3CE)
  if (dir !== 0) {
    // Moving left
    const xLow2 = tempX & 0x0F;
    if (xLow2 === 0x0C) {
      s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
      return; // stop and animate
    }
    if (xLow2 < 0x0C) {
      s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
      return; // don't animate, just stop
    }
  }

  // Animate the flame sprite (CODE_E3ED)
  const tile = toggleAnimTile(s);
  storeToOAM(s, tempX, tempY, tile, dir !== 0);
}

// ─────────────────────────────────────────────────────────────
//  HandleFlameEnemy_State_Ladder_E41B
// ─────────────────────────────────────────────────────────────

function handleLadder(s: GameState): void {
  const i = s.flameEnemyCurrentIndex;
  const rawState = s.flameEnemyState[i];

  // Choose timing table based on current ladder state (CODE_E429 / E436)
  // X = rawState >> 3: LadderUp(0x03)→0, LadderDown(0x13)→2
  const stateX = (rawState >> 3) & 0xFF;
  // tableIdx: 0 for LadderUp, 1 for LadderDown (each dw = 2 bytes → index = stateX >> 1)
  const tableIdx = stateX >> 1;

  let freqTable: readonly number[];
  if (s.phaseNo !== Phase_100M) {
    freqTable = Phase25M_FlameLadderFrequency;
  } else {
    // 100M: speed up if game mode + loop count >= 3
    const diff = getCurrentDifficulty(s);
    freqTable = diff >= 3 ? Phase100M_FlameLadderFrequency : Phase25M_FlameLadderFrequency;
  }

  const val = freqTable[tableIdx];
  const timing0 = val & 0xFF;
  const timing1 = (val >> 8) & 0xFF;

  if (!flameEnemyTiming(s, timing0, timing1)) return;

  let [tempX, tempY] = entityPosToScratch(s);

  // Check LadderRestTime — skip normal movement logic every 3rd 4px boundary
  if (s.flameEnemyLadderRestTime[i] !== 0) {
    if (s.flameEnemyLadderRestTime[i] === 3) {
      s.flameEnemyLadderRestTime[i] = 0;
      // Fall through to movement
    } else {
      animateLadder(s, tempX, tempY);
      return;
    }
  }

  // Every 4th pixel vertically, increment rest timer and animate (CODE_E46D)
  if ((tempY & 0x03) === 0 && s.flameEnemyLadderRestTime[i] === 0) {
    s.flameEnemyLadderRestTime[i] = (s.flameEnemyLadderRestTime[i] + 1) & 0xFF;
    animateLadder(s, tempX, tempY);
    return;
  }

  if (s.phaseNo === Phase_25M) {
    handleLadder25M(s, tempX, tempY);
  } else {
    handleLadderNon25M(s, tempX, tempY);
  }
}

/** Animate the flame while on a ladder (CODE_E50C). No position change. */
function animateLadder(s: GameState, tempX: number, tempY: number): void {
  const tile = toggleAnimTile(s);
  // Ladder animation is always drawn X-flipped (JMP CODE_F088)
  storeToOAM(s, tempX, tempY, tile, true);
}

// 25M ladder movement (CODE_E4B5)
function handleLadder25M(s: GameState, tempX: number, tempY: number): void {
  const i = s.flameEnemyCurrentIndex;
  const rawState = s.flameEnemyState[i];

  if (rawState === FlameEnemy_State_LadderDown) {
    // Move down 1px
    tempY = (tempY + 1) & 0xFF;

    // Check if reached ground (bottom boundary)
    const bndIdx = i * 2;
    if (s.flameEnemyLadderBoundary[bndIdx + 1] === tempY) {
      s.flameEnemyState[i] = FlameEnemy_State_MoveRight;
    }
  } else {
    // Move up 1px (LadderUp)
    tempY = (tempY - 1) & 0xFF;

    // Special case for flame enemy 0 not at platform 2
    if (i === 0 && s.flameEnemyCurrentPlatformIndex[i] !== 2) {
      // Check if reached (top boundary + 0x0D) → reverse to LadderDown
      const bndIdx = i * 2;
      const checkY = (s.flameEnemyLadderBoundary[bndIdx] + 0x0D) & 0xFF;
      if (checkY === tempY) {
        s.flameEnemyState[i] = FlameEnemy_State_LadderDown;
      }
    } else {
      // Normal: check top boundary
      const bndIdx = i * 2;
      if (s.flameEnemyLadderBoundary[bndIdx] === tempY) {
        // Reached top — move left
        s.flameEnemyState[i] = FlameEnemy_State_MoveLeft;
        s.flameEnemyLadderBoundary[bndIdx] = 0;
      }
    }
  }

  animateLadder(s, tempX, tempY);
}

// Non-25M ladder movement (CODE_E47A, calls CODE_E7A3)
function handleLadderNon25M(s: GameState, tempX: number, tempY: number): void {
  const i = s.flameEnemyCurrentIndex;

  // Set up ladder destination if not set (CODE_E7A3)
  setupLadderDestination(s, tempX);

  const dirState = s.flameEnemyState[i]; // LadderUp or LadderDown (or AnimateInPlace if no ladder)
  if (dirState === FlameEnemy_State_AnimateInPlace) {
    animateLadder(s, tempX, tempY);
    return;
  }

  if (dirState === FlameEnemy_State_LadderUp) {
    tempY = (tempY - 1) & 0xFF;
    if (tempY === (s.flameEnemyLadderEndYPos & 0xFF)) {
      s.flameEnemyState[i] = FlameEnemy_State_MoveRight;
      s.flameEnemyLadderEndYPos = 0;
    }
  } else if (dirState === FlameEnemy_State_LadderDown) {
    tempY = (tempY + 1) & 0xFF;
    if (tempY === (s.flameEnemyLadderEndYPos & 0xFF)) {
      s.flameEnemyState[i] = FlameEnemy_State_MoveRight;
      s.flameEnemyLadderEndYPos = 0;
    }
  }

  animateLadder(s, tempX, tempY);
}

// ─────────────────────────────────────────────────────────────
//  HandleFlameEnemy_State_Spawn_E538
// ─────────────────────────────────────────────────────────────

function handleSpawn(s: GameState): void {
  const i = s.flameEnemyCurrentIndex;
  const rawState = s.flameEnemyState[i];

  if (rawState === FlameEnemy_State_SpawnINIT) {
    spawnInit(s);
  } else if (rawState === FlameEnemy_State_SpawnFromOil) {
    spawnFromOil(s);
  }
}

// CODE_E548: initial spawn setup
function spawnInit(s: GameState): void {
  const i = s.flameEnemyCurrentIndex;

  if (s.phaseNo === Phase_25M) {
    // CODE_E553: spawn at oil barrel position, begin flying out
    const slot = flameSlot(i);
    s.oamX[slot] = 0x20;
    s.oamY[slot] = 0xB8;
    s.oamTile[slot] = FlameEnemy_GFXFrame_Frame1;
    s.oamProp[slot] = 0;
    s.oamX[slot + 1] = (0x20 + 8) & 0xFF;
    s.oamY[slot + 1] = 0xB8;
    s.oamTile[slot + 1] = (FlameEnemy_GFXFrame_Frame1 + 1) & 0xFF;
    s.oamProp[slot + 1] = 0;
    s.flameEnemyState[i] = FlameEnemy_State_SpawnFromOil;
  } else if (s.phaseNo === Phase_100M) {
    // CODE_E564: appear at a random platform position
    let posOffset: number;
    if (s.getJumpmanX() < 0x78) {
      posOffset = 0x08; // spawn on the right side
    } else {
      posOffset = 0x00; // spawn on the left side
    }

    const rngIdx = ((s.rng[1] & 0x03) * 2 + posOffset) & 0xFF;
    const slot = flameSlot(i);
    const spawnX = Phase100M_FlameEnemySpawnPositions[rngIdx];
    const spawnY = Phase100M_FlameEnemySpawnPositions[rngIdx + 1];
    s.oamX[slot] = spawnX;
    s.oamY[slot] = spawnY;
    s.oamProp[slot] = 0;
    s.oamX[slot + 1] = (spawnX + 8) & 0xFF;
    s.oamY[slot + 1] = spawnY;
    s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;

    const tile = FlameEnemy100M_GFXFrame_Frame1;
    s.oamTile[slot] = tile;
    s.oamTile[slot + 1] = (tile + 1) & 0xFF;
    s.oamProp[slot + 1] = 0;
  }
}

// CODE_E59F: flame jumping out of oil barrel (25M only)
function spawnFromOil(s: GameState): void {
  if (s.phaseNo !== Phase_25M) return;

  const i = s.flameEnemyCurrentIndex;
  let [tempX, tempY] = entityPosToScratch(s);
  const slot = flameSlot(i);

  // Move right
  tempX = (tempX + 1) & 0xFF;

  // Once far enough right, start dropping (CODE_E5BE)
  if (tempX >= 0x2C) {
    tempY = (tempY + 1) & 0xFF;

    // When reached landing Y, become a normal flame enemy (CODE_E5C5)
    if (tempY === 0xC5) {
      s.flameEnemyState[i] = FlameEnemy_State_AnimateInPlace;
      // Clamp X
      if (tempX < 0x68) {
        tempY = (tempY + 1) & 0xFF; // unusual position adjustment from ASM
      } else {
        tempY = (tempY - 1) & 0xFF;
      }
    }
  }

  s.oamX[slot] = tempX;
  s.oamY[slot] = tempY;
  s.oamX[slot + 1] = (tempX + 8) & 0xFF;
  s.oamY[slot + 1] = tempY;
}

// ─────────────────────────────────────────────────────────────
//  RunOilBarrelFlame_E19A — oil drum flame init + animation
// ─────────────────────────────────────────────────────────────

/**
 * runOilBarrelFlame — initializes and animates the oil drum flame on 25M.
 *
 * When a barrel reaches the oil drum, barrels.ts sets flameState = 1.
 * This function:
 *   - flameState === 0: nothing (return)
 *   - flameState === 1: draw the oil flame sprite at Flame_XPos/Flame_YPos,
 *     set flameState = 2, start animation timer
 *   - flameState >= 2: when Timer_FlameAnimation expires, toggle the flame
 *     animation frame (Frame1 ↔ Frame2), set flameState = 3, restart timer
 *
 * Mirrors RunOilBarrelFlame_E19A through RETURN_E1E4.
 */
export function runOilBarrelFlame(s: GameState): void {
  if (s.flameState === 0) return;

  if (s.flameState === 1) {
    // CODE_E19F: initialize oil flame sprite (1 row, 2 tiles wide)
    const slot = Flame_OAM_Slot;
    s.oamX[slot] = Flame_XPos;
    s.oamY[slot] = Flame_YPos;
    s.oamTile[slot] = Flame_GFXFrame_Frame1;
    s.oamProp[slot] = 0;
    s.oamX[slot + 1] = (Flame_XPos + 8) & 0xFF;
    s.oamY[slot + 1] = Flame_YPos;
    s.oamTile[slot + 1] = (Flame_GFXFrame_Frame1 + 1) & 0xFF;
    s.oamProp[slot + 1] = 0;

    s.flameState = 2;
    // JMP CODE_E1E0: set animation timer
    s.timerFlameAnimation = Time_ForFlameAnim;
    return;
  }

  // CODE_E1BF: animate the oil drum flame when timer expires
  if (s.timerFlameAnimation !== 0) return;

  s.flameState = 3;

  // Toggle between Frame1 and Frame2
  const slot = Flame_OAM_Slot;
  const curTile = s.oamTile[slot];
  const newTile = curTile === Flame_GFXFrame_Frame1
    ? Flame_GFXFrame_Frame2
    : Flame_GFXFrame_Frame1;

  s.oamTile[slot] = newTile;
  s.oamTile[slot + 1] = (newTile + 1) & 0xFF;

  // CODE_E1E0: restart animation timer
  s.timerFlameAnimation = Time_ForFlameAnim;
}

// ─────────────────────────────────────────────────────────────
//  CODE_E250 / CODE_E254 — per-enemy state dispatcher
// ─────────────────────────────────────────────────────────────

/**
 * handleFlameEnemies — process one flame enemy for this frame.
 *
 * Caller must set s.flameEnemyCurrentIndex before calling.
 * Mirrors CODE_E250 (outer entry) / CODE_E254 (dispatch loop).
 */
export function handleFlameEnemies(s: GameState): void {
  const i = s.flameEnemyCurrentIndex;

  // Loop because a RNG re-roll can re-enter the dispatcher (JMP CODE_E254)
  for (let guard = 0; guard < 4; guard++) {
    const rawState = s.flameEnemyState[i];
    const stateMasked = rawState & 0x0F;

    if (stateMasked === 0x00) {
      // AnimateInPlace (also handles GFXShiftUp 0x10, NoGFXShift 0x20)
      handleAnimateInPlace(s);
      return;
    }

    if (stateMasked === (FlameEnemy_State_SpawnINIT & 0x0F) /* 0x06 */ ||
        stateMasked === (FlameEnemy_State_SpawnFromOil & 0x0F) /* 0x08 */) {
      handleSpawn(s);
      return;
    }

    if (stateMasked === FlameEnemy_State_MoveRight /* 0x01 */) {
      s.flameEnemyMoveDirection = 0;
      handleMoveHorz(s);
      return;
    }

    if (stateMasked === FlameEnemy_State_MoveLeft /* 0x02 */) {
      s.flameEnemyMoveDirection = 1;
      handleMoveHorz(s);
      return;
    }

    if (stateMasked === FlameEnemy_State_LadderUp /* 0x03 */ /* also LadderDown 0x13 */) {
      if (s.phaseNo === Phase_25M) {
        // CODE_E2A5 special path for 25M
        check25MLadder(s);
        // If state is still non-zero → handle ladder movement
        if (s.flameEnemyState[i] !== FlameEnemy_State_AnimateInPlace) {
          handleLadder(s);
        } else {
          handleAnimateInPlace(s);
        }
      } else {
        handleLadder(s);
      }
      return;
    }

    // Fall-through: GFXShiftDown (0xFF & 0x0F = 0x0F) or unexpected state
    // → RNG movement decision (CODE_E278 for 75M, CODE_E2B6 for others)
    if (s.phaseNo === Phase_75M) {
      // Pure RNG (CODE_E278)
      s.flameEnemyState[i] = s.rng[1 + i] & 0x03;
    } else {
      decideMovementRNG(s);
    }

    // Save direction if the new state is a horizontal move (CODE_E280-E28C)
    const newState = s.flameEnemyState[i];
    if (newState === FlameEnemy_State_MoveRight || newState === FlameEnemy_State_MoveLeft) {
      s.flameEnemyDirection[i] = newState;
    }
    // Re-enter dispatcher with new state (JMP CODE_E254)
  }
}

// ─────────────────────────────────────────────────────────────
//  CODE_E1E5 / LOOP_E1E9 — outer per-frame loop with spawning
// ─────────────────────────────────────────────────────────────

/**
 * handleFlameSpawning — outer per-frame loop.
 *
 * Iterates over all flame enemy slots, checks spawn conditions, and calls
 * handleFlameEnemies for each active enemy.
 * Mirrors CODE_E1E5 / LOOP_E1E9 through RETURN_E24F.
 */
export function handleFlameSpawning(s: GameState): void {
  s.flameEnemyCurrentIndex = 0;
  const maxEnemies = MaxFlameEnemiesPerPhase[s.phaseNo - 1] ?? 0;

  for (let idx = 0; idx < maxEnemies; idx++) {
    s.flameEnemyCurrentIndex = idx;

    const slot = flameSlot(idx);
    const oamY = s.oamY[slot];

    // 0xFF means sprite is off-screen / not yet spawned
    if (oamY === 0xFF) {
      // Check if a new flame should spawn
      if (s.phaseNo === Phase_25M) {
        // CODE_E200: spawn when timer = 0 and oil flame is active (flameState == 2)
        if (s.timerFlameEnemySpawn === 0 && s.flameState === 2) {
          s.timerFlameEnemySpawn = 0x19;
          s.flameEnemyState[idx] = FlameEnemy_State_SpawnINIT;
        }
      } else if (s.phaseNo === Phase_100M) {
        // CODE_E213: spawn based on difficulty timer
        if (s.timerFlameEnemySpawn === 0) {
          const diff = getCurrentDifficulty(s);
          s.timerFlameEnemySpawn = Phase100M_FlameSpawnTimers[diff];
          s.flameEnemyState[idx] = FlameEnemy_State_SpawnINIT;
        }
      }
      // 75M flames are pre-placed during init; no runtime spawning
    }

    if (s.flameEnemyState[idx] !== 0 || oamY !== 0xFF) {
      // Enemy is active (spawned or non-zero state)
      handleFlameEnemies(s);
    }
  }

  // After all enemies processed: decrement spawn timer
  if (s.timerFlameEnemySpawn > 0) {
    s.timerFlameEnemySpawn = (s.timerFlameEnemySpawn - 1) & 0xFF;
  }

  // Reset DontFollowFlag when direction update timer expires (CODE_E237-E24F)
  if (s.phaseNo !== Phase_75M) {
    if (s.timerFlameEnemyMoveDirUpdate > 0) {
      s.timerFlameEnemyMoveDirUpdate = (s.timerFlameEnemyMoveDirUpdate - 1) & 0xFF;
    } else {
      // Timer hit zero: all flames will now chase the player
      s.flameEnemyDontFollowFlag = 0;
      // Reset timer for next chase window
      s.timerFlameEnemyMoveDirUpdate = 0xBC;
    }
  }
}
