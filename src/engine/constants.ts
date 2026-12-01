export const SCREEN_WIDTH = 240;
export const SCREEN_HEIGHT = 160;
export const SCALE = 3;

export const COLORS = {
  BLACK: '#000000',
  RED: '#ff4a52',
  YELLOW: '#ffef10',
  BLUE: '#6ba5ff',
  WHITE: '#ffffff',
  PURPLE: '#ad7bff',
  ORANGE: '#ff8800',
  GIRDER: '#6b42ff',
  GIRDER_DARK: '#2121d6',
  LADDER: '#ffef10',
  SKIN: '#ffb68f',
  DK_BODY: '#2121d6',
  DK_MEDIUM: '#105ae7',
  DK_LIGHT: '#b5deff',
  MARIO_RED: '#ff4a52',
  MARIO_DARK_RED: '#de2152',
} as const;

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
  PLAYING,
  DEATH,
  LEVEL_CLEAR,
  GAME_OVER,
  HOW_HIGH,
}

export const GRAVITY = 0.5;
export const JUMP_FORCE = -4;
export const MOVE_SPEED = 1.5;
export const CLIMB_SPEED = 1;
export const BARREL_SPEED = 1.5;
export const FIREBALL_SPEED = 0.8;
