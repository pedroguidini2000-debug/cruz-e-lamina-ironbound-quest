import { CINEMATIC_SCORES, dialogueFrequency, type MusicMood } from "./cinematic-score";

/** Tiny WebAudio synth: combat and separate prologue compositions. */
export class Sound {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  musicTimer: number | null = null;
  muted = false;
  private step = 0;
  private nextT = 0;
  private musicMode: MusicMood = "game";
  private musicSources = new Set<AudioScheduledSourceNode>();
  intensity = 0;

  init() {
    if (this.ctx) return;
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new C();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5 * this.sfxVol;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.35 * this.musicVol;
    this.musicGain.connect(this.ctx.destination);
  }

  setMusic(v: number) { this.musicVol = v; if (this.musicGain) this.musicGain.gain.value = 0.35 * v; }
  setSfx(v: number) { this.sfxVol = v; if (this.master) this.master.gain.value = 0.5 * v; }
  musicVol = 1;
  sfxVol = 1;

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5 * this.sfxVol;
  }

  private noise(dur: number, freq: number, q: number, vol: number, sweep = 1, dest?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, c.currentTime);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), c.currentTime + dur);
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(dest ?? this.master);
    src.start();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 1, when = 0, dest?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(dest ?? this.master);
    if (dest === this.musicGain) {
      this.musicSources.add(o);
      o.onended = () => this.musicSources.delete(o);
    }
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  swing() { this.noise(0.12, 2500, 1.5, 0.35, 0.4); }
  heavySwing() { this.noise(0.22, 1200, 1.2, 0.45, 0.3); }
  hit() { this.noise(0.1, 900, 0.8, 0.8); this.tone(140, 0.12, "square", 0.25, 0.5); }
  clang() { this.tone(1800, 0.25, "triangle", 0.25, 0.98); this.tone(2650, 0.2, "sine", 0.15); this.noise(0.05, 4000, 2, 0.4); }
  hurt() { this.tone(220, 0.2, "sawtooth", 0.2, 0.5); this.noise(0.15, 600, 1, 0.5); }
  jump() { this.noise(0.08, 500, 1, 0.25, 2); }
  land() { this.noise(0.08, 200, 1, 0.4, 0.6); }
  dash() { this.noise(0.18, 800, 0.7, 0.4, 3); }
  slam() { this.tone(70, 0.6, "sine", 0.9, 0.4); this.noise(0.5, 180, 0.6, 1, 0.5); }
  roar() { this.tone(90, 1.2, "sawtooth", 0.4, 0.6); this.noise(1.0, 300, 0.5, 0.6, 0.5); }
  arrow() { this.noise(0.15, 3000, 4, 0.2, 0.5); }
  bell() { [784, 1568, 2117, 3136].forEach((f, i) => this.tone(f, 1.4 - i * 0.2, "sine", 0.16 / (i + 1), 0.999)); }
  pickup() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.15, "triangle", 0.2, 1, i * 0.07)); }
  death() { this.tone(160, 0.5, "sawtooth", 0.25, 0.3); }

  dialogueBlip(portrait?: string) {
    this.tone(dialogueFrequency(portrait), .045, "triangle", .065, .72);
  }

  stopMusic() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    for (const source of this.musicSources) { try { source.stop(); } catch {} }
    this.musicSources.clear();
  }

  startMusic(mode: MusicMood = "game") {
    if (!this.ctx || (this.musicTimer !== null && this.musicMode === mode)) return;
    this.stopMusic();
    this.musicMode = mode;
    this.step = 0;
    this.nextT = this.ctx.currentTime + 0.1;
    // D phrygian dominant
    const scale = [146.8, 155.6, 185, 196, 220, 233.1, 261.6, 293.7];
    const melody = [0, 1, 2, 1, 0, -1, 4, 3, 2, 1, 2, 3, 4, 5, 4, 2];
    this.musicTimer = window.setInterval(() => {
      const c = this.ctx;
      const mg = this.musicGain;
      if (!c || !mg) return;
      while (this.nextT < c.currentTime + 0.3) {
        const s = this.step % 16;
        const when = this.nextT - c.currentTime;
        if (mode !== "game") {
          const score = CINEMATIC_SCORES[mode];
          const note = score.notes[this.step % score.notes.length];
          if (note !== undefined) {
            this.tone(note, score.beat * 2.5, score.wave, score.gain, 1, when, mg);
            if (this.step % 4 === 0) {
              this.tone(score.bass, score.beat * 4, "sine", .18, 1, when, mg);
              this.tone(note * 1.5, score.beat * 3, "sine", .04, 1, when, mg);
            }
          }
          this.nextT += score.beat;
          this.step++;
          continue;
        }
        if (s % 4 === 0) this.tone(73.4, 0.5, "sine", 0.5, 0.6, when, mg); // dum
        if (s % 4 === 2 || (this.intensity > 0 && s % 2 === 1)) this.tone(260, 0.08, "triangle", 0.12, 0.5, when, mg); // tek
        if (s % 16 === 0) this.tone(73.4, 2.4, "sawtooth", 0.06, 1, when, mg); // drone
        if (s % 2 === 0) {
          const m = melody[(Math.floor(this.step / 2)) % 16];
          const note = m !== undefined && m >= 0 ? scale[m] : undefined;
          if (note !== undefined) this.tone(note * 2, 0.32, "square", 0.04, 1, when, mg);
        }
        this.nextT += this.intensity > 0 ? 0.13 : 0.17;
        this.step++;
      }
    }, 100);
  }
}

export const sound = new Sound();
