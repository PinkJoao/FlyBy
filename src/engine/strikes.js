// =============================================================================
// strikes: os golpes dos monstros que esperam o mestre (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Tira do histórico da cena os ataques, os danos e as salvaguardas que um monstro rolou contra alguém e que ainda não foram aplicados, no
//   mesmo formato do que chega da ficha de um jogador (engine/sessionAct): um cartão só sabe mostrar os dois.
//
// FUNÇÕES
//   attackOutcome(rolls, ac): 'crit', 'miss' ou 'hit' de um d20 contra uma CA; null sem saber a CA. outcomeLine(name, ac, outcome, cover): a linha no histórico.
//   strikeOutcome(act, ac): o mesmo para um golpe com alvo, com a cobertura, o que o mestre já decidiu e o crítico de perto (engine/situation).
//   strikeAct(event): a ação de um evento da cena, ou null.
//   strikesOf(doc, { ids, ruled, closed }): os golpes à espera, [{ member, act }]. `ids`: os eventos que nasceram com alvo nesta tela; `ruled`: o
//     que o mestre decidiu por ataque; `closed`: os já tratados.
//   conditionsIn(action): as condições que o texto de uma ação cita. startsFire(action): se ela põe fogo numa criatura (o objeto solto não conta).
//   riderOf(action, self): a salvaguarda que o acerto pede e o que a falha deixa; `self` é o nome do monstro.
//   sureDamage(damage): o dano que todo acerto dá (o que o texto condiciona vem de conditionalDamage, em engine/creature). damageText(damage): o
//     rótulo do botão, com o condicionado entre parênteses.
//   traitEdges(stats, view): a vantagem de ataque que um traço dá por ferimento: a do próprio Bloodied e a contra quem não está inteiro.
//   readStruck(raw): a mensagem de um ataque num jogador ligado, conferida na chegada.
//   hostileFirst(targets, side): os alvos com os do outro lado primeiro.
//
// DECISÕES E ARMADILHAS
//   - Saem do histórico de propósito: desfazer e refazer os trazem e levam sem mais nada.
//   - Só contam os eventos de `ids`: depois de recarregar, um ataque antigo não volta a pedir o dano.
//   - O dano diz de qual ataque é (`payload.of`): num Multiattack três ataques têm a mesma chave.
//   - A salvaguarda que acompanha um ATAQUE não corta o dano dele: vai depois dele, no mesmo Apply (riderOf), ligada no cartão.
//   - O dano condicionado entrava em todo acerto (o Gore do Giant Boar rolava 4d6 sem investida): agora o mestre o liga.
//   - Uma condição citada muitas vezes tem um "se": o cartão a oferece desligada.
// -----------------------------------------------------------------------------

import { CONDITIONS, DAMAGE_TYPES } from './playEffects';
import { coverBonus, coverText, landed } from './situation';
import { plainText } from './playFeatures';
import { damageLines } from './sessionAct';
import { endsOnDamage, readTime } from './until';

/** O resultado de um d20 contra uma CA. */
export function attackOutcome(rolls, ac) {
  if (rolls?.isCritical) return 'crit';
  if (rolls?.isFumble) return 'miss';
  if (ac == null || !Number.isFinite(rolls?.total)) return null;
  return rolls.total >= ac ? 'hit' : 'miss';
}

/** O resultado de um golpe contra um alvo, com a cobertura, o que o mestre já decidiu e o crítico de perto. */
export function strikeOutcome({ total, critical, fumble, near, cover, ruled }, ac) {
  return landed(ruled ?? attackOutcome({ total, isCritical: critical, isFumble: fumble }, ac == null ? null : ac + coverBonus(cover)), near);
}

/** O ataque contra alguém, no histórico. */
export function outcomeLine(name, ac, outcome, cover = null) {
  const word = { hit: 'hits', miss: 'misses', crit: 'critical hit' }[outcome];
  return `Against ${name}${ac != null ? `, AC ${ac}${coverBonus(cover) ? ` +${coverBonus(cover)} ${coverText(cover)}` : ''}` : ''}${word ? `: ${word}` : ''}`;
}

/** A ação de um evento, ou null. */
export function strikeAct(event) {
  const p = event?.payload ?? {};
  if (!p.aims?.length || !p.attackKey) return null;
  const base = { id: event.id, key: p.attackKey, mode: p.mode ?? null, name: p.name ?? event.label, targets: p.aims, economy: null, lines: [], save: null, total: null, critical: false, fumble: false };
  if (event.kind === 'attack') return { ...base, kind: 'attack', total: event.rolls.total, critical: !!event.rolls.isCritical, fumble: !!event.rolls.isFumble, near: !!p.near, cover: p.cover ?? null };
  if (event.kind === 'damageRoll') return { ...base, kind: 'damage', lines: damageLines(event), critical: !!p.critical, save: p.of ? null : p.dcSave ?? null };
  if ((event.kind === 'use' || event.kind === 'cast') && p.dcSave) return { ...base, kind: 'cast', save: { ...p.dcSave, onSave: 'none' } };
  return null;
}

/** Os golpes à espera do mestre. */
export function strikesOf(doc, { ids = [], ruled = {}, closed = [] } = {}) {
  let out = [];
  for (const e of (doc?.events ?? []).slice(0, doc?.cursor ?? 0)) {
    if (e.payload?.strike) out = out.filter((s) => s.act.id !== e.payload.strike);
    if (!ids.includes(e.id)) continue;
    const act = strikeAct(e);
    if (!act) continue;
    const at = e.payload.of ? out.findIndex((s) => s.act.id === e.payload.of) : -1;
    if (at === -1) out.push({ member: e.payload.member, act });
    else out[at] = { ...out[at], act: { ...act, hit: out[at].act } };
  }
  const rule = (act) => (act && ruled[act.id] ? { ...act, ruled: ruled[act.id] } : act);
  return out.filter((s) => !closed.includes(s.act.id)).map((s) => ({ ...s, act: s.act.hit ? { ...s.act, hit: rule(s.act.hit) } : rule(s.act) }));
}

const NAMES = Object.values(CONDITIONS).map((c) => c.name);

/** As condições que o texto de uma ação cita. */
export function conditionsIn(action) {
  const text = JSON.stringify(action?.text ?? []);
  return NAMES.filter((n) => new RegExp(`[{]@condition ${n}[|}]|\\b${n}\\b condition`, 'i').test(text));
}

/** Se a ação põe fogo numa criatura: o texto que só fala de um objeto solto não conta. */
export const startsFire = (action) => JSON.stringify(action?.text ?? []).split(/\.\s/).some((s) => /start(s|ing)? [{]@hazard burning/i.test(s) && !/if the target is a flammable object|and flammable objects/i.test(s));

/** A salvaguarda que o acerto pede (a garra do ghoul), com as condições e o prazo dela, ou null. */
export function riderOf(action, self = '') {
  const conditions = conditionsIn(action);
  if (!action?.attack || !action.save?.dc || !conditions.length) return null;
  const text = JSON.stringify(action.text ?? []);
  return { name: conditions.join(' and '), ability: action.save.ability.slice(0, 3).toLowerCase(), dc: action.save.dc, conditions, time: readTime(text, [self]), endsOnDamage: endsOnDamage(text) };
}

/** O dano que todo acerto dá. */
export const sureDamage = (damage) => (damage ?? []).filter((d) => !d.condition);

/** "2d6 + 3 piercing (+ 2d6 piercing)"; "2d4 piercing (or 1d4 piercing)". */
export function damageText(damage) {
  const one = (d) => `${d.formula}${d.type ? ` ${d.type}` : ''}`;
  const extra = (damage ?? []).filter((d) => d.condition).map((d) => `${d.instead ? 'or' : '+'} ${one(d)}`);
  return `${sureDamage(damage).map(one).join(' + ')}${extra.length ? ` (${extra.join(' ')})` : ''}`;
}

/** A vantagem de ataque que os traços da criatura dão por ferimento, dela ou do alvo. */
export function traitEdges(stats, view) {
  const out = [];
  for (const t of stats?.traits ?? []) {
    const text = plainText(t.entries ?? t.text ?? []);
    if (!/advantage on (?:melee )?attack rolls?/i.test(text)) continue;
    const target = /any creature that (?:doesn['\u2019]t have all|is missing any)/i.test(text);
    if (!target && !/\bbloodied\b/i.test(text)) continue;
    out.push({
      id: `trait:${t.name}`, label: t.name, source: t.name, adv: 1, ...(target ? { wounded: true } : {}),
      note: target ? 'The target is missing Hit Points' : `While Bloodied${/advantage on melee/i.test(text) ? ', melee attacks' : ''}`,
      defaultOn: !target && view?.current > 0 && view.current * 2 <= view.max,
    });
  }
  return out;
}

/** Quem está do outro lado primeiro. */
export function hostileFirst(targets, side) {
  const rank = (t) => (t.side && t.side !== side ? 0 : t.side ? 2 : 1);
  return [...targets].sort((a, b) => rank(a) - rank(b));
}

/** O ataque que um jogador ligado levou, conferido na chegada, ou null. */
export function readStruck(raw) {
  const word = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const int = (v) => (Number.isFinite(v) ? Math.min(9999, Math.max(-99, Math.trunc(v))) : null);
  const id = word(raw?.id, 64);
  if (!id || !word(raw.name, 60) || !['hit', 'crit', 'miss'].includes(raw.outcome)) return null;
  return { id, key: word(raw.key, 200), name: word(raw.name, 60), attack: word(raw.attack, 60), total: int(raw.total), ac: int(raw.ac), outcome: raw.outcome, types: (Array.isArray(raw.types) ? raw.types : []).filter((t) => DAMAGE_TYPES.includes(t)), reach: ['melee', 'ranged'].includes(raw.reach) ? raw.reach : null };
}
