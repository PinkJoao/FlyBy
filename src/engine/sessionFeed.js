// =============================================================================
// sessionFeed: as rolagens da mesa, à vista de todos
// =============================================================================
// O QUE FAZ
//   Resume um evento rolado numa linha ("Longsword, 18 to hit") para os outros aparelhos, e guarda as últimas da mesa.
//
// FUNÇÕES
//   rollOf(event): { id, label, what, total, mark } ou null, se o evento não rolou nada que se mostre.
//   readRoll(raw): uma linha recebida, conferida, ou null.
//   addRoll(feed, roll): as últimas da mesa, da mais nova para a mais velha; `gone` tira a linha.
//   Por dentro: text(v, max): um texto curto, sem quebras de linha.
//
// DECISÕES E ARMADILHAS
//   - Vai só o resultado: os bônus e os dados de cada parte ficam na ficha de quem rolou.
//   - Rolar de novo ou refazer manda a mesma linha com o mesmo id: ela troca, não repete.
// -----------------------------------------------------------------------------

const WHAT = { check: '', attack: 'to hit', damageRoll: 'damage', healRoll: 'healing', use: '', deathSave: '', concentrationCheck: '' };
const MARKS = ['critical', 'natural 1'];
const MAX = 60;

const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function rollOf(event) {
  if (!event || !Object.hasOwn(WHAT, event.kind)) return null;
  const attack = event.payload?.attack ?? null;
  const total = attack ? attack.total : event.rolls?.total;
  if (!Number.isFinite(total)) return null;
  const critical = event.kind === 'damageRoll' ? event.payload?.critical : attack ? attack.critical : event.rolls?.isCritical;
  const fumble = attack ? attack.natural === 1 : event.rolls?.isFumble;
  return { id: event.id, label: event.label, what: attack ? 'to hit' : WHAT[event.kind], total, mark: critical ? 'critical' : fumble ? 'natural 1' : null };
}

export function readRoll(raw) {
  const id = text(raw?.id, 64);
  if (!id) return null;
  if (raw.gone) return { id, gone: true };
  const label = text(raw.label, 80);
  if (!label || !Number.isFinite(raw.total)) return null;
  return { id, label, what: text(raw.what, 12), total: Math.trunc(Math.max(-999, Math.min(9999, raw.total))), mark: MARKS.includes(raw.mark) ? raw.mark : null, who: text(raw.who, 60) };
}

export function addRoll(feed, roll) {
  const at = feed.findIndex((r) => r.id === roll.id);
  if (roll.gone) return at === -1 ? feed : feed.filter((r) => r.id !== roll.id);
  return at === -1 ? [roll, ...feed].slice(0, MAX) : feed.map((r) => (r.id === roll.id ? roll : r));
}
