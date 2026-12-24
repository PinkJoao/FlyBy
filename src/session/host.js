// =============================================================================
// host: o lado do mestre na sessão, com um lugar para cada jogador
// =============================================================================
// O QUE FAZ
//   Escuta os pedidos que chegam à sala, espera o mestre aceitar ou recusar, abre a ligação direta de cada jogador aceito e
//   guarda os sinais que ele manda. Quem já foi aceito e volta com a prova do passe entra sozinho.
//
// FUNÇÕES
//   createHost({ secret, base, passes, trays, adventure, onChange, onSeat, onPasses, onTrays, onSay, deps }): a sessão. `onSay(id, msg)`
//     recebe, uma vez cada, o que os jogadores mandam pela caixa numerada (session/tray). `onFace(hello, src)`: o retrato de um deles.
//     open(): começa a escutar. view(): { asks, seats, net }.
//     accept(id), refuse(id): a resposta do mestre a um pedido.
//     showCode(), readAnswer(code): a entrada pelos dois códigos, sem o serviço.
//     table(fn): a mesa de cada jogador (`fn(characterId)` devolve a mensagem), mandada a quem mudou e a quem volta.
//     faces({ chave: src }): os retratos de quem está na mesa; cada um vai uma vez a cada jogador, e de novo a quem volta (null apaga).
//     show({ id, src }): uma imagem a todos (session/picture), e a quem voltar depois; false se ela não pode ir.
//     say(id, msg): uma mensagem numerada a um jogador; espera na caixa se ele está fora. pending(id): quantas ele não confirmou.
//     stop(): larga tudo sem avisar ninguém, para outra aba assumir.
//     end(): avisa os jogadores, fecha as ligações e deixa a sala marcada como encerrada.
//   endedMark(id): onde fica essa marca na sala.
//   Por dentro: linkFor(seat), moved(seat, link), heard(seat, link, raw), sit(hello, link), admit(ask), onAsk(id, text), free(seat),
//     trayOf(id), a caixa de um jogador; tell(seat), a mesa dele, se mudou; greet(seat, link), o que se diz a cada ligação que abre;
//     paint(seat), a imagem de agora; face(seat), os retratos que ele ainda não tem.
//
// DECISÕES E ARMADILHAS
//   - Um pedido "de novo" (`again`) vem de quem ainda tenta a ligação antiga: ele espera enquanto ela estiver boa deste lado,
//     senão a nova derrubaria a que acabou de voltar.
//   - A ligação avisa a cada segundo (o tempo de ida e volta): a tela só é avisada quando o estado do lugar muda.
//   - Um pedido novo do mesmo personagem toma o lugar do anterior na lista: quem toca "Ask again" não aparece duas vezes.
//   - O passe e o segredo só vão pela ligação direta. O segredo vai também para quem entrou pelos dois códigos, que assim
//     pode voltar pelo serviço.
//   - A caixa numerada é do jogador, não do lugar: o lugar é refeito a cada volta, e a caixa atravessa todas, até ele sair.
//   - `bye` precisa de um instante para sair antes de a ligação fechar.
// -----------------------------------------------------------------------------

import { readHello, readMessage } from '../engine/session';
import { createLink } from './link';
import { createMailbox } from './mailbox';
import { cutPicture } from './picture';
import { newSecret, openRoom, proofOf } from './room';
import { createTray } from './tray';

const BYE_MS = 400;
const BEAT_MS = 2000;

/** Onde fica a marca de sessão encerrada: na resposta com o nome da própria sala. */
export const endedMark = (id) => id;

/**
 * O lado do mestre.
 * @param {{ secret: string, base: string|null, passes?: Record<string, string>, trays?: Record<string, object>, adventure: () => string,
 *   onChange?: () => void, onSeat?: (hello: object) => void, onPasses?: (passes: object) => void, onTrays?: (trays: object) => void,
 *   onSay?: (characterId: string, msg: object) => void, onFace?: (hello: object, src: string|null) => void, deps?: object }} opts
 */
export function createHost({ secret, base, passes = {}, trays: savedTrays = {}, adventure, onChange = () => {}, onSeat = () => {}, onPasses = () => {}, onTrays = () => {}, onSay = () => {}, onFace = () => {}, deps = {} }) {
  const make = { createLink, createMailbox, ...deps };
  const asks = new Map();
  const seats = new Map();
  const kept = { ...passes };
  const keptTrays = { ...savedTrays };
  const trays = new Map();
  let room = null;
  let box = null;
  let stop = null;
  let net = null;
  let codeSeat = null;
  let done = false;
  let tableOf = null;
  let pieces = [];
  let faces = {};

  const trayOf = (id) => {
    if (!trays.has(id)) {
      trays.set(id, createTray({
        saved: keptTrays[id] ?? null,
        send: (raw) => seats.get(id)?.link?.send(raw) ?? false,
        deliver: (raw) => {
          const msg = readMessage(raw);
          if (msg) onSay(id, msg);
        },
        onSave: (box) => {
          keptTrays[id] = box;
          onTrays({ ...keptTrays });
        },
      }));
    }
    return trays.get(id);
  };

  const tell = (seat) => {
    const msg = seat.hello && tableOf?.(seat.hello.id);
    const said = JSON.stringify(msg);
    if (msg && said !== seat.told && seat.link?.send(msg)) seat.told = said;
  };

  const face = (seat) => {
    for (const [key, src] of Object.entries(faces)) {
      if (seat.faced[key] !== src && seat.link?.send({ t: 'face', key, src })) seat.faced[key] = src;
    }
  };

  const paint = (seat) => pieces.every((m) => seat.link?.send(m));

  const greet = (seat, link) => {
    link.send({ t: 'welcome', adventure: adventure(), pass: kept[seat.hello.id], secret: base ? secret : null });
    seat.told = null;
    seat.faced = {};
    tell(seat);
    face(seat);
    trayOf(seat.hello.id).resend();
    paint(seat);
  };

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
    if (next === 'connected' && seat.hello) greet(seat, link);
    if (next !== 'connected' && seat.waiting) admit(seat.waiting).catch(() => {});
    onChange();
  };

  const sit = (hello, seat) => {
    const before = seats.get(hello.id);
    if (before && before !== seat) free(before);
    seat.hello = hello;
    seat.vitals ??= before?.vitals ?? null;
    seat.face ??= before?.face ?? null;
    seats.set(hello.id, seat);
    if (!kept[hello.id]) {
      kept[hello.id] = newSecret();
      onPasses({ ...kept });
    }
    onSeat(hello);
    onChange();
  };

  const heard = (seat, link, raw) => {
    if (seat.link !== link || (seat.hello && trayOf(seat.hello.id).take(raw))) return;
    const msg = readMessage(raw);
    if (msg?.t === 'hello' && !seat.hello) {
      if (codeSeat === seat) codeSeat = null;
      sit(msg.hello, seat);
      greet(seat, link);
    }
    if (msg?.t === 'vitals') {
      seat.vitals = msg.vitals;
      onChange();
    }
    if (msg?.t === 'face' && seat.hello && seat.face !== msg.src) {
      seat.face = msg.src;
      onFace(seat.hello, msg.src);
      onChange();
    }
    if (msg?.t === 'bye' && seat.hello) {
      seats.delete(seat.hello.id);
      delete kept[seat.hello.id];
      delete keptTrays[seat.hello.id];
      trays.delete(seat.hello.id);
      onPasses({ ...kept });
      onTrays({ ...keptTrays });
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
    const seat = { hello: null, vitals: null, face: null, faced: {}, state: 'linking', seen: null, joined: false, waiting: null };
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

  const timer = setInterval(() => {
    for (const seat of seats.values()) if (seat.state === 'connected') trayOf(seat.hello.id).beat();
  }, BEAT_MS);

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
      codeSeat = { hello: null, vitals: null, face: null, faced: {}, state: 'linking', seen: null, joined: false, waiting: null };
      return linkFor(codeSeat).invite();
    },
    readAnswer: (code) => codeSeat.link.accept(code),
    view: () => ({
      asks: [...asks.values()].map(({ id, hello }) => ({ id, hello })),
      seats: Object.fromEntries([...seats].map(([id, { hello, vitals, face: src, state, seen }]) => [id, { hello, vitals, face: src, state, seen }])),
      net,
    }),
    table(fn) {
      tableOf = fn;
      for (const seat of seats.values()) tell(seat);
    },
    faces(next) {
      faces = { ...faces, ...next };
      for (const seat of seats.values()) if (seat.state === 'connected') face(seat);
    },
    show(picture) {
      pieces = cutPicture(picture);
      for (const seat of seats.values()) if (seat.state === 'connected') paint(seat);
      return pieces.length > 0;
    },
    say: (id, msg) => trayOf(id).push(msg),
    pending: (id) => trays.get(id)?.pending() ?? 0,
    stop() {
      done = true;
      clearInterval(timer);
      stop?.();
      for (const seat of [...seats.values(), ...(codeSeat ? [codeSeat] : [])]) free(seat);
    },
    async end() {
      if (done) return;
      done = true;
      clearInterval(timer);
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
