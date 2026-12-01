export const SCREEN_WIDTH = 256;
export const SCREEN_HEIGHT = 240;
export const SCALE = 3;
export const TILE_SIZE = 8;

export const KEYS = {
  LEFT: ['ArrowLeft', 'a'],
  RIGHT: ['ArrowRight', 'd'],
  UP: ['ArrowUp', 'w'],
  DOWN: ['ArrowDown', 's'],
  JUMP: ['z', 'Z', ' '],
  ACTION: ['x', 'X'],
  START: ['Enter'],
  SELECT: ['Shift'],
} as const;

export enum ScreenState {
  TITLE,
  PLAYING,
  GAME_OVER,
}
