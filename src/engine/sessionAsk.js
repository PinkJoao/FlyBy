// =============================================================================
// sessionAsk: o que o mestre manda à ficha de um jogador
// =============================================================================
// O QUE FAZ
//   O pedido que sai do aparelho do mestre, ou do de outro jogador (engine/gifts): dano, cura, PV temporários ou máximos, condição, efeito,
//   salvaguarda, teste de perícia, a volta da morte, uma forma, um item, a Heroic Inspiration e o fim do que alguém tinha dado. A leitura dele no
//   aparelho do jogador, os eventos que ele vira no histórico DA FICHA, e o que o jogador responde.
//
// FUNÇÕES
//   newAsk(what, fields): um pedido com nome próprio (`id`).
//   needsOk(ask): só vale com o sim de quem o recebe, mesmo quando a ficha aplica o resto sozinha: mudar de forma.
//   immuneTo(condition, { state, catalog }): o que deixa a ficha imune a uma condição (Aura of Courage, Mind Blank), ou null.
//   readAsk(raw): o pedido recebido, campo a campo, ou null. Por dentro: readModifier(raw, spell, ctx), readEffect(raw), readMark(raw): o efeito, só com o
//     que a ficha conhece, com a escolha e o círculo de quem lançou (readCtx); readItem(raw): o item, sem o lugar dele na ficha de quem deu; timed(raw): o prazo (`until`) de um pedido, conferido; int(v, min, max), word(v, max): um número e um texto dentro do limite.
//   damageFields(damage): os tipos de um golpe como UM pedido (`amount` é o total, `parts` os tipos quando são mais de um); damageText(ask): "14 slashing + 1 poison
//     damage"; readParts(raw): por dentro, os tipos recebidos.
//   skillCode(name): o código de uma perícia pelo nome ("Perception"), ou null: só perícia se pede à ficha, ferramenta não.
//   askText(ask): "8 fire damage", "Heals 5 HP", "Prone", "Dexterity save, DC 15".
//   askEvents({ ask, state, catalog, evasion, total }): os eventos da ficha; na salvaguarda, `total` é o que o jogador rolou.
//   passed(ask, total): se a salvaguarda passou.
//   askDone(ask, events, total): o que mudou na ficha, numa linha.
//   endEvent(ask, state): o fim do que esses pedidos deixaram na ficha. hasAsk(doc, id), dropAsk(doc, id): se o pedido está valendo no
//     histórico, e o histórico sem ele, com o que ele tirou (`dropped`).
//   askNoteEvent({ player, asks }): o pedido no histórico da cena, com o que foi mandado (`payload.sent`).
//   askAnswer(ask, events, total): o que o mestre precisa saber de volta: a salvaguarda, ou o dano que mudou na ficha; senão, null.
//   answerNoteEvent({ player, text }): a resposta do jogador no histórico da cena.
//
// DECISÕES E ARMADILHAS
//   - Cada lado só escreve no próprio histórico: o pedido vira um evento da ficha, com as defesas, a Evasion e os temporários que só a
//     ficha conhece. O mestre manda o dano CHEIO.
//   - `crit` é um acerto crítico: em quem está a 0 PV vale duas falhas contra a morte.
//   - Um golpe de dois tipos é um pedido só: em dois, a ficha mostrava dois cartões e pedia duas salvaguardas de concentração. Uma
//     versão antiga ignora `parts` e aplica o total sem tipo.
//   - O teste de perícia não diz a CD ao jogador, e não vira evento do pedido: a rolagem já entra no histórico da ficha.
//   - O evento leva `sid`, o id do pedido: é o que impede o mesmo pedido de valer duas vezes (a página pode fechar entre gravar e
//     confirmar) e o que o Undo procura.
//   - Voltar atrás TIRA o evento do histórico em vez de criar um contrário: o estado é a soma dos eventos, então o que veio depois
//     continua valendo e a conta fecha.
//   - O efeito e a forma levam o id do pedido (`id`, `gift`): é por ele que o fim, que vem de quem os deu, os acha.
//   - O pedido `ally` é o que a cena fez a um invocado da ficha (engine/allies): já vem com as defesas contadas, e vira o evento do cartão dele.
//   - Quem é imune à condição não a recebe: o evento diz por quê, e o mestre fica sabendo.
//   - Um efeito vindo de fora passa por uma lista de campos: nada além do que a ficha sabe aplicar entra nela.
// -----------------------------------------------------------------------------

import { conditionEvent, conditionId, conditionName, conditionWards, DAMAGE_TYPES, makeModifier, modifierEvent, sourceModifier, spellEffectChoice } from './playEffects';
import { ABILITY_NAME } from './playChecks';
import { healEvent, hurtEvent, maxHpEvent, reviveEvent, stableEvent, tempHpEvent } from './playHealth';
import { revertOps, transformOps, transformRuleOf } from './playForms';
import { allyEvent, allyText } from './allies';
import { makeEvent } from './playState';
import { withRounds } from './playCombat';
import { readUntil } from './until';
import { SKILL_NAME } from './proficiency';
import { isTool } from './toolSkills';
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

/** Só vale com o sim de quem recebe? */
export const needsOk = (ask) => ask.what === 'form';

/** O que deixa a ficha imune a esta condição, ou null. */
export const immuneTo = (condition, { state, catalog }) => conditionWards(state, catalog).find((w) => w.ids.includes(condition))?.by ?? null;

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
    ...(raw.onMark ? { onMark: true } : {}),
    ...(word(raw.note) ? { note: word(raw.note) } : {}),
    ...(word(raw.label) ? { label: word(raw.label) } : {}),
  };
}

/** O que quem lançou a magia escolheu, conferido. */
function readCtx(raw, name) {
  const choice = spellEffectChoice({ name })?.options.find((o) => o.value === raw?.choice)?.value ?? null;
  return { choice, level: int(raw?.level, 0, 9) ?? undefined, origin: { abilityMod: int(raw?.mod, -5, 10) ?? 0 } };
}

/** O alvo de que o efeito fala, ou null. */
function readMark(raw) {
  const key = word(raw?.key, 160);
  return key && word(raw.name) ? { key, name: word(raw.name) } : null;
}

/** Um item que alguém deu, ou null. */
function readItem(raw) {
  if (!raw || typeof raw !== 'object' || !word(raw.itemId, 120) || JSON.stringify(raw).length > 20_000) return null;
  const entry = { ...raw };
  delete entry.uid;
  delete entry.container;
  return { ...entry, itemId: word(raw.itemId, 120), source: word(raw.source, 40), quantity: int(raw.quantity, 1, 9999) ?? 1, equipped: false, attuned: false };
}

/** Um efeito vindo de fora, ou null: o da magia sai do registro deste aparelho. */
function readModifier(raw, spell, ctx) {
  const known = spell ? sourceModifier(word(spell), readCtx(ctx, word(spell))) : null;
  if (known) return known;
  const label = word(raw?.label);
  if (!label) return null;
  const resist = (Array.isArray(raw.resist) ? raw.resist : []).filter((t) => DAMAGE_TYPES.includes(t));
  const ac = int(raw.ac, -20, 20);
  const mark = readMark(raw.mark);
  return {
    label,
    ...(raw.once ? { once: true } : {}),
    ...(mark ? { mark } : {}),
    source: 'spell',
    duration: 'manual',
    effects: (Array.isArray(raw.effects) ? raw.effects : []).slice(0, 12).map(readEffect).filter(Boolean),
    ...(resist.length ? { resist } : {}),
    ...(ac ? { ac } : {}),
    notes: (Array.isArray(raw.notes) ? raw.notes : []).map((n) => word(n, 200)).filter(Boolean).slice(0, 6),
  };
}

/** O prazo de um pedido, conferido. */
const timed = (raw) => {
  const until = readUntil(raw);
  return until ? { until } : {};
};

/** Os tipos de um golpe com mais de um, conferidos. */
const readParts = (raw) => {
  const parts = (Array.isArray(raw) ? raw : []).slice(0, 8).map((p) => ({ amount: int(p?.amount, 1, 9999), type: DAMAGE_TYPES.includes(p?.type) ? p.type : '' })).filter((p) => p.amount);
  return parts.length > 1 ? { parts } : {};
};

/** "14 slashing + 1 poison damage". */
export const damageText = (ask) => `${ask.parts ? ask.parts.map((p) => `${p.amount}${p.type ? ` ${p.type}` : ''}`).join(' + ') : `${ask.amount}${ask.type ? ` ${ask.type}` : ''}`} damage`;

/** O dano de um golpe como pedido: um só, com os tipos em `parts` quando são mais de um. */
export function damageFields(damage) {
  const parts = damage.filter((d) => d.amount > 0);
  if (parts.length < 2) return parts[0] ? { amount: parts[0].amount, type: parts[0].type } : {};
  return { amount: parts.reduce((n, d) => n + d.amount, 0), type: '', parts: parts.map(({ amount, type }) => ({ amount, type })) };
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
      return amount ? { ...base, amount, type, ...readParts(raw.parts), ...(raw.crit ? { crit: true } : {}), save: ['saved', 'failed'].includes(raw.save) ? raw.save : null, max: !!raw.max, ...(int(raw.fell, 1, 9999) ? { fell: int(raw.fell, 1, 9999) } : {}) } : null;
    case 'heal':
    case 'temp':
    case 'max':
      return amount ? { ...base, amount } : null;
    case 'condition':
      return condition ? { ...base, condition, level: int(raw.level, 0, 6) ?? 1, ...(int(raw.less, 1, 6) ? { less: int(raw.less, 1, 6) } : {}), ...(int(raw.more, 1, 6) ? { more: int(raw.more, 1, 6) } : {}), ...timed(raw.until) } : null;
    case 'stable':
    case 'inspire':
      return base;
    case 'revive':
      return amount ? { ...base, amount } : null;
    case 'form': {
      const beast = { name: word(raw.beast?.name, 80), source: word(raw.beast?.source, 40) };
      return transformRuleOf(word(raw.rule)) && beast.name ? { ...base, rule: word(raw.rule).toLowerCase(), beast, temp: int(raw.temp, 0, 999) ?? 0 } : null;
    }
    case 'item': {
      const entry = readItem(raw.entry);
      return entry && { ...base, entry };
    }
    case 'end': {
      const of = (Array.isArray(raw.of) ? raw.of : []).slice(0, 12).map((x) => word(x, 64)).filter(Boolean);
      return of.length ? { ...base, of, label: word(raw.label) || 'The effect' } : null;
    }
    case 'effect': {
      const modifier = readModifier(raw.modifier, raw.spell, raw.ctx);
      const rounds = int(raw.modifier?.rounds, 1, 14400);
      const spell = raw.spell && sourceModifier(word(raw.spell)) ? word(raw.spell) : null;
      const ctx = spell && { choice: word(raw.ctx?.choice, 40) || null, level: int(raw.ctx?.level, 0, 9), mod: int(raw.ctx?.mod, -5, 10) };
      return modifier && { ...base, modifier: { ...modifier, ...timed(raw.modifier?.until) }, rounds, ...(spell ? { spell, ctx } : {}) };
    }
    case 'save': {
      const dc = int(raw.dc, 1, 40);
      if (!dc || !Object.hasOwn(ABILITY_NAME, raw.ability)) return null;
      const marks = (Array.isArray(raw.marks) ? raw.marks : []).slice(0, 4).map((c) => conditionId(word(c, 40))).filter(Boolean);
      return { ...base, ...(word(raw.counter, 64) ? { counter: word(raw.counter, 64), spell: word(raw.spell) || 'The spell' } : {}), ability: raw.ability, ...(Object.hasOwn(ABILITY_NAME, raw.or ?? '') ? { or: raw.or } : {}), dc, onSave: raw.onSave === 'none' ? 'none' : 'half', ...(raw.mode === 'disadvantage' ? { mode: raw.mode } : {}), ...(amount ? { amount, type, ...readParts(raw.parts) } : {}), ...(marks.length ? { marks, ...timed(raw.until) } : {}) };
    }
    case 'check': {
      const tool = isTool(word(raw.skill)) ? word(raw.skill) : null;
      const skill = tool ?? SKILL_NAME[skillCode(raw.skill)] ?? null;
      return skill && { ...base, skill, ...(tool ? { tool } : {}), mode: ['advantage', 'disadvantage'].includes(raw.mode) ? raw.mode : 'normal' };
    }
    case 'ally': {
      const list = (v) => (Array.isArray(v) ? v : []).slice(0, 12).map((c) => word(c, 40)).filter(Boolean);
      const ally = word(raw.ally, 64);
      const at = int(raw.at, 0, 11);
      return ally && at != null ? { ...base, ally, at, name: word(raw.name) || 'Companion', damage: int(raw.damage, -9999, 9999) ?? 0, temp: int(raw.temp, -9999, 9999) ?? 0, max: int(raw.max, -9999, 9999) ?? 0, on: list(raw.on), off: list(raw.off) } : null;
    }
    default:
      return null;
  }
}

/** O pedido em poucas palavras. */
export function askText(ask) {
  switch (ask.what) {
    case 'damage': return `${damageText(ask)}${ask.save === 'saved' ? ', saved for half' : ''}${ask.fell ? `, a fall of ${ask.fell} feet` : ''}`;
    case 'heal': return `Heals ${ask.amount} HP`;
    case 'temp': return `${ask.amount} temporary HP`;
    case 'max': return `+${ask.amount} maximum HP`;
    case 'condition': return ask.more && ask.condition === 'suffocation' ? 'No air: +1 Exhaustion' : ask.more ? `+${ask.more} ${conditionName(ask.condition)}` : ask.less ? `${ask.less} level of ${conditionName(ask.condition)} ends` : ask.level > 0 ? `${conditionName(ask.condition)}${ask.level > 1 ? ` ${ask.level}` : ''}` : `${conditionName(ask.condition)} ends`;
    case 'effect': return ask.modifier.label;
    case 'stable': return 'Stable';
    case 'revive': return ask.amount > 1 ? 'Back to life' : 'Back to life with 1 HP';
    case 'inspire': return 'Heroic Inspiration';
    case 'form': return `${transformRuleOf(ask.rule).label}: ${ask.beast.name}`;
    case 'item': return `${ask.entry.quantity > 1 ? `${ask.entry.quantity} x ` : ''}${ask.entry.customName || ask.entry.itemId}`;
    case 'end': return `${ask.label} ends`;
    case 'ally': return allyText(ask);
    case 'check': return `${ask.skill} check`;
    default: return `${ABILITY_NAME[ask.ability]}${ask.or ? ` or ${ABILITY_NAME[ask.or]}` : ''} save, DC ${ask.dc}`;
  }
}

/** Se a salvaguarda passou. */
export const passed = (ask, total) => total >= ask.dc;

/** O fim do que esses pedidos deixaram na ficha, ou null se já não está lá. */
function endEvent(ask, state, now) {
  const ops = [
    ...(state.modifiers ?? []).filter((m) => ask.of.includes(m.id)).map((m) => ({ op: 'modifier', remove: m.id })),
    ...(ask.of.includes(state.form?.gift) ? revertOps(state) : []),
  ];
  return ops.length ? makeEvent('modifier', { label: `${ask.label} ended`, ops }, now) : null;
}

/** Os eventos da ficha para um pedido. */
export function askEvents({ ask, state, catalog, evasion = false, total = null, now = new Date() }) {
  const label = ask.from ? `From ${ask.from}` : 'From the DM';
  const mark = (e) => ({ ...e, payload: { from: ask.from || 'the DM', ...e.payload, sid: ask.id } });
  const { amount, type } = ask;
  const some = (e) => (e ? [mark(e)] : []);
  const put = (id, level, until = null) => {
    const by = level > 0 ? immuneTo(id, { state, catalog }) : null;
    return mark(by ? makeEvent('note', { label: `Immune to ${conditionName(id)}`, payload: { lines: [by], ward: by } }, now) : conditionEvent({ state, id, level, until, now }));
  };
  /** O nível que fica com `n` a mais do que a ficha já tem. */
  const up = (id, n) => Math.min(6, (state.conditions?.[id] ?? 0) + n);
  switch (ask.what) {
    case 'stable': return some(stableEvent({ state, catalog, now }));
    case 'revive': return some(reviveEvent({ state, catalog, amount, now }));
    case 'inspire': return state.inspiration ? [] : [mark(makeEvent('modifier', { label: 'Heroic Inspiration gained', ops: [{ op: 'inspiration', value: true }] }, now))];
    case 'item': return [mark(makeEvent('item', { label: `Got ${askText(ask)}`, ops: [{ op: 'inventory', uid: ask.id, before: null, after: { ...ask.entry, uid: ask.id } }] }, now))];
    case 'end': return some(endEvent(ask, state, now));
    case 'ally': return some(allyEvent({ ask, state, now }));
    case 'form': {
      const rule = transformRuleOf(ask.rule);
      const ops = transformOps({ state, rule, creature: ask.beast, tempHp: ask.temp }).map((o) => (o.set ? { ...o, set: { ...o.set, concentration: false, gift: ask.id } } : o));
      return [mark(makeEvent('form', { label: askText(ask), ops, payload: { form: ask.beast.name } }, now))];
    }
    case 'damage': {
      const hurt = hurtEvent({ state, catalog, amount, type, parts: ask.parts, critical: !!ask.crit, save: ask.save, affectMax: ask.max, label, now });
      return [mark(hurt), ...(ask.fell && hurt.payload.taken > 0 ? [put('prone', 1)] : [])];
    }
    case 'heal':
      if (state.death?.dead) return [mark(makeEvent('note', { label: 'Dead', payload: { lines: [NO_HEAL], ward: NO_HEAL } }, now))];
      return [mark(healEvent({ state, catalog, amount, label, now }))];
    case 'temp': return [mark(tempHpEvent({ state, catalog, amount, now }))];
    case 'max': return [mark(maxHpEvent({ state, catalog, amount, now }))];
    case 'condition': return [put(ask.condition, ask.more ? up(ask.condition, ask.more) : ask.less ? Math.max(0, (state.conditions?.[ask.condition] ?? 0) - ask.less) : ask.level, ask.until)];
    case 'effect': return [mark(modifierEvent({ modifier: withRounds({ ...makeModifier(ask.modifier), id: ask.id }, state, ask.rounds), now }))];
    case 'check': return [];
    default: {
      const saved = passed(ask, total);
      const marks = saved ? [] : (ask.marks ?? []).map((id) => put(id, id === 'exhaustion' ? up(id, 1) : 1, ask.until));
      if (!amount || (saved && ask.onSave === 'none')) return marks;
      return [mark(hurtEvent({ state, catalog, amount, type, parts: ask.parts, save: saved ? 'saved' : 'failed', evasion: evasion && ask.ability === 'dex' && ask.onSave === 'half', label, now })), ...marks];
    }
  }
}

const NO_HEAL = 'healing does nothing, only magic that returns the dead to life';

/** O que mudou na ficha, numa linha. */
export function askDone(ask, events, total = null) {
  const hurt = events.find((e) => e.kind === 'damage')?.payload;
  const heal = events.find((e) => e.kind === 'heal')?.payload;
  const parts = [];
  if (ask.what === 'save') parts.push(`${total} against DC ${ask.dc}: ${passed(ask, total) ? 'saved' : 'failed'}`);
  const met = (hurt?.parts ?? []).filter((p) => p.trait).map((p) => `${TRAIT[p.trait]} to ${p.type}`).join(', ') || (hurt?.trait ? TRAIT[hurt.trait] ?? hurt.trait : '');
  if (ask.counter && !passed(ask, total)) parts.push(`${ask.spell} fails`);
  if (hurt) parts.push(`${hurt.taken} damage taken${met ? ` (${met})` : ''}`);
  const marks = (ask.marks ?? []).map(conditionName).filter((name) => events.some((e) => e.kind === 'condition') && !events.some((e) => e.payload?.ward && e.label.endsWith(name)));
  if (marks.length) parts.push(marks.join(', '));
  for (const e of events) if (e.payload?.ward) parts.push(`${e.label} (${e.payload.ward})`);
  if (ask.what === 'inspire' && !events.length) parts.push('You already have Heroic Inspiration');
  if (heal) parts.push(`${heal.from} to ${heal.to} HP`);
  return parts.join('. ');
}

/** O que o mestre precisa saber de volta, ou null. */
export function askAnswer(ask, events, total = null) {
  const hurt = events.find((e) => e.kind === 'damage')?.payload;
  if (ask.what === 'check') return `${askText(ask)}, ${total}`;
  if (ask.what === 'save') return `${ABILITY_NAME[ask.ability]} save, ${askDone(ask, events, total)}`;
  if (events.some((e) => e.payload?.ward)) return askDone(ask, events);
  return hurt && ask.save !== 'saved' && hurt.taken !== ask.amount ? `${askText(ask)}, ${askDone(ask, events)}` : null;
}

/** Se o pedido está valendo no histórico da ficha. */
export const hasAsk = (doc, id) => doc.events.slice(0, doc.cursor).some((e) => e.payload?.sid === id);

/** O histórico da ficha sem o que o pedido fez. */
export function dropAsk(doc, id) {
  const applied = doc.events.slice(0, doc.cursor);
  const live = applied.filter((e) => e.payload?.sid !== id);
  if (live.length === doc.cursor) return null;
  const events = [...live, ...doc.events.slice(doc.cursor).filter((e) => e.payload?.sid !== id)];
  return { doc: { ...doc, events, cursor: live.length }, dropped: applied.filter((e) => e.payload?.sid === id) };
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
