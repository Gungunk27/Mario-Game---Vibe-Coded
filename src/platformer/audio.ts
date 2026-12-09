class PlatformerAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  public playJump(): void {
    this.tone(240, 560, 0.13, 'square', 0.05);
  }

  public playSpring(): void {
    this.tone(220, 880, 0.22, 'triangle', 0.075);
  }

  public playCoin(): void {
    this.tone(987.77, 987.77, 0.06, 'square', 0.05, 0);
    this.tone(1318.51, 1318.51, 0.16, 'square', 0.05, 0.06);
  }

  public playBump(): void {
    this.tone(160, 100, 0.07, 'triangle', 0.07);
  }

  public playBrickBreak(): void {
    this.tone(240, 80, 0.11, 'sawtooth', 0.07);
  }

  public playStomp(): void {
    this.tone(420, 170, 0.1, 'square', 0.065);
  }

  public playPowerUp(): void {
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      this.tone(freq, freq * 1.02, 0.11, 'triangle', 0.065, i * 0.055);
    });
  }

  public playCheckpoint(): void {
    this.tone(587.33, 587.33, 0.09, 'triangle', 0.07, 0);
    this.tone(880, 880, 0.18, 'triangle', 0.07, 0.09);
  }

  public playHurt(): void {
    this.tone(320, 110, 0.24, 'sawtooth', 0.08);
  }

  public playCourseClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.tone(f, f, 0.18, 'triangle', 0.075, idx * 0.09);
    });
  }

  public playGameOver(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      this.tone(f, f * 0.96, 0.22, 'sawtooth', 0.06, idx * 0.14);
    });
  }
}

export const platformerAudio = new PlatformerAudio();
