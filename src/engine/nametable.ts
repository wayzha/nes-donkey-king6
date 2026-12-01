import type { TileEntry } from './tile-engine';

// NES nametable: 32×30 tiles + 64 attribute bytes
// VRAM $2000-$23BF = tiles, $23C0-$23FF = attributes
const NT_COLS = 32;
const NT_ROWS = 30;

// VRAM write command flags (from dk_defines.asm)
const CMD_REPEAT = 0x40;
const CMD_VERTICAL = 0x80;
const CMD_STOP = 0x00;

export interface Nametable {
  tiles: Uint16Array;    // 32×30 = 960 tile indices
  attributes: Uint8Array; // 64 bytes, each controls a 4×4 tile region (2×2 palette bits)
}

export function createNametable(): Nametable {
  const tiles = new Uint16Array(NT_COLS * NT_ROWS);
  tiles.fill(0x24); // Tile_Empty
  return { tiles, attributes: new Uint8Array(64) };
}

// Decode NES VRAM write stream into a nametable
// Format per entry:
//   byte 0,1: VRAM address (high, low)
//   byte 2: count + flags (bit7=vertical, bit6=repeat, bits0-5=count)
//   bytes 3+: data (1 byte if repeat, count bytes otherwise)
//   $00 as first byte = stop
export function decodeVRAMLayout(data: number[], nt: Nametable): void {
  let i = 0;
  while (i < data.length) {
    const firstByte = data[i];
    if (firstByte === CMD_STOP) break;

    const addrHigh = data[i];
    const addrLow = data[i + 1];
    const vramAddr = (addrHigh << 8) | addrLow;
    i += 2;

    const cmdByte = data[i];
    i++;

    const vertical = !!(cmdByte & CMD_VERTICAL);
    const repeat = !!(cmdByte & CMD_REPEAT);
    const count = cmdByte & 0x3F;

    if (vramAddr >= 0x3F00 && vramAddr < 0x3F20) {
      // Palette data — skip for now (palettes are handled separately)
      if (repeat) {
        i++; // skip the single repeated value
      } else {
        i += count;
      }
      continue;
    }

    const repeatValue = repeat ? data[i++] : 0;

    for (let j = 0; j < count; j++) {
      const tileValue = repeat ? repeatValue : data[i++];
      let addr = vramAddr;

      if (vertical) {
        addr += j * NT_COLS; // each row is 32 tiles apart in VRAM
      } else {
        addr += j;
      }

      // Nametable tiles: $2000-$23BF
      if (addr >= 0x2000 && addr < 0x23C0) {
        const offset = addr - 0x2000;
        if (offset < NT_COLS * NT_ROWS) {
          nt.tiles[offset] = tileValue;
        }
      }
      // Attribute table: $23C0-$23FF
      else if (addr >= 0x23C0 && addr < 0x2400) {
        const offset = addr - 0x23C0;
        if (offset < 64) {
          nt.attributes[offset] = tileValue;
        }
      }
    }
  }
}

// Convert nametable to TileEntry[][] for the renderer
export function nametableToTilemap(nt: Nametable): TileEntry[][] {
  const tilemap: TileEntry[][] = [];
  for (let row = 0; row < NT_ROWS; row++) {
    const rowEntries: TileEntry[] = [];
    for (let col = 0; col < NT_COLS; col++) {
      const tile = nt.tiles[row * NT_COLS + col];

      // Attribute byte covers 4×4 tile area (32×32 pixels)
      // Each byte has 4 2-bit palette selections:
      //   bits 0-1: top-left 2×2, bits 2-3: top-right 2×2
      //   bits 4-5: bottom-left 2×2, bits 6-7: bottom-right 2×2
      const attrCol = col >> 2;
      const attrRow = row >> 2;
      const attrIdx = attrRow * 8 + attrCol;
      const attr = nt.attributes[attrIdx] || 0;

      // Which 2×2 quadrant within the 4×4 block?
      const quadX = (col >> 1) & 1; // 0=left, 1=right
      const quadY = (row >> 1) & 1; // 0=top, 1=bottom
      const shift = (quadY * 2 + quadX) * 2;
      const palette = (attr >> shift) & 0x03;

      rowEntries.push({ tile, palette });
    }
    tilemap.push(rowEntries);
  }
  return tilemap;
}
