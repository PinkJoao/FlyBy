// =============================================================================
// link: a ligação direta entre dois aparelhos de uma sessão, com a volta depois de uma queda
// =============================================================================
// O QUE FAZ
//   Um canal de dados WebRTC entre o mestre (`host`) e um jogador (`guest`), aberto por dois códigos curtos
//   (session/invite) e sem servidor nenhum. Com o canal vivo, cada lado deixa pronta uma conexão RESERVA, negociada
//   pelo próprio canal; se a ligação cai e a original não volta, a reserva abre sem convite novo (session/recovery).
//
// FUNÇÕES
//   createLink({ role, onChange, onMessage, onLog }): a ligação.
//     invite(): o código do convite (host). join(code): lê o convite e devolve o código da resposta (guest).
//     accept(code): lê a resposta (host). send(data): manda um valor; false se não há canal aberto. close(): encerra.
//     view(): { state, rtt, path, returns }, o que a tela mostra; `state` é 'idle', 'waiting', 'linking' (a resposta foi
//     lida), 'failed' (não se acharam a tempo, e seguem tentando), 'connected', 'lost', 'invite' (precisa de um convite
//     novo) ou 'closed'.
//   Por dentro:
//     nudge(sdp): repete os endereços do outro lado até ligar. compare(sdp): anota se a rede parece a mesma.
//     gathered(pc): espera o aparelho listar os endereços. newPeer(label): uma conexão com os avisos dela.
//     adopt(peer, channel): o canal passa a ser o da sessão. hear(peer, raw): uma mensagem que chegou.
//     post(kind, data): manda uma mensagem de controle. offerSpare(), answerSpare(sdp), openSpare(): a reserva.
//     beat(): a batida de um segundo (sono, silêncio, volta). retire(peer): fecha uma conexão que ficou para trás.
//
// DECISÕES E ARMADILHAS
//   - Cada lado oferece a SUA reserva: quem acordou é quem abre, e o que ofereceu só precisa aplicar a resposta que já
//     tem guardada. Não depende de o outro lado perceber a queda.
//   - O mestre decide o canal em uso (o último que abriu) e o jogador segue o canal por onde o mestre fala; só o mestre
//     fecha os antigos. Se cada lado escolhesse o seu, os dois poderiam fechar o do outro.
//   - Só a última reserva de cada lado fica aberta; a anterior fecha quando chega outra, menos se virou a em uso.
//   - O convite aceita uma resposta só, a que traz o id dele: a de outro convite daria uma ligação muda.
//   - Um aparelho que dorme ou sai da tela entre os dois códigos deixa morrer os caminhos já testados, e o navegador
//     não os tenta de novo: a ligação ficava em "waiting" para sempre. Por isso os endereços são repetidos (`nudge`).
//   - No registro, "first: checking" no mestre é o primeiro pacote do jogador chegando, não a resposta lida.
//   - O relógio é o Date.now, não o performance.now: em alguns sistemas o segundo para enquanto o aparelho dorme.
//   - Sem STUN: serve à mesma rede. Fora dela é a fase R6.
// -----------------------------------------------------------------------------

import { InviteError, candidateKinds, newInviteId, packInvite, sameNetwork, unpackInvite } from './invite';
import { TIMES, recoveryStep, sleepGap } from './recovery';

const GATHER_MS = 4000;
const RETIRE_MS = 8000;
const NUDGE_MS = 3000;
const GIVE_UP_MS = 20000;
const MAX_TEXT = 64 * 1024;

/** Espera o aparelho listar os endereços dele, até um limite. */
function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState !== 'complete') return;
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Uma ligação entre dois aparelhos.
 * @param {{ role: 'host'|'guest', onChange?: () => void, onMessage?: (data: unknown) => void, onLog?: (text: string) => void }} opts
 */
export function createLink({ role, onChange = () => {}, onMessage = () => {}, onLog = () => {} }) {
  const peers = new Set();
  let state = 'idle';
  let active = null;
  let first = null;
  let inviteId = null;
  let mine = null;
  let theirs = null;
  let lastSeen = 0;
  let wokeAt = null;
  let spareAt = null;
  let lostAt = null;
  let rtt = null;
  let path = null;
  let returns = 0;
  let tick = Date.now();
  let timer = null;
  let nudger = null;
  let giveUp = null;
  let answered = null;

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
    const pc = new RTCPeerConnection();
    const peer = { pc, label, channel: null };
    peers.add(peer);
    pc.addEventListener('iceconnectionstatechange', () => onLog(`${label}: ${pc.iceConnectionState}`));
    pc.addEventListener('datachannel', (e) => adopt(peer, e.channel));
    return peer;
  };

  const nudge = (sdp) => {
    const lines = [...sdp.matchAll(/^a=(candidate:.+)$/gm)].map((m) => m[1].trim());
    clearInterval(nudger);
    nudger = setInterval(() => {
      for (const candidate of lines) first.pc.addIceCandidate({ candidate, sdpMLineIndex: 0 }).catch(() => {});
    }, NUDGE_MS);
  };

  const compare = (sdp) => {
    const same = sameNetwork(first.pc.localDescription.sdp, sdp);
    onLog(`Same network as the other device: ${same == null ? 'unknown' : same ? 'yes' : 'it does not look like it'}`);
  };

  const post = (kind, data) => {
    if (active?.channel?.readyState !== 'open') return false;
    try {
      active.channel.send(JSON.stringify({ k: kind, d: data }));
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
    await gathered(peer.pc);
    if (mine) retire(mine.peer);
    mine = { peer, answer: null };
    post('spare', peer.pc.localDescription.sdp);
  };

  const answerSpare = async (sdp) => {
    if (theirs && theirs !== active) retire(theirs);
    const peer = newPeer('spare of the other device');
    theirs = peer;
    await peer.pc.setRemoteDescription({ type: 'offer', sdp });
    await peer.pc.setLocalDescription(await peer.pc.createAnswer());
    await gathered(peer.pc);
    post('spareAnswer', peer.pc.localDescription.sdp);
  };

  const openSpare = () => {
    const { peer, answer } = mine;
    mine = null;
    spareAt = Date.now();
    onLog('Opening the spare connection');
    peer.pc.setRemoteDescription({ type: 'answer', sdp: answer }).catch(() => onLog('The spare connection was refused'));
  };

  const beat = () => {
    const now = Date.now();
    const slept = sleepGap(tick, now);
    tick = now;
    if (slept) {
      wokeAt = now;
      onLog(`This device was asleep for ${Math.round(slept / 1000)} s`);
    }
    if (!lastSeen || state === 'closed') return;
    post('ping', now);
    const step = recoveryStep({ now, lastSeen, wokeAt, spareReady: !!mine?.answer, spareAt });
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
    if (role === 'guest') active = peer;
    if (lostAt != null) {
      returns += 1;
      path = peer.label;
      onLog(`Back after ${((now - lostAt) / 1000).toFixed(1)} s of silence${wokeAt > lostAt ? `, ${((now - wokeAt) / 1000).toFixed(1)} s after waking` : ''}, through the ${peer.label} connection`);
      lostAt = null;
    }
    lastSeen = now;
    set('connected');
    if (msg?.k === 'ping') post('pong', msg.d);
    if (msg?.k === 'pong' && Number.isFinite(msg.d)) {
      rtt = now - msg.d;
      onChange();
    }
    if (msg?.k === 'spare' && typeof msg.d === 'string') answerSpare(msg.d).catch(() => onLog('Could not prepare the spare connection'));
    if (msg?.k === 'spareAnswer' && typeof msg.d === 'string' && mine) {
      mine.answer = msg.d;
      onLog('Spare connection ready');
    }
    if (msg?.k === 'data') onMessage(msg.d);
  };

  function adopt(peer, channel) {
    peer.channel = channel;
    channel.addEventListener('message', (e) => hear(peer, e.data));
    const opened = () => {
      const before = active;
      onLog(`Channel open (${peer.label})`);
      if (role === 'host' || !active) active = peer;
      lastSeen ||= Date.now();
      clearInterval(nudger);
      clearTimeout(giveUp);
      if (!timer) {
        tick = Date.now();
        timer = setInterval(beat, TIMES.beat);
      }
      post('ping', Date.now());
      if (role === 'host' && before && before !== peer) setTimeout(() => before !== active && retire(before), RETIRE_MS);
      offerSpare().catch(() => onLog('Could not prepare a spare connection'));
    };
    if (channel.readyState === 'open') opened();
    else channel.addEventListener('open', opened);
  }

  const codeOf = (peer, type) => {
    const { sdp } = peer.pc.localDescription;
    onLog(`Addresses offered: ${Object.entries(candidateKinds(sdp)).map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}`);
    return packInvite({ type, sdp, id: inviteId });
  };

  return {
    async invite() {
      first = newPeer('first');
      inviteId = newInviteId();
      adopt(first, first.pc.createDataChannel('session'));
      await first.pc.setLocalDescription(await first.pc.createOffer());
      await gathered(first.pc);
      const code = codeOf(first, 'offer');
      set('waiting');
      return code;
    },
    async join(code) {
      const { type, sdp, id } = unpackInvite(code);
      if (type !== 'offer') throw new InviteError('This is an answer code. Scan the invite on the other device.');
      first = newPeer('first');
      inviteId = id;
      await first.pc.setRemoteDescription({ type, sdp });
      await first.pc.setLocalDescription(await first.pc.createAnswer());
      await gathered(first.pc);
      const answer = codeOf(first, 'answer');
      compare(sdp);
      nudge(sdp);
      set('waiting');
      return answer;
    },
    async accept(code) {
      const { type, sdp, id } = unpackInvite(code);
      if (type !== 'answer') throw new InviteError('This is an invite code. Scan the answer on the other device.');
      if (id !== inviteId) throw new InviteError('This answer belongs to another invite. Show this invite again.');
      if (answered === sdp) return;
      if (first.pc.signalingState !== 'have-local-offer') throw new InviteError('This invite was already answered.');
      await first.pc.setRemoteDescription({ type, sdp });
      answered = sdp;
      onLog('Answer read');
      compare(sdp);
      nudge(sdp);
      set('linking');
      giveUp = setTimeout(() => {
        if (state !== 'linking') return;
        onLog('The devices did not find each other');
        set('failed');
      }, GIVE_UP_MS);
    },
    send: (data) => post('data', data),
    view: () => ({ state, rtt, path, returns }),
    close() {
      set('closed');
      clearInterval(timer);
      clearInterval(nudger);
      clearTimeout(giveUp);
      for (const p of [...peers]) retire(p);
      active = null;
      mine = null;
    },
  };
}
