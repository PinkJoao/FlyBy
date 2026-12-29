// =============================================================================
// table.test: mestre e jogador numa sessão inteira, com a ligação e o correio de mentira
// =============================================================================
// O QUE FAZ
//   Os dois lados de verdade (host, guest e a cifra da sala) sobre uma ligação e um correio de mentira: entrar, ser
//   recusado, mandar os sinais, cair e voltar sozinho, recarregar um dos lados, sair e encerrar.
//
// FUNÇÕES
//   world(): o correio e as ligações de um teste (session/fakeNet).
//   table(w, opts): um mestre aberto e o que ele anotou. player(w, opts): um jogador e o que ele anotou.
//   seated(w): um jogador já aceito.
//   settle(ms): deixa as promessas e o relógio andarem. quiet(): espera a cifra acabar, demore o que demorar.
//
// DECISÕES E ARMADILHAS
//   - A cifra do navegador resolve fora do relógio falso, e demora mais num PC cheio: `quiet` conta as contas abertas em vez de esperar uns
//     milissegundos, e o relógio anda aos pedaços, com a cifra em dia a cada um.
// -----------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeNet as world } from './fakeNet';
import { createGuest } from './guest';
import { createHost, forwardRoom, lookAt, shutRoom } from './host';
import { newSecret } from './room';

const HELLO = { v: 1, id: 'c1', name: 'Brunhilde', level: 5, classes: 'Paladin' };
const VITALS = { t: 'vitals', hp: 31, max: 44, temp: 0, ac: 18, conditions: [], concentration: null };
const STEP = 500;
const realImmediate = globalThis.setImmediate;
const { subtle } = globalThis.crypto;
let busy = 0;

async function quiet() {
  for (let calm = 0; calm < 4; calm = busy ? 0 : calm + 1) await new Promise((r) => { realImmediate(r); });
}

async function settle(ms = 0) {
  await quiet();
  for (let left = ms; left > 0; left -= STEP) {
    await vi.advanceTimersByTimeAsync(Math.min(left, STEP));
    await quiet();
  }
  await vi.advanceTimersByTimeAsync(0);
  await quiet();
}

async function table(w, { secret = newSecret(), passes = {}, trays = {}, base = 'x' } = {}) {
  const t = { secret, passes, trays, seated: [], said: [], faces: [], came: [], pics: [] };
  t.host = createHost({
    secret, base, passes, trays, adventure: () => 'The Drowned Mine', campaign: 'camp', onSeat: (h) => t.seated.push(h.name), onCome: (h, byPass) => t.came.push([h.name, byPass]), onPasses: (p) => { t.passes = p; }, deps: w.make,
    onTrays: (x) => { t.trays = JSON.parse(JSON.stringify(x)); },
    onSay: (id, m) => t.said.push([id, m]),
    onFace: (h, src) => t.faces.push([h.name, src]),
    onPicture: (from, pic) => t.pics.push({ ...pic, from, at: Date.now() }),
    pics: () => t.pics,
  });
  await t.host.open();
  return t;
}

function player(w, { secret, pass = null, knock = false, tray = null, base = 'x' }) {
  const p = { welcome: null, table: null, tray, faces: [], pics: [], heard: [], scenery: null };
  p.guest = createGuest({ secret, base, pass, knock, tray, hello: HELLO, onWelcome: (x) => { p.welcome = x; }, onTable: (x) => { p.table = x; }, onFace: (key, src) => p.faces.push([key, src]), onSay: (m) => p.heard.push(m), onPicture: (pic) => p.pics.push(pic), onScenery: (x) => { p.scenery = x; }, pics: () => p.pics, onTray: (x) => { p.tray = JSON.parse(JSON.stringify(x)); }, deps: w.make });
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

beforeEach(() => {
  vi.useFakeTimers();
  busy = 0;
  for (const name of ['importKey', 'deriveBits', 'deriveKey', 'encrypt', 'decrypt', 'sign']) {
    const real = subtle[name].bind(subtle);
    vi.spyOn(subtle, name).mockImplementation((...a) => {
      busy += 1;
      return real(...a).finally(() => { busy -= 1; });
    });
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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

  it('quanto durou o silêncio: uma piscada, uma ausência e uma página recarregada', async () => {
    const w = world();
    const { t, p } = await seated(w);
    await settle(5000);
    w.cut();
    await settle(1500);
    w.heal();
    await settle();
    expect(p.guest.view().gap).toBe(1500);
    w.cut();
    await settle(60_000);
    expect(p.status()).toBe('on');
    expect(p.guest.view().gap).toBeGreaterThan(5000);
    p.guest.stop();
    const back = player(w, { ...p.welcome, tray: p.tray });
    back.guest.ask();
    await settle();
    expect(back.status()).toBe('on');
    expect(back.guest.view().gap).toBe(Infinity);
    t.host.close?.();
  });

  it('a volta que pisca é a mesma volta: a ausência não vira zero', async () => {
    const w = world();
    const { p } = await seated(w);
    p.guest.stop();
    const back = player(w, { ...p.welcome, tray: p.tray });
    const seen = [];
    back.guest.ask();
    for (let i = 0; i < 400 && back.status() !== 'on'; i += 1) await settle(20);
    seen.push(back.guest.view().gap);
    w.cut();
    w.heal();
    seen.push(back.guest.view().gap);
    await settle(5000);
    w.cut();
    await settle(1500);
    w.heal();
    await settle();
    seen.push(back.guest.view().gap);
    expect(seen).toEqual([Infinity, Infinity, 1500]);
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

  it('o mestre fica sabendo que o jogador aceito não se achou com ele', async () => {
    const w = world();
    w.box.apart = true;
    const t = await table(w);
    const p = player(w, t);
    p.guest.ask();
    await settle();
    await t.host.accept(t.host.view().asks[0].id);
    await settle();
    expect(t.host.view().seats.c1.state).toBe('linking');
    await settle(25000);
    expect(t.host.view().seats.c1.state).toBe('failed');
  });

  it('quem trocou de rede pede de novo assim que a queda aparece', async () => {
    const w = world();
    const { p } = await seated(w);
    p.guest.rush();
    w.cut();
    await settle(2000);
    await settle();
    expect(p.status()).toBe('on');
  });

  it('o convite que ninguém respondeu é o mesmo ao reabrir a janela', async () => {
    const t = await table(world());
    const code = await t.host.showCode();
    expect(await t.host.showCode()).toBe(code);
    expect(await t.host.showCode(true)).not.toBe(code);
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

  it('a mensagem chega aos dois lados uma vez, também a dita com a ligação caída', async () => {
    const w = world();
    const { t, p } = await seated(w);
    expect(p.welcome.chat).toBe(true);
    const say = (id, say) => ({ t: 'say', line: { id, who: 'x', say } });
    p.guest.say(say('1', 'hello'));
    t.host.say('c1', say('2', 'hi'));
    w.cut();
    p.guest.say(say('3', 'still here?'));
    t.host.say('c1', say('4', 'yes'));
    w.heal();
    await settle(9000);
    expect(t.said.map(([, m]) => m.line.say)).toEqual(['hello', 'still here?']);
    expect(p.heard.map((m) => m.line.say)).toEqual(['hi', 'yes']);
  });

  it('a imagem mostrada com alguém fora da mesa chega quando ele volta, dos dois lados, e nenhuma vai duas vezes', async () => {
    const src = `data:image/webp;base64,${'A'.repeat(40_000)}`;
    const w = world();
    const { t, p } = await seated(w);
    const show = (id) => {
      t.pics.push({ id, src, who: 'The DM', at: Date.now() });
      t.host.show({ id, src, who: 'The DM' });
    };
    show('d1');
    expect(p.pics.map((x) => x.id)).toEqual(['d1']);
    w.cut();
    show('d2');
    show('d3');
    const mine = { id: 'p1', src, mine: true, at: Date.now() };
    p.pics.push(mine);
    p.guest.show(mine);
    w.heal();
    await settle(9000);
    expect(p.pics.map((x) => x.id).sort()).toEqual(['d1', 'd2', 'd3', 'p1']);
    expect(t.pics.filter((x) => x.from).map((x) => [x.id, x.from])).toEqual([['p1', 'c1']]);
    expect(t.pics.find((x) => x.id === 'p1').src).toBe(src);
  });

  it('o cenário vai a quem está e a quem volta, e cada imagem uma vez', async () => {
    const src = 'data:image/webp;base64,AAAA';
    const w = world();
    const { t, p } = await seated(w);
    t.host.dress([{ id: 's1', src, now: true, pinned: false }]);
    expect(p.pics.map((x) => [x.id, x.quiet])).toEqual([['s1', true]]);
    expect(p.scenery).toEqual([{ id: 's1', now: true, pinned: false }]);
    w.cut();
    t.host.dress([{ id: 's2', src, now: true, pinned: false }, { id: 's1', src, now: false, pinned: true }]);
    w.heal();
    expect(p.pics.map((x) => x.id)).toEqual(['s1', 's2']);
    expect(p.scenery.map((x) => x.id)).toEqual(['s2', 's1']);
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

  it('sem internet, quem já era da mesa pode ler um código, e volta', async () => {
    const w = world();
    const { t, p } = await seated(w);
    w.box.down = true;
    p.guest.stop();
    const back = player(w, { ...p.welcome, tray: p.tray });
    back.guest.ask();
    await settle(1000);
    expect(back.guest.view()).toMatchObject({ status: 'lost', fresh: true });
    await t.host.readAnswer(await back.guest.enterByCode(await t.host.showCode()));
    await settle();
    expect(back.guest.view()).toMatchObject({ status: 'on', fresh: false });
    expect(t.host.view().seats.c1.state).toBe('connected');
  });

  it('pelos dois códigos, sem serviço nenhum', async () => {
    const w = world();
    const t = await table(w, { base: null });
    const p = player(w, { secret: null, base: null });
    const answer = await p.guest.enterByCode(await t.host.showCode());
    expect(t.host.view().used).toBe(0);
    await t.host.readAnswer(answer);
    await settle();
    p.guest.publish(VITALS);
    expect(p.status()).toBe('on');
    expect(t.host.view().used).toBe(1);
    expect(p.welcome).toMatchObject({ adventure: 'The Drowned Mine', secret: null });
    expect(t.host.view().seats.c1).toMatchObject({ state: 'connected', vitals: { ac: 18 } });
    await t.host.end();
    await settle(1000);
    expect(p.status()).toBe('ended');
  });
});
