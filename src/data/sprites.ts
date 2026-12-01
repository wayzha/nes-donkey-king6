// Sprite definitions from dk_annotated.asm entity init data tables.
// Phase*_EntityInitData format: X, Y, Tile, RowsCols, OAMSlot, DrawMode
// $FE = terminator, DrawMode $04 = erase, $00 = draw

import {
  PaulineHead_OAM_Slot,
  PaulineBody_OAM_Slot,
  PaulineHead_Tile,
  PaulineBody_GFXFrame_Frame2,
  Barrel_OAM_Slot,
  Hammer_OAM_Slot,
  Hammer_GFXFrame_HammerUp,
  Score_OAM_Slot,
  Jumpman_OAM_Slot,
  Jumpman_GFXFrame_Stand,
  FlameEnemy_OAM_Slot,
  FlameEnemy_GFXFrame_Frame1,
  Flame_OAM_Slot,
  PlatformSprite_OAM_Slot,
  PlatformSprite_Tile,
} from './constants';

export interface EntityInitEntry {
  x: number;
  y: number;
  tile: number;
  rowsCols: number; // high nibble = rows, low nibble = cols
  oamSlot: number;
  drawMode: number; // 0x00 = draw, 0x04 = erase
}

function parseEntityInitData(raw: number[]): EntityInitEntry[] {
  const entries: EntityInitEntry[] = [];
  for (let i = 0; i < raw.length; i += 6) {
    if (raw[i] === 0xFE) break;
    entries.push({
      x: raw[i],
      y: raw[i + 1],
      tile: raw[i + 2],
      rowsCols: raw[i + 3],
      oamSlot: raw[i + 4],
      drawMode: raw[i + 5],
    });
  }
  return entries;
}

// Phase25M_EntityInitData_C4B3
const Phase25M_EntityInitRaw: number[] = [
  0x00, 0x00, 0x01, 0x06, PaulineHead_OAM_Slot * 4, 0x04,
  0x50, 0x18, PaulineHead_Tile, 0x12, PaulineHead_OAM_Slot * 4, 0x00,
  0x50, 0x20, PaulineBody_GFXFrame_Frame2, 0x22, PaulineBody_OAM_Slot * 4, 0x00,
  0x00, 0x00, 0x03, 0x2C, Barrel_OAM_Slot * 4, 0x04,
  0x20, 0x7F, Hammer_GFXFrame_HammerUp, 0x21, Hammer_OAM_Slot * 4, 0x00,
  0x20, 0x46, Hammer_GFXFrame_HammerUp, 0x21, Hammer_OAM_Slot * 4 + 8, 0x00,
  0x00, 0x00, 0x01, 0x04, Score_OAM_Slot * 4, 0x04,
  0x00, 0x00, 0x00, 0x04, Jumpman_OAM_Slot * 4, 0x04,
  0x30, 0xC7, 0x04, 0x22, Jumpman_OAM_Slot * 4, 0x00,
  0x00, 0x00, 0x02, 0x08, FlameEnemy_OAM_Slot * 4, 0x04,
  0x00, 0x00, 0x02, 0x02, Flame_OAM_Slot * 4, 0x04,
  0xFE,
];

// Phase75M_EntityInitData_C4F6
const Phase75M_EntityInitRaw: number[] = [
  0x00, 0x00, 0x01, 0x06, PaulineHead_OAM_Slot * 4, 0x04,
  0x50, 0x18, PaulineHead_Tile, 0x12, PaulineHead_OAM_Slot * 4, 0x00,
  0x50, 0x20, PaulineBody_GFXFrame_Frame2, 0x22, PaulineBody_OAM_Slot * 4, 0x00,
  0x00, 0x00, 0x03, 0x0C, PlatformSprite_OAM_Slot * 4, 0x04,
  0x30, 0x78, PlatformSprite_Tile, 0x12, PlatformSprite_OAM_Slot * 4, 0x00,
  0x30, 0xA8, PlatformSprite_Tile, 0x12, (PlatformSprite_OAM_Slot + 2) * 4, 0x00,
  0x30, 0x49, PlatformSprite_Tile, 0x12, (PlatformSprite_OAM_Slot + 4) * 4, 0x00,
  0x70, 0x70, PlatformSprite_Tile, 0x12, (PlatformSprite_OAM_Slot + 6) * 4, 0x00,
  0x70, 0xA0, PlatformSprite_Tile, 0x12, (PlatformSprite_OAM_Slot + 8) * 4, 0x00,
  0x70, 0xD7, PlatformSprite_Tile, 0x12, (PlatformSprite_OAM_Slot + 10) * 4, 0x00,
  0x00, 0x00, 0x23, 0x02, 0x40, 0x04,
  0x00, 0x00, 0x23, 0x02, 0x58, 0x04,
  0x00, 0x00, 0x00, 0x04, Jumpman_OAM_Slot * 4, 0x04,
  0x10, 0xB7, Jumpman_GFXFrame_Stand, 0x22, Jumpman_OAM_Slot * 4, 0x00,
  0x00, 0x00, 0x02, 0x08, FlameEnemy_OAM_Slot * 4, 0x04,
  0x4C, 0x9F, FlameEnemy_GFXFrame_Frame1, 0x22, FlameEnemy_OAM_Slot * 4, 0x00,
  0xCC, 0x67, FlameEnemy_GFXFrame_Frame1, 0x22, (FlameEnemy_OAM_Slot + 4) * 4, 0x00,
  0x00, 0x00, 0x03, 0x0C, 0x60, 0x04,
  0x00, 0x00, 0x01, 0x16, 0x90, 0x04,
  0xFE,
];

// Phase100M_EntityInitData_C569
const Phase100M_EntityInitRaw: number[] = [
  0x00, 0x00, 0x01, 0x06, PaulineHead_OAM_Slot * 4, 0x04,
  0x50, 0x18, PaulineHead_Tile, 0x12, PaulineHead_OAM_Slot * 4, 0x00,
  0x50, 0x20, PaulineBody_GFXFrame_Frame2, 0x22, PaulineBody_OAM_Slot * 4, 0x00,
  0x00, 0x00, 0x03, 0x04, Hammer_OAM_Slot * 4, 0x04,
  0x00, 0x00, 0x03, 0x04, Hammer_OAM_Slot * 4, 0x04,
  0x14, 0x6E, Hammer_GFXFrame_HammerUp, 0x21, Hammer_OAM_Slot * 4, 0x00,
  0x7C, 0x46, Hammer_GFXFrame_HammerUp, 0x21, (Hammer_OAM_Slot + 2) * 4, 0x00,
  0x00, 0x00, 0x00, 0x04, Jumpman_OAM_Slot * 4, 0x04,
  0x78, 0xC7, Jumpman_GFXFrame_Stand, 0x22, Jumpman_OAM_Slot * 4, 0x00,
  0x00, 0x00, 0x02, 0x08, FlameEnemy_OAM_Slot * 4, 0x04,
  0x00, 0x00, 0x02, 0x08, (FlameEnemy_OAM_Slot + 4) * 4, 0x04,
  0x00, 0x00, 0x02, 0x10, 0x10, 0x04,
  0xFE,
];

export const Phase25M_EntityInit = parseEntityInitData(Phase25M_EntityInitRaw);
export const Phase75M_EntityInit = parseEntityInitData(Phase75M_EntityInitRaw);
export const Phase100M_EntityInit = parseEntityInitData(Phase100M_EntityInitRaw);

// PhaseEntityInitPointers_C5A6 - indexed by phase
export const EntityInitByPhase: EntityInitEntry[][] = [
  Phase25M_EntityInit,  // phase 1
  Phase75M_EntityInit,  // phase 2 (uses 75M data)
  Phase75M_EntityInit,  // phase 3
  Phase100M_EntityInit, // phase 4
];
