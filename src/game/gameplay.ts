import { GameState } from './state';
import { handleBonusCounter, updateTimers, addScore } from './scoring';
import { handleJumpmanState } from './jumpman';
import { handleBarrels } from './barrels';
import { handleDonkeyKong, handlePauline } from './dk';
import { handleFlameSpawning, runOilBarrelFlame } from './flame-enemies';
import { runMovingPlatforms, runSpringboards } from './platforms';
import {
  Phase_25M, Phase_75M, Phase_100M,
  Jumpman_State_Dead, Jumpman_State_Hammer, Jumpman_State_Jumping,
  Jumpman_State_Falling,
  Input_Start,
  MAX_BARRELS, MAX_FLAME_ENEMIES,
  Sound_Fanfare_Score,
} from '../data/constants';
import {
  PhaseCompletePlatformIndex,
  EntityHitbox_Small,
  EntityHitbox_Medium,
  OilFlameHitbox,
  DKHitbox,
  LiftEndHitbox,
  MiscHitboxPositions,
  BoltXPositions,
  BoltYPositions,
} from '../data/level-tables';

// CODE_CE7C: main gameplay frame handler
// Calls all subsystems in the order specified by the NMI handler
export function runGameplay(s: GameState): void {
  if (s.demoActive) {
    runDemoMode(s);
  }

  if (!s.gameControlFlag) return;

  if (s.phaseCompleteFlag) return;

  handlePause(s);
  if (s.pauseFlag) return;

  processScoreSprites(s);

  const dead = s.jumpmanState === Jumpman_State_Dead;

  if (!dead) {
    checkPhaseComplete(s);
    if (s.phaseCompleteFlag) return;

    handleBonusCounter(s);

    handleJumpmanState(s);
  }

  handleDonkeyKong(s);
  handlePauline(s);

  // CODE_E1E5: flame enemy spawning (all phases, before phase-specific handlers)
  handleFlameSpawning(s);

  // CODE_EE79: check collectible items and bolts (all phases)
  if (!dead) {
    checkBolts100M(s);
  }

  // Phase-specific hazard dispatch (NES: CODE_CF01 / CODE_CF0D branch)
  if (s.phaseNo === Phase_75M) {
    // CODE_CF01: 75M — lifts + springboards + collisions
    runMovingPlatforms(s);
    runSpringboards(s);
    if (!dead) handleEntityCollisions(s);
  } else if (s.phaseNo === Phase_100M) {
    // CODE_CF0D: 100M — collisions only (no barrels, no lifts)
    if (!dead) handleEntityCollisions(s);
  } else {
    // 25M default: barrels + oil flame + collisions
    handleBarrels(s);
    runOilBarrelFlame(s);
    if (!dead) handleEntityCollisions(s);
  }

  updateTimers(s);
}

// HandlePause: check start button, toggle pause
function handlePause(s: GameState): void {
  const startPressed = !!(s.controllerInput & Input_Start);
  const startWasPressed = !!(s.controllerInputPrevious & Input_Start);

  if (startPressed && !startWasPressed) {
    if (s.pauseFlag) {
      s.pauseFlag = 0;
      s.pauseTimer = 0;
    } else {
      s.pauseFlag = 1;
    }
  }
}

// ProcessScoreSprites: float score popups upward and erase when timer expires
function processScoreSprites(s: GameState): void {
  for (let i = 0; i < 2; i++) {
    const slot = 48 + i * 2;
    if (s.oamY[slot] === 0xFF) continue; // not active

    if (s.timerScore[i] > 0) {
      // Float upward by 1 pixel per frame
      if (s.oamY[slot] > 0) {
        s.oamY[slot] = (s.oamY[slot] - 1) & 0xFF;
        s.oamY[slot + 1] = (s.oamY[slot + 1] - 1) & 0xFF;
      }
    } else {
      // Timer expired — hide
      s.oamY[slot] = 0xFF;
      s.oamY[slot + 1] = 0xFF;
    }
  }
}

// CODE_EE80: bolt check routine for 100M phase.
// Iterates through 8 bolt positions; if Jumpman's X matches and Y is within
// range (standing on the bolt's platform), either removes the bolt (awards
// 100 points) or makes Jumpman fall through the gap if already removed.
function checkBolts100M(s: GameState): void {
  if (s.phaseNo !== Phase_100M) return;
  if (!s.jumpmanActingFlag) return;

  const jx = s.getJumpmanX();
  const jy = s.getJumpmanY();

  for (let i = 0; i < 8; i++) {
    const bx = BoltXPositions[i];
    const by = BoltYPositions[i];

    // X must match exactly (NES: CMP + BNE CODE_EEE7)
    if (bx !== jx) continue;

    // Y check: by >= jy AND (by - 0x11) < jy
    if (by < jy) continue;
    if ((by - 0x11) >= jy) continue;

    if (s.boltRemovedFlag[i] !== 0) {
      // Bolt already removed — Jumpman falls through unless jumping
      if (s.jumpmanState === Jumpman_State_Jumping) return;
      s.jumpmanState = Jumpman_State_Falling;
      return;
    }

    // Can't remove bolt while falling or dead
    if (s.jumpmanState === Jumpman_State_Falling) return;
    if (s.jumpmanState === Jumpman_State_Dead) return;

    // Remove the bolt
    s.boltRemovedFlag[i] = 1;
    s.removedBoltCount++;
    addScore(s, 100);
    s.soundFanfare = Sound_Fanfare_Score;
    return;
  }
}

// CODE_D04C: check if Jumpman reached the goal platform (or all bolts removed in 100M)
function checkPhaseComplete(s: GameState): void {
  if (s.phaseCompleteFlag) return;

  if (s.phaseNo === Phase_100M) {
    // 100M: check if all bolts removed
    for (let i = 0; i < 8; i++) {
      if (s.boltRemovedFlag[i] === 0) return;
    }
    s.phaseCompleteFlag = 1;
    s.timerPhaseEnd = 0x60;
    return;
  }

  if (!s.jumpmanOnPlatformFlag) return;

  const phaseIdx = s.phaseNo - 1;
  if (phaseIdx >= 0 && phaseIdx < PhaseCompletePlatformIndex.length) {
    if (s.jumpmanCurrentPlatformIndex >= PhaseCompletePlatformIndex[phaseIdx]) {
      s.phaseCompleteFlag = 1;
      s.timerPhaseEnd = 0x60;
    }
  }
}

// Entity collision: check barrels/flames vs Jumpman
function handleEntityCollisions(s: GameState): void {
  const jx = s.getJumpmanX();
  const jy = s.getJumpmanY();

  // Barrel collisions (25M only)
  if (s.phaseNo === Phase_25M) {
    for (let i = 0; i < MAX_BARRELS; i++) {
      if (s.barrelState[i] === 0) continue;
      const bx = s.getBarrelX(i);
      const by = s.getBarrelY(i);

      // Check collision first (NES: CODE_EFEF → BNE CODE_ECA7)
      if (s.jumpmanState === Jumpman_State_Hammer) {
        if (Math.abs(jx - bx) < 16 && Math.abs(jy - by) < 16) {
          s.barrelState[i] = 0;
          s.oamY[12 + i * 4] = 0xFF;
          addScore(s, 300);
        }
        continue;
      }

      if (boxOverlap(jx + 5, jy + 1, 12, 9, bx + 5, by + 5, 10, 10)) {
        s.jumpmanState = Jumpman_State_Dead;
        return;
      }

      // Check jump-over score (CODE_EC44): only while jumping,
      // close in X, Jumpman above barrel by < 0x18 pixels
      if (s.jumpmanState === Jumpman_State_Jumping) {
        const xDist = Math.abs(jx - bx);
        const yDist = by - jy; // positive = Jumpman above barrel
        if (xDist < 8 && yDist > 0 && yDist < 0x18) {
          if (!s.barrelJumpScored[i]) {
            s.barrelJumpScored[i] = 1;
            addScore(s, 100);
          }
        }
      } else {
        // Reset scored flag when not jumping
        s.barrelJumpScored[i] = 0;
      }
    }
  }

  // Flame enemy collisions
  for (let i = 0; i < MAX_FLAME_ENEMIES; i++) {
    if (s.flameEnemyState[i] === 0) continue;
    const fx = s.getFlameEnemyX(i);
    const fy = s.getFlameEnemyY(i);

    if (s.jumpmanState === Jumpman_State_Hammer) {
      if (Math.abs(jx - fx) < 16 && Math.abs(jy - fy) < 16) {
        s.flameEnemyState[i] = 0;
        const slot = 4 + i * 4;
        s.oamY[slot] = 0xFF;
        s.oamY[slot + 1] = 0xFF;
        addScore(s, 300);
      }
    } else {
      if (boxOverlap(jx + 5, jy + 1, 12, 9, fx + 4, fy + 4, 12, 13)) {
        s.jumpmanState = Jumpman_State_Dead;
        return;
      }
    }
  }

  // Oil flame collision (25M)
  if (s.phaseNo === Phase_25M && s.flameState >= 2) {
    const ox = MiscHitboxPositions[0];
    const oy = MiscHitboxPositions[1];
    if (boxOverlap(jx + 5, jy + 1, 12, 9, ox, oy, 0x10, 0x08)) {
      s.jumpmanState = Jumpman_State_Dead;
      return;
    }
  }

  // DK collision (can't kill DK, only matters for death)
  const dkX = MiscHitboxPositions[6];
  const dkY = MiscHitboxPositions[7];
  if (s.phaseNo !== Phase_100M) {
    if (boxOverlap(jx + 5, jy + 1, 12, 9, dkX, dkY, 0x2A, 0x20)) {
      s.jumpmanState = Jumpman_State_Dead;
      return;
    }
  }

  // Lift ends (75M)
  if (s.phaseNo === Phase_75M) {
    const lx = MiscHitboxPositions[4];
    const ly = MiscHitboxPositions[5];
    if (boxOverlap(jx + 5, jy + 1, 12, 9, lx, ly, 0x60, 0x10)) {
      s.jumpmanState = Jumpman_State_Dead;
      return;
    }
  }
}

function boxOverlap(
  x1: number, y1: number, w1: number, h1: number,
  x2: number, y2: number, w2: number, h2: number
): boolean {
  return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

function runDemoMode(_s: GameState): void {
}
