/**
 * src/game/jumpman.ts
 *
 * 1:1 TypeScript translation of the NES Donkey Kong Jumpman state machine.
 * Each exported function maps directly to the same-named ASM subroutine.
 *
 * Key source addresses:
 *   D1A4  HandleJumpmanState_D1A4          — main dispatcher
 *   D1CF  HandleJumpman_State_Grounded_D1CF — ground movement, walking, ladder detection
 *   D37E  HandleJumpman_State_Climbing_D37E — ladder climbing
 *   D547  HandleJumpman_State_Jumping_D547  — jumping physics (applyGravity)
 *   D697  HandleJumpman_State_Falling_D697  — falling / lethal landing
 *   D6C6  HandleJumpman_State_Hammer_D6C6   — hammer power state
 *   D9E6  JumpmanTiming_BothBytes_D9E6      — 15-frame bit-pattern timing
 *   D9E8  JumpmanTiming_D9E8               — single-byte timing entry point
 */

import { GameState } from './state';
import { applyGravity } from './physics';
import { drawEntity16x16 } from '../engine/sprite-draw';
import {
  Jumpman_State_Grounded,
  Jumpman_State_Climbing,
  Jumpman_State_Jumping,
  Jumpman_State_Falling,
  Jumpman_State_Hammer,
  Jumpman_State_Dead,
  Jumpman_GFXFrame_Stand,
  Jumpman_GFXFrame_Walk1,
  Jumpman_GFXFrame_Walk2,
  Jumpman_GFXFrame_Jumping,
  Jumpman_GFXFrame_Landing,
  Jumpman_GFXFrame_Climbing,
  Jumpman_GFXFrame_ClimbingFlipped,
  Jumpman_GFXFrame_ClimbPlat_IsOn,
  Hammer_JumpmanFrame_Walk2_HammerDown,
  Hammer_JumpmanFrame_Stand_HammerDown,
  Hammer_JumpmanFrame_Stand_HammerUp,
  Hammer_JumpmanFrame_Walk2_HammerUp,
  Hammer_JumpmanFrame_Walk1_HammerDown,
  Hammer_GFXFrame_HammerUp,
  Hammer_GFXFrame_HammerDown,
  Input_Up,
  Input_Down,
  Input_Left,
  Input_Right,
  Phase_25M,
  Phase_75M,
  Phase_100M,
  Sound_Effect2_Step,
  Sound_Effect2_Jump,
  Sound_Music_Hammer,
  Timer_ForHammer,
  Jumpman_OAM_Slot,
  Hammer_OAM_Slot,
  OAMProp_XFlip,
} from '../data/constants';
import {
  BitValueTable,
  ClimbOnPlatformAnimFrames,
  ClimbLadderAnimFrames,
  HammerWalkingAnimFrames,
  LadderPositionsByPhase,
  LadderHitboxesByPhase,
  LadderTopPositionsByPhase,
  LadderTopHitbox,
  Phase25M_ElevatedPlatformData,
  Phase25M_PlatformHitboxes,
  Phase25M_LadderTopPositions,
  Phase25M_BrokenLadderPositions,
  BrokenLadder_Hitbox,
  PlatformPositionsByPhase,
  PlatformHitboxesByPhase,
  PlatformYPositionsByPhase,
  PhaseBoundaryPositions,
  MovingPlatform_OAMSlots,
  MovingPlatform_Hitbox,
  HammerPlatformHeights,
  Jumpman_PlatformHitbox,
  Jumpman_AirborneHitbox,
} from '../data/level-tables';

// ─────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────────────────

/** GetEntitysPlatform_E016
 *  Given a foot-Y (OAM_Y + 8), return the 1-based platform index.
 *  Scans from the first (lowest) platform upward; stops at the first platform
 *  whose Y value is <= footY.  Returns 7 when above all platforms.
 */
function getEntitysPlatform(s: GameState, footY: number): number {
  const platYs = PlatformYPositionsByPhase[s.phaseNo - 1];
  if (!platYs) return 1;
  let index = 1;
  for (const y of platYs) {
    if (y === 0xFF) return 7;
    if (y <= footY) return index;
    index++;
  }
  return 7;
}

/** Check whether two 8-bit axis-aligned rects overlap.
 *  Height of 0 is treated as 1 (platform surface). */
/**
 * NES-faithful hitbox overlap (CODE_F037..F057).
 * Parameters are absolute left/top/right/bottom boundaries (8-bit unsigned).
 * Uses >= comparisons matching the 6502 CMP+BCC pattern.
 */
function hitboxOverlap(
  aLeft: number, aTop: number, aRight: number, aBottom: number,
  bLeft: number, bTop: number, bRight: number, bBottom: number,
): boolean {
  // A_bottom >= B_top AND B_bottom >= A_top AND B_right >= A_left AND A_right >= B_left
  return aBottom >= bTop && bBottom >= aTop && bRight >= aLeft && aRight >= bLeft;
}

/** Generic hitbox-table loop (CODE_D8AD).
 *  posTable: X, Y, hitboxOffset triples terminated by 0xFE.
 *  sizeTable: flat byte array; hitboxOffset indexes [leftOff, topOff, rightOff, bottomOff].
 *  Checks entity A (each table entry) against entity B (jumpman hitbox).
 *  Returns [hit, entityX, entityY]. */
function hitboxLoopCheck(
  posTable: number[],
  sizeTable: number[],
  bLeft: number,
  bTop: number,
  bRight: number,
  bBottom: number,
): { hit: boolean; entityX: number; entityY: number } {
  let i = 0;
  while (i < posTable.length) {
    if (posTable[i] === 0xFE) break;
    const aX = posTable[i] & 0xFF;
    const aY = posTable[i + 1] & 0xFF;
    const off = posTable[i + 2];
    i += 3;

    const aLeft   = (aX + sizeTable[off + 0]) & 0xFF;
    const aTop    = (aY + sizeTable[off + 1]) & 0xFF;
    const aRight  = (aX + sizeTable[off + 2]) & 0xFF;
    const aBottom = (aY + sizeTable[off + 3]) & 0xFF;

    if (hitboxOverlap(aLeft, aTop, aRight, aBottom, bLeft, bTop, bRight, bBottom)) {
      return { hit: true, entityX: aX, entityY: aY };
    }
  }
  return { hit: false, entityX: 0, entityY: 0 };
}

// ─────────────────────────────────────────────────────────────────────────────
// Timing system (JumpmanTiming_D9E8 / JumpmanTiming_BothBytes_D9E6)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * JumpmanTiming_BothBytes_D9E6 — stores pattern to both $0A and $0B, then
 * delegates to JumpmanTiming_D9E8.
 *
 * Usage: `const active = JumpmanTiming_BothBytes_D9E6(s, 0xFF);`
 */
export function JumpmanTiming_BothBytes_D9E6(s: GameState, pattern: number): boolean {
  return JumpmanTiming_D9E8(s, pattern, pattern);
}

/**
 * JumpmanTiming_D9E8 — 15-frame bit-pattern timing for jumpman.
 *
 * The timing counter cycles 0–14; at 15 it resets to 0.
 * Bits 0–7 are tested against timingA ($0A) and bits 8–14 against timingB ($0B).
 * Sets s.jumpmanActingFlag and returns true when the current bit is 1.
 *
 * Walking pattern: timingA = 0b11011011, timingB = 0b00110110
 * Climbing pattern: timingA = 0b00100100, timingB = 0b01001001
 * Always active: pattern = 0xFF
 */
export function JumpmanTiming_D9E8(s: GameState, timingA: number, timingB: number): boolean {
  s.jumpmanTimingCounter = (s.jumpmanTimingCounter + 1) & 0xFF;
  let ctr = s.jumpmanTimingCounter;
  if (ctr >= 15) {
    s.jumpmanTimingCounter = 0;
    ctr = 0;
  }
  let bit: number;
  if (ctr < 8) {
    bit = BitValueTable[ctr] & timingA;
  } else {
    bit = BitValueTable[ctr - 8] & timingB;
  }
  const active = bit !== 0;
  s.jumpmanActingFlag = active ? 1 : 0;
  return active;
}

// ─────────────────────────────────────────────────────────────────────────────
// Boundary / wall check (CODE_D990)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * CODE_D990 — returns true if jumpman has hit a horizontal boundary.
 * Checks the phase-dependent left/right screen walls and, at DK's platform
 * level, an additional barrier preventing walking through DK.
 */
function checkBoundary_D990(s: GameState): boolean {
  const jX = s.getJumpmanX();
  const phase = s.phaseNo;
  // PhaseBoundaryPositions layout: [left1,right1, left2,right2, left3,right3, left4,right4]
  const leftBound  = PhaseBoundaryPositions[(phase - 1) * 2];
  const rightBound = PhaseBoundaryPositions[(phase - 1) * 2 + 1];

  if (s.direction === Input_Right) {
    // CMP right boundary vs jX: wall if rightBound <= jX
    return rightBound <= jX;
  } else if (s.direction === Input_Left) {
    // CMP left boundary vs jX: wall if leftBound >= jX
    if (leftBound >= jX) return true;

    // 100M: DK stands on a platform, no extra barrier
    if (phase === Phase_100M) return false;

    // DK barrier at X=0x68 on DK's platform level
    const platIdx = s.jumpmanCurrentPlatformIndex;
    const dkPlatform = (phase === Phase_75M) ? 5 : 6;
    if (platIdx !== dkPlatform) return false;

    // BEQ/BCC CODE_D9E0: wall if jX <= 0x68
    return jX <= 0x68;
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Platform collision (CODE_D2CB / CODE_D91A / CODE_D326)
// ─────────────────────────────────────────────────────────────────────────────

/** CODE_D91A — platform collision for 25M's sloped/segmented girders.
 *  Scans Phase25M_ElevatedPlatformData starting at the entry for jumpman's
 *  current platform.  Each entry has numBits segments shifted by xStep each,
 *  descending 1 pixel in Y per segment (the slope effect).
 *  Returns 1 on hit (also sets s.hitboxB_YTop), 0 otherwise. */
function checkPlatform25M_D91A(s: GameState, jX: number, jY: number): number {
  const footY = (jY + 8) & 0xFF;
  const platIdx = getEntitysPlatform(s, footY);
  s.jumpmanCurrentPlatformIndex = platIdx;

  // Mario hitbox A (from CODE_EFEB with DATA_C186)
  const hb = Jumpman_PlatformHitbox; // [leftOff, topOff, rightOff, bottomOff]
  const aLeft   = (jX + hb[0]) & 0xFF;
  const aTop    = (jY + hb[1]) & 0xFF;
  const aRight  = (jX + hb[2]) & 0xFF;
  const aBottom = (jY + hb[3]) & 0xFF;

  // Map platform index → byte offset into Phase25M_ElevatedPlatformData
  const startByte = (platIdx === 1) ? 0 : platIdx * 6;

  const data = Phase25M_ElevatedPlatformData;
  let i = startByte;
  while (i + 5 < data.length) {
    let baseX   = data[i] & 0xFF;
    let baseY   = data[i + 1] & 0xFF;
    const hitOff = data[i + 2];
    const xStepRaw = data[i + 3] & 0xFF;
    const xStep = xStepRaw > 0x7F ? xStepRaw - 0x100 : xStepRaw;
    const numBits   = data[i + 4];
    const terminator = data[i + 5];

    const phb = Phase25M_PlatformHitboxes;

    for (let shift = 0; shift < numBits; shift++) {
      // Platform hitbox B: [leftOff, topOff, rightOff, bottomOff]
      const bLeft   = (baseX + phb[hitOff + 0]) & 0xFF;
      const bTop    = (baseY + phb[hitOff + 1]) & 0xFF;
      const bRight  = (baseX + phb[hitOff + 2]) & 0xFF;
      const bBottom = (baseY + phb[hitOff + 3]) & 0xFF;

      // NES-faithful >= comparison (CODE_F037..F057)
      if (hitboxOverlap(aLeft, aTop, aRight, aBottom, bLeft, bTop, bRight, bBottom)) {
        s.hitboxB_YTop = bTop;
        s.jumpmanOnPlatformFlag = 1;
        return 1;
      }
      baseX = (baseX + xStep + 256) & 0xFF;
      baseY = (baseY - 1 + 256) & 0xFF;
    }

    if (terminator === 0xFE) break;
    i += 6;
  }
  s.jumpmanOnPlatformFlag = 0;
  return 0;
}

/** CODE_D326 — check the 6 moving platforms (75M lifts).
 *  Returns 1 on hit, 0 otherwise; also sets s.jumpmanStandingOnMovingPlatformValue. */
function checkMovingPlatforms_D326(
  s: GameState,
  aLeft: number, aTop: number, aRight: number, aBottom: number,
): number {
  const hb = MovingPlatform_Hitbox; // [leftOff, topOff, rightOff, bottomOff]

  for (let idx = 0; idx < 6; idx++) {
    const slot = MovingPlatform_OAMSlots[idx] >> 2;
    if (s.oamY[slot] === 0xFF) continue;

    const pX = s.oamX[slot] & 0xFF;
    const pY = s.oamY[slot] & 0xFF;
    const bLeft   = (pX + hb[0]) & 0xFF;
    const bTop    = (pY + hb[1]) & 0xFF;
    const bRight  = (pX + hb[2]) & 0xFF;
    const bBottom = (pY + hb[3]) & 0xFF;

    if (hitboxOverlap(aLeft, aTop, aRight, aBottom, bLeft, bTop, bRight, bBottom)) {
      s.jumpmanStandingOnMovingPlatformValue = idx < 3 ? 1 : 2;
      s.hitboxB_YTop = bTop;
      return 1;
    }
  }
  s.jumpmanStandingOnMovingPlatformValue = 0;
  return 0;
}

/** CODE_D2CB — check if jumpman is standing on any platform.
 *  Uses a narrower hitbox when jumping/falling (CODE_D2DD).
 *  Sets s.jumpmanOnPlatformFlag and s.hitboxB_YTop.
 *  Returns 1 if on a platform, 0 otherwise. */
function checkPlatform_D2CB(s: GameState): number {
  const jX = s.getJumpmanX();
  const jY = s.getJumpmanY();
  const isAir = (s.jumpmanState === Jumpman_State_Jumping ||
                 s.jumpmanState === Jumpman_State_Falling);
  const hb = isAir ? Jumpman_AirborneHitbox : Jumpman_PlatformHitbox;

  // Hitbox A (Jumpman) — [leftOff, topOff, rightOff, bottomOff]
  const aLeft   = (jX + hb[0]) & 0xFF;
  const aTop    = (jY + hb[1]) & 0xFF;
  const aRight  = (jX + hb[2]) & 0xFF;
  const aBottom = (jY + hb[3]) & 0xFF;

  if (s.phaseNo === Phase_25M) {
    return checkPlatform25M_D91A(s, jX, jY);
  }

  // Phases 75M / 100M: scan static platform table
  const platPos = PlatformPositionsByPhase[s.phaseNo - 1];
  const platHit = PlatformHitboxesByPhase[s.phaseNo - 1];
  if (platPos && platHit) {
    for (let i = 0; i + 2 < platPos.length; i += 3) {
      if (platPos[i] === 0xFE) break;
      const pX  = platPos[i] & 0xFF;
      const pY  = platPos[i + 1] & 0xFF;
      const off = platPos[i + 2];
      // Platform hitbox B — [leftOff, topOff, rightOff, bottomOff]
      const bLeft   = (pX + platHit[off + 0]) & 0xFF;
      const bTop    = (pY + platHit[off + 1]) & 0xFF;
      const bRight  = (pX + platHit[off + 2]) & 0xFF;
      const bBottom = (pY + platHit[off + 3]) & 0xFF;

      if (hitboxOverlap(aLeft, aTop, aRight, aBottom, bLeft, bTop, bRight, bBottom)) {
        s.hitboxB_YTop = bTop;
        s.jumpmanCurrentPlatformIndex = getEntitysPlatform(s, (jY + 8) & 0xFF);
        s.jumpmanOnPlatformFlag = 1;
        return 1;
      }
    }
  }

  // 75M additionally has moving platforms (CODE_D326)
  if (s.phaseNo === Phase_75M) {
    const mov = checkMovingPlatforms_D326(s, aLeft, aTop, aRight, aBottom);
    if (mov) return 1;
  }

  s.jumpmanOnPlatformFlag = 0;
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Slope / platform-shift (CODE_D8EB)
// ─────────────────────────────────────────────────────────────────────────────

/** CODE_D8EB — returns a signed Y-shift for sloped 25M platforms.
 *  0 = no shift; 0xFF (-1) = move up; 1 = move down.
 *  On odd-indexed platforms, right→up / left→down; on even-indexed, reversed. */
function getPlatformShift_D8EB(s: GameState): number {
  if (s.jumpmanOnPlatformFlag !== 0) return 0;
  if (s.jumpmanCurrentPlatformIndex === 0) return 0;

  const even = (s.jumpmanCurrentPlatformIndex & 1) === 0; // even index → one rule; odd → reversed
  if (even) {
    if (s.direction === Input_Right) return 1;    // move down
    if (s.direction === Input_Left)  return 0xFF; // move up (-1 as u8)
  } else {
    if (s.direction === Input_Right) return 0xFF; // move up
    if (s.direction === Input_Left)  return 1;    // move down
  }
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Ledge-end check (CODE_D36A) — 25M only
// ─────────────────────────────────────────────────────────────────────────────

/** CODE_D36A — returns non-zero if jumpman just walked off a platform edge (25M only).
 *  For other phases always returns 1 (can't fall). */
function checkLedgeEnd_D36A(s: GameState): number {
  if (s.phaseNo !== Phase_25M) return 1; // CODE_D37B: won't fall

  const jX = s.getJumpmanX();
  const jY = s.getJumpmanY();
  const hb = Jumpman_PlatformHitbox; // [leftOff, topOff, rightOff, bottomOff]
  const bLeft   = (jX + hb[0]) & 0xFF;
  const bTop    = jY & 0xFF;
  const bRight  = (jX + hb[2]) & 0xFF;
  const bBottom = (jY + hb[1]) & 0xFF;

  // Phase25M_GapPositions: X, Y, offset triples terminated by 0xFE
  // Gap hitbox is a small box at platform edges; walking into it means falling off
  const gapPos = [
    0xE0, 0xBC, 0x00,
    0x10, 0x9E, 0x00,
    0xE0, 0x80, 0x00,
    0x10, 0x62, 0x00,
    0xE0, 0x44, 0x00,
    0xFE,
  ];
  const gapHit = [0x00, 0x00, 0x10, 0x03];

  const res = hitboxLoopCheck(gapPos, gapHit, bLeft, bTop, bRight, bBottom);
  return res.hit ? 1 : 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Ladder entry check (CODE_D28B inner logic)
// ─────────────────────────────────────────────────────────────────────────────

/** CODE_D28B — check if jumpman is overlapping a climbable ladder.
 *  On match: sets s.jumpmanCurrentLadderXPos, s.jumpmanState → Climbing, resets
 *  animation counters.  Returns true on a successful grab. */
function checkLadder_D28B(s: GameState): boolean {
  const jX = s.getJumpmanX();
  const jY = s.getJumpmanY();
  const hb = Jumpman_PlatformHitbox; // DATA_C186: [leftOff, topOff, rightOff, bottomOff]
  const bLeft   = (jX + hb[0]) & 0xFF;
  const bTop    = (jY + hb[1]) & 0xFF;
  const bRight  = (jX + hb[2]) & 0xFF;
  const bBottom = (jY + hb[3]) & 0xFF;

  const ladderPos = LadderPositionsByPhase[s.phaseNo - 1];
  const ladderHit = LadderHitboxesByPhase[s.phaseNo - 1];
  if (!ladderPos || !ladderHit) return false;

  const res = hitboxLoopCheck(ladderPos, ladderHit, bLeft, bTop, bRight, bBottom);
  if (!res.hit) return false;

  s.jumpmanCurrentLadderXPos = (res.entityX - 4) & 0xFF;
  s.jumpmanState = Jumpman_State_Climbing;
  s.jumpmanClimbOnPlatAnimCounter = 0;
  s.jumpmanClimbAnimCounter = 0;
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// Ladder-top / broken-ladder check (CODE_D50A)
// ─────────────────────────────────────────────────────────────────────────────

/** CODE_D50A — called while climbing to detect:
 *  0 = still on open ladder (keep climbing);
 *  1 = at a ladder top (begin climb-onto-platform animation);
 *  2 = at a broken-ladder gap (25M only, cannot pass through). */
function checkLadderTopOrBroken_D50A(s: GameState): number {
  const jX = s.getJumpmanX();
  const jY = s.getJumpmanY();
  const hb = Jumpman_PlatformHitbox; // [leftOff, topOff, rightOff, bottomOff]
  const bLeft   = (jX + hb[0]) & 0xFF;
  const bTop    = (jY + hb[1]) & 0xFF;
  const bRight  = (jX + hb[2]) & 0xFF;
  const bBottom = (jY + hb[3]) & 0xFF;

  // Check ladder tops
  const topPos = LadderTopPositionsByPhase[s.phaseNo - 1];
  if (topPos) {
    // LadderTopHitbox: [leftOff, topOff, rightOff, bottomOff]
    const lt = LadderTopHitbox;
    for (let i = 0; i + 2 < topPos.length; i += 3) {
      if (topPos[i] === 0xFE) break;
      const aX = topPos[i] & 0xFF;
      const aY = topPos[i + 1] & 0xFF;
      const aLeft   = (aX + lt[0]) & 0xFF;
      const aTop    = (aY + lt[1]) & 0xFF;
      const aRight  = (aX + lt[2]) & 0xFF;
      const aBottom = (aY + lt[3]) & 0xFF;
      if (hitboxOverlap(aLeft, aTop, aRight, aBottom, bLeft, bTop, bRight, bBottom)) {
        return 1;
      }
    }
  }

  // 25M broken ladders
  if (s.phaseNo === Phase_25M) {
    const brokenPos = Phase25M_BrokenLadderPositions;
    const br = BrokenLadder_Hitbox;
    for (let i = 0; i + 2 < brokenPos.length; i += 3) {
      if (brokenPos[i] === 0xFE) break;
      const aX = brokenPos[i] & 0xFF;
      const aY = brokenPos[i + 1] & 0xFF;
      const aLeft   = (aX + br[0]) & 0xFF;
      const aTop    = (aY + br[1]) & 0xFF;
      const aRight  = (aX + br[2]) & 0xFF;
      const aBottom = (aY + br[3]) & 0xFF;
      if (hitboxOverlap(aLeft, aTop, aRight, aBottom, bLeft, bTop, bRight, bBottom)) {
        return 2; // broken space
      }
    }
  }

  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Hammer pickup check (CODE_D800)
// ─────────────────────────────────────────────────────────────────────────────

/** CODE_D800 — check if jumpman can grab a hammer at this position.
 *  On success: backs up music, sets s.jumpmanHeldHammerIndex. */
function checkHammerPickup_D800(s: GameState): void {
  if (s.jumpmanHeldHammerIndex !== 0) return; // already holding one

  const jX = s.getJumpmanX();
  const jY = s.getJumpmanY();
  const phase = s.phaseNo;

  if (phase === Phase_75M) {
    s.jumpmanHeldHammerIndex = 0;
    return;
  }

  // X-position gate per phase
  if (phase === Phase_25M) {
    if (jX > 0x28) { s.jumpmanHeldHammerIndex = 0; return; }
  } else {
    if (jX > 0x88) { s.jumpmanHeldHammerIndex = 0; return; }
  }

  // Check which platform the player is on
  const footY = (jY + 8) & 0xFF;
  const platIdx = getEntitysPlatform(s, footY);
  s.jumpmanCurrentPlatformIndex = platIdx;

  // HammerPlatformHeights indexed by (phase - 1) * 2
  const pIdx = (phase - 1) * 2;
  if (platIdx !== HammerPlatformHeights[pIdx] &&
      platIdx !== HammerPlatformHeights[pIdx + 1]) {
    s.jumpmanHeldHammerIndex = 0;
    return;
  }

  const useSecond = (platIdx === HammerPlatformHeights[pIdx + 1]) &&
                    (platIdx !== HammerPlatformHeights[pIdx]);

  // Check whether the appropriate hammer is still grabbable
  const hammerIdx = useSecond ? 1 : 0;
  if (s.hammerCanGrabFlag[hammerIdx] === 0) {
    s.jumpmanHeldHammerIndex = 0;
    return;
  }

  // Hitbox overlap check with the hammer sprite
  const hammerSlot = Hammer_OAM_Slot + (useSecond ? 2 : 0);
  const hX = s.oamX[hammerSlot] & 0xFF;
  const hY = s.oamY[hammerSlot] & 0xFF;
  // Hammer: 8x8 sprite → left=hX, top=hY, right=hX+8, bottom=hY+8
  // Mario: 16x16 → left=jX, top=jY, right=jX+16, bottom=jY+16
  if (!hitboxOverlap(hX, hY, (hX + 8) & 0xFF, (hY + 8) & 0xFF,
                     jX, jY, (jX + 16) & 0xFF, (jY + 16) & 0xFF)) {
    s.jumpmanHeldHammerIndex = 0;
    return;
  }

  // Grab the hammer!
  s.jumpmanHeldHammerIndex = useSecond ? 2 : 1;
  s.soundMusicHammerBackup = s.soundMusic;
}

// ─────────────────────────────────────────────────────────────────────────────
// Ladder movement helpers (D4EE / D4F9)
// ─────────────────────────────────────────────────────────────────────────────

/** Jumpman_MoveLadderUp_D4EE — move up 1 pixel, play step sound every 6 px. */
function Jumpman_MoveLadderUp_D4EE(s: GameState): void {
  const newY = (s.getJumpmanY() - 1 + 256) & 0xFF;
  s.setJumpmanY(newY);
  if ((newY & 0x06) === 0) {
    s.soundEffect2 = Sound_Effect2_Step;
  }
}

/** Jumpman_MoveLadderDown_D4F9 — move down 1 pixel, play step sound every 6 px. */
function Jumpman_MoveLadderDown_D4F9(s: GameState): void {
  const newY = (s.getJumpmanY() + 1) & 0xFF;
  s.setJumpmanY(newY);
  if ((newY & 0x06) === 0) {
    s.soundEffect2 = Sound_Effect2_Step;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// OAM / rendering helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Set jumpman's OAM as a 2×2 (16×16) sprite using the proper drawing engine.
 *  Maps to SpriteDrawingPREP_JumpmanOAM_EACD → SpriteDrawingEngine_F096. */
function setJumpmanOAM(s: GameState, gfxFrame: number, flipped: boolean): void {
  s.jumpmanGFXFrame = gfxFrame;
  drawEntity16x16(s, Jumpman_OAM_Slot, gfxFrame, s.getJumpmanX(), s.getJumpmanY(), flipped);
}

/** CODE_F070 — draw jumpman with gfxFrame, flipping based on direction_horz. */
function drawJumpman_F070(s: GameState, gfxFrame: number): void {
  const flipped = s.directionHorz === Input_Left;
  setJumpmanOAM(s, gfxFrame, flipped);
}

/** CODE_F075 — draw jumpman using the CURRENT oamTile (keeps last frame). */
function drawJumpmanCurrentTile_F075(s: GameState): void {
  const tileBase = s.oamTile[Jumpman_OAM_Slot];
  const flipped  = s.directionHorz === Input_Left;
  // For flipped sprites the ASM adjusts tile by -2 (CODE_D6B1)
  const tile = flipped ? (tileBase - 2 + 256) & 0xFF : tileBase;
  setJumpmanOAM(s, tile, flipped);
}

/** Draw jumpman facing right (CODE_F082). */
function drawJumpmanRight_F082(s: GameState, gfxFrame: number): void {
  setJumpmanOAM(s, gfxFrame, false);
}

/** Draw jumpman facing left / flipped (CODE_F088). */
function drawJumpmanLeft_F088(s: GameState, gfxFrame: number): void {
  setJumpmanOAM(s, gfxFrame, true);
}

// ─────────────────────────────────────────────────────────────────────────────
// Grounded state (HandleJumpman_State_Grounded_D1CF)
// ─────────────────────────────────────────────────────────────────────────────

/** HandleJumpman_State_Grounded_D1CF
 *  Handles directional input, walking timing, slope Y-adjustment, walk animation,
 *  ledge-fall detection, and ladder entry. */
export function HandleJumpman_State_Grounded_D1CF(s: GameState): void {
  const dir = s.direction;

  if (dir !== Input_Right && dir !== Input_Left &&
      dir !== Input_Down  && dir !== Input_Up) {
    return; // no input
  }

  // Up or Down: check for ladder (CODE_D1E2)
  if (dir === Input_Down || dir === Input_Up) {
    // CODE_D28B
    checkLadder_D28B(s);
    return;
  }

  // ── Horizontal movement ──────────────────────────────────────────────────
  // Walking timing: %11011011 / %00110110
  if (!JumpmanTiming_D9E8(s, 0b11011011, 0b00110110)) {
    // Timing bit not set — still draw standing/walking frame
    drawJumpmanStandOrWalk(s);
    return;
  }

  // Boundary check
  if (checkBoundary_D990(s)) {
    // Hit wall — still draw but don't move
    drawJumpmanStandOrWalk(s);
    return;
  }

  // Move one pixel
  if (dir === Input_Left) {
    s.setJumpmanX((s.getJumpmanX() - 1 + 256) & 0xFF);
  } else {
    s.setJumpmanX((s.getJumpmanX() + 1) & 0xFF);
  }

  // Platform check after movement
  checkPlatform_D2CB(s);

  // Update platform index
  s.jumpmanCurrentPlatformIndex = getEntitysPlatform(s, (s.getJumpmanY() + 8) & 0xFF);

  // Slope shift (CODE_D8EB) — only matters in 25M
  const shift = getPlatformShift_D8EB(s);
  if (shift !== 0) {
    if (s.phaseNo === Phase_25M) {
      // Signed add: shift is 0xFF (-1) or 0x01 (+1) as u8
      const adj = shift > 0x7F ? shift - 0x100 : shift;
      s.setJumpmanY((s.getJumpmanY() + adj + 256) & 0xFF);
    }
    // Check ledge end
    if (checkLedgeEnd_D36A(s) !== 0) {
      s.jumpmanState = Jumpman_State_Falling;
      return;
    }
  }

  // ── Walk animation ───────────────────────────────────────────────────────
  if (s.jumpmanWalkFlag === 0) {
    s.jumpmanWalkFlag = 1;
    // No animation advance this frame; just draw
    drawJumpmanStandOrWalk(s);
    return;
  }

  // Advance animation (every other move-frame)
  s.soundEffect2 = Sound_Effect2_Step;
  s.jumpmanWalkFlag = 0;

  const frame = s.jumpmanGFXFrame;
  if (frame === Jumpman_GFXFrame_Walk2) {
    // Was walk2 → show stand, next alternate = walk1
    s.jumpmanGFXFrame = Jumpman_GFXFrame_Stand;
    s.jumpmanAlternateWalkAnimFlag = 0;
  } else if (frame === Jumpman_GFXFrame_Walk1) {
    // Was walk1 → show stand, next alternate = walk2
    s.jumpmanGFXFrame = Jumpman_GFXFrame_Stand;
    s.jumpmanAlternateWalkAnimFlag = 1;
  } else {
    // Standing → advance to next walk frame based on alternate flag
    s.jumpmanGFXFrame = Jumpman_GFXFrame_Stand;
    if (s.jumpmanAlternateWalkAnimFlag !== 0) {
      s.jumpmanGFXFrame = Jumpman_GFXFrame_Walk2;
    } else {
      s.jumpmanGFXFrame = Jumpman_GFXFrame_Walk1;
    }
  }

  // Draw with direction flip
  if (dir === Input_Left) {
    drawJumpmanLeft_F088(s, s.jumpmanGFXFrame);
  } else {
    drawJumpmanRight_F082(s, s.jumpmanGFXFrame);
  }
}

/** Draw jumpman standing or walking frame with appropriate flip. */
function drawJumpmanStandOrWalk(s: GameState): void {
  if (s.direction === Input_Left) {
    drawJumpmanLeft_F088(s, s.jumpmanGFXFrame);
  } else {
    drawJumpmanRight_F082(s, s.jumpmanGFXFrame);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Climbing state (HandleJumpman_State_Climbing_D37E)
// ─────────────────────────────────────────────────────────────────────────────

/** HandleJumpman_State_Climbing_D37E
 *  Handles ladder movement (up/down), climb-onto-platform animation, and
 *  the broken-ladder space check.  Transitions to Grounded when off the ladder. */
export function HandleJumpman_State_Climbing_D37E(s: GameState): void {
  const dir = s.direction;

  if (dir !== Input_Up && dir !== Input_Down) {
    // Not moving — still need to check if we landed on something
    s.setJumpmanY(s.getJumpmanY()); // keep position in scratch
    checkClimbingEndCondition(s);
    return;
  }

  if (dir === Input_Down) {
    climbDown(s);
  } else {
    climbUp(s);
  }
}

/** Climbing upward logic (CODE_D38E). */
function climbUp(s: GameState): void {
  // If on a platform ledge, run the climb-onto-platform animation
  if (s.jumpmanOnPlatformFlag !== 0) {
    // Move temp Y up one pixel and check
    const tempY = (s.getJumpmanY() - 1 + 256) & 0xFF;
    const topCheck = checkLadderTopOrBroken_internal(s, tempY);
    if (topCheck !== 0) {
      checkClimbingEndCondition(s);
      return;
    }
  }

  // Climbing timing: %00100100 / %01001001
  if (!JumpmanTiming_D9E8(s, 0b00100100, 0b01001001)) {
    checkClimbingEndCondition(s);
    return;
  }

  const topCheck = checkLadderTopOrBroken_D50A(s);
  if (topCheck === 0) {
    // Open ladder — normal climb animation
    advanceClimbAnim(s);
    s.jumpmanOnPlatformFlag = 0;
    s.jumpmanClimbOnPlatAnimCounter = 0;
    Jumpman_MoveLadderUp_D4EE(s);
  } else if (topCheck === 2) {
    // Broken space — stop
    checkClimbingEndCondition(s);
    return;
  } else {
    // Ladder top (topCheck === 1) — play climb-onto-platform animation
    advanceClimbOntoPlatAnim(s, true /* going up */);
  }

  drawClimbingSprite(s);
  checkClimbingEndCondition(s);
}

/** Climbing downward logic (CODE_D432). */
function climbDown(s: GameState): void {
  if (s.jumpmanOnPlatformFlag !== 0) {
    const tempY = (s.getJumpmanY() + 1) & 0xFF;
    const topCheck = checkLadderTopOrBroken_internal(s, tempY);
    if (topCheck !== 1) {
      checkClimbingEndCondition(s);
      return;
    }
  }

  // Climbing timing: use JumpmanTiming_BothBytes_D9E6 with %01001001
  // (Note: ASM sets $0A=%00100100 then calls BothBytes with %01001001 — creates
  //  the cross-byte %0100100101001001 pattern documented in the ASM comment)
  if (!JumpmanTiming_BothBytes_D9E6(s, 0b01001001)) {
    checkClimbingEndCondition(s);
    return;
  }

  const topCheck = checkLadderTopOrBroken_D50A(s);
  if (topCheck === 0 || topCheck === 2) {
    // Open ladder or broken space — normal downward animation
    advanceDownClimbAnim(s);
    s.jumpmanClimbOnPlatAnimCounter = 0;
    Jumpman_MoveLadderDown_D4F9(s);
  } else {
    // Ladder top — climb down from platform animation
    advanceClimbOntoPlatAnim(s, false /* going down */);
  }

  drawClimbingSprite(s);
  checkClimbingEndCondition(s);
}

/** Check the ladder-top-or-broken result with a custom Y (used for the
 *  platform-entry movement lookahead). */
function checkLadderTopOrBroken_internal(s: GameState, tempY: number): number {
  const savedY = s.getJumpmanY();
  s.setJumpmanY(tempY);
  const result = checkLadderTopOrBroken_D50A(s);
  s.setJumpmanY(savedY);
  return result;
}

/** Advance the climbing-on-platform animation counter and pick the OAM tile. */
function advanceClimbOntoPlatAnim(s: GameState, up: boolean): void {
  if (up) {
    if (s.jumpmanClimbOnPlatAnimCounter === 0) {
      s.jumpmanClimbOnPlatAnimCounter = 1;
    } else {
      let ctr = s.jumpmanClimbOnPlatAnimCounter + 1;
      if (ctr >= 0x10) ctr = 0x10;
      s.jumpmanClimbOnPlatAnimCounter = ctr;
    }
  } else {
    // Going down from platform top
    if (s.jumpmanClimbOnPlatAnimCounter === 0) {
      s.jumpmanClimbOnPlatAnimCounter = 0x0D;
    } else {
      let ctr = s.jumpmanClimbOnPlatAnimCounter - 1;
      if (ctr < 1) ctr = 1;
      s.jumpmanClimbOnPlatAnimCounter = ctr;
    }
    s.jumpmanClimbAnimCounter = 3; // reset to show flip next time
  }
  Jumpman_MoveLadderUp_D4EE(s);
  if (!up) Jumpman_MoveLadderDown_D4F9(s); // undo — ASM moves up then overrides
}

/** Advance the regular ladder-climbing animation counter (CODE_D3E7). */
function advanceClimbAnim(s: GameState): void {
  if (s.jumpmanClimbAnimCounter === 0) {
    s.jumpmanClimbAnimCounter = 2;
  } else {
    let ctr = s.jumpmanClimbAnimCounter + 1;
    if (ctr > 6) ctr = 1;
    s.jumpmanClimbAnimCounter = ctr;
  }
}

/** Advance downward-climbing animation counter (CODE_D48B). */
function advanceDownClimbAnim(s: GameState): void {
  if (s.jumpmanClimbAnimCounter === 0) {
    s.jumpmanClimbAnimCounter = 1;
  } else {
    let ctr = s.jumpmanClimbAnimCounter + 1;
    if (ctr > 6) ctr = 1;
    s.jumpmanClimbAnimCounter = ctr;
  }
}

/** Update OAM to show the correct climbing frame. */
function drawClimbingSprite(s: GameState): void {
  let tile: number;
  if (s.jumpmanClimbOnPlatAnimCounter !== 0) {
    // Climb-onto-platform animation
    const idx = Math.min(s.jumpmanClimbOnPlatAnimCounter - 1, ClimbOnPlatformAnimFrames.length - 1);
    tile = ClimbOnPlatformAnimFrames[idx];
  } else {
    // Regular ladder animation
    const ctr = Math.max(1, Math.min(s.jumpmanClimbAnimCounter, ClimbLadderAnimFrames.length));
    tile = ClimbLadderAnimFrames[ctr - 1];
  }

  // If tile == ClimbingFlipped → draw Climbing with XFlip
  const flipped = tile === Jumpman_GFXFrame_ClimbingFlipped;
  const drawTile = flipped ? Jumpman_GFXFrame_Climbing : tile;

  s.oamX[Jumpman_OAM_Slot] = s.jumpmanCurrentLadderXPos & 0xFF;
  s.setJumpmanX(s.jumpmanCurrentLadderXPos & 0xFF);
  setJumpmanOAM(s, drawTile, flipped);
}

/** CODE_D4CF — check if jumpman has reached a platform while climbing.
 *  Transitions to Grounded if on a platform. */
function checkClimbingEndCondition(s: GameState): void {
  const onPlat = checkPlatform_D2CB(s);
  s.jumpmanOnPlatformFlag = onPlat;
  if (onPlat === 0) return;

  s.jumpmanCurrentPlatformIndex =
    getEntitysPlatform(s, (s.getJumpmanY() + 8) & 0xFF);
  s.jumpmanState = Jumpman_State_Grounded;
  s.jumpmanClimbAnimCounter = 0;
  s.jumpmanClimbOnPlatAnimCounter = 0;
  s.jumpmanAlternateWalkAnimFlag = 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Jumping state (HandleJumpman_State_Jumping_D547)
// ─────────────────────────────────────────────────────────────────────────────

/** HandleJumpman_State_Jumping_D547
 *  Phase 1 (LandingFrameCounter < 0xF0): apply gravity, move horizontally,
 *  check for platform landing.
 *  Phase 2 (counter ≥ 0xF0): landing frame counter; decide alive/dead at 0xF4. */
export function HandleJumpman_State_Jumping_D547(s: GameState): void {
  // Always active (0xFF timing)
  if (!JumpmanTiming_BothBytes_D9E6(s, 0xFF)) return; // never fires, guard only

  if (s.jumpmanLandingFrameCounter < 0xF0) {
    jumpingPhase(s);
  } else {
    landingPhase(s);
  }
}

function jumpingPhase(s: GameState): void {
  // Check boundary (bounce off walls when jumping)
  if (checkBoundary_D990(s)) {
    if (s.direction === Input_Right) {
      s.direction = Input_Left;
      s.directionHorz = Input_Left;
    } else if (s.direction === Input_Left) {
      s.direction = Input_Right;
      s.directionHorz = Input_Right;
    }
  }

  // Apply gravity (CODE_EF72, entityIndex=0)
  const newY = applyGravity(s, 0, s.getJumpmanY());
  s.setJumpmanY(newY & 0xFF);

  // Horizontal movement — every other frame (s.jumpmanAirMoveFlag)
  if (s.direction === Input_Right || s.direction === Input_Left) {
    if (s.jumpmanAirMoveFlag !== 0) {
      if (s.direction === Input_Right) {
        s.setJumpmanX((s.getJumpmanX() + 1) & 0xFF);
      } else {
        s.setJumpmanX((s.getJumpmanX() - 1 + 256) & 0xFF);
      }
      s.jumpmanAirMoveFlag = 0;
    } else {
      s.jumpmanAirMoveFlag = 1;
    }
  }

  // Hammer pickup while airborne
  s.oamX[Jumpman_OAM_Slot] = s.getJumpmanX();
  checkHammerPickup_D800(s);

  // Check whether this is the first jump frame (play sound, record Y)
  if (s.jumpmanJumpedFlag !== 0) {
    // Already jumping — check for lethal height
    const curY = s.getJumpmanY();
    if (((curY - 0x10 + 256) & 0xFF) >= (s.jumpmanJumpYPos & 0xFF)) {
      s.jumpmanJumpYPos = 0xFF; // mark for death on landing
    }

    // Platform landing check
    const onPlat = checkPlatform_D2CB(s);
    s.jumpmanOnPlatformFlag = onPlat;
    if (onPlat === 0) {
      drawJumpman_F070(s, Jumpman_GFXFrame_Jumping);
      return;
    }

    // Snap to platform top
    s.setJumpmanY((s.hitboxB_YTop - 0x11 + 256) & 0xFF);
    s.jumpmanOnPlatformFlag = 1;

    // Show landing frame
    showLandingFrame(s);
    s.jumpmanLandingFrameCounter = 0xF0;
  } else {
    // First jump frame — play sound and record starting Y
    s.soundEffect2 = Sound_Effect2_Jump;
    s.jumpmanJumpedFlag = 1;
    s.jumpmanJumpYPos = s.getJumpmanY();
    drawJumpman_F070(s, Jumpman_GFXFrame_Jumping);
  }
}

function showLandingFrame(s: GameState): void {
  const flipped = (s.directionHorz === Input_Left) ? OAMProp_XFlip : 0;
  setJumpmanOAM(s, Jumpman_GFXFrame_Landing, flipped !== 0);
}

function landingPhase(s: GameState): void {
  s.jumpmanLandingFrameCounter = (s.jumpmanLandingFrameCounter + 1) & 0xFF;
  if (s.jumpmanLandingFrameCounter !== 0xF4) return;

  if (s.jumpmanJumpYPos === 0xFF) {
    // Fatal landing
    s.entityGravityInitFlag[0] = 0;
    s.jumpmanJumpedFlag = 0;
    s.jumpmanJumpYPos = 0;
    s.jumpmanState = Jumpman_State_Dead;
  } else {
    // Safe landing
    drawJumpman_F070(s, Jumpman_GFXFrame_Stand);
    s.entityGravityInitFlag[0] = 0;
    s.jumpmanJumpedFlag = 0;
    s.jumpmanJumpYPos = 0;
    s.jumpmanState = Jumpman_State_Grounded;

    // Check for hammer pickup on landing
    if (s.jumpmanHeldHammerIndex !== 0) {
      s.hammerJumpmanFrame = 1;
      s.timerHammer = Timer_ForHammer;
      s.jumpmanState = Jumpman_State_Hammer;
      s.soundMusic = Sound_Music_Hammer;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Falling state (HandleJumpman_State_Falling_D697)
// ─────────────────────────────────────────────────────────────────────────────

/** HandleJumpman_State_Falling_D697
 *  Falls 2 pixels per frame.  Any platform hit → Jumpman_State_Dead. */
export function HandleJumpman_State_Falling_D697(s: GameState): void {
  if (!JumpmanTiming_BothBytes_D9E6(s, 0xFF)) return;

  // Fall 2 pixels
  s.setJumpmanY((s.getJumpmanY() + 2) & 0xFF);

  // Draw — keep last frame but adjust for flip
  drawJumpmanCurrentTile_F075(s);

  // Check for fatal platform landing
  if (checkPlatform_D2CB(s) !== 0) {
    s.jumpmanState = Jumpman_State_Dead;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Hammer state (HandleJumpman_State_Hammer_D6C6)
// ─────────────────────────────────────────────────────────────────────────────

/** HandleJumpman_State_Hammer_D6C6
 *  While hammer timer is active: move with walking timing, animate hammer. */
export function HandleJumpman_State_Hammer_D6C6(s: GameState): void {
  if (s.timerHammer === 0) {
    hammerWornOut_D7BF(s);
    return;
  }

  // Walking timing (same as grounded)
  if (!JumpmanTiming_D9E8(s, 0b11011011, 0b00110110)) return;

  if (checkBoundary_D990(s)) {
    // Stationary — animate hammer bit-rotation
    s.hammerAnimationFrameCounter = (s.hammerAnimationFrameCounter << 1) & 0xFF;
    if (s.hammerAnimationFrameCounter === 0) {
      // Reset to %00100000 and pick idle frame
      s.hammerAnimationFrameCounter = 0b00100000;
      if (s.hammerJumpmanFrame === 0 ||
          s.hammerJumpmanFrame >= Hammer_JumpmanFrame_Walk2_HammerDown) {
        s.hammerJumpmanFrame = Hammer_JumpmanFrame_Stand_HammerUp;
      } else {
        s.hammerJumpmanFrame = Hammer_JumpmanFrame_Stand_HammerDown;
      }
    }
    drawHammerFrame(s);
    return;
  }

  // Move horizontally
  const dir = s.direction;
  if (dir === Input_Right) {
    s.setJumpmanX((s.getJumpmanX() + 1) & 0xFF);
  } else if (dir === Input_Left) {
    s.setJumpmanX((s.getJumpmanX() - 1 + 256) & 0xFF);
  }

  // Platform check / slope adjustment (mirrors grounded logic)
  checkPlatform_D2CB(s);
  s.jumpmanCurrentPlatformIndex = getEntitysPlatform(s, (s.getJumpmanY() + 8) & 0xFF);

  const shift = getPlatformShift_D8EB(s);
  if (shift !== 0) {
    if (s.phaseNo === Phase_25M) {
      const adj = shift > 0x7F ? shift - 0x100 : shift;
      s.setJumpmanY((s.getJumpmanY() + adj + 256) & 0xFF);
    }
    if (checkLedgeEnd_D36A(s) !== 0) {
      s.jumpmanState = Jumpman_State_Falling;
      hammerWornOut_D7BF(s);
      return;
    }
  }

  // Step sound
  s.soundEffect2 = Sound_Effect2_Step;

  // Advance hammer walk animation
  if (s.hammerJumpmanFrame === 0 ||
      s.hammerJumpmanFrame >= Hammer_JumpmanFrame_Walk1_HammerDown) {
    s.hammerJumpmanFrame = Hammer_JumpmanFrame_Walk2_HammerUp;
  } else {
    s.hammerJumpmanFrame = (s.hammerJumpmanFrame + 1) & 0xFF;
  }

  drawHammerFrame(s);
}

/** Draw jumpman + hammer sprite for the current hammerJumpmanFrame. */
function drawHammerFrame(s: GameState): void {
  const frameIdx = s.hammerJumpmanFrame;
  if (frameIdx === 0) return;
  const tile = HammerWalkingAnimFrames[frameIdx - 1];
  drawJumpman_F070(s, tile);

  // Determine hammer position (up = above, down = beside)
  // Bit 2 of frameIdx selects hammer-up vs hammer-down
  const hammerDown = ((frameIdx >> 2) & 1) === 0;
  const hammerSlot = Hammer_OAM_Slot + (s.jumpmanHeldHammerIndex === 1 ? 0 : 2);

  if (!hammerDown) {
    // Hammer up
    s.oamX[hammerSlot] = (s.getJumpmanX() + 4) & 0xFF;
    s.oamY[hammerSlot] = (s.getJumpmanY() - 0x0E + 256) & 0xFF;
    s.oamTile[hammerSlot] = Hammer_GFXFrame_HammerUp;
  } else {
    // Hammer down — position depends on facing direction
    if (s.directionHorz === Input_Right) {
      s.oamX[hammerSlot] = (s.getJumpmanX() + 0x0E) & 0xFF;
    } else {
      s.oamX[hammerSlot] = (s.getJumpmanX() - 0x0E + 256) & 0xFF;
    }
    s.oamY[hammerSlot] = (s.getJumpmanY() + 6) & 0xFF;
    s.oamTile[hammerSlot] = Hammer_GFXFrame_HammerDown;
  }
}

/** HammerWornOut_D7BF — hammer timer expired; remove hammer and restore state. */
function hammerWornOut_D7BF(s: GameState): void {
  // Hide hammer sprite
  const hammerSlot = Hammer_OAM_Slot + (s.jumpmanHeldHammerIndex === 1 ? 0 : 2);
  s.oamY[hammerSlot] = 0xFF;

  // Mark hammer as gone
  if (s.jumpmanHeldHammerIndex === 1) {
    s.hammerCanGrabFlag[0] = 0;
  } else if (s.jumpmanHeldHammerIndex === 2) {
    s.hammerCanGrabFlag[1] = 0;
  }

  s.jumpmanState = Jumpman_State_Grounded;
  s.jumpmanHeldHammerIndex = 0;
  s.hammerJumpmanFrame = 0;
  s.soundMusic = s.soundMusicHammerBackup;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main dispatcher (HandleJumpmanState_D1A4)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * HandleJumpmanState_D1A4 — top-level Jumpman state dispatcher.
 *
 * If grounded, runs the grounded handler then re-checks for state changes
 * (walking can transition to climbing/falling on the same frame).
 * All other states dispatch directly.
 */
export function HandleJumpmanState_D1A4(s: GameState): void {
  if (s.jumpmanState === Jumpman_State_Grounded) {
    HandleJumpman_State_Grounded_D1CF(s);
    // Fall through to re-check: grounded handler may have changed the state
  }

  // HandleJumpman_State_NonGrounded_D1AA
  switch (s.jumpmanState) {
    case Jumpman_State_Climbing: HandleJumpman_State_Climbing_D37E(s); break;
    case Jumpman_State_Jumping:  HandleJumpman_State_Jumping_D547(s);  break;
    case Jumpman_State_Falling:  HandleJumpman_State_Falling_D697(s);  break;
    case Jumpman_State_Hammer:   HandleJumpman_State_Hammer_D6C6(s);   break;
    // Grounded (already handled) and Dead: fall through → RTS
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Public entry point
// ─────────────────────────────────────────────────────────────────────────────

/**
 * handleJumpmanState — call once per frame to advance Jumpman's state machine.
 */
export function handleJumpmanState(s: GameState): void {
  HandleJumpmanState_D1A4(s);
}
