/**
 * Pixel art of the attribute scroll, drawn in code: every character or cell is one art pixel.
 * Each piece becomes a tiny SVG, scaled by whole numbers in CSS so it stays sharp.
 */
type Grid = (string | null)[][];

const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string | null>(w).fill(null));
const set = (g: Grid, x: number, y: number, c: string | null) => { const row = g[y]; if (row && x >= 0 && x < row.length) row[x] = c; };
const mirror = (g: Grid): Grid => g.map((row) => [...row].reverse());

function toUrl(g: Grid) {
  let rects = "";
  g.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      if (c) rects += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${c}"/>`;
      x = end;
    }
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g[0]!.length} ${g.length}" preserveAspectRatio="none" shape-rendering="crispEdges">${rects}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const sprite = (rows: string[], colors: Record<string, string>) => toUrl(rows.map((r) => [...r].map((c) => colors[c] ?? null)));

/** Same "random" grain every time. */
function dice(seed: number) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

const OUT = "#2a1608";
const PAPER = { shine: "#fff3cc", light: "#f4dfa8", base: "#e9ce95", mid: "#d6b16c", shade: "#b0813f", deep: "#7c5226" };

/** Colour of each line of the rolled parchment, top to bottom. */
const ROLL = [null, null, OUT, PAPER.light, PAPER.shine, PAPER.shine, PAPER.light, PAPER.base, PAPER.base, PAPER.base, PAPER.mid, PAPER.mid, PAPER.shade, PAPER.shade, PAPER.deep, OUT, null, null];

function rollColumn(g: Grid, x: number) {
  ROLL.forEach((c, y) => {
    // checkerboard where two tones meet, the pixel art way of blending
    const next = ROLL[y + 1];
    set(g, x, y, c && c !== OUT && next && next !== OUT && next !== c && x % 2 === 0 ? next : c);
  });
  set(g, x, 16, "rgba(20,8,0,0.35)");
}

function rodMiddle() {
  const g = grid(16, 18);
  for (let x = 0; x < 16; x++) rollColumn(g, x);
  [3, 4, 5].forEach((x) => set(g, x, 11, PAPER.shade));
  [11, 12].forEach((x) => set(g, x, 8, PAPER.mid));
  return toUrl(g);
}

/** Wooden handle with a golden knob, and the end of the roll. */
function rodCap() {
  const g = grid(14, 18);
  for (let x = 10; x < 14; x++) rollColumn(g, x);
  const gold: Record<string, string> = { o: OUT, a: "#d59a22", b: "#ffe89a", c: "#8a5a12" };
  ["..ooo.", ".obbao", "obbaac", "obaaac", "oaaaac", "oaaacc", ".oacco", "..ooo."].forEach((row, y) => [...row].forEach((ch, x) => gold[ch] && set(g, x, y + 5, gold[ch]!)));
  for (let y = 7; y <= 10; y++) set(g, 6, y, y === 7 ? "#b9772c" : y === 10 ? "#4a270c" : "#85501d");
  const wood = ["#c98a38", "#a76a27", "#85501d", "#5e3310"];
  for (let y = 1; y <= 16; y++) {
    const tone = wood[y < 4 ? 0 : y < 8 ? 1 : y < 12 ? 2 : 3]!;
    set(g, 7, y, OUT); set(g, 8, y, tone); set(g, 9, y, y < 12 ? "#6e3f17" : "#3f220c"); set(g, 10, y, OUT);
  }
  [8, 9].forEach((x) => { set(g, x, 0, OUT); set(g, x, 17, OUT); });
  return g;
}

function paper() {
  const g = grid(64, 64);
  const rnd = dice(1187);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const r = rnd();
    set(g, x, y, r < 0.05 ? "#e2c487" : r < 0.085 ? "#efd8a2" : r < 0.089 ? "#cfab6a" : PAPER.base);
  }
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rnd() * 58), y = Math.floor(rnd() * 64), len = 2 + Math.floor(rnd() * 4);
    for (let k = 0; k < len; k++) set(g, x + k, y, "#ddbd7e");
  }
  return toUrl(g);
}

/** Torn side of the sheet. The numbers are how deep each line was bitten. */
const TEAR = [1, 1, 0, 0, 0, 1, 1, 2, 3, 2, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 2, 2, 1, 0, 0, 1, 1, 2, 1, 1];

function edge() {
  const g = grid(8, TEAR.length);
  TEAR.forEach((bite, y) => {
    for (let x = bite; x < 8; x++) {
      const d = x - bite;
      set(g, x, y, d === 0 ? OUT : d === 1 ? PAPER.shade : d === 2 ? PAPER.mid : d === 3 && (x + y) % 2 ? PAPER.mid : PAPER.base);
    }
  });
  return g;
}

/** Shadow the top roll casts on the sheet. */
function shade() {
  const g = grid(2, 5);
  ["rgba(94,52,14,0.55)", "rgba(94,52,14,0.4)", "rgba(94,52,14,0.25)"].forEach((c, y) => { set(g, 0, y, c); set(g, 1, y, c); });
  set(g, 0, 3, "rgba(94,52,14,0.2)"); set(g, 1, 4, "rgba(94,52,14,0.12)");
  return toUrl(g);
}

const CROSS = sprite(["..#####..", "...###...", "#...#...#", "##.###.##", "#########", "##.###.##", "#...#...#", "...###...", "..#####.."], { "#": "#9b1c12" });

const ALERT = sprite([".ooooo.", "obbaaao", "obaaaao", "obaaaao", ".oaaao.", ".oaaao.", "..ooo..", ".ooooo.", ".obaao.", ".oaaao.", ".ooooo."], { o: "#2a0503", a: "#e0261a", b: "#ff8a6b" });

const SCROLL = sprite(["............", ".oooooooooo.", "owbbbbbbbbwo", ".oooooooooo.", "..oppppppo..", "..opccccpo..", "..oppppppo..", "..opccccpo..", ".oooooooooo.", "owbbbbbbbbwo", ".oooooooooo.", "............"],
  { o: OUT, w: "#b9772c", b: PAPER.shine, p: PAPER.base, c: PAPER.deep });

export const ICONS = {
  vida: sprite(["............", "..oo....oo..", ".obbo..oaao.", "obbaaooaaaco", "obaaaaaaaaco", "oaaaaaaaaaco", ".oaaaaaaaco.", "..oaaaaaco..", "...oaaaco...", "....oaco....", ".....oo.....", "............"],
    { o: OUT, a: "#c02a1e", b: "#ff9a80", c: "#7d140d" }),
  forca: sprite(["..........oo", ".........obo", "........obao", ".......obao.", "......obao..", ".oo..obao...", ".ogoobao....", "..oggao.....", "...ogo......", "..owoggo....", ".owo..oo....", "ogo........."],
    { o: OUT, a: "#8d99a8", b: "#f1f5f9", g: "#d59a22", w: "#85501d" }),
  defesa: sprite(["oooooooooooo", "obbbbccbbbao", "obaaaccaaaao", "obaaaccaaaao", "obccccccccao", "obccccccccao", "obaaaccaaaao", ".oaaaccaaao.", ".oaaaccaaao.", "..oaaccaao..", "...oaaaao...", "....oooo...."],
    { o: OUT, a: "#245d8f", b: "#7fc0e8", c: "#f4c84a" }),
  folego: sprite([".....ooooo..", "....obbaao..", "....obaao...", "...obaao....", "..obaaooooo.", ".obaaaaaaao.", ".ooooobaao..", "....obaao...", "...obao.....", "...oao......", "..oao.......", "..oo........"],
    { o: OUT, a: "#12a1b8", b: "#a5f3fc" }),
  sabedoria: sprite(["............", ".oooo..oooo.", "oppppooppppo", "opccppppccpo", "oppppooppppo", "opccpooppcpo", "oppppooppppo", "opccpooppcco", "oppppooppppo", "oaaaaooaaaao", ".oooooooooo.", "............"],
    { o: OUT, a: "#6d2f9e", p: "#fff8e7", c: "#8b6a9e" }),
  fortuna: sprite(["....oooo....", "..oobbbboo..", ".obbaaaaaco.", ".obaaccaaco.", "obaacaaaaaco", "obaacaaaaaco", "obaacaaaaaco", "obaacaaaaaco", ".obaaccaaco.", ".obaaaaaaco.", "..ooccccoo..", "....oooo...."],
    { o: OUT, a: "#e3a81c", b: "#fff0a8", c: "#8a5a12" }),
};

const cap = rodCap();

export const ART = { rodMiddle: rodMiddle(), rodLeft: toUrl(cap), rodRight: toUrl(mirror(cap)), paper: paper(), edgeLeft: toUrl(edge()), edgeRight: toUrl(mirror(edge())), shade: shade(), cross: CROSS, alert: ALERT, scroll: SCROLL };
