// =============================================================================
// chat: a mesa numa lista só, o que se fez, o que se disse e o que se mostrou
// =============================================================================
// O QUE FAZ
//   Junta, pela hora, os eventos do documento de jogo deste aparelho e as linhas da mesa (engine/sessionFeed): as rolagens e as notícias dos
//   outros, as mensagens e as imagens. É a lista do painel do chat, nos dois lados.
//
// FUNÇÕES
//   chatItems({ doc, feed, host, scene, me, filter, focus }): os itens, do mais velho para o mais novo:
//     { type: 'day', key, title }, { type: 'turn', key, title, undone }, { type: 'event', key, event, undone, notes } e { type: 'line', key, line, notes }.
//     `host`: de que lado se lê; `scene`, a cena aberta (do mestre); `me` ({ name, key, id }), quem joga; `filter`, 'all', 'talk' ou 'focus';
//     `focus` ({ event, line }), o que é de quem está em foco.
//   isTalk(line): uma mensagem ou uma imagem?
//   readSay(raw): uma mensagem que chegou, conferida ({ id, who, say }), ou null.
//   newsLine(line, unread): a frase do aviso de uma mensagem ou imagem nova.
//   toYou(text): o verbo de uma notícia, para "You".
//   Por dentro: written(v, max): um texto escrito por alguém; turnOf(event): o título de um evento que passa a vez, ou null; told(line, me): a notícia que a própria ficha já conta;
//     linesOf(opts), eventsOf(doc): cada lado da lista. dayOf(ms): a data por extenso curto.
//
// DECISÕES E ARMADILHAS
//   - A hora de uma linha é a de quando ela chegou a este aparelho: relógios de aparelhos diferentes não se comparam.
//   - A linha de uma rolagem e o resultado dela (`<id>|result`, `<id>|strike`) são um cartão só: o resultado vira uma nota.
//   - O mestre não vê as notícias que o próprio aparelho dele escreve: o histórico da cena já conta o mesmo, com os botões.
//   - Passar a vez é um título. O que o evento da vez traz além dela (uma recarga, um efeito que acabou) segue num cartão logo abaixo.
//   - Uma linha do mestre leva a cena em que nasceu: numa outra, só a conversa e as imagens aparecem.
// -----------------------------------------------------------------------------

const SAY_MAX = 500;
const NEAR_MS = 90_000;

export const isTalk = (line) => !!(line.say || line.pic);

/** Um texto escrito por alguém, com as quebras de linha dele. */
const written = (v, max) => (typeof v === 'string' ? v.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '');

export function readSay(raw) {
  const id = written(raw?.id, 64);
  const say = written(raw?.say, SAY_MAX);
  return id && say ? { id, who: written(raw.who, 60), say } : null;
}

export function newsLine(line, unread) {
  const more = unread > 1 ? ` (${unread} new)` : '';
  if (line.pic) return `${line.who} sent a picture${more}`;
  const text = line.say.replace(/\s+/g, ' ');
  return `${line.who}: ${text.length > 80 ? `${text.slice(0, 78)}...` : text}${more}`;
}

const dayOf = (ms) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** O título de um evento que passa a vez, e se sobra algo a contar além dela. */
function turnOf(event) {
  const p = event.payload ?? {};
  if (event.kind !== 'combat' || p.started || p.round == null) return null;
  const solo = event.label === `Round ${p.round}`;
  if (!solo && !p.turn) return null;
  const lines = (p.lines ?? []).filter((l) => l !== `Round ${p.round}`);
  const more = lines.length > 0 || !!event.rolls?.parts?.length || !!p.ended?.length || !!p.after?.length || !!p.tempHp;
  return { title: solo ? event.label : `Round ${p.round}, ${event.label.replace(/^Back/, 'back')}`, solo, more };
}

/** Os eventos do documento, como itens. */
function eventsOf(doc) {
  return (doc?.events ?? []).flatMap((event, i) => {
    const at = Date.parse(event.at);
    const undone = i >= doc.cursor;
    const turn = turnOf(event);
    const card = { type: 'event', key: event.id, at, event, undone, notes: [] };
    if (!turn) return [card];
    const title = { type: 'turn', key: `turn-${event.id}`, at, title: turn.title, solo: turn.solo, undone, event };
    return turn.more ? [title, card] : [title];
  });
}

/** O que mudou neste personagem a ficha dele já conta. */
const told = (line, me) => !!me && !!line.text && !line.turn && line.who === me.name && !line.id.includes('|result')
  && (line.id.includes(`|${me.key}|`) || line.id.endsWith(`|${me.id?.slice(0, 6)}`));

/** As linhas da mesa, da mais velha para a mais nova. */
function linesOf({ feed, host, scene, me, own }) {
  const base = (id) => id.replace(/\|(result|strike)$/, '');
  const there = new Set([...own, ...feed.map((l) => l.id)]);
  const notes = new Map();
  const lines = [];
  for (let i = feed.length - 1; i >= 0; i -= 1) {
    const line = feed[i];
    const of = base(line.id);
    const here = !host || !line.scene || line.scene === scene;
    if (isTalk(line)) lines.push(line);
    else if (own.has(line.id) || (!host && line.mine) || !here || told(line, me)) continue;
    else if (of !== line.id && there.has(of)) notes.set(of, [...(notes.get(of) ?? []), line.who === me?.name ? `You ${toYou(line.text)}` : `${line.who} ${line.text}`]);
    else if (!host || !line.own) lines.push(line);
  }
  return { lines, notes };
}

/** O verbo de uma notícia, para "You". */
export const toYou = (text) => text.replace(/^is\b/, 'are').replace(/^(critically )?hits\b/, '$1hit').replace(/^misses\b/, 'miss').replace(/^joins\b/, 'join').replace(/^no longer has\b/, 'no longer have');

export function chatItems({ doc = null, feed = [], host = false, scene = null, me = null, filter = 'all', focus = null }) {
  const own = new Set((doc?.events ?? []).map((e) => e.id));
  const { lines, notes } = linesOf({ feed, host, scene, me, own });
  const turns = lines.filter((l) => l.turn);
  const events = eventsOf(doc).filter((x) => !(x.type === 'turn' && x.solo && turns.some((l) => l.text === x.title && Math.abs(l.at - x.at) < NEAR_MS)));
  const said = lines.map((line) => (line.turn
    ? { type: 'turn', key: line.id, at: line.at, title: `${line.text}, ${line.who === me?.name ? 'your turn' : `${line.who}'s turn`}`, line }
    : { type: 'line', key: line.id, at: line.at, line, notes: notes.get(line.id) ?? [] }));
  for (const x of events) if (x.type === 'event') x.notes = notes.get(x.event.id) ?? [];

  const all = [];
  for (let e = 0, l = 0; e < events.length || l < said.length;) {
    if (l >= said.length || (e < events.length && events[e].at <= (said[l].at ?? 0))) all.push(events[e++]);
    else all.push(said[l++]);
  }
  const show = {
    all: () => true,
    talk: (x) => x.type === 'line' && isTalk(x.line),
    focus: (x) => (x.type === 'event' ? focus.event(x.event) : x.type === 'line' && focus.line(x.line)),
  }[filter];
  const items = [];
  let last = null;
  for (const x of all) {
    if (!show(x)) continue;
    const day = Number.isFinite(x.at) ? dayOf(x.at) : last;
    if (day !== last) items.push({ type: 'day', key: `day-${day}`, title: day });
    last = day;
    items.push(x);
  }
  return items;
}
