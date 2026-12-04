import { useEffect, useRef, useState } from "react";
import { LEVELS } from "@/game/levels";
import worldMap from "@/assets/world-map.jpg";
import worldMap2 from "@/assets/world-map-2.jpg";
import bgHarbor from "@/assets/bg-harbor.jpg";
import bgFortress from "@/assets/bg-fortress.jpg";
import story1 from "@/assets/story-1.jpg";
import story2 from "@/assets/story-2.jpg";
import story3 from "@/assets/story-3.jpg";
import bgArmy from "@/assets/bg-army.jpg";
import portrait from "@/assets/malik-portrait.jpg";
import { BookOpen, ChevronRight, Clock3, Coins, Play, RotateCcw, Settings2, Sparkles, Trash2 } from "lucide-react";
import { formatPlayTime, progressPercent, type SaveSlot, type SlotId } from "@/game/saves";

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

export function TitleMenu({ bg, hasSave, onNewGame, onContinue, onOptions, onCredits, onHistory }: { bg: string; hasSave: boolean; onNewGame: () => void; onContinue: () => void; onOptions: () => void; onCredits: () => void; onHistory: () => void }) {
  return (
    <div className="absolute inset-0 z-10 overflow-y-auto">
      <div className="fx-px fixed inset-0" style={{ backgroundImage: `linear-gradient(90deg, var(--background) 0%, color-mix(in oklab, var(--background) 68%, transparent) 48%, transparent 100%), linear-gradient(0deg, color-mix(in oklab, var(--background) 88%, transparent), transparent 55%), url(${bg})`, backgroundSize: "cover", backgroundPosition: "center", animation: "fx-zoom 24s ease-in-out infinite alternate" }} />
      <Embers n={28} />
      <div className="relative flex min-h-full w-full max-w-7xl flex-col justify-center px-6 py-10 sm:px-12 lg:px-20" style={{ animation: "fx-in 1s ease-out both" }}>
        <div className="max-w-2xl">
          <p className="mb-3 flex items-center gap-3 font-pixel text-[8px] tracking-[.2em] text-muted-foreground sm:text-[10px]"><span className="h-px w-8 bg-primary" /> OGUIDA PRODUÇÕES APRESENTA</p>
          <h1 className="font-pixel text-[clamp(1.65rem,5vw,4rem)] leading-[1.35] text-primary" style={{ textShadow: "0 5px 0 var(--background), 0 0 32px color-mix(in oklab, var(--primary) 18%, transparent)" }}>ENTRE A CRUZ<br /><span className="text-foreground">E A ESPADA</span></h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">Entre muralhas em chamas, uma amizade é a última luz.</p>
        </div>
        <nav className="mt-8 grid w-full max-w-sm gap-2" aria-label="Menu principal">
          <MenuItem icon={<Play />} label="NEW GAME" detail="INICIAR UMA NOVA JORNADA" onClick={onNewGame} />
          <MenuItem icon={<RotateCcw />} label="CONTINUE" detail={hasSave ? "RETOMAR SUA JORNADA" : "NENHUM JOGO SALVO"} onClick={onContinue} disabled={!hasSave} />
          <MenuItem icon={<Settings2 />} label="SETTINGS" detail="ÁUDIO E DIFICULDADE" onClick={onOptions} />
          <MenuItem icon={<Sparkles />} label="CREDITS" detail="OGUIDA PRODUÇÕES" onClick={onCredits} />
        </nav>
        <button onClick={onHistory} className="mt-5 flex w-fit items-center gap-2 border-b border-transparent pb-1 font-pixel text-[9px] text-muted-foreground transition hover:border-primary hover:text-primary"><BookOpen className="h-3.5 w-3.5" /> HISTÓRIA DAS CRUZADAS</button>
        <p className="mt-8 font-pixel text-[7px] leading-5 text-muted-foreground">ASS: PEDRO GUIDINI · FINS EDUCACIONAIS</p>
      </div>
    </div>
  );
}

function MenuItem({ icon, label, detail, onClick, disabled }: { icon: React.ReactNode; label: string; detail: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="group relative flex items-center gap-4 overflow-hidden border border-border/70 bg-background/55 px-4 py-3 text-left backdrop-blur-sm transition duration-300 hover:border-primary hover:bg-primary/10 hover:pl-6 focus-visible:border-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:pl-4">
      <span className="absolute inset-y-0 left-0 w-0 bg-primary transition-all duration-300 group-hover:w-1 group-focus-visible:w-1" />
      <span className="text-primary transition group-hover:scale-110 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <span className="flex-1"><span className="block font-pixel text-[11px] tracking-wider text-foreground transition group-hover:text-primary">{label}</span><span className="mt-1 block font-pixel text-[6px] tracking-wider text-muted-foreground">{detail}</span></span>
      <ChevronRight className="h-4 w-4 -translate-x-2 text-primary opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
    </button>
  );
}

export function SlotSelect({ slots, mode, onSelect, onDelete, onBack }: { slots: (SaveSlot | null)[]; mode: "new" | "continue"; onSelect: (id: SlotId) => void; onDelete: (id: SlotId) => void; onBack: () => void }) {
  const [pending, setPending] = useState<{ id: SlotId; action: "overwrite" | "delete" } | null>(null);
  const date = (value: string) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-background/95 p-4 sm:p-8" style={{ animation: "fx-fade .45s both" }}>
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center py-6">
        <div className="mb-6 text-center">
          <p className="font-pixel text-[8px] tracking-[.25em] text-muted-foreground">ENTRE A CRUZ E A ESPADA</p>
          <h2 className="mt-3 font-pixel text-xl text-primary sm:text-3xl">{mode === "new" ? "NOVA JORNADA" : "CONTINUAR"}</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">{mode === "new" ? "Escolha um espaço vazio ou substitua uma jornada existente." : "Escolha de qual jornada Malik continuará."}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {slots.map((save, index) => {
            const id = (index + 1) as SlotId;
            const action = pending?.id === id ? pending.action : null;
            const disabled = mode === "continue" && !save;
            return (
              <article key={id} className="relative min-h-72 overflow-hidden border-2 border-border bg-card/70 transition focus-within:border-primary hover:border-primary" style={{ animation: `fx-in .5s ${index * 100}ms both` }}>
                <button disabled={disabled} onClick={() => save && mode === "new" ? setPending({ id, action: "overwrite" }) : onSelect(id)} className="flex h-full min-h-72 w-full flex-col p-5 text-left transition hover:bg-primary/5 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35">
                  <div className="flex items-center justify-between font-pixel text-[10px] text-primary"><span>SLOT 0{id}</span><span className="text-[7px] text-muted-foreground">{save ? "JORNADA ATIVA" : "JOGO VAZIO"}</span></div>
                  {save ? (
                    <>
                      <div className="mt-5 flex items-center gap-4"><img src={portrait} alt="Retrato de Malik" className="h-16 w-16 border-2 border-primary object-cover [image-rendering:pixelated]" /><div><h3 className="font-pixel text-sm text-foreground">MALIK</h3><p className="mt-2 font-pixel text-[7px] text-accent">ATO {LEVELS[save.level]?.act ?? 1} · FASE {save.level + 1}</p></div></div>
                      <div className="mt-5"><div className="flex justify-between font-pixel text-[7px] text-muted-foreground"><span>PROGRESSO</span><span>{progressPercent(save)}%</span></div><div className="mt-2 h-2 border border-border bg-muted"><div className="h-full bg-primary" style={{ width: `${progressPercent(save)}%` }} /></div></div>
                      <dl className="mt-5 space-y-3 text-xs text-muted-foreground"><div className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-primary" /><span>{formatPlayTime(save.playSeconds)}</span></div><div className="flex items-center gap-2"><Coins className="h-3.5 w-3.5 text-primary" /><span>{save.progress.coins} moedas · {save.progress.potions} poções</span></div><div><span className="block font-pixel text-[6px]">ÚLTIMA SESSÃO</span><span className="mt-1 block">{date(save.lastPlayed)}</span></div></dl>
                      <span className="mt-auto pt-5 font-pixel text-[8px] text-primary">{mode === "new" ? "INICIAR NOVO JOGO →" : "CONTINUAR →"}</span>
                    </>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center"><span className="font-pixel text-3xl text-muted-foreground">+</span><span className="mt-4 font-pixel text-[9px] text-foreground">NOVO JOGO</span><span className="mt-3 max-w-40 text-xs leading-5 text-muted-foreground">Uma nova história aguarda.</span></div>
                  )}
                </button>
                {save && !action && <button onClick={() => setPending({ id, action: "delete" })} className="absolute right-3 top-12 p-2 text-muted-foreground transition hover:text-destructive" aria-label={`Excluir slot ${id}`}><Trash2 className="h-4 w-4" /></button>}
                {action && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/95 p-5 text-center" style={{ animation: "fx-fade .2s both" }}><p className="font-pixel text-[9px] leading-5 text-destructive">{action === "delete" ? "EXCLUIR ESTA JORNADA?" : "SUBSTITUIR ESTE JOGO?"}</p><p className="text-xs leading-5 text-muted-foreground">O progresso deste slot será apagado. Esta ação não pode ser desfeita.</p><button onClick={() => { action === "delete" ? onDelete(id) : onSelect(id); setPending(null); }} className="w-full border-2 border-destructive px-3 py-3 font-pixel text-[8px] text-destructive transition hover:bg-destructive hover:text-destructive-foreground">CONFIRMAR</button><button onClick={() => setPending(null)} className="font-pixel text-[8px] text-muted-foreground hover:text-foreground">CANCELAR</button></div>}
              </article>
            );
          })}
        </div>
        <div className="mt-6 text-center"><Btn onClick={onBack}>VOLTAR</Btn></div>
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

const MAPS = [
  { img: worldMap, title: "ATO I · AL-QADIR", pins: [{ x: 17, y: 40 }, { x: 49, y: 48 }, { x: 82, y: 55 }] },
  { img: worldMap2, title: "ATO II · O CERCO DE ACRE", pins: [{ x: 16, y: 45 }, { x: 50, y: 32 }, { x: 84, y: 48 }] },
];

export function WorldMap({ unlocked, onPick, onBack, onStory }: { unlocked: number; onPick: (i: number) => void; onBack: () => void; onStory: () => void }) {
  const [sel, setSel] = useState(Math.min(unlocked, LEVELS.length) - 1);
  const [act, setAct] = useState(sel >= 3 ? 1 : 0);
  const l = LEVELS[sel]!;
  const m = MAPS[act]!;
  const switchAct = (a: number) => { setAct(a); setSel(Math.min(a * 3 + 2, Math.max(a * 3, unlocked - 1))); };
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-background p-3" style={{ animation: "fx-in .5s both" }}>
      <div className="flex gap-2">
        {MAPS.map((mm, a) => (
          <button key={a} disabled={a * 3 + 1 > unlocked} onClick={() => switchAct(a)}
            className={`border-2 border-primary px-3 py-2 font-pixel text-[10px] disabled:opacity-40 ${act === a ? "bg-primary text-primary-foreground" : "bg-card"}`}>
            {a * 3 + 1 > unlocked ? "🔒 " : ""}{mm.title}
          </button>
        ))}
      </div>
      <div key={act} className="relative w-full max-w-4xl border-4 border-primary" style={{ animation: "fx-in .5s both" }}>
        <img src={m.img} alt="Mapa" width={1536} height={864} className="fx-px block w-full" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points={m.pins.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="hsl(var(--primary))" strokeWidth=".6" strokeDasharray="1.5 1.5" />
        </svg>
        {m.pins.map((p, j) => {
          const i = act * 3 + j;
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
        <button onClick={onStory} className="border-2 border-primary bg-card px-4 py-2 font-pixel text-[10px]">PRÓLOGO</button>
        <button onClick={() => onPick(sel)} className="border-2 border-primary bg-primary px-6 py-2 font-pixel text-[10px] text-primary-foreground">LUTAR ▶</button>
      </div>
    </div>
  );
}

const HISTORY = [
  { img: bgArmy, title: "AS CRUZADAS (1096–1291)", text: "As Cruzadas foram uma série de expedições militares convocadas pela Igreja Católica. Em 1095, o Papa Urbano II, no Concílio de Clermont, chamou os cristãos da Europa a tomar Jerusalém, cidade sagrada para cristãos, muçulmanos e judeus. Durante quase dois séculos, exércitos europeus atravessaram o mar para lutar no Levante — a faixa de terra que hoje inclui Israel, Palestina, Líbano e Síria." },
  { img: story1, title: "OS ESTADOS CRUZADOS", text: "A Primeira Cruzada tomou Jerusalém em 1099, num massacre que marcou a memória da região. Os cruzados fundaram reinos como o Reino Latino de Jerusalém, o Condado de Trípoli e o Principado de Antioquia. Ordens militares-religiosas surgiram para defendê-los: os Templários e os Hospitalários, monges que juravam pobreza e empunhavam espadas." },
  { img: story2, title: "BALDUÍNO IV, O REI LEPROSO", text: "Balduíno IV assumiu o trono de Jerusalém em 1174, com apenas 13 anos, já doente de hanseníase (lepra). Mesmo com o corpo se desfazendo, liderou seus homens e venceu Saladino na Batalha de Montgisard (1177). Era respeitado até por seus inimigos e tentou manter tréguas frágeis. Morreu em 1185, aos 24 anos, e com ele se foi o equilíbrio do reino." },
  { img: story3, title: "SALADINO E HATTIN", text: "Saladino (Salah ad-Din), sultão do Egito e da Síria, uniu o mundo muçulmano. Em 1187, na Batalha de Hattin, destruiu o exército cruzado e retomou Jerusalém — poupando grande parte da população, ao contrário do massacre de 1099. A Terceira Cruzada, com Ricardo Coração de Leão, recuperou Acre em 1191, mas não Jerusalém." },
  { img: bgFortress, title: "CRUZ E CRESCENTE", text: "A relação entre cristãos e muçulmanos foi de guerra, mas também de comércio, tréguas e trocas de conhecimento. Médicos, mercadores e tradutores circulavam entre os dois mundos. Ainda assim, a desconfiança religiosa, os massacres de ambos os lados e a disputa pela Terra Santa criaram feridas que atravessaram os séculos." },
  { img: bgHarbor, title: "A QUEDA DE ACRE (1291)", text: "Acre era a última grande fortaleza cruzada. Em abril de 1291, o sultão mameluco al-Ashraf Khalil cercou a cidade com um enorme exército e máquinas de cerco. Após seis semanas, as muralhas caíram em 18 de maio. Templários resistiram na sua torre até ela desabar. Os sobreviventes fugiram de barco pelo porto. Era o fim dos Estados Cruzados no Oriente." },
  { img: worldMap, title: "SOBRE ESTE JOGO", text: "Malik, Al-Qadir e o Carrasco de Ferro são personagens fictícios, inspirados nesse período. O jogo foi criado para fins educacionais: conhecer a história é entender que, entre a cruz e a espada, havia pessoas comuns tentando sobreviver." },
];

export function History({ onBack }: { onBack: () => void }) {
  const [i, setI] = useState(0);
  const h = HISTORY[i]!;
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center gap-3 overflow-y-auto bg-background p-4" style={{ animation: "fx-in .5s both" }}>
      <h2 className="font-pixel text-lg text-primary">HISTÓRIA DAS CRUZADAS</h2>
      <div key={i} className="w-full max-w-3xl overflow-hidden border-4 border-primary" style={{ animation: "fx-in .6s both" }}>
        <img src={h.img} alt={h.title} width={1536} height={864} className="fx-px aspect-[21/9] w-full object-cover" style={{ animation: "fx-zoom 8s ease-out forwards" }} />
      </div>
      <div key={`t${i}`} className="max-w-3xl space-y-2" style={{ animation: "fx-in .6s .15s both" }}>
        <p className="font-pixel text-xs text-primary sm:text-sm">{h.title}</p>
        <p className="text-sm leading-relaxed text-foreground">{h.text}</p>
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-center gap-2 pb-2">
        <button onClick={onBack} className="border-2 border-primary bg-card px-4 py-2 font-pixel text-[10px]">VOLTAR</button>
        <button disabled={i === 0} onClick={() => setI(i - 1)} className="border-2 border-primary bg-card px-4 py-2 font-pixel text-[10px] disabled:opacity-40">◀</button>
        <span className="font-pixel text-[10px] text-muted-foreground">{i + 1}/{HISTORY.length}</span>
        <button disabled={i === HISTORY.length - 1} onClick={() => setI(i + 1)} className="border-2 border-primary bg-primary px-4 py-2 font-pixel text-[10px] text-primary-foreground disabled:opacity-40">▶</button>
      </div>
    </div>
  );
}
