export class Sound {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  play(frequency: number, duration: number, type: OscillatorType = 'square', volume = 0.1): void {
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = frequency;
      gain.gain.value = volume;
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch { /* silent */ }
  }

  jump(): void { this.play(400, 0.1); this.play(600, 0.1); }
  death(): void { this.play(200, 0.3, 'sawtooth'); }
  score(): void { this.play(800, 0.05); this.play(1000, 0.05); }
  hammer(): void { this.play(300, 0.05, 'square', 0.15); }
  levelClear(): void {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => this.play(f, 0.2), i * 150));
  }
}
