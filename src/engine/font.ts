import { Renderer } from './renderer';
import { BG_PALETTES, type Palette } from './tile-engine';

// CHR PT1 tile 0x100-0x123 = characters '0'-'9', 'A'-'Z'
const CHAR_BASE = 0x100;
const CHAR_MAP: Record<string, number> = {};

for (let i = 0; i <= 9; i++) CHAR_MAP[String(i)] = CHAR_BASE + i;
for (let i = 0; i < 26; i++) CHAR_MAP[String.fromCharCode(65 + i)] = CHAR_BASE + 10 + i;
CHAR_MAP['-'] = 0x124;
CHAR_MAP['.'] = 0x125;
CHAR_MAP[' '] = -1;

const TEXT_PALETTE_IDX = 0;

export function drawText(
  renderer: Renderer,
  text: string,
  x: number,
  y: number,
  palette?: Palette,
): void {
  const pal = palette ?? BG_PALETTES[TEXT_PALETTE_IDX];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i].toUpperCase();
    const tileIdx = CHAR_MAP[ch];
    if (tileIdx != null && tileIdx >= 0) {
      renderer.drawTile(tileIdx, pal, x + i * 8, y, false, false, false);
    }
  }
}

export function drawNumber(
  renderer: Renderer,
  value: number,
  x: number,
  y: number,
  digits: number,
  palette?: Palette,
): void {
  const str = String(value).padStart(digits, '0');
  drawText(renderer, str, x, y, palette);
}
