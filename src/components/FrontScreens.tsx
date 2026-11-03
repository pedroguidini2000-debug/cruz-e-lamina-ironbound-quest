import { useEffect, useRef, useState } from "react";
import { LEVELS } from "@/game/levels";
import worldMap from "@/assets/world-map.jpg";
import story1 from "@/assets/story-1.jpg";
import story2 from "@/assets/story-2.jpg";
import story3 from "@/assets/story-3.jpg";
import bgArmy from "@/assets/bg-army.jpg";
import portrait from "@/assets/malik-portrait.jpg";

export const FX_CSS = `
@keyframes fx-fade { 0%{opacity:0;filter:blur(6px);letter-spacing:.6em} 100%{opacity:1;filter:blur(0);letter-spacing:.2em} }
@keyframes fx-in { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:none} }
@keyframes fx-zoom { from{transform:scale(1.15)} to{transform:scale(1)} }
@keyframes fx-pan { from{transform:scale(1.12) translateX(2%)} to{transform:scale(1.12) translateX(-2%)} }
@keyframes fx-pulse { 0%,100%{transform:translate(-50%,-50%) scale(1)} 50%{transform:translate(-50%,-50%) scale(1.25)} }
@keyframes fx-scroll { from{transform:translateY(16vh)} to{transform:translateY(-105%)} }
@keyframes fx-ember { from{transform:translateY(0);opacity:1} to{transform:translateY(-110vh);opacity:0} }
@keyframes fx-blink { 50%{opacity:0} }
.fx-px{image-rendering:pixelated}
`;

function Embers({ n = 30 }: { n?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: n }).map((_, i) => (
        <span key={i} className="absolute bottom-0 h-1 w-1 bg-primary"
          style={{ left: `${(i * 37) % 100}%`, animation: `fx-ember ${4 + (i % 5)}s linear ${(i * 0.37) % 5}s infinite` }} />
      ))}
    </div>
  );
}

export function Splash({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const ts = [1800, 4000, 7600, 9800].map((t, i) => setTimeout(() => setStep(i + 1), t));
    return () => ts.forEach(clearTimeout);
  }, []);
  return (
    <div className="absolute inset-0 z-20 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-background p-6" onClick={onDone}>
      {step >= 2 && <div className="fx-px absolute inset-0 opacity-30" style={{ backgroundImage: `url(${bgArmy})`, backgroundSize: "cover", backgroundPosition: "center", animation: "fx-zoom 10s ease-out forwards" }} />}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,hsl(var(--background))_85%)]" />
      <Embers />
      <div className="relative flex flex-col items-center gap-6 text-center">
        {step <= 1 && (
          <p key="og" className="font-pixel text-sm text-muted-foreground sm:text-lg" style={{ animation: "fx-fade 1.6s ease-out both" }}>
            OGUIDA PRODUÇÕES<br /><span className="text-[10px]">APRESENTA</span>
          </p>
        )}
        {step >= 2 && (
          <>
            <h1 className="font-pixel text-3xl leading-tight text-primary drop-shadow-[0_4px_0_hsl(0_0%_0%)] sm:text-6xl" style={{ animation: "fx-fade 2.2s ease-out both" }}>
              ENTRE A CRUZ<br />E A ESPADA
            </h1>
            <p className="font-pixel text-xs tracking-widest text-foreground" style={{ animation: "fx-in 1.2s ease-out 1.6s both" }}>O JOGO</p>
          </>
        )}
        {step >= 3 && <p className="mt-6 text-xs italic text-muted-foreground" style={{ animation: "fx-in 1.2s ease-out both" }}>Ass: Pedro Guidini — para fins educacionais</p>}
        {step >= 4 && <p className="font-pixel text-[10px] text-primary" style={{ animation: "fx-blink 1s step-end infinite" }}>TOQUE PARA CONTINUAR</p>}
      </div>
    </div>
  );
}

const Btn = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button {...p} className="min-w-64 border-2 border-primary bg-card/90 px-5 py-3 font-pixel text-xs text-foreground transition hover:translate-x-1 hover:bg-primary hover:text-primary-foreground disabled:opacity-40" />
);

export function TitleMenu({ bg, onPlay, onOptions, onCredits }: { bg: string; onPlay: () => void; onOptions: () => void; onCredits: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 overflow-hidden p-6">
      <div className="fx-px absolute inset-0" style={{ backgroundImage: `linear-gradient(hsl(0 0% 0% / .5), hsl(0 0% 0% / .8)), url(${bg})`, backgroundSize: "cover", backgroundPosition: "center", animation: "fx-pan 20s ease-in-out infinite alternate" }} />
      <Embers n={20} />
      <div className="relative flex flex-col items-center gap-3" style={{ animation: "fx-in .8s ease-out both" }}>
        <p className="font-pixel text-[10px] tracking-widest text-muted-foreground">OGUIDA PRODUÇÕES APRESENTA</p>
        <h1 className="mb-6 text-center font-pixel text-3xl leading-tight text-primary drop-shadow-[0_4px_0_hsl(0_0%_0%)] sm:text-5xl">ENTRE A CRUZ<br />E A ESPADA</h1>
        <Btn onClick={onPlay}>▶ JOGAR</Btn>
        <Btn onClick={onOptions}>⚙ OPÇÕES</Btn>
        <Btn onClick={onCredits}>★ CRÉDITOS</Btn>
      </div>
    </div>
  );
}

export type Settings = { music: number; sfx: number; diff: number };
export const DIFFS = [{ label: "FÁCIL", v: 0.6 }, { label: "NORMAL", v: 1 }, { label: "DIFÍCIL", v: 1.5 }];

function VolSlider({ label, v, onChange }: { label: string; v: number; onChange: (n: number) => void }) {
  return (
    <label className="flex w-72 flex-col gap-2 font-pixel text-xs">
      <span>{label}: {Math.round(v * 100)}%</span>
      <input type="range" min={0} max={1} step={0.05} value={v} onChange={(e) => onChange(Number(e.target.value))} className="accent-primary" />
    </label>
  );
}

export function Options({ s, set, onBack }: { s: Settings; set: (s: Settings) => void; onBack: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-background p-6" style={{ animation: "fx-in .5s both" }}>
      <h2 className="font-pixel text-2xl text-primary">OPÇÕES</h2>
      <VolSlider label="MÚSICA" v={s.music} onChange={(n) => set({ ...s, music: n })} />
      <VolSlider label="EFEITOS" v={s.sfx} onChange={(n) => set({ ...s, sfx: n })} />
      <div className="flex flex-col items-center gap-2">
        <span className="font-pixel text-xs">DIFICULDADE</span>
        <div className="flex gap-2">
          {DIFFS.map((d, i) => (
            <button key={d.label} onClick={() => set({ ...s, diff: i })}
              className={`border-2 border-primary px-3 py-2 font-pixel text-[10px] ${s.diff === i ? "bg-primary text-primary-foreground" : "bg-card"}`}>{d.label}</button>
          ))}
        </div>
      </div>
      <Btn onClick={onBack}>VOLTAR</Btn>
    </div>
  );
}

const ROLES = [
  "Direção Geral", "Roteiro e História", "Game Design", "Design de Combate", "Programação",
  "Pixel Art de Personagens", "Pixel Art de Cenários", "Animações", "Efeitos Visuais",
  "Design de Fases", "Interface e HUD", "Música", "Efeitos Sonoros", "Inteligência dos Inimigos",
  "Design do Chefe", "Testes e Qualidade", "Produção Executiva",
];

export function Credits({ onBack }: { onBack: () => void }) {
  const roll = useRef<HTMLDivElement>(null);
  const [dur, setDur] = useState(10);
  useEffect(() => {
    const el = roll.current;
    if (!el) return;
    setDur(Math.max(8, Math.min(15, (el.offsetHeight + window.innerHeight) / 200)));
  }, []);
  return (
    <div className="absolute inset-0 z-10 overflow-hidden bg-background">
      <Embers n={25} />
      <div className="absolute inset-x-0 top-0 z-[5] flex flex-col items-center gap-2 bg-gradient-to-b from-background via-background/95 to-transparent px-5 pb-10 pt-5 text-center" style={{ animation: "fx-in .5s ease-out both" }}>
        <img src={portrait} alt="Malik" className="fx-px h-16 w-16 border-2 border-primary object-cover" />
        <h2 className="font-pixel text-sm text-primary sm:text-lg">ENTRE A CRUZ E A ESPADA</h2>
        <p className="font-pixel text-[9px] text-muted-foreground">UMA PRODUÇÃO OGUIDA PRODUÇÕES</p>
      </div>
      <div className="absolute inset-x-0 bottom-0 top-40 overflow-hidden">
        <div ref={roll} className="flex flex-col items-center gap-4 px-6 pb-10 text-center" style={{ animation: `fx-scroll ${dur}s linear infinite` }}>
          {ROLES.map((r) => (
            <div key={r}>
              <p className="font-pixel text-[9px] text-muted-foreground">{r.toUpperCase()}</p>
              <p className="mt-1 font-pixel text-sm text-primary">PEDRO GUIDINI</p>
            </div>
          ))}
          <p className="max-w-sm text-xs italic text-muted-foreground">Feito para fins educacionais.<br />Ass: Pedro Guidini</p>
          <p className="font-pixel text-xs">OBRIGADO POR JOGAR</p>
        </div>
      </div>
      <button onClick={onBack} className="absolute right-3 top-3 z-20 border-2 border-primary bg-card px-3 py-2 font-pixel text-[10px]">VOLTAR</button>
    </div>
  );
}

const STORY = [
  { img: story1, text: "Ano de 1187. Al-Qadir, a joia do deserto, vivia em paz. Seus mercados transbordavam de especiarias e suas cúpulas brilhavam ao pôr do sol." },
  { img: story2, text: "Mas do outro lado das dunas, sob a lua de sangue, marchava o exército das cruzadas — liderado pelo temido Carrasco de Ferro." },
  { img: story3, text: "Numa só noite, a cidade ardeu. Entre a cruz e a espada, um jovem guarda chamado Malik ergueu sua cimitarra. A guerra dele começa agora." },
];

export function Story({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const t = STORY[i]!.text;
  useEffect(() => { setN(0); }, [i]);
  useEffect(() => {
    if (n >= t.length) return;
    const id = setTimeout(() => setN(n + 1), 30);
    return () => clearTimeout(id);
  }, [n, t]);
  const next = () => { if (n < t.length) setN(t.length); else if (i + 1 < STORY.length) setI(i + 1); else onDone(); };
  return (
    <div className="absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-4 bg-background p-4" onClick={next}>
      <div key={i} className="relative w-full max-w-3xl overflow-hidden border-4 border-primary" style={{ animation: "fx-in .8s both" }}>
        <img src={STORY[i]!.img} alt="" width={1536} height={864} className="fx-px aspect-video w-full object-cover" style={{ animation: "fx-zoom 8s ease-out forwards" }} />
      </div>
      <p className="min-h-24 max-w-3xl text-center font-pixel text-[11px] leading-relaxed sm:text-sm">{t.slice(0, n)}<span style={{ animation: "fx-blink 1s step-end infinite" }}>▌</span></p>
      <div className="flex gap-4">
        <span className="font-pixel text-[10px] text-muted-foreground">{i + 1}/{STORY.length} · toque para avançar</span>
        <button className="font-pixel text-[10px] text-primary underline" onClick={(e) => { e.stopPropagation(); onDone(); }}>PULAR</button>
      </div>
    </div>
  );
}

const PINS = [{ x: 17, y: 40 }, { x: 49, y: 48 }, { x: 82, y: 55 }];

export function WorldMap({ unlocked, onPick, onBack, onStory }: { unlocked: number; onPick: (i: number) => void; onBack: () => void; onStory: () => void }) {
  const [sel, setSel] = useState(Math.min(unlocked, LEVELS.length) - 1);
  const l = LEVELS[sel]!;
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background p-3" style={{ animation: "fx-in .5s both" }}>
      <h2 className="font-pixel text-lg text-primary">MAPA DE AL-QADIR</h2>
      <div className="relative w-full max-w-4xl border-4 border-primary">
        <img src={worldMap} alt="Mapa" width={1536} height={864} className="fx-px block w-full" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points={PINS.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="hsl(var(--primary))" strokeWidth=".6" strokeDasharray="1.5 1.5" />
        </svg>
        {PINS.map((p, i) => {
          const locked = i + 1 > unlocked;
          return (
            <button key={i} disabled={locked} onClick={() => setSel(i)}
              className={`absolute flex h-8 w-8 items-center justify-center border-2 font-pixel text-xs ${sel === i ? "border-foreground bg-primary text-primary-foreground" : "border-primary bg-card"} disabled:opacity-60`}
              style={{ left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%,-50%)", animation: sel === i ? "fx-pulse 1.2s infinite" : undefined }}>
              {locked ? "🔒" : i + 1}
            </button>
          );
        })}
      </div>
      <div className="flex max-w-4xl flex-col items-center gap-1 text-center">
        <p className="font-pixel text-[10px] text-muted-foreground">{l.subtitle}</p>
        <p className="font-pixel text-sm text-primary">{l.name}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={onBack} className="border-2 border-primary bg-card px-4 py-2 font-pixel text-[10px]">VOLTAR</button>
        <button onClick={onStory} className="border-2 border-primary bg-card px-4 py-2 font-pixel text-[10px]">HISTÓRIA</button>
        <button onClick={() => onPick(sel)} className="border-2 border-primary bg-primary px-6 py-2 font-pixel text-[10px] text-primary-foreground">LUTAR ▶</button>
      </div>
    </div>
  );
}
