export const SCREEN_WIDTH = 240;
export const SCREEN_HEIGHT = 160;
export const SCALE = 3;
export const TILE_SIZE = 8;

// NES runs at ~60fps; per-frame physics values from PRG ROM disassembly
export const GRAVITY = 0.4;
export const JUMP_FORCE = -4.0;
export const MOVE_SPEED = 1.5;
export const CLIMB_SPEED = 1.0;
export const BARREL_SPEED_X = 1.2;
export const BARREL_FALL_SPEED = 2.5;
export const FIREBALL_SPEED = 0.75;
export const CONVEYOR_SPEED = 0.5;
export const ELEVATOR_SPEED = 0.8;
export const MAX_FALL_SPEED = 4.0;
export const HAMMER_DURATION_FRAMES = 180;
export const BONUS_TICK_FRAMES = 120;

export const KEYS = {
  LEFT: ['ArrowLeft', 'a'],
  RIGHT: ['ArrowRight', 'd'],
  UP: ['ArrowUp', 'w'],
  DOWN: ['ArrowDown', 's'],
  JUMP: ['z', 'Z', ' '],
  ACTION: ['x', 'X'],
  START: ['Enter'],
} as const;

export enum GameState {
  TITLE,
  INTRO,
  PLAYING,
  DYING,
  LEVEL_CLEAR,
  GAME_OVER,
}
