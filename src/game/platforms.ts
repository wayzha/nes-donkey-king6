/**
 * src/game/platforms.ts
 *
 * 75M moving platform (lift) system — faithful 1:1 translation of
 * RunMovingPlatforms_E834 and RunSpringboards_E981 from the NES ROM.
 *
 * Key source addresses:
 *   E834  RunMovingPlatforms_E834  — main lift update dispatcher
 *   E84F  LOOP_E84F               — per-platform movement loop
 *   E90E  CODE_E90E               — respawn logic
 *   E981  RunSpringboards_E981    — springboard update loop
 *   EA34  CODE_EA34               — springboard spawn
 */

import { GameState } from './state';
import { getCurrentDifficulty } from './dk';
import { applyGravity } from './physics';
import { drawEntity16x16 } from '../engine/sprite-draw';
import {
  Phase_75M,
  PlatformSprite_Downward_NoBGPriorityPoint,
  PlatformSprite_Downward_YesBGPriorityPoint,
  PlatformSprite_Downward_RemovePoint,
  PlatformSprite_Downward_RespawnPoint,
  PlatformSprite_Downward_SpawnPoint,
  PlatformSprite_Upward_NoBGPriorityPoint,
  PlatformSprite_Upward_YesBGPriorityPoint,
  PlatformSprite_Upward_RemovePoint,
  PlatformSprite_Upward_RespawnPoint,
  PlatformSprite_Upward_SpawnPoint,
  PlatformSprite_Prop,
  OAMProp_BGPriority,
  OAMProp_Palette3,
  Spring_GFXFrame_UnPressed,
  Spring_GFXFrame_Pressed,
  Spring_Spawn_YPos,
  Sound_Effect_SpringBounce,
  Sound_Effect_Fall,
  Jumpman_OAM_Slot,
} from '../data/constants';
import {
  BitValueTable,
  MovingPlatformTiming1,
  MovingPlatformTiming2,
  MovingPlatform_OAMSlots,
  SpringboardSpawnTimers,
  SpringboardSpawnXPositions,
} from '../data/level-tables';

// ─── Timing ─────────────────────────────────────────────────────────────────

/**
 * PlatformAndBarrelTiming_DFE8: 16-frame bit-pattern timing gate.
 * Returns true when the current frame matches a bit in the difficulty pattern.
 */
function checkEntityTiming(s: GameState, timingBitsA: number, timingBitsB: number): boolean {
  const idx = s.entityTimingIndex;
  s.entityTimingCounter = (s.entityTimingCounter + 1) & 0xFF;
  if (s.entityTimingCounter >= 0x10 || s.entityTimingCounter < 0) {
    s.entityTimingCounter = 0;
  }

  const c = s.entityTimingCounter;
  if (c < 8) {
    return (BitValueTable[c] & timingBitsA) !== 0;
  } else {
    return (BitValueTable[c - 8] & timingBitsB) !== 0;
  }
}

// ─── Moving Platforms (Lifts) ───────────────────────────────────────────────

/**
 * RunMovingPlatforms_E834: move the 6 lift platforms (3 going up, 3 going down).
 * Platforms 0-2 move upward; platforms 3-5 move downward.
 * Each platform uses 2 OAM slots (the platform is 2 tiles wide).
 */
export function runMovingPlatforms(s: GameState): void {
  if (s.phaseNo !== Phase_75M) return;

  const diff = getCurrentDifficulty(s);
  const bitsA = MovingPlatformTiming1[diff];
  const bitsB = MovingPlatformTiming2[diff];

  s.entityTimingIndex = 0;
  if (!checkEntityTiming(s, bitsA, bitsB)) return;

  s.movingPlatformUpwardRespawnFlag = 0;
  s.movingPlatformDownwardRespawnFlag = 0;

  // Process all 6 platforms
  for (let i = 0; i < 6; i++) {
    const oamBase = MovingPlatform_OAMSlots[i] >> 2; // convert byte offset to slot index

    if (i < 3) {
      // ── Upward-moving platforms (0-2) ──
      // CODE_E84B: move Jumpman if standing on platform 0
      if (i === 0 && s.jumpmanStandingOnMovingPlatformValue === 1) {
        moveJumpmanY(s, -1);
      }

      if (s.oamY[oamBase] === 0xFF) continue; // offscreen

      // Move platform up (DEC OAM_Y)
      s.oamY[oamBase] = (s.oamY[oamBase] - 1) & 0xFF;
      s.oamY[oamBase + 1] = (s.oamY[oamBase + 1] - 1) & 0xFF;

      const y = s.oamY[oamBase];

      // BG priority transitions
      if (y === PlatformSprite_Upward_YesBGPriorityPoint) {
        setPlatformPropBG(s, oamBase);
      } else if (y === PlatformSprite_Upward_NoBGPriorityPoint) {
        setPlatformPropNoBG(s, oamBase);
      }

      // Respawn trigger
      if (y === PlatformSprite_Upward_RespawnPoint) {
        s.movingPlatformUpwardRespawnFlag = 1;
      }

      // Remove when too high
      if (y <= PlatformSprite_Upward_RemovePoint) {
        removePlatform(s, oamBase);
      }
    } else {
      // ── Downward-moving platforms (3-5) ──
      // Check index 3 specifically for Jumpman standing on downward platform
      if (i === 3 && s.jumpmanStandingOnMovingPlatformValue === 2) {
        moveJumpmanY(s, 1);
      }

      if (s.oamY[oamBase] === 0xFF) continue; // offscreen

      // Move platform down (INC OAM_Y)
      s.oamY[oamBase] = (s.oamY[oamBase] + 1) & 0xFF;
      s.oamY[oamBase + 1] = (s.oamY[oamBase + 1] + 1) & 0xFF;

      const y = s.oamY[oamBase];

      // BG priority transitions
      if (y === PlatformSprite_Downward_NoBGPriorityPoint) {
        setPlatformPropNoBG(s, oamBase);
      } else if (y === PlatformSprite_Downward_YesBGPriorityPoint) {
        setPlatformPropBG(s, oamBase);
      }

      // Respawn trigger
      if (y === PlatformSprite_Downward_RespawnPoint) {
        s.movingPlatformDownwardRespawnFlag = 1;
      }

      // Remove when too low
      if (y >= PlatformSprite_Downward_RemovePoint) {
        removePlatform(s, oamBase);
      }
    }
  }

  // Respawn logic (CODE_E90E)
  if (s.movingPlatformUpwardRespawnFlag) {
    for (let i = 0; i < 3; i++) {
      const oamBase = MovingPlatform_OAMSlots[i] >> 2;
      if (s.oamY[oamBase] === 0xFF) {
        spawnPlatform(s, oamBase, PlatformSprite_Upward_SpawnPoint);
        setPlatformPropBG(s, oamBase);
        s.movingPlatformUpwardRespawnFlag = 0;
        break;
      }
    }
  }

  if (s.movingPlatformDownwardRespawnFlag) {
    for (let i = 3; i < 6; i++) {
      const oamBase = MovingPlatform_OAMSlots[i] >> 2;
      if (s.oamY[oamBase] === 0xFF) {
        spawnPlatform(s, oamBase, PlatformSprite_Downward_SpawnPoint);
        setPlatformPropBG(s, oamBase);
        s.movingPlatformDownwardRespawnFlag = 0;
        break;
      }
    }
  }
}

function moveJumpmanY(s: GameState, delta: number): void {
  // Move all 4 Jumpman OAM sprite tiles
  for (let j = 0; j < 4; j++) {
    s.oamY[Jumpman_OAM_Slot + j] = (s.oamY[Jumpman_OAM_Slot + j] + delta) & 0xFF;
  }
}

function removePlatform(s: GameState, oamBase: number): void {
  s.oamY[oamBase] = 0xFF;
  s.oamY[oamBase + 1] = 0xFF;
}

function spawnPlatform(s: GameState, oamBase: number, yPos: number): void {
  s.oamY[oamBase] = yPos;
  s.oamY[oamBase + 1] = yPos;
}

function setPlatformPropBG(s: GameState, oamBase: number): void {
  s.oamProp[oamBase] = PlatformSprite_Prop | OAMProp_BGPriority;
  s.oamProp[oamBase + 1] = PlatformSprite_Prop | OAMProp_BGPriority;
}

function setPlatformPropNoBG(s: GameState, oamBase: number): void {
  s.oamProp[oamBase] = PlatformSprite_Prop;
  s.oamProp[oamBase + 1] = PlatformSprite_Prop;
}

// ─── Springboards ───────────────────────────────────────────────────────────

/**
 * RunSpringboards_E981: manage up to 3 springboards that DK tosses.
 * Each springboard falls from the top, bounces off platforms, and moves right.
 */
export function runSpringboards(s: GameState): void {
  if (s.phaseNo !== Phase_75M) return;

  for (let i = 0; i < 3; i++) {
    s.springboardCurrentIndex = i;

    // OAM slot: springboard i uses OAM slot from entity system + 0x30 offset
    // NES: (index via CODE_EFD7) + $30 → actual OAM byte offset
    // For springboards, the NES uses OAM slots starting at a high offset.
    // The entity drawing puts them at specific OAM positions.
    // Simplified: springboard i uses OAM slots 48 + i*2 (each is 2 tiles)
    const oamSlot = 48 + i * 2;

    const y = s.oamY[oamSlot];
    const x = s.oamX[oamSlot];

    if (y === 0xFF) {
      // Offscreen — try to spawn
      trySpawnSpringboard(s, i, oamSlot);
      continue;
    }

    // Check if springboard should start dropping
    const spawnX = s.springboardSpawnedXPos[i];
    const triggerX = (spawnX + 0xB0) & 0xFF;

    if (x < triggerX || (triggerX < spawnX && x >= spawnX)) {
      // Not far enough — springboard is still falling straight down
      dropSpringboard(s, oamSlot);
      if (s.oamY[oamSlot] >= 0xD8) {
        // Reached bottom — remove
        s.oamY[oamSlot] = 0xFF;
        s.oamY[oamSlot + 1] = 0xFF;
      }
      continue;
    }

    // Springboard has reached platform level — bounce logic
    if (y < 0x26) {
      // Still above platform — show unpressed frame, keep moving right
      s.oamTile[oamSlot] = Spring_GFXFrame_UnPressed;
    } else if (y >= 0x2E) {
      // Hit the platform — bounce!
      s.soundEffect = Sound_Effect_SpringBounce;
      s.oamY[oamSlot] = 0x2E;
      s.oamY[oamSlot + 1] = 0x2E;

      // Reset gravity for bounce
      const gravIdx = (i + 1) * 2;
      if (gravIdx < s.entityGravityInitFlag.length) {
        s.entityGravityInitFlag[gravIdx] = 0;
      }
      s.oamTile[oamSlot] = Spring_GFXFrame_Pressed;
    } else {
      s.oamTile[oamSlot] = Spring_GFXFrame_Pressed;
    }

    // Move springboard right by 2 pixels per frame
    s.oamX[oamSlot] = (x + 2) & 0xFF;
    s.oamX[oamSlot + 1] = (x + 2 + 8) & 0xFF;

    // Apply gravity for bounce arc (entity index i+1 to skip jumpman)
    const entIdx = i + 1;
    if (entIdx < 3) {
      const curY = s.oamY[oamSlot];
      const newY = applyGravity(s, entIdx, curY);
      s.oamY[oamSlot] = newY;
      s.oamY[oamSlot + 1] = newY;
    }
  }
}

function dropSpringboard(s: GameState, oamSlot: number): void {
  // Drop 3 pixels per frame (NES: INC × 3)
  let y = s.oamY[oamSlot];
  y = (y + 3) & 0xFF;
  s.oamY[oamSlot] = y;
  s.oamY[oamSlot + 1] = y;

  // Animate between pressed/unpressed at certain Y thresholds
  if (y >= 0x50 && y < 0x90) {
    s.oamTile[oamSlot] = Spring_GFXFrame_UnPressed;
  } else if (y >= 0x90 && y < 0xC0) {
    s.oamTile[oamSlot] = Spring_GFXFrame_Pressed;
  } else if (y >= 0xC0 && y < 0xD8) {
    s.oamTile[oamSlot] = Spring_GFXFrame_UnPressed;
  } else {
    s.oamTile[oamSlot] = Spring_GFXFrame_Pressed;
  }
}

function trySpawnSpringboard(s: GameState, index: number, oamSlot: number): void {
  if (s.timerEntitySpawn !== 0) return;

  // Randomized X position
  const rngIdx = s.rng[1] & 0x03;
  const baseX = SpringboardSpawnXPositions[rngIdx];
  const spawnX = (baseX + 0x10) & 0xFF;

  s.springboardSpawnedXPos[index] = spawnX;
  s.oamX[oamSlot] = spawnX;
  s.oamX[oamSlot + 1] = (spawnX + 8) & 0xFF;
  s.oamY[oamSlot] = Spring_Spawn_YPos;
  s.oamY[oamSlot + 1] = Spring_Spawn_YPos;
  s.oamTile[oamSlot] = Spring_GFXFrame_Pressed;

  // Reset spawn timer based on difficulty
  const diff = getCurrentDifficulty(s);
  s.timerEntitySpawn = SpringboardSpawnTimers[diff];
}
