// =============================================================================
// sessionAsk: o que o mestre manda à ficha de um jogador
// =============================================================================
// O QUE FAZ
//   O pedido que sai do aparelho do mestre (dano, cura, PV temporários ou máximos, condição, efeito, salvaguarda, teste de perícia), a leitura dele no
//   aparelho do jogador, os eventos que ele vira no histórico DA FICHA, e o que o jogador responde.
//
// FUNÇÕES
//   newAsk(what, fields): um pedido com nome próprio (`id`).
//   readAsk(raw): o pedido recebido, campo a campo, ou null. Por dentro: readModifier(raw, spell), readEffect(raw): o efeito, só com o
//     que a ficha conhece; int(v, min, max), word(v, max): um número e um texto dentro do limite.
//   skillCode(name): o código de uma perícia pelo nome ("Perception"), ou null: só perícia se pede à ficha, ferramenta não.
//   askText(ask): "8 fire damage", "Heals 5 HP", "Prone", "Dexterity save, DC 15".
//   askEvents({ ask, state, catalog, evasion, total }): os eventos da ficha; na salvaguarda, `total` é o que o jogador rolou.
//   passed(ask, total): se a salvaguarda passou.
//   askDone(ask, events, total): o que mudou na ficha, numa linha.
//   hasAsk(doc, id), dropAsk(doc, id): se o pedido está valendo no histórico, e o histórico sem ele.
//   askNoteEvent({ player, asks }): o pedido no histórico da cena, com o que foi mandado (`payload.sent`).
//   askAnswer(ask, events, total): o que o mestre precisa saber de volta: a salvaguarda, ou o dano que mudou na ficha; senão, null.
//   answerNoteEvent({ player, text }): a resposta do jogador no histórico da cena.
//
// DECISÕES E ARMADILHAS
//   - Cada lado só escreve no próprio histórico: o pedido vira um evento da ficha, com as defesas, a Evasion e os temporários que só a
//     ficha conhece. O mestre manda o dano CHEIO.
//   - O teste de perícia não diz a CD ao jogador, e não vira evento do pedido: a rolagem já entra no histórico da ficha.
//   - O evento leva `sid`, o id do pedido: é o que impede o mesmo pedido de valer duas vezes (a página pode fechar entre gravar e
//     confirmar) e o que o Undo procura.
//   - Voltar atrás TIRA o evento do histórico em vez de criar um contrário: o estado é a soma dos eventos, então o que veio depois
//     continua valendo e a conta fecha.
//   - Um efeito vindo de fora passa por uma lista de campos: nada além do que a ficha sabe aplicar entra nela.
// -----------------------------------------------------------------------------

import { conditionEvent, conditionId, conditionName, DAMAGE_TYPES, makeModifier, modifierEvent, sourceModifier } from './playEffects';
import { ABILITY_NAME } from './playChecks';
import { healEvent, hurtEvent, maxHpEvent, tempHpEvent } from './playHealth';
import { makeEvent } from './playState';
import { withRounds } from './playCombat';
import { SKILL_NAME } from './proficiency';
import { makeId } from '../schema/character';

const TRAIT = { immune: 'immune', resist: 'resistant', vulnerable: 'vulnerable', 'resist+vulnerable': 'resistant and vulnerable' };
const FORMULA = /^[-+\d a-zA-Z@.*/()]{1,80}$/;
const TARGET = /^[a-zA-Z]+(:[a-zA-Z ]+)?$/;

/** Um inteiro entre `min` e `max`, ou null. */
const int = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : null);
/** Um texto de até `max` letras. */
const word = (v, max = 60) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** O código de uma perícia pelo nome dela, ou null. */
export const skillCode = (name) => Object.keys(SKILL_NAME).find((k) => SKILL_NAME[k] === name) ?? null;

/** Um pedido novo. */
export function newAsk(what, fields = {}) {
  return { id: makeId(), what, ...fields };
}

/** Uma linha de efeito que a ficha sabe aplicar, ou null. */
function readEffect(raw) {
  const targets = (Array.isArray(raw?.targets) ? raw.targets : []).filter((t) => typeof t === 'string' && TARGET.test(t)).slice(0, 12);
  if (!targets.length) return null;
  const formula = raw.formula == null ? null : String(raw.formula);
  return {
    targets,
    ...(formula && FORMULA.test(formula) ? { formula } : {}),
    ...(raw.mode === 'advantage' || raw.mode === 'disadvantage' ? { mode: raw.mode } : {}),
    ...(raw.optional ? { optional: true } : {}),
    ...(word(raw.label) ? { label: word(raw.label) } : {}),
  };
}

/** Um efeito mandado pelo mestre, ou null: o da magia sai do registro deste aparelho. */
function readModifier(raw, spell) {
  const known = spell ? sourceModifier(word(spell)) : null;
  if (known) return known;
  const label = word(raw?.label);
  if (!label) return null;
  const resist = (Array.isArray(raw.resist) ? raw.resist : []).filter((t) => DAMAGE_TYPES.includes(t));
  const ac = int(raw.ac, -20, 20);
  return {
    label,
    source: 'spell',
    duration: 'manual',
    effects: (Array.isArray(raw.effects) ? raw.effects : []).slice(0, 12).map(readEffect).filter(Boolean),
    ...(resist.length ? { resist } : {}),
    ...(ac ? { ac } : {}),
    notes: (Array.isArray(raw.notes) ? raw.notes : []).map((n) => word(n, 200)).filter(Boolean).slice(0, 6),
  };
}

/** O pedido recebido, ou null. */
export function readAsk(raw) {
  const id = word(raw?.id, 64);
  if (!id) return null;
  const base = { id, what: raw.what, from: word(raw.from) };
  const amount = int(raw.amount, 1, 9999);
  const type = DAMAGE_TYPES.includes(raw.type) ? raw.type : '';
  const condition = conditionId(word(raw.condition, 40));
  switch (raw.what) {
    case 'damage':
      return amount ? { ...base, amount, type, save: ['saved', 'failed'].includes(raw.save) ? raw.save : null, max: !!raw.max } : null;
    case 'heal':
    case 'temp':
    case 'max':
      return amount ? { ...base, amount } : null;
    case 'condition':
      return condition ? { ...base, condition, level: int(raw.level, 0, 6) ?? 1 } : null;
    case 'effect': {
      const modifier = readModifier(raw.modifier, raw.spell);
      const rounds = int(raw.modifier?.rounds, 1, 14400);
      return modifier && { ...base, modifier, rounds };
    }
    case 'save': {
      const dc = int(raw.dc, 1, 40);
      if (!dc || !Object.hasOwn(ABILITY_NAME, raw.ability)) return null;
      const marks = (Array.isArray(raw.marks) ? raw.marks : []).slice(0, 4).map((c) => conditionId(word(c, 40))).filter(Boolean);
      return { ...base, ability: raw.ability, dc, onSave: raw.onSave === 'none' ? 'none' : 'half', ...(amount ? { amount, type } : {}), ...(marks.length ? { marks } : {}) };
    }
    case 'check': {
      const skill = skillCode(raw.skill);
      return skill && { ...base, skill: SKILL_NAME[skill], mode: ['advantage', 'disadvantage'].includes(raw.mode) ? raw.mode : 'normal' };
    }
    default:
      return null;
  }
}

/** O pedido em poucas palavras. */
export function askText(ask) {
  switch (ask.what) {
    case 'damage': return `${ask.amount} ${ask.type ? `${ask.type} ` : ''}damage${ask.save === 'saved' ? ', saved for half' : ''}`;
    case 'heal': return `Heals ${ask.amount} HP`;
    case 'temp': return `${ask.amount} temporary HP`;
    case 'max': return `+${ask.amount} maximum HP`;
    case 'condition': return ask.level > 0 ? `${conditionName(ask.condition)}${ask.level > 1 ? ` ${ask.level}` : ''}` : `${conditionName(ask.condition)} ends`;
    case 'effect': return ask.modifier.label;
    case 'check': return `${ask.skill} check`;
    default: return `${ABILITY_NAME[ask.ability]} save, DC ${ask.dc}`;
  }
}

/** Se a salvaguarda passou. */
export const passed = (ask, total) => total >= ask.dc;

/** Os eventos da ficha para um pedido. */
export function askEvents({ ask, state, catalog, evasion = false, total = null, now = new Date() }) {
  const label = ask.from ? `From ${ask.from}` : 'From the DM';
  const mark = (e) => ({ ...e, payload: { ...e.payload, sid: ask.id, from: ask.from || 'the DM' } });
  const { amount, type } = ask;
  switch (ask.what) {
    case 'damage': return [mark(hurtEvent({ state, catalog, amount, type, save: ask.save, affectMax: ask.max, label, now }))];
    case 'heal': return [mark(healEvent({ state, catalog, amount, label, now }))];
    case 'temp': return [mark(tempHpEvent({ state, catalog, amount, now }))];
    case 'max': return [mark(maxHpEvent({ state, catalog, amount, now }))];
    case 'condition': return [mark(conditionEvent({ state, id: ask.condition, level: ask.level, now }))];
    case 'effect': return [mark(modifierEvent({ modifier: withRounds(makeModifier(ask.modifier), state, ask.rounds), now }))];
    case 'check': return [];
    default: {
      const saved = passed(ask, total);
      const marks = saved ? [] : (ask.marks ?? []).map((id) => mark(conditionEvent({ state, id, level: 1, now })));
      if (!amount || (saved && ask.onSave === 'none')) return marks;
      return [mark(hurtEvent({ state, catalog, amount, type, save: saved ? 'saved' : 'failed', evasion: evasion && ask.ability === 'dex' && ask.onSave === 'half', label, now })), ...marks];
    }
  }
}

/** O que mudou na ficha, numa linha. */
export function askDone(ask, events, total = null) {
  const hurt = events.find((e) => e.kind === 'damage')?.payload;
  const heal = events.find((e) => e.kind === 'heal')?.payload;
  const parts = [];
  if (ask.what === 'save') parts.push(`${total} against DC ${ask.dc}: ${passed(ask, total) ? 'saved' : 'failed'}`);
  if (hurt) parts.push(`${hurt.taken} damage taken${hurt.trait ? ` (${TRAIT[hurt.trait] ?? hurt.trait})` : ''}`);
  const marks = events.filter((e) => e.kind === 'condition').length ? (ask.marks ?? []).map(conditionName) : [];
  if (marks.length) parts.push(marks.join(', '));
  if (heal) parts.push(`${heal.from} to ${heal.to} HP`);
  return parts.join('. ');
}

/** O que o mestre precisa saber de volta, ou null. */
export function askAnswer(ask, events, total = null) {
  const hurt = events.find((e) => e.kind === 'damage')?.payload;
  if (ask.what === 'check') return `${askText(ask)}, ${total}`;
  if (ask.what === 'save') return `${ABILITY_NAME[ask.ability]} save, ${askDone(ask, events, total)}`;
  return hurt && ask.save !== 'saved' && hurt.taken !== ask.amount ? `${askText(ask)}, ${askDone(ask, events)}` : null;
}

/** Se o pedido está valendo no histórico da ficha. */
export const hasAsk = (doc, id) => doc.events.slice(0, doc.cursor).some((e) => e.payload?.sid === id);

/** O histórico da ficha sem o que o pedido fez. */
export function dropAsk(doc, id) {
  const live = doc.events.slice(0, doc.cursor).filter((e) => e.payload?.sid !== id);
  if (live.length === doc.cursor) return null;
  const events = [...live, ...doc.events.slice(doc.cursor).filter((e) => e.payload?.sid !== id)];
  return { doc: { ...doc, events, cursor: live.length } };
}

/** O pedido no histórico da cena. */
export function askNoteEvent({ player, asks, now = new Date() }) {
  return makeEvent('note', {
    label: `${player.name}: ${asks.map(askText).join(', ')}`,
    payload: { lines: ['Sent to their sheet'], player: player.name, playerId: player.id, sent: asks.map((ask) => ({ to: player.characterId, ask })) },
  }, now);
}

/** A resposta de um jogador no histórico da cena. */
export function answerNoteEvent({ player, text, now = new Date() }) {
  return makeEvent('note', { label: `${player.name}: ${text}`, payload: { lines: ['From their sheet'], player: player.name, playerId: player.id } }, now);
}
