import { GameState } from './state';
import {
  Phase_25M,
  Sound_Effect_Hit,
  PaulineBody_XPos,
  PaulineBody_YPos,
  PaulineBody_GFXFrame_Frame1,
  PaulineBody_GFXFrame_Frame2,
  Time_PaulineAnim,
  PaulineBody_OAM_Slot,
} from '../data/constants';
import {
  BarrelThrowTimers,
  DKVertBarrelTossTimers,
  BitValueTable,
} from '../data/level-tables';

// DK GFX frame codes — byte-offset indices into the ROM pointer table
// (DATA_C03C / DATA_C044 / DATA_C066) consumed by GetVRAMUpdateToBuffer_C815.
export const DK_Frame_SideToss      = 0x00;
export const DK_Frame_Stationary    = 0x02;
export const DK_Frame_Defeated1     = 0x14;
export const DK_Frame_Defeated2     = 0x16;
export const DK_Frame_PickupBarrel  = 0x3E;
export const DK_Frame_HitChestLeft  = 0x40;
export const DK_Frame_HitChestRight = 0x42;
export const DK_Frame_HoldingBarrel = 0x44;

// Tilemap byte arrays — raw 6502 background tile data for DK.
// Byte 0 = 0x46 header (6 rows × 4 tiles = 32 × 48 px), then 24 tile bytes.
// Source: Tilemap_DonkeyKong_*  labels in reverse/dk_annotated.asm.

export const Tilemap_DonkeyKong_SideToss = new Uint8Array([
  0x46,
  0x24, 0x24, 0x24, 0x89,
  0x24, 0x24, 0x8A, 0x8B,
  0x8C, 0x8D, 0x8E, 0x8F,
  0x90, 0x91, 0x92, 0x93,
  0x94, 0x95, 0x96, 0x97,
  0x98, 0x99, 0x9A, 0x9B,
]);

export const Tilemap_DonkeyKong_Stationary = new Uint8Array([
  0x46,
  0x24, 0xB2, 0x68, 0x9E,
  0xB5, 0xB6, 0x6C, 0xC7,
  0xA3, 0xA4, 0x69, 0xA6,
  0xA7, 0xA8, 0x6B, 0xAA,
  0xC9, 0xCA, 0x6D, 0xBF,
  0x24, 0xCD, 0x6A, 0xB1,
]);

export const Tilemap_DonkeyKong_PickupBarrel = new Uint8Array([
  0x46,
  0x76, 0x77, 0x78, 0x79,
  0x7A, 0x7B, 0x7C, 0x7D,
  0x7E, 0x7F, 0x80, 0x81,
  0x82, 0x83, 0x84, 0x85,
  0x24, 0x24, 0x86, 0x87,
  0x24, 0x24, 0x24, 0x88,
]);

export const Tilemap_DonkeyKong_HoldingBarrel = new Uint8Array([
  0x46,
  0x24, 0x9C, 0x9D, 0x9E,
  0x9F, 0xA0, 0xA1, 0xA2,
  0xA3, 0xA4, 0xA5, 0xA6,
  0xA7, 0xA8, 0xA9, 0xAA,
  0xAB, 0xAC, 0xAD, 0xAE,
  0x24, 0xAF, 0xB0, 0xB1,
]);

export const Tilemap_DonkeyKong_HitChestLeftHand = new Uint8Array([
  0x46,
  0xC2, 0xC3, 0x24, 0x9E,
  0xC4, 0xC5, 0xC6, 0xC7,
  0xA3, 0xB9, 0xA5, 0xA6,
  0xA7, 0xBB, 0x6B, 0xC8,
  0xC9, 0xCA, 0xCB, 0xCC,
  0x24, 0xCD, 0xCE, 0xCF,
]);

export const Tilemap_DonkeyKong_HitChestRightHand = new Uint8Array([
  0x46,
  0x24, 0xB2, 0xB3, 0xB4,
  0xB5, 0xB6, 0xB7, 0xB8,
  0xA3, 0xB9, 0x69, 0xBA,
  0xA7, 0xBB, 0xA9, 0xAA,
  0xBC, 0xBD, 0xBE, 0xBF,
  0xC0, 0xC1, 0x24, 0xB1,
]);

export const Tilemap_DonkeyKong_Defeated1 = new Uint8Array([
  0x46,
  0x24, 0x24, 0xDC, 0xDD,
  0xD4, 0xD5, 0xDE, 0xDF,
  0xD6, 0xD7, 0xE0, 0xE1,
  0xD8, 0xD9, 0xE2, 0xE3,
  0xDA, 0xDB, 0xE4, 0xE5,
  0x24, 0x24, 0xE6, 0xE7,
]);

export const Tilemap_DonkeyKong_Defeated2 = new Uint8Array([
  0x46,
  0xE8, 0xE9, 0xEA, 0xEB,
  0xEC, 0xED, 0xEE, 0xEF,
  0x24, 0xF0, 0xF1, 0xF2,
  0x24, 0xF3, 0xF4, 0xF5,
  0xF6, 0xF7, 0xF8, 0xF9,
  0xFA, 0xFB, 0xFC, 0xFD,
]);

export function getDKTilemap(frameCode: number): Uint8Array {
  switch (frameCode) {
    case DK_Frame_SideToss:      return Tilemap_DonkeyKong_SideToss;
    case DK_Frame_Stationary:    return Tilemap_DonkeyKong_Stationary;
    case DK_Frame_PickupBarrel:  return Tilemap_DonkeyKong_PickupBarrel;
    case DK_Frame_HoldingBarrel: return Tilemap_DonkeyKong_HoldingBarrel;
    case DK_Frame_HitChestLeft:  return Tilemap_DonkeyKong_HitChestLeftHand;
    case DK_Frame_HitChestRight: return Tilemap_DonkeyKong_HitChestRightHand;
    case DK_Frame_Defeated1:     return Tilemap_DonkeyKong_Defeated1;
    case DK_Frame_Defeated2:     return Tilemap_DonkeyKong_Defeated2;
    default:                     return Tilemap_DonkeyKong_Stationary;
  }
}

// GetCurrentDifficulty_EAF7: 0-4 index for all difficulty-scaled tables.
export function getCurrentDifficulty(s: GameState): number {
  let x = (s.gameMode & 0x01) + s.loopCount;
  if (x > 4) x = 4;
  return x;
}

// CODE_EBA8: buffer DK frame, decrement timer, mark scoreUpdateFlag bit 4.
function updateDKFrame(s: GameState, frameCode: number): void {
  s.kongGFXFrameCode   = frameCode;
  s.timerKongAnimation = (s.timerKongAnimation - 1) & 0xFF;
  s.scoreUpdateFlag    = (s.scoreUpdateFlag | 0x10) & 0xFF;
}

// CODE_EB85
function showChestLeft(s: GameState): void {
  s.soundEffect = Sound_Effect_Hit;
  updateDKFrame(s, DK_Frame_HitChestLeft);
}

// CODE_EB8E
function showChestRight(s: GameState): void {
  s.soundEffect = Sound_Effect_Hit;
  updateDKFrame(s, DK_Frame_HitChestRight);
}

// CODE_EB2B: dispatch chest-hit frame at specific timer breakpoints.
// Timer values not in the table fall through to RETURN_EB4E (no-op).
function checkChestHitAnimation(s: GameState, timerValue: number): void {
  if (timerValue === 0x13) { showChestLeft(s);  return; }
  if (timerValue === 0x0F) { showChestRight(s); return; }
  if (timerValue === 0x0B) { showChestLeft(s);  return; }
  if (timerValue === 0x08) { showChestRight(s); return; }
  if (timerValue === 0x04) { updateDKFrame(s, DK_Frame_Stationary); }
}

// Non-25M path: idle DK beating his chest on a fixed 0x25-frame cycle.
function animateIdleDK(s: GameState): void {
  if (s.timerKongAnimation === 0) {
    s.timerKongAnimation = 0x25; // CODE_EB4F
    return;
  }
  checkChestHitAnimation(s, s.timerKongAnimation);
}

// 25M path: DK's animation is driven by timerEntitySpawn (barrel-spawn countdown).
function animateBarrelTossDK(s: GameState): void {
  const spawnTimer = s.timerEntitySpawn;

  if (spawnTimer === 0x18) {
    // CODE_EB74: start pickup animation
    s.timerKongAnimation = 0x30;
    updateDKFrame(s, DK_Frame_PickupBarrel);
    return;
  }

  if (spawnTimer === 0x00) {
    // CODE_EB7B: show holding-barrel frame; the original JMPs to CODE_EB2B
    // with A = scoreUpdateFlag (not the timer), so no chest-hit fires here —
    // this is intentional (annotator: "won't do anything").
    s.timerKongAnimation = 0x1A;
    updateDKFrame(s, DK_Frame_HoldingBarrel);
    return;
  }

  if (s.kongTossToTheSideFlag !== 0) {
    // CODE_EBA1: one-shot side-toss frame
    updateDKFrame(s, DK_Frame_SideToss);
    s.kongTossToTheSideFlag = 0;
    s.timerKongAnimation    = 0x1A;
  }

  // CODE_EB6F: LDA Timer_KongAnimation; JMP CODE_EB2B
  checkChestHitAnimation(s, s.timerKongAnimation);
}

// CODE_EB06: main DK animation dispatcher, called once per frame.
export function handleDonkeyKong(s: GameState): void {
  if (!s.kongAnimationFlag) return;

  s.scoreUpdateFlag = s.scoreUpdateFlag & 0x0F & 0xFF;

  if (s.phaseNo >= Phase_25M + 1) {
    animateIdleDK(s);
  } else {
    animateBarrelTossDK(s);
  }
}

// RunBarrels_DA16 (CODE_DA3D): reset timerEntitySpawn after a barrel spawns.
export function resetBarrelSpawnTimer(s: GameState): void {
  s.timerEntitySpawn = BarrelThrowTimers[getCurrentDifficulty(s)];
}

// CODE_DAF7: reset timerForVertBarrelToss when barrel 0 enters VertMovement.
export function resetVertBarrelTossTimer(s: GameState): void {
  s.timerForVertBarrelToss = DKVertBarrelTossTimers[getCurrentDifficulty(s)];
}

// CODE_EAA1: 16-frame bitwise timing gate for Pauline.
// $0A = 0x08 (%00001000), $0B = 0x00 → fires once per cycle at counter == 3,
// since BitValueTable[3] = 0x08 is the only bit set in the 0x08 pattern.
function checkPaulineAnimTiming(s: GameState): boolean {
  s.paulineTimingCounter = (s.paulineTimingCounter + 1) & 0xFF;
  if (s.paulineTimingCounter >= 0x10) {
    s.paulineTimingCounter = 0;
  }
  const c = s.paulineTimingCounter;
  return c < 0x08
    ? (BitValueTable[c] & 0x08) !== 0
    : (BitValueTable[c - 8] & 0x00) !== 0;
}

// HandlePauline_EA5F: toggle Pauline's body sprite between frame 1 and frame 2.
export function handlePauline(s: GameState): void {
  if (s.timerPaulineAnimation !== 0) return;
  if (!checkPaulineAnimTiming(s)) return;

  const currentTile = s.oamTile[PaulineBody_OAM_Slot];
  let newTile: number;

  if (currentTile === PaulineBody_GFXFrame_Frame2) {
    newTile = PaulineBody_GFXFrame_Frame1;
  } else {
    s.paulineAnimationCount = (s.paulineAnimationCount + 1) & 0xFF;
    newTile = PaulineBody_GFXFrame_Frame2;
  }

  s.oamTile[PaulineBody_OAM_Slot] = newTile;
  s.oamX[PaulineBody_OAM_Slot]    = PaulineBody_XPos;
  s.oamY[PaulineBody_OAM_Slot]    = PaulineBody_YPos;

  if (s.paulineAnimationCount === 0x04) {
    s.paulineAnimationCount = 0;
    s.timerPaulineAnimation = Time_PaulineAnim;
  }
}
