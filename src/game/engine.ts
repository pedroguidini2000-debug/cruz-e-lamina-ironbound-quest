import type { GameProgress } from "./saves";
import type { WorldSceneOptions } from "./world";

export const settings: { difficulty: Difficulty } = { difficulty: "normal" };
/** Persistent progression: coins + merchant upgrades (saved in localStorage). */
export const progress: GameProgress = { coins: 0, maxHp: 100, dmg: 1, potions: 0, xp: 0, attrs: noAttributes() };
const PKEY = "ecee-progress";
export function loadProgress(saved?: GameProgress) {
  if (saved) { Object.assign(progress, saved); return; }
  try { Object.assign(progress, JSON.parse(localStorage.getItem(PKEY) || "{}")); } catch { /* ignore */ }
}
export function saveProgress() { localStorage.setItem(PKEY, JSON.stringify(progress)); }
export const SHOP = [
  { id: "potion", name: "Poção de Cura", desc: "Recupera 50 de vida (use com Q)", price: 15 },
  { id: "vigor", name: "Elixir de Vigor", desc: "+20 de vida máxima permanente", price: 45 },
  { id: "blade", name: "Afiar a Cimitarra", desc: "+15% de dano permanente", price: 60 },
] as const;
import Phaser from "phaser";
import { ALL_CHARACTERS, bakeCharacter, CARRASCO, CARRASCO_RAGE, GRANDMASTER, GRANDMASTER_BLESSED, type CharacterDef } from "./art/characters";
import { bakeNearSkyline, bakeFlags, bakeMerchant, FLAG_W, FLAG_H, FLAG_FRAMES, MERCH_W, MERCH_H, MERCH_FRAMES } from "./art/scenery";
import { bakeHouse, HOUSE_W, HOUSE_H, HOUSE_FRAMES } from "./art/props";
import { bakeGround, GROUND_TILE_H, GROUND_TOP } from "./art/ground";
import type { EnemyKind, LevelDef } from "./levels";
import type { Sound } from "./audio";
import { bakeAngel, bakeSiege, ANGEL_W, ANGEL_H, ANGEL_FRAMES } from "./art/blessings";
import { steerGrace, GRACE_TRACK_SECONDS, ANGEL_COOLDOWN, ANGEL_FIRE_TIMES, ANGEL_SHIELD_HP, ANGEL_SHIELD_SECONDS, angelFireCount, healedHp } from "./grace";
import { DIFFICULTY, type Difficulty } from "./difficulty";
import { keysText } from "./controls";
import { addXp, BOSS_XP, XP_REWARD } from "./xp";
import { coinChance, damageMult, maxHpWith, noAttributes, regenMult, spendPoint, takenMult, xpMult, type AttributeId, type Attributes } from "./attributes";

export const W = 480;
export const H = 270;
const GROUND = 236;
const GRAV = 900;

/** Shared input state, written by keyboard and touch buttons. */
export const input = { left: false, right: false, jump: false, atk: false, heavy: false, dash: false, block: false, interact: false, potion: false };
type Key = keyof typeof input;

export interface HudState {
  hp: number;
  maxHp: number;
  en: number;
  combo: number;
  wave: string;
  boss: null | { hp: number; max: number };
  coins: number;
  potions: number;
  xp: number;
  attrs: Attributes;
  prompt: string;
}
export interface Hooks {
  hud(h: HudState): void;
  complete(): void;
  over(): void;
  shop(): void;
  toast(msg: string): void;
  progress?(value: GameProgress): void;
  levelUp?(level: number): void;
  travel?(direction: -1 | 1): void;
  checkpoint?(x: number, y: number, hp: number): void;
}
type Plat = { x: number; y: number; w: number };
interface Crate { x: number; hp: number; img: Phaser.GameObjects.Image; plat: Plat }
interface House { x: number; used: boolean; img: Phaser.GameObjects.Image }

interface Stats {
  hp: number; dmg: number; speed: number; range: number; cd: number;
  w: number; h: number; armor?: boolean; shield?: boolean; ranged?: boolean; charger?: boolean;
}
const STATS: Record<EnemyKind | "boss", Stats> = {
  soldier: { hp: 40, dmg: 8, speed: 45, range: 26, cd: 1.3, w: 14, h: 40, shield: true },
  archer: { hp: 30, dmg: 7, speed: 40, range: 0, cd: 2.2, w: 14, h: 40, ranged: true },
  templar: { hp: 65, dmg: 11, speed: 62, range: 28, cd: 1.0, w: 15, h: 42 },
  heavy: { hp: 120, dmg: 16, speed: 30, range: 34, cd: 1.8, w: 20, h: 50, armor: true, shield: true },
  order: { hp: 170, dmg: 18, speed: 50, range: 42, cd: 1.4, w: 20, h: 54, armor: true, charger: true },
  paladin: { hp: 150, dmg: 16, speed: 58, range: 32, cd: 1.2, w: 18, h: 48, armor: true, shield: true, charger: true },
  bishop: { hp: 55, dmg: 14, speed: 34, range: 0, cd: 2.6, w: 15, h: 44, ranged: true },
  boss: { hp: 900, dmg: 22, speed: 40, range: 80, cd: 1.6, w: 40, h: 100, armor: true },
};
const DEFS: Record<string, CharacterDef> = Object.fromEntries(ALL_CHARACTERS.map((d) => [d.key, d]));
const KIND_DEF: Record<EnemyKind, string> = { soldier: "soldier", archer: "archer", templar: "templar", heavy: "heavy", order: "order", paladin: "paladin", bishop: "bishop" };

/** Boss tuning (Carrasco and Grand Master): edit these numbers to rebalance the fights. */
const BOSS = {
  bodyHalfWidth: 22,   // half-width of the boss's body: touching it hurts
  bodyDamage: 0.5,     // contact damage = boss damage x this
  bodyKnock: 260,      // how hard the player is shoved out
  bodyCooldown: 0.9,   // seconds between contact hits
  restScale: 0.55,     // multiplies every pause between attacks (lower = more aggressive)
  comboChance: 0.45,   // chance to chain straight into another attack
  rageComboBonus: 0.2, // extra chance in the second phase
  comboRange: 130,     // only chains when the player is this close
};

/** Controller feel: small forgiveness windows (seconds) that make the controls feel responsive. */
const FEEL = {
  coyote: 0.1,        // you can still jump this long after walking off a ledge
  jumpBuffer: 0.12,   // a jump pressed this long before landing still counts
  inputBuffer: 0.15,  // attack / heavy / dash pressed while busy (recovering, landing, hurt) still counts
};

interface Fighter {
  kind: EnemyKind | "boss" | "player";
  def: CharacterDef;
  spr: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  x: number; y: number; vx: number; vy: number;
  face: 1 | -1;
  hp: number; max: number;
  state: string; t: number; cd: number; inv: number;
  hitSet: Set<Fighter>;
  fired: boolean;
  onGround: boolean;
  st: Stats;
  dead: boolean;
  entered: boolean;
  blessingHp?: number;
  blessingTime?: number;
  blessingAura?: Phaser.GameObjects.Image;
  bodyCd?: number;
  chain?: number;
  dashInv?: number; // dash invulnerability: dodges melee attacks, never projectiles
}

interface Proj { spr: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy?: number; track?: number; w: number; h: number; dmg: number; kind: "arrow" | "wave" | "grace" | "fire" | "groundFire"; life: number; owner: "enemy" | "player" }
interface Pillar { warn: Phaser.GameObjects.Ellipse; beam: Phaser.GameObjects.Rectangle | null; x: number; t: number; hit: boolean }
interface Angel { spr: Phaser.GameObjects.Sprite; dust: Phaser.GameObjects.Particles.ParticleEmitter; left: number; right: number; t: number; healed: boolean; fires: number; fireXs: number[] }

const PLAYER_ATK: Record<string, { dmg: number; frames: number[]; reach: number; w: number; knock: number; heavy?: boolean }> = {
  atk1: { dmg: 10, frames: [2], reach: 18, w: 30, knock: 60 },
  atk2: { dmg: 12, frames: [2], reach: 18, w: 30, knock: 60 },
  atk3: { dmg: 14, frames: [2, 3], reach: 22, w: 34, knock: 90 },
  atk4: { dmg: 22, frames: [3, 4], reach: 20, w: 40, knock: 200, heavy: true },
  heavy: { dmg: 36, frames: [4, 5], reach: 24, w: 44, knock: 240, heavy: true },
  air: { dmg: 14, frames: [1, 2], reach: 16, w: 34, knock: 80 },
  counter: { dmg: 40, frames: [1, 2], reach: 22, w: 40, knock: 220, heavy: true },
};

const baked = new Map<string, ReturnType<typeof bakeCharacter>>();

export class GameScene extends Phaser.Scene {
  level: LevelDef; hooks: Hooks; sfx: Sound;
  player!: Fighter;
  enemies: Fighter[] = [];
  boss: Fighter | null = null;
  projs: Proj[] = [];
  orbs: { spr: Phaser.GameObjects.Image; x: number; y: number; t: number }[] = [];
  bg!: Phaser.GameObjects.TileSprite;
  bgScale = 1;
  waveIdx = 0;
  arena: [number, number] | null = null;
  bossStarted = false;
  ended = false;
  hitstop = 0;
  prev: Record<Key, boolean> = { ...input };
  energy = 50;
  combo = 0; comboT = 0;
  buffered = false;
  coyoteT = 0; jumpBufT = 0; atkBufT = 0; heavyBufT = 0; dashBufT = 0;
  blockT = 0;
  moveT = 0;
  hudKey = "";
  sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  goArrow!: Phaser.GameObjects.Text;
  plats: Plat[] = [];
  crates: Crate[] = [];
  houses: House[] = [];
  merchantX = -1;
  merchantSpr: Phaser.GameObjects.Sprite | null = null;
  pillars: Pillar[] = [];
  angel: Angel | null = null;
  angelCooldown = 3;
  fireWarnings: { spr: Phaser.GameObjects.Ellipse; x: number; y: number; t: number }[] = [];
  prompt = "";
  coinsFx: { spr: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; t: number }[] = [];
  skyline: Phaser.GameObjects.TileSprite[] = [];
  savedProgress: GameProgress | undefined;
  worldOptions: WorldSceneOptions | undefined;
  worldCleared = false;
  checkpointT = 0;

  constructor(level: LevelDef, hooks: Hooks, sfx: Sound, savedProgress?: GameProgress, worldOptions?: WorldSceneOptions) {
    super("game");
    this.level = level; this.hooks = hooks; this.sfx = sfx; this.savedProgress = savedProgress; this.worldOptions = worldOptions; this.worldCleared = worldOptions?.cleared ?? false;
  }

  preload() {
    this.load.image("bg", this.level.bg);
  }

  create() {
    // --- textures
    for (const def of ALL_CHARACTERS) {
      let b = baked.get(def.key);
      if (!b) { b = bakeCharacter(def); baked.set(def.key, b); }
      if (!this.textures.exists(def.key)) {
        const tex = this.textures.addCanvas(def.key, b.canvas)!;
        b.frames.forEach((f) => tex.add(f.name, 0, f.x, f.y, def.size, def.size));
      }
      for (const [name, a] of Object.entries(def.anims)) {
        const k = `${def.key}_${name}`;
        if (this.anims.exists(k)) continue;
        this.anims.create({ key: k, frames: a.frames.map((_, i) => ({ key: def.key, frame: `${name}_${i}` })), frameRate: a.fps, repeat: a.repeat ?? 0 });
      }
    }
    const g = this.add.graphics();
    g.fillStyle(0xffffff).fillRect(0, 0, 2, 2); g.generateTexture("px", 2, 2); g.clear();
    g.fillStyle(0x6a4a2a).fillRect(0, 1, 9, 1); g.fillStyle(0xc0c8d0).fillRect(9, 0, 3, 3); g.fillStyle(0xe8e0d0).fillRect(0, 0, 2, 3);
    g.generateTexture("arrow", 12, 3); g.clear();
    g.fillStyle(0xff9a2a).fillRect(2, 4, 10, 8); g.fillStyle(0xffe08a).fillRect(4, 6, 6, 6); g.fillStyle(0xff5a1a).fillRect(0, 10, 14, 4);
    g.generateTexture("wave", 14, 14); g.clear();
    g.fillStyle(0x5a0a0a).fillCircle(4, 4, 4); g.fillStyle(0xd02a2a).fillCircle(4, 4, 3); g.fillStyle(0xff9a9a).fillRect(2, 2, 2, 2);
    g.generateTexture("orb", 8, 8); g.clear();
    g.fillStyle(0x6a4a10).fillCircle(3, 3, 3); g.fillStyle(0xffcc33).fillCircle(3, 3, 2); g.fillStyle(0xfff2a0).fillRect(2, 1, 1, 2);
    g.generateTexture("coin", 6, 6); g.destroy();
    this.makeArt();

    // --- background (parallax, fills the screen height)
    const img = this.textures.get("bg").getSourceImage() as HTMLImageElement;
    this.bgScale = H / img.height;
    this.bg = this.add.tileSprite(0, 0, W, H, "bg").setOrigin(0).setScrollFactor(0).setDepth(-10);
    this.bg.tileScaleX = this.bgScale; this.bg.tileScaleY = this.bgScale;

    // --- ground + platforms
    const L = this.level.length;
    const tint = Phaser.Display.Color.HexStringToColor(this.level.tint).color;
    // hand-drawn ground strip (stones / earth / planks by theme) repeated along the whole level;
    // its top rows (pebbles, bones, tufts) are drawn above the walking line, behind the characters
    const groundKey = `ground_${this.level.id}`;
    if (!this.textures.exists(groundKey)) this.textures.addCanvas(groundKey, bakeGround(this.level.skyline, tint, this.level.id));
    this.add.tileSprite(0, GROUND - GROUND_TOP, L, GROUND_TILE_H, groundKey).setOrigin(0).setDepth(-5);
    for (const p of this.level.platforms) {
      const key = `siege_${p.w}_${GROUND - p.y}`;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, bakeSiege(p.w, GROUND - p.y));
      this.add.image(p.x - 4, p.y, key).setOrigin(0).setDepth(6);
    }

    this.buildWorld();

    // --- particles
    this.add.particles(0, 0, "px", {
      x: { min: 0, max: W }, y: H + 4, speedY: { min: -45, max: -15 }, speedX: { min: -12, max: 12 },
      lifespan: 5000, scale: { min: 0.5, max: 1 }, alpha: { start: 1, end: 0 },
      tint: [0xff8a2a, 0xffc04a, 0xff4a1a], frequency: 110,
    }).setScrollFactor(0).setDepth(5);
    this.sparks = this.add.particles(0, 0, "px", {
      speed: { min: 60, max: 200 }, angle: { min: 0, max: 360 }, lifespan: 320, scale: { start: 1, end: 0 },
      tint: [0xffffff, 0xffe08a, 0xff9a2a], gravityY: 300, emitting: false,
    }).setDepth(20);
    this.dust = this.add.particles(0, 0, "px", {
      speedX: { min: -50, max: 50 }, speedY: { min: -30, max: -5 }, lifespan: 450, scale: { start: 1.5, end: 0 },
      alpha: { start: 0.7, end: 0 }, tint: 0xb8a088, emitting: false,
    }).setDepth(9);

    // --- player
    loadProgress(this.savedProgress);
    this.player = this.makeFighter("player", DEFS["malik"]!, 60, { hp: maxHpWith(progress.maxHp, progress.attrs), dmg: 0, speed: 75, range: 0, cd: 0, w: 14, h: 40 });
    this.player.face = 1;
    if (this.worldOptions) {
      this.player.x = this.worldOptions.x; this.player.y = this.worldOptions.y;
      if (this.worldOptions.hp !== null) this.player.hp = Math.min(this.player.max, Math.max(1, this.worldOptions.hp));
      this.sync(this.player);
    }

    this.cameras.main.setBounds(0, 0, L, H);
    this.cameras.main.startFollow(this.player.spr, true, 0.12, 0.12, 0, 30);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.fadeIn(600);

    this.goArrow = this.add.text(W - 60, 90, "AVANCE ►", { fontFamily: "Pixelify Sans, monospace", fontSize: "14px", color: "#ffd77a", stroke: "#2a0a0a", strokeThickness: 3 })
      .setScrollFactor(0).setDepth(50).setVisible(false);
    this.tweens.add({ targets: this.goArrow, x: W - 52, yoyo: true, repeat: -1, duration: 400 });

    this.pushHud();
  }

  get rules() { return DIFFICULTY[settings.difficulty]; }
  /** Pause between boss attacks: the base tuning adjusted by the difficulty. */
  get bossRest() { return BOSS.restScale * this.rules.bossRest; }

  makeFighter(kind: Fighter["kind"], def: CharacterDef, x: number, base: Stats): Fighter {
    const rules = this.rules;
    const st = kind === "player" ? base : {
      ...base,
      hp: Math.round(base.hp * (kind === "boss" ? rules.bossHp : rules.enemyHp)),
      speed: base.speed * rules.speed,
      cd: base.cd * rules.cooldown,
    };
    const originY = (def.size - Math.ceil(3 * def.scale)) / def.size;
    const spr = this.add.sprite(x, GROUND, def.key).setOrigin(0.5, originY).setDepth(kind === "player" ? 12 : 10);
    const shadow = this.add.ellipse(x, GROUND, st.w * 1.8, 4, 0x000000, 0.35).setDepth(8);
    const f: Fighter = {
      kind, def, spr, shadow, x, y: GROUND, vx: 0, vy: 0, face: -1, hp: st.hp, max: st.hp,
      state: "free", t: 0, cd: 0.6 + Math.random(), inv: 0, hitSet: new Set(), fired: false, onGround: true, st, dead: false, entered: false,
    };
    this.play(f, "idle");
    return f;
  }

  play(f: Fighter, anim: string, restart = false) {
    const k = `${f.def.key}_${anim}`;
    if (!restart && f.spr.anims.currentAnim?.key === k && f.spr.anims.isPlaying) return;
    f.spr.play(k);
  }
  frame(f: Fighter) { return (f.spr.anims.currentFrame?.index ?? 1) - 1; }
  done(f: Fighter) { return !f.spr.anims.isPlaying; }
  pressed(k: Key) { return input[k] && !this.prev[k]; }

  ladderAt(f: Fighter) {
    for (const p of this.plats) {
      // Matches the ladder baked into each siege tower; collision geometry stays unchanged.
      const x = p.x + Math.round(p.w * 0.48) + 4;
      if (Math.abs(f.x - x) <= 12 && f.y >= p.y - 1 && f.y <= GROUND + 1) return { x, top: p.y };
    }
    return null;
  }

  startClimb(ladder: { x: number; top: number }) {
    const p = this.player;
    p.state = "climb"; p.x = ladder.x;
    p.y = Math.max(ladder.top + 6, Math.min(GROUND - 1, p.y));
    p.vx = 0; p.vy = 0; p.onGround = false;
    p.spr.anims.timeScale = 1;
    this.play(p, "climb", true); this.sync(p);
  }

  updateClimb(dt: number) {
    const p = this.player;
    const ladder = this.ladderAt(p);
    if (!ladder) { p.state = "free"; return; }
    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const direction = (input.block ? 1 : 0) - (input.jump ? 1 : 0);
    p.vx = 0; p.vy = 0; p.onGround = false;
    p.y += direction * 75 * dt;
    if (p.y <= ladder.top) {
      p.y = ladder.top; p.onGround = true; p.state = "free";
      p.spr.anims.timeScale = 1; this.play(p, "idle", true);
    } else if (p.y >= GROUND) {
      p.y = GROUND; p.onGround = true; p.state = "free";
      p.spr.anims.timeScale = 1; this.play(p, "idle", true);
    } else if (move) {
      // Left/right lets go without adding a new button on touch screens.
      p.state = "free"; p.vx = move * 70; p.spr.anims.timeScale = 1;
    } else {
      this.play(p, "climb");
      p.spr.anims.timeScale = direction === 0 ? 0 : 1;
    }
    this.sync(p);
  }

  // ------------------------------------------------------------------ physics
  step(f: Fighter, dt: number, drop = false) {
    const wasGround = f.onGround;
    const prevY = f.y;
    f.vy += GRAV * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.onGround = false;
    if (f.y >= GROUND) { f.y = GROUND; f.vy = 0; f.onGround = true; }
    else if (f.vy >= 0 && !drop) {
      for (const p of this.plats) {
        if (f.x > p.x && f.x < p.x + p.w && prevY <= p.y + 0.5 && f.y >= p.y) { f.y = p.y; f.vy = 0; f.onGround = true; break; }
      }
    }
    const [a, b] = this.arena ?? [8, this.level.length - 8];
    const pad = f.kind === "player" || f.entered ? f.st.w / 2 : -60;
    if (f.x < a + pad) f.x = a + pad;
    if (f.x > b - pad) f.x = b - pad;
    if (f.kind !== "player" && !f.entered && f.x > a + f.st.w && f.x < b - f.st.w) f.entered = true;
    if (!wasGround && f.onGround && f.kind === "player") { this.dust.explode(6, f.x, f.y); }
    return !wasGround && f.onGround;
  }

  sync(f: Fighter) {
    f.spr.setPosition(Math.round(f.x), Math.round(f.y));
    f.spr.setFlipX(f.face < 0);
    f.shadow.setPosition(Math.round(f.x), this.groundBelow(f));
    f.shadow.setAlpha(f.dead ? 0 : 0.35);
  }
  groundBelow(f: Fighter) {
    for (const p of this.plats) if (f.x > p.x && f.x < p.x + p.w && f.y <= p.y + 1) return p.y;
    return GROUND;
  }

  hurtbox(f: Fighter) { return { x1: f.x - f.st.w / 2, x2: f.x + f.st.w / 2, y1: f.y - f.st.h, y2: f.y }; }
  box(f: Fighter, reach: number, w: number, h: number, yoff = 0) {
    const cx = f.x + f.face * reach;
    return { x1: cx - w / 2, x2: cx + w / 2, y1: f.y - yoff - h, y2: f.y - yoff };
  }
  overlap(a: { x1: number; x2: number; y1: number; y2: number }, b: typeof a) { return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1; }

  // ------------------------------------------------------------------ main loop
  override update(_t: number, deltaMs: number) {
    if (this.hitstop > 0) {
      this.hitstop -= deltaMs;
      if (this.hitstop <= 0) this.anims.resumeAll();
      return;
    }
    const dt = Math.min(deltaMs, 40) / 1000;
    this.updatePlayer(dt);
    for (const e of this.enemies) e.kind === "boss" ? this.updateBoss(e, dt) : this.updateEnemy(e, dt);
    this.separate();
    this.updateProjs(dt);
    this.updateOrbs(dt);
    this.updatePillars(dt);
    this.updateBlessings(dt);
    this.updateWaves();
    this.enemies = this.enemies.filter((e) => e.spr.active);
    this.bg.tilePositionX = (this.cameras.main.scrollX * 0.15) / this.bgScale;
    // detailed buildings (i = 0) are the nearest layer and scroll fastest; the hazy silhouettes (i = 1) sit behind them
    this.skyline.forEach((t, i) => { t.tilePositionX = this.cameras.main.scrollX * (0.55 - i * 0.25); });
    this.updateWorld(dt);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.worldOptions && !this.player.dead && !this.ended) {
      const p = this.player;
      const left = this.worldOptions.back && p.x < 65 && !this.arena;
      const right = this.worldCleared && p.x > this.level.length - 85 && !this.arena;
      if (left || right) {
        this.prompt = right && this.level.act === 2 ? "Fim desta primeira parte · Abra o mapa" : `INTERAGIR (${keysText("interact", 1)}) · ${left ? "Voltar à região anterior" : "Atravessar para a próxima região"}`;
        if (this.pressed("interact") && !(right && this.level.act === 2)) {
          this.persistProgress(); this.hooks.checkpoint?.(p.x, p.y, p.hp);
          this.ended = true; this.hooks.travel?.(left ? -1 : 1);
        }
      }
      this.checkpointT += dt;
      if (this.checkpointT >= 2) { this.checkpointT = 0; this.hooks.checkpoint?.(p.x, p.y, p.hp); }
    }
    this.prev = { ...input };
    this.pushHud();
  }

  pushHud() {
    const p = this.player;
    const wavesTotal = this.level.waves.length;
    const wave = this.arena ? (this.boss ? "CHEFE" : `ONDA ${this.waveIdx}/${wavesTotal}`) : "";
    const h: HudState = {
      hp: Math.max(0, Math.ceil(p.hp)), maxHp: p.max, en: Math.floor(this.energy), combo: this.combo, wave,
      boss: this.boss ? { hp: Math.max(0, Math.ceil(this.boss.hp)), max: this.boss.max } : null,
      coins: 0, potions: 0, xp: progress.xp, attrs: progress.attrs, prompt: "",
    };
    h.coins = progress.coins; h.potions = progress.potions; h.prompt = this.prompt;
    const key = `${h.hp}|${h.en}|${h.combo}|${h.wave}|${h.boss?.hp}|${h.coins}|${h.potions}|${h.prompt}|${h.maxHp}|${h.xp}|${Object.values(h.attrs)}`;
    if (key !== this.hudKey) { this.hudKey = key; this.hooks.hud(h); }
  }

  // ------------------------------------------------------------------ player
  updatePlayer(dt: number) {
    const p = this.player;
    p.inv = Math.max(0, p.inv - dt);
    p.dashInv = Math.max(0, (p.dashInv ?? 0) - dt);
    p.spr.setAlpha(p.inv > 0 && p.state !== "dash" && Math.floor(p.inv * 20) % 2 ? 0.5 : 1);
    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const free = p.state === "free" || p.state === "land";
    this.energy = Math.min(100, this.energy + dt * 4 * regenMult(progress.attrs));
    // controller feel: a press just before you regain control still counts (buffers), and you can still jump a moment after leaving a ledge (coyote time)
    this.jumpBufT = this.pressed("jump") ? FEEL.jumpBuffer : Math.max(0, this.jumpBufT - dt);
    this.atkBufT = this.pressed("atk") ? FEEL.inputBuffer : Math.max(0, this.atkBufT - dt);
    this.heavyBufT = this.pressed("heavy") ? FEEL.inputBuffer : Math.max(0, this.heavyBufT - dt);
    this.dashBufT = this.pressed("dash") ? FEEL.inputBuffer : Math.max(0, this.dashBufT - dt);
    this.coyoteT = p.onGround ? FEEL.coyote : Math.max(0, this.coyoteT - dt);

    if (p.dead) { p.vx *= 0.9; this.step(p, dt); this.sync(p); return; }
    if (this.ended) { p.vx = 0; this.step(p, dt); this.sync(p); return; }
    if (p.state === "climb") { this.updateClimb(dt); return; }

    if (free) {
      if (p.state === "land" && this.done(p)) p.state = "free";
      const ladder = this.ladderAt(p);
      if (ladder && ((input.jump && p.y > ladder.top + 1) || (input.block && p.y <= ladder.top + 1))) {
        this.startClimb(ladder); return;
      }
      if (p.onGround) {
        if (this.atkBufT > 0) return this.startAttack("atk1");
        if (this.heavyBufT > 0 && this.energy >= 25) { this.energy -= 25; this.sfx.heavySwing(); return this.startAttack("heavy"); }
        if (this.dashBufT > 0 && this.energy >= 10) return this.startDash();
        if (input.block) { p.state = "block"; this.blockT = 0; p.vx = 0; this.play(p, "block"); this.sync(p); return; }
      } else if (this.pressed("atk")) {
        return this.startAttack("air");
      } else if (this.dashBufT > 0 && this.energy >= 10) return this.startDash();
      // jump: coyote time (just after leaving a ledge) + jump buffer (pressed just before landing)
      if (this.jumpBufT > 0 && this.coyoteT > 0 && p.vy >= 0) {
        p.vy = -340; p.onGround = false; this.jumpBufT = 0; this.coyoteT = 0;
        this.sfx.jump(); this.dust.explode(5, p.x, p.y);
      }

      if (move) { p.face = move > 0 ? 1 : -1; this.moveT += dt; } else this.moveT = 0;
      const running = this.moveT > 0.35;
      const target = move * (running ? 150 : 78);
      p.vx += (target - p.vx) * Math.min(1, dt * (p.onGround ? 14 : 6));
      if (!move && Math.abs(p.vx) < 4) p.vx = 0;
      const drop = input.block && !p.onGround;
      const landed = this.step(p, dt, drop);
      if (landed) { this.sfx.land(); if (!move) { p.state = "land"; this.play(p, "land", true); } }
      if (p.state === "free") {
        if (!p.onGround) this.play(p, p.vy < 0 ? "jump" : "fall");
        else if (Math.abs(p.vx) > 100) this.play(p, "run");
        else if (Math.abs(p.vx) > 5) this.play(p, "walk");
        else this.play(p, "idle");
        // keep feet glued: animation speed follows movement speed
        const a = p.spr.anims;
        if (a.currentAnim?.key === "malik_walk") a.timeScale = Math.max(0.5, Math.abs(p.vx) / 70);
        else if (a.currentAnim?.key === "malik_run") a.timeScale = Math.max(0.7, Math.abs(p.vx) / 140);
        else a.timeScale = 1;
      }
      this.sync(p);
      return;
    }
    p.spr.anims.timeScale = 1;

    const atk = PLAYER_ATK[p.state];
    if (atk) {
      const fi = this.frame(p);
      if (p.state !== "air") p.vx *= Math.pow(0.0001, dt);
      if (atk.frames.includes(fi)) {
        if (fi === atk.frames[0] && p.vx * p.face < 40 && p.onGround) p.vx = p.face * (atk.heavy ? 90 : 50);
        this.playerHit(atk);
      }
      if (p.state.startsWith("atk") && this.pressed("atk") && fi >= 1) this.buffered = true;
      const landed = this.step(p, dt);
      if (p.state === "air" && landed) { p.state = "free"; this.sfx.land(); }
      else if (this.done(p)) {
        const n = p.state.startsWith("atk") ? Number(p.state[3]) : 0;
        if (this.buffered && n && n < 4) this.startAttack(`atk${n + 1}`);
        else p.state = "free";
      }
      this.sync(p);
      return;
    }

    if (p.state === "dash") {
      p.t -= dt;
      p.vy = 0;
      if (Math.random() < 0.6) this.dust.explode(1, p.x - p.face * 6, p.y - 2);
      this.step(p, dt);
      if (p.t <= 0) { p.state = "free"; p.vx *= 0.4; }
    } else if (p.state === "block") {
      this.blockT += dt;
      if (move) p.face = move > 0 ? 1 : -1;
      p.vx *= 0.8;
      this.step(p, dt);
      if (!input.block) p.state = "free";
    } else if (p.state === "hurt") {
      p.t -= dt; p.vx *= Math.pow(0.02, dt);
      this.step(p, dt);
      if (p.t <= 0) p.state = "free";
    }
    this.sync(p);
  }

  startAttack(name: string) {
    const p = this.player;
    p.state = name; p.hitSet.clear(); this.buffered = false;
    this.atkBufT = 0; this.heavyBufT = 0; // the buffered press has been used
    this.play(p, name, true);
    if (name !== "heavy") this.sfx.swing();
    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (move) p.face = move > 0 ? 1 : -1;
    this.sync(p);
  }
  startDash() {
    const p = this.player;
    this.energy -= 10;
    this.dashBufT = 0;
    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (move) p.face = move > 0 ? 1 : -1;
    p.state = "dash"; p.t = 0.22; p.vx = p.face * 320; p.dashInv = 0.3;
    this.play(p, "dash", true); this.sfx.dash();
    this.sync(p);
  }

  playerHit(atk: (typeof PLAYER_ATK)[string]) {
    const p = this.player;
    const hb = this.box(p, atk.reach, atk.w, 40, 2);
    for (const e of this.enemies) {
      if (e.dead || p.hitSet.has(e) || !this.overlap(hb, this.hurtbox(e))) continue;
      p.hitSet.add(e);
      this.damageEnemy(e, atk.dmg * progress.dmg * damageMult(progress.attrs), atk.knock, !!atk.heavy);
    }
    for (const c of this.crates) {
      if (c.hp <= 0 || p.hitSet.has(c as never)) continue;
      if (!this.overlap(hb, { x1: c.x - 10, x2: c.x + 10, y1: GROUND - 20, y2: GROUND })) continue;
      p.hitSet.add(c as never);
      this.hitCrate(c, atk.heavy ? 2 : 1);
    }
  }

  damageEnemy(e: Fighter, dmg: number, knock: number, heavy: boolean) {
    const p = this.player;
    const facingPlayer = (p.x - e.x) * e.face > 0;
    const hx = e.x - p.face * e.st.w * 0.3;
    const hy = e.y - e.st.h * 0.6;
    if (e.state === "roar") return;
    // the Grand Master parries frontal hits while guarding and answers with a devastating counter
    if (e.kind === "boss" && this.isGrandMaster(e) && e.state === "guard" && facingPlayer) {
      this.sfx.clang(); this.sparks.explode(20, hx, hy);
      this.freeze(110); this.cameras.main.flash(70, 255, 240, 180);
      e.state = "counter"; e.hitSet.clear(); e.fired = false; this.play(e, "counter", true);
      return;
    }
    if (e.st.shield && facingPlayer && !heavy && (e.state === "free" || e.state === "block") && Math.random() < this.rules.block) {
      this.sfx.clang(); this.sparks.explode(10, hx, hy);
      e.state = "block"; e.t = 0.35; this.play(e, "block", true);
      e.vx = -e.face * 40;
      this.freeze(40);
      return;
    }
    const absorbed = Math.min(dmg, e.blessingHp ?? 0);
    if (absorbed > 0) {
      e.blessingHp = (e.blessingHp ?? 0) - absorbed;
      this.sparks.explode(14, hx, hy);
      this.sfx.clang();
      if (e.blessingHp <= 0) { e.blessingAura?.destroy(); delete e.blessingAura; }
      if (absorbed >= dmg) return;
    }
    e.hp -= dmg - absorbed;
    this.energy = Math.min(100, this.energy + 4);
    this.combo++; this.comboT = 2;
    this.sfx.hit();
    this.sparks.explode(heavy ? 18 : 10, hx, hy);
    e.spr.setTintFill(0xffffff);
    this.time.delayedCall(70, () => e.spr.active && this.untint(e));
    this.freeze(heavy ? 90 : 45);
    this.cameras.main.shake(heavy ? 140 : 70, heavy ? 0.008 : 0.003);
    if (e.hp <= 0) return this.killEnemy(e);
    if (e.kind === "boss") return;
    if (!e.st.armor || heavy) {
      e.state = "hurt"; e.t = heavy ? 0.5 : 0.3; this.play(e, "hurt", true);
      e.vx = p.face * knock * (e.st.armor ? 0.5 : 1);
      if (heavy && !e.st.armor) e.vy = -160;
    }
  }

  killEnemy(e: Fighter) {
    e.dead = true; e.state = "dead"; e.vx = this.player.face * 120; e.vy = -120;
    this.play(e, "death", true); this.sfx.death();
    this.gainXp(e);
    if (e.kind === "boss") return this.bossDefeated(e);
    const extraCoin = Math.random() < coinChance(progress.attrs) ? 1 : 0;
    this.dropCoins(e.x, e.y - 16, (e.st.armor ? 5 : 2 + Math.floor(Math.random() * 2)) + extraCoin);
    if (Math.random() < this.rules.healDrop) {
      const spr = this.add.image(e.x, e.y - 10, "orb").setDepth(11);
      this.orbs.push({ spr, x: e.x, y: e.y - 10, t: 0 });
    }
    this.time.delayedCall(1400, () => {
      this.tweens.add({ targets: [e.spr], alpha: 0, duration: 500, onComplete: () => { e.spr.destroy(); e.shadow.destroy(); } });
    });
  }

  /** XP for a defeated enemy: a floating number, the bar and, when it fills, the level up. */
  gainXp(e: Fighter) {
    const base = e.kind === "boss" ? BOSS_XP[this.level.act] : XP_REWARD[e.kind as EnemyKind];
    const amount = Math.round(base * xpMult(progress.attrs));
    const result = addXp(progress.xp, amount);
    if (!result.gained) return; // already at the top level
    progress.xp = result.xp;
    this.persistProgress();
    const label = this.add.text(e.x, e.y - e.st.h - 4, `+${result.gained} XP`, { fontFamily: "Pixelify Sans, monospace", fontSize: "10px", color: "#fde047", stroke: "#2a0a0a", strokeThickness: 3 })
      .setOrigin(0.5).setDepth(30);
    this.tweens.add({ targets: label, y: label.y - 22, alpha: 0, duration: 900, ease: "Quad.easeIn", onComplete: () => label.destroy() });
    if (result.leveledUp) this.levelUp(result.level);
  }

  levelUp(level: number) {
    this.sfx.levelUp();
    this.hooks.levelUp?.(level);
    // golden light rising around Malik
    const glow = this.add.particles(this.player.x, this.player.y - 2, "px", {
      x: { min: -14, max: 14 }, speedY: { min: -95, max: -35 }, lifespan: 750,
      scale: { start: 1.8, end: 0 }, tint: [0xfff2b0, 0xfde047, 0xf59e0b], emitting: false,
    }).setDepth(20);
    glow.explode(32);
    this.time.delayedCall(900, () => glow.destroy());
  }

  /** The scroll can only open while the fight is still going. */
  canChooseAttribute() { return !this.ended && !this.player.dead; }

  chooseAttribute(id: AttributeId) {
    const attrs = spendPoint(progress.xp, progress.attrs, id);
    if (!attrs) return false;
    const before = this.player.max;
    progress.attrs = attrs;
    this.player.max = maxHpWith(progress.maxHp, attrs);
    this.player.hp += this.player.max - before; // new life arrives already filled
    this.persistProgress(); this.pushHud();
    return true;
  }

  freeze(ms: number) { this.hitstop = ms; this.anims.pauseAll(); }

  damagePlayer(dmg: number, fromX: number, knock = 120, projectile = false) {
    dmg *= this.rules.damage * takenMult(progress.attrs);
    const p = this.player;
    if (p.dead || p.inv > 0 || this.ended) return;
    if (!projectile && (p.dashInv ?? 0) > 0) return;
    const facing = (fromX - p.x) * p.face > 0;
    if (p.state === "block" && facing) {
      if (this.blockT < 0.2) {
        // perfect parry -> counter
        this.sfx.clang(); this.sparks.explode(22, p.x + p.face * 10, p.y - 26);
        this.freeze(120); this.cameras.main.flash(80, 255, 230, 160);
        for (const e of this.enemies) if (!e.dead && e.kind !== "boss" && Math.abs(e.x - p.x) < 70) { e.state = "hurt"; e.t = 0.8; this.play(e, "hurt", true); }
        this.energy = Math.min(100, this.energy + 15);
        p.inv = 0.4;
        this.startAttack("counter");
        return;
      }
      this.sfx.clang(); this.sparks.explode(8, p.x + p.face * 10, p.y - 26);
      p.hp -= dmg * 0.15; p.vx = -p.face * knock * 0.6;
      this.energy = Math.min(100, this.energy + 3);
      if (p.hp <= 0) this.playerDie();
      return;
    }
    p.hp -= dmg; this.combo = 0;
    this.sfx.hurt();
    this.cameras.main.shake(120, 0.006);
    p.spr.setTintFill(0xff4040);
    this.time.delayedCall(90, () => p.spr.clearTint());
    if (p.hp <= 0) return this.playerDie();
    p.state = "hurt"; p.t = 0.35; p.inv = 0.8;
    p.vx = (p.x < fromX ? -1 : 1) * knock; p.vy = -100;
    this.play(p, "hurt", true);
  }

  playerDie() {
    const p = this.player;
    p.dead = true; p.hp = 0; p.state = "dead"; this.play(p, "death", true); this.sfx.death();
    this.time.timeScale = 1;
    this.time.delayedCall(1800, () => this.hooks.over());
  }

  // ------------------------------------------------------------------ enemies
  updateEnemy(e: Fighter, dt: number) {
    const p = this.player;
    if (e.dead) { e.vx *= 0.92; this.step(e, dt); this.sync(e); return; }
    e.cd -= dt;
    const dx = p.x - e.x, dist = Math.abs(dx), dy = Math.abs(p.y - e.y);
    const s = e.st;
    switch (e.state) {
      case "free": {
        e.face = dx > 0 ? 1 : -1;
        if (e.kind === "bishop" && e.entered && this.arena && !p.dead && !this.angel && this.angelCooldown <= 0 && e.cd <= 0) {
          this.angelCooldown = ANGEL_COOLDOWN;
          e.state = "bell"; e.fired = false; e.vx = 0;
          this.play(e, "bell", true);
          break;
        }
        if (s.ranged) {
          if (dist < 110) { e.vx = -e.face * s.speed; this.play(e, "walk"); }
          else if (dist > 220 || !e.entered) { e.vx = e.face * s.speed; this.play(e, "walk"); }
          else { e.vx = 0; this.play(e, "idle"); }
          if (e.cd <= 0 && e.entered && dist < 260) { e.state = "shoot"; e.fired = false; e.vx = 0; this.play(e, "shoot", true); }
        } else {
          if (s.charger && e.cd <= 0 && dist > 110 && dist < 220 && Math.random() < 0.02) {
            e.state = "charge"; e.t = 0.9; this.play(e, "charge", true); e.hitSet.clear(); break;
          }
          if (dist > s.range || dy > 30) { e.vx = e.face * s.speed; this.play(e, "walk"); }
          else { e.vx = 0; this.play(e, "idle"); }
          if (e.cd <= 0 && dist <= s.range + 6 && dy < 30 && !p.dead) {
            const a = e.kind === "templar" || e.kind === "order" || e.kind === "paladin" ? (Math.random() < 0.5 ? "atk2" : "atk") : "atk";
            e.state = a; e.hitSet.clear(); e.fired = false; e.vx = 0; this.play(e, a, true);
          }
        }
        break;
      }
      case "atk": case "atk2": {
        e.vx = 0;
        const fi = this.frame(e);
        const active = e.state === "atk" ? [2, 3] : [3];
        if (active.includes(fi) && !e.hitSet.has(p)) {
          if (fi === active[0]) this.sfx.swing();
          if (this.overlap(this.box(e, s.range * 0.7, s.range + 8, s.h, 2), this.hurtbox(p))) { e.hitSet.add(p); this.damagePlayer(s.dmg, e.x); }
        }
        // paladin's sacred cut releases a golden shockwave
        if (e.kind === "paladin" && e.state === "atk2" && fi === 3 && !e.fired) {
          e.fired = true;
          this.sfx.heavySwing();
          this.shockwave(e.x + e.face * 24, e.face, 200, 0xffe08a);
        }
        if (this.done(e)) { e.state = "free"; e.cd = s.cd + Math.random() * 0.8; }
        break;
      }
      case "charge": {
        e.t -= dt; e.vx = e.face * 210;
        if (!e.hitSet.has(p) && this.overlap(this.hurtbox(e), this.hurtbox(p))) { e.hitSet.add(p); this.damagePlayer(s.dmg, e.x, 220); }
        if (e.t <= 0) { e.state = "free"; e.cd = s.cd + 1; }
        break;
      }
      case "shoot": {
        if (this.frame(e) >= (e.kind === "bishop" ? 3 : 4) && !e.fired) { e.fired = true; this.fireArrow(e); }
        if (this.done(e)) { e.state = "free"; e.cd = s.cd + Math.random(); }
        break;
      }
      case "bell": {
        e.vx = 0;
        if (this.frame(e) >= 3 && !e.fired) { e.fired = true; this.summonAngel(); }
        if (this.done(e)) { e.state = "free"; e.cd = s.cd; }
        break;
      }
      case "hurt": case "block":
        e.t -= dt; e.vx *= Math.pow(0.02, dt);
        if (e.t <= 0) { e.state = "free"; e.cd = Math.max(e.cd, 0.4); }
        break;
    }
    this.step(e, dt);
    this.sync(e);
  }

  fireArrow(e: Fighter) {
    const y = e.y - e.st.h * 0.62;
    if (e.kind === "bishop") {
      // Magia da Graça: a slow radiant orb that can be blocked and reflected
      this.sfx.arrow();
      const spr = this.add.image(e.x, y, "grace").setDepth(15);
      this.tweens.add({ targets: spr, angle: 360, repeat: -1, duration: 900 });
      this.projs.push({ spr, x: e.x + e.face * 12, y, vx: e.face * 150, vy: 0, track: GRACE_TRACK_SECONDS, w: 10, h: 10, dmg: e.st.dmg, kind: "grace", life: 3.5, owner: "enemy" });
      return;
    }
    this.sfx.arrow();
    const spr = this.add.image(e.x, y, "arrow").setDepth(15).setFlipX(e.face < 0);
    this.projs.push({ spr, x: e.x + e.face * 10, y, vx: e.face * 230, w: 10, h: 3, dmg: e.st.dmg, kind: "arrow", life: 2.5, owner: "enemy" });
  }

  separate() {
    const list = this.enemies.filter((e) => !e.dead && e.kind !== "boss");
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!, b = list[j]!;
        const d = b.x - a.x, min = (a.st.w + b.st.w) * 0.6;
        if (Math.abs(d) < min && Math.abs(a.y - b.y) < 20) {
          const push = (min - Math.abs(d)) / 2 * (d >= 0 ? 1 : -1);
          a.x -= push; b.x += push;
        }
      }
  }

  updateProjs(dt: number) {
    const p = this.player;
    for (const pr of [...this.projs]) {
      if (pr.life <= 0) continue;
      if (pr.kind === "grace" && pr.owner === "enemy" && (pr.track ?? 0) > 0 && !p.dead) {
        const velocity = steerGrace(pr.vx, pr.vy ?? 0, p.x - pr.x, p.y - p.st.h / 2 - pr.y, Math.min(dt, pr.track ?? 0));
        pr.vx = velocity.vx; pr.vy = velocity.vy; pr.track = Math.max(0, (pr.track ?? 0) - dt);
      }
      pr.x += pr.vx * dt; pr.y += (pr.vy ?? 0) * dt; pr.life -= dt;
      if (pr.kind === "fire" && pr.y + pr.h / 2 >= GROUND) {
        pr.life = 0;
        this.explodeAngelFire(pr.x, pr.dmg);
        continue;
      }
      pr.spr.setPosition(Math.round(pr.x), Math.round(pr.y));
      if (pr.kind === "groundFire") pr.spr.setScale(1, 0.9 + Math.sin(pr.life * 30) * 0.1);
      const b = { x1: pr.x - pr.w / 2, x2: pr.x + pr.w / 2, y1: pr.y - pr.h / 2, y2: pr.y + pr.h / 2 };
      if (pr.owner === "enemy" && this.overlap(b, this.hurtbox(p))) {
        if (pr.kind === "wave" && !p.onGround) continue;
        const facing = pr.vx * p.face < 0;
        if ((pr.kind === "arrow" || pr.kind === "grace") && p.state === "block" && facing) {
          this.sfx.clang(); this.sparks.explode(6, pr.x, pr.y);
          pr.owner = "player"; pr.vx = -pr.vx * 1.2; pr.vy = -(pr.vy ?? 0) * 1.2; pr.track = 0; pr.spr.setFlipX(!pr.spr.flipX); pr.spr.setTint(0xffe08a);
          continue;
        }
        this.damagePlayer(pr.dmg, pr.x - pr.vx, 120, true);
        if (pr.kind !== "fire") pr.life = 0;
      } else if (pr.owner === "player") {
        for (const e of this.enemies) if (!e.dead && this.overlap(b, this.hurtbox(e))) { this.damageEnemy(e, 15, 80, false); pr.life = 0; break; }
      }
    }
    this.projs = this.projs.filter((pr) => {
      if (pr.life > 0) return true;
      pr.spr.destroy(); return false;
    });
  }

  explodeAngelFire(x: number, dmg: number) {
    const burst = this.add.particles(x, GROUND - 5, "px", {
      tint: [0xffed9a, 0xff9a2a, 0xd84a25], speed: { min: 35, max: 110 },
      angle: { min: 190, max: 350 }, gravityY: 170, lifespan: 450,
      scale: { start: 1.4, end: 0 }, emitting: false,
    }).setDepth(15);
    burst.explode(24);
    this.time.delayedCall(500, () => burst.destroy());
    for (const direction of [-1, 1]) {
      const spr = this.add.image(x, GROUND - 7, "angel_ground_fire").setDepth(15).setFlipX(direction < 0);
      this.projs.push({ spr, x, y: GROUND - 7, vx: direction * 105, vy: 0, w: 20, h: 14, dmg, kind: "groundFire", life: 1.8, owner: "enemy" });
    }
  }

  updateOrbs(dt: number) {
    const p = this.player;
    this.orbs = this.orbs.filter((o) => {
      o.t += dt;
      o.spr.setPosition(o.x, Math.round(o.y + Math.sin(o.t * 5) * 2 - Math.min(o.t * 20, 6)));
      if (Math.abs(o.x - p.x) < 14 && Math.abs(o.y - (p.y - 16)) < 30) {
        p.hp = Math.min(p.max, p.hp + 25); this.sfx.pickup(); this.sparks.explode(10, o.x, o.y);
        o.spr.destroy(); return false;
      }
      if (o.t > 12) { o.spr.destroy(); return false; }
      return true;
    });
  }

  // ------------------------------------------------------------------ waves / flow
  summonAngel() {
    if (!this.arena || this.angel || this.player.dead) return;
    const [left, right] = this.arena;
    this.sfx.bell();
    const spr = this.add.sprite(left - ANGEL_W / 2, 48, "angel", "a0").setDepth(16).play("angel_fly");
    const dust = this.add.particles(0, 0, "px", {
      speedY: { min: 32, max: 52 }, speedX: { min: -12, max: 12 }, lifespan: 3400,
      tint: [0xffdf86, 0xfff2b0, 0xc89a3a], scale: { start: 0.8, end: 0.3 },
      alpha: { start: 0.85, end: 0 }, frequency: 55,
    }).setDepth(11);
    const fireXs = Array.from({ length: angelFireCount(settings.difficulty) }, (_, i) => left + 24 + (i + 0.15 + Math.random() * 0.7) * (right - left - 48) / 3);
    this.angel = { spr, dust, left, right, t: 0, healed: false, fires: 0, fireXs };
    this.angelCooldown = ANGEL_COOLDOWN;
  }

  updateBlessings(dt: number) {
    this.angelCooldown = Math.max(0, this.angelCooldown - dt);
    for (const enemy of this.enemies) {
      enemy.blessingTime = Math.max(0, (enemy.blessingTime ?? 0) - dt);
      if (enemy.dead || enemy.blessingTime <= 0) {
        enemy.blessingHp = 0;
        enemy.blessingAura?.destroy(); delete enemy.blessingAura;
      } else {
        enemy.blessingAura?.setPosition(enemy.x, enemy.y - enemy.st.h / 2);
        enemy.blessingAura?.setAlpha(0.65 + Math.sin(enemy.blessingTime * 5) * 0.12);
      }
    }
    const angel = this.angel;
    if (angel) {
      angel.t += dt;
      const x = angel.left - ANGEL_W / 2 + (angel.right - angel.left + ANGEL_W) * angel.t / 5;
      const y = 48 + Math.sin(angel.t * 3) * 3;
      angel.spr.setPosition(x, y); angel.dust.setPosition(x, y + 20);
      // One shared blessing per crossing, including the boss, never Malik or corpses.
      if (!angel.healed && angel.t >= 2.5) {
        angel.healed = true;
        for (const enemy of this.enemies) {
          if (enemy.dead || enemy.kind === "player") continue;
          enemy.blessingHp = ANGEL_SHIELD_HP;
          enemy.blessingTime = ANGEL_SHIELD_SECONDS;
          enemy.blessingAura?.destroy();
          enemy.blessingAura = this.add.image(enemy.x, enemy.y - enemy.st.h / 2, "angel_shield")
            .setDepth(13).setDisplaySize(enemy.st.w + 18, enemy.st.h + 10).setAlpha(0.75);
          const hp = healedHp(enemy.hp, enemy.max, enemy.dead, enemy.kind);
          if (hp > enemy.hp) {
            enemy.hp = hp;
            const glow = this.add.particles(enemy.x, enemy.y - enemy.st.h / 2, "px", {
              tint: [0xffdf86, 0xfff2b0], speed: 20, lifespan: 500, quantity: 10, emitting: false,
              scale: { start: 1, end: 0 },
            }).setDepth(14);
            glow.explode(10);
            this.time.delayedCall(600, () => glow.destroy());
          }
        }
      }
      const fireAt = ANGEL_FIRE_TIMES[angel.fires];
      const fireX = angel.fireXs[angel.fires];
      if (fireAt !== undefined && fireX !== undefined && angel.t >= fireAt) {
        const warning = this.add.ellipse(fireX, GROUND - 2, 28, 6, 0xff9a2a, 0.65).setDepth(13);
        this.fireWarnings.push({ spr: warning, x: fireX, y: y + 20, t: 0 });
        angel.fires++;
      }
      if (angel.t >= 5) {
        angel.spr.destroy(); angel.dust.stop();
        this.time.delayedCall(3500, () => angel.dust.destroy());
        this.angel = null;
      }
    }
    this.fireWarnings = this.fireWarnings.filter((warning) => {
      warning.t += dt;
      warning.spr.setAlpha(0.35 + Math.sin(warning.t * 24) * 0.25);
      if (warning.t < 0.7) return true;
      warning.spr.destroy();
      const spr = this.add.image(warning.x, warning.y, "angel_fire").setDepth(15);
      this.projs.push({ spr, x: warning.x, y: warning.y, vx: 0, vy: 180, w: 12, h: 18, dmg: 14, kind: "fire", life: 2, owner: "enemy" });
      return false;
    });
  }

  updateWaves() {
    const p = this.player;
    const L = this.level.length;
    const alive = this.enemies.some((e) => !e.dead);
    if (this.arena && !alive && !this.boss) {
      this.arena = null;
      this.cameras.main.setBounds(0, 0, L, H);
    }
    if (!this.arena && this.waveIdx < this.level.waves.length && p.x >= this.level.waves[this.waveIdx]!.at) {
      const w = this.level.waves[this.waveIdx++]!;
      const left = this.cameras.main.scrollX;
      this.arena = [left, left + W];
      this.cameras.main.setBounds(left, 0, W, H);
      w.enemies.forEach((k, i) => {
        const side = i % 2 === 0 || left < 40 ? 1 : -1;
        const x = side > 0 ? left + W + 20 + i * 24 : left - 20 - i * 24;
        const def = DEFS[KIND_DEF[k]]!;
        const e = this.makeFighter(k, def, x, STATS[k]);
        e.face = side > 0 ? -1 : 1;
        this.enemies.push(e);
      });
    }
    const wavesDone = this.waveIdx >= this.level.waves.length && !this.arena;
    if (this.level.boss && wavesDone && !this.bossStarted && p.x >= L - W + 40) this.startBoss();
    this.goArrow.setVisible(!this.arena && !this.ended && !p.dead && (wavesDone ? !this.level.boss : true) && !this.bossStarted && (wavesDone || this.waveIdx > 0));
    if (this.worldOptions && !this.level.boss && wavesDone && !this.worldCleared && p.x >= L - 85) {
      this.worldCleared = true; this.hooks.complete();
    }
    if (!this.worldOptions && !this.level.boss && wavesDone && !this.ended && p.x >= L - 30) {
      this.ended = true;
      this.play(p, "victory", true);
      this.sfx.pickup();
      this.time.delayedCall(1600, () => this.hooks.complete());
    }
  }

  untint(f: Fighter) {
    if (f.kind === "boss" && this.level.bossTint) f.spr.setTint(this.level.bossTint); else f.spr.clearTint();
  }

  // ------------------------------------------------------------------ world art
  makeArt() {
    const key = `sky_${this.level.skyline}`;
    const g = this.add.graphics();
    if (!this.textures.exists("angel_shield")) {
      g.fillStyle(0xffdf86, 0.1).fillEllipse(18, 28, 32, 50);
      g.lineStyle(1, 0xc89a3a, 0.75).strokeEllipse(18, 28, 34, 52);
      g.lineStyle(1, 0xfff2b0, 0.9).strokeEllipse(18, 28, 29, 47);
      g.fillStyle(0xffdf86).fillRect(17, 1, 2, 7).fillRect(14, 3, 8, 2);
      g.generateTexture("angel_shield", 36, 56); g.clear();
    }
    if (!this.textures.exists("angel_ground_fire")) {
      g.fillStyle(0xa82a1b).fillEllipse(12, 12, 24, 8);
      g.fillStyle(0xf47a24).fillTriangle(1, 13, 9, 1, 17, 13).fillTriangle(9, 13, 18, 4, 23, 13);
      g.fillStyle(0xffdf86).fillTriangle(5, 13, 10, 5, 14, 13).fillEllipse(15, 12, 14, 4);
      g.fillStyle(0xfff2b0).fillRect(8, 11, 9, 2);
      g.generateTexture("angel_ground_fire", 24, 16); g.clear();
    }
    if (!this.textures.exists("angel")) {
      const tex = this.textures.addCanvas("angel", bakeAngel());
      if (tex) for (let f = 0; f < ANGEL_FRAMES; f++) tex.add(`a${f}`, 0, f * ANGEL_W, 0, ANGEL_W, ANGEL_H);
    }
    if (!this.anims.exists("angel_fly")) this.anims.create({ key: "angel_fly", frames: Array.from({ length: ANGEL_FRAMES }, (_, f) => ({ key: "angel", frame: `a${f}` })), frameRate: 9, repeat: -1 });
    if (!this.textures.exists("angel_fire")) {
      g.fillStyle(0xa82a1b).fillEllipse(7, 14, 14, 14);
      g.fillStyle(0xf47a24).fillTriangle(1, 14, 7, 0, 13, 14).fillEllipse(7, 14, 10, 12);
      g.fillStyle(0xffdf86).fillEllipse(7, 15, 6, 8);
      g.fillStyle(0xfff2b0).fillRect(6, 13, 2, 4);
      g.generateTexture("angel_fire", 14, 22); g.clear();
    }
    if (!this.textures.exists("crate")) {
      g.fillStyle(0x1a0e08).fillRect(0, 0, 20, 20);
      g.fillStyle(0x8a5a2a).fillRect(1, 1, 18, 18);
      g.fillStyle(0xb07a3a).fillRect(1, 1, 18, 2);
      g.fillStyle(0x5a3a1a).fillRect(1, 9, 18, 2).fillRect(1, 17, 18, 2);
      g.lineStyle(2, 0x5a3a1a).lineBetween(2, 2, 18, 18);
      g.fillStyle(0x3a2a1a).fillRect(2, 2, 2, 2).fillRect(16, 2, 2, 2).fillRect(2, 16, 2, 2).fillRect(16, 16, 2, 2);
      g.generateTexture("crate", 20, 20); g.clear();
      // grace orb (bishop's divine projectile)
      g.fillStyle(0xfff2b0).fillCircle(5, 5, 5); g.fillStyle(0xffffff).fillCircle(5, 5, 3); g.fillStyle(0xe2b444).fillRect(4, 0, 2, 10).fillRect(0, 4, 10, 2);
      g.generateTexture("grace", 10, 10); g.clear();
    }
    // loot house: hand-drawn pixel art with two frames (h0 = closed door, h1 = open door)
    if (!this.textures.exists("house")) {
      const tex = this.textures.addCanvas("house", bakeHouse())!;
      for (let f = 0; f < HOUSE_FRAMES; f++) tex.add(`h${f}`, 0, f * HOUSE_W, 0, HOUSE_W, HOUSE_H);
    }
    if (!this.textures.exists("merchant")) {
      const mc = bakeMerchant();
      const tex = this.textures.addCanvas("merchant", mc)!;
      for (let f = 0; f < MERCH_FRAMES; f++) tex.add(`m${f}`, 0, f * MERCH_W, 0, MERCH_W, MERCH_H);
    }
    if (!this.anims.exists("merchant_idle"))
      this.anims.create({ key: "merchant_idle", frames: [{ key: "merchant", frame: "m0" }, { key: "merchant", frame: "m1" }, { key: "merchant", frame: "m0" }, { key: "merchant", frame: "m2" }], frameRate: 3, repeat: -1 });
    if (!this.anims.exists("merchant_greet"))
      this.anims.create({ key: "merchant_greet", frames: [{ key: "merchant", frame: "m3" }], frameRate: 1 });
    for (const style of ["saracen", "crusader"] as const) {
      const fk = `flags_${style}`;
      if (!this.textures.exists(fk)) {
        const fc = bakeFlags(style);
        const tex = this.textures.addCanvas(fk, fc)!;
        for (let f = 0; f < FLAG_FRAMES; f++) tex.add(`f${f}`, 0, f * FLAG_W, 0, FLAG_W, FLAG_H);
      }
      if (!this.anims.exists(fk))
        this.anims.create({ key: fk, frames: Array.from({ length: FLAG_FRAMES }, (_, f) => ({ key: fk, frame: `f${f}` })), frameRate: 8, repeat: -1 });
    }
    if (!this.textures.exists(key)) {
      const T = this.level.skyline;
      // far layer: simple hazy silhouettes (a lighter, warmer tone than the near buildings so they read as distant)
      {
        const col = 0x3a2228;
        const r = (n: number) => { let x = Math.sin(n * 91.7 + 13) * 43758.5; return x - Math.floor(x); };
        g.clear(); g.fillStyle(col);
        const base = 236;
        let x = 0, i = 0;
        while (x < 480) {
          const w = 20 + Math.floor(r(i) * 40), h = 30 + Math.floor(r(i + 7) * 50);
          if (T === "city") {
            g.fillRect(x, base - h, w, h);
            if (r(i + 3) < 0.5) g.fillCircle(x + w / 2, base - h, w / 2.4);
            if (r(i + 5) < 0.3) { g.fillRect(x + w - 4, base - h - 40, 5, 40); g.fillCircle(x + w - 1.5, base - h - 40, 4); }
          } else if (T === "fortress") {
            g.fillRect(x, base - h, w, h);
            for (let c = 0; c < w; c += 6) g.fillRect(x + c, base - h - 4, 3, 4);
            if (r(i + 3) < 0.4) { g.fillRect(x + 4, base - h - 30, 12, 30); g.fillTriangle(x + 2, base - h - 30, x + 18, base - h - 30, x + 10, base - h - 44); }
          } else if (T === "camp") {
            g.fillTriangle(x, base, x + w, base, x + w / 2, base - h * 0.6);
            if (r(i + 3) < 0.25) { g.fillRect(x + w / 2, base - h - 20, 2, h); g.fillRect(x + w / 2 + 2, base - h - 20, 12, 7); }
            if (r(i + 5) < 0.15) { g.lineStyle(3, col).lineBetween(x, base, x + 30, base - 50); g.fillRect(x + 26, base - 54, 8, 6); }
          } else {
            if (r(i + 3) < 0.4) { g.fillRect(x + w / 2, base - h - 30, 2, h + 30); g.fillTriangle(x + w / 2 + 2, base - h - 26, x + w / 2 + 2, base - h + 10, x + w / 2 + 22, base - h + 10); }
            else { g.fillRect(x, base - h * 0.7, w, h * 0.7); for (let c = 0; c < w; c += 6) g.fillRect(x + c, base - h * 0.7 - 4, 3, 4); }
          }
          x += w + Math.floor(r(i + 11) * 18); i++;
        }
        g.fillRect(0, base, 480, H - base);
        g.generateTexture(`${key}_1`, 480, H);
      }
      // near layer: hand-drawn detailed buildings
      if (!this.textures.exists(`${key}_0`)) this.textures.addCanvas(`${key}_0`, bakeNearSkyline(T, H));
    }
    g.destroy();
    // detailed buildings (l = 0) in front, hazy silhouettes (l = 1) behind them
    this.skyline = [0, 1].map((l) => this.add.tileSprite(0, 0, W, H, `${key}_${l}`).setOrigin(0).setScrollFactor(0).setDepth(-8 - l).setAlpha(l ? 0.85 : 1));
  }

  buildWorld() {
    this.plats = this.level.platforms.map((p) => ({ ...p }));
    for (const hx of this.level.houses) {
      this.houses.push({ x: hx, used: false, img: this.add.image(hx, GROUND, "house", "h0").setOrigin(0.5, 1).setDepth(-4) });
    }
    if (this.level.merchant != null) {
      this.merchantX = this.level.merchant;
      this.merchantSpr = this.add.sprite(this.merchantX, GROUND, "merchant", "m0").setOrigin(0.5, 1).setDepth(-4);
      this.merchantSpr.play("merchant_idle");
    }
    // waving banners along the level (saracen in Act I, crusader in Act II)
    const flagKey = this.level.act === 2 ? "flags_crusader" : "flags_saracen";
    for (let fx = 260; fx < this.level.length - 120; fx += 340 + ((fx * 7) % 160)) {
      const fl = this.add.sprite(fx, GROUND, flagKey, "f0").setOrigin(0.5, 1).setDepth(-6);
      fl.play(flagKey);
      fl.anims.setProgress(((fx * 13) % 100) / 100); // desync the wave
    }
    for (const cx of this.level.crates) {
      const plat = { x: cx - 10, y: GROUND - 20, w: 20 };
      this.plats.push(plat);
      this.crates.push({ x: cx, hp: 2, plat, img: this.add.image(cx, GROUND, "crate").setOrigin(0.5, 1).setDepth(7) });
    }
  }

  hitCrate(c: Crate, dmg: number) {
    c.hp -= dmg;
    this.sfx.hit(); this.sparks.explode(6, c.x, GROUND - 10);
    this.tweens.add({ targets: c.img, x: c.x + 2, yoyo: true, duration: 40, repeat: 1 });
    if (c.hp > 0) return;
    this.plats = this.plats.filter((p) => p !== c.plat);
    this.dust.explode(14, c.x, GROUND - 10);
    for (let i = 0; i < 6; i++) {
      const sh = this.add.rectangle(c.x, GROUND - 10, 4, 3, 0x8a5a2a).setDepth(15);
      this.tweens.add({ targets: sh, x: c.x + (Math.random() - 0.5) * 60, y: GROUND - 2, angle: 360, alpha: 0, duration: 600, onComplete: () => sh.destroy() });
    }
    c.img.destroy();
    this.dropCoins(c.x, GROUND - 14, 2 + Math.floor(Math.random() * 4));
    if (Math.random() < 0.25) { const spr = this.add.image(c.x, GROUND - 14, "orb").setDepth(11); this.orbs.push({ spr, x: c.x, y: GROUND - 14, t: 0 }); }
  }

  dropCoins(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const spr = this.add.image(x, y, "coin").setDepth(11);
      this.coinsFx.push({ spr, x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 90, vy: -120 - Math.random() * 80, t: 0 });
    }
  }

  usePotion() {
    const p = this.player;
    if (progress.potions <= 0 || p.hp >= p.max || p.dead) return;
    progress.potions--; this.persistProgress();
    p.hp = Math.min(p.max, p.hp + 50); this.sfx.pickup(); this.sparks.explode(14, p.x, p.y - 20);
    this.hooks.toast("+50 VIDA");
  }

  persistProgress() {
    this.hooks.progress?.({ ...progress });
  }

  /** Called by the shop UI. Returns false when the player can't afford it. */
  buy(id: string) {
    const item = SHOP.find((i) => i.id === id);
    if (!item || progress.coins < item.price) return false;
    progress.coins -= item.price;
    if (id === "potion") progress.potions++;
    if (id === "vigor") { progress.maxHp += 20; this.player.max = maxHpWith(progress.maxHp, progress.attrs); this.player.hp += 20; }
    if (id === "blade") progress.dmg = Math.round((progress.dmg + 0.15) * 100) / 100;
    this.persistProgress(); this.sfx.pickup(); this.pushHud();
    return true;
  }

  updateWorld(dt: number) {
    const p = this.player;
    // coins: pop out, fall, then fly to Malik
    this.coinsFx = this.coinsFx.filter((c) => {
      c.t += dt;
      if (c.t < 0.6) { c.vy += GRAV * dt; c.y += c.vy * dt; if (c.y > GROUND - 3) { c.y = GROUND - 3; c.vy *= -0.4; } c.x += c.vx * dt; }
      else { c.x += (p.x - c.x) * Math.min(1, dt * 10); c.y += (p.y - 20 - c.y) * Math.min(1, dt * 10); }
      c.spr.setPosition(Math.round(c.x), Math.round(c.y));
      if (c.t > 0.6 && Math.abs(c.x - p.x) < 8 && Math.abs(c.y - (p.y - 20)) < 12) {
        progress.coins++; this.sfx.pickup(); c.spr.destroy(); return false;
      }
      return true;
    });
    if (this.coinsFx.length === 0 && progress.coins) this.persistProgress();
    if (this.pressed("potion")) this.usePotion();
    let prompt = "";
    if (!this.arena && !p.dead && !this.ended && p.onGround) {
      const h = this.houses.find((h) => Math.abs(h.x - p.x) < 16);
      if (h && !h.used) {
        prompt = `▲ ${keysText("interact", 1)}: ENTRAR`;
        if (this.pressed("interact")) {
          h.used = true;
          h.img.setFrame("h1");
          const gold = 8 + Math.floor(Math.random() * 10);
          this.dropCoins(h.x, GROUND - 20, gold);
          const roll = Math.random();
          if (roll < 0.5) { progress.potions++; this.hooks.toast(`BAÚ: ${gold} MOEDAS + POÇÃO`); }
          else { p.hp = p.max; this.hooks.toast(`BAÚ: ${gold} MOEDAS + VIDA CHEIA`); }
          this.persistProgress(); this.sfx.pickup();
        }
      } else if (this.merchantX >= 0 && Math.abs(this.merchantX - p.x) < 24) {
        prompt = `${keysText("interact", 1)}: COMERCIANTE`;
        if (this.merchantSpr && this.merchantSpr.anims.currentAnim?.key !== "merchant_greet") this.merchantSpr.play("merchant_greet");
        if (this.pressed("interact")) { input.interact = false; this.hooks.shop(); }
      } else if (this.merchantSpr && this.merchantSpr.anims.currentAnim?.key === "merchant_greet") {
        this.merchantSpr.play("merchant_idle");
      }
    }
    if (!prompt && !p.dead && !this.ended && (p.state === "free" || p.state === "climb") && this.ladderAt(p)) {
      prompt = p.state === "climb" ? "◀ ▶: SOLTAR" : `${keysText("jump")} OU PUL: SUBIR · ${keysText("block")} OU ▼: DESCER`;
    }
    this.prompt = prompt;
  }

  startBoss() {
    this.bossStarted = true;
    const L = this.level.length;
    this.arena = [L - W, L];
    this.cameras.main.setBounds(L - W, 0, W, H);
    const act2 = this.level.act === 2;
    const b = this.makeFighter("boss", act2 ? GRANDMASTER : CARRASCO, L - 70, act2 ? { ...STATS.boss, hp: 1200, dmg: 26, speed: 52 } : STATS.boss);
    if (this.level.bossTint && !act2) b.spr.setTint(this.level.bossTint);
    b.face = -1; b.cd = 2.2; b.entered = true; b.state = "intro";
    b.y = -40; b.vy = 0;
    this.enemies.push(b);
    this.boss = b;
    this.sfx.startMusic("boss");
  }

  isGrandMaster(b: Fighter) { return b.def === GRANDMASTER || b.def === GRANDMASTER_BLESSED; }

  summonPillars(b: Fighter) {
    const p = this.player;
    const arena = this.arena;
    if (!arena) return;
    const xs = [...new Set([p.x, p.x - 90, p.x + 90].map((x) => Phaser.Math.Clamp(x, arena[0] + p.st.w / 2, arena[1] - p.st.w / 2)))];
    for (const x of xs) {
      const warn = this.add.ellipse(x, GROUND - 2, 44, 8, 0xffe08a, 0.5).setDepth(13);
      this.tweens.add({ targets: warn, alpha: 0.15, yoyo: true, repeat: -1, duration: 120 });
      this.pillars.push({ warn, beam: null, x, t: 0, hit: false });
    }
    this.sfx.roar();
    void b;
  }

  updatePillars(dt: number) {
    const p = this.player;
    this.pillars = this.pillars.filter((pl) => {
      pl.t += dt;
      if (pl.t < 0.9) return true; // warning phase
      if (!pl.beam) {
        pl.warn.destroy();
        pl.beam = this.add.rectangle(pl.x, GROUND - 55, 26, 110, 0xffe08a, 0.85).setDepth(14);
        this.cameras.main.flash(90, 255, 240, 180);
        this.sfx.slam();
        this.sparks.explode(16, pl.x, GROUND - 40);
      }
      const beamLife = pl.t - 0.9;
      if (beamLife < 0.35 && !pl.hit && Math.abs(p.x - pl.x) < 20 && p.y > GROUND - 110) {
        pl.hit = true;
        this.damagePlayer(20, pl.x, 160);
      }
      pl.beam.setAlpha(0.85 * Math.max(0, 1 - beamLife / 0.5));
      if (beamLife > 0.5) { pl.beam.destroy(); return false; }
      return true;
    });
  }

  bossDefeated(b: Fighter) {
    this.ended = true;
    this.sfx.startMusic("game");
    this.time.timeScale = 0.4;
    this.tweens.timeScale = 0.4;
    this.cameras.main.flash(400, 255, 240, 200);
    this.cameras.main.shake(600, 0.01);
    this.time.delayedCall(900, () => {
      this.time.timeScale = 1; this.tweens.timeScale = 1;
      this.play(this.player, "victory", true);
      b.vx = 0;
    });
    this.time.delayedCall(3200, () => {
      if (this.worldOptions) {
        this.ended = false; this.worldCleared = true; this.arena = null; this.boss = null;
        this.cameras.main.setBounds(0, 0, this.level.length, H);
        this.player.state = "free"; this.play(this.player, "idle", true);
      }
      this.hooks.complete();
    });
  }

  shockwave(x: number, dir: 1 | -1, speed: number, tint?: number) {
    const spr = this.add.image(x, GROUND - 7, "wave").setDepth(14).setFlipX(dir < 0);
    if (tint) spr.setTint(tint);
    this.tweens.add({ targets: spr, scaleY: { from: 0.7, to: 1.2 }, yoyo: true, repeat: -1, duration: 90 });
    this.projs.push({ spr, x, y: GROUND - 7, vx: dir * speed, w: 12, h: 14, dmg: 16, kind: "wave", life: 2.4, owner: "enemy" });
  }

  /** Standing inside the boss is no longer safe: touching his body hurts and shoves you out. */
  bodyContact(b: Fighter) {
    const p = this.player;
    if (p.dead || this.ended || (b.bodyCd ?? 0) > 0) return;
    const body = { x1: b.x - BOSS.bodyHalfWidth, x2: b.x + BOSS.bodyHalfWidth, y1: b.y - b.st.h, y2: b.y };
    if (!this.overlap(body, this.hurtbox(p))) return;
    b.bodyCd = BOSS.bodyCooldown;
    this.damagePlayer(b.st.dmg * BOSS.bodyDamage, b.x, BOSS.bodyKnock);
  }

  /** End of an attack: sometimes chain straight into another one, otherwise rest (a shorter pause than before). */
  finishAttack(b: Fighter, name: string, rage: boolean, rest: number) {
    const p = this.player;
    const next = name === "slam" ? "sweep" : name === "sweep" ? "slam" : name === "thrust" ? "thrust" : null;
    const near = !p.dead && Math.abs(p.x - b.x) < BOSS.comboRange;
    if (next && near && (b.chain ?? 0) < (rage ? 2 : 1) && Math.random() < (BOSS.comboChance + (rage ? BOSS.rageComboBonus : 0)) * this.rules.bossCombo) {
      b.chain = (b.chain ?? 0) + 1;
      b.state = next; b.hitSet.clear(); b.fired = false; b.vx = 0;
      b.face = p.x > b.x ? 1 : -1;
      this.play(b, next, true);
      return;
    }
    b.chain = 0;
    b.state = "free"; b.cd = rest * this.bossRest;
  }

  updateBoss(b: Fighter, dt: number) {
    const p = this.player;
    if (b.dead) { b.vx *= 0.95; this.step(b, dt); this.sync(b); return; }
    const rage = b.def === CARRASCO_RAGE || b.def === GRANDMASTER_BLESSED;
    const gm = this.isGrandMaster(b);
    const dx = p.x - b.x, dist = Math.abs(dx);
    b.cd -= dt;
    // his body is solid: touching it hurts (not while he is stunned, so that window stays a reward)
    b.bodyCd = Math.max(0, (b.bodyCd ?? 0) - dt);
    if (b.state !== "intro" && b.state !== "roar" && b.state !== "stun" && b.state !== "leap") this.bodyContact(b);
    if (!rage && b.hp < b.max / 2 && b.state === "free") {
      b.state = "roar"; b.t = 1.4; b.vx = 0; this.play(b, "roar", true); this.sfx.roar();
      this.cameras.main.shake(900, 0.01);
      const rageDef = gm ? GRANDMASTER_BLESSED : CARRASCO_RAGE;
      this.time.delayedCall(450, () => { b.def = rageDef; b.spr.setTexture(rageDef.key); this.play(b, "roar", true); this.cameras.main.flash(200, 255, gm ? 240 : 80, gm ? 160 : 40); });
    }
    const spd = rage ? 1.35 : 1;
    switch (b.state) {
      case "intro": {
        this.play(b, "leap");
        if (b.onGround) {
          this.sfx.slam(); this.cameras.main.shake(400, 0.015); this.dust.explode(30, b.x, b.y);
          b.state = "roar"; b.t = 1.4; this.play(b, "roar", true); this.sfx.roar();
        }
        break;
      }
      case "roar":
        b.t -= dt; b.vx = 0;
        if (b.t <= 0) { b.state = "free"; b.cd = 0.8; }
        break;
      case "free": {
        b.face = dx > 0 ? 1 : -1;
        if (dist > 70) { b.vx = b.face * b.st.speed * spd; this.play(b, "walk"); } else { b.vx = 0; this.play(b, "idle"); }
        if (b.cd <= 0 && !p.dead) {
          const r = Math.random();
          let next: string;
          if (gm) {
            // Grand Master: elegant thrusts, parry guard, divine leaps and pillars of grace
            if (dist < 110) next = r < 0.45 ? "thrust" : r < 0.75 ? "guard" : "thrust";
            else next = r < 0.35 ? "leap" : r < 0.7 ? "pillars" : "thrust";
          } else {
            if (dist < 100) next = r < 0.5 ? "sweep" : "slam";
            else next = r < 0.4 ? "charge" : r < 0.75 ? "leap" : "slam";
          }
          b.state = next; b.hitSet.clear(); b.fired = false; b.vx = 0; b.chain = 0;
          if (next === "charge") { b.state = "windup"; b.t = 0.5; this.play(b, "roar", true); b.spr.setTint(0xff8a6a); }
          else if (next === "leap") {
            b.vy = -440; const tFlight = (2 * 440) / GRAV;
            b.vx = Phaser.Math.Clamp(dx / tFlight, -260, 260); b.onGround = false;
            this.play(b, "leap", true); this.sfx.jump();
          } else if (next === "guard") { b.t = rage ? 1.6 : 1.1; this.play(b, "guard", true); }
          else if (next === "pillars") { this.play(b, "pillars", true); }
          else { this.play(b, next, true); }
        }
        break;
      }
      case "thrust": {
        const fi = this.frame(b);
        if (fi < 2) b.face = dx > 0 ? 1 : -1; // keeps tracking you while he coils; locks in when the blade flashes forward
        if (fi === 2 && !b.fired) { b.fired = true; this.sfx.heavySwing(); b.vx = b.face * 180; }
        if (fi >= 2 && fi <= 3 && !b.hitSet.has(p)) {
          if (this.overlap(this.box(b, 70, 90, 60), this.hurtbox(p))) { b.hitSet.add(p); this.damagePlayer(b.st.dmg, b.x, 260); }
        }
        if (this.done(b)) this.finishAttack(b, "thrust", rage, (rage ? 0.7 : 1.1) + Math.random() * 0.5);
        break;
      }
      case "guard":
        b.t -= dt; b.vx = 0; b.face = dx > 0 ? 1 : -1;
        if (b.t <= 0) { b.state = "free"; b.cd = (0.7 + Math.random() * 0.4) * this.bossRest; }
        break;
      case "counter": {
        const fi = this.frame(b);
        if (fi >= 1 && fi <= 2 && !b.hitSet.has(p)) {
          if (fi === 1 && !b.fired) { b.fired = true; this.sfx.heavySwing(); }
          if (this.overlap(this.box(b, 55, 90, 100), this.hurtbox(p))) { b.hitSet.add(p); this.damagePlayer(b.st.dmg * 1.3, b.x, 300); }
        }
        if (this.done(b)) { b.state = "free"; b.cd = (1 + Math.random() * 0.5) * this.bossRest; }
        break;
      }
      case "pillars": {
        const fi = this.frame(b);
        if (fi >= 2 && !b.fired) { b.fired = true; this.summonPillars(b); }
        if (this.done(b)) { b.state = "free"; b.cd = ((rage ? 1.2 : 1.8) + Math.random() * 0.6) * this.bossRest; }
        break;
      }
      case "slam": {
        const fi = this.frame(b);
        if (fi < 3) b.face = dx > 0 ? 1 : -1; // keeps tracking you while the weapon is raised; locks in as it comes down
        if (fi >= 4 && !b.fired) {
          b.fired = true;
          this.sfx.slam(); this.cameras.main.shake(300, 0.014); this.dust.explode(24, b.x + b.face * 60, GROUND);
          if (this.overlap(this.box(b, 60, 70, 80), this.hurtbox(p))) this.damagePlayer(b.st.dmg, b.x, 200);
          this.shockwave(b.x + b.face * 60, b.face, 170 * spd);
          if (rage) this.shockwave(b.x - b.face * 30, (-b.face) as 1 | -1, 170 * spd);
        }
        if (this.done(b)) this.finishAttack(b, "slam", rage, (rage ? 0.9 : 1.5) + Math.random() * 0.6);
        break;
      }
      case "sweep": {
        const fi = this.frame(b);
        if (fi < 2) b.face = dx > 0 ? 1 : -1; // keeps tracking you through the wind-up
        if (fi >= 2 && fi <= 3 && !b.hitSet.has(p)) {
          if (fi === 2 && !b.fired) { b.fired = true; this.sfx.heavySwing(); }
          if (this.overlap(this.box(b, 50, 110, 70), this.hurtbox(p))) { b.hitSet.add(p); this.damagePlayer(b.st.dmg, b.x, 240); }
        }
        if (this.done(b)) this.finishAttack(b, "sweep", rage, (rage ? 0.8 : 1.3) + Math.random() * 0.6);
        break;
      }
      case "windup":
        b.t -= dt; b.face = dx > 0 ? 1 : -1;
        if (b.t <= 0) { b.state = "charge"; b.t = 1.6; this.untint(b); this.play(b, "charge", true); this.sfx.dash(); }
        break;
      case "charge": {
        b.t -= dt; b.vx = b.face * 250 * spd;
        if (Math.random() < 0.5) this.dust.explode(2, b.x - b.face * 20, b.y);
        if (!b.hitSet.has(p) && this.overlap(this.hurtbox(b), this.hurtbox(p))) { b.hitSet.add(p); this.damagePlayer(b.st.dmg, b.x, 300); }
        const [a, z] = this.arena!;
        if (b.x <= a + b.st.w / 2 + 2 || b.x >= z - b.st.w / 2 - 2) {
          this.sfx.slam(); this.cameras.main.shake(350, 0.016);
          b.state = "stun"; b.t = (rage ? 0.9 : 1.6) * this.rules.bossStun; b.vx = -b.face * 60; this.play(b, "hurt", true);
        } else if (b.t <= 0) { b.state = "free"; b.cd = 1 * this.bossRest; }
        break;
      }
      case "leap":
        if (b.onGround) {
          this.sfx.slam(); this.cameras.main.shake(350, 0.015); this.dust.explode(30, b.x, b.y);
          if (this.overlap(this.box(b, 0, 110, 50), this.hurtbox(p))) this.damagePlayer(b.st.dmg, b.x, 220);
          this.shockwave(b.x + 30, 1, 160 * spd); this.shockwave(b.x - 30, -1, 160 * spd);
          b.state = "stun"; b.t = 0.6 * this.rules.bossStun; b.vx = 0; this.play(b, "idle", true);
        }
        break;
      case "stun":
        b.t -= dt; b.vx *= 0.9;
        if (b.t <= 0) { b.state = "free"; b.cd = (0.6 + Math.random() * 0.5) * this.rules.bossRest; }
        break;
    }
    this.step(b, dt);
    this.sync(b);
  }
}

export function createGame(parent: HTMLElement, level: LevelDef, hooks: Hooks, sfx: Sound, savedProgress?: GameProgress, worldOptions?: WorldSceneOptions) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: W,
    height: H,
    pixelArt: true,
    backgroundColor: "#0a0606",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: new GameScene(level, hooks, sfx, savedProgress, worldOptions),
    audio: { noAudio: true },
    banner: false,
  });
}
