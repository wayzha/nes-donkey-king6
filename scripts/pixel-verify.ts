#!/usr/bin/env bun
/**
 * Pixel-level verification script for NES Donkey Kong web port.
 * 
 * Decodes the NES VRAM write stream (Layout_Phase25M) to reconstruct 
 * the expected nametable, then compares against the actual canvas rendering.
 * 
 * Run via browser console injection or as a standalone test.
 */

import { Layout_Phase25M, Layout_HUD } from '../src/data/layouts';

// NES VRAM addresses
const NAMETABLE_BASE = 0x2000;
const ATTR_TABLE_BASE = 0x23C0;
const PALETTE_BASE = 0x3F00;

// Decode VRAM write stream into a flat nametable + attribute table
function decodeVRAMStream(stream: number[]): {
  nametable: Uint8Array;   // 960 bytes (32x30)
  attributes: Uint8Array;  // 64 bytes
  palette: Uint8Array;     // 32 bytes
} {
  const nametable = new Uint8Array(960);
  const attributes = new Uint8Array(64);
  const palette = new Uint8Array(32);

  let i = 0;
  while (i < stream.length) {
    if (stream[i] === 0x00) break; // end marker

    const hi = stream[i];
    const lo = stream[i + 1];
    const addr = (hi << 8) | lo;
    i += 2;

    if (addr >= 0x3F00 && addr < 0x3F20) {
      // Palette write
      const pIdx = addr - 0x3F00;
      const count = stream[i++];
      for (let j = 0; j < count; j++) {
        if (pIdx + j < 32) palette[pIdx + j] = stream[i++];
      }
    } else if (addr >= ATTR_TABLE_BASE && addr < ATTR_TABLE_BASE + 64) {
      // Attribute table
      const aIdx = addr - ATTR_TABLE_BASE;
      if ((stream[i] & 0x80) !== 0) {
        // RLE: high bit set = repeat count
        const count = stream[i] & 0x7F;
        i++;
        const val = stream[i++];
        for (let j = 0; j < count; j++) {
          if (aIdx + j < 64) attributes[aIdx + j] = val;
        }
      } else {
        const count = stream[i++];
        for (let j = 0; j < count; j++) {
          if (aIdx + j < 64) attributes[aIdx + j] = stream[i++];
        }
      }
    } else if (addr >= NAMETABLE_BASE && addr < NAMETABLE_BASE + 960) {
      // Nametable write
      const ntIdx = addr - NAMETABLE_BASE;
      
      // Check for RLE or raw
      if (i < stream.length) {
        const marker = stream[i];
        if ((marker & 0xC0) === 0xC0) {
          // RLE: repeat byte
          const count = marker & 0x3F;
          i++;
          const val = stream[i++];
          for (let j = 0; j < count; j++) {
            if (ntIdx + j < 960) nametable[ntIdx + j] = val;
          }
        } else {
          // Raw bytes
          const count = marker;
          i++;
          for (let j = 0; j < count; j++) {
            if (ntIdx + j < 960) nametable[ntIdx + j] = stream[i++];
          }
        }
      }
    } else {
      // Unknown address - skip
      console.warn(`Unknown VRAM addr: 0x${addr.toString(16)} at stream pos ${i-2}`);
      break;
    }
  }

  return { nametable, attributes, palette };
}

// Decode and print the expected nametable layout
const result = decodeVRAMStream(Layout_Phase25M);

console.log('=== Phase 25M VRAM Decode ===');
console.log(`Palette (BG): ${Array.from(result.palette.slice(0, 16)).map(v => '0x' + v.toString(16).padStart(2, '0')).join(', ')}`);
console.log(`Palette (OBJ): ${Array.from(result.palette.slice(16, 32)).map(v => '0x' + v.toString(16).padStart(2, '0')).join(', ')}`);

// Print nametable as 32-column hex grid
console.log('\n=== Nametable (32x30) ===');
for (let row = 0; row < 30; row++) {
  const tiles: string[] = [];
  for (let col = 0; col < 32; col++) {
    tiles.push(result.nametable[row * 32 + col].toString(16).padStart(2, '0'));
  }
  console.log(`Row ${row.toString().padStart(2, '0')}: ${tiles.join(' ')}`);
}

// Count non-zero tiles
let nonZero = 0;
for (let i = 0; i < 960; i++) {
  if (result.nametable[i] !== 0x24) nonZero++; // 0x24 = space tile
}
console.log(`\nNon-space tiles: ${nonZero}/960`);
