import { SCREEN_WIDTH, SCREEN_HEIGHT, SCALE } from './constants';

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private imageData: ImageData;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.width = SCREEN_WIDTH;
    canvas.height = SCREEN_HEIGHT;
    canvas.style.width = `${SCREEN_WIDTH * SCALE}px`;
    canvas.style.height = `${SCREEN_HEIGHT * SCALE}px`;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.imageData = ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
  }

  clear(color = '#000000'): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  }

  setPixel(x: number, y: number, r: number, g: number, b: number): void {
    if (x < 0 || x >= SCREEN_WIDTH || y < 0 || y >= SCREEN_HEIGHT) return;
    const idx = (y * SCREEN_WIDTH + x) * 4;
    this.imageData.data[idx] = r;
    this.imageData.data[idx + 1] = g;
    this.imageData.data[idx + 2] = b;
    this.imageData.data[idx + 3] = 255;
  }

  beginPixelMode(): void {
    this.imageData = this.ctx.getImageData(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  }

  endPixelMode(): void {
    this.ctx.putImageData(this.imageData, 0, 0);
  }

  fillRect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
  }

  drawSprite(pixels: number[][], palette: readonly (readonly [number, number, number])[], x: number, y: number, flipX = false): void {
    const sx = Math.floor(x);
    const sy = Math.floor(y);
    for (let py = 0; py < pixels.length; py++) {
      const row = pixels[py];
      for (let px = 0; px < row.length; px++) {
        const colorIdx = row[flipX ? row.length - 1 - px : px];
        if (colorIdx === 0) continue;
        const [r, g, b] = palette[colorIdx];
        this.fillRect(sx + px, sy + py, 1, 1, `rgb(${r},${g},${b})`);
      }
    }
  }

  getImageData(): ImageData {
    return this.ctx.getImageData(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  }
}
