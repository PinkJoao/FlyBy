// =============================================================================
// guest: o lado do jogador na sessão
// =============================================================================
// O QUE FAZ
//   Pede para entrar, espera o mestre, liga direto a ele e manda os sinais do personagem. Quando a ligação cai e não volta
//   sozinha, pede de novo com a prova de que já foi aceito, sem ninguém tocar em nada.
//
// FUNÇÕES
//   createGuest({ secret, base, pass, knock, tray, hello, onChange, onWelcome, onTable, onSay, onTray, onPicture, onScenery, pics, onWatch, relay, deps }): a sessão deste aparelho.
//     `knock`: chega agora, mesmo com o passe; sem ele, o passe é de quem já está na mesa e só recarregou.
//     `onTable(table)` é a mesa a cada mudança; `onSay(msg)`, uma vez cada, o que o mestre manda pela caixa numerada (session/tray).
//     `onPicture({ id, src, who, name, quiet, ago })`, uma imagem que alguém mostra; a última do mestre chega de novo a cada volta. `pics()`, as que este
//       aparelho tem ({ id, src, mine }): a cada ligação os dois lados dizem quais têm, e o outro manda as que faltam.
//     `onScenery(pics)`: o cenário de agora ({ id, now, pinned }), depois das imagens dele.
//     show({ id, src, name }): uma imagem para a mesa; sem ligação, ela vai na volta.
//     ask(): pede para entrar (ou de novo). enterByCode(code): a entrada pelos dois códigos; devolve o código da resposta.
//     publish(vitals): os sinais de agora. say(msg): uma mensagem numerada ao mestre, que espera na caixa se a ligação caiu. nudge(msg): só agora,
//       ou nunca. `onWatch(msg)`: um aviso que espera alguém, na tela do outro.
//     setHello(hello): o nome, o nível ou as classes mudaram. setFace(src): o retrato pequeno do personagem (session/face), mandado a cada volta. `onFace(key, src)`: o de alguém da mesa.
//     leave(): avisa o mestre e sai. stop(): sai sem avisar, para outra aba assumir.
//     rush(): este aparelho trocou de rede: confere a ligação e, se ela morreu, pede de novo sem esperar.
//     gateway(): um endereço da rede, para o pedido da permissão (session/nearby).
//     facts(): por onde passa a ligação e quanto ela demora: { kind, rtt }.
//     view(): { status, unheard, reach, fresh, name, queued, gap }: `reach`, por que os dois não se acham (session/link); `gap`, os ms de silêncio antes da última volta (Infinity depois de recarregar); `queued` é o que o mestre ainda não recebeu; `status` é 'starting', 'waiting' (o mestre decide), 'refused', 'linking', 'failed'
//       (aceito, mas não se acharam), 'offline' (o serviço não respondeu), 'on', 'lost' (caiu, e tenta voltar), 'closed' (o mestre ainda não abriu: `name` é a campanha),
//       'expired' (a chave mudou), 'removed' (o mestre o tirou da campanha) ou 'ended';
//       `fresh` é só um código novo do mestre resolver, ou o serviço de entrada não responder.
//   isOpen({ base, secret, pass }): se o mestre está com a sessão aberta, sem pedir nada.
//   Por dentro: set(status), newLink(), moved(link), heard(link, raw), flush(), drop(), out(status): fora da sessão, por recusa ou pelo fim, request(again), answer(link, id, text), look(), beat(), owe(to): as minhas que o mestre disse não ter, na hora ou quando este lado voltar (`owed`), show(pic, to): os pedaços de uma imagem.
//
// DECISÕES E ARMADILHAS
//   - Sem o serviço (a entrada pelos dois códigos) não há a quem pedir: quem recarregou fica como quem caiu, até ler outro código, e o que esperava segue na caixa.
//   - A ligação que caiu continua tentando enquanto o pedido novo espera: a primeira que abrir fica, a outra fecha.
//   - A espera antes de pedir de novo conta batidas, não o relógio: um celular que dormiu 5 min acorda com "5 min de queda",
//     e pediria antes de a ligação original ter o segundo que ela leva para voltar.
//   - O jogador que recarrega a página não tem ligação nenhuma: ele pede na hora (`again` falso) e o mestre atende na hora.
//   - A volta que pisca (caiu de novo em menos de BLINK_MS) é a mesma volta: sem isso, o silêncio contava zero, e o resumo do que esperava
//     por quem recarregou não aparecia.
//   - Os sinais são mandados de novo a cada volta: um canal que já morreu aceita a mensagem sem erro.
//   - A sala encerrada tem uma marca: sem ela, quem dormiu no fim da sessão tentaria voltar por horas. Para quem está chegando, a mesma
//     marca é "o mestre ainda não abriu": o aparelho olha de novo a cada 10 s e pede sozinho quando ela sai.
//   - A página do mestre que fechou sem encerrar (`away`) não tira da mesa quem está nela: ele pode estar só recarregando.
// -----------------------------------------------------------------------------

import { readMessage } from '../engine/session';
import { lookAt } from './host';
import { createLink } from './link';
import { createMailbox } from './mailbox';
import { createGather, cutPicture } from './picture';
import { newSecret, proofOf } from './room';
import { createTray } from './tray';

const BEAT_MS = 2000;
const PATIENCE = 5;
const RENEW = 60;
const BYE_MS = 400;
const HURRY = 3;
const BLINK_MS = 1000;

/** Se o mestre está com a sessão aberta. */
export const isOpen = async (at) => !(await lookAt(at)).mark;

/**
 * O lado do jogador.
 * @param {{ secret: string|null, base: string|null, pass?: string|null, knock?: boolean, tray?: object|null, hello: object, onChange?: () => void,
 *   onWelcome?: (welcome: { adventure: string, campaign: string|null, pass: string|null, secret: string|null }) => void, onTable?: (table: object) => void,
 *   onSay?: (msg: object) => void, onTray?: (box: object) => void, onPicture?: (picture: { id: string, src: string }) => void,
 *   onFace?: (key: string, src: string|null) => void, onWatch?: (msg: object) => void, relay?: () => object|null, deps?: object }} opts
 */
export function createGuest({ secret, base, pass = null, knock = false, tray: savedTray = null, hello, onChange = () => {}, onWelcome = () => {}, onTable = () => {}, onSay = () => {}, onTray = () => {}, onPicture = () => {}, onScenery = () => {}, pics = () => [], onFace = () => {}, onWatch = () => {}, relay = () => null, deps = {} }) {
  const make = { createLink, createMailbox, ...deps };
  let room = null;
  let box = null;
  let link = null;
  let trying = null;
  let status = 'starting';
  let gap = Infinity;
  let backAt = 0;
  let joined = !!pass && !knock;
  let name = '';
  let looking = false;
  let vitals = null;
  let unsent = false;
  let portrait = null;
  let beats = 0;
  let unreachable = false;
  let done = false;
  let hurry = 0;
  const tray = createTray({
    saved: savedTray,
    send: (raw) => link?.send(raw) ?? false,
    deliver: (raw) => {
      const msg = readMessage(raw);
      if (msg) onSay(msg);
    },
    onSave: (box) => {
      onTray(box);
      if (status !== 'on') onChange();
    },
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
    done = ['ended', 'expired', 'removed'].includes(next);
    if (done) clearInterval(timer);
    drop();
    link?.close();
    link = null;
    if (next !== 'closed') pass = null;
    joined = false;
    beats = 0;
    set(next);
  };

  let owed = null;
  const owe = (to) => {
    const has = owed;
    owed = null;
    for (const p of pics()) if (p.mine && !has.includes(p.id)) show(p, to);
  };

  const show = ({ id, src, name = '', at = null }, to = link) => cutPicture({ id, src, name, ...(at ? { ago: Date.now() - at } : {}) }).every((m) => to?.send(m));

  const heard = (from, raw) => {
    if (from === link && tray.take(raw)) return;
    const msg = readMessage(raw);
    if (msg?.t === 'welcome') {
      pass = msg.pass ?? pass;
      if (msg.secret && msg.secret !== secret) {
        secret = msg.secret;
        room = null;
        box = null;
      }
      onWelcome({ adventure: msg.adventure, campaign: msg.campaign, pass, secret, chat: msg.chat });
    }
    if (msg?.t === 'table' && (from === link || from === trying?.link)) onTable(msg);
    if (msg?.t === 'picture') gather.take(msg);
    if (msg?.t === 'scenery') onScenery(msg.pics);
    if (msg?.t === 'have') {
      owed = msg.ids;
      if (from.view().state === 'connected') owe(from);
    }
    if (msg?.t === 'watch' && from === link) onWatch(msg);
    if (msg?.t === 'face' && msg.key) onFace(msg.key, msg.src);
    if (msg?.t === 'bye' && from === link) out(msg.out ? 'removed' : 'ended');
  };

  const moved = (l) => {
    if (done || (l !== link && l !== trying?.link)) return;
    const { state } = l.view();
    if (state === 'connected') {
      const back = l !== link || status !== 'on';
      const { seen = 0 } = link?.view() ?? {};
      if (back) {
        const quiet = l === link ? l.view().gap : seen ? Date.now() - seen : Infinity;
        gap = Date.now() - quiet - backAt < BLINK_MS ? Math.max(gap, quiet) : quiet;
        backAt = Date.now();
      }
      if (l !== link) {
        link?.close();
        link = l;
      }
      if (back) {
        drop();
        beats = 0;
        unreachable = false;
        joined = true;
        l.send({ t: 'hello', hello });
        if (portrait) l.send({ t: 'face', src: portrait });
        l.send({ t: 'have', ids: pics().map((p) => p.id) });
        unsent = !!vitals;
        tray.resend();
        set('on');
      }
      flush();
      if (owed) owe(l);
      return;
    }
    if (l === link) set('lost');
    else if (state === 'linking' || state === 'failed') set(state);
  };

  const newLink = () => {
    const l = make.createLink({ role: 'guest', relay, onChange: () => moved(l), onMessage: (raw) => heard(l, raw) });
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

  const look = async () => {
    const at = await lookAt({ base, secret, pass, createMailbox: make.createMailbox });
    ({ secret, pass, room, box } = at);
    unreachable = false;
    return at.mark;
  };

  const request = async (again) => {
    drop();
    const mine = { link: newLink(), id: null, stop: null, answered: false };
    trying = mine;
    beats = 0;
    set('starting');
    try {
      const mark = await look();
      if (trying !== mine) return;
      if (mark && !(mark.away && joined)) {
        name = mark.name ?? '';
        out(mark.old ? 'expired' : joined ? 'ended' : 'closed');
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
      const news = !unreachable;
      unreachable = true;
      set('offline');
      if (news) onChange();
    }
  };

  const beat = () => {
    flush();
    if (status === 'on') {
      tray.beat();
      hurry = Math.max(0, hurry - 1);
    }
    if (status === 'closed') {
      beats += 1;
      if (beats % PATIENCE || looking) return;
      looking = true;
      look().then((mark) => {
        if (status !== 'closed') return;
        if (!mark) request(false);
        else if (mark.old) out('expired');
      }, () => {}).finally(() => { looking = false; });
      return;
    }
    if (!joined || status !== 'lost' || !secret || !base) return;
    beats += 1;
    if (hurry) {
      hurry = 0;
      request(!!link);
      return;
    }
    if (!trying && (beats >= PATIENCE || link?.view().state === 'invite')) request(!!link);
    else if (trying && beats >= (trying.answered ? PATIENCE * 3 : RENEW)) request(!!link);
  };

  const timer = setInterval(beat, BEAT_MS);

  return {
    ask: () => (joined && !(secret && base) ? set('lost') : request(!!link)),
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
    setHello(next) {
      hello = next;
      if (status === 'on') link?.send({ t: 'hello', hello });
    },
    setFace(src) {
      portrait = src;
      if (status === 'on') link?.send({ t: 'face', src });
    },
    rush() {
      hurry = HURRY;
      link?.check?.();
    },
    say: (msg) => tray.push(msg),
    show: (pic) => show(pic),
    nudge: (msg) => link?.send(msg) ?? false,
    gateway: () => (trying?.link ?? link)?.gateway(),
    facts: () => (({ kind = null, rtt = null } = {}) => ({ kind, rtt }))(link?.view()),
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
    view: () => ({ status, name, gap, unheard: !!trying?.link.view().unheard, reach: trying?.link.view().reach ?? null, fresh: (unreachable && ['lost', 'offline'].includes(status)) || (status === 'lost' && !(secret && base) && (!link || link.view().state === 'invite')), queued: tray.pending() }),
  };
}
