// src/game/barrels.ts — 1:1 NES Donkey Kong barrel system
// ASM cross-references (dk_annotated.asm):
//   RunBarrels_DA16, HandleBarrel_State_Init_DA9C, HandleBarrel_State_HorzTossInit_DB00,
//   HandleBarrel_State_HorzMovement_DB2C, HandleBarrel_State_GoDownLadder_DC30,
//   HandleBarrel_State_VertToss_DD8B, HandleBarrel_State_DropOffPlatform_DC69,
//   HandleBarrel_State_LandedOnPlatform_DCD0, HandleBarrel_State_GoOffscreen_DD32,
//   HandleBarrel_State_GoDownPanic_DF07, PlatformAndBarrelTiming_DFE8,
//   GetEntitysPlatform_E016, CODE_E166, CODE_E05A/E048, CODE_E090, CODE_E0AE/E0F1,
//   CODE_E112, CODE_E130, CODE_DF40/DF8F, CODE_DFC3, CODE_DE86, CODE_DEA5, CODE_DBEE

import { GameState } from './state';
import {
  MAX_BARRELS,
  Barrel_AnimateFrames,
  Barrel_HorzTossXPos,
  Barrel_HorzTossYPos,
  Barrel_GFXFrame_UpLeft,
  Barrel_GFXFrame_UpRight,
  Barrel_GFXFrame_BottomLeft,
  Barrel_GFXFrame_Vertical1,
  Barrel_GFXFrame_Vertical2,
  Barrel_State_HorzMovement,
  Barrel_State_GoDownLadder,
  Barrel_State_DropOffPlatform,
  Barrel_State_LandedOnPlatform,
  Barrel_State_GoOffscreen,
  Barrel_State_GoDownPanic,
  Barrel_State_Init,
  Barrel_State_HorzTossInit,
  Barrel_State_VertMovement,
  Barrel_State_VertMovementBounce,
  Barrel_State_HorzMovementAfterVertToss,
  Barrel_VertTossPattern_StraightDown,
  Barrel_VertTossPattern_DiagonalRight,
  Barrel_VertTossPattern_LeftAndRight,
  Barrel_OAMProp,
  OAMProp_BGPriority,
  Jumpman_State_Climbing,
  Jumpman_State_Hammer,
  Sound_Effect_Hit,
} from '../data/constants';

import {
  Barrel_LadderEndY_First,
  Barrel_LadderX_First,
  Barrel_LadderEndY_Second,
  Barrel_LadderX_Second,
  Phase25M_ShiftXPositions,
  Barrel_EdgeDropX,
  Barrel_FallYPositions,
  VertToss_StraightDown_Y,
  VertToss_LeftAndRight_Y,
  BarrelBounce_RightX,
  BarrelBounce_YSpeeds,
  BarrelBounce_LeftX,
  DATA_C41D,
  DATA_C420,
  DATA_C1EB,
  BitValueTable,
  BarrelThrowTimers,
  DATA_C448,
  DKVertBarrelTossTimers,
  PlatformYPositionsByPhase,
} from '../data/level-tables';

// NES RAM fields absent from GameState (single-instance supplement).
// Barrel_AnimationTimer,X ($040D+), Entity_TimingCounter,X (ZP),
// Barrel_LadderYDestination,X (ZP), Timer_ForVertBarrelToss (ZP).
const _barrelAnimTimers    = new Uint8Array(MAX_BARRELS);
const _barrelTimingCounters = new Uint8Array(MAX_BARRELS);
const _barrelLadderYDest   = new Uint8Array(MAX_BARRELS);
let   _timerVertBarrelToss  = 0;

// GetBarrelOAM_EFD5: X = (i+3)<<4 bytes; sprite index = (i+3)*4.
function barrelOAMSprite(i: number): number {
  return (i + 3) * 4;
}

function drawBarrelOAM(s: GameState, sp: number, x: number, y: number, tile: number, prop: number): void {
  const x8 = (x + 8) & 0xFF;
  const y8 = (y + 8) & 0xFF;
  // Column-major order: slot+0=top-left, slot+1=bottom-left, slot+2=top-right, slot+3=bottom-right
  s.oamY[sp]     = y;    s.oamTile[sp]     = tile;     s.oamProp[sp]     = prop; s.oamX[sp]     = x;
  s.oamY[sp + 1] = y8;   s.oamTile[sp + 1] = tile + 1; s.oamProp[sp + 1] = prop; s.oamX[sp + 1] = x;
  s.oamY[sp + 2] = y;    s.oamTile[sp + 2] = tile + 2; s.oamProp[sp + 2] = prop; s.oamX[sp + 2] = x8;
  s.oamY[sp + 3] = y8;   s.oamTile[sp + 3] = tile + 3; s.oamProp[sp + 3] = prop; s.oamX[sp + 3] = x8;
}

function removeBarrelOAM(s: GameState, sp: number): void {
  s.oamY[sp] = s.oamY[sp + 1] = s.oamY[sp + 2] = s.oamY[sp + 3] = 0xFF;
}

function getCurrentDifficulty(s: GameState): number {
  const d = (s.gameMode & 1) + s.loopCount;
  return d > 4 ? 4 : d;
}

// PlatformAndBarrelTiming_DFE8: 16-frame cycling counter; returns true when
// the bit at counter position is set in `pattern` (both halves equal for BothBytes).
function platformTiming(s: GameState, pattern: number): boolean {
  const i = s.barrelCurrentIndex;
  let ctr = (_barrelTimingCounters[i] + 1) & 0xFF;
  if (ctr >= 0x10) ctr = 0;
  _barrelTimingCounters[i] = ctr;
  const bitIdx = ctr < 8 ? ctr : ctr - 8;
  return (BitValueTable[bitIdx] & pattern) !== 0;
}

// GetEntitysPlatform_E016: Y-pos → platform index 1–7.
// Platform 1 = bottom (Y≈0xBC on 25M), 6 = top; 7 = sentinel above all.
function getEntitysPlatform(s: GameState, yPos: number): number {
  const yTable = PlatformYPositionsByPhase[s.phaseNo - 1];
  if (!yTable) return 7;
  const y8 = yPos & 0xFF;
  let plat = 1;
  for (let i = 0; i < yTable.length; i++) {
    const ty = yTable[i] & 0xFF;
    if (ty === 0xFF) return 7;
    if (y8 >= ty) return plat;
    plat++;
  }
  return 7;
}

function countEntitiesOnPlatforms(s: GameState): void {
  s.entitiesPerPlatform.fill(0);
  for (let i = 0; i < MAX_BARRELS; i++) {
    const p = s.barrelCurrentPlatformIndex[i];
    if (p !== 0) s.entitiesPerPlatform[p] = (s.entitiesPerPlatform[p] + 1) & 0xFF;
  }
  const jp = s.jumpmanCurrentPlatformIndex;
  if (jp !== 7) {
    s.entitiesPerPlatform[jp] = (s.entitiesPerPlatform[jp] + 1) & 0xFF;
    if (s.jumpmanState === Jumpman_State_Hammer)
      s.entitiesPerPlatform[jp] = (s.entitiesPerPlatform[jp] + 1) & 0xFF;
  }
}

// CODE_E05A: returns 0 if xPos hits a platform-shift column; 1 otherwise.
// Platforms 1 and 6 restrict to the last 5 entries of Phase25M_ShiftXPositions.
function checkShiftX(s: GameState, xPos: number): number {
  const plat  = s.barrelCurrentPlatformIndex[s.barrelCurrentIndex];
  const start = (plat === 1 || plat === 6) ? 4 : 0;
  const x8    = xPos & 0xFF;
  for (let j = start; j < Phase25M_ShiftXPositions.length; j++) {
    if ((Phase25M_ShiftXPositions[j] & 0xFF) === x8) return 0;
  }
  return 1;
}

// CODE_E048: returns 1 (add to Y) only for HorzMovement barrel at a shift column.
function getYShift(s: GameState): number {
  const i = s.barrelCurrentIndex;
  if (s.barrelState[i] !== Barrel_State_HorzMovement) return 0;
  if (s.barrelShiftDownFlag[i] !== 0) return 0;
  return 1;
}

// CODE_E090: returns 1 if xPos equals the platform's edge-drop column; 0 otherwise.
// Odd platform → DATA_C1CD[0], even → DATA_C1CD[1].
function checkEdgeDrop(s: GameState, xPos: number): number {
  const plat    = s.barrelCurrentPlatformIndex[s.barrelCurrentIndex];
  const edgeIdx = (plat & 1) !== 0 ? 0 : 1;
  return (Barrel_EdgeDropX[edgeIdx] & 0xFF) === (xPos & 0xFF) ? 1 : 0;
}

// CODE_E0AE/E0F1: returns true when xPos hits a ladder column for the current
// platform.  Also sets _barrelLadderYDest[i] to the ladder's end Y.
function checkLadder(s: GameState, xPos: number): boolean {
  const i    = s.barrelCurrentIndex;
  const plat = s.barrelCurrentPlatformIndex[i];
  if (plat < 2 || plat > 6) return false;

  const idx = plat - 2;
  const x8  = xPos & 0xFF;

  if ((Barrel_LadderX_First[idx] & 0xFF) === x8) {
    _barrelLadderYDest[i] = Barrel_LadderEndY_First[idx] & 0xFF;
    return true;
  }
  if ((Barrel_LadderX_Second[idx] & 0xFF) === x8) {
    _barrelLadderYDest[i] = Barrel_LadderEndY_Second[idx] & 0xFF;
    return true;
  }
  if (plat === 4 && x8 === 0xC4) { _barrelLadderYDest[i] = 0x89; return true; }
  if (plat === 5 && x8 === 0xB4) { _barrelLadderYDest[i] = 0x71; return true; }
  return false;
}

// CODE_E112: scan `table` (0xFE-terminated) for yPos; returns [hit, tableIndex].
function checkPlatformHit(yPos: number, table: number[]): [boolean, number] {
  const y8 = yPos & 0xFF;
  for (let i = 0; i < table.length; i++) {
    if ((table[i] & 0xFF) === 0xFE) return [false, 0];
    if ((table[i] & 0xFF) === y8)   return [true, i];
  }
  return [false, 0];
}

// CODE_E130: returns 1 when barrel platform index ≤ Jumpman's (barrel same/below);
// 0 when barrel platform index > Jumpman's (barrel physically above Jumpman).
function barrelVsJumpmanPlatform(s: GameState): number {
  const diff = s.barrelCurrentPlatformIndex[s.barrelCurrentIndex] - s.jumpmanCurrentPlatformIndex;
  return diff <= 0 ? 1 : 0;
}

// CODE_DBEE: advance horizontal rolling animation every Barrel_AnimateFrames frames.
// Odd platform: +4 (clockwise, $80→$84→$88→$8C→$80).
// Even platform: −4 (counter-clockwise, $8C→$88→$84→$80→$8C).
function animateBarrel(s: GameState): void {
  const i = s.barrelCurrentIndex;
  _barrelAnimTimers[i] = (_barrelAnimTimers[i] + 1) & 0xFF;
  if (_barrelAnimTimers[i] < Barrel_AnimateFrames) return;
  _barrelAnimTimers[i] = 0;

  const plat = s.barrelCurrentPlatformIndex[i];
  let frame  = s.barrelGFXFrame[i];
  if ((plat & 1) !== 0) {
    frame = (frame + 4) & 0xFF;
    if (frame < Barrel_GFXFrame_UpLeft || frame >= Barrel_GFXFrame_Vertical1)
      frame = Barrel_GFXFrame_UpLeft;
  } else {
    frame = (frame - 4) & 0xFF;
    if (frame < Barrel_GFXFrame_UpLeft || frame >= Barrel_GFXFrame_Vertical1)
      frame = Barrel_GFXFrame_BottomLeft;
  }
  s.barrelGFXFrame[i] = frame;
}

// CODE_DE86: for StraightDown vertical toss, add 1 extra downward pixel
// when barrel Y falls within any of the three platform-proximity ranges in
// DATA_C41D/C420 ([0x48,0x50), [0x84,0x8D), [0xC0,0xC7)).
function accelerateStraightDown(pattern: number, tempY: number): number {
  if (pattern !== Barrel_VertTossPattern_StraightDown) return tempY;
  const y = tempY & 0xFF;
  for (let j = 0; j < DATA_C41D.length; j++) {
    if (y >= (DATA_C41D[j] & 0xFF) && y < (DATA_C420[j] & 0xFF))
      return (y + 1) & 0xFF;
  }
  return y;
}

// CODE_DFC3: apply BG-priority to barrel OAM when on platform 1 and X < $30
// so the barrel sprite renders behind the oil-drum background tile.
function setBGPriorityIfLow(s: GameState): void {
  const i  = s.barrelCurrentIndex;
  if (s.barrelCurrentPlatformIndex[i] !== 1) return;
  const sp = barrelOAMSprite(i);
  if (s.oamX[sp] >= 0x30) return;
  const prop = Barrel_OAMProp | OAMProp_BGPriority;
  s.oamProp[sp] = s.oamProp[sp + 1] = s.oamProp[sp + 2] = s.oamProp[sp + 3] = prop;
}

// CODE_DF40/DF8F: trigger GoDownPanic on a barrel when Jumpman has a hammer
// and ≥5 entities occupy platform 3 or 5.  Computes escape Y via DATA_C1EB shifts.
function checkPanic(s: GameState): void {
  if (s.barrelEscapeYDestination !== 0) return;
  if (s.jumpmanState !== Jumpman_State_Hammer) return;

  const jp = s.jumpmanCurrentPlatformIndex;
  const targetPlat = jp === 3 ? 3 : jp === 5 ? 5 : 0;
  if (targetPlat === 0 || s.entitiesPerPlatform[targetPlat] < 5) return;

  for (let j = 0; j < MAX_BARRELS; j++) {
    if (s.barrelState[j] !== Barrel_State_HorzMovement) continue;
    if (s.barrelCurrentPlatformIndex[j] !== targetPlat) continue;

    s.barrelState[j] = Barrel_State_GoDownPanic;
    s.barrelCurrentPlatformIndex[j] = (s.barrelCurrentPlatformIndex[j] - 1) & 0xFF;

    const sp = barrelOAMSprite(j);
    const bx = s.oamX[sp] & 0xFF;
    const by = s.oamY[sp] & 0xFF;

    let testX  = DATA_C1EB & 0xFF;
    let shifts = 0;
    while ((bx & 0xFF) > (testX & 0xFF)) { testX = (testX + 0x18) & 0xFF; shifts++; }
    s.barrelEscapeYDestination = ((by + shifts * 2 + 0x15) & 0xFF);
    return;
  }
}

function handleBarrelInit(s: GameState): void {
  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  drawBarrelOAM(s, sp, 0x30, 0x30, Barrel_GFXFrame_Vertical1, Barrel_OAMProp);

  if (s.timerBarrelHold !== 0) return;

  s.barrelState[i] = Barrel_State_HorzTossInit;
  _barrelTimingCounters[i] = 0;

  if (s.flameState === 0) {
    if (i !== 0) return;
    s.barrelState[i] = Barrel_State_VertMovement;
    s.barrelVertTossPattern[i] = Barrel_VertTossPattern_StraightDown;
    _resetVertTossTimer(s);
    return;
  }

  if (i !== 0) return;
  if (_timerVertBarrelToss !== 0) return;

  s.barrelState[i] = Barrel_State_VertMovement;
  s.barrelVertTossPattern[i] =
    (s.barrelVertTossPattern[i] & 0xFF) !== Barrel_VertTossPattern_StraightDown
      ? Barrel_VertTossPattern_LeftAndRight
      : Barrel_VertTossPattern_StraightDown;
  _resetVertTossTimer(s);
}

function _resetVertTossTimer(s: GameState): void {
  _timerVertBarrelToss = DKVertBarrelTossTimers[getCurrentDifficulty(s)];
}

function handleBarrelHorzTossInit(s: GameState): void {
  if (!platformTiming(s, 0x55)) return;
  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  drawBarrelOAM(s, sp, Barrel_HorzTossXPos, Barrel_HorzTossYPos, Barrel_GFXFrame_UpRight, Barrel_OAMProp);
  s.kongTossToTheSideFlag = (s.kongTossToTheSideFlag + 1) & 0xFF;
  s.barrelState[i]        = Barrel_State_HorzMovement;
  s.barrelGFXFrame[i]     = Barrel_GFXFrame_UpRight;
}

function handleBarrelHorzMovement(s: GameState): void {
  if (!platformTiming(s, 0xFF)) return;

  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  let bx   = s.oamX[sp];
  let by   = s.oamY[sp];

  const plat = getEntitysPlatform(s, by);
  s.barrelCurrentPlatformIndex[i] = plat & 0xFF;

  bx = (plat & 1) === 0 ? (bx + 1) & 0xFF : (bx - 1) & 0xFF;

  s.barrelShiftDownFlag[i] = checkShiftX(s, bx);
  by = (by + getYShift(s)) & 0xFF;

  animateBarrel(s);
  drawBarrelOAM(s, sp, bx, by, s.barrelGFXFrame[i], Barrel_OAMProp);

  if (checkLadder(s, bx)) {
    const diff    = getCurrentDifficulty(s);
    const rngMask = DATA_C448[diff];
    if ((rngMask & s.rng[1]) === 0) {
      const lowerPlat = (s.barrelCurrentPlatformIndex[i] - 1) & 0xFF;
      if (s.entitiesPerPlatform[lowerPlat] < 4) {
        const shouldDescend = (() => {
          if (s.jumpmanState === Jumpman_State_Climbing) {
            if (by >= s.oamY[0]) {
              return ((by + 0x0F) & 0xFF) < s.oamY[0];
            }
            return true;
          }
          return true;
        })();
        if (shouldDescend) {
          s.barrelState[i] = Barrel_State_GoDownLadder;
          s.barrelCurrentPlatformIndex[i] = (s.barrelCurrentPlatformIndex[i] - 1) & 0xFF;
          return;
        }
      }
    }
  }

  if (checkEdgeDrop(s, bx) !== 0) {
    s.barrelState[i] = Barrel_State_DropOffPlatform;
    return;
  }

  checkPanic(s);

  if (s.barrelCurrentPlatformIndex[i] !== 1) return;

  setBGPriorityIfLow(s);

  if ((bx & 0xFF) > 0x20) return;
  drawBarrelOAM(s, sp, bx, by, s.barrelGFXFrame[i], Barrel_OAMProp);
  removeBarrelOAM(s, sp);
  s.barrelCurrentPlatformIndex[i] = 0;
  s.flameState   = 1;
  s.soundEffect  = Sound_Effect_Hit;
}

function handleBarrelGoDownLadder(s: GameState): void {
  if (!platformTiming(s, 0x55)) return;

  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  let bx   = s.oamX[sp];
  let by   = (s.oamY[sp] + 1) & 0xFF;

  const tile = s.barrelGFXFrame[i] === Barrel_GFXFrame_Vertical1
    ? Barrel_GFXFrame_Vertical2
    : Barrel_GFXFrame_Vertical1;
  s.barrelGFXFrame[i] = tile;
  drawBarrelOAM(s, sp, bx, by, tile, Barrel_OAMProp);

  if ((by & 0xFF) === (_barrelLadderYDest[i] & 0xFF))
    s.barrelState[i] = Barrel_State_HorzMovement;
}

function handleBarrelDropOffPlatform(s: GameState): void {
  if (!platformTiming(s, 0xFF)) return;

  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  let bx   = s.oamX[sp];
  let by   = (s.oamY[sp] + 1) & 0xFF;

  if ((by & 1) !== 0) {
    bx = (s.barrelCurrentPlatformIndex[i] & 1) !== 0
      ? (bx - 1) & 0xFF
      : (bx + 1) & 0xFF;
  }

  animateBarrel(s);
  drawBarrelOAM(s, sp, bx, by, s.barrelGFXFrame[i], Barrel_OAMProp);

  const [hit, platIdx] = checkPlatformHit(by, Barrel_FallYPositions);
  if (!hit) return;

  s.barrelCurrentPlatformIndex[i] = (platIdx + 1) & 0xFF;
  s.barrelState[i] = Barrel_State_LandedOnPlatform;

  if (barrelVsJumpmanPlatform(s) === 0 && (s.rng[1] & 1) !== 0) {
    s.barrelState[i] = Barrel_State_GoOffscreen;
    return;
  }
  const lowerPlat = (s.barrelCurrentPlatformIndex[i] - 1) & 0xFF;
  if (s.entitiesPerPlatform[lowerPlat] >= 4)
    s.barrelState[i] = Barrel_State_GoOffscreen;
}

function handleBarrelLandedOnPlatform(s: GameState): void {
  if (!platformTiming(s, 0x77)) return;

  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  let bx   = s.oamX[sp];
  let by   = s.oamY[sp];

  const plat = getEntitysPlatform(s, by);
  s.barrelCurrentPlatformIndex[i] = plat & 0xFF;

  let matchIdx = -1;
  if ((plat & 1) !== 0) {
    bx = (bx - 1) & 0xFF;
    for (let k = 0; k < BarrelBounce_LeftX.length; k++) {
      if ((BarrelBounce_LeftX[k] & 0xFF) === (bx & 0xFF)) { matchIdx = k; break; }
    }
  } else {
    bx = (bx + 1) & 0xFF;
    for (let k = 0; k < BarrelBounce_RightX.length; k++) {
      if ((BarrelBounce_RightX[k] & 0xFF) === (bx & 0xFF)) { matchIdx = k; break; }
    }
  }

  if (matchIdx >= 0) {
    // BarrelBounce_YSpeeds: 0xFF = −1 (up), 0x01 = +1 (down) in 8-bit arithmetic
    by = (by + BarrelBounce_YSpeeds[matchIdx]) & 0xFF;
    if (matchIdx === 10) s.barrelState[i] = Barrel_State_HorzMovement;
  }

  animateBarrel(s);
  drawBarrelOAM(s, sp, bx, by, s.barrelGFXFrame[i], Barrel_OAMProp);
}

function handleBarrelGoOffscreen(s: GameState): void {
  if (!platformTiming(s, 0x55)) return;

  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  let bx   = s.oamX[sp];
  let by   = s.oamY[sp];

  const plat = getEntitysPlatform(s, by);
  s.barrelCurrentPlatformIndex[i] = plat & 0xFF;

  let atEdge: boolean;
  if ((plat & 1) !== 0) {
    bx = (bx + 1) & 0xFF;
    if ((by & 0xFF) === 0xEC) by = (by - 1) & 0xFF;
    atEdge = (bx & 0xFF) === 0xF4;
  } else {
    bx = (bx - 1) & 0xFF;
    if ((by & 0xFF) === 0x14) by = (by - 1) & 0xFF;
    atEdge = (bx & 0xFF) === 0x00;
  }

  if (atEdge) {
    removeBarrelOAM(s, sp);
    s.barrelCurrentPlatformIndex[i] = 0;
    return;
  }
  animateBarrel(s);
  drawBarrelOAM(s, sp, bx, by, s.barrelGFXFrame[i], Barrel_OAMProp);
}

function handleBarrelGoDownPanic(s: GameState): void {
  if (!platformTiming(s, 0x55)) return;

  const i  = s.barrelCurrentIndex;
  const sp = barrelOAMSprite(i);
  let bx   = s.oamX[sp];
  let by   = (s.oamY[sp] + 1) & 0xFF;

  const tile = s.oamTile[sp] === Barrel_GFXFrame_Vertical1
    ? Barrel_GFXFrame_Vertical2
    : Barrel_GFXFrame_Vertical1;

  drawBarrelOAM(s, sp, bx, by, tile, Barrel_OAMProp);

  if ((by & 0xFF) >= (s.barrelEscapeYDestination & 0xFF)) {
    s.barrelState[i]         = Barrel_State_HorzMovement;
    s.barrelEscapeYDestination = 0;
  }
}

function handleBarrelVertToss(s: GameState): void {
  const i       = s.barrelCurrentIndex;
  const pattern = s.barrelVertTossPattern[i];

  if (s.barrelState[i] === Barrel_State_HorzMovementAfterVertToss) {
    _handleHorzAfterVert(s);
    return;
  }

  if (s.barrelState[i] === Barrel_State_VertMovement) {
    const yTable = pattern === Barrel_VertTossPattern_LeftAndRight
      ? VertToss_LeftAndRight_Y
      : VertToss_StraightDown_Y;

    const sp             = barrelOAMSprite(i);
    // NES: Y is incremented BEFORE the platform check (CODE_DE1A: ADC OAM_Y)
    const nextY          = (s.oamY[sp] + 1) & 0xFF;
    const [hit, platIdx] = checkPlatformHit(nextY, yTable);

    if (hit) {
      if (platIdx === 4) {
        s.barrelState[i]               = Barrel_State_HorzMovementAfterVertToss;
        s.barrelVertTossLandingXPos[i] = s.oamX[sp] & 0xFF;
        return;
      }
      _barrelTimingCounters[i] = 1;
      s.barrelState[i]         = Barrel_State_VertMovementBounce;
    }
  }

  const sp = barrelOAMSprite(i);

  if (s.barrelState[i] === Barrel_State_VertMovementBounce) {
    // $20 = %00100000: skip the bounce freeze every 8th frame
    if (!platformTiming(s, 0x20)) {
      _vertTossHorzAndDraw(s, pattern, s.oamY[sp] & 0xFF, sp);
      return;
    }
    s.barrelState[i] = Barrel_State_VertMovement;
    if (pattern === Barrel_VertTossPattern_LeftAndRight) {
      s.barrelVertTossHorzMovementDir[i] =
        s.barrelVertTossHorzMovementDir[i] !== 0 ? 0 : 1;
    }
  }

  if (!platformTiming(s, 0xFF)) return;

  let by = accelerateStraightDown(pattern, (s.oamY[sp] + 1) & 0xFF);
  _vertTossHorzAndDraw(s, pattern, by, sp);
}

function _vertTossHorzAndDraw(s: GameState, pattern: number, by: number, sp: number): void {
  const i  = s.barrelCurrentIndex;
  let   bx = s.oamX[sp];

  if (pattern === Barrel_VertTossPattern_DiagonalRight) {
    bx = (bx + 1) & 0xFF;
  } else if (pattern === Barrel_VertTossPattern_LeftAndRight && (by & 1) !== 0) {
    bx = s.barrelVertTossHorzMovementDir[i] === 0
      ? (bx + 2) & 0xFF
      : (bx - 2) & 0xFF;
  }

  const tile = s.barrelGFXFrame[i] === Barrel_GFXFrame_Vertical1
    ? Barrel_GFXFrame_Vertical2
    : Barrel_GFXFrame_Vertical1;
  s.barrelGFXFrame[i] = tile;
  drawBarrelOAM(s, sp, bx, by, tile, Barrel_OAMProp);
}

// CODE_DEA5: lateral slide left after landing on the bottom platform from a vert toss.
// Y adjustments at specific travel distances simulate a landing bounce arc.
function _handleHorzAfterVert(s: GameState): void {
  const i      = s.barrelCurrentIndex;
  const sp     = barrelOAMSprite(i);
  let bx       = (s.oamX[sp] - 1) & 0xFF;
  let by       = s.oamY[sp];
  const landX  = s.barrelVertTossLandingXPos[i] & 0xFF;
  const travel = (landX - bx) & 0xFF;

  if (travel === 1 || travel === 2) {
    by = (by - 1) & 0xFF;
  } else if (travel === 11 || travel === 12) {
    by = (by + 1) & 0xFF;
  } else if (travel === 3 && s.barrelVertTossPattern[i] === Barrel_VertTossPattern_StraightDown) {
    s.barrelState[i]               = Barrel_State_HorzMovement;
    s.barrelVertTossHorzMovementDir[i] = 0;
    drawBarrelOAM(s, sp, bx, by, Barrel_GFXFrame_UpRight, Barrel_OAMProp);
    return;
  } else if (travel === 13) {
    s.barrelState[i]               = Barrel_State_HorzMovement;
    s.barrelVertTossHorzMovementDir[i] = 0;
    drawBarrelOAM(s, sp, bx, by, Barrel_GFXFrame_UpRight, Barrel_OAMProp);
    return;
  }

  s.barrelGFXFrame[i] = Barrel_GFXFrame_UpRight;
  drawBarrelOAM(s, sp, bx, by, Barrel_GFXFrame_UpRight, Barrel_OAMProp);
}

function runBarrelState(s: GameState): void {
  const state = s.barrelState[s.barrelCurrentIndex];
  switch (state) {
    case Barrel_State_Init:                       handleBarrelInit(s);             break;
    case Barrel_State_HorzTossInit:               handleBarrelHorzTossInit(s);     break;
    case Barrel_State_HorzMovement:               handleBarrelHorzMovement(s);     break;
    case Barrel_State_GoDownLadder:               handleBarrelGoDownLadder(s);     break;
    case Barrel_State_VertMovement:
    case Barrel_State_VertMovementBounce:
    case Barrel_State_HorzMovementAfterVertToss:  handleBarrelVertToss(s);         break;
    case Barrel_State_DropOffPlatform:            handleBarrelDropOffPlatform(s);  break;
    case Barrel_State_LandedOnPlatform:           handleBarrelLandedOnPlatform(s); break;
    case Barrel_State_GoOffscreen:                handleBarrelGoOffscreen(s);      break;
    case Barrel_State_GoDownPanic:                handleBarrelGoDownPanic(s);      break;
  }
}

export function handleBarrels(s: GameState): void {
  if (_timerVertBarrelToss > 0) _timerVertBarrelToss--;
  countEntitiesOnPlatforms(s);

  for (let i = 0; i < MAX_BARRELS; i++) {
    s.barrelCurrentIndex = i;
    const sp = barrelOAMSprite(i);
    if (s.oamY[sp] === 0xFF) {
      if (s.timerEntitySpawn !== 0) continue;
      s.barrelState[i]    = Barrel_State_Init;
      s.timerBarrelHold   = 0x10;
      const diff          = getCurrentDifficulty(s);
      s.timerEntitySpawn  = BarrelThrowTimers[diff];
    }
    runBarrelState(s);
  }
}

export function initBarrel(s: GameState, index: number): void {
  if (index < 0 || index >= MAX_BARRELS) return;
  s.barrelState[index]                   = Barrel_State_Init;
  s.barrelCurrentPlatformIndex[index]    = 0;
  s.barrelGFXFrame[index]               = Barrel_GFXFrame_Vertical1;
  s.barrelShiftDownFlag[index]           = 0;
  s.barrelVertTossHorzMovementDir[index] = 0;
  s.barrelVertTossPattern[index]         = Barrel_VertTossPattern_StraightDown;
  s.barrelVertTossLandingXPos[index]     = 0;
  _barrelAnimTimers[index]               = 0;
  _barrelTimingCounters[index]           = 0;
  _barrelLadderYDest[index]             = 0;
  drawBarrelOAM(s, barrelOAMSprite(index), 0x30, 0x30, Barrel_GFXFrame_Vertical1, Barrel_OAMProp);
}
