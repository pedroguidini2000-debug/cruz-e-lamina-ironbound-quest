import { levelInfo, MAX_LEVEL } from "@/game/xp";
import { ATTRIBUTE_IDS, ATTRIBUTES, LEVELS_PER_POINT, type Attributes } from "@/game/attributes";

const CSS = `
@keyframes xp-fill { from { width: 0 } }
@keyframes level-up { 0% { opacity: 0; transform: translateX(-50%) scale(.6) } 12% { opacity: 1; transform: translateX(-50%) scale(1.15) } 22%, 80% { opacity: 1; transform: translateX(-50%) scale(1) } 100% { opacity: 0; transform: translateX(-50%) translateY(-18px) } }
`;

/** Thin golden bar, notched so it is never mistaken for health or energy. */
export function XpBar({ xp }: { xp: number }) {
  const { level, into, need, ratio } = levelInfo(xp);
  return (
    <div role="progressbar" aria-label={need ? `Experiência: ${into} de ${need}` : "Nível máximo"} aria-valuenow={Math.round(ratio * 100)} className="relative h-2.5 w-full border-2 border-border bg-muted">
      <style>{CSS}</style>
      {/* a new level remounts the fill, so it grows from empty instead of sliding backwards */}
      <div key={level} className="h-full transition-[width] duration-300" style={{ width: `${ratio * 100}%`, background: "linear-gradient(90deg, #b45309, #fde047)", animation: "xp-fill .5s ease-out" }} />
      <div aria-hidden="true" className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), rgb(0 0 0 / .55) calc(10% - 1px) 10%)" }} />
    </div>
  );
}

/** Small plaque that sits on the lower edge of Malik's portrait. */
export function LevelBadge({ xp }: { xp: number }) {
  return (
    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap border-2 border-primary bg-card px-1 py-px font-pixel text-[7px] text-primary">
      NV {levelInfo(xp).level}
    </span>
  );
}

export function LevelUpBanner({ level }: { level: number }) {
  return (
    <div role="status" className="pointer-events-none absolute left-1/2 top-[50%] whitespace-nowrap text-center [text-shadow:2px_2px_0_#000]" style={{ animation: "level-up 2.4s ease-out both" }}>
      <style>{CSS}</style>
      <p className="font-pixel text-[9px] text-foreground">{level === MAX_LEVEL ? "NÍVEL MÁXIMO!" : "SUBIU DE NÍVEL!"}</p>
      <p className="mt-2 font-pixel text-2xl text-primary">NÍVEL {level}</p>
      {level % LEVELS_PER_POINT === 0 && <p className="mt-2 font-pixel text-[9px] text-accent">+1 PONTO DE ATRIBUTO</p>}
    </div>
  );
}

/** Level details shown on the pause screen. */
export function XpSummary({ xp, attrs }: { xp: number; attrs: Attributes }) {
  const { level, into, need } = levelInfo(xp);
  const raised = ATTRIBUTE_IDS.filter((id) => attrs[id] > 0);
  const nextPoint = (Math.floor(level / LEVELS_PER_POINT) + 1) * LEVELS_PER_POINT;
  return (
    <div className="w-[min(92vw,30rem)] space-y-1.5 text-center">
      <p className="font-pixel text-[10px] text-primary">NÍVEL {level}</p>
      <div className="mx-auto w-64"><XpBar xp={xp} /></div>
      <p className="text-xs text-muted-foreground">{need ? `${into} / ${need} XP para o nível ${level + 1}` : "Nível máximo alcançado"}</p>
      {raised.length > 0 && <p className="text-[11px] leading-tight text-primary">{raised.map((id) => ATTRIBUTES[id].short(attrs[id])).join(" · ")}</p>}
      {nextPoint <= MAX_LEVEL && <p className="text-[11px] text-muted-foreground">Próximo ponto de atributo: nível {nextPoint}</p>}
    </div>
  );
}
