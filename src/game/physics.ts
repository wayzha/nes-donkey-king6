// 1:1 translation of CODE_EF72 gravity system from dk_annotated.asm
import { GameState } from './state';

// CODE_EF72: apply gravity to an entity (Jumpman = index 0, Springboards = index 1+)
// entityIndex: 0 = Jumpman, 1+ = springboards (ASM uses X*2 indexing)
// tempY: the entity's current Y position (TEMP_EntityYPosition, $01)
// Returns the new Y position after gravity applied.
export function applyGravity(s: GameState, entityIndex: number, tempY: number): number {
  const x = entityIndex; // ASM: ASL A / TAX → indexes into entity arrays

  if (s.entityGravityInitFlag[x] === 0) {
    // Init: set initial speeds
    s.entityDownwardSpeed[x] = 0;
    if (x === 0) {
      // Jumpman: downward sub-speed = $08
      s.entityDownwardSubSpeed[x] = 0x08;
    } else {
      // Springboards: downward sub-speed = $80
      s.entityDownwardSubSpeed[x] = 0x80;
    }
    s.entitySubYPos[x] = 0xF0;
  } else {
    // Apply gravity: increase downward speed
    let sub = s.entityDownwardSubSpeed[x];
    if (x === 0) {
      sub += 0x10; // gravity for Jumpman
    } else {
      sub += 0x30; // gravity for springboards
    }
    // Handle carry into speed byte
    if (sub > 0xFF) {
      s.entityDownwardSpeed[x] = (s.entityDownwardSpeed[x] + 1) & 0xFF;
    }
    s.entityDownwardSubSpeed[x] = sub & 0xFF;
  }

  // Apply upward Y-speed (the jump speed)
  let subPos = s.entitySubYPos[x];
  let yPos = tempY;

  // SEC / SBC Entity_UpwardSubSpeed
  let result = subPos - s.entityUpwardSubSpeed[x];
  const borrowSub = result < 0 ? 1 : 0;
  subPos = result & 0xFF;

  // SBC Entity_UpwardSpeed (with borrow)
  result = yPos - s.entityUpwardSpeed[x] - borrowSub;
  yPos = result & 0xFF;

  // CLC / ADC Entity_DownwardSubSpeed
  result = subPos + s.entityDownwardSubSpeed[x];
  const carrySub = result > 0xFF ? 1 : 0;
  subPos = result & 0xFF;

  // ADC Entity_DownwardSpeed (with carry)
  result = yPos + s.entityDownwardSpeed[x] + carrySub;
  yPos = result & 0xFF;

  s.entitySubYPos[x] = subPos;

  // INC Entity_GravityInitFlag — mark as initialized
  s.entityGravityInitFlag[x] = (s.entityGravityInitFlag[x] + 1) & 0xFF;

  return yPos;
}

// Reset gravity state for an entity (called when landing/state change)
export function resetGravity(s: GameState, entityIndex: number): void {
  s.entityGravityInitFlag[entityIndex] = 0;
  s.entityUpwardSubSpeed[entityIndex] = 0;
  s.entityUpwardSpeed[entityIndex] = 0;
  s.entityDownwardSubSpeed[entityIndex] = 0;
  s.entityDownwardSpeed[entityIndex] = 0;
  s.entitySubYPos[entityIndex] = 0;
}

// Initialize jump upward speed for Jumpman ($58 sub-pixel speed)
export function initJump(s: GameState): void {
  s.entityUpwardSubSpeed[0] = 0x58;
  s.entityUpwardSpeed[0] = 0x02; // 2 pixels + $58 sub-pixels per frame initial
  s.entityGravityInitFlag[0] = 0;
}

// GetBarrelOAM_EFD5: get OAM slot for a barrel
export function getBarrelOAMSlot(barrelIndex: number): number {
  return (barrelIndex + 3) << 4;
}

// GetFlameEnemyOAM_EFDD: get OAM slot for a flame enemy
export function getFlameEnemyOAMSlot(flameIndex: number): number {
  return (flameIndex + 1) << 4;
}
