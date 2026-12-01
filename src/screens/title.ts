import { Renderer } from '../engine/renderer';
import { TITLE_SCREEN_RLE, TITLE_COLORS_RGB } from '../assets/title-screen-data';

export class TitleScreen {
  private cursorY = 0;
  private blinkTimer = 0;

  render(renderer: Renderer): void {
    renderer.clear('#000000');
    renderer.beginPixelMode();

    for (let y = 0; y < TITLE_SCREEN_RLE.length; y++) {
      const row = TITLE_SCREEN_RLE[y];
      let x = 0;
      for (const [colorIdx, count] of row) {
        if (colorIdx !== 0) {
          const [r, g, b] = TITLE_COLORS_RGB[colorIdx];
          for (let dx = 0; dx < count; dx++) {
            renderer.setPixel(x + dx, y, r, g, b);
          }
        }
        x += count;
      }
    }

    renderer.endPixelMode();
  }

  handleInput(startPressed: boolean, upPressed: boolean, downPressed: boolean): number | null {
    if (upPressed) this.cursorY = Math.max(0, this.cursorY - 1);
    if (downPressed) this.cursorY = Math.min(3, this.cursorY + 1);
    if (startPressed) return this.cursorY;
    return null;
  }

  update(): void {
    this.blinkTimer++;
  }
}
