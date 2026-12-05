import type { CinematicScene } from "./cinematic";
import childhood from "@/assets/cinema-childhood.webp.asset.json";
import interrogation from "@/assets/cinema-interrogation.webp.asset.json";
import betrayal from "@/assets/cinema-betrayal.webp.asset.json";
import gate from "@/assets/cinema-gate.webp.asset.json";

export const INTRO_SCENES: readonly CinematicScene[] = [
  {
    id: "childhood", title: "26 ANOS ATRÁS...", location: "Uma pequena vila árabe", image: childhood.url,
    alt: "Malik e Dulik crianças se conhecem em um mercado tranquilo da vila árabe.",
    lines: [
      { speaker: "DULIK", portrait: "dulikChild", text: "Você sempre fica sozinho por aqui?" },
      { speaker: "MALIK", portrait: "malikChild", text: "Não gosto muito de conversar com os outros." },
      { speaker: "DULIK", portrait: "dulikChild", text: "Então acho que vai ter que se acostumar comigo." },
      { speaker: "MALIK", portrait: "malikChild", text: "Por quê?" },
      { speaker: "DULIK", portrait: "dulikChild", text: "Porque agora você tem uma amiga." },
      { speaker: "MALIK", portrait: "malikChild", text: "Eu sou Malik." },
      { speaker: "DULIK", portrait: "dulikChild", text: "Dulik. Vem, Malik. Quero te mostrar uma coisa." },
    ],
  },
  {
    id: "interrogation", title: "DIAS ATUAIS...", location: "O castelo da Nova Ordem", image: interrogation.url,
    alt: "Malik adulto encurralado por guardas diante do Bispo da Nova Ordem com auréola flamejante.",
    lines: [
      { speaker: "BISPO DA NOVA ORDEM", portrait: "bishop", text: "A sua vila permanece fora do alcance da Ordem. Diga-me onde encontrá-la, Malik." },
      { speaker: "MALIK", portrait: "malik", text: "Lá só há famílias. Gente que nunca levantou uma espada contra vocês." },
      { speaker: "BISPO DA NOVA ORDEM", portrait: "bishop", text: "E a sua amiga... Dulik. Ela também está lá, não está?" },
      { speaker: "MALIK", portrait: "malik", text: "Deixe ela fora disso." },
      { speaker: "BISPO DA NOVA ORDEM", portrait: "bishop", text: "Revele a localização, e estarão sob minha proteção. Você, sua vila e sua amiga. Recuse, e não sairá vivo daqui." },
      { speaker: "MALIK", portrait: "malik", text: "Você promete que ninguém vai machucá-la? Que vai proteger o meu povo?" },
      { speaker: "BISPO DA NOVA ORDEM", portrait: "bishop", text: "Minha palavra é a palavra de um homem consumado pela Graça." },
      { speaker: "MALIK", portrait: "malik", text: "Depois do vale... siga a estrada até o portão de pedra. A vila está lá. Dulik também. Por favor... cumpra sua promessa." },
    ],
  },
  {
    id: "betrayal", title: "A PROMESSA QUEBRADA", location: "À saída do castelo", image: betrayal.url,
    alt: "Malik desacordado no chão do castelo, com o Carrasco e o comandante da Ordem sobre ele.",
    lines: [
      { speaker: "BISPO DA NOVA ORDEM", portrait: "bishop", text: "A Graça agradece sua colaboração." },
      { speaker: "MALIK", portrait: "malik", text: "Então... posso ir?" },
      { speaker: "BISPO DA NOVA ORDEM", portrait: "bishop", text: "Guardas. Deixem-no desacordado. Depois, levem-no ao portão da vila que ele nos entregou." },
      { speaker: "MALIK", portrait: "malik", text: "Não... você prometeu!" },
      { speaker: "NARRADOR", text: "O primeiro golpe o derrubou. Os seguintes apagaram sua voz. A promessa do Bispo não resistiu nem até a saída do castelo." },
    ],
  },
  {
    id: "gate", title: "O PORTÃO DA VILA", location: "Onde antes havia um lar", image: gate.url,
    alt: "Malik ferido ajoelhado no portão diante de casas destruídas, fumaça e chamas.",
    lines: [
      { speaker: "NARRADOR", text: "Ao despertar, Malik reconheceu o portão. Além dele, só restavam fogo, escombros e silêncio." },
      { speaker: "MALIK", portrait: "malik", text: "Não... não pode ser..." },
      { speaker: "MALIK", portrait: "malik", text: "Dulik..." },
      { speaker: "NARRADOR", text: "Nenhuma resposta. Ele não sabia onde ela estava. Só sabia quem havia quebrado a promessa." },
      { speaker: "MALIK", portrait: "malik", text: "Eu vou encontrar a verdade. E você vai responder por isso." },
      { speaker: "NARRADOR", text: "E foi assim que tudo começou..." },
    ],
  },
];