import { dialogueFrequency, type MusicMood } from "./cinematic-score";
import { MUSIC_TRACKS } from "./music-tracks";

/** Seconds that one soundtrack takes to hand over to the next. */
const CROSSFADE = 2.5;
/** Music level with the options slider at 100%: kept low so it sits under the effects. */
const MUSIC_LEVEL = 0.3;

/** WebAudio: synthesized effects plus the recorded soundtrack. */
export class Sound {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  muted = false;
  private current: MusicMood | null = null;
  private tracks = new Map<MusicMood, { el: HTMLAudioElement; gain: GainNode; pauseTimer: number | undefined }>();

  init() {
    if (this.ctx) return;
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new C();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5 * this.sfxVol;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = MUSIC_LEVEL * this.musicVol;
    this.musicGain.connect(this.ctx.destination);
    this.loadTracks();
  }

  setMusic(v: number) { this.musicVol = v; if (this.musicGain) this.musicGain.gain.value = MUSIC_LEVEL * v; }
  setSfx(v: number) { this.sfxVol = v; if (this.master) this.master.gain.value = 0.5 * v; }
  musicVol = 1;
  sfxVol = 1;

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5 * this.sfxVol;
  }

  private noise(dur: number, freq: number, q: number, vol: number, sweep = 1, when = 0) {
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
    const t = c.currentTime + when;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 1, when = 0) {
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
    o.connect(g).connect(this.master);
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
  /** Short rising fanfare, a moment after the killing blow so both can be heard. */
  levelUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, i === 3 ? 0.7 : 0.18, "triangle", 0.22, 1, 0.12 + i * 0.09));
    this.tone(261.63, 0.8, "sine", 0.14, 1, 0.39);
    this.tone(2093, 0.6, "sine", 0.05, 1, 0.39);
  }
  /** Parchment unrolling: a few dry rustles, then two soft notes. */
  scrollOpen() {
    [0, 0.2, 0.43, 0.7, 1].forEach((when, i) => this.noise(0.24, 2600 - i * 260, 0.7, 0.22, 0.55, when));
    this.tone(392, 0.9, "sine", 0.1, 1, 1.15); this.tone(587.33, 0.9, "sine", 0.07, 1, 1.28);
  }
  scrollClose() { [0, 0.16, 0.34].forEach((when, i) => this.noise(0.18, 1500 + i * 350, 0.7, 0.2, 1.4, when)); }
  /** A seal stamped on the parchment and a short bright chord. */
  attributeUp() {
    this.noise(0.09, 260, 1, 0.7, 0.5); this.tone(110, 0.18, "sine", 0.4, 0.6);
    [659.25, 880, 1318.5].forEach((f, i) => this.tone(f, 0.45, "triangle", 0.14, 1, 0.08 + i * 0.07));
  }
  death() { this.tone(160, 0.5, "sawtooth", 0.25, 0.3); }

  dialogueBlip(portrait?: string) {
    this.tone(dialogueFrequency(portrait), .045, "triangle", .065, .72);
  }

  /** Fades the current soundtrack out. */
  stopMusic() {
    if (this.current) this.fadeOut(this.current, 1.2);
    this.current = null;
  }

  /** Crossfades to the soundtrack of this moment. Asking for the one already playing changes nothing. */
  startMusic(mode: MusicMood = "game") {
    const c = this.ctx;
    const next = this.tracks.get(mode);
    if (!c || !next) return;
    if (c.state === "suspended") void c.resume();
    if (this.current === mode) {
      if (next.el.paused) this.play(next.el);
      return;
    }
    if (this.current) this.fadeOut(this.current, CROSSFADE);
    this.current = mode;
    window.clearTimeout(next.pauseTimer);
    // The stage theme picks up where it left off; scenes and boss fights start from the beginning.
    if (mode !== "game") next.el.currentTime = 0;
    this.ramp(next.gain, MUSIC_TRACKS[mode].trim, CROSSFADE);
    this.play(next.el);
  }

  private play(el: HTMLAudioElement) {
    // A browser may refuse until the player touches the screen; the next scene change tries again.
    void el.play()?.catch(() => {});
  }

  private ramp(gain: GainNode, to: number, seconds: number) {
    const now = this.ctx!.currentTime;
    const from = gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(from, now);
    gain.gain.linearRampToValueAtTime(to, now + seconds);
  }

  private fadeOut(mode: MusicMood, seconds: number) {
    const track = this.tracks.get(mode);
    if (!track) return;
    this.ramp(track.gain, 0, seconds);
    window.clearTimeout(track.pauseTimer);
    track.pauseTimer = window.setTimeout(() => track.el.pause(), seconds * 1000 + 100);
  }

  /** Runs inside the first tap, which also unlocks every track for phones (iOS requires it). */
  private loadTracks() {
    for (const mode of Object.keys(MUSIC_TRACKS) as MusicMood[]) {
      const el = new Audio(MUSIC_TRACKS[mode].url);
      el.loop = true;
      el.preload = "auto";
      const gain = this.ctx!.createGain();
      gain.gain.value = 0;
      this.ctx!.createMediaElementSource(el).connect(gain).connect(this.musicGain!);
      this.tracks.set(mode, { el, gain, pauseTimer: undefined });
      void el.play()?.then(() => { if (this.current !== mode) el.pause(); }).catch(() => {});
    }
    // If the browser refused to start the current track, the next tap starts it.
    document.addEventListener("pointerdown", () => {
      const track = this.current ? this.tracks.get(this.current) : undefined;
      if (track?.el.paused) this.play(track.el);
    });
    // No music while the game is in a background tab or the phone is locked.
    document.addEventListener("visibilitychange", () => {
      const track = this.current ? this.tracks.get(this.current) : undefined;
      if (document.hidden) {
        for (const t of this.tracks.values()) t.el.pause();
        void this.ctx?.suspend();
      } else {
        void this.ctx?.resume();
        if (track) this.play(track.el);
      }
    });
  }
}

export const sound = new Sound();
