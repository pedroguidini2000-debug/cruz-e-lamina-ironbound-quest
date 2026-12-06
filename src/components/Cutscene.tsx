import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { advanceCinematic, INITIAL_CINEMATIC, skipCinematic, type CinematicScene } from "@/game/cinematic";
import malikChild from "@/assets/bust-malik-child.png.asset.json";
import dulikChild from "@/assets/bust-dulik-child.png.asset.json";
import malik from "@/assets/bust-malik-adult.png.asset.json";
import bishop from "@/assets/bust-bishop.png.asset.json";
import { sound } from "@/game/audio";
import { cinematicMood } from "@/game/cinematic-score";

const PORTRAITS = { malikChild: malikChild.url, dulikChild: dulikChild.url, malik: malik.url, bishop: bishop.url };

export function Cutscene({ scenes, onDone }: { scenes: readonly CinematicScene[]; onDone: () => void }) {
  const [state, setState] = useState({ ...INITIAL_CINEMATIC });
  const [letters, setLetters] = useState(0);
  const [readyScene, setReadyScene] = useState(-1);
  const [imageReady, setImageReady] = useState(false);
  const finished = useRef(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const scene = scenes[state.scene];
  const line = scene?.lines[state.line];
  const counts = scenes.map((entry) => entry.lines.length);
  const transition = readyScene !== state.scene || !imageReady;
  const completeText = state.revealed || letters >= (line?.text.length ?? 0);

  const advance = useCallback(() => {
    if (transition) return;
    setState((current) => advanceCinematic({ ...current, revealed: completeText }, counts));
  }, [transition, completeText, counts]);

  useEffect(() => {
    setImageReady(imageRef.current?.complete === true && imageRef.current.naturalWidth > 0);
    const timer = window.setTimeout(() => setReadyScene(state.scene), state.scene === 0 ? 2600 : 2000);
    return () => window.clearTimeout(timer);
  }, [state.scene]);

  useEffect(() => {
    if (scene) sound.startMusic(cinematicMood(scene.id));
  }, [scene]);

  useEffect(() => () => { sound.stopMusic(); }, []);

  useEffect(() => {
    // Warm the next image while the current scene is read.
    const next = scenes[state.scene + 1];
    if (next) { const image = new Image(); image.src = next.image; }
  }, [state.scene, scenes]);

  useEffect(() => {
    setLetters(0);
    if (transition || !line || state.revealed) return;
    const timer = window.setInterval(() => setLetters((count) => {
      if (count >= line.text.length) { window.clearInterval(timer); return count; }
      return count + 1;
    }), 28);
    return () => window.clearInterval(timer);
  }, [state.scene, state.line, state.revealed, transition, line]);

  useEffect(() => {
    if (transition || state.revealed || state.finished || !line?.portrait || letters === 0 || letters % 3 !== 0) return;
    if (/\S/.test(line.text.charAt(letters - 1))) sound.dialogueBlip(line.portrait);
  }, [letters, line, transition, state.revealed, state.finished]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code !== "Space" && event.code !== "Enter") return;
      if (event.target instanceof HTMLElement && event.target.closest("button")) return;
      event.preventDefault();
      if (!event.repeat) advance();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [advance]);

  useEffect(() => {
    if (!state.finished || finished.current) return;
    const timer = window.setTimeout(() => { finished.current = true; onDone(); }, 650);
    return () => window.clearTimeout(timer);
  }, [state.finished, onDone]);

  if (!scene || !line) return null;
  const portrait = line.portrait ? PORTRAITS[line.portrait] : null;

  return (
    <section aria-label="Introdução cinematográfica" className="absolute inset-0 z-30 flex flex-col overflow-hidden bg-background">
      <header className="relative z-10 flex h-14 shrink-0 items-center justify-between gap-3 bg-background px-4 sm:h-16 sm:px-8">
        <span className="font-pixel text-[7px] text-muted-foreground sm:text-[9px]">ENTRE A CRUZ E A ESPADA</span>
        <Button variant="ghost" size="sm" onClick={() => setState(skipCinematic)} className="shrink-0 rounded-none font-pixel text-[8px] text-muted-foreground hover:bg-primary/10 hover:text-primary"><SkipForward /> PULAR</Button>
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <img ref={imageRef} key={scene.id} src={scene.image} alt={scene.alt} onLoad={() => setImageReady(true)} className="cinema-image absolute inset-0 h-full w-full object-cover object-center" />
        <div className="cinema-caption absolute left-4 top-5 z-10 sm:left-8"><p className="font-pixel text-[8px] text-primary sm:text-[10px]">{scene.title}</p><p className="mt-2 text-xs text-foreground">{scene.location}</p></div>
        {state.scene > 0 && <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">{Array.from({ length: 12 }, (_, i) => <span key={i} className="absolute bottom-0 h-1 w-1 bg-primary/70" style={{ left: `${(i * 37) % 100}%`, animation: `fx-ember ${6 + i % 4}s linear ${i * .4}s infinite` }} />)}</div>}
        {transition && <div className="absolute inset-0 z-20 flex items-center justify-center bg-background"><div className="cinema-title px-6 text-center"><p className="font-pixel text-sm leading-8 text-primary sm:text-xl">{scene.title}</p><p className="mt-4 text-sm text-muted-foreground">{scene.location}</p></div></div>}
        {!transition && <>
          {portrait && <img key={line.portrait} src={portrait} alt={`Busto de ${line.speaker}`} className="cinema-bust cinema-dialogue pointer-events-none absolute bottom-0 left-1/2 z-10 object-contain object-bottom [image-rendering:pixelated]" />}
          <div key={scene.id} className="cinema-curtain pointer-events-none absolute inset-0 z-20 bg-background" />
        </>}
      </div>
      <div className="cinema-panel relative z-10 min-h-48 shrink-0 border-t border-primary/60 px-5 pb-4 pt-5 sm:min-h-56 sm:px-12 sm:pb-6 sm:pt-7">
        {!transition && <>
          <div key={`${state.scene}-${state.line}`} className="cinema-dialogue mx-auto max-w-5xl">
            <p className="mb-3 max-w-full font-pixel text-[9px] leading-5 text-primary sm:text-xs">{line.speaker}</p>
            <p className="min-h-20 font-serif text-lg leading-7 text-foreground sm:text-2xl sm:leading-9" aria-label={line.text}>{state.revealed ? line.text : line.text.slice(0, letters)}<span aria-hidden="true" className="ml-1 text-primary">{completeText ? "" : "▏"}</span></p>
          </div>
        </>}
        <div className="mx-auto mt-3 flex max-w-5xl items-center justify-between gap-4">
          <div aria-label={`Cena ${state.scene + 1} de ${scenes.length}`} className="flex gap-2">{scenes.map((entry, index) => <span key={entry.id} className={`h-1 w-6 ${index <= state.scene ? "bg-primary" : "bg-border"}`} />)}</div>
          <Button variant="ghost" disabled={transition || state.finished} onClick={advance} className="rounded-none font-pixel text-[8px] text-primary hover:bg-primary/10 sm:text-[10px]">{completeText ? "AVANÇAR" : "REVELAR"}<ArrowRight /></Button>
        </div>
      </div>
      {state.finished && <div className="cinema-dialogue absolute inset-0 z-50 bg-background" />}
    </section>
  );
}