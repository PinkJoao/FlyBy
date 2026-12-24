// =============================================================================
// host: o lado do mestre na sessão, com um lugar para cada jogador
// =============================================================================
// O QUE FAZ
//   Escuta os pedidos que chegam à sala, espera o mestre aceitar ou recusar, abre a ligação direta de cada jogador aceito e
//   guarda os sinais que ele manda. Quem já foi aceito e volta com a prova do passe entra sozinho.
//
// FUNÇÕES
//   createHost({ secret, base, passes, adventure, onChange, onSeat, onPasses, deps }): a sessão.
//     open(): começa a escutar. view(): { asks, seats, net }.
//     accept(id), refuse(id): a resposta do mestre a um pedido.
//     showCode(), readAnswer(code): a entrada pelos dois códigos, sem o serviço.
//     stop(): larga tudo sem avisar ninguém, para outra aba assumir.
//     end(): avisa os jogadores, fecha as ligações e deixa a sala marcada como encerrada.
//   endedMark(id): onde fica essa marca na sala.
//   Por dentro: linkFor(seat), moved(seat, link), heard(seat, link, raw), sit(hello, link), admit(ask), onAsk(id, text), free(seat).
//
// DECISÕES E ARMADILHAS
//   - Um pedido "de novo" (`again`) vem de quem ainda tenta a ligação antiga: ele espera enquanto ela estiver boa deste lado,
//     senão a nova derrubaria a que acabou de voltar.
//   - A ligação avisa a cada segundo (o tempo de ida e volta): a tela só é avisada quando o estado do lugar muda.
//   - Um pedido novo do mesmo personagem toma o lugar do anterior na lista: quem toca "Ask again" não aparece duas vezes.
//   - O passe e o segredo só vão pela ligação direta. O segredo vai também para quem entrou pelos dois códigos, que assim
//     pode voltar pelo serviço.
//   - `bye` precisa de um instante para sair antes de a ligação fechar.
// -----------------------------------------------------------------------------

import { readHello, readMessage } from '../engine/session';
import { createLink } from './link';
import { createMailbox } from './mailbox';
import { newSecret, openRoom, proofOf } from './room';

const BYE_MS = 400;

/** Onde fica a marca de sessão encerrada: na resposta com o nome da própria sala. */
export const endedMark = (id) => id;

/**
 * O lado do mestre.
 * @param {{ secret: string, base: string|null, passes?: Record<string, string>, adventure: () => string, onChange?: () => void,
 *   onSeat?: (hello: object) => void, onPasses?: (passes: object) => void, deps?: object }} opts
 */
export function createHost({ secret, base, passes = {}, adventure, onChange = () => {}, onSeat = () => {}, onPasses = () => {}, deps = {} }) {
  const make = { createLink, createMailbox, ...deps };
  const asks = new Map();
  const seats = new Map();
  const kept = { ...passes };
  let room = null;
  let box = null;
  let stop = null;
  let net = null;
  let codeSeat = null;
  let done = false;

  const free = (seat) => {
    seat.link?.close();
    seat.link = null;
  };

  const moved = (seat, link) => {
    if (seat.link !== link) return;
    const { state } = link.view();
    const next = state === 'connected' ? 'connected' : seat.joined ? 'lost' : 'linking';
    if (next === 'connected') {
      seat.seen = Date.now();
      seat.joined = true;
    }
    if (next === seat.state) return;
    seat.state = next;
    if (next === 'connected' && seat.hello) link.send({ t: 'welcome', adventure: adventure(), pass: kept[seat.hello.id], secret: base ? secret : null });
    if (next !== 'connected' && seat.waiting) admit(seat.waiting).catch(() => {});
    onChange();
  };

  const sit = (hello, seat) => {
    const before = seats.get(hello.id);
    if (before && before !== seat) free(before);
    seat.hello = hello;
    seat.vitals ??= before?.vitals ?? null;
    seats.set(hello.id, seat);
    if (!kept[hello.id]) {
      kept[hello.id] = newSecret();
      onPasses({ ...kept });
    }
    onSeat(hello);
    onChange();
  };

  const heard = (seat, link, raw) => {
    if (seat.link !== link) return;
    const msg = readMessage(raw);
    if (msg?.t === 'hello' && !seat.hello) {
      if (codeSeat === seat) codeSeat = null;
      sit(msg.hello, seat);
      link.send({ t: 'welcome', adventure: adventure(), pass: kept[msg.hello.id], secret: base ? secret : null });
    }
    if (msg?.t === 'vitals') {
      seat.vitals = msg.vitals;
      onChange();
    }
    if (msg?.t === 'bye' && seat.hello) {
      seats.delete(seat.hello.id);
      delete kept[seat.hello.id];
      onPasses({ ...kept });
      free(seat);
      onChange();
    }
  };

  const linkFor = (seat) => {
    const link = make.createLink({ role: 'host', onChange: () => moved(seat, link), onMessage: (raw) => heard(seat, link, raw) });
    seat.link = link;
    return link;
  };

  const drop = (id) => box.dropAsk(id).catch(() => {});

  const admit = async (ask) => {
    const before = seats.get(ask.hello.id);
    if (before) before.waiting = null;
    const seat = { hello: null, vitals: null, state: 'linking', seen: null, joined: false, waiting: null };
    try {
      const code = await linkFor(seat).join(ask.code);
      if (done) {
        free(seat);
        return;
      }
      sit(ask.hello, seat);
      await box.putReply(ask.id, await room.seal(`reply:${ask.id}`, { ok: true, code }));
      drop(ask.id);
    } catch (e) {
      free(seat);
      if (seats.get(ask.hello.id) === seat) seats.delete(ask.hello.id);
      onChange();
      throw e;
    }
  };

  const onAsk = async (id, text) => {
    if (text == null) {
      for (const seat of seats.values()) if (seat.waiting?.id === id) seat.waiting = null;
      if (asks.delete(id)) onChange();
      return;
    }
    const raw = await room.open(`ask:${id}`, text);
    const hello = readHello(raw?.hello);
    if (done || !hello || typeof raw.code !== 'string') return;
    const ask = { id, hello, code: raw.code };
    const pass = kept[hello.id];
    if (pass && raw.proof === (await proofOf(pass, raw.code))) {
      const seat = seats.get(hello.id);
      if (raw.again && seat?.state === 'connected') seat.waiting = ask;
      else admit(ask).catch(() => {});
      return;
    }
    for (const other of asks.values()) {
      if (other.hello.id !== hello.id) continue;
      asks.delete(other.id);
      drop(other.id);
    }
    asks.set(id, ask);
    onChange();
  };

  return {
    async open() {
      if (!base) return;
      room = await openRoom(secret);
      if (done) return;
      box = make.createMailbox({ base, room: room.id });
      stop = box.watchAsks((id, text) => { onAsk(id, text); }, (on) => {
        if (net === on) return;
        net = on;
        onChange();
      });
    },
    async accept(id) {
      const ask = asks.get(id);
      if (!ask) return;
      asks.delete(id);
      onChange();
      try {
        await admit(ask);
      } catch (e) {
        asks.set(id, ask);
        onChange();
        throw e;
      }
    },
    async refuse(id) {
      const ask = asks.get(id);
      if (!ask) return;
      asks.delete(id);
      onChange();
      await box.putReply(id, await room.seal(`reply:${id}`, { ok: false })).catch(() => {});
      drop(id);
    },
    showCode() {
      if (codeSeat) free(codeSeat);
      codeSeat = { hello: null, vitals: null, state: 'linking', seen: null, joined: false, waiting: null };
      return linkFor(codeSeat).invite();
    },
    readAnswer: (code) => codeSeat.link.accept(code),
    view: () => ({
      asks: [...asks.values()].map(({ id, hello }) => ({ id, hello })),
      seats: Object.fromEntries([...seats].map(([id, { hello, vitals, state, seen }]) => [id, { hello, vitals, state, seen }])),
      net,
    }),
    stop() {
      done = true;
      stop?.();
      for (const seat of [...seats.values(), ...(codeSeat ? [codeSeat] : [])]) free(seat);
    },
    async end() {
      if (done) return;
      done = true;
      stop?.();
      const open = [...seats.values(), ...(codeSeat ? [codeSeat] : [])];
      for (const seat of open) seat.link?.send({ t: 'bye' });
      setTimeout(() => open.forEach(free), BYE_MS);
      if (!box) return;
      await box.clear();
      await box.putReply(endedMark(room.id), await room.seal('ended', true));
    },
  };
}
