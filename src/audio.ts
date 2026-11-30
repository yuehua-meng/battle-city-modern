namespace BC {
  export class Synth {
    private ctx: AudioContext | null = null;
    private master: GainNode | null = null;
    private noise: AudioBuffer | null = null;
    muted = false;
    unlock() {
      try {
        if (!this.ctx) {
          this.ctx = new AudioContext();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.24;
          this.master.connect(this.ctx.destination);
          this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate);
          const data = this.noise.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
      } catch {
        /* The game also runs on devices without audio output. */
      }
    }
    toggle() {
      this.muted = !this.muted;
      if (this.ctx && this.master)
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime, 0.01);
    }
    play(id: Sound) {
      const ctx = this.ctx,
        master = this.master;
      if (!ctx || !master || this.muted || ctx.state !== "running") return;
      const tone = (
        start: number,
        end: number,
        seconds: number,
        type: OscillatorType,
        volume: number,
        delay = 0,
      ) => {
        const t = ctx.currentTime + delay,
          o = ctx.createOscillator(),
          g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(start, t);
        o.frequency.exponentialRampToValueAtTime(end, t + seconds);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(volume, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + seconds + 0.01);
        o.onended = () => {
          o.disconnect();
          g.disconnect();
        };
      };
      const hiss = (seconds: number, hz: number, volume: number) => {
        const s = ctx.createBufferSource(),
          f = ctx.createBiquadFilter(),
          g = ctx.createGain(),
          t = ctx.currentTime;
        s.buffer = this.noise;
        f.frequency.value = hz;
        g.gain.setValueAtTime(volume, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
        s.connect(f);
        f.connect(g);
        g.connect(master);
        s.start();
        s.stop(t + seconds);
        s.onended = () => {
          s.disconnect();
          f.disconnect();
          g.disconnect();
        };
      };
      switch (id) {
        case "fire":
          tone(180, 39, 0.16, "sawtooth", 0.48);
          hiss(0.1, 1800, 0.44);
          break;
        case "enemyFire":
          tone(105, 43, 0.08, "triangle", 0.24);
          break;
        case "brick":
          hiss(0.13, 1150, 0.58);
          break;
        case "steel":
          tone(1460, 510, 0.19, "triangle", 0.48);
          hiss(0.05, 4500, 0.35);
          break;
        case "blast":
          tone(115, 25, 0.43, "sine", 0.85);
          hiss(0.5, 1250, 0.95);
          break;
        case "power":
        case "win":
        case "lose": {
          const notes =
            id === "lose" ? [294, 233, 147, 73] : id === "win" ? [392, 494, 587, 784] : [523, 659, 880];
          notes.forEach((n, i) => tone(n, n * 0.99, 0.22, "triangle", 0.58, i * 0.095));
          break;
        }
        case "alert":
          tone(460, 265, 0.22, "square", 0.15);
          break;
      }
    }
  }
}
