// Hitbox/collision system — 1:1 TypeScript translation of NES Donkey Kong.
//
// Source routines in reverse/dk_annotated.asm:
//   CODE_EFE8 / EFEB / EFEF / EFF3  (EFF5 inner loop)   hitbox setup + AABB compare
//   CODE_D8AD                                            position-table collision loop
//   CODE_D8EB                                            platform shift direction helper
//   CODE_D800–D8A8                                       hammer pickup collision
//   CODE_EC29 / EC44 / EC97 / ECA7                       entity collision + jump-over score
//   CODE_ED8A                                            flame enemy vs Jumpman + hammer
//   CODE_EDC5                                            misc hitboxes (oil flame, lift, DK)
//
// Hitbox descriptor format — 4 bytes, indexed via ($02),Y starting at Y=0:
//   [0] x-offset to LEFT edge   [1] y-offset to TOP edge
//   [2] x-offset to RIGHT edge  [3] y-offset to BOTTOM edge
// All coordinate arithmetic is 8-bit unsigned (wraps mod 256).
//
// DATA_C03C byte-offset → hitbox data (resolved once from pointer table):
//   0x2C  DATA_C186  Jumpman_PlatformHitbox    [0x08,0x11,0x0A,0x11]
//   0x2E  C1B0       HammerPickup_Hitbox        [0x00,0x00,0x08,0x08]
//   0x30  DATA_C192  EntityHitbox_Small         [0x05,0x01,0x0C,0x09]
//   0x3A  DATA_C19E  EntityHitbox_Large         [0x04,0x04,0x0C,0x0D]
//   0x3C  DATA_C1E7  HammerSwingHitbox          [0x00,0x06,0x08,0x08]
//   0x4A  DATA_C18E  Jumpman_AirborneHitbox     [0x08,0x0F,0x0A,0x11]
//   0x4C  DATA_C196  EntityHitbox_Medium        [0x05,0x05,0x0A,0x0A]

import { GameState } from './state';
import {
  Phase_25M, Phase_75M, Phase_100M,
  Jumpman_State_Jumping, Jumpman_State_Dead, Jumpman_State_Hammer,
  Jumpman_State_Grounded,
  Input_Left, Input_Right,
  Sound_Fanfare_Score,
  Sound_Effect2_EnemyDestruct,
  MAX_BARRELS, MAX_FLAME_ENEMIES,
} from '../data/constants';
import {
  Jumpman_PlatformHitbox,
  Jumpman_AirborneHitbox,
  EntityHitbox_Small,
  EntityHitbox_Medium,
  EntityHitbox_Large,
  HammerPickup_Hitbox,
  DATA_C1E7 as HammerSwingHitbox,
  MiscHitboxPositions,
  OilFlameHitbox,
  LiftEndHitbox,
  DKHitbox,
  MaxFlameEnemiesPerPhase,
  MaxEntities,
  LadderPositionsByPhase,
  LadderHitboxesByPhase,
} from '../data/level-tables';

const u8 = (n: number): number => n & 0xFF;

// ── Core hitbox primitives ──────────────────────────────────────────────────────

/** Stores HitboxA AABB (CODE_EFEB). */
export function setHitboxA(
  s: GameState,
  x: number,
  y: number,
  hitbox: number[],
): void {
  s.hitboxA_XLeft   = u8(x + hitbox[0]);
  s.hitboxA_YTop    = u8(y + hitbox[1]);
  s.hitboxA_XRight  = u8(x + hitbox[2]);
  s.hitboxA_YBottom = u8(y + hitbox[3]);
}

/** Stores HitboxB AABB (CODE_EFEF / EFF3). */
export function setHitboxB(
  s: GameState,
  x: number,
  y: number,
  hitbox: number[],
): void {
  s.hitboxB_XLeft   = u8(x + hitbox[0]);
  s.hitboxB_YTop    = u8(y + hitbox[1]);
  s.hitboxB_XRight  = u8(x + hitbox[2]);
  s.hitboxB_YBottom = u8(y + hitbox[3]);
}

/**
 * Unsigned AABB overlap test — CODE_F018's four BCC guards.
 * Side-effect: writes s.hitboxesXDistance and s.hitboxesYDistance (B − A, 8-bit unsigned).
 * Returns true on collision.
 */
export function compareHitboxes(s: GameState): boolean {
  s.hitboxesXDistance = u8(s.hitboxB_XLeft - s.hitboxA_XLeft);
  s.hitboxesYDistance = u8(s.hitboxB_YTop  - s.hitboxA_YTop);

  if (s.hitboxA_YBottom < s.hitboxB_YTop)   return false;
  if (s.hitboxB_YBottom < s.hitboxA_YTop)   return false;
  if (s.hitboxB_XRight  < s.hitboxA_XLeft)  return false;
  if (s.hitboxA_XRight  < s.hitboxB_XLeft)  return false;

  return true;
}

// ── Position-table loop ─────────────────────────────────────────────────────────

/**
 * Iterates a compact position table (3 bytes/entry, 0xFE terminator) and tests
 * each entry's hitbox against the pre-set HitboxA — mirrors CODE_D8AD.
 *
 * positions[] layout per entry:  X, Y, hitboxOffset
 * hitboxes[hitboxOffset..+3]:     xLeftOff, yTopOff, xRightOff, yBottomOff
 *
 * Caller must call setHitboxA() before this function.  Returns true on the
 * first overlapping entry.
 */
export function checkPlatformCollision(
  s: GameState,
  positions: number[],
  hitboxes: number[],
): boolean {
  let i = 0;
  while (i < positions.length) {
    if (positions[i] === 0xFE) break;
    const ex  = positions[i];
    const ey  = positions[i + 1];
    const off = positions[i + 2];
    i += 3;
    setHitboxB(s, ex, ey, hitboxes.slice(off, off + 4));
    if (compareHitboxes(s)) return true;
  }
  return false;
}

// ── Platform shift direction ─────────────────────────────────────────────────────

/**
 * Returns the horizontal nudge for 25M slope transitions (CODE_D8EB / CODE_D904).
 * Values: 0 = none, 1 = right, 0xFF = left (8-bit unsigned −1).
 */
export function platformShiftDirection(s: GameState): number {
  if (s.jumpmanOnPlatformFlag !== 0) return 0;
  if (s.jumpmanCurrentPlatformIndex === 0) return 0;

  if ((s.jumpmanCurrentPlatformIndex & 1) !== 0) {
    if (s.direction === Input_Right) return 0xFF;
    if (s.direction === Input_Left)  return 0x01;
  } else {
    if (s.direction === Input_Right) return 0x01;
    if (s.direction === Input_Left)  return 0xFF;
  }
  return 0;
}

// ── Ladder collision ─────────────────────────────────────────────────────────────

export function checkLadderCollision(s: GameState): boolean {
  setHitboxA(s, s.getJumpmanX(), s.getJumpmanY(), Jumpman_PlatformHitbox);

  const idx       = s.phaseNo - 1;
  const positions = LadderPositionsByPhase[idx];
  const hitboxes  = LadderHitboxesByPhase[idx];
  if (positions == null || hitboxes == null) return false;

  return checkPlatformCollision(s, positions, hitboxes);
}

// ── Entity collision driver ──────────────────────────────────────────────────────

/**
 * Sets Jumpman's entity HitboxA (EntityHitbox_Medium, DATA_C196 / index 0x4C)
 * then dispatches barrel collision + jump-over scoring (25M + 75M), flame-enemy
 * collision (all phases), and misc static hitboxes (all phases) — CODE_EC29.
 */
export function checkEntityCollision(s: GameState): void {
  setHitboxA(s, s.getJumpmanX(), s.getJumpmanY(), EntityHitbox_Medium);

  if (s.phaseNo === Phase_25M || s.phaseNo === Phase_75M) {
    checkBarrelCollision(s);
  }

  checkFlameEnemyCollision(s);
  checkMiscHitboxes(s);
}

function checkBarrelCollision(s: GameState): void {
  const maxBarrels = s.phaseNo === Phase_25M ? MaxEntities[0] : MaxEntities[1];

  for (let idx = 0; idx < maxBarrels; idx++) {
    s.barrelCurrentIndex = idx;
    setHitboxB(s, s.getBarrelX(idx), s.getBarrelY(idx), EntityHitbox_Large);

    if (compareHitboxes(s)) {
      killJumpman(s);
      return;
    }

    if (s.jumpmanState !== Jumpman_State_Jumping) continue;

    const moving = (s.direction & (Input_Left | Input_Right)) !== 0;
    if (moving) {
      if (s.hitboxesXDistance >= 3)   continue;
      if (s.jumpmanAirMoveFlag !== 0) continue;
    } else {
      if (s.hitboxesXDistance !== 0)  continue;
    }

    if (s.hitboxesYDistance < 0x18) {
      awardJumpOverScore(s);
    }
  }
}

function checkFlameEnemyCollision(s: GameState): void {
  const maxFlames = MaxFlameEnemiesPerPhase[s.phaseNo - 1] ?? 0;

  for (let idx = 0; idx < maxFlames; idx++) {
    s.flameEnemyCurrentIndex = idx;
    setHitboxB(s, s.getFlameEnemyX(idx), s.getFlameEnemyY(idx), EntityHitbox_Large);

    if (compareHitboxes(s)) {
      killJumpman(s);
      return;
    }
  }

  if (s.jumpmanState === Jumpman_State_Hammer && s.phaseNo !== Phase_25M) {
    checkHammerVsEnemies(s);
  }
}

function checkMiscHitboxes(s: GameState): void {
  if (s.phaseNo === Phase_75M && s.jumpmanState !== Jumpman_State_Grounded) return;

  const pidx = (s.phaseNo - 1) * 2;
  const mx   = MiscHitboxPositions[pidx];
  const my   = MiscHitboxPositions[pidx + 1];

  let hitbox: number[];
  switch (s.phaseNo) {
    case Phase_25M:  hitbox = OilFlameHitbox; break;
    case Phase_75M:  hitbox = LiftEndHitbox;  break;
    case Phase_100M: hitbox = DKHitbox;        break;
    default:         return;
  }

  setHitboxB(s, mx, my, hitbox);
  if (compareHitboxes(s)) { killJumpman(s); return; }

  if (s.phaseNo === Phase_75M) {
    setHitboxB(s, 0x70, 0xC9, LiftEndHitbox);
    if (compareHitboxes(s)) killJumpman(s);
  }
}

// ── Hammer pickup ────────────────────────────────────────────────────────────────

/**
 * CODE_D87D: returns true when Jumpman overlaps a hammer sprite.
 * HitboxA = hammer (HammerPickup_Hitbox / index 0x2E).
 * HitboxB = Jumpman (EntityHitbox_Small / index 0x30).
 */
export function checkHammerPickupCollision(
  s: GameState,
  hammerX: number,
  hammerY: number,
): boolean {
  setHitboxA(s, hammerX, hammerY, HammerPickup_Hitbox);
  setHitboxB(s, s.getJumpmanX(), s.getJumpmanY(), EntityHitbox_Small);
  return compareHitboxes(s);
}

// ── Hammer swing vs. enemies ─────────────────────────────────────────────────────

function checkHammerVsEnemies(s: GameState): void {
  const jx       = s.getJumpmanX();
  const jy       = s.getJumpmanY();
  const hammerUp = ((s.hammerJumpmanFrame >> 2) & 1) === 0;

  let hammerX: number;
  let hammerY: number;

  if (hammerUp) {
    hammerX = s.directionHorz === Input_Right ? u8(jx + 0x10) : u8(jx - 0x10);
    hammerY = u8(jy + 0x06);
  } else {
    hammerX = u8(jx + 0x04);
    hammerY = u8(jy - 0x10);
  }

  setHitboxA(s, hammerX, hammerY, HammerSwingHitbox);

  if (s.phaseNo === Phase_25M) {
    checkHammerVsBarrels(s);
  } else {
    checkHammerVsFlames(s);
  }
}

function checkHammerVsBarrels(s: GameState): void {
  for (let idx = 0; idx < MaxEntities[0]; idx++) {
    s.barrelCurrentIndex = idx;
    setHitboxB(s, s.getBarrelX(idx), s.getBarrelY(idx), EntityHitbox_Large);

    if (compareHitboxes(s)) {
      s.soundEffect2 = Sound_Effect2_EnemyDestruct;
      s.barrelCurrentPlatformIndex[idx] = 0;
      s.hammerDestroyingEnemy = 1;
      return;
    }
  }
  s.hammerDestroyingEnemy = 0;
}

function checkHammerVsFlames(s: GameState): void {
  const maxFlames = MaxFlameEnemiesPerPhase[s.phaseNo - 1] ?? 0;

  for (let idx = 0; idx < maxFlames; idx++) {
    s.flameEnemyCurrentIndex = idx;
    setHitboxB(s, s.getFlameEnemyX(idx), s.getFlameEnemyY(idx), EntityHitbox_Large);

    if (compareHitboxes(s)) {
      s.soundEffect2 = Sound_Effect2_EnemyDestruct;
      s.timerFlameEnemySpawn = 0x10;
      s.flameEnemyCurrentPlatformIndex[idx] = 0;
      s.flameEnemyLadderEndYPos = 0;
      s.hammerDestroyingEnemy = 1;
      return;
    }
  }
  s.hammerDestroyingEnemy = 0;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────

function killJumpman(s: GameState): void {
  s.jumpmanHeldHammerIndex = 0;
  s.jumpmanState = Jumpman_State_Dead;
}

function awardJumpOverScore(s: GameState): void {
  s.soundFanfare = Sound_Fanfare_Score;
}
