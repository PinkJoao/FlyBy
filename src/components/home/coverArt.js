// =============================================================================
// coverArt: a paisagem de uma campanha sem capa, tirada do nome dela
// =============================================================================
// O QUE FAZ
//   Do nome sai sempre a mesma paisagem: o lugar (uma palavra do nome escolhe: "marsh" o mar, "ashes" as dunas, "king" as torres), a
//   hora do dia, o sol ou a lua e três camadas de relevo (DDL-0480).
//
// FUNÇÕES
//   landscapeOf(name, hue): { kind, sky, orb, stars, layers }, com os caminhos prontos numa tela de W x H; com `hue`, a noite nas cores
//     desse matiz (o fundo do retrato na ficha, DDL-0484).
//   nightOf(hue): as cores de uma noite nesse matiz.
//   seedOf(text), dice(seed): o número do nome e o sorteio que ele dá, sempre igual.
//   r1(n): uma casa decimal, para o caminho ficar curto.
//   ridge(roll, base, height, steps): um relevo de morros. peaks(...): de picos. wood(...): de pinheiros. towers(...): de torres.
//
// DECISÕES E ARMADILHAS
//   - Um desenho, não uma imagem: sem rede, sem licença, e pesa nada.
//   - As cores não seguem o tema: é a capa de um livro, como a capa que o mestre põe.
// -----------------------------------------------------------------------------

export const W = 320;
export const H = 150;

const PLACES = [
  ['sea', /sea|salt|marsh|coast|ship|tide|isle|island|port|river|bank|mar\b|costa|ilha|navio|rio\b/i],
  ['wood', /wood|forest|grove|green|wild|leaf|fey|floresta|mata|bosque|selva/i],
  ['dunes', /ash|fire|flame|desert|sand|sun|dragon|cinza|fogo|deserto|areia|drag/i],
  ['towers', /king|queen|castle|tower|keep|city|crown|throne|gate|rei\b|rainha|castelo|torre|cidade|coroa/i],
];
const KINDS = ['peaks', 'sea', 'wood', 'dunes', 'towers'];
const HOURS = [
  { top: '#1a1740', low: '#6b4a8f', far: '#3d3468', mid: '#28224d', near: '#151230', orb: '#f4ecd2', night: true },
  { top: '#10263f', low: '#3f7f94', far: '#2a5a70', mid: '#183f54', near: '#0c2434', orb: '#e6f3f1', night: true },
  { top: '#4a2350', low: '#f0935a', far: '#8f4a63', mid: '#5d2f4d', near: '#331a33', orb: '#ffe3a6', night: false },
  { top: '#2e5a78', low: '#f2d49a', far: '#7a9394', mid: '#45686f', near: '#253f45', orb: '#fff2c9', night: false },
  { top: '#3a1a2c', low: '#c94f3d', far: '#7d3038', mid: '#4f1f2b', near: '#29101b', orb: '#ffc98a', night: false },
];

/** O número de um texto. */
export function seedOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

/** Um sorteio que o número decide: sempre a mesma sequência, de 0 a 1. */
export function dice(seed) {
  let s = seed || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;

/** Morros suaves. */
function ridge(roll, base, height, steps) {
  let d = `M0 ${H}V${r1(base - roll() * height)}`;
  const wide = W / steps;
  for (let i = 0; i < steps; i += 1) d += `q${r1(wide / 2)} ${r1((roll() - 0.62) * height * 1.4)} ${r1(wide)} ${r1((roll() - 0.5) * height * 0.5)}`;
  return `${d}V${H}z`;
}

/** Picos. */
function peaks(roll, base, height, steps) {
  let d = `M0 ${H}V${base}`;
  const wide = W / steps;
  for (let i = 0; i < steps; i += 1) {
    const x = i * wide;
    d += `L${r1(x + wide * (0.35 + roll() * 0.3))} ${r1(base - height * (0.45 + roll() * 0.55))}L${r1(x + wide)} ${r1(base - roll() * height * 0.25)}`;
  }
  return `${d}V${H}z`;
}

/** Pinheiros. */
function wood(roll, base, height) {
  let d = `M0 ${H}V${base}`;
  for (let x = 0; x < W; ) {
    const w = 9 + roll() * 9;
    const top = base - height * (0.5 + roll() * 0.5);
    const step = (base - top) / 3;
    d += `L${r1(x + w * 0.24)} ${r1(top + step * 1.5)}h${r1(w * 0.1)}L${r1(x + w / 2)} ${r1(top)}L${r1(x + w * 0.66)} ${r1(top + step * 1.5)}h${r1(w * 0.1)}L${r1(x + w)} ${base}`;
    x += w;
  }
  return `${d}V${H}z`;
}

/** Uma cidade de torres. */
function towers(roll, base, height) {
  let d = `M0 ${H}V${base}`;
  for (let x = 0; x < W; ) {
    const w = 12 + roll() * 20;
    const top = base - height * (0.25 + roll() * 0.75);
    if (roll() > 0.55) d += `H${r1(x)}V${r1(top)}l${r1(w / 2)} ${r1(-w * 0.9)}l${r1(w / 2)} ${r1(w * 0.9)}V${base}`;
    else d += `H${r1(x)}V${r1(top)}h${r1(w * 0.2)}v4h${r1(w * 0.2)}v-4h${r1(w * 0.2)}v4h${r1(w * 0.2)}v-4h${r1(w * 0.2)}V${base}`;
    x += w + 3 + roll() * 16;
  }
  return `${d}H${W}V${H}z`;
}

/** As cores de uma noite num matiz. */
const nightOf = (h) => ({
  top: `hsl(${h} 46% 13%)`, low: `hsl(${h} 44% 40%)`, far: `hsl(${h} 34% 29%)`, mid: `hsl(${h} 38% 20%)`, near: `hsl(${h} 42% 12%)`, orb: `hsl(${h} 70% 91%)`, night: true,
});

/** A paisagem de um nome. */
export function landscapeOf(name, hue = null) {
  const seed = seedOf(name);
  const roll = dice(seed);
  const kind = PLACES.find(([, words]) => words.test(name))?.[0] ?? KINDS[Math.floor(roll() * KINDS.length)];
  const hour = hue != null ? nightOf(hue) : kind === 'dunes' ? HOURS[2 + Math.floor(roll() * 3)] : HOURS[Math.floor(roll() * HOURS.length)];
  const far = { peaks, sea: ridge, wood: peaks, dunes: ridge, towers: ridge }[kind];
  const mid = { peaks, sea: null, wood, dunes: ridge, towers }[kind];
  const near = { peaks: wood, sea: ridge, wood, dunes: ridge, towers: ridge }[kind];
  const layers = [{ d: far(roll, 96, 46, 4), fill: hour.far }];
  if (mid) layers.push({ d: mid(roll, 118, kind === 'towers' ? 58 : 40, 3), fill: hour.mid });
  else layers.push({ d: `M0 104H${W}V${H}H0z`, fill: hour.mid, sea: true });
  layers.push({ d: near(roll, 138, 26, 3), fill: hour.near });
  const stars = hour.night ? Array.from({ length: 18 }, () => ({ x: r1(roll() * W), y: r1(roll() * 66), r: r1(0.4 + roll() * 0.8) })) : [];
  return { kind, sky: [hour.top, hour.low], orb: { x: r1(60 + roll() * 200), y: r1(26 + roll() * 30), r: r1(11 + roll() * 9), fill: hour.orb, moon: hour.night }, stars, layers };
}
