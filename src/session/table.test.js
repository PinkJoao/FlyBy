// =============================================================================
// table.test: mestre e jogador numa sessão inteira, com a ligação e o correio de mentira
// =============================================================================
// O QUE FAZ
//   Os dois lados de verdade (host, guest e a cifra da sala) sobre uma ligação e um correio de mentira: entrar, ser
//   recusado, mandar os sinais, cair e voltar sozinho, recarregar um dos lados, sair e encerrar.
//
// FUNÇÕES
//   world(): o correio e as ligações de um teste: { make, wires, box, cut(), heal() }; `box.deaf()` é a
//     página de quem escutava ter morrido.
//   table(w, opts): um mestre aberto e o que ele anotou. player(w, opts): um jogador e o que ele anotou.
//   seated(w): um jogador já aceito.
//   settle(ms): deixa as promessas e o relógio andarem.
//
// DECISÕES E ARMADILHAS
//   - A cifra do navegador resolve fora do relógio falso: `settle` cede a vez de verdade entre os passos.
// -----------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuest } from './guest';
import { createHost, forwardRoom, lookAt, shutRoom } from './host';
import { newSecret } from './room';

const HELLO = { v: 1, id: 'c1', name: 'Brunhilde', level: 5, classes: 'Paladin' };
const VITALS = { t: 'vitals', hp: 31, max: 44, temp: 0, ac: 18, conditions: [], concentration: null };
const realTimeout = globalThis.setTimeout;

function world() {
  const wires = [];
  const docs = new Map();
  const ears = new Set();
  let n = 0;
  const say = (path) => { for (const e of [...ears]) e(path); };
  const put = async (path, text) => { docs.set(path, text); say(path); };
  const box = {
    down: false,
    docs,
    deaf: () => ears.clear(),
    create: ({ room }) => {
      const at = (path) => `${room}/${path}`;
      const guard = (fn) => async (...a) => { if (box.down) throw new Error('down'); return fn(...a); };
      return {
        putAsk: guard((id, t) => put(at(`asks/${id}`), t)),
        putReply: guard((id, t) => put(at(`replies/${id}`), t)),
        dropAsk: guard(async (id) => { docs.delete(at(`asks/${id}`)); say(at(`asks/${id}`)); }),
        dropReply: guard(async (id) => { docs.delete(at(`replies/${id}`)); }),
        clear: guard(async () => { for (const p of [...docs.keys()]) if (p.startsWith(at(''))) docs.delete(p); }),
        readReply: guard(async (id) => docs.get(at(`replies/${id}`)) ?? null),
        watchAsks(fn, onNet) {
          const top = at('asks/');
          const ear = (p) => p.startsWith(top) && fn(p.slice(top.length), docs.get(p) ?? null);
          ears.add(ear);
          onNet(true);
          for (const p of docs.keys()) ear(p);
          return () => ears.delete(ear);
        },
        watchReply(id, fn) {
          const ear = (p) => p === at(`replies/${id}`) && docs.has(p) && fn(docs.get(p));
          ears.add(ear);
          return () => ears.delete(ear);
        },
      };
    },
  };
  const createLink = ({ role, onChange, onMessage }) => {
    const me = { role, state: 'idle', peer: null, onMessage, set(s) { if (me.state !== s && me.state !== 'closed') { me.state = s; onChange(); } } };
    const api = {
      invite: async () => { n += 1; me.code = `offer${n}`; wires.push(me); me.set('waiting'); return me.code; },
      join: async (code) => {
        const other = wires.find((w) => w.code === code);
        me.peer = other;
        me.wants = other;
        me.set('waiting');
        me.answer = `answer:${code}`;
        wires.push(me);
        return me.answer;
      },
      accept: async (answer) => {
        me.peer = wires.find((w) => w.answer === answer);
        me.peer.peer = me;
        me.set('linking');
        if (box.apart) return;
        me.set('connected');
        me.peer.set('connected');
      },
      send: (data) => {
        if (me.state !== 'connected') return false;
        const raw = JSON.parse(JSON.stringify(data));
        me.peer.onMessage(raw);
        return true;
      },
      view: () => ({ state: me.state, unheard: false }),
      gateway: () => undefined,
      close: () => { me.set('closed'); },
    };
    return api;
  };
  return {
    box,
    wires,
    make: { createLink, createMailbox: box.create },
    cut: () => wires.forEach((w) => w.state === 'connected' && w.set('lost')),
    heal: () => wires.forEach((w) => w.state === 'lost' && w.peer.state !== 'closed' && w.set('connected')),
  };
}

async function settle(ms = 0) {
  for (let i = 0; i < 6; i += 1) {
    await new Promise((r) => { realTimeout(r, 3); });
    await vi.advanceTimersByTimeAsync(i === 0 ? ms : 0);
  }
}

async function table(w, { secret = newSecret(), passes = {}, trays = {}, base = 'x' } = {}) {
  const t = { secret, passes, trays, seated: [], said: [], faces: [], came: [] };
  t.host = createHost({
    secret, base, passes, trays, adventure: () => 'The Drowned Mine', campaign: 'camp', onSeat: (h) => t.seated.push(h.name), onCome: (h, byPass) => t.came.push([h.name, byPass]), onPasses: (p) => { t.passes = p; }, deps: w.make,
    onTrays: (x) => { t.trays = JSON.parse(JSON.stringify(x)); },
    onSay: (id, m) => t.said.push([id, m]),
    onFace: (h, src) => t.faces.push([h.name, src]),
  });
  await t.host.open();
  return t;
}

function player(w, { secret, pass = null, knock = false, tray = null, base = 'x' }) {
  const p = { welcome: null, table: null, tray, faces: [] };
  p.guest = createGuest({ secret, base, pass, knock, tray, hello: HELLO, onWelcome: (x) => { p.welcome = x; }, onTable: (x) => { p.table = x; }, onFace: (key, src) => p.faces.push([key, src]), onTray: (x) => { p.tray = JSON.parse(JSON.stringify(x)); }, deps: w.make });
  p.status = () => p.guest.view().status;
  return p;
}

/** Um jogador já aceito. */
async function seated(w) {
  const t = await table(w);
  const p = player(w, t);
  p.guest.ask();
  await settle();
  await t.host.accept(t.host.view().asks[0].id);
  await settle();
  p.guest.publish(VITALS);
  return { t, p };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('a sessão', () => {
  it('o jogador pede, o mestre aceita, e os sinais chegam', async () => {
    const w = world();
    const { t, p } = await seated(w);
    expect(p.status()).toBe('on');
    expect(p.welcome).toMatchObject({ adventure: 'The Drowned Mine', secret: t.secret });
    expect(t.seated).toEqual(['Brunhilde']);
    expect(t.host.view()).toMatchObject({ asks: [], seats: { c1: { state: 'connected', vitals: { hp: 31, max: 44, ac: 18 } } } });
    expect([...w.box.docs.keys()]).toEqual([]);
  });

  it('nada do que passa pelo serviço se lê sem a chave', async () => {
    const w = world();
    const t = await table(w);
    player(w, t).guest.ask();
    await settle();
    expect([...w.box.docs.values()].join()).not.toMatch(/Brunhilde|offer/);
    expect(t.host.view().asks).toMatchObject([{ hello: HELLO }]);
  });

  it('a recusa chega, e o jogador pode pedir de novo', async () => {
    const w = world();
    const t = await table(w);
    const p = player(w, t);
    p.guest.ask();
    await settle();
    expect(p.status()).toBe('waiting');
    await t.host.refuse(t.host.view().asks[0].id);
    await settle();
    expect(p.status()).toBe('refused');
    expect(t.host.view()).toMatchObject({ asks: [], seats: {} });
    p.guest.ask();
    await settle();
    await t.host.accept(t.host.view().asks[0].id);
    await settle();
    expect(p.status()).toBe('on');
  });

  it('dois pedidos do mesmo personagem são um só na lista', async () => {
    const w = world();
    const t = await table(w);
    player(w, t).guest.ask();
    await settle();
    player(w, t).guest.ask();
    await settle();
    expect(t.host.view().asks).toHaveLength(1);
  });

  it('quem desiste some da lista', async () => {
    const w = world();
    const t = await table(w);
    const p = player(w, t);
    p.guest.ask();
    await settle();
    p.guest.leave();
    await settle();
    expect(t.host.view().asks).toEqual([]);
  });

  it('a ligação que volta sozinha não gasta um pedido, e repete os sinais', async () => {
    const w = world();
    const { t, p } = await seated(w);
    w.cut();
    expect(p.status()).toBe('lost');
    expect(t.host.view().seats.c1.state).toBe('lost');
    p.guest.publish({ ...VITALS, hp: 12 });
    await settle(4000);
    w.heal();
    await settle(4000);
    expect(p.status()).toBe('on');
    expect(t.host.view().seats.c1).toMatchObject({ state: 'connected', vitals: { hp: 12 } });
    expect(w.wires).toHaveLength(2);
  });

  it('a que não volta é refeita sem o mestre tocar em nada', async () => {
    const w = world();
    const { t, p } = await seated(w);
    w.cut();
    await settle(12000);
    await settle();
    expect(p.status()).toBe('on');
    expect(t.host.view()).toMatchObject({ asks: [], seats: { c1: { state: 'connected', vitals: { hp: 31 } } } });
    expect(t.seated).toHaveLength(2);
  });

  it('o jogador que recarrega entra na hora, mesmo com a ligação antiga viva do lado do mestre', async () => {
    const w = world();
    const { t, p } = await seated(w);
    const again = player(w, { secret: t.secret, pass: p.welcome.pass });
    again.guest.ask();
    await settle();
    expect(again.status()).toBe('on');
    expect(t.host.view().asks).toEqual([]);
  });

  it('sem o passe certo, quem usa o mesmo personagem depende do mestre', async () => {
    const w = world();
    const { t } = await seated(w);
    const other = player(w, { secret: t.secret, pass: newSecret() });
    other.guest.ask();
    await settle();
    expect(other.status()).toBe('lost');
    expect(t.host.view().asks).toHaveLength(1);
  });

  it('o mestre que recarrega recebe o jogador de volta', async () => {
    const w = world();
    const { t, p } = await seated(w);
    w.cut();
    w.box.deaf();
    const back = await table(w, { secret: t.secret, passes: t.passes });
    await settle(12000);
    await settle();
    expect(p.status()).toBe('on');
    expect(back.host.view().seats.c1).toMatchObject({ state: 'connected', vitals: { hp: 31 } });
  });

  it('um pedido de novo espera enquanto a ligação está boa do lado do mestre', async () => {
    const w = world();
    const { t, p } = await seated(w);
    w.wires.find((x) => x.role === 'guest').set('lost');
    await settle(12000);
    await settle();
    expect(p.status()).toBe('lost');
    expect(w.wires).toHaveLength(3);
    w.wires.find((x) => x.role === 'host').set('lost');
    await settle();
    expect(p.status()).toBe('on');
    expect(t.host.view().seats.c1.state).toBe('connected');
  });

  it('o jogador que sai some do lado do mestre, e volta sem novo aceite', async () => {
    const w = world();
    const { t, p } = await seated(w);
    p.guest.leave();
    await settle();
    expect(t.host.view().seats).toEqual({});
    const back = player(w, { secret: t.secret, pass: p.welcome.pass, knock: true });
    back.guest.ask();
    await settle();
    expect(back.status()).toBe('on');
    expect(t.came).toEqual([['Brunhilde', false], ['Brunhilde', true]]);
  });

  it('antes de o mestre abrir, o jogador sabe qual é a campanha e entra sozinho quando ela abre', async () => {
    const w = world();
    const { t, p } = await seated(w);
    await t.host.end();
    await settle(1000);
    for (const pass of [p.welcome.pass, null]) {
      const early = player(w, { secret: t.secret, pass, knock: true });
      early.guest.ask();
      await settle();
      expect(early.guest.view()).toMatchObject({ status: 'closed', name: 'The Drowned Mine' });
      const next = await table(w, { secret: t.secret, passes: t.passes });
      await settle(10000);
      await settle();
      expect(early.status()).toBe(pass ? 'on' : 'waiting');
      early.guest.leave();
      await next.host.end();
      await settle(1000);
    }
  });

  it('a página do mestre que fecha não tira ninguém da mesa, mas quem chega vê fechado', async () => {
    const w = world();
    const { t, p } = await seated(w);
    t.host.away();
    w.cut();
    w.box.deaf();
    await settle(12000);
    expect(p.status()).toBe('lost');
    const late = player(w, { secret: t.secret, pass: null, knock: true });
    late.guest.ask();
    await settle();
    expect(late.status()).toBe('closed');
    late.guest.stop();
    await table(w, { secret: t.secret, passes: t.passes });
    await settle();
    await settle();
    expect(p.status()).toBe('on');
  });

  it('tirar da campanha avisa quem está ligado, e o passe deixa de valer', async () => {
    const w = world();
    const { t, p } = await seated(w);
    t.host.expel('c1');
    await settle(1000);
    expect(p.status()).toBe('removed');
    expect(t.passes).toEqual({});
    const back = player(w, { secret: t.secret, pass: p.welcome.pass, knock: true });
    back.guest.ask();
    await settle();
    expect(back.status()).toBe('waiting');
  });

  it('a chave nova chega a quem está ligado e a quem tem o passe, e a mais ninguém', async () => {
    const w = world();
    const { t, p } = await seated(w);
    const old = { secret: t.secret, pass: p.welcome.pass };
    const next = newSecret();
    await t.host.rekey(next);
    await settle();
    expect(p.status()).toBe('on');
    expect(p.welcome.secret).toBe(next);
    w.cut();
    await settle(12000);
    await settle();
    await settle();
    expect(p.status()).toBe('on');
    p.guest.leave();
    await settle();
    const known = player(w, { ...old, knock: true });
    known.guest.ask();
    await settle();
    expect(known.status()).toBe('on');
    expect(known.welcome.secret).toBe(next);
    const photo = player(w, { secret: old.secret, knock: true });
    photo.guest.ask();
    await settle();
    expect(photo.status()).toBe('expired');
  });

  it('duas trocas de chave seguidas, e o passe novo de quem mudou de campanha', async () => {
    const w = world();
    const [a, b, c] = [newSecret(), newSecret(), newSecret()];
    const [pass, other] = [newSecret(), newSecret()];
    const { createMailbox } = w.make;
    await forwardRoom({ base: 'x', from: { secret: a, passes: { c1: pass } }, to: { secret: b, passes: { c1: pass } }, createMailbox });
    await forwardRoom({ base: 'x', from: { secret: b, passes: { c1: pass } }, to: { secret: c, passes: { c1: other } }, createMailbox });
    await shutRoom({ base: 'x', secret: c, note: { name: 'Third' }, createMailbox });
    expect(await lookAt({ base: 'x', secret: a, pass, createMailbox })).toMatchObject({ secret: c, pass: other, mark: { name: 'Third' } });
  });

  it('o fim avisa quem está ligado, e quem dormia descobre ao voltar', async () => {
    const w = world();
    const { t, p } = await seated(w);
    await t.host.end();
    await settle(1000);
    expect(p.status()).toBe('ended');
    const late = player(w, { secret: t.secret, pass: p.welcome.pass });
    late.guest.ask();
    await settle();
    expect(late.status()).toBe('ended');
  });

  it('sem o serviço, o pedido diz que não deu', async () => {
    const w = world();
    const t = await table(w);
    w.box.down = true;
    const p = player(w, t);
    p.guest.ask();
    await settle();
    expect(p.status()).toBe('offline');
  });

  it('o jogador aceito que não acha o mestre fica tentando', async () => {
    const w = world();
    const t = await table(w);
    const p = player(w, t);
    w.box.apart = true;
    p.guest.ask();
    await settle();
    await t.host.accept(t.host.view().asks[0].id);
    await settle();
    expect(p.status()).toBe('linking');
    expect(t.host.view().seats.c1.state).toBe('linking');
  });

  it('a mesa chega a quem está, a quem volta, e só quando muda', async () => {
    const w = world();
    const { t, p } = await seated(w);
    const now = { round: 1 };
    const show = () => t.host.table((id) => ({ t: 'table', fight: 'f', rows: [{ key: 'p:1', name: id }], you: 'p:1', turn: 'p:1', round: now.round }));
    show();
    expect(p.table).toMatchObject({ fight: 'f', round: 1, you: 'p:1' });
    p.table = null;
    show();
    expect(p.table).toBe(null);
    w.cut();
    now.round = 2;
    show();
    expect(p.table).toBe(null);
    w.heal();
    expect(p.table).toMatchObject({ round: 2 });
  });

  it('cada retrato vai uma vez, volta a quem religa, e só uma imagem pequena vale', async () => {
    const img = (x) => `data:image/webp;base64,${x}`;
    const w = world();
    const { t, p } = await seated(w);
    p.guest.setFace(img('AAAA'));
    p.guest.setFace(img('AAAA'));
    expect(t.faces).toEqual([['Brunhilde', img('AAAA')]]);
    t.host.faces({ 'm:Ogre|XMM': img('BBBB'), 'n:1': null });
    t.host.faces({ 'm:Ogre|XMM': img('BBBB'), 'n:2': 'https://example.com/a.webp' });
    expect(p.faces).toEqual([['m:Ogre|XMM', img('BBBB')], ['n:1', null]]);
    p.faces = [];
    w.cut();
    w.heal();
    expect(p.faces).toEqual([['m:Ogre|XMM', img('BBBB')], ['n:1', null]]);
    expect(t.faces).toHaveLength(1);
  });

  it('o que o jogador faz com a ligação caída chega uma vez, mesmo recarregando os dois lados', async () => {
    const w = world();
    const { t, p } = await seated(w);
    p.guest.say({ t: 'initiative', total: 17 });
    expect(t.said).toEqual([['c1', { t: 'initiative', total: 17 }]]);
    w.cut();
    p.guest.say({ t: 'endTurn', fight: 'f', round: 2 });
    expect(t.said).toHaveLength(1);
    w.box.deaf();
    const back = await table(w, { secret: t.secret, passes: t.passes, trays: t.trays });
    const again = player(w, { secret: t.secret, pass: p.welcome.pass, tray: p.tray });
    again.guest.ask();
    await settle();
    expect(again.status()).toBe('on');
    expect(back.said).toEqual([['c1', { t: 'endTurn', fight: 'f', round: 2 }]]);
    await settle(9000);
    expect(back.said).toHaveLength(1);
  });

  it('pelos dois códigos, sem serviço nenhum', async () => {
    const w = world();
    const t = await table(w, { base: null });
    const p = player(w, { secret: null, base: null });
    const answer = await p.guest.enterByCode(await t.host.showCode());
    await t.host.readAnswer(answer);
    await settle();
    p.guest.publish(VITALS);
    expect(p.status()).toBe('on');
    expect(p.welcome).toMatchObject({ adventure: 'The Drowned Mine', secret: null });
    expect(t.host.view().seats.c1).toMatchObject({ state: 'connected', vitals: { ac: 18 } });
    await t.host.end();
    await settle(1000);
    expect(p.status()).toBe('ended');
  });
});
