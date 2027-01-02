import { useCallback, useEffect, useRef, useState } from "react";
import type Phaser from "phaser";
import { LEVELS } from "@/game/levels";
import { sound } from "@/game/audio";
import { attachAtmosphere } from "@/game/art/atmosphere";
import bgCity from "@/assets/bg-city.jpg";
import { Splash, TitleMenu, Options, Credits, Story, History, SlotSelect, FX_CSS, type Settings } from "@/components/FrontScreens";
import portrait from "@/assets/malik-portrait.jpg";
import { createSlot, DEFAULT_PROGRESS, deleteSlot, latestSlot, migrateLegacySlot, patchSlot, readSlot, readSlots, writeSlot, type GameProgress, type SaveSlot, type SlotId } from "@/game/saves";
import { WorldAtlas } from "@/components/WorldAtlas";
import { canCross, crossRegion, finishRegion, newWorld, regionLevel, revealRegion, type WorldProgress } from "@/game/world";
import { Cutscene } from "@/components/Cutscene";
import { INTRO_SCENES } from "@/game/intro-scenes";
import { DifficultySelect } from "@/components/DifficultySelect";
import type { Difficulty } from "@/game/difficulty";
import { Tutorial } from "@/components/Tutorial";
import { LevelBadge, LevelUpBanner, XpBar, XpSummary } from "@/components/XpHud";
import { AttributeScroll } from "@/components/AttributeScroll";
import { AttributeButton, PointsAlert } from "@/components/AttributeButton";
import { pendingPoints, spendPoint, type AttributeId, type Attributes } from "@/game/attributes";
import { levelInfo } from "@/game/xp";
import { ControlsMenu } from "@/components/ControlsMenu";
import { PAD_CSS, TouchPads } from "@/components/TouchPads";
import { actionFor, controls, keysText, loadControls, saveControls, type Action, type Controls } from "@/game/controls";

type Screen = "history" | "splash" | "title" | "slots" | "difficulty" | "options" | "controls" | "credits" | "story" | "cinematic" | "tutorial" | "menu" | "intro" | "play" | "complete" | "over" | "victory";
type Hud = { hp: number; maxHp: number; en: number; combo: number; wave: string; boss: null | { hp: number; max: number }; coins: number; potions: number; xp: number; attrs: Attributes; prompt: string };
type ShopItem = { id: string; name: string; desc: string; price: number };

/** Phone layout. The buttons themselves live in TouchPads and can be rearranged by the player. */
const TOUCH_CSS = `
html, body { overscroll-behavior: none; }
.portrait-hint { display: none; }
@media (pointer: coarse) and (orientation: portrait), (hover: none) and (orientation: portrait) {
  .portrait-hint { display: block; }
}
@media (pointer: coarse) and (orientation: landscape), (hover: none) and (orientation: landscape) {
  .hud-root { padding: 6px max(10px, env(safe-area-inset-left)) !important; }
  .hud-portrait { width: 40px !important; height: 40px !important; }
  .hud-bars { width: 150px !important; }
}
`;

export default function Game() {
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<Phaser.Game | null>(null);
  const [screen, setScreen] = useState<Screen>("splash");
  useEffect(() => {
    if (screen !== "cinematic") sound.startMusic();
  }, [screen]);
  const [lvl, setLvl] = useState(0);
  const [world, setWorld] = useState<WorldProgress>(newWorld);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const worldRef = useRef(world); worldRef.current = world;
  const updateWorld = useCallback((change: (current: WorldProgress) => WorldProgress) => {
    const id = activeSlotRef.current;
    const current = (id ? readSlot(id)?.world : null) ?? worldRef.current;
    const next = change(current);
    worldRef.current = next; setWorld(next);
    if (id) patchSlot(id, { world: next, lastPlayed: new Date().toISOString() });
  }, []);
  const acknowledgeReveal = useCallback((id: number) => updateWorld(current => revealRegion(current, id)), [updateWorld]);
  const [unlocked, setUnlocked] = useState(1);
  const [paused, setPaused] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [ctrl, setCtrl] = useState<Controls>(() => ({ ...controls }));
  const saveCtrl = useCallback((next: Controls) => { saveControls(next); setCtrl(next); }, []);
  const closeControls = useCallback(() => setControlsOpen(false), []);
  const backToOptions = useCallback(() => setScreen("options"), []);
  const [hud, setHud] = useState<Hud | null>(null);
  const inputRef = useRef<Record<string, boolean> | null>(null);
  const fsTried = useRef(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [toastMsg, setToastMsg] = useState<{ m: string; k: number } | null>(null);
  const [slots, setSlots] = useState<(SaveSlot | null)[]>([null, null, null]);
  const [activeSlot, setActiveSlot] = useState<SlotId | null>(null);
  const [slotMode, setSlotMode] = useState<"new" | "continue">("new");
  const [newSlot, setNewSlot] = useState<SlotId | null>(null);
  const activeSlotRef = useRef<SlotId | null>(null);
  activeSlotRef.current = activeSlot;
  const sceneRef = useRef<{ buy(id: string): boolean } | null>(null);
  const [scroll, setScroll] = useState(false);
  const [gained, setGained] = useState<number | null>(null);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  useEffect(() => { if (levelUp === null) return; const t = setTimeout(() => setLevelUp(null), 2400); return () => clearTimeout(t); }, [levelUp]);
  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToastMsg(null), 2200); return () => clearTimeout(t); }, [toastMsg]);

  useEffect(() => {
    migrateLegacySlot();
    setSlots(readSlots());
    setCtrl(loadControls());
    const latest = latestSlot();
    if (latest) setUnlocked(latest.unlocked);
    try { const o = JSON.parse(localStorage.getItem("ecee-opts") || "null"); if (o) setOpts(o); } catch {}
  }, []);
  const [opts, setOpts] = useState<Settings>({ music: 1, sfx: 1 });
  useEffect(() => {
    sound.setMusic(opts.music); sound.setSfx(opts.sfx);
  }, [opts]);
  const saveOpts = (o: Settings) => { setOpts(o); localStorage.setItem("ecee-opts", JSON.stringify(o)); };
  const refreshSlots = () => setSlots(readSlots());
  const patchActiveSlot = (patch: Partial<Omit<SaveSlot, "id" | "version" | "difficulty">>) => {
    const id = activeSlotRef.current;
    if (!id) return;
    patchSlot(id, patch);
    refreshSlots();
  };
  const activateSlot = (save: SaveSlot) => {
    activeSlotRef.current = save.id;
    setActiveSlot(save.id);
    setUnlocked(save.unlocked);
    setWorld(save.world); worldRef.current = save.world;
    setLvl(save.world.region);
  };
  const selectSlot = (id: SlotId) => {
    sound.init(); sound.setMusic(opts.music); sound.setSfx(opts.sfx);
    if (slotMode === "new") {
      // Nothing is saved or erased until the difficulty is confirmed.
      setNewSlot(id);
      setScreen("difficulty");
      return;
    }
    const save = readSlot(id);
    if (!save) return;
    activateSlot(save);
    setScreen(save.introCompleted ? "menu" : "cinematic");
  };

  const startJourney = (difficulty: Difficulty) => {
    if (!newSlot) return;
    activateSlot(writeSlot(createSlot(newSlot, new Date(), difficulty)));
    setLvl(0); setUnlocked(1); setPaused(false); setShopOpen(false); setHud(null);
    setScreen("cinematic");
  };

  const stop = () => { game.current?.destroy(true); game.current = null; refreshSlots(); };

  useEffect(() => {
    if (screen !== "play" || !host.current) return;
    let alive = true;
    import("@/game/engine").then(({ createGame, input, SHOP, settings }) => {
      setShopItems(SHOP.map((i) => ({ ...i })));
      if (!alive || !host.current) return;
      inputRef.current = input as unknown as Record<string, boolean>;
      const w = worldRef.current;
      const selectedLevel = regionLevel(w.region, w.cleared.includes(w.region));
      settings.difficulty = (activeSlotRef.current ? readSlot(activeSlotRef.current)?.difficulty : undefined) ?? "normal";
      game.current = createGame(host.current, selectedLevel, {
        hud: (h) => setHud({ ...h, boss: h.boss ? { ...h.boss } : null }),
        complete: () => {
          updateWorld(current => finishRegion(current));
          refreshSlots();
          setToastMsg({ m: w.region === 2 ? "O CONSELHEIRO CAIU · PRIMEIRA PARTE CONCLUÍDA" : w.region === 0 ? "CARRASCO DERROTADO · CAMINHO PARA A FLORESTA ABERTO" : "CAMINHO PARA GAZA ABERTO", k: Date.now() });
        },
        travel: (direction) => {
          if (!canCross(worldRef.current, direction)) return;
          updateWorld(current => crossRegion(current, direction));
          setLvl(worldRef.current.region); setHud(null); setPaused(false); setAtlasOpen(false);
        },
        checkpoint: (x, y, hp) => updateWorld(current => ({ ...current, x, y, hp })),
        over: () => setTimeout(() => { updateWorld(current => ({ ...current, x: 60, y: 236, hp: null })); stop(); setScreen("over"); }, 1200),
        shop: () => {
          const g = game.current; if (!g) return;
          sceneRef.current = g.scene.getScene("game") as unknown as { buy(id: string): boolean };
          for (const k in input) (input as Record<string, boolean>)[k] = false;
          g.scene.pause("game"); setShopOpen(true);
        },
        toast: (m) => setToastMsg({ m, k: Date.now() }),
        levelUp: setLevelUp,
        progress: (progress: GameProgress) => patchActiveSlot({ progress, lastPlayed: new Date().toISOString() }),
      }, sound, activeSlotRef.current ? readSlot(activeSlotRef.current)?.progress ?? { ...DEFAULT_PROGRESS } : { ...DEFAULT_PROGRESS }, { x: w.x, y: w.y, hp: w.hp, cleared: w.cleared.includes(w.region), back: w.region > 0 });
      // mist, torches, ash and vignette: plugs into the running scene without touching the engine
      if (game.current) attachAtmosphere(game.current, { theme: selectedLevel.skyline, length: selectedLevel.length, boss: !!selectedLevel.boss, W: 480, H: 270, ground: 236 });
    });
    return () => { alive = false; stop(); };
  }, [screen, lvl]);

  const unlockedRef = useRef(unlocked);
  unlockedRef.current = unlocked;

  // attribute points wait until the player opens the scroll: it never pops up by itself
  const fight = () => game.current?.scene.getScene("game") as unknown as { canChooseAttribute?(): boolean; chooseAttribute?(id: AttributeId): boolean } | null | undefined;
  const saved = slots.find((s) => s?.id === activeSlot)?.progress;
  const evolving = screen === "play" ? hud : screen === "complete" || screen === "victory" || screen === "over" ? saved : null;
  const points = evolving ? pendingPoints(evolving.xp, evolving.attrs) : 0;
  const clearInput = () => { for (const k in inputRef.current) inputRef.current[k] = false; };
  useEffect(() => { setScroll(false); }, [screen]);

  // announces points earned during the fight, next to the button
  const prevPoints = useRef<number | null>(null);
  const playing = screen === "play" && hud !== null;
  useEffect(() => {
    if (!playing) { prevPoints.current = null; setGained(null); return; }
    if (prevPoints.current !== null && points > prevPoints.current) setGained(points - prevPoints.current);
    prevPoints.current = points;
  }, [playing, points]);
  useEffect(() => { if (gained === null) return; const t = window.setTimeout(() => setGained(null), 3500); return () => window.clearTimeout(t); }, [gained]);

  const openScroll = () => {
    if (scroll || !evolving) return;
    if (screen === "play") {
      if (!fight()?.canChooseAttribute?.()) return; // stage ending or Malik down
      clearInput();
      if (!paused) game.current?.scene.pause("game");
    }
    setGained(null); sound.scrollOpen(); setScroll(true);
  };
  const chooseAttribute = (id: AttributeId) => {
    sound.attributeUp();
    if (screen === "play") { fight()?.chooseAttribute?.(id); return; }
    const attrs = saved && spendPoint(saved.xp, saved.attrs, id);
    if (saved && attrs) patchActiveSlot({ progress: { ...saved, attrs }, lastPlayed: new Date().toISOString() });
  };
  const closeScroll = () => {
    setScroll(false);
    // opened from the pause menu: the fight stays paused
    if (screen === "play" && !paused) { clearInput(); game.current?.scene.resume("game"); }
  };

  useEffect(() => {
    if (screen !== "play" || paused || shopOpen || scroll || atlasOpen || !activeSlot) return;
    const id = activeSlot;
    const timer = window.setInterval(() => {
      const save = readSlot(id);
      if (!save) return;
      save.playSeconds += 1;
      save.lastPlayed = new Date().toISOString();
      writeSlot(save);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, paused, shopOpen, scroll, atlasOpen, activeSlot]);

  useEffect(() => {
    const set = (e: KeyboardEvent, v: boolean) => {
      if (atlasOpen) { if (v && (e.code === "Escape" || e.code === "KeyM")) closeAtlas(); return; }
      if (v && !e.repeat && e.code === "KeyM" && screen === "play" && !actionFor(ctrl.keys, e.code)) { openAtlas(); return; }
      if (controlsOpen || scroll) return; // the controls menu / the scroll is reading the keyboard
      if (e.code === "Escape" || e.code === "KeyP") { if (v && screen === "play") { if (helpOpen) setHelpOpen(false); else if (shopOpen) closeShop(); else togglePause(); } return; }
      const k = actionFor(ctrl.keys, e.code);
      // "I" opens the attributes, unless the player bound that key to an action
      if (e.code === "KeyI" && !k) { if (v && !e.repeat && !shopOpen && !helpOpen) openScroll(); return; }
      if (screen === "play" && k && inputRef.current) { inputRef.current[k] = v; e.preventDefault(); }
    };
    const d = (e: KeyboardEvent) => set(e, true), u = (e: KeyboardEvent) => set(e, false);
    window.addEventListener("keydown", d); window.addEventListener("keyup", u);
    return () => { window.removeEventListener("keydown", d); window.removeEventListener("keyup", u); };
  });

  const closeShop = () => { setShopOpen(false); game.current?.scene.resume("game"); };
  const buy = (it: ShopItem) => {
    const ok = sceneRef.current?.buy(it.id);
    setToastMsg({ m: ok ? `COMPROU: ${it.name.toUpperCase()}` : "MOEDAS INSUFICIENTES", k: Date.now() });
  };
  const togglePause = () => {
    const g = game.current; if (!g) return;
    setPaused((p) => {
      if (p) g.scene.resume("game"); else g.scene.pause("game");
      return !p;
    });
  };

  /** Full screen + landscape lock. Needs a tap; unsupported browsers (e.g. iPhone) simply ignore it. */
  const goFullscreen = async (toggle: boolean) => {
    try {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
      if (document.fullscreenElement) { if (toggle) await document.exitFullscreen(); return; }
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      const orientation = window.screen.orientation as ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };
      await orientation?.lock?.("landscape");
    } catch { /* fullscreen or orientation lock not available here */ }
  };
  /** On touch devices, the first "Lutar" tap also asks for full screen (once per visit, so it never nags). */
  const autoFullscreen = () => {
    if (fsTried.current || !window.matchMedia("(pointer: coarse)").matches) return;
    fsTried.current = true;
    void goFullscreen(false);
  };

  const start = (i: number) => {
    sound.init(); sound.setMusic(opts.music); sound.setSfx(opts.sfx); sound.startMusic();
    patchActiveSlot({ level: i, lastPlayed: new Date().toISOString() });
    setLvl(worldRef.current.region); setPaused(false); setShopOpen(false); setHud(null); setAtlasOpen(false); setScreen("play");
  };
  const finishCinematic = () => {
    patchActiveSlot({ introCompleted: true, level: 0, lastPlayed: new Date().toISOString() });
    let seen = false;
    try { seen = localStorage.getItem("ecee-tutorial") === "1"; } catch {}
    setLvl(0); setPaused(false); setShopOpen(false); setHud(null); setScreen(seen ? "play" : "tutorial");
  };
  const finishTutorial = () => {
    try { localStorage.setItem("ecee-tutorial", "1"); } catch {}
    autoFullscreen();
    setScreen("play");
  };
  const level = regionLevel(world.region, world.cleared.includes(world.region));
  if (!level) return null;

  const openAtlas = () => {
    if (shopOpen || scroll || controlsOpen || !hud || hud.hp <= 0) return;
    clearInput(); game.current?.scene.pause("game"); setAtlasOpen(true);
  };
  const closeAtlas = () => {
    setAtlasOpen(false); clearInput(); if (!paused) game.current?.scene.resume("game");
  };
  const leaveWorld = () => { stop(); setAtlasOpen(false); setPaused(false); setScreen("title"); };
  const press = (action: Action, down: boolean) => { if (inputRef.current) inputRef.current[action] = down; };

  return (
    <div className="fixed inset-0 overflow-hidden bg-background text-foreground select-none">
      {screen === "play" && (
        <>
          <div ref={host} className="absolute inset-0 [&_canvas]:[image-rendering:pixelated]" />
          {hud && (
            <div className="hud-root pointer-events-none absolute left-0 right-0 top-0 flex items-start gap-3 p-3">
              <div className="relative shrink-0">
                <img src={portrait} alt="Malik" className="hud-portrait block h-14 w-14 border-2 border-primary object-cover [image-rendering:pixelated]" />
                <LevelBadge xp={hud.xp} />
              </div>
              <div className="hud-bars w-48 space-y-1 sm:w-64">
                <Bar v={hud.hp / hud.maxHp} cls="bg-destructive" />
                <Bar v={hud.en / 100} cls="bg-accent" />
                <XpBar xp={hud.xp} />
                <div className="font-pixel text-xs text-primary">{hud.wave}{hud.combo > 1 && ` · COMBO x${hud.combo}`}</div>
                <div className="font-pixel text-[10px] text-accent">🪙 {hud.coins} · 🧪 {hud.potions} <span className="text-muted-foreground">({keysText("potion", 1)})</span></div>
              </div>
              <div className="pointer-events-auto ml-auto flex gap-2">
                <button className="border-2 border-primary bg-card px-3 py-1 font-pixel text-xs" onClick={openAtlas} aria-label="Mapa do mundo">Mapa</button>
                <AttributeButton points={points} gained={gained} onClick={openScroll} />
                <button className="border-2 border-primary bg-card px-3 py-1 font-pixel text-xs" onClick={() => void goFullscreen(true)} aria-label="Tela cheia">⛶</button>
                <button className="border-2 border-primary bg-card px-3 py-1 font-pixel text-xs" onClick={togglePause}>II</button>
              </div>
            </div>
          )}
          <div className="portrait-hint pointer-events-none absolute left-1/2 top-1/4 -translate-x-1/2 text-center font-pixel text-[10px] text-primary/70">↻ GIRE O CELULAR PARA JOGAR DEITADO</div>
          {hud?.boss && (
            <div className="pointer-events-none absolute bottom-24 left-1/2 w-[80%] max-w-xl -translate-x-1/2 sm:bottom-6">
              <div className="mb-1 text-center font-pixel text-xs text-primary">{level.bossName ?? "O CARRASCO DE FERRO"}</div>
              <Bar v={hud.boss.hp / hud.boss.max} cls="bg-destructive" tall />
            </div>
          )}
          {hud?.prompt && !shopOpen && (
            <div className="pointer-events-none absolute left-1/2 top-24 -translate-x-1/2 border-2 border-primary bg-card/90 px-3 py-1 font-pixel text-[10px] text-primary">{hud.prompt}</div>
          )}
          {toastMsg && (
            <div key={toastMsg.k} className="pointer-events-none absolute left-1/2 top-36 -translate-x-1/2 font-pixel text-sm text-primary [text-shadow:2px_2px_0_hsl(var(--background))]" style={{ animation: "fx-in .3s both" }}>{toastMsg.m}</div>
          )}
          {levelUp !== null && <LevelUpBanner key={levelUp} level={levelUp} />}
          {!controlsOpen && !scroll && !atlasOpen && <TouchPads layout={ctrl.touch} onPress={press} />}
          {shopOpen && (
            <Overlay>
              <h2 className="font-pixel text-xl text-primary">MERCADOR</h2>
              <p className="font-pixel text-xs text-accent">🪙 {hud?.coins ?? 0} moedas</p>
              {shopItems.map((it) => (
                <button key={it.id} onClick={() => buy(it)} disabled={(hud?.coins ?? 0) < it.price}
                  className="w-full max-w-md border-2 border-primary bg-card p-3 text-left transition hover:bg-primary hover:text-primary-foreground disabled:opacity-40">
                  <div className="flex justify-between font-pixel text-xs"><span>{it.name}</span><span>🪙 {it.price}</span></div>
                  <div className="mt-1 text-xs opacity-80">{it.desc}</div>
                </button>
              ))}
              <Btn onClick={closeShop}>Sair (Esc)</Btn>
            </Overlay>
          )}
          {paused && (
            <Overlay>
              <h2 className="font-pixel text-2xl text-primary">PAUSA</h2>
              {hud && <XpSummary xp={hud.xp} attrs={hud.attrs} />}
              {/* two columns on short screens, so the five buttons fit a phone on its side */}
              <div className="flex flex-col items-center gap-3 [@media(max-height:400px)]:grid [@media(max-height:400px)]:grid-cols-2 [@media(max-height:400px)]:gap-2">
                <Btn onClick={togglePause}>Continuar</Btn>
                <AttributesBtn points={points} onClick={openScroll} />
                <Btn onClick={() => setHelpOpen(true)}>Ver tutorial</Btn>
                <Btn onClick={() => { for (const k in inputRef.current) inputRef.current[k] = false; setControlsOpen(true); }}>Controles</Btn>
                <Btn onClick={openAtlas}>Mapa do mundo</Btn>
                <Btn onClick={leaveWorld}>Menu principal</Btn>
              </div>
            </Overlay>
          )}
          {helpOpen && <Tutorial onClose={() => setHelpOpen(false)} />}
          {controlsOpen && <ControlsMenu value={ctrl} onChange={saveCtrl} onClose={closeControls} />}
        </>
      )}

      {scroll && evolving && (
        <AttributeScroll level={levelInfo(evolving.xp).level} attrs={evolving.attrs} points={points}
          onChoose={chooseAttribute} onClose={closeScroll} onRollUp={() => sound.scrollClose()} />
      )}

      <style>{FX_CSS}</style>
      <style>{TOUCH_CSS}</style>
      <style>{PAD_CSS}</style>
      {screen === "splash" && <Splash onDone={() => setScreen("title")} />}
      {screen === "title" && <TitleMenu bg={bgCity} hasSave={slots.some(Boolean)} onNewGame={() => { setSlotMode("new"); setScreen("slots"); }} onContinue={() => { setSlotMode("continue"); setSlots(readSlots()); setScreen("slots"); }} onOptions={() => setScreen("options")} onCredits={() => setScreen("credits")} onHistory={() => setScreen("history")} />}
      {screen === "slots" && <SlotSelect slots={readSlots()} mode={slotMode} onSelect={selectSlot} onDelete={(id) => { deleteSlot(id); if (activeSlot === id) { activeSlotRef.current = null; setActiveSlot(null); } refreshSlots(); }} onBack={() => { refreshSlots(); setScreen("title"); }} />}
      {screen === "difficulty" && <DifficultySelect onConfirm={startJourney} onBack={() => setScreen("slots")} />}
      {screen === "history" && <History onBack={() => setScreen("title")} />}
      {screen === "options" && <Options s={opts} set={saveOpts} onControls={() => setScreen("controls")} onBack={() => setScreen("title")} />}
      {screen === "controls" && <ControlsMenu value={ctrl} onChange={saveCtrl} onClose={backToOptions} />}
      {screen === "credits" && <Credits onBack={() => setScreen("title")} />}
      {screen === "story" && <Story onDone={() => start(0)} />}
      {screen === "cinematic" && <Cutscene scenes={INTRO_SCENES} onDone={finishCinematic} />}
      {screen === "tutorial" && <Tutorial onClose={finishTutorial} />}
      {(screen === "menu" || atlasOpen) && <WorldAtlas world={world} onReveal={acknowledgeReveal} onClose={screen === "menu" ? () => start(world.region) : closeAtlas} onBack={leaveWorld} inGame={atlasOpen} />}

      {screen === "intro" && (
        <Overlay bg={level.bg}>
          <p className="font-pixel text-xs text-muted-foreground">{level.subtitle}</p>
          <h2 className="text-center font-pixel text-2xl text-primary sm:text-4xl">{level.name}</h2>
          <p className="max-w-lg text-center text-sm">{level.intro}</p>
          <Btn onClick={() => { autoFullscreen(); setScreen("play"); }}>Lutar</Btn>
        </Overlay>
      )}

      {screen === "complete" && (
        <Overlay>
          <h2 className="font-pixel text-2xl text-primary">{lvl === 2 ? "FIM DO ATO I" : "FASE CONCLUÍDA"}</h2>
          {lvl === 2 && <p className="max-w-md text-center text-sm">O Carrasco caiu. Mas a guerra segue até Acre... Começa o Ato II.</p>}
          <Btn onClick={() => start(lvl + 1)}>Próxima fase</Btn>
          {evolving && <AttributesBtn points={points} onClick={openScroll} />}
          <Btn onClick={() => setScreen("menu")}>Menu</Btn>
        </Overlay>
      )}
      {screen === "over" && (
        <Overlay>
          <h2 className="font-pixel text-2xl text-destructive">MALIK CAIU</h2>
          <Btn onClick={() => start(lvl)}>Tentar de novo</Btn>
          {evolving && <AttributesBtn points={points} onClick={openScroll} />}
          <Btn onClick={() => setScreen("menu")}>Menu</Btn>
        </Overlay>
      )}
      {screen === "victory" && (
        <Overlay>
          <h2 className="text-center font-pixel text-2xl text-primary">O GRÃO-MESTRE CAIU</h2>
          <p className="max-w-md text-center text-sm">Acre arde, mas Malik sobrevive. A guerra entre a cruz e a espada está longe do fim...</p>
          {evolving && <AttributesBtn points={points} onClick={openScroll} />}
          <Btn onClick={() => setScreen("menu")}>Menu</Btn>
        </Overlay>
      )}
    </div>
  );
}

function Bar({ v, cls, tall }: { v: number; cls: string; tall?: boolean }) {
  return (
    <div className={`${tall ? "h-4" : "h-3"} w-full border-2 border-border bg-muted`}>
      <div className={`h-full ${cls} transition-[width]`} style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} />
    </div>
  );
}
function Overlay({ children, bg }: { children: React.ReactNode; bg?: string }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/80 p-6 backdrop-blur-[1px] [@media(max-height:400px)]:gap-2 [@media(max-height:400px)]:p-2"
      style={bg ? { backgroundImage: `linear-gradient(hsl(0 0% 0% / .55), hsl(0 0% 0% / .75)), url(${bg})`, backgroundSize: "cover", backgroundPosition: "center", imageRendering: "pixelated" } : undefined}>
      {children}
    </div>
  );
}
function Btn(p: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className="min-w-64 border-2 border-primary bg-card px-5 py-2 font-pixel text-xs text-foreground transition hover:bg-primary hover:text-primary-foreground disabled:opacity-40 disabled:hover:bg-card disabled:hover:text-foreground" />;
}
/** Menu entry for the attribute scroll, with the hopping "!" while there are points to spend. */
function AttributesBtn({ points, onClick }: { points: number; onClick(): void }) {
  return (
    <div className="relative">
      <Btn onClick={(e) => { e.currentTarget.blur(); onClick(); }}>{points > 0 ? `Atributos (${points})` : "Atributos"}</Btn>
      {points > 0 && <PointsAlert />}
    </div>
  );
}
