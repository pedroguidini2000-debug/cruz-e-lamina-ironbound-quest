import { useState } from "react";
import { keysText } from "@/game/controls";

type Device = "pc" | "mob";
type Page = { title: string; pc: string[][]; mob: string[][]; ex: string };

/** Built when the tutorial opens, so the computer keys shown are the player's own. */
const pages = (): Page[] => [
  { title: "Mover e pular", pc: [[keysText("left", 3, " / "), "andar para a esquerda"], [keysText("right", 3, " / "), "andar para a direita"], [keysText("jump", 3, " / "), "pular"]], mob: [["◀ ▶", "andar"], ["PUL", "pular"]],
    ex: "Saiu da beirada um instante tarde? Ainda dá para pular." },
  { title: "Atacar e combos", pc: [[keysText("atk", 3, " / "), "ataque"], [keysText("heavy", 3, " / "), "ataque forte"]], mob: [["ATK", "ataque"], ["FOR", "ataque forte"]],
    ex: "Aperte o ataque várias vezes seguidas para fazer combo. O forte é mais lento e bate mais." },
  { title: "Defesa e esquiva", pc: [[keysText("block", 3, " ou "), "defender"], [keysText("dash", 3, " ou "), "esquivar"]], mob: [["▼", "defender"], ["ESQ", "esquivar"]],
    ex: "Defenda bem na hora do golpe e ataque em seguida. Se o golpe for pesado, prefira esquivar." },
  { title: "Ondas de inimigos", pc: [], mob: [],
    ex: "Não fique no meio do grupo. Esquive para um lado, derrube o mais próximo e cuide dos arqueiros." },
  { title: "Itens e pausa", pc: [[keysText("potion", 3, " ou "), "poção"], [keysText("interact", 3, " ou "), "interagir"], ["Esc ou P", "pausar"]], mob: [["POÇ", "poção"], ["ENT", "interagir"], ["II", "pausar"]],
    ex: "Na pausa dá para continuar, rever este tutorial ou voltar ao menu." },
];

const BTN = "border-2 border-primary bg-card px-4 py-2 font-pixel text-xs text-foreground hover:bg-primary hover:text-primary-foreground";

export function Tutorial({ onClose }: { onClose: () => void }) {
  const [device, setDevice] = useState<Device | null>(null);
  const [i, setI] = useState(0);
  const PAGES = pages();
  const page = PAGES[i];

  return (
    <div className="absolute inset-0 z-20 flex overflow-y-auto bg-background p-3">
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-3 border-4 border-double border-primary bg-card p-4 text-center">
        {!device || !page ? (
          <>
            <h2 className="font-pixel text-sm text-primary">ONDE VOCÊ ESTÁ JOGANDO?</h2>
            <button className={BTN} onClick={() => setDevice("pc")}>Computador</button>
            <button className={BTN} onClick={() => setDevice("mob")}>Celular</button>
          </>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{i + 1} de {PAGES.length}</p>
            <h2 className="font-pixel text-sm text-primary">{page.title}</h2>
            {page[device].map(([k, a]) => (
              <p key={a} className="text-sm"><span className="mr-2 inline-block border-2 border-b-4 border-primary px-2 py-1 font-bold">{k}</span>{a}</p>
            ))}
            <p className="text-sm">{page.ex}</p>
            <div className="flex gap-3">
              <button className={BTN} onClick={() => (i ? setI(i - 1) : setDevice(null))}>Voltar</button>
              <button className={BTN} onClick={() => (i < PAGES.length - 1 ? setI(i + 1) : onClose())}>
                {i < PAGES.length - 1 ? "Próximo" : "Jogar"}
              </button>
            </div>
          </>
        )}
        <button className="text-xs underline opacity-70" onClick={onClose}>Pular tutorial</button>
      </div>
    </div>
  );
}
