// =============================================================================
// fakeNet: a ligação e o correio de mentira dos testes da sessão
// =============================================================================
// O QUE FAZ
//   No lugar da WebRTC e do serviço de entrada, para os testes provocarem quedas: a ligação cai, volta, engole mensagens sem avisar, e o
//   correio some.
//
// FUNÇÕES
//   fakeNet(): { make, wires, box, cut(), heal(), swallow(), orphans() }. `make` é { createLink, createMailbox }, como session/host e session/guest os
//     pedem. cut(): a queda que os dois lados percebem. swallow(): a que ninguém percebeu ainda: o que se manda sai sem erro e se perde. heal(): a
//     mesma ligação volta. orphans(): quem ficou ligado a uma página que morreu percebe. `box.down`: sem o serviço; `box.apart`: os dois não se acham; `box.deaf()`: a página de quem escutava morreu.
//
// DECISÕES E ARMADILHAS
//   - Fechar um lado não avisa o outro, como na rede: ele só percebe no próximo cut().
// -----------------------------------------------------------------------------

export function fakeNet() {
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
    const me = { role, state: 'idle', peer: null, onMessage, seen: 0, gap: 0, set(s) { if (me.state !== s && me.state !== 'closed') { if (s === 'lost') me.seen = Date.now(); if (s === 'connected') { me.gap = me.seen ? Date.now() - me.seen : 0; me.seen = Date.now(); } me.state = s; onChange(); } } };
    return {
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
        if (!me.mute && !['closed', 'lost'].includes(me.peer.state)) me.peer.onMessage(raw);
        return true;
      },
      view: () => ({ state: me.state, unheard: false, seen: me.seen, gap: me.gap }),
      gateway: () => undefined,
      close: () => { me.set('closed'); },
    };
  };
  const live = () => wires.filter((w) => w.state === 'connected');
  return {
    box,
    wires,
    make: { createLink, createMailbox: box.create },
    swallow: () => live().forEach((w) => { w.mute = true; }),
    orphans: () => live().filter((w) => w.peer.state === 'closed').forEach((w) => w.set('lost')),
    cut: () => live().forEach((w) => w.set('lost')),
    heal: () => {
      const back = wires.filter((w) => w.state === 'lost' && w.peer.state !== 'closed');
      back.forEach((w) => { w.mute = false; w.state = 'waking'; });
      back.forEach((w) => w.set('connected'));
    },
  };
}
