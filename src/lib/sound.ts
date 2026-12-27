export class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = false;
  private lastTick = 0;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const win = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const AC = win.AudioContext ?? win.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  playMove(cap = false, chk = false): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(cap ? 310 : 215, now);
    o.frequency.exponentialRampToValueAtTime(cap ? 85 : 68, now + 0.08);
    g.gain.setValueAtTime(cap ? 0.2 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.11);

    if (chk) {
      [660, 990].forEach((f, i) => {
        if (!this.ctx) return;
        const c = this.ctx.createOscillator();
        const cg = this.ctx.createGain();
        c.frequency.value = f;
        cg.gain.setValueAtTime(0.001, now + i * 0.03);
        cg.gain.linearRampToValueAtTime(0.05, now + i * 0.03 + 0.01);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
        c.connect(cg);
        cg.connect(this.ctx.destination);
        c.start(now + i * 0.03);
        c.stop(now + 0.38);
      });
    }
  }

  playTick(depth = 1): void {
    if (!this.enabled || !this.ctx) return;
    const ms = performance.now();
    if (ms - this.lastTick < 40) return;
    this.lastTick = ms;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = 480 + depth * 130;
    g.gain.setValueAtTime(0.02, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.035);
  }
}
