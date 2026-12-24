// =============================================================================
// guest: o lado do jogador na sessão
// =============================================================================
// O QUE FAZ
//   Pede para entrar, espera o mestre, liga direto a ele e manda os sinais do personagem. Quando a ligação cai e não volta
//   sozinha, pede de novo com a prova de que já foi aceito, sem ninguém tocar em nada.
//
// FUNÇÕES
//   createGuest({ secret, base, pass, tray, hello, onChange, onWelcome, onTable, onSay, onTray, onPicture, deps }): a sessão deste aparelho.
//     `onTable(table)` é a mesa a cada mudança; `onSay(msg)`, uma vez cada, o que o mestre manda pela caixa numerada (session/tray).
//     `onPicture({ id, src })`, a imagem que o mestre mostra; a mesma chega de novo a cada volta.
//     ask(): pede para entrar (ou de novo). enterByCode(code): a entrada pelos dois códigos; devolve o código da resposta.
//     publish(vitals): os sinais de agora. say(msg): uma mensagem numerada ao mestre, que espera na caixa se a ligação caiu.
//     setFace(src): o retrato pequeno do personagem (session/face), mandado a cada volta. `onFace(key, src)`: o de alguém da mesa.
//     leave(): avisa o mestre e sai. stop(): sai sem avisar, para outra aba assumir.
//     gateway(): um endereço da rede, para o pedido da permissão (session/nearby).
//     view(): { status, unheard, fresh }: `status` é 'starting', 'waiting' (o mestre decide), 'refused', 'linking', 'failed'
//       (aceito, mas não se acharam), 'offline' (o serviço não respondeu), 'on', 'lost' (caiu, e tenta voltar) ou 'ended';
//       `fresh` é só um código novo do mestre resolver.
//   Por dentro: set(status), newLink(), moved(link), heard(link, raw), flush(), drop(), out(status): fora da sessão, por recusa ou pelo fim, request(again), answer(link, id, text), beat().
//
// DECISÕES E ARMADILHAS
//   - A ligação que caiu continua tentando enquanto o pedido novo espera: a primeira que abrir fica, a outra fecha.
//   - A espera antes de pedir de novo conta batidas, não o relógio: um celular que dormiu 5 min acorda com "5 min de queda",
//     e pediria antes de a ligação original ter o segundo que ela leva para voltar.
//   - O jogador que recarrega a página não tem ligação nenhuma: ele pede na hora (`again` falso) e o mestre atende na hora.
//   - Os sinais são mandados de novo a cada volta: um canal que já morreu aceita a mensagem sem erro.
//   - A sala encerrada tem uma marca: sem ela, quem dormiu no fim da sessão tentaria voltar por horas.
// -----------------------------------------------------------------------------

import { readMessage } from '../engine/session';
import { endedMark } from './host';
import { createLink } from './link';
import { createMailbox } from './mailbox';
import { createGather } from './picture';
import { newSecret, openRoom, proofOf } from './room';
import { createTray } from './tray';

const BEAT_MS = 2000;
const PATIENCE = 5;
const RENEW = 60;
const BYE_MS = 400;

/**
 * O lado do jogador.
 * @param {{ secret: string|null, base: string|null, pass?: string|null, tray?: object|null, hello: object, onChange?: () => void,
 *   onWelcome?: (welcome: { adventure: string, pass: string|null, secret: string|null }) => void, onTable?: (table: object) => void,
 *   onSay?: (msg: object) => void, onTray?: (box: object) => void, onPicture?: (picture: { id: string, src: string }) => void,
 *   onFace?: (key: string, src: string|null) => void, deps?: object }} opts
 */
export function createGuest({ secret, base, pass = null, tray: savedTray = null, hello, onChange = () => {}, onWelcome = () => {}, onTable = () => {}, onSay = () => {}, onTray = () => {}, onPicture = () => {}, onFace = () => {}, deps = {} }) {
  const make = { createLink, createMailbox, ...deps };
  let room = null;
  let box = null;
  let link = null;
  let trying = null;
  let status = 'starting';
  let joined = !!pass;
  let vitals = null;
  let unsent = false;
  let portrait = null;
  let beats = 0;
  let done = false;
  const tray = createTray({
    saved: savedTray,
    send: (raw) => link?.send(raw) ?? false,
    deliver: (raw) => {
      const msg = readMessage(raw);
      if (msg) onSay(msg);
    },
    onSave: (box) => onTray(box),
  });

  const gather = createGather((picture) => onPicture(picture));

  const set = (next) => {
    const shown = joined && ['starting', 'waiting', 'linking', 'failed', 'offline'].includes(next) ? 'lost' : next;
    if (status === shown) return;
    status = shown;
    onChange();
  };

  const flush = () => {
    if (unsent && link?.send(vitals)) unsent = false;
  };

  const drop = () => {
    const t = trying;
    trying = null;
    if (!t) return;
    t.stop?.();
    if (t.link !== link) t.link.close();
    if (t.id && box) {
      box.dropAsk(t.id).catch(() => {});
      box.dropReply(t.id).catch(() => {});
    }
  };

  const out = (next) => {
    if (done) return;
    done = next === 'ended';
    if (done) clearInterval(timer);
    drop();
    link?.close();
    link = null;
    pass = null;
    joined = false;
    set(next);
  };

  const heard = (from, raw) => {
    if (from === link && tray.take(raw)) return;
    const msg = readMessage(raw);
    if (msg?.t === 'welcome') {
      pass = msg.pass ?? pass;
      secret = msg.secret ?? secret;
      onWelcome({ adventure: msg.adventure, pass, secret });
    }
    if (msg?.t === 'table' && (from === link || from === trying?.link)) onTable(msg);
    if (msg?.t === 'picture') gather.take(msg);
    if (msg?.t === 'face' && msg.key) onFace(msg.key, msg.src);
    if (msg?.t === 'bye' && from === link) out('ended');
  };

  const moved = (l) => {
    if (done || (l !== link && l !== trying?.link)) return;
    const { state } = l.view();
    if (state === 'connected') {
      const back = l !== link || status !== 'on';
      if (l !== link) {
        link?.close();
        link = l;
      }
      if (back) {
        drop();
        beats = 0;
        joined = true;
        l.send({ t: 'hello', hello });
        if (portrait) l.send({ t: 'face', src: portrait });
        unsent = !!vitals;
        tray.resend();
        set('on');
      }
      flush();
      return;
    }
    if (l === link) set('lost');
    else if (state === 'linking' || state === 'failed') set(state);
  };

  const newLink = () => {
    const l = make.createLink({ role: 'guest', onChange: () => moved(l), onMessage: (raw) => heard(l, raw) });
    return l;
  };

  const answer = async (mine, id, text) => {
    const reply = await room.open(`reply:${id}`, text);
    if (!reply || trying !== mine) return;
    mine.stop();
    if (!reply.ok) {
      out('refused');
      return;
    }
    mine.answered = true;
    beats = 0;
    await mine.link.accept(reply.code).catch(() => set('failed'));
    box.dropReply(id).catch(() => {});
  };

  const request = async (again) => {
    drop();
    const mine = { link: newLink(), id: null, stop: null, answered: false };
    trying = mine;
    beats = 0;
    set('starting');
    try {
      room ??= await openRoom(secret);
      box ??= make.createMailbox({ base, room: room.id });
      const mark = await box.readReply(endedMark(room.id));
      if (trying !== mine) return;
      if (mark && (await room.open('ended', mark))) {
        out('ended');
        return;
      }
      const code = await mine.link.invite();
      const id = newSecret();
      const text = await room.seal(`ask:${id}`, { hello, code, again, ...(pass ? { proof: await proofOf(pass, code) } : {}) });
      if (trying !== mine) return;
      mine.id = id;
      mine.stop = box.watchReply(id, (t) => { answer(mine, id, t); });
      await box.putAsk(id, text);
      if (trying === mine && !mine.answered) set('waiting');
    } catch {
      if (trying !== mine) return;
      drop();
      set('offline');
    }
  };

  const beat = () => {
    flush();
    if (status === 'on') tray.beat();
    if (!joined || status !== 'lost' || !secret || !base) return;
    beats += 1;
    if (!trying && (beats >= PATIENCE || link?.view().state === 'invite')) request(!!link);
    else if (trying && beats >= (trying.answered ? PATIENCE * 3 : RENEW)) request(!!link);
  };

  const timer = setInterval(beat, BEAT_MS);

  return {
    ask: () => request(!!link),
    async enterByCode(code) {
      drop();
      const mine = { link: newLink(), id: null, stop: null, answered: true };
      trying = mine;
      beats = 0;
      const text = await mine.link.join(code);
      set('waiting');
      return text;
    },
    publish(next) {
      vitals = next;
      unsent = true;
      flush();
    },
    setFace(src) {
      portrait = src;
      if (status === 'on') link?.send({ t: 'face', src });
    },
    say: (msg) => tray.push(msg),
    gateway: () => (trying?.link ?? link)?.gateway(),
    stop() {
      done = true;
      clearInterval(timer);
      drop();
      link?.close();
    },
    leave() {
      const l = link;
      l?.send({ t: 'bye' });
      done = true;
      clearInterval(timer);
      drop();
      setTimeout(() => l?.close(), BYE_MS);
    },
    view: () => ({ status, unheard: !!trying?.link.view().unheard, fresh: status === 'lost' && !(secret && base) && link?.view().state === 'invite' }),
  };
}
