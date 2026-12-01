import { KEYS } from './constants';

export class Input {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private prevKeys = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.key);
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key);
      e.preventDefault();
    });
  }

  update(): void {
    this.justPressed.clear();
    for (const key of this.keys) {
      if (!this.prevKeys.has(key)) {
        this.justPressed.add(key);
      }
    }
    this.prevKeys = new Set(this.keys);
  }

  isDown(action: readonly string[]): boolean {
    return action.some(k => this.keys.has(k));
  }

  isJustPressed(action: readonly string[]): boolean {
    return action.some(k => this.justPressed.has(k));
  }

  get left(): boolean { return this.isDown(KEYS.LEFT); }
  get right(): boolean { return this.isDown(KEYS.RIGHT); }
  get up(): boolean { return this.isDown(KEYS.UP); }
  get down(): boolean { return this.isDown(KEYS.DOWN); }
  get jump(): boolean { return this.isJustPressed(KEYS.JUMP); }
  get start(): boolean { return this.isJustPressed(KEYS.START); }
  get select(): boolean { return this.isJustPressed(KEYS.SELECT); }
}
