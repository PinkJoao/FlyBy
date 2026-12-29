// =============================================================================
// host: o lado do mestre na sessão, com um lugar para cada jogador
// =============================================================================
// O QUE FAZ
//   Escuta os pedidos que chegam à sala, espera o mestre aceitar ou recusar, abre a ligação direta de cada jogador aceito e
//   guarda os sinais que ele manda. Quem já foi aceito e volta com a prova do passe entra sozinho.
//
// FUNÇÕES
//   createHost({ secret, base, passes, trays, campaign, came, sat, adventure, onChange, onSeat, onCome, onBack, onPasses, onTrays, onSay, onWatch, onPicture, pics, relay, deps }): a sessão. `relay()` é o intermediário da mesa, ou null. `sat` é quem
//     estava na mesa antes de a página recarregar ({ id: { hello, vitals, seen } }): segue nela, como quem caiu. `onSeat(hello, before)`: quem sentou, ou
//     mudou de nome ou de nível. `onBack(id)`: caiu com esta página aberta e voltou. `onSay(id, msg)`
//     recebe, uma vez cada, o que os jogadores mandam pela caixa numerada (session/tray). `onFace(hello, src)`: o retrato de um deles. `onWatch(id, msg)`: um aviso na tela dele.
//     open(): começa a escutar. view(): { asks, seats, net, used, code }: `code` é a ligação que os dois códigos estão abrindo ({ state, reach }), ou null; o lugar com `state` 'failed' não se achou com este aparelho; `dropped` é quando ele perdeu o voo (engine/surroundings), ou null; `used` conta as entradas pelos dois códigos; em cada lugar, `queued` é o que ainda não chegou ao jogador.
//     accept(id), refuse(id): a resposta do mestre a um pedido.
//     showCode(fresh), readAnswer(code): a entrada pelos dois códigos, sem o serviço; o convite que ninguém respondeu é o mesmo, salvo `fresh`.
//     facts(): por onde passa cada ligação e quanto ela demora: { [personagem]: { kind, rtt } }.
//     table(fn): a mesa de cada jogador (`fn(characterId)` devolve a mensagem), mandada a quem mudou e a quem volta.
//     faces({ chave: src }): os retratos de quem está na mesa; cada um vai uma vez a cada jogador, e de novo a quem volta (null apaga).
//     dress([{ id, src, now, pinned }]): a imagem da cena e as fixadas, a todos os que dizem `have`: as versões antigas mostrariam a do cenário como nova.
//     show({ id, src, who, name }, from): uma imagem a todos (session/picture), menos a `from`, que a mandou; false se ela não pode ir. A última do mestre vai
//       também a quem voltar. `onPicture(id, pic)`: a de um jogador. `pics()`: as que o mestre tem ({ id, src, who, name, from, at }): a cada
//       ligação os dois lados dizem quais têm (`have`), e o outro manda as que faltam.
//     say(id, msg): uma mensagem numerada a um jogador; espera na caixa se ele está fora. pending(id): quantas ele não confirmou.
//     nudge(id, msg): só agora: se ele está fora, perde-se.
//     expel(id): tira um personagem da campanha, ligado ou não. rekey(secret): troca a chave com a mesa ligada.
//     expect(on): o convite está à vista: alguém pode pedir a qualquer momento.
//     away(), here(): a página do mestre está fechando, ou voltou.
//     stop(): larga tudo sem avisar ninguém, para outra aba assumir.
//     end(): avisa os jogadores, fecha as ligações e deixa a sala marcada como encerrada.
//   endedMark(id): onde fica essa marca na sala. shutRoom({ base, secret, note }): põe a marca, com o que ela diz.
//   forwardRoom({ base, from, to }): a sala antiga manda cada jogador, pelo passe dele, para a chave nova.
//   lookAt({ base, secret, pass, createMailbox }): a sala de um convite, já seguindo a troca de chave, e a marca dela.
//   Por dentro: linkFor(seat), moved(seat, link), heard(seat, link, raw), sit(hello, link), admit(ask), onAsk(id, text), free(seat),
//     trayOf(id), a caixa de um jogador; tell(seat), a mesa dele, se mudou; greet(seat, link), o que se diz a cada ligação que abre;
//     listen(), a escuta da sala; stir(), alguém deve chegar logo; paint(seat), a última imagem do mestre; painting(seat, pic), uma que faltava; owe(seat), todas as que ele disse não ter, na hora ou quando a ligação deste lado voltar (`owed`); dress(seat), o cenário; face(seat), os retratos que ele ainda não tem.
//
// DECISÕES E ARMADILHAS
//   - Um pedido "de novo" (`again`) vem de quem ainda tenta a ligação antiga: ele espera enquanto ela estiver boa deste lado,
//     senão a nova derrubaria a que acabou de voltar.
//   - O convite sem resposta fica de pé: mandado por mensagem, ele espera na conversa, e reabrir a janela não pode trocá-lo.
//   - Quem foi aceito e não se achou em `GIVE_UP_MS` aparece como tal: "Connecting" para sempre não dizia ao mestre que havia algo a fazer.
//   - A ligação avisa a cada segundo (o tempo de ida e volta): a tela só é avisada quando o estado do lugar muda.
//   - Um pedido novo do mesmo personagem toma o lugar do anterior na lista: quem toca "Ask again" não aparece duas vezes.
//   - O passe e o segredo só vão pela ligação direta. O segredo vai também para quem entrou pelos dois códigos, que assim
//     pode voltar pelo serviço.
//   - A caixa numerada é do jogador, não do lugar: o lugar é refeito a cada volta, e a caixa atravessa todas, até ele sair.
//   - A chave dura o quanto a campanha durar: quem sai da sessão guarda o passe e volta sem novo aceite; só `expel` o tira.
//   - A marca de encerrada sai quando a escuta abre, e de novo 5 s depois: ao recarregar, o aviso da página que fechou pode chegar
//     depois de a nova abrir. Ela diz { name }, com `away` (a página fechou sem encerrar: quem está na mesa espera) ou `old` (a chave
//     mudou). A versão anterior do app lê qualquer uma como encerrada.
//   - O texto de `away` fica pronto desde a abertura: uma página que fecha não espera a cifra.
//   - A escuta aberta conta no limite do serviço: ela só fica com o convite à vista e por `STIR_MS` depois de a sessão abrir, de um
//     pedido ou de uma queda. No resto do jogo o mestre pergunta de tempos em tempos, e quem volta espera uns segundos a mais.
//   - Um pedido de mais de 12 h é de quem desistiu: é apagado sem mostrar.
//   - Quem tem o passe acha a chave nova na sala antiga, num recado que só o passe dele abre. Quem só fotografou o QR, não.
//   - `bye` precisa de um instante para sair antes de a ligação fechar.
// -----------------------------------------------------------------------------

import { readHello, readMessage } from '../engine/session';
import { losesFlight } from '../engine/surroundings';
import { createLink } from './link';
import { createMailbox } from './mailbox';
import { createGather, cutPicture } from './picture';
import { newSecret, openRoom, proofOf } from './room';
import { createTray, waitingIn } from './tray';

const BYE_MS = 400;
const BEAT_MS = 2000;
const AGAIN_MS = 5000;
const GIVE_UP_MS = 25000;
const STIR_MS = 10 * 60 * 1000;
const OLD_MS = 12 * 60 * 60 * 1000;

/** Onde fica a marca de sessão encerrada: na resposta com o nome da própria sala. */
export const endedMark = (id) => id;

/** Marca uma sala como encerrada. */
export async function shutRoom({ base, secret, note, createMailbox: make = createMailbox }) {
  const room = await openRoom(secret);
  const box = make({ base, room: room.id });
  await box.dropReply(endedMark(room.id));
  await box.putReply(endedMark(room.id), await room.seal('ended', note));
}

/** A sala antiga manda cada jogador para a nova. */
export async function forwardRoom({ base, from, to, createMailbox: make = createMailbox }) {
  const box = make({ base, room: (await openRoom(from.secret)).id });
  await Promise.all(Object.entries(from.passes).filter(([id]) => to.passes[id]).map(async ([id, pass]) => {
    const own = await openRoom(pass);
    await box.dropReply(own.id);
    await box.putReply(own.id, await own.seal('moved', { secret: to.secret, pass: to.passes[id] }));
  }));
  await shutRoom({ base, secret: from.secret, note: { old: true }, createMailbox: make });
}

/** A sala de um convite e a marca dela, seguindo as trocas de chave. */
export async function lookAt({ base, secret, pass = null, createMailbox: make = createMailbox }) {
  const now = { secret, pass };
  for (;;) {
    const room = await openRoom(now.secret);
    const box = make({ base, room: room.id });
    const own = now.pass && (await openRoom(now.pass));
    const letter = own && (await box.readReply(own.id));
    const moved = letter && (await own.open('moved', letter));
    if (!moved || moved.secret === now.secret) {
      const mark = await box.readReply(endedMark(room.id));
      return { ...now, room, box, mark: mark ? await room.open('ended', mark) : null };
    }
    Object.assign(now, moved);
  }
}

/**
 * O lado do mestre.
 * @param {{ secret: string, base: string|null, passes?: Record<string, string>, trays?: Record<string, object>, adventure: () => string, campaign?: string|null, came?: string[], sat?: Record<string, object>, onCome?: (hello: object, byPass: boolean) => void, onBack?: (characterId: string) => void,
 *   onChange?: () => void, onSeat?: (hello: object, before: object|null) => void, onPasses?: (passes: object) => void, onTrays?: (trays: object) => void,
 *   onSay?: (characterId: string, msg: object) => void, onFace?: (hello: object, src: string|null) => void, onWatch?: (characterId: string, msg: object) => void, relay?: () => object|null, deps?: object }} opts
 */
export function createHost({ secret, base, passes = {}, trays: savedTrays = {}, adventure, campaign = null, came = [], sat = {}, onCome = () => {}, onBack = () => {}, onChange = () => {}, onSeat = () => {}, onPicture = () => {}, pics = () => [], onPasses = () => {}, onTrays = () => {}, onSay = () => {}, onFace = () => {}, onWatch = () => {}, relay = () => null, deps = {} }) {
  const make = { createLink, createMailbox, ...deps };
  const asks = new Map();
  const seats = new Map(Object.entries(sat).map(([id, { hello, vitals = null, seen = null }]) =>
    [id, { hello, vitals, face: null, faced: {}, state: 'lost', seen, joined: true, waiting: null, byPass: true, link: null }]));
  const kept = { ...passes };
  const keptTrays = { ...savedTrays };
  const trays = new Map();
  let room = null;
  let box = null;
  let stop = null;
  let net = null;
  let used = 0;
  let codeSeat = null;
  let code = null;
  let done = false;
  let tableOf = null;
  let pieces = [];
  let scenery = null;
  let faces = {};
  let cleared = false;
  let farewell = null;
  let gone = false;
  let expecting = false;
  let stirred = 0;
  const arrived = new Set(came);

  const stir = () => {
    stirred = Date.now();
    stop?.look?.();
  };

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
          if (seats.has(id) && seats.get(id).state !== 'connected') onChange();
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

  const dress = (seat) => {
    if (!seat.knows || !scenery) return;
    for (const { id, src } of scenery) if (!seat.has.has(id) && cutPicture({ id, src, quiet: true }).every((m) => seat.link?.send(m))) seat.has.add(id);
    seat.link?.send({ t: 'scenery', pics: scenery.map(({ id, now, pinned }) => ({ id, now, pinned })) });
  };

  const owe = (seat) => {
    seat.owed = false;
    pics().filter((p) => !seat.has.has(p.id) && p.from !== seat.hello?.id).every((p) => painting(seat, p));
    dress(seat);
  };

  const painting = (seat, pic) => cutPicture({ ...pic, ago: Date.now() - pic.at }).every((m) => seat.link?.send(m));

  const greet = (seat, link) => {
    link.send({ t: 'welcome', adventure: adventure(), campaign, pass: kept[seat.hello.id], secret: base ? secret : null, chat: true });
    link.send({ t: 'have', ids: pics().map((p) => p.id) });
    seat.told = null;
    seat.faced = {};
    tell(seat);
    face(seat);
    trayOf(seat.hello.id).resend();
    if (!seat.knows) paint(seat);
    if (seat.fell) onBack(seat.hello.id);
    seat.fell = false;
    if (arrived.has(seat.hello.id)) return;
    arrived.add(seat.hello.id);
    onCome(seat.hello, seat.byPass);
  };

  const free = (seat) => {
    seat.link?.close();
    seat.link = null;
  };

  const moved = (seat, link) => {
    if (seat.link !== link) return;
    const { state } = link.view();
    if (seat === codeSeat) onChange();
    const next = state === 'connected' ? 'connected' : seat.joined ? 'lost' : seat.state === 'failed' ? 'failed' : 'linking';
    if (next === 'connected') {
      seat.seen = Date.now();
      seat.joined = true;
    }
    if (next === seat.state) return;
    if (next === 'lost') {
      seat.fell = true;
      stir();
    }
    seat.state = next;
    if (next === 'connected' && seat.hello) greet(seat, link);
    if (next === 'connected' && seat.owed) owe(seat);
    if (next !== 'connected' && seat.waiting) admit(seat.waiting, true).catch(() => {});
    onChange();
  };

  const sit = (hello, seat) => {
    const before = seats.get(hello.id);
    if (before && before !== seat) free(before);
    seat.hello = hello;
    seat.vitals ??= before?.vitals ?? null;
    seat.face ??= before?.face ?? null;
    seat.fell ||= !!before?.fell;
    seats.set(hello.id, seat);
    if (!kept[hello.id]) {
      kept[hello.id] = newSecret();
      onPasses({ ...kept });
    }
    onSeat(hello, before?.hello ?? null);
    onChange();
  };

  const heard = (seat, link, raw) => {
    if (seat.link !== link || (seat.hello && trayOf(seat.hello.id).take(raw))) return;
    const msg = readMessage(raw);
    if (msg?.t === 'hello' && !seat.hello) {
      if (codeSeat === seat) {
        codeSeat = null;
        used += 1;
      }
      sit(msg.hello, seat);
      greet(seat, link);
    } else if (msg?.t === 'hello' && msg.hello.id === seat.hello.id && JSON.stringify(msg.hello) !== JSON.stringify(seat.hello)) {
      const before = seat.hello;
      seat.hello = msg.hello;
      onSeat(msg.hello, before);
      onChange();
    }
    if (msg?.t === 'vitals') {
      if (losesFlight(seat.vitals, msg.vitals)) seat.dropped = Date.now();
      seat.vitals = msg.vitals;
      onChange();
    }
    if (msg?.t === 'watch' && seat.hello) onWatch(seat.hello.id, msg);
    if (msg?.t === 'picture' && seat.hello) {
      seat.gather ??= createGather((pic) => onPicture(seat.hello.id, pic));
      seat.gather.take(msg);
    }
    if (msg?.t === 'have') {
      seat.knows = true;
      seat.has = new Set(msg.ids);
      if (seat.state === 'connected') owe(seat);
      else seat.owed = true;
    }
    if (msg?.t === 'face' && seat.hello && seat.face !== msg.src) {
      seat.face = msg.src;
      onFace(seat.hello, msg.src);
      onChange();
    }
    if (msg?.t === 'bye' && seat.hello) {
      seats.delete(seat.hello.id);
      arrived.delete(seat.hello.id);
      forget(seat.hello.id);
      free(seat);
      onChange();
    }
  };

  const forget = (id) => {
    delete keptTrays[id];
    trays.delete(id);
    onTrays({ ...keptTrays });
  };

  const linkFor = (seat) => {
    const link = make.createLink({ role: 'host', relay, onChange: () => moved(seat, link), onMessage: (raw) => heard(seat, link, raw) });
    seat.link = link;
    return link;
  };

  const drop = (id) => box.dropAsk(id).catch(() => {});

  const admit = async (ask, byPass = false) => {
    const before = seats.get(ask.hello.id);
    if (before) before.waiting = null;
    const seat = { hello: null, vitals: null, face: null, faced: {}, state: 'linking', seen: null, joined: false, waiting: null, byPass };
    try {
      const code = await linkFor(seat).join(ask.code);
      if (done) {
        free(seat);
        return;
      }
      sit(ask.hello, seat);
      await box.putReply(ask.id, await room.seal(`reply:${ask.id}`, { ok: true, code }));
      drop(ask.id);
      setTimeout(() => {
        if (seats.get(ask.hello.id) !== seat || seat.joined) return;
        seat.reach = seat.link?.view().reach;
        seat.state = 'failed';
        onChange();
      }, GIVE_UP_MS);
    } catch (e) {
      free(seat);
      if (seats.get(ask.hello.id) === seat) seats.delete(ask.hello.id);
      onChange();
      throw e;
    }
  };

  const onAsk = async (id, text, at) => {
    if (text == null) {
      for (const seat of seats.values()) if (seat.waiting?.id === id) seat.waiting = null;
      if (asks.delete(id)) onChange();
      return;
    }
    if (Date.now() - at > OLD_MS) {
      drop(id);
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
      else admit(ask, true).catch(() => {});
      return;
    }
    for (const other of asks.values()) {
      if (other.hello.id !== hello.id) continue;
      asks.delete(other.id);
      drop(other.id);
    }
    asks.set(id, ask);
    stir();
    onChange();
  };

  const timer = setInterval(() => {
    for (const seat of seats.values()) if (seat.state === 'connected') trayOf(seat.hello.id).beat();
  }, BEAT_MS);

  const clean = () => box?.dropReply(endedMark(room.id)).catch(() => { cleared = false; });

  const listen = async () => {
    room = await openRoom(secret);
    farewell = await room.seal('ended', { name: adventure(), away: true });
    if (done) return;
    cleared = false;
    box = make.createMailbox({ base, room: room.id });
    stirred = Date.now();
    stop = box.watchAsks((id, text, at) => { onAsk(id, text, at); }, (on) => {
      if (on && !cleared) {
        cleared = true;
        clean();
        setTimeout(() => !done && !gone && clean(), AGAIN_MS);
      }
      if (net === on) return;
      net = on;
      onChange();
    }, () => expecting || Date.now() - stirred < STIR_MS);
  };

  return {
    open: async () => { if (base) await listen(); },
    expect(on) {
      expecting = on;
      stop?.look?.();
    },
    away() {
      gone = true;
      if (box && !done) box.putReply(endedMark(room.id), farewell, { keepalive: true }).catch(() => {});
    },
    here() {
      gone = false;
      if (box && !done) clean();
      stir();
    },
    async rekey(next) {
      await forwardRoom({ base, from: { secret, passes: kept }, to: { secret: next, passes: kept }, createMailbox: make.createMailbox });
      stop?.();
      secret = next;
      asks.clear();
      await listen();
      for (const seat of seats.values()) if (seat.state === 'connected') seat.link?.send({ t: 'welcome', adventure: adventure(), campaign, pass: kept[seat.hello.id], secret, chat: true });
      onChange();
    },
    expel(id) {
      const seat = seats.get(id);
      seat?.link?.send({ t: 'bye', out: true });
      seats.delete(id);
      arrived.delete(id);
      delete kept[id];
      onPasses({ ...kept });
      forget(id);
      if (seat) setTimeout(() => free(seat), BYE_MS);
      onChange();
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
    facts: () => Object.fromEntries([...seats].filter(([, s]) => s.state === 'connected').map(([id, s]) => {
      const { kind, rtt } = s.link.view();
      return [id, { kind, rtt }];
    })),
    showCode(fresh = false) {
      if (codeSeat && code && !fresh && codeSeat.link.view().state === 'waiting') return code;
      if (codeSeat) free(codeSeat);
      codeSeat = { hello: null, vitals: null, face: null, faced: {}, state: 'linking', seen: null, joined: false, waiting: null };
      code = linkFor(codeSeat).invite();
      code.catch(() => { code = null; });
      return code;
    },
    readAnswer: (code) => codeSeat.link.accept(code),
    view: () => ({
      asks: [...asks.values()].map(({ id, hello }) => ({ id, hello })),
      seats: Object.fromEntries([...seats].map(([id, { hello, vitals, face: src, state, seen, reach, dropped = null }]) => [id, { hello, vitals, face: src, state, seen, reach, dropped, queued: trays.get(id)?.pending() ?? waitingIn(keptTrays[id]) }])),
      net,
      used,
      code: codeSeat?.link && (({ state, reach }) => ({ state, reach }))(codeSeat.link.view()),
    }),
    table(fn) {
      tableOf = fn;
      for (const seat of seats.values()) tell(seat);
    },
    faces(next) {
      faces = { ...faces, ...next };
      for (const seat of seats.values()) if (seat.state === 'connected') face(seat);
    },
    dress(list) {
      scenery = list;
      for (const seat of seats.values()) if (seat.state === 'connected') dress(seat);
    },
    show(picture, from = null) {
      const cut = cutPicture(picture);
      if (!from && cut.length) pieces = cut;
      for (const [id, seat] of seats) if (id !== from && seat.state === 'connected') cut.every((m) => seat.link?.send(m));
      return cut.length > 0;
    },
    say: (id, msg) => trayOf(id).push(msg),
    nudge: (id, msg) => seats.get(id)?.link?.send(msg) ?? false,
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
      await box.putReply(endedMark(room.id), await room.seal('ended', { name: adventure() }));
    },
  };
}
