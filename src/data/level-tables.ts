// All level data tables from dk_annotated.asm, verbatim byte-for-byte.
// Each array corresponds to a labeled data block in the ASM source.

import {
  FlameEnemy_State_LadderUp,
  FlameEnemy_State_LadderDown,
  Jumpman_GFXFrame_Climbing,
  Jumpman_GFXFrame_ClimbingFlipped,
  Jumpman_GFXFrame_ClimbPlat_Frame1,
  Jumpman_GFXFrame_ClimbPlat_Frame2,
  Jumpman_GFXFrame_ClimbPlat_IsOn,
  Jumpman_GFXFrame_Walk2_HammerUp,
  Jumpman_GFXFrame_Stand_HammerUp,
  Jumpman_GFXFrame_Walk1_HammerUp,
  Jumpman_GFXFrame_Walk2_HammerDown,
  Jumpman_GFXFrame_Stand_HammerDown,
  Jumpman_GFXFrame_Walk1_HammerDown,
  EnemyDestruction_Frame1,
  EnemyDestruction_Frame2,
  EnemyDestruction_Frame3,
  EnemyDestruction_Frame4,
} from './constants';

// ============================================================
// 25M (Phase 1) Data
// ============================================================

// DATA_C08C: elevated platform data for 25M
// format: baseX, baseY, collisionOffset, xOffsetBetweenElevations, numBits, terminator($FE)
export const Phase25M_ElevatedPlatformData: number[] = [
  0x00, 0xD8, 0x00, 0x00, 0x01, 0x00,
  0x80, 0xD7, 0x04, 0x18, 0x06, 0xFE,
  0xC8, 0xBC, 0x04, -0x18 & 0xFF, 0x09, 0xFE,
  0x20, 0x9E, 0x04, 0x18, 0x09, 0xFE,
  0xC8, 0x80, 0x04, -0x18 & 0xFF, 0x09, 0xFE,
  0x20, 0x62, 0x04, 0x18, 0x09, 0xFE,
  0xC8, 0x44, 0x04, -0x18 & 0xFF, 0x06, 0xFE,
  0x80, 0x28, 0x04, 0x00, 0x01, 0xFE,
];

// Phase25MPlatformYPositions_C0BC
export const Phase25M_PlatformYPositions: number[] = [
  0xBC, 0x9E, 0x80, 0x62, 0x44, 0x28, 0xFF,
];

// Phase25MPlatforms_Hitboxes_C0C3 (DATA_C0C3)
// format: x-offset, y-offset, width, height
export const Phase25M_PlatformHitboxes: number[] = [
  0x00, 0x00,
  0x80, 0x00,  // lowest platform extended part ($80 pixels wide)
  0x00, 0x00,
  0x18, 0x00,  // small platform bits (3 tiles = $18 pixels)
];

// DATA_C0CF: platform end areas for 25M (fall-off points)
// format: X, Y, collisionOffset, $FE terminator
export const Phase25M_GapPositions: number[] = [
  0xE0, 0xBC, 0x00,
  0x10, 0x9E, 0x00,
  0xE0, 0x80, 0x00,
  0x10, 0x62, 0x00,
  0xE0, 0x44, 0x00,
  0xFE,
];

// Phase25MGaps_Hitbox_C0DF (DATA_C0DF)
export const Phase25M_GapHitboxes: number[] = [
  0x00, 0x00,
  0x10, 0x03,
];

// DATA_C0E3: ladder positions for 25M
// format: X, Y, collisionTableOffset
export const Phase25M_LadderPositions: number[] = [
  0xC8, 0xBC, 0x08,
  0xC8, 0x80, 0x04,
  0xB8, 0x74, 0x10,
  0x68, 0x58, 0x14,
  0xC8, 0x44, 0x04,
  0x60, 0xCF, 0x0C,
  0x70, 0x9B, 0x00,
  0x30, 0x9E, 0x04,
  0x50, 0x85, 0x08,
  0x80, 0x7D, 0x00,
  0x30, 0x62, 0x04,
  0x58, 0x60, 0x00,
  0x90, 0x28, 0x18,
  0xFE,
];

// DATA_C10B: ladder hitboxes for 25M
// format: x-offset, y-offset, width, height
export const Phase25M_LadderHitboxes: number[] = [
  0x00, 0x00, 0x08, 0x1D,
  0x00, 0x00, 0x08, 0x17,
  0x00, 0x00, 0x08, 0x18,
  0x00, 0x00, 0x08, 0x09,
  0x00, 0x00, 0x08, 0x0B,
  0x00, 0x00, 0x08, 0x07,
  0x00, 0x00, 0x08, 0x19,
];

// DATA_C127: ladder top positions for 25M
export const Phase25M_LadderTopPositions: number[] = [
  0xC8, 0xBC, 0x00,
  0x70, 0x9B, 0x00,
  0x30, 0x9E, 0x00,
  0xC8, 0x80, 0x00,
  0x80, 0x7D, 0x00,
  0x30, 0x62, 0x00,
  0x58, 0x60, 0x00,
  0xC8, 0x44, 0x00,
  0x90, 0x28, 0x00,
  0xFE,
];

// DATA_C143: ladder top hitbox
export const LadderTopHitbox: number[] = [
  0x00, 0x00,
  0x08, 0x0D,
];

// DATA_C147: climbing-on-platform animation frames
export const ClimbOnPlatformAnimFrames: number[] = [
  Jumpman_GFXFrame_Climbing, Jumpman_GFXFrame_Climbing,
  Jumpman_GFXFrame_ClimbingFlipped, Jumpman_GFXFrame_ClimbingFlipped,
  Jumpman_GFXFrame_ClimbPlat_Frame1, Jumpman_GFXFrame_ClimbPlat_Frame1,
  Jumpman_GFXFrame_ClimbPlat_Frame2, Jumpman_GFXFrame_ClimbPlat_Frame2,
  Jumpman_GFXFrame_ClimbPlat_Frame1, Jumpman_GFXFrame_ClimbPlat_Frame1,
  Jumpman_GFXFrame_Climbing, Jumpman_GFXFrame_Climbing,
  Jumpman_GFXFrame_ClimbPlat_IsOn, Jumpman_GFXFrame_ClimbPlat_IsOn,
];

// DATA_C159: climbing ladder animation frames
export const ClimbLadderAnimFrames: number[] = [
  Jumpman_GFXFrame_Climbing, Jumpman_GFXFrame_Climbing, Jumpman_GFXFrame_Climbing,
  Jumpman_GFXFrame_ClimbingFlipped, Jumpman_GFXFrame_ClimbingFlipped, Jumpman_GFXFrame_ClimbingFlipped,
];

// DATA_C161: broken ladder positions for 25M
export const Phase25M_BrokenLadderPositions: number[] = [
  0x60, 0xB7, 0x00,
  0x50, 0x7B, 0x00,
  0xB8, 0x5C, 0x00,
  0x68, 0x40, 0x00,
  0xFE,
];

// BrokenLadder_Hitbox_C16E
export const BrokenLadder_Hitbox: number[] = [
  0x00, 0x00,
  0x08, 0x18,
];

// DATA_C172: barrel ladder end Y destinations
export const Barrel_LadderEndY_First: number[] = [0xCA, 0xA7, 0x8E, 0x6B, 0x51];

// DATA_C177: barrel ladder X positions (first check)
export const Barrel_LadderX_First: number[] = [0x5C, 0x2C, 0x4C, 0x2C, 0x64];

// DATA_C17C: barrel ladder end Y (second check)
export const Barrel_LadderEndY_Second: number[] = [0xC6, 0xAA, 0x8C, 0x6D, 0x4D];

// DATA_C181: barrel ladder X (second check)
export const Barrel_LadderX_Second: number[] = [0xC4, 0x6C, 0x7C, 0x54, 0xC4];

// DATA_C186: Jumpman hitbox dimensions for platforms/ladders (25M)
// format: x-disp, y-disp, width, height
export const Jumpman_PlatformHitbox: number[] = [
  0x08, 0x11,
  0x0A, 0x11,
];

// DATA_C18E: Jumpman hitbox when airborne
export const Jumpman_AirborneHitbox: number[] = [
  0x08, 0x0F,
  0x0A, 0x11,
];

// DATA_C192: entity hitbox small
export const EntityHitbox_Small: number[] = [0x05, 0x01, 0x0C, 0x09];

// DATA_C196: entity hitbox medium
export const EntityHitbox_Medium: number[] = [0x05, 0x05, 0x0A, 0x0A];

// DATA_C19E: entity hitbox large
export const EntityHitbox_Large: number[] = [0x04, 0x04, 0x0C, 0x0D];

// Jumpman_HammerWalkingAnimFrames_C1A2
export const HammerWalkingAnimFrames: number[] = [
  Jumpman_GFXFrame_Walk2_HammerUp,
  Jumpman_GFXFrame_Stand_HammerUp,
  Jumpman_GFXFrame_Walk1_HammerUp,
  Jumpman_GFXFrame_Walk2_HammerDown,
  Jumpman_GFXFrame_Stand_HammerDown,
  Jumpman_GFXFrame_Walk1_HammerDown,
];

// DATA_C1A8: platform heights for hammer pickup per phase
export const HammerPlatformHeights: number[] = [
  0x03, 0x05,  // Phase 1
  0x02, 0x03,  // Phase 2 (unused)
  0x00, 0x00,  // Phase 3 (no hammers)
  0x03, 0x04,  // Phase 4
];

// HammerPickup_Hitbox_C1B0
export const HammerPickup_Hitbox: number[] = [
  0x00, 0x00,
  0x08, 0x08,
];

// DATA_C1B4: boundary positions per phase
export const PhaseBoundaryPositions: number[] = [
  0x10, 0xE0,
  0x10, 0xE0,
  0x0C, 0xE0,
  0x08, 0xE8,
];

// DATA_C1BC: bit value table
export const BitValueTable: number[] = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80];

// DATA_C1C4: 25M platform shift X positions (for barrels/flame enemies)
export const Phase25M_ShiftXPositions: number[] = [
  0x13, 0x30, 0x48, 0x60, 0x78, 0x90, 0xA8, 0xC0, 0xE0,
];

// DATA_C1CD: barrel edge drop X positions
export const Barrel_EdgeDropX: number[] = [0x13, 0xDB];

// DATA_C1CF: barrel fall Y positions
export const Barrel_FallYPositions: number[] = [0x4C, 0x6A, 0x88, 0xA6, 0xC5, 0xFE];

// DATA_C1D5: vertical toss straight-down Y positions
export const VertToss_StraightDown_Y: number[] = [0x53, 0x6B, 0x8F, 0xA7, 0xCA, 0xFE];

// DATA_C1E1: vertical toss left-and-right Y positions
export const VertToss_LeftAndRight_Y: number[] = [0x52, 0x6C, 0x8E, 0xA8, 0xCA, 0xFE];

// DATA_C1E7
export const DATA_C1E7: number[] = [0x00, 0x06, 0x08, 0x08];

// DATA_C1EB
export const DATA_C1EB = 0x19;

// EnemyDestructionAnimationFrames_C1EC
export const EnemyDestructionAnimFrames: number[] = [
  EnemyDestruction_Frame1,
  EnemyDestruction_Frame2,
  EnemyDestruction_Frame1,
  EnemyDestruction_Frame2,
  EnemyDestruction_Frame1,
  EnemyDestruction_Frame2,
  EnemyDestruction_Frame3,
  EnemyDestruction_Frame4,
  EnemyDestruction_Frame4,
  EnemyDestruction_Frame4,
];

// DATA_C1F6: max flame enemies per phase
export const MaxFlameEnemiesPerPhase: number[] = [0x02, 0x04, 0x02, 0x04];

// DATA_C1FA: phase complete platform index
export const PhaseCompletePlatformIndex: number[] = [0x07, 0x05, 0x07];

// DATA_C1FD: max entities
export const MaxEntities: number[] = [0x09, 0x03];

// DATA_C1FF: springboard spawn X positions (RNG)
export const SpringboardSpawnXPositions: number[] = [0x00, 0x00, 0x04, 0x08];

// InitialBONUSScore_C207
export const InitialBonusScore: number[] = [0x50, 0x60, 0x70, 0x80];

// ============================================================
// 75M (Phase 3) Data
// ============================================================

// DATA_C20C: 75M platform positions
// format: X, Y, collisionTableOffset
export const Phase75M_PlatformPositions: number[] = [
  0x0E, 0xD8, 0x18,
  0x0E, 0xC8, 0x04,
  0x86, 0xC8, 0x04,
  0xA6, 0xC0, 0x00,
  0xBE, 0xB8, 0x00,
  0xD6, 0xB0, 0x04,
  0x4E, 0xB0, 0x04,
  0x0E, 0xA0, 0x04,
  0xDE, 0xA0, 0x00,
  0xC6, 0x98, 0x00,
  0xAE, 0x90, 0x00,
  0x96, 0x88, 0x14,
  0xC6, 0x78, 0x0C,
  0x0E, 0x70, 0x04,
  0x46, 0x70, 0x08,
  0x8E, 0x68, 0x04,
  0xAE, 0x60, 0x00,
  0xC6, 0x58, 0x00,
  0xDE, 0x50, 0x00,
  0x66, 0x40, 0x10,
  0x86, 0x28, 0x00,
  0xFE,
];

// Phase75MPlatformYPositions_C24C
export const Phase75M_PlatformYPositions: number[] = [0xB0, 0x78, 0x60, 0x40, 0x28, 0xFF];

// DATA_C252: 75M platform hitboxes (widths)
export const Phase75M_PlatformHitboxes: number[] = [
  0x00, 0x00, 0x14, 0x00,
  0x00, 0x00, 0x1C, 0x00,
  0x00, 0x00, 0x24, 0x00,
  0x00, 0x00, 0x2C, 0x00,
  0x00, 0x00, 0x54, 0x00,
  0x00, 0x00, 0x12, 0x00,
  0x00, 0x00, 0xE4, 0x00,
];

// DATA_C26E: 75M ladder positions
export const Phase75M_LadderPositions: number[] = [
  0x18, 0xA0, 0x0C,
  0x20, 0x70, 0x10,
  0x50, 0x70, 0x14,
  0x60, 0x70, 0x14,
  0x98, 0x68, 0x08,
  0xC8, 0x78, 0x08,
  0xE0, 0xA0, 0x00,
  0xE0, 0x50, 0x0C,
  0xB0, 0x40, 0x08,
  0x90, 0x28, 0x04,
  0xFE,
];

// DATA_C28D: 75M ladder hitboxes
export const Phase75M_LadderHitboxes: number[] = [
  0x00, 0x00, 0x08, 0x10,
  0x00, 0x00, 0x08, 0x18,
  0x00, 0x00, 0x08, 0x20,
  0x00, 0x00, 0x08, 0x28,
  0x00, 0x00, 0x08, 0x30,
  0x00, 0x00, 0x08, 0x40,
];

// DATA_C2A5: 75M ladder top positions
export const Phase75M_LadderTopPositions: number[] = [
  0x18, 0xA0, 0x00,
  0x20, 0x70, 0x00,
  0x50, 0x70, 0x00,
  0x60, 0x70, 0x00,
  0x98, 0x68, 0x00,
  0xC8, 0x78, 0x00,
  0xE0, 0xA0, 0x00,
  0xE0, 0x50, 0x00,
  0xB0, 0x40, 0x00,
  0x90, 0x28, 0x00,
  0xFE,
];

// MovingPlatform_Hitbox_C2C8
export const MovingPlatform_Hitbox: number[] = [
  0x00, 0x01,
  0x12, 0x01,
];

// MovingPlatform_OAMSlots_C2CC (PlatformSprite_OAM_Slot = 12)
export const MovingPlatform_OAMSlots: number[] = [
  12 * 4,
  12 * 4 + 8,
  12 * 4 + 16,
  12 * 4 + 24,
  12 * 4 + 32,
  12 * 4 + 40,
];

// DATA_C2D2: flame enemy ladder index ranges (75M)
export const Phase75M_FlameEnemyLadderIndexes: number[] = [
  0x00,
  0x00, 0x09, 0x15, 0x18,
];

// DATA_C2D8: flame enemy ladder check data (75M)
// format: X, Y-end, state
export const Phase75M_FlameEnemyLadderData: number[] = [
  0x4C, 0x5F, FlameEnemy_State_LadderUp,
  0x5C, 0x5F, FlameEnemy_State_LadderUp,
  0xC4, 0x67, FlameEnemy_State_LadderUp,
  0x4C, 0x9F, FlameEnemy_State_LadderDown,
  0x5C, 0x9F, FlameEnemy_State_LadderDown,
  0xC4, 0x87, FlameEnemy_State_LadderDown,
  0xDC, 0x3F, FlameEnemy_State_LadderUp,
  0xDC, 0x67, FlameEnemy_State_LadderDown,
];

// ============================================================
// 100M (Phase 4) Data
// ============================================================

// DATA_C2F0: 100M platform positions
export const Phase100M_PlatformPositions: number[] = [
  0x06, 0xD8, 0x00,
  0x06, 0xB8, 0x00,
  0x16, 0x90, 0x04,
  0x1E, 0x68, 0x08,
  0x26, 0x40, 0x0C,
  0xFE,
];

// Phase100MPlatformYPositions_C300
export const Phase100M_PlatformYPositions: number[] = [0xB8, 0x90, 0x68, 0x40, 0x28, 0xFF];

// DATA_C306: 100M platform hitboxes
export const Phase100M_PlatformHitboxes: number[] = [
  0x00, 0x00, 0xF5, 0x00,
  0x00, 0x00, 0xD5, 0x00,
  0x00, 0x00, 0xC5, 0x00,
  0x00, 0x00, 0xB5, 0x00,
];

// DATA_C316: 100M ladder positions
export const Phase100M_LadderPositions: number[] = [
  0x10, 0xB8, 0x00,
  0x78, 0xB8, 0x00,
  0xE8, 0xB8, 0x00,
  0x18, 0x90, 0x04,
  0x60, 0x90, 0x04,
  0x98, 0x90, 0x04,
  0xE0, 0x90, 0x04,
  0x20, 0x68, 0x04,
  0x80, 0x68, 0x04,
  0xD8, 0x68, 0x04,
  0x28, 0x40, 0x04,
  0x48, 0x40, 0x04,
  0xB0, 0x40, 0x04,
  0xD0, 0x40, 0x04,
  0xFE,
];

// DATA_C341: 100M ladder hitboxes
export const Phase100M_LadderHitboxes: number[] = [
  0x00, 0x00, 0x08, 0x20,
  0x00, 0x00, 0x08, 0x28,
];

// DATA_C349: 100M ladder top positions
export const Phase100M_LadderTopPositions: number[] = [
  0x10, 0xB8, 0x00,
  0x78, 0xB8, 0x00,
  0xE8, 0xB8, 0x00,
  0x18, 0x90, 0x00,
  0x60, 0x90, 0x00,
  0x98, 0x90, 0x00,
  0xE0, 0x90, 0x00,
  0x20, 0x68, 0x00,
  0x80, 0x68, 0x00,
  0xD8, 0x68, 0x00,
  0x28, 0x40, 0x00,
  0x48, 0x40, 0x00,
  0xB0, 0x40, 0x00,
  0xD0, 0x40, 0x00,
  0xFE,
];

// DATA_C374: flame enemy ladder index ranges (100M)
export const Phase100M_FlameEnemyLadderIndexes: number[] = [
  0x00, 0x09, 0x1E, 0x33, 0x48, 0x54,
];

// DATA_C37A: flame enemy ladder check data (100M)
export const Phase100M_FlameEnemyLadderData: number[] = [
  0x0C, 0xA7, FlameEnemy_State_LadderUp,
  0x74, 0xA7, FlameEnemy_State_LadderUp,
  0xE4, 0xA7, FlameEnemy_State_LadderUp,
  0x0C, 0xC7, FlameEnemy_State_LadderDown,
  0x74, 0xC7, FlameEnemy_State_LadderDown,
  0xE4, 0xC7, FlameEnemy_State_LadderDown,
  0x14, 0x7F, FlameEnemy_State_LadderUp,
  0x5C, 0x7F, FlameEnemy_State_LadderUp,
  0x94, 0x7F, FlameEnemy_State_LadderUp,
  0xDC, 0x7F, FlameEnemy_State_LadderUp,
  0x1C, 0x57, FlameEnemy_State_LadderUp,
  0x7C, 0x57, FlameEnemy_State_LadderUp,
  0xD4, 0x57, FlameEnemy_State_LadderUp,
  0x14, 0xA7, FlameEnemy_State_LadderDown,
  0x5C, 0xA7, FlameEnemy_State_LadderDown,
  0x94, 0xA7, FlameEnemy_State_LadderDown,
  0xDC, 0xA7, FlameEnemy_State_LadderDown,
  0x24, 0x2F, FlameEnemy_State_LadderUp,
  0x44, 0x2F, FlameEnemy_State_LadderUp,
  0xAC, 0x2F, FlameEnemy_State_LadderUp,
  0xCC, 0x2F, FlameEnemy_State_LadderUp,
  0x1C, 0x7F, FlameEnemy_State_LadderDown,
  0x7C, 0x7F, FlameEnemy_State_LadderDown,
  0xD4, 0x7F, FlameEnemy_State_LadderDown,
  0x24, 0x57, FlameEnemy_State_LadderDown,
  0x44, 0x57, FlameEnemy_State_LadderDown,
  0xAC, 0x57, FlameEnemy_State_LadderDown,
  0xCC, 0x57, FlameEnemy_State_LadderDown,
];

// DATA_C3CE: flame enemy spawn positions (100M)
export const Phase100M_FlameEnemySpawnPositions: number[] = [
  0x08, 0xC7,
  0x10, 0xA7,
  0x18, 0x7F,
  0x20, 0x57,
  0xE8, 0xC7,
  0xE0, 0xA7,
  0xD8, 0x7F,
  0xD0, 0x57,
];

// DATA_C3DE: 100M gap edge X positions
export const Phase100M_GapEdgeX: number[] = [0x34, 0xAC, 0x44, 0xBC];

// DATA_C3E2: 100M gap edge collision
export const Phase100M_GapEdgeCollision: number[] = [0x05, 0x03, 0x0D, 0x0B];

// DATA_C3E6: 25M platform edges for flame enemies (second platform)
export const Phase25M_FlameEdges_Platform2: number[] = [0xD4, 0x0C];

// DATA_C3E8: 25M platform edges for flame enemies (first platform)
export const Phase25M_FlameEdges_Platform1: number[] = [0xE4, 0x0C];

// DATA_C3EA-C3F2: 75M platform edges for flame enemies
export const Phase75M_FlameEdges: number[][] = [
  [0x5D, 0x4B],  // platform level 2, left
  [0xCD, 0xC3],  // platform level 2, right
  [0x5D, 0x43],
  [0xE5, 0xC3],
  [0xED, 0x03],
];

// DATA_C3F4: 25M flame enemy ladder movement frequency (16-bit, bitwise)
export const Phase25M_FlameLadderFrequency: number[] = [
  0b0100100100100100,  // up: every 3 frames
  0b0111011101110111,  // down: skip every 4th frame
];

// DATA_C3F8: 100M flame enemy ladder movement frequency
export const Phase100M_FlameLadderFrequency: number[] = [
  0b0111011101110111,
  0b1111111111111111,
];

// DATA_C3FC: barrel bounce X positions (right)
export const BarrelBounce_RightX: number[] = [
  0x0B, 0x0C, 0x0D, 0x15, 0x16, 0x17, 0x18, 0x19,
  0x1A, 0x1E, 0x1F,
];

// DATA_C407: barrel bounce Y speeds
export const BarrelBounce_YSpeeds: number[] = [
  0xFF, 0xFF, 0xFF,
  0x01, 0x01, 0x01, 0x01,
  0xFF, 0xFF,
  0x01, 0x01,
];

// DATA_C412: barrel bounce X positions (left)
export const BarrelBounce_LeftX: number[] = [
  0xE4, 0xE3, 0xE2, 0xD8, 0xD7, 0xD6, 0xD5, 0xD4,
  0xD3, 0xD0, 0xCF,
];

// DATA_C41D / DATA_C420
export const DATA_C41D: number[] = [0x48, 0x84, 0xC0];
export const DATA_C420: number[] = [0x50, 0x8D, 0xC7];

// DATA_C423: misc hitbox positions
// format: X, Y pairs for oil flame, phase2(unused), lift end, DK
export const MiscHitboxPositions: number[] = [
  0x20, 0xC0,  // oil barrel flame
  0x78, 0x60,  // phase 2 unused
  0x28, 0x44,  // top-left lift end (75M)
  0x6B, 0x20,  // DK hitbox pos
];

// DATA_C433: oil barrel flame hitbox
export const OilFlameHitbox: number[] = [0x00, 0x00, 0x10, 0x08];

// DATA_C43B: lift end hitbox
export const LiftEndHitbox: number[] = [0x00, 0x00, 0x60, 0x10];

// DATA_C43F: DK hitbox
export const DKHitbox: number[] = [0x00, 0x00, 0x2A, 0x20];

// CODE_C443: barrel throw timer (difficulty based)
export const BarrelThrowTimers: number[] = [0xB0, 0xA0, 0x78, 0x68, 0x68];

// DATA_C448
export const DATA_C448: number[] = [0x88, 0x88, 0x88, 0x88, 0x88];

// DATA_C44D: DK vertical barrel toss timers (difficulty)
export const DKVertBarrelTossTimers: number[] = [0x48, 0x38, 0x28, 0x18, 0x18];

// DATA_C457: springboard spawn timers (difficulty)
export const SpringboardSpawnTimers: number[] = [0x88, 0x78, 0x64, 0x56, 0x49];

// DATA_C45C: moving platform timing 1 (difficulty)
export const MovingPlatformTiming1: number[] = [
  0b10001000, 0b10001000, 0b00100100, 0b01010101, 0b01010101,
];

// DATA_C461: moving platform timing 2 (difficulty)
export const MovingPlatformTiming2: number[] = [
  0b10001000, 0b10001000, 0b01001001, 0b01010101, 0b01010101,
];

// DATA_C466: 100M flame enemy spawn timers (difficulty)
export const Phase100M_FlameSpawnTimers: number[] = [0x40, 0x20, 0x10, 0x08, 0x01];

// DATA_C5B9: bolt Y positions (100M)
export const BoltYPositions: number[] = [0xA9, 0xA9, 0x81, 0x81, 0x59, 0x59, 0x31, 0x31];

// DATA_C5CD: bolt X positions (100M)
export const BoltXPositions: number[] = [0x3B, 0xB3, 0x3B, 0xB3, 0x3B, 0xB3, 0x38, 0xB3];

// DATA_C5C6
export const DATA_C5C6: number[] = [0x10, 0xE0, 0x00, 0x24, 0x50, 0xC0];

// DATA_C5D6-C5E1: bolt tile data
export const BoltTileData1: number[] = [0x22, 0x22, 0x22, 0x00];
export const BoltTileData2: number[] = [0x21, 0x21];
export const BoltTileData3: number[] = [0x20, 0x22, 0x22];
export const BoltTileData4: number[] = [0x22, 0x22, 0x22, 0x22, 0x21, 0x21, 0x21, 0x21];

// ============================================================
// Cross-phase pointer tables (index by PhaseNo - 1)
// ============================================================

// StagePlatformYPositionPointers_C493
export const PlatformYPositionsByPhase: (number[] | null)[] = [
  Phase25M_PlatformYPositions,  // phase 1
  null,                          // phase 2 (doesn't exist)
  Phase75M_PlatformYPositions,  // phase 3
  Phase100M_PlatformYPositions, // phase 4
];

// DATA_C46F: platform positions for phases 3,4
export const PlatformPositionsByPhase: (number[] | null)[] = [
  null,                          // phase 1 uses special elevated platform system
  null,                          // phase 2
  Phase75M_PlatformPositions,   // phase 3
  Phase100M_PlatformPositions,  // phase 4
];

// DATA_C47B: ladder positions by phase
export const LadderPositionsByPhase: (number[] | null)[] = [
  Phase25M_LadderPositions,     // phase 1
  null,                          // phase 2
  Phase75M_LadderPositions,     // phase 3
  Phase100M_LadderPositions,    // phase 4
];

// DATA_C483: ladder hitboxes by phase
export const LadderHitboxesByPhase: (number[] | null)[] = [
  Phase25M_LadderHitboxes,
  null,
  Phase75M_LadderHitboxes,
  Phase100M_LadderHitboxes,
];

// DATA_C48B: ladder top positions by phase
export const LadderTopPositionsByPhase: (number[] | null)[] = [
  Phase25M_LadderTopPositions,
  null,
  Phase75M_LadderTopPositions,
  Phase100M_LadderTopPositions,
];

// DATA_C477: platform hitboxes by phase (for 75M/100M)
export const PlatformHitboxesByPhase: (number[] | null)[] = [
  Phase25M_PlatformHitboxes,
  null,
  Phase75M_PlatformHitboxes,
  Phase100M_PlatformHitboxes,
];
