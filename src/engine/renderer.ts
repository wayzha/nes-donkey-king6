import { SCREEN_WIDTH, SCREEN_HEIGHT, SCALE } from './constants';
import {
  renderTile, renderSprite, renderTilemap,
  BG_PALETTES, OBJ_PALETTES,
  type Palette, type SpriteFrame, type TileEntry,
} from './tile-engine';
import type { GameState } from '../game/state';

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private imageData: ImageData;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.width = SCREEN_WIDTH;
    canvas.height = SCREEN_HEIGHT;
    this.fitToViewport();
    window.addEventListener('resize', () => this.fitToViewport());
    const ctx = canvas.getContext('2d', { alpha: false })!;
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.imageData = ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
  }

  clear(): void {
    const data = this.imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 255;
    }
  }

  beginPixelMode(): void {
  }

  setPixel(x: number, y: number, r: number, g: number, b: number): void {
    if (x < 0 || x >= SCREEN_WIDTH || y < 0 || y >= SCREEN_HEIGHT) return;
    const idx = (y * SCREEN_WIDTH + x) * 4;
    this.imageData.data[idx] = r;
    this.imageData.data[idx + 1] = g;
    this.imageData.data[idx + 2] = b;
    this.imageData.data[idx + 3] = 255;
  }

  endPixelMode(): void {
    this.ctx.putImageData(this.imageData, 0, 0);
  }

  drawTile(
    tileIndex: number,
    palette: Palette,
    x: number, y: number,
    flipH = false, flipV = false,
    transparentZero = false
  ): void {
    renderTile(this.imageData, tileIndex, palette, x, y, flipH, flipV, transparentZero);
  }

  drawBgTile(tileIndex: number, paletteIndex: number, x: number, y: number, flipH = false, flipV = false): void {
    // BG uses pattern table 1 (NES PPUCTRL bit 4 set)
    renderTile(this.imageData, tileIndex + 256, BG_PALETTES[paletteIndex], x, y, flipH, flipV, false);
  }

  drawSprite(frame: SpriteFrame, x: number, y: number, flipH = false): void {
    renderSprite(this.imageData, frame, x, y, flipH);
  }

  drawTilemap(tilemap: TileEntry[][], offsetX: number, offsetY: number): void {
    renderTilemap(this.imageData, tilemap, offsetX, offsetY);
  }

  fillRect(x: number, y: number, w: number, h: number, r: number, g: number, b: number): void {
    const data = this.imageData.data;
    for (let py = y; py < y + h; py++) {
      if (py < 0 || py >= SCREEN_HEIGHT) continue;
      for (let px = x; px < x + w; px++) {
        if (px < 0 || px >= SCREEN_WIDTH) continue;
        const idx = (py * SCREEN_WIDTH + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
  }

  drawOamSprite(
    tileIndex: number, paletteIndex: number,
    x: number, y: number,
    flipH = false, flipV = false
  ): void {
    if (y >= 0xEF) return;
    renderTile(this.imageData, tileIndex, OBJ_PALETTES[paletteIndex], x, y + 1, flipH, flipV, true);
  }

  renderOam(gs: GameState): void {
    for (let i = 63; i >= 0; i--) {
      const y = gs.oamY[i];
      if (y >= 0xEF) continue;
      const tile = gs.oamTile[i];
      const prop = gs.oamProp[i];
      const x = gs.oamX[i];
      const palette = prop & 0x03;
      const flipH = !!(prop & 0x40);
      const flipV = !!(prop & 0x80);
      const behindBG = !!(prop & 0x20);
      renderTile(this.imageData, tile, OBJ_PALETTES[palette], x, y + 1, flipH, flipV, true, behindBG);
    }
  }

  flush(): void {
    this.ctx.putImageData(this.imageData, 0, 0);
  }

  getImageData(): ImageData {
    return this.imageData;
  }

  private fitToViewport(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = 'ontouchstart' in window;
    const availH = isMobile ? vh - 170 : vh;
    const scaleX = Math.floor(vw / SCREEN_WIDTH) || 1;
    const scaleY = Math.floor(availH / SCREEN_HEIGHT) || 1;
    const s = Math.max(1, Math.min(scaleX, scaleY));
    this.canvas.style.width = `${SCREEN_WIDTH * s}px`;
    this.canvas.style.height = `${SCREEN_HEIGHT * s}px`;
  }
}
