import type Phaser from "phaser";
import { PixelCanvas } from "./PixelCanvas";
import { installExecutionYard } from "./execution-yard";
import { installCarrasco } from "../carrasco";
import { installConselheiro } from "../conselheiro";
import { installMalikClimb } from "./malik-climb";

export const TORCH_W = 16, TORCH_H = 48, TORCH_FRAMES = 3;
const OUT = 0x0c0707;

/** One frame of an iron-cupped wall torch with a flickering flame. */
export function paintTorch(pc: PixelCanvas, f: number) {
  // wooden pole
  pc.rect(7, 24, 3, 24, 0x5a3a20); pc.rect(7, 24, 1, 24, 0x8a5a30); pc.rect(9, 24, 1, 24, 0x3a2412);
  for (const y of [30, 38]) pc.rect(6, y, 5, 1, 0x26262c); // iron bands
  // iron cup
  pc.poly([[3, 19], [13, 19], [11, 26], [5, 26]], 0x34343c);
  pc.rect(3, 19, 10, 1, 0x7a7a84); pc.rect(4, 20, 1, 5, 0x4a4a54); pc.rect(11, 20, 1, 5, 0x1e1e24);
  pc.rect(6, 26, 4, 2, 0x26262c);
  // glowing coals in the cup
  pc.rect(5, 19, 6, 1, 0xff6a20); pc.px(7, 19, 0xffc04a); pc.px(9, 19, 0xffa030);
  // flame (three frames)
  const tip: [number, number][] = [[8, 3], [9, 4], [7, 2]];
  const sway = [0, 1, -1][f]!;
  const t = tip[f]!;
  pc.poly([[4, 19], [12, 19], [11 + sway, 11], [t[0], t[1]], [5 + sway, 11]], 0xc8461a);
  pc.poly([[5, 19], [11, 19], [10 + sway, 13], [t[0], t[1] + 3], [6 + sway, 13]], 0xff8a2a);
  pc.poly([[6, 19], [10, 19], [9 + sway, 15], [t[0], t[1] + 7], [7 + sway, 15]], 0xffd24a);
  pc.rect(7, 16, 2, 3, 0xfff2b0);
  pc.px(12 - sway * 2, 6 + f * 2, 0xffc04a); pc.px(4 + sway, 9 - f, 0xff8a2a); pc.px(13, 12 - f, 0xff6a20);
  pc.outline(OUT);
}

export function bakeTorch(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = TORCH_W * TORCH_FRAMES; canvas.height = TORCH_H;
  const ctx = canvas.getContext("2d")!;
  for (let f = 0; f < TORCH_FRAMES; f++) {
    const pc = new PixelCanvas(TORCH_W, TORCH_H);
    paintTorch(pc, f);
    pc.blitTo(ctx, f * TORCH_W, 0);
  }
  return canvas;
}

/** Soft warm light, drawn with additive blending so it brightens the ground and walls around a flame. */
export function bakeGlow(size = 128): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,176,80,0.9)");
  g.addColorStop(0.35, "rgba(255,120,40,0.4)");
  g.addColorStop(1, "rgba(255,80,20,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return canvas;
}

/** Horizontally seamless wisps of mist, white so each level can tint it; alpha is stepped to keep the pixel look. */
export function bakeFog(): HTMLCanvasElement {
  const W = 256, H = 64, TAU = Math.PI * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const band = Math.exp(-Math.pow((y - 34) / 15, 2));
    const wisp = 0.5 + 0.28 * Math.sin(TAU * (3 * x / W + y * 0.004)) + 0.16 * Math.sin(TAU * (5 * x / W + 0.31 + y * 0.006)) + 0.1 * Math.sin(TAU * (9 * x / W + 0.7));
    const a = Math.round(band * Math.max(0, wisp) * 5) / 5;
    const i = (y * W + x) * 4;
    img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Dark, warm vignette over the whole view. */
export function bakeVignette(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.38, w / 2, h / 2, w * 0.62);
  g.addColorStop(0, "rgba(10,4,6,0)");
  g.addColorStop(1, "rgba(10,4,6,0.8)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  return canvas;
}

export interface AtmosphereOptions { theme: string; length: number; boss: boolean; W: number; H: number; ground: number }

/** Mist, torches with a flickering glow, drifting ash and a vignette. Lives outside the engine and plugs into the running scene. */
function installAtmosphere(scene: Phaser.Scene, o: AtmosphereOptions) {
  const { W, H, ground, length } = o;
  const tx = scene.textures;
  installMalikClimb(scene);
  if (!tx.exists("fog")) tx.addCanvas("fog", bakeFog());
  if (!tx.exists("glow")) tx.addCanvas("glow", bakeGlow());
  if (!tx.exists("vignette")) tx.addCanvas("vignette", bakeVignette(W, H));
  if (!tx.exists("torch")) {
    const t = tx.addCanvas("torch", bakeTorch());
    if (t) for (let f = 0; f < TORCH_FRAMES; f++) t.add(`t${f}`, 0, f * TORCH_W, 0, TORCH_W, TORCH_H);
  }
  if (!scene.anims.exists("torch_burn")) {
    scene.anims.create({ key: "torch_burn", frames: [0, 1, 2, 1].map((f) => ({ key: "torch", frame: `t${f}` })), frameRate: 9, repeat: -1 });
  }

  // mist: haze between the building rows, a band hugging the ground, and a thin veil in front of everything
  const haze = ({ city: 0xc8806a, fortress: 0x9aa0aa, camp: 0xc8a272, harbor: 0x8a9aaa } as Record<string, number>)[o.theme] ?? 0xb0a0a0;
  const mist = ({ city: 0xb09088, fortress: 0xa8aeb8, camp: 0xb8a68a, harbor: 0x9aaab8 } as Record<string, number>)[o.theme] ?? 0xb0a8a8;
  const layers = [
    { y: 110, h: 110, depth: -8.5, alpha: 0.2, par: 0.4, speed: 6, tint: haze },
    { y: ground - 56, h: 70, depth: -4.5, alpha: 0.28, par: 0.7, speed: 10, tint: mist },
    { y: ground - 42, h: 60, depth: 18, alpha: 0.11, par: 1.15, speed: 16, tint: mist },
  ].map((l) => {
    const spr = scene.add.tileSprite(0, l.y, W, 64, "fog").setOrigin(0).setScrollFactor(0).setDepth(l.depth).setAlpha(l.alpha).setTint(l.tint);
    spr.tileScaleY = l.h / 64;
    return { spr, par: l.par, speed: l.speed };
  });
  scene.events.on("update", () => {
    const sx = scene.cameras.main.scrollX, t = scene.time.now / 1000;
    for (const l of layers) l.spr.tilePositionX = sx * l.par + t * l.speed;
  });

  // torches along the level, plus big braziers inside the boss arena
  const addTorch = (x: number, big: boolean) => {
    const k = big ? 1.5 : 1;
    const spr = scene.add.sprite(x, ground, "torch", "t0").setOrigin(0.5, 1).setDepth(-6).setScale(k);
    spr.play("torch_burn");
    spr.anims.setProgress(((x * 13) % 100) / 100);
    const glow = scene.add.image(x, ground - 34 * k, "glow").setBlendMode("ADD").setDepth(-2).setAlpha(0.3).setScale(1.3 * k);
    scene.tweens.add({ targets: glow, alpha: { from: 0.26, to: 0.5 }, scale: { from: 1.1 * k, to: 1.5 * k }, duration: 110 + ((x * 7) % 140), yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  };
  // the Carrasco de Ferro's arena (fortress boss) has its own scenery, braziers and fight
  const yard = o.boss && o.theme === "fortress";
  const arenaStart = o.boss ? length - W - (yard ? 60 : 20) : length;
  for (let x = 190; x < Math.min(length - 120, arenaStart); x += 250 + ((x * 5) % 90)) addTorch(x, false);
  if (o.boss && !yard) for (const x of [length - W + 36, length - W / 2, length - 36]) addTorch(x, true);
  if (yard) { installExecutionYard(scene, o); installCarrasco(scene); }
  else if (o.boss) installConselheiro(scene);

  // drifting ash and a dark vignette
  if (tx.exists("px")) {
    scene.add.particles(0, 0, "px", {
      x: { min: 0, max: W }, y: { min: -10, max: H * 0.6 }, speedX: { min: -34, max: -10 }, speedY: { min: 8, max: 24 },
      lifespan: 6000, scale: { min: 0.6, max: 1.4 }, alpha: { start: 0.7, end: 0 }, tint: [0x8a7a78, 0xb0a09a, 0x5a4a48], frequency: 150,
    }).setScrollFactor(0).setDepth(19);
  }
  scene.add.image(0, 0, "vignette").setOrigin(0).setScrollFactor(0).setDepth(40).setAlpha(0.85);
}

/** Waits until the game scene is running, then installs the atmosphere once. */
export function attachAtmosphere(game: Phaser.Game, o: AtmosphereOptions) {
  let done = false;
  const tryInstall = () => {
    if (done) return true;
    const scene = game.scene.getScene("game");
    const RUNNING = 5;
    if (!scene || scene.sys.settings.status !== RUNNING || !scene.textures.exists("px")) return false;
    done = true;
    installAtmosphere(scene, o);
    return true;
  };
  if (tryInstall()) return;
  const timer = window.setInterval(() => { if (tryInstall()) window.clearInterval(timer); }, 50);
  game.events.once("destroy", () => window.clearInterval(timer));
}
