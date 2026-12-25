// =============================================================================
// drops.test: o simulador de quedas da sessão
// =============================================================================
// O QUE FAZ
//   Um mestre e um jogador de verdade (as lojas, as mesas de trabalho e o protocolo), sobre a rede de mentira, jogam sozinhos enquanto a
//   ligação cai, some calada, volta, e uma das páginas recarrega ou fica fora por minutos. No fim, nada pode ter sumido nem valido duas
//   vezes (DDL-0466).
//
// FUNÇÕES
//   dice(seed): um gerador repetível. breathe(): deixa as promessas andarem. settle(ms): deixa as promessas e o relógio andarem.
//   disk(): o que cada aparelho guarda. mock(net, kept): troca a rede, o banco e a criptografia pelos de mentira para as próximas importações.
//   dmPage(g), playerPage(g): abrem a página de um lado, com um módulo só dela, e a retomam se ela já esteve aberta. shut(g, side): a página morre.
//   dmTick(g), playerTick(g): o que os componentes fariam com o que mudou. ticks(g): os dois, até ninguém ter mais nada.
//   castOf(g): o elenco da cena. host(g), guest(g): a sessão de cada lado. swing(g, kind): o jogador ataca ou dá dano.
//   start(): a mesa pronta. MOVES: o que cada lado e a rede podem fazer. check(g): os invariantes.
//
// DECISÕES E ARMADILHAS
//   - Uma página morre pela trava das abas (Web Locks): é o mesmo caminho de outra aba assumir a sessão, que para calada, sem se despedir.
//   - Cada falha diz a semente e os passos: rodar só ela a repete igual.
//   - A criptografia de mentira só responde na hora: com a de verdade, o relógio falso não sabe quando ela acaba.
//   - DROPS=<n> no ambiente roda mais mesas do que as da suíte.
// -----------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeNet } from './fakeNet';

const HERO = 'c1';
const SCENE = 's1';
const CATALOG = { stats: { hpMax: 60 }, checks: { concentration: { bonus: 3 } }, rollData: {}, defenses: { resist: [], immune: [], vulnerable: [] }, features: [] };
const TABLES = Number(globalThis.process.env.DROPS) || 24;
const realImmediate = globalThis.setImmediate;

function dice(seed) {
  let s = seed;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n) => Math.floor(next() * n), pick: (list) => list[Math.floor(next() * list.length)] };
}

async function breathe() {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => { realImmediate(r); });
}

async function settle(ms = 0) {
  await breathe();
  if (ms) await vi.advanceTimersByTimeAsync(ms);
  await breathe();
}

const disk = () => ({ docs: new Map(), campaign: { id: 'camp', name: 'The Drowned Mine', party: [] }, character: { id: HERO, meta: { name: 'Aria' }, classes: [] } });

function mock(net, kept) {
  vi.resetModules();
  vi.doMock('./link', () => ({ createLink: net.make.createLink }));
  vi.doMock('./mailbox', async (real) => ({ ...(await real()), mailboxBase: () => 'x', createMailbox: net.make.createMailbox }));
  vi.doMock('./room', async (real) => ({
    ...(await real()),
    openRoom: async (secret) => ({
      id: `r-${secret}`,
      seal: async (where, value) => JSON.stringify([secret, where, value]),
      open: async (where, text) => {
        const [key, at, value] = JSON.parse(text);
        return key === secret && at === where ? value : null;
      },
    }),
    proofOf: async (pass, text) => `${pass}:${text}`,
  }));
  vi.doMock('./face', () => ({ smallFace: async () => null }));
  vi.doMock('../data/adventureRepo', () => ({
    settleCampaigns: async () => {},
    listAdventures: async () => [],
    listCampaigns: async () => [kept.campaign],
    saveCampaign: async (c) => { kept.campaign = c; return c; },
    getScenePlay: async (id) => kept.docs.get(id) ?? (await import('../engine/sceneState')).createSceneDoc(id),
    saveScenePlay: async (doc) => { kept.docs.set(doc.sceneId ?? SCENE, doc); },
  }));
  vi.doMock('../data/characterRepo', () => ({ listCharacters: async () => [kept.character] }));
  vi.doMock('../data/playRepo', () => ({
    getPlay: async (id) => kept.docs.get(id) ?? (await import('../engine/playState')).createPlayDoc(id),
    savePlay: async (doc) => { kept.docs.set(HERO, doc); return { doc, folded: 0 }; },
  }));
}

async function dmPage(g) {
  mock(g.net, g.dmDisk);
  g.side = 'dm';
  const store = await import('../store/sessionStore');
  const { sceneDocs } = await import('../store/liveDocs');
  const { serveInbox, sceneSteps } = await import('../store/sceneDesk');
  sceneDocs.subscribe(SCENE, () => {});
  await settle();
  g.dm = { store, docs: sceneDocs, serveInbox, steps: sceneSteps(sceneDocs, SCENE), said: null };
  await store.startHost('camp');
  dmTick(g);
}

async function playerPage(g) {
  mock(g.net, g.playerDisk);
  g.side = 'player';
  const store = await import('../store/sessionStore');
  const characters = (await import('../store/characterStore')).default;
  const { playDocs } = await import('../store/liveDocs');
  const desk = await import('../store/sheetDesk');
  playDocs.subscribe(HERO, () => {});
  await characters.getState().load();
  await settle();
  const record = (event) => playDocs.change(HERO, (cur) => g.lib.recordEvent(cur, event), { wait: true });
  g.player = { store, docs: playDocs, desk, record, said: null };
  if (g.secret) await store.resumeSession({ asHost: false });
}

async function shut(g, side) {
  if (!g[side]) return;
  g[side] = null;
  g.locks[side]?.(new Error('stolen'));
  await settle();
}

/** O elenco da cena, com o jogador que a sessão pôs no grupo. */
const castOf = (g) => {
  const party = g.dmDisk.campaign.party;
  return { groups: g.lib.sceneGroups({ participants: [{ kind: 'monster', ref: { name: 'Ogre', source: 'XMM' }, count: 1 }] }, { party }, []), bonus: {}, statsOf: () => null, maxOf: () => 59 };
};

function dmTick(g) {
  if (!g.dm) return false;
  const { store, docs, steps, serveInbox } = g.dm;
  const now = store.default.getState().host;
  const doc = docs.read(SCENE);
  if (!now || !doc) return false;
  const cast = castOf(g);
  const state = g.lib.currentSceneState(doc);
  const table = g.lib.tableOf({ doc, state, order: g.lib.initiativeOrder(state, cast.groups, cast.bonus), maxOf: cast.maxOf, seats: now.seats });
  const text = JSON.stringify(table);
  if (text !== g.dm.said) store.showTable(JSON.parse(text));
  g.dm.said = text;
  return serveInbox({ sceneId: SCENE, play: { state, record: steps.record }, cast, table });
}

function playerTick(g) {
  if (!g.player) return false;
  const { store, docs, desk, record } = g.player;
  const doc = docs.read(HERO);
  if (!store.default.getState().guest || !doc) return false;
  const hp = g.lib.vitals(g.lib.currentPlayState(doc), CATALOG);
  const text = JSON.stringify(hp);
  if (text !== g.player.said) store.publishVitals(HERO, g.lib.vitalsOf({ hp, ac: 15, saves: { dex: 2 } }));
  g.player.said = text;
  return desk.serveAsk({ characterId: HERO, catalog: CATALOG, record, askFirst: false });
}

async function ticks(g) {
  for (let i = 0; i < 40; i += 1) {
    const more = [dmTick(g), playerTick(g)].some(Boolean);
    await settle();
    if (!more && i > 1) return;
  }
}

async function start(seed) {
  const g = { r: dice(seed), net: fakeNet(), dmDisk: disk(), playerDisk: disk(), locks: {}, steps: [], asks: new Map(), acts: new Map(), n: 0 };
  g.lib = {
    ...(await import('../engine/playState')), ...(await import('../engine/playHealth')), ...(await import('../engine/sceneState')), ...(await import('../engine/session')),
    ...(await import('../engine/sessionTable')), ...(await import('../engine/sessionAct')), ...(await import('../engine/sessionAsk')),
  };
  vi.stubGlobal('window', { location: { origin: 'https://x' } });
  vi.stubGlobal('navigator', { locks: { request: (_name, _opts, fn) => new Promise((resolve, reject) => { g.locks[g.side] = reject; fn(); }) } });
  const kept = new Map();
  vi.stubGlobal('localStorage', { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) });
  await dmPage(g);
  await playerPage(g);
  const secret = g.dm.store.default.getState().host.link.split('#')[1];
  g.secret = secret.replace(/^.*[=/]/, '');
  await g.player.store.joinSession(g.playerDisk.character, g.secret);
  await settle();
  await g.dm.store.acceptAsk(g.dm.store.default.getState().host.asks[0].id);
  await settle();
  g.dm.store.showScene(SCENE, false);
  await ticks(g);
  return g;
}

const host = (g) => g.dm?.store.default.getState().host;
const guest = (g) => g.player?.store.default.getState().guest;
const swing = (g, kind, more = {}) => {
  const table = guest(g)?.table;
  if (!table?.fight || !table.you) return false;
  g.n += 1;
  const act = { id: `act${g.n}`, kind, name: 'Longsword', key: 'w1', total: 7, lines: kind === 'damage' ? [{ amount: 7, type: 'slashing' }] : [], targets: [], economy: 'action', ...more };
  g.acts.set(act.id, { undone: false, kind });
  g.player.store.sayAct(act, { fight: table.fight, round: table.round });
  return true;
};

const MOVES = {
  hurt: (g) => {
    if (!g.dm) return false;
    const heal = g.r.next() < 0.3;
    const ask = g.lib.newAsk(heal ? 'heal' : 'damage', { amount: 1 + g.r.int(5), type: heal ? undefined : 'fire' });
    g.asks.set(ask.id, { undone: false, amount: ask.amount, heal });
    g.dm.steps.record(g.lib.makeEvent('note', { label: 'Hurt', payload: { sent: [{ to: HERO, ask }] } }));
    return true;
  },
  save: (g) => {
    if (!g.dm) return false;
    const ask = g.lib.newAsk('save', { ability: 'dex', dc: 12, amount: 6, type: 'fire' });
    g.dm.steps.record(g.lib.makeEvent('note', { label: 'Save', payload: { sent: [{ to: HERO, ask }] } }));
    return true;
  },
  undo: (g) => {
    const doc = g.dm?.docs.read(SCENE);
    const last = doc?.events[doc.cursor - 1];
    if (!last || last.kind === 'combat') return false;
    for (const { ask } of last.payload?.sent ?? []) if (g.asks.has(ask.id)) g.asks.get(ask.id).undone = true;
    g.dm.steps.undo();
    return true;
  },
  fight: (g) => {
    if (!g.dm) return false;
    const cast = castOf(g);
    const state = g.lib.currentSceneState(g.dm.docs.read(SCENE));
    if (state.combat.on && g.r.next() < 0.6) return false;
    g.dm.steps.record(state.combat.on ? g.lib.endCombatEvent({ state }) : g.lib.startCombatEvent({ state, groups: cast.groups }));
    return true;
  },
  turn: (g) => {
    const state = g.dm && g.lib.currentSceneState(g.dm.docs.read(SCENE));
    if (!state?.combat.on) return false;
    g.dm.steps.record(g.lib.nextTurnEvent({ state, ...castOf(g) }));
    return true;
  },
  rule: (g) => {
    const now = host(g);
    const item = now?.stage && now.acts[0];
    if (!item) return false;
    if (g.lib.ageOf(item, now.stage) === 'late' && g.r.next() < 0.5) {
      g.acts.get(item.act.id).set = true;
      if (item.act.hit) g.acts.get(item.act.hit.id).set = true;
      g.dm.store.takeAct(item);
      return true;
    }
    if (item.act.kind === 'attack' && item.act.ruled) return false;
    if (item.act.kind === 'attack') {
      g.dm.store.ruleAct(item, 'hit');
      g.dm.store.sayResult(HERO, 'Longsword hits', { id: item.act.id, name: 'Longsword', key: 'w1', outcome: 'hit', targets: [] });
      g.acts.get(item.act.id).ruled = true;
    } else g.dm.steps.record(g.lib.makeEvent('note', { label: 'Applied', payload: { item } }));
    return true;
  },
  rollFor: (g) => {
    const save = host(g)?.saves[0];
    if (!save || host(g).seats[HERO]?.state === 'connected') return false;
    g.dm.steps.record(g.lib.makeEvent('check', { label: 'Save', rolls: { total: 9, parts: [] }, payload: { rolledFor: { to: save.to, ask: save.ask } } }));
    return true;
  },
  attack: (g) => swing(g, 'attack', { total: 18 }),
  damage: (g) => swing(g, 'damage'),
  unact: (g) => {
    const last = [...g.acts].findLast(([, a]) => !a.undone);
    if (!g.player || !guest(g) || !last) return false;
    last[1].undone = true;
    g.player.store.sayUnact(last[0]);
    return true;
  },
  roll: (g) => {
    const item = guest(g)?.asks.find((a) => a.ask?.what === 'save' && !a.done && !a.back && a.total == null);
    if (!item) return false;
    g.player.desk.fulfil({ ask: item.ask, characterId: HERO, catalog: CATALOG, record: g.player.record, total: 5 + g.r.int(12) });
    return true;
  },
  endTurn: (g) => { g.player?.store.endTurn(); return !!g.player; },
  cut: (g) => { g.net.cut(); return true; },
  swallow: (g) => { g.net.swallow(); return true; },
  heal: (g) => { g.net.heal(); return true; },
  apart: (g) => { g.net.box.apart = !g.net.box.apart; return true; },
  offline: (g) => { g.net.box.down = !g.net.box.down; return true; },
  dmReload: async (g) => { await shut(g, 'dm'); await dmPage(g); g.net.orphans(); return true; },
  playerReload: async (g) => { await shut(g, 'player'); await playerPage(g); g.net.orphans(); return true; },
  playerAway: async (g) => {
    if (!g.player) { await playerPage(g); return true; }
    await shut(g, 'player');
    return true;
  },
};
const PLAY = ['hurt', 'hurt', 'save', 'undo', 'fight', 'turn', 'rule', 'rule', 'rollFor', 'attack', 'damage', 'damage', 'unact', 'roll', 'endTurn'];
const TROUBLE = ['cut', 'swallow', 'heal', 'heal', 'apart', 'offline', 'dmReload', 'playerReload', 'playerAway'];

function check(g) {
  const sheet = g.player.docs.read(HERO);
  const scene = g.dm.docs.read(SCENE);
  const done = scene.events.slice(0, scene.cursor);
  const times = (id) => sheet.events.slice(0, sheet.cursor).filter((e) => e.payload?.sid === id).length;
  const said = [`${JSON.stringify(g.steps)}`];
  expect(guest(g).status, said).toBe('on');
  for (const [id, a] of g.asks) expect(times(id), `${id} ${JSON.stringify(a)} ${said}`).toBe(a.undone ? 0 : 1);
  expect(host(g).seats[HERO].vitals.hp, said).toBe(g.lib.vitals(g.lib.currentPlayState(sheet), CATALOG).current);
  const saved = JSON.parse(localStorage.getItem('flyby-session'));
  expect([saved.host.trays[HERO].out, saved.guest.tray.out], said).toEqual([[], []]);
  expect(guest(g).asks.filter((a) => a.ask?.what === 'save' && !a.done).map((a) => a.id).sort(), said).toEqual(host(g).saves.map((s) => s.ask.id).sort());
  const items = [...done.map((e) => e.payload?.item).filter(Boolean), ...host(g).acts];
  for (const [id, a] of g.acts) {
    const seen = items.filter((i) => i.act.id === id || i.act.hit?.id === id).length;
    if (a.undone) expect(seen, `${id} undone ${said}`).toBe(0);
    else if (!a.set && !a.ruled) expect(seen, `${id} ${said}`).toBe(1);
    else expect(seen, `${id} ${said}`).toBeLessThan(2);
  }
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('a mesa com a ligação caindo', () => {
  it.each(Array.from({ length: TABLES }, (_, i) => i + 1))('mesa %i', async (seed) => {
    const g = await start(seed);
    for (let i = 0; i < 40; i += 1) {
      const name = g.r.pick(g.r.next() < 0.7 ? PLAY : TROUBLE);
      if (!(await MOVES[name](g))) continue;
      g.steps.push(name);
      await settle(g.r.pick([0, 300, 2500, 9000]));
      if (g.r.next() < 0.8) await ticks(g);
    }
    Object.assign(g.net.box, { down: false, apart: false });
    if (!g.player) await playerPage(g);
    g.net.cut();
    g.net.orphans();
    for (let i = 0; i < 6; i += 1) {
      await settle(40000);
      await ticks(g);
    }
    check(g);
  }, 30000);
});
