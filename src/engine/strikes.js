// =============================================================================
// strikes: os golpes dos monstros que esperam o mestre (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Tira do histórico da cena os ataques, os danos e as salvaguardas que um monstro rolou contra alguém e que ainda não foram aplicados, no
//   mesmo formato do que chega da ficha de um jogador (engine/sessionAct): um cartão só sabe mostrar os dois.
//
// FUNÇÕES
//   attackOutcome(rolls, ac): 'crit', 'miss' ou 'hit' de um d20 contra uma CA; null sem saber a CA. outcomeLine(name, ac, outcome): a linha no histórico.
//   strikeAct(event): a ação de um evento da cena, ou null.
//   strikesOf(doc, { ids, ruled, closed }): os golpes à espera, [{ member, act }]. `ids`: os eventos que nasceram com alvo nesta tela; `ruled`: o
//     que o mestre decidiu por ataque; `closed`: os já tratados.
//   conditionsIn(action): as condições que o texto de uma ação cita.
//   sureDamage(damage), damageExtras(damage): o dano que todo acerto dá, e o que o texto condiciona ("If the boar moved 20+ feet"), como
//     efeitos desligados da janela de rolar. damageText(damage): o rótulo do botão, com o condicionado entre parênteses.
//   traitEdges(stats, view): a vantagem de ataque que um traço dá por ferimento: a do próprio Bloodied e a contra quem não está inteiro.
//   readStruck(raw): a mensagem de um ataque num jogador ligado, conferida na chegada.
//   hostileFirst(targets, side): os alvos com os do outro lado primeiro.
//
// DECISÕES E ARMADILHAS
//   - Saem do histórico de propósito: desfazer e refazer os trazem e levam sem mais nada.
//   - Só contam os eventos de `ids`: depois de recarregar, um ataque antigo não volta a pedir o dano.
//   - O dano diz de qual ataque é (`payload.of`): num Multiattack três ataques têm a mesma chave.
//   - A salvaguarda que acompanha um ATAQUE não corta o dano dele: vai só como lembrete.
//   - O dano condicionado entrava em todo acerto (o Gore do Giant Boar rolava 4d6 sem investida): agora o mestre o liga.
//   - Uma condição citada muitas vezes tem um "se": o cartão a oferece desligada.
// -----------------------------------------------------------------------------

import { CONDITIONS } from './playEffects';
import { plainText } from './playFeatures';
import { damageLines } from './sessionAct';

/** O resultado de um d20 contra uma CA. */
export function attackOutcome(rolls, ac) {
  if (rolls?.isCritical) return 'crit';
  if (rolls?.isFumble) return 'miss';
  if (ac == null || !Number.isFinite(rolls?.total)) return null;
  return rolls.total >= ac ? 'hit' : 'miss';
}

/** O ataque contra alguém, no histórico. */
export function outcomeLine(name, ac, outcome) {
  const word = { hit: 'hits', miss: 'misses', crit: 'critical hit' }[outcome];
  return `Against ${name}${ac != null ? `, AC ${ac}` : ''}${word ? `: ${word}` : ''}`;
}

/** A ação de um evento, ou null. */
export function strikeAct(event) {
  const p = event?.payload ?? {};
  if (!p.aims?.length || !p.attackKey) return null;
  const base = { id: event.id, key: p.attackKey, name: p.name ?? event.label, targets: p.aims, economy: null, lines: [], save: null, total: null, critical: false, fumble: false };
  if (event.kind === 'attack') return { ...base, kind: 'attack', total: event.rolls.total, critical: !!event.rolls.isCritical, fumble: !!event.rolls.isFumble };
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

/** O dano que todo acerto dá. */
export const sureDamage = (damage) => (damage ?? []).filter((d) => !d.condition);

/** O dano que o texto condiciona, desligado até o mestre dizer que vale. */
export function damageExtras(damage) {
  return (damage ?? []).filter((d) => d.condition && d.formula).map((d, i) => ({
    id: `extra:${i}`,
    label: `Extra ${d.formula}${d.type ? ` ${d.type}` : ''}`,
    source: 'action',
    part: { label: d.type ? `${d.type[0].toUpperCase()}${d.type.slice(1)}` : 'Damage', formula: d.formula },
    note: `${d.condition[0].toUpperCase()}${d.condition.slice(1)}`,
    defaultOn: false,
  }));
}

/** "2d6 + 3 piercing (+ 2d6 piercing)". */
export function damageText(damage) {
  const one = (d) => `${d.formula}${d.type ? ` ${d.type}` : ''}`;
  const extra = (damage ?? []).filter((d) => d.condition).map(one);
  return `${sureDamage(damage).map(one).join(' + ')}${extra.length ? ` (+ ${extra.join(' + ')})` : ''}`;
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
  return { id, key: word(raw.key, 200), name: word(raw.name, 60), attack: word(raw.attack, 60), total: int(raw.total), ac: int(raw.ac), outcome: raw.outcome };
}
