// =============================================================================
// link: a ligação direta entre dois aparelhos de uma sessão, com a volta depois de uma queda
// =============================================================================
// O QUE FAZ
//   Um canal de dados WebRTC entre o mestre (`host`) e um jogador (`guest`), aberto por dois códigos curtos
//   (session/invite), na mesma rede ou pela internet (session/net). Com o canal vivo, cada lado deixa pronta uma conexão RESERVA, negociada
//   pelo próprio canal; se a ligação cai e a original não volta, a reserva abre sem convite novo (session/recovery).
//
// FUNÇÕES
//   createLink({ role, relay, onChange, onMessage, onLog }): a ligação; `relay()` devolve o intermediário da mesa, ou null (session/net).
//     invite(): o código do convite (host). join(code): lê o convite e devolve o código da resposta (guest).
//     accept(code): lê a resposta (host). send(data): manda um valor; false se não há canal aberto. close(): encerra.
//     check(): este aparelho trocou de rede: a ligação tem de provar já que ainda está boa.
//     packets(): quantos testes de rede saíram, foram respondidos e chegaram do outro lado, para o relatório.
//     gateway(): um endereço da rede local, para o pedido da permissão (session/nearby); undefined se não se sabe a rede.
//     view(): { state, rtt, path, kind, reach, returns, unheard, seen, gap }, o que a tela mostra; `kind`, por onde ela passa (session/net, pathOf); `reach`: { place, blame }, onde está o outro aparelho e de quem é a rede que não aceita ligação de longe ('mine', 'theirs', 'both' ou null); `seen`, quando se ouviu o outro lado; `gap`, os ms de silêncio da última queda; `unheard` é nenhum pacote ter chegado do outro lado; `state` é 'idle', 'waiting', 'linking' (a resposta foi
//     lida), 'failed' (não se acharam a tempo, e seguem tentando), 'connected', 'lost', 'invite' (precisa de um convite
//     novo) ou 'closed'.
//   Por dentro:
//     count(): a soma dos testes de rede da primeira conexão, até agora.
//     revive(): renova os endereços do outro lado em toda conexão de que o navegador desistiu. compare(sdp): se a rede parece a mesma, e de quem é a que não aceita.
//     wake(now): percebe que esta página esteve parada.
//     trace(): por onde passa a ligação em uso. newPeer(label): uma conexão com os avisos dela.
//     adopt(peer, channel): o canal passa a ser o da sessão. hear(peer, raw): uma mensagem que chegou.
//     post(kind, data): manda uma mensagem de controle. offerSpare(), answerSpare(sdp), openSpare(): a reserva.
//     beat(): a batida de um segundo (sono, silêncio, volta). retire(peer): fecha uma conexão que ficou para trás.
//
// DECISÕES E ARMADILHAS
//   - Cada lado oferece a SUA reserva: quem acordou é quem abre, e o que ofereceu só precisa aplicar a resposta que já
//     tem guardada. Não depende de o outro lado perceber a queda.
//   - O mestre decide o canal em uso (o último que abriu) e o jogador segue o canal por onde o mestre fala; só o mestre
//     fecha os antigos. Se cada lado escolhesse o seu, os dois poderiam fechar o do outro.
//   - A reserva pronta só sai quando a nova já tem resposta: jogada fora antes, uma queda logo depois de a reserva abrir
//     deixava os dois lados sem nenhuma. Quem responde guarda as duas últimas pelo mesmo motivo.
//   - O mestre só fecha a conexão antiga depois de OUVIR o jogador pela nova: um canal que abriu ainda não prova que o outro
//     acordou, porque a rede do navegador responde com a página dele parada.
//   - O que chega logo que a página acorda pode ter ficado na fila de antes: só conta como volta a resposta a uma pergunta
//     feita depois de acordar (`FRESH_MS`).
//   - O convite aceita uma resposta só, a que traz o id dele: a de outro convite daria uma ligação muda.
//   - Um aparelho que dorme ou sai da tela entre os dois códigos deixa morrer os caminhos já testados, e o navegador
//     não os tenta de novo: a ligação ficava em "waiting" para sempre. Vale para TODA conexão, a em uso e as reservas: com o Wi-Fi
//     fora por mais de 15 s, os dois lados desistem. Por isso os endereços são repetidos (`revive`), com outra identidade:
//     um IP repetido igual é ignorado (só o nome `.local` era testado de novo, e o defeito passou no PC).
//   - Na mesma rede, a ligação falha igual com o outro aparelho calado (dormindo, em outro aplicativo) e com a resposta de
//     uma tentativa anterior dele: deste lado não dá para separar, e a tela diz as duas coisas.
//   - Nenhum pacote chegar, com os dois lados mandando, é um bloqueio: no Android 17, o navegador sem a
//     permissão "Dispositivos próximos" (visto também pelo hotspot, sem roteador no meio), ou um Wi-Fi que isola os
//     aparelhos. Nada do que o app repete resolve: a tela diz o que fazer.
//   - O navegador apaga a conta de um caminho quando desiste dele (15 s): ela é lida a cada batida e guardada.
//   - O mesmo convite lido de novo devolve a MESMA resposta: outra conexão deixaria a resposta já mostrada sem dono.
//   - No registro, "first: checking" no mestre é o primeiro pacote do jogador chegando, não a resposta lida.
//   - O relógio é o Date.now, não o performance.now: em alguns sistemas o segundo para enquanto o aparelho dorme.
//   - Pela internet, a primeira conexão e as reservas perguntam o endereço de fora a cada vez: o de uma não serve a outra.
//   - `kind` não avisa a tela: quem o mostra pergunta de tempos em tempos.
// -----------------------------------------------------------------------------

import { InviteError, changesPorts, describeAddresses, gatewayOf, newInviteId, packInvite, placeOf, renewCandidates, unpackInvite } from './invite';
import { gathered, iceConfig, pathOf } from './net';
import { TIMES, recoveryStep, sleepGap } from './recovery';

const RETIRE_MS = 8000;
const NUDGE_MS = 3000;
const GIVE_UP_MS = 20000;
const FRESH_MS = 1500;
const MAX_TEXT = 64 * 1024;
const TRACE_BEATS = 10;
const PLACES = { same: 'yes', apart: 'no' };

/**
 * Uma ligação entre dois aparelhos.
 * @param {{ role: 'host'|'guest', relay?: () => object|null, onChange?: () => void, onMessage?: (data: unknown) => void, onLog?: (text: string) => void }} opts
 */
export function createLink({ role, relay = () => null, onChange = () => {}, onMessage = () => {}, onLog = () => {} }) {
  const peers = new Set();
  const pairs = new Map();
  let state = 'idle';
  let active = null;
  let first = null;
  let inviteId = null;
  let mine = null;
  let theirs = null;
  let pending = null;
  let older = null;
  let lastSeen = 0;
  let gap = 0;
  let wokeAt = null;
  let spareAt = null;
  let lostAt = null;
  let rtt = null;
  let path = null;
  let returns = 0;
  let tick = Date.now();
  let timer = null;
  let giveUp = null;
  let answered = null;
  let joining = null;
  let unheard = false;
  let kind = null;
  let beats = 0;
  let reach = { place: null, blame: null };

  const set = (next) => {
    if (state === next || state === 'closed') return;
    state = next;
    onChange();
  };

  const retire = (peer) => {
    peers.delete(peer);
    peer.pc.close();
  };

  const newPeer = (label) => {
    const pc = new RTCPeerConnection(iceConfig(relay()));
    const peer = { pc, label, channel: null, remote: null, turn: 0, opened: false, proven: false };
    peers.add(peer);
    pc.addEventListener('iceconnectionstatechange', () => onLog(`${label}: ${pc.iceConnectionState}`));
    pc.addEventListener('datachannel', (e) => adopt(peer, e.channel));
    return peer;
  };

  const count = async () => {
    const stats = first ? await first.pc.getStats().catch(() => null) : null;
    for (const p of stats?.values() ?? []) if (p.type === 'candidate-pair') pairs.set(p.id, p);
    const sum = { sent: 0, answered: 0, received: null };
    for (const p of pairs.values()) {
      sum.sent += p.requestsSent ?? 0;
      sum.answered += p.responsesReceived ?? 0;
      if (p.requestsReceived != null) sum.received = (sum.received ?? 0) + p.requestsReceived;
    }
    return sum;
  };

  const revive = () => {
    for (const peer of peers) {
      if (!peer.remote || !['disconnected', 'failed'].includes(peer.pc.iceConnectionState)) continue;
      peer.turn += 1;
      for (const candidate of renewCandidates(peer.remote, peer.turn)) peer.pc.addIceCandidate({ candidate, sdpMLineIndex: 0 }).catch(() => {});
    }
  };

  const compare = (sdp) => {
    const own = first.pc.localDescription.sdp;
    const [here, there] = [changesPorts(own), changesPorts(sdp)];
    reach = { place: placeOf(own, sdp), blame: here && there ? 'both' : here ? 'mine' : there ? 'theirs' : null };
    onLog(`Same network as the other device: ${PLACES[reach.place] ?? 'unknown'}`);
    if (reach.blame) onLog(`A network that changes the port for each destination: ${reach.blame}`);
  };

  const trace = () => {
    const at = active;
    if (at) pathOf(at.pc).then((k) => { if (k && active === at) kind = k; });
  };

  const post = (k, d) => {
    if (active?.channel?.readyState !== 'open') return false;
    try {
      active.channel.send(JSON.stringify({ k, d }));
      return true;
    } catch {
      return false;
    }
  };

  const offerSpare = async () => {
    const peer = newPeer('spare');
    peer.channel = peer.pc.createDataChannel('session');
    adopt(peer, peer.channel);
    await peer.pc.setLocalDescription(await peer.pc.createOffer());
    await gathered(peer.pc, relay());
    if (pending) retire(pending);
    pending = peer;
    peer.id = newInviteId();
    post('spare', { id: peer.id, sdp: peer.pc.localDescription.sdp });
  };

  const answerSpare = async ({ id, sdp }) => {
    if (older && older !== active) retire(older);
    older = theirs;
    const peer = newPeer('spare of the other device');
    theirs = peer;
    peer.remote = sdp;
    await peer.pc.setRemoteDescription({ type: 'offer', sdp });
    await peer.pc.setLocalDescription(await peer.pc.createAnswer());
    await gathered(peer.pc, relay());
    post('spareAnswer', { id, sdp: peer.pc.localDescription.sdp });
  };

  const openSpare = () => {
    const { peer, answer } = mine;
    mine = null;
    spareAt = Date.now();
    onLog('Opening the spare connection');
    peer.remote = answer;
    peer.pc.setRemoteDescription({ type: 'answer', sdp: answer }).catch(() => onLog('The spare connection was refused'));
  };

  const wake = (now) => {
    const slept = sleepGap(tick, now);
    tick = now;
    if (!slept) return;
    wokeAt = now;
    if (lastSeen) lostAt ??= lastSeen;
    onLog(`This page was paused for ${Math.round(slept / 1000)} s`);
    post('ping', now);
  };

  const beat = () => {
    const now = Date.now();
    wake(now);
    if (state === 'closed') return;
    if (!lastSeen) {
      count();
      return;
    }
    post('ping', now);
    if (beats % TRACE_BEATS === 0 || !kind) trace();
    beats += 1;
    const step = recoveryStep({ now, lastSeen, wokeAt, spareReady: !!mine?.answer, spareAt, far: ['internet', 'relay'].includes(kind) });
    if (step === 'ok') return;
    lostAt ??= lastSeen;
    if (step === 'spare') openSpare();
    if (step === 'invite' && state !== 'invite') onLog('No way back: a new invite is needed');
    set(step === 'invite' ? 'invite' : 'lost');
  };

  const hear = (peer, raw) => {
    if (typeof raw !== 'string' || raw.length > MAX_TEXT) return;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const now = Date.now();
    wake(now);
    if (role === 'guest' && active !== peer) {
      active = peer;
      post('ping', now);
    }
    const queued = wokeAt != null && now - wokeAt < FRESH_MS && !(msg?.k === 'pong' && msg.d >= wokeAt);
    if (!queued && role === 'host' && !peer.proven) {
      setTimeout(() => {
        for (const p of [...peers]) if (p.opened && p !== active && active.proven) retire(p);
      }, RETIRE_MS);
    }
    if (!queued) peer.proven = true;
    if (!queued && lostAt != null) {
      returns += 1;
      gap = now - lostAt;
      path = peer.label;
      onLog(`Back after ${((now - lostAt) / 1000).toFixed(1)} s of silence${wokeAt > lostAt ? `, ${((now - wokeAt) / 1000).toFixed(1)} s after waking` : ''}, through the ${peer.label} connection`);
      lostAt = null;
    }
    if (!queued) {
      lastSeen = now;
      set('connected');
    }
    if (msg?.k === 'ping') post('pong', msg.d);
    if (msg?.k === 'pong' && Number.isFinite(msg.d)) {
      rtt = now - msg.d;
      onChange();
    }
    if (msg?.k === 'spare' && typeof msg.d?.sdp === 'string') answerSpare(msg.d).catch(() => onLog('Could not prepare the spare connection'));
    if (msg?.k === 'spareAnswer' && typeof msg.d?.sdp === 'string' && pending && msg.d.id === pending.id) {
      if (mine) retire(mine.peer);
      mine = { peer: pending, answer: msg.d.sdp };
      pending = null;
      onLog('Spare connection ready');
    }
    if (msg?.k === 'data') onMessage(msg.d);
  };

  function adopt(peer, channel) {
    peer.channel = channel;
    channel.addEventListener('message', (e) => hear(peer, e.data));
    const opened = () => {
      onLog(`Channel open (${peer.label})`);
      peer.opened = true;
      kind = null;
      if (role === 'host' || !active) active = peer;
      lastSeen ||= Date.now();
      clearTimeout(giveUp);
      post('ping', Date.now());
      offerSpare().catch(() => onLog('Could not prepare a spare connection'));
    };
    if (channel.readyState === 'open') opened();
    else channel.addEventListener('open', opened);
  }

  timer = setInterval(beat, TIMES.beat);
  const reviver = setInterval(revive, NUDGE_MS);

  const codeOf = (peer, type) => {
    const { sdp } = peer.pc.localDescription;
    onLog(`Addresses offered: ${describeAddresses(sdp).join(', ') || 'none'}`);
    return packInvite({ type, sdp, id: inviteId });
  };

  return {
    async invite() {
      first = newPeer('first');
      inviteId = newInviteId();
      adopt(first, first.pc.createDataChannel('session'));
      await first.pc.setLocalDescription(await first.pc.createOffer());
      await gathered(first.pc, relay());
      const code = codeOf(first, 'offer');
      set('waiting');
      return code;
    },
    join(code) {
      if (joining?.code === code) return joining.answer;
      const answer = (async () => {
        const { type, sdp, id } = unpackInvite(code);
        if (type !== 'offer') throw new InviteError('This is an answer code. Scan the invite on the other device.');
        if (first) retire(first);
        first = newPeer('first');
        inviteId = id;
        first.remote = sdp;
        await first.pc.setRemoteDescription({ type, sdp });
        await first.pc.setLocalDescription(await first.pc.createAnswer());
        await gathered(first.pc, relay());
        const text = codeOf(first, 'answer');
        compare(sdp);
        set('waiting');
        return text;
      })();
      joining = { code, answer };
      answer.catch(() => { joining = null; });
      return answer;
    },
    async accept(code) {
      const { type, sdp, id } = unpackInvite(code);
      if (type !== 'answer') throw new InviteError('This is an invite code. Scan the answer on the other device.');
      if (id !== inviteId) throw new InviteError('This answer belongs to another invite. Show this invite again.');
      if (answered === sdp) return;
      if (first.pc.signalingState !== 'have-local-offer') throw new InviteError('This invite was already answered.');
      first.remote = sdp;
      await first.pc.setRemoteDescription({ type, sdp });
      answered = sdp;
      onLog('Answer read');
      compare(sdp);
      set('linking');
      const before = await count();
      if (state !== 'linking') return;
      giveUp = setTimeout(async () => {
        const now = await count();
        if (state !== 'linking') return;
        const since = (k) => (now[k] == null ? null : now[k] - (before[k] ?? 0));
        onLog(`The devices did not find each other. Since the answer: ${since('sent')} sent, ${since('answered')} answered, ${since('received') ?? '?'} received`);
        unheard = now.received === 0;
        set('failed');
      }, GIVE_UP_MS);
    },
    send: (data) => post('data', data),
    check() {
      wokeAt = Date.now();
      post('ping', wokeAt);
    },
    packets: () => count(),
    gateway: () => [first?.pc.localDescription, first?.pc.remoteDescription].map((d) => d && gatewayOf(d.sdp)).find(Boolean),
    view: () => ({ state, rtt, path, kind, reach, returns, unheard, seen: lastSeen, gap }),
    close() {
      set('closed');
      clearInterval(timer);
      clearInterval(reviver);
      clearTimeout(giveUp);
      for (const p of [...peers]) retire(p);
      active = null;
      mine = null;
      pending = null;
    },
  };
}
