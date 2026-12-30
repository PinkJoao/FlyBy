// =============================================================================
// sessionFeed: o que acontece na mesa, à vista de todos
// =============================================================================
// O QUE FAZ
//   Resume um evento rolado numa linha ("Longsword, 18 to hit") para os outros aparelhos, conta em palavras o que mudou na luta, e guarda as
//   últimas da mesa, para quem espera a vez acompanhar.
//
// FUNÇÕES
//   rollOf(event): { id, label, what, total, mark, death } ou null, se o evento não rolou nada que se mostre; `death`, um teste contra a morte.
//     `hush`, numa linha que vai ao mestre: só ele a vê.
//   strikeNews({ name, attack, targets, outcome }), askNews(ask): o golpe de um monstro, e o que o mestre mandou a uma ficha, em palavras; null se não se conta.
//   tableNews(prev, next): as linhas do que mudou de uma mesa para a outra: a vez, quem entrou, quem caiu ou sangra, as condições. A da vez tem `turn`.
//   newsFor(feed, table, since): as da ordem, com "You" no lugar do nome de quem lê, sem as rolagens dele nem a conversa, chegadas depois de `since`.
//   joinFeeds(now, old): as linhas de agora por cima das guardadas.
//   headline(all): a notícia que o HUD mostra fechado, só desta luta (`start` marca o começo dela): quem caiu nesta vez na frente do resto, várias quedas numa frase.
//   readRoll(raw): uma linha recebida, conferida, ou null: uma rolagem (`total`) ou uma notícia (`text`).
//   addRoll(feed, roll): as últimas da mesa, da mais nova para a mais velha; `gone` tira a linha, e a que muda fica na hora dela.
//   Por dentro: text(v, max): um texto curto, sem quebras de linha.
//
// DECISÕES E ARMADILHAS
//   - As notícias dizem só o que a mesa já vê: acertou, errou, como alguém está. Nunca a CA nem os PV de quem não é jogador.
//   - O que uma versão antiga manda sem `text` segue valendo, e ela ignora as linhas que não conhece.
//   - Vai só o resultado: os bônus e os dados de cada parte ficam na ficha de quem rolou.
//   - Rolar de novo ou refazer manda a mesma linha com o mesmo id: ela troca, não repete.
// -----------------------------------------------------------------------------

import { isTalk, toYou } from './chat';
import { namesOf } from './targetNames';
import { ABILITY_NAME } from './playChecks';
import { askText, damageText } from './sessionAsk';

const WHAT = { check: '', attack: 'to hit', damageRoll: 'damage', healRoll: 'healing', use: '', deathSave: '', concentrationCheck: '' };
const MARKS = ['critical', 'natural 1'];
const MAX = 300;

const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function rollOf(event) {
  if (!event || !Object.hasOwn(WHAT, event.kind)) return null;
  const attack = event.payload?.attack ?? null;
  const total = attack ? attack.total : event.rolls?.total;
  if (!Number.isFinite(total)) return null;
  const critical = event.kind === 'damageRoll' ? event.payload?.critical : attack ? attack.critical : event.rolls?.isCritical;
  const fumble = attack ? attack.natural === 1 : event.rolls?.isFumble;
  return { id: event.id, label: event.label, what: attack ? 'to hit' : WHAT[event.kind], total, mark: critical ? 'critical' : fumble ? 'natural 1' : null, ...(event.payload?.edited ? { was: event.payload.edited.from } : {}), ...(event.kind === 'deathSave' ? { death: true } : {}) };
}

/** O golpe de um monstro, em palavras, ou null. */
export function strikeNews({ name, attack, targets, outcome }) {
  const verb = { hit: 'hits', crit: 'critically hits', miss: 'misses' }[outcome];
  return verb && targets.length ? { who: name, text: `${verb} ${namesOf(targets)}${attack ? ` with ${attack}` : ''}` } : null;
}

/** O que um pedido do mestre faz a um jogador, em palavras; as condições a mesa conta, e um teste é só dele. */
export function askNews(ask) {
  const from = ask.from ? ` from ${ask.from}` : '';
  switch (ask.what) {
    case 'damage': return `took ${damageText(ask)}${from}`;
    case 'heal': return `healed ${ask.amount} HP${from}`;
    case 'temp': return `got ${ask.amount} temporary HP${from}`;
    case 'effect': return `got ${ask.modifier.label}`;
    case 'item': return `got ${askText(ask)}${from}`;
    case 'inspire': return `got Heroic Inspiration${from}`;
    case 'stable': return 'is Stable';
    case 'revive': return 'is back to life';
    case 'form': return `may turn into a ${ask.beast.name}`;
    case 'end': return `no longer has ${ask.label}`;
    case 'save': return `must roll a ${ABILITY_NAME[ask.ability]} save${ask.from ? ` against ${ask.from}` : ''}`;
    default: return null;
  }
}

/** O que vem junto de cair: "is down" e "is back up" já dizem. */
const FALLEN = ['Unconscious', 'Prone', 'Incapacitated'];

/** O que mudou de uma mesa para a outra. */
export function tableNews(prev, next) {
  if (!next?.fight) return [];
  const same = prev?.fight === next.fight;
  const at = `${next.fight}|${next.round}|${next.turn}`;
  const acting = next.rows.find((r) => r.key === next.turn) ?? null;
  const news = [];
  for (const row of same ? next.rows : []) {
    const old = prev.rows.find((r) => r.key === row.key);
    const say = (what) => news.push({ id: `${at}|${row.key}|${what}`, who: row.name, text: what });
    if (!old) {
      say('joins the fight');
      continue;
    }
    if (row.word !== old.word) {
      if (row.word === 'Down') say('is down');
      else if (old.word === 'Down') say('is back up');
      else if (row.word === 'Bloodied') say('is Bloodied');
    }
    for (const c of row.conditions.filter((x) => !old.conditions.includes(x) && !(row.word === 'Down' && FALLEN.includes(x)))) say(`is ${c}`);
    for (const c of old.conditions.filter((x) => !row.conditions.includes(x) && !(old.word === 'Down' && FALLEN.includes(x)))) say(`is no longer ${c}`);
  }
  if (acting && (!same || prev.turn !== next.turn || prev.round !== next.round)) news.push({ id: at, who: acting.name, text: `Round ${next.round}`, turn: true, ...(same ? {} : { start: true }) });
  return news;
}

/** As linhas de quem espera a vez. */
export function newsFor(feed, table, since = 0) {
  const me = table?.rows.find((r) => r.key === table.you)?.name ?? null;
  const you = (r) => {
    if (r.who === me) return { ...r, who: 'You', ...(r.text ? { text: toYou(r.text) } : {}) };
    return r.text?.includes(me) ? { ...r, text: r.text.replace(me, 'you') } : r;
  };
  return feed.filter((r) => !isTalk(r) && !r.mine && (r.at ?? since) >= since).map((r) => (me ? you(r) : r));
}

/** A notícia que o HUD mostra fechado: quem caiu há pouco vale mais que a última linha, e várias quedas viram uma. */
export function headline(all) {
  const start = all.findIndex((r) => r.start);
  const news = start === -1 ? all : all.slice(0, start + 1);
  const said = news.filter((r) => !r.turn);
  const cut = news.findIndex((r) => r.turn);
  const fell = (cut === -1 ? news : news.slice(0, cut)).filter((r) => r.text === 'is down' || r.text === 'are down');
  if (!fell.length) return said[0] ?? null;
  const names = [...new Set(fell.map((r) => r.who))].reverse();
  return { ...fell[0], id: `${fell[0].id}|${names.length}`, who: names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(' and '), text: names.length > 1 || names[0] === 'You' ? 'are down' : 'is down' };
}

/** Uma linha que chegou, conferida. */
export function readRoll(raw) {
  const id = text(raw?.id, 64);
  if (!id) return null;
  if (raw.gone) return { id, gone: true };
  const said = text(raw.text, 160);
  if (said) return { id, who: text(raw.who, 60), text: said };
  const label = text(raw.label, 80);
  if (!label || !Number.isFinite(raw.total)) return null;
  return { id, label, what: text(raw.what, 12), total: Math.trunc(Math.max(-999, Math.min(9999, raw.total))), mark: MARKS.includes(raw.mark) ? raw.mark : null, who: text(raw.who, 60), ...(Number.isFinite(raw.was) ? { was: Math.trunc(Math.max(-999, Math.min(9999, raw.was))) } : {}), ...(raw.death === true ? { death: true } : {}), ...(raw.hush === true ? { hush: true } : {}) };
}

export function addRoll(feed, roll) {
  const at = feed.findIndex((r) => r.id === roll.id);
  if (roll.gone) return at === -1 ? feed : feed.filter((r) => r.id !== roll.id);
  return at === -1 ? [roll, ...feed].slice(0, MAX) : feed.map((r) => (r.id === roll.id ? { ...roll, ...(r.at ? { at: r.at } : {}) } : r));
}

export function joinFeeds(now, old) {
  const have = new Set(now.map((r) => r.id));
  return [...now, ...old.filter((r) => !have.has(r.id))].slice(0, MAX);
}
