// =============================================================================
// session: as mensagens da sessão conectada, puras e conferidas
// =============================================================================
// O QUE FAZ
//   O que um aparelho diz ao outro na sessão e a conferência do que chega: nomes e
//   números curtos, nunca o texto de um livro.
//
// FUNÇÕES
//   PROTOCOL: a versão das mensagens.
//   helloOf(character): a apresentação: versão, id, nome, nível e classes.
//   vitalsOf({ hp, ac, conditions, concentration, saves }): os sinais: PV, máximo, temporário, CA, condições, concentração e os seis bônus de salvaguarda;
//     `body`, o corpo para o ambiente (surroundings.bodyOf); `used`, os gastos da vez, só em combate (readUsed(raw) os confere).
//   readMessage(raw): a mensagem conferida ({ t, ... }), ou null. Do jogador: 'hello', 'vitals', 'initiative' { total, asked } e
//     'endTurn' { fight, round }. Do mestre: 'welcome', 'table' (engine/sessionTable) e 'picture', um pedaço de imagem (session/picture). 'rolled' { id, total }: o mestre rolou a salvaguarda por ele. Dos dois: 'roll' (engine/sessionFeed),
//     'face' { key, src }, um retrato pequeno (session/face; do jogador, sem `key`: o dele), 'watch' { id, by, who, ms, end, choosing, what }, um aviso aberto na tela de alguém (session/beats), e 'bye' (do mestre, com `out`: este personagem saiu da campanha).
//   readHello(raw), readVitals(raw), readTable(raw): cada uma, conferida, ou null.
//   vitalsView(vitals): { current, max, temp, down }, como a barra de PV e a lista de iniciativa leem.
//   matchPlayer(party, hello): o jogador do grupo que é este personagem, ou null.
//   describeHello(hello): "Level 5 Paladin".
//   Por dentro: keys(v): uma lista de chaves; readAura(raw), readMate(raw): a aura de um paladino e outro jogador ligado. text(v, max), int(v, lo, hi), names(v): uma lista de condições. readRow(raw): um lugar da ordem. whenOf(raw): o combate e a rodada em que foi feito.
//
// DECISÕES E ARMADILHAS
//   - O que chega vem de fora: tudo é cortado e preso a limites antes de ir para a tela, e o que não se entende é ignorado,
//     para um app mais novo não quebrar um mais velho.
//   - O que é de um combate leva `fight` (e `round`): entregue depois de uma queda, quem recebe sabe que é de outro. Um app mais velho não os
//     manda, e aí vale o combate de agora.
//   - Reconhece pelo id guardado de uma sessão anterior e, sem ele, pelo nome. Um jogador já ligado a OUTRO personagem não
//     casa pelo nome: dois "Aria" ficariam trocados.
// -----------------------------------------------------------------------------

import { readAct, readHit } from './sessionAct';
import { readStruck } from './strikes';
import { readAllies } from './allies';
import { readAsk } from './sessionAsk';
import { readRoll } from './sessionFeed';
import { readSay } from './chat';
import { isFace } from '../session/face';
import { readGuards } from './situation';
import { readBody, readPlaces } from './surroundings';
import { SKILL_ABILITY } from './proficiency';
import { classNames, totalLevel } from '../schema/character';
import { CONDITIONS, conditionName } from './playEffects';

export const PROTOCOL = 2;
const KEY = /^[\w-]{22}$/;
const MAX_ROWS = 80;
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ENDS = ['passed', 'reacted', 'undone'];
const WORDS = ['Unhurt', 'Hurt', 'Bloodied', 'Down'];

/** Um texto curto, sem quebras de linha. */
const text = (v, max = 80) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Um inteiro dentro dos limites, ou null. */
const int = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);

/** Uma lista curta de condições. */
const names = (v) => (Array.isArray(v) ? v : []).slice(0, 20).map((c) => text(c, 40)).filter(Boolean);

/** Uma lista curta de chaves. */
const keys = (v) => (Array.isArray(v) ? v : []).slice(0, 40).map((k) => text(k, 160)).filter(Boolean);

/** A apresentação de um personagem. */
export function helloOf(character) {
  return { v: PROTOCOL, id: character.id, name: character.meta?.name || 'Unnamed', level: totalLevel(character), classes: classNames(character) };
}

/** A apresentação conferida, ou null. */
export function readHello(raw) {
  const id = text(raw?.id, 64);
  const level = int(raw?.level, 1, 20);
  if (!id || level == null || !Number.isFinite(raw.v)) return null;
  return { v: raw.v, id, name: text(raw.name, 60) || 'Unnamed', level, classes: text(raw.classes, 80) };
}

/** Os sinais do personagem em jogo. */
export function vitalsOf({ hp, ac, conditions = {}, concentration = null, saves = null, passives = null, aura = null, guards = [], allies = [], body = null, used = null, counter = false }) {
  return {
    t: 'vitals',
    hp: hp.current,
    max: hp.max,
    temp: hp.temp ?? 0,
    ac,
    conditions: Object.entries(conditions).filter(([, level]) => level > 0).map(([id, level]) => `${conditionName(id)}${CONDITIONS[id]?.levels ? ` ${level}` : ''}`),
    concentration: concentration?.name ?? null,
    ...(saves ? { saves } : {}),
    ...(passives ? { passives } : {}),
    ...(aura ? { aura } : {}),
    ...(guards.length ? { guards } : {}),
    ...(allies.length ? { allies } : {}),
    ...(body ? { body } : {}),
    ...(used ? { used } : {}),
    ...(counter ? { counter } : {}),
  };
}

/** Os gastos da vez, conferidos, ou null. */
const readUsed = (raw) => (raw && typeof raw === 'object' ? { action: raw.action === true, bonus: raw.bonus === true, reaction: raw.reaction === true } : null);

/** A aura de um paladino, conferida, ou null. */
function readAura(raw) {
  const save = int(raw?.save, 0, 10);
  return save ? { save, feet: int(raw.feet, 5, 60) ?? 10, wards: names(raw.wards) } : null;
}

/** Os sinais conferidos, ou null. */
export function readVitals(raw) {
  const max = int(raw?.max, 0, 9999);
  const hp = int(raw?.hp, 0, max ?? 0);
  if (max == null || hp == null) return null;
  const aura = readAura(raw.aura);
  const body = readBody(raw.body);
  const used = readUsed(raw.used);
  return {
    ...(aura ? { aura } : {}),
    ...(body ? { body } : {}),
    ...(used ? { used } : {}),
    ...(raw.counter === true ? { counter: true } : {}),
    hp,
    max,
    temp: int(raw.temp, 0, 9999) ?? 0,
    ac: int(raw.ac, 0, 99),
    conditions: names(raw.conditions),
    concentration: text(raw.concentration) || null,
    guards: readGuards(raw.guards),
    ...(raw.allies?.length ? { allies: readAllies(raw.allies) } : {}),
    ...(raw.saves ? { saves: Object.fromEntries(ABILITIES.map((a) => [a, int(raw.saves[a], -20, 40) ?? 0])) } : {}),
    ...(raw.passives ? { passives: Object.fromEntries(Object.keys(SKILL_ABILITY).filter((k) => Number.isFinite(raw.passives[k])).map((k) => [k, int(raw.passives[k], 0, 99)])) } : {}),
  };
}

/** O combate e a rodada em que uma mensagem foi feita, se ela diz. */
const whenOf = (raw) => (raw.fight === undefined ? {} : { fight: text(raw.fight, 64) || null, ...(raw.round === undefined ? {} : { round: int(raw.round, 1, 9999) }) });

/** Um lugar da ordem, conferido, ou null. */
function readRow(raw) {
  const key = text(raw?.key, 160);
  if (!key) return null;
  const max = int(raw.hp?.max, 1, 9999);
  const current = int(raw.hp?.current, 0, max ?? 0);
  const init = int(raw.init, -99, 999);
  const used = readUsed(raw.used);
  return {
    key,
    name: text(raw.name, 60) || 'Someone',
    side: ['ally', 'foe'].includes(raw.side) ? raw.side : 'other',
    hp: max == null || current == null ? null : { current, max, temp: int(raw.hp.temp, 0, 9999) ?? 0 },
    word: WORDS.includes(raw.word) ? raw.word : null,
    face: text(raw.face, 160) || null,
    conditions: names(raw.conditions),
    ...(readGuards(raw.guards).length ? { guards: readGuards(raw.guards) } : {}),
    ...(init != null ? { init } : {}),
    ...(/^creature[A-Z][a-z]+$/.test(raw.icon) ? { icon: raw.icon } : {}),
    ...(used ? { used } : {}),
  };
}

/** Outro jogador ligado, conferido, ou null: a ficha dele recebe o que este dá. */
function readMate(raw) {
  const key = text(raw?.key, 160);
  const aura = readAura(raw?.aura);
  return key ? { key, name: text(raw.name, 60) || 'Someone', ...(aura ? { aura } : {}) } : null;
}

/** A mesa conferida: a ordem, a rodada, a vez e o que se pede a este jogador. */
export function readTable(raw) {
  const fight = text(raw.fight, 64) || null;
  const rows = fight && Array.isArray(raw.rows) ? raw.rows.slice(0, MAX_ROWS).map(readRow).filter(Boolean) : [];
  const has = (key) => (rows.some((r) => r.key === key) ? key : null);
  return { t: 'table', fight, round: int(raw.round, 1, 9999) ?? 1, turn: has(raw.turn), you: has(raw.you), ...(raw.allies?.length ? { allies: keys(raw.allies).filter(has) } : {}), init: int(raw.init, -99, 999), call: raw.call === true, ...(Number.isFinite(raw.ready) ? { ready: int(raw.ready, -99, 999) } : {}), ...(raw.asked ? { asked: text(raw.asked, 64) } : {}), ...(raw.surprised === true ? { surprised: true } : {}), ...(readPlaces(raw.places).length ? { places: readPlaces(raw.places) } : {}), rows, mates: (Array.isArray(raw.mates) ? raw.mates : []).slice(0, 20).map(readMate).filter(Boolean) };
}

/** Uma mensagem que chegou, conferida, ou null. */
export function readMessage(raw) {
  switch (raw?.t) {
    case 'hello': {
      const hello = readHello(raw.hello);
      return hello && { t: 'hello', hello };
    }
    case 'vitals': {
      const vitals = readVitals(raw);
      return vitals && { t: 'vitals', vitals };
    }
    case 'welcome':
      return { t: 'welcome', adventure: text(raw.adventure), campaign: text(raw.campaign, 64) || null, pass: KEY.test(raw.pass) ? raw.pass : null, secret: KEY.test(raw.secret) ? raw.secret : null, chat: raw.chat === true };
    case 'say': {
      const line = readSay(raw.line);
      return line && { t: 'say', line };
    }
    case 'scenery':
      return { t: 'scenery', pics: (Array.isArray(raw.pics) ? raw.pics : []).slice(0, 60).map((p) => ({ id: text(p?.id, 64), now: p?.now === true, pinned: p?.pinned === true })).filter((p) => p.id) };
    case 'have':
      return { t: 'have', ids: (Array.isArray(raw.ids) ? raw.ids : []).slice(0, 200).map((id) => text(id, 64)) };
    case 'initiative': {
      const total = int(raw.total, -99, 999);
      return total == null ? null : { t: 'initiative', total, ...(raw.changed === true ? { changed: true } : {}), ...(raw.asked ? { asked: text(raw.asked, 64) } : {}), ...whenOf(raw) };
    }
    case 'endTurn':
      return { t: 'endTurn', fight: text(raw.fight, 64), round: int(raw.round, 1, 9999), ...(raw.turn ? { turn: text(raw.turn, 160) } : {}) };
    case 'ask': {
      const ask = readAsk(raw.ask);
      return ask && { t: 'ask', ask, ...whenOf(raw) };
    }
    case 'rolled': {
      const total = int(raw.total, -99, 999);
      return total == null ? null : { t: 'rolled', id: text(raw.id, 64), total };
    }
    case 'takeBack':
      return { t: 'takeBack', id: text(raw.id, 64) };
    case 'answer':
      return text(raw.text, 200) ? { t: 'answer', text: text(raw.text, 200), ask: text(raw.ask, 64) || null, total: int(raw.total, -99, 999) } : null;
    case 'act': {
      const act = readAct(raw.act);
      return act && { t: 'act', act, ...whenOf(raw) };
    }
    case 'gift': {
      const asks = (Array.isArray(raw.asks) ? raw.asks : []).slice(0, 6).map(readAsk).filter(Boolean);
      const to = keys(raw.to);
      return asks.length && to.length ? { t: 'gift', to, asks, name: text(raw.name, 60) } : null;
    }
    case 'ungift':
      return { t: 'ungift', to: keys(raw.to), of: keys(raw.of), name: text(raw.name, 60) };
    case 'casting': {
      const id = text(raw.cast?.id, 64);
      return id ? { t: 'casting', cast: { id, name: text(raw.cast.name, 80), key: text(raw.cast.key, 160), level: int(raw.cast.level, 0, 9) ?? 1 }, ...(raw.over === true ? { over: true } : {}), ...whenOf(raw) } : null;
    }
    case 'unact':
      return { t: 'unact', id: text(raw.id, 64) };
    case 'result':
      return text(raw.text, 300) ? { t: 'result', text: text(raw.text, 300), hit: readHit(raw.hit), ...whenOf(raw) } : null;
    case 'struck': {
      const struck = readStruck(raw.struck);
      return struck && { t: 'struck', struck, ...whenOf(raw) };
    }
    case 'roll': {
      const roll = readRoll(raw.roll);
      return roll && { t: 'roll', roll };
    }
    case 'picture': {
      const of = int(raw.of, 1, 80);
      const n = int(raw.n, 0, 79);
      return of && n != null && typeof raw.data === 'string' && raw.data.length <= 40_000 ? {
        t: 'picture', id: text(raw.id, 64), n, of, data: raw.data, who: text(raw.who, 60), name: text(raw.name, 80), quiet: raw.quiet === true, ago: int(raw.ago, 0, 10 ** 12),
      } : null;
    }
    case 'face':
      return raw.src == null || isFace(raw.src) ? { t: 'face', key: text(raw.key, 160) || null, src: raw.src ?? null } : null;
    case 'watch':
      return text(raw.id, 64) ? { t: 'watch', id: text(raw.id, 64), by: text(raw.by, 60) || null, who: text(raw.who, 60) || null, ms: int(raw.ms, 0, 60_000), end: ENDS.includes(raw.end) ? raw.end : null, ...(raw.choosing === true ? { choosing: true } : {}), ...(text(raw.what, 60) ? { what: text(raw.what, 60) } : {}) } : null;
    case 'table':
      return readTable(raw);
    case 'bye':
      return { t: 'bye', out: raw.out === true };
    default:
      return null;
  }
}

/** Os PV como a barra e a lista os leem. */
export function vitalsView(vitals) {
  return { current: vitals.hp, max: vitals.max, temp: vitals.temp, down: vitals.max > 0 && vitals.hp === 0 };
}

/** O jogador do grupo que é este personagem, ou null. */
export function matchPlayer(party, hello) {
  const known = party.find((p) => p.characterId === hello.id);
  if (known) return known;
  const name = hello.name.toLowerCase();
  return party.find((p) => !p.characterId && p.name.trim().toLowerCase() === name) ?? null;
}

/** "Level 5 Paladin". */
export const describeHello = (hello) => `Level ${hello.level}${hello.classes ? ` ${hello.classes}` : ''}`;
