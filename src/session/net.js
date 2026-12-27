// =============================================================================
// net: a sessão fora do mesmo Wi-Fi
// =============================================================================
// O QUE FAZ
//   Diz ao navegador a quem perguntar o endereço deste aparelho na internet (STUN) e, quando a mesa tem um, o intermediário dela (TURN);
//   por onde uma ligação aberta passa; e se esta rede costuma aceitar ligação de longe.
//
// FUNÇÕES
//   stunList(): os serviços de STUN em uso. iceConfig(relay): a configuração de uma RTCPeerConnection.
//   gathered(pc, relay): espera o aparelho listar os endereços, só o tempo que vale a pena.
//   relayUrls(text): os endereços que a pessoa digitou, no formato do navegador; null se não servem.
//   pathOf(pc): 'same' (a mesma rede), 'internet', 'relay' ou null, da ligação em uso.
//   checkNetwork(): { verdict, ip6 }: 'open', 'hard' (a rede dá um endereço por destino), 'blocked' (ninguém respondeu) ou 'offline'.
//   checkRelay(relay): se o intermediário aceitou o usuário e a senha.
//   kindOf(local, remote, publics): a regra pura de pathOf. verdictOf(candidates): a de checkNetwork.
//   Por dentro: listAddresses(config, ms): as linhas de endereço que o navegador acha.
//
// DECISÕES E ARMADILHAS
//   - Nenhum serviço daqui tem conta do FlyBy nem pode cobrar: três operadores de STUN de donos diferentes, e basta um. Uma
//     publicação troca a lista por `VITE_STUN_URLS`, com vírgulas; os testes de tela, por `__flybyStun`.
//   - O jogo não passa pelo STUN: é uma pergunta de uns 100 bytes no começo.
//   - Sem internet ninguém é chamado; num Wi-Fi sem internet, que o navegador não percebe, a primeira espera para em 3 s e as outras, em menos de 1.
//   - O intermediário é só do aparelho do mestre: o endereço que ele empresta vai no código, e o usuário e a senha nunca saem dali.
//   - Um aparelho com VPN ou com cabo e Wi-Fi tem mais de um endereço sem que a rede seja das difíceis: só conta porta nova na mesma interface.
// -----------------------------------------------------------------------------

import { addressScope, publicAddresses, changesPorts } from './invite';

const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478', 'stun:stun.nextcloud.com:3478'];
const WAIT_MS = 3000;
const SHORT_MS = 800;
const MORE_MS = 400;
const CHECK_MS = 12000;
let silent = false;

/** Os serviços de STUN em uso. */
export const stunList = () => globalThis.__flybyStun ?? import.meta.env.VITE_STUN_URLS?.split(',').map((s) => s.trim()).filter(Boolean) ?? STUN;

/** A configuração de uma conexão; `relay` é o intermediário da mesa ({ url, username, credential, hide }), ou null. */
export function iceConfig(relay = null) {
  if (navigator.onLine === false) return {};
  const urls = stunList();
  const turn = relay && relayUrls(relay.url);
  return {
    iceServers: [
      ...urls.map((u) => ({ urls: u })),
      ...(turn ? [{ urls: turn, username: relay.username, credential: relay.credential }] : []),
    ],
    ...(turn && relay.hide ? { iceTransportPolicy: 'relay' } : {}),
  };
}

/** Os endereços de TURN de um texto, ou null. */
export function relayUrls(text) {
  const list = String(text ?? '').split(/[\s,]+/).filter(Boolean).map((u) => (/^turns?:/i.test(u) ? u : `turn:${u}`));
  return list.length && list.every((u) => /^turns?:(\[[0-9a-f:]+\]|[a-z0-9.-]+)(:\d{1,5})?(\?transport=(udp|tcp))?$/i.test(u)) ? list : null;
}

/** Espera o aparelho listar os endereços dele. */
export function gathered(pc, relay = null) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const wanted = relay ? /typ relay/ : /typ (srflx|relay)/;
    let timer = null;
    const end = () => {
      clearTimeout(timer);
      resolve();
    };
    timer = setTimeout(() => {
      silent = true;
      end();
    }, silent && !relay ? SHORT_MS : WAIT_MS);
    pc.addEventListener('icecandidate', (e) => {
      if (!wanted.test(e.candidate?.candidate ?? '')) return;
      silent = false;
      setTimeout(end, MORE_MS);
    });
    pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && end());
  });
}

/** Por onde passa um par de endereços; `publics` são os endereços deste aparelho na internet. */
export function kindOf(local, remote, publics = []) {
  if (local?.candidateType === 'relay' || remote?.candidateType === 'relay') return 'relay';
  const address = remote?.address ?? remote?.ip;
  const scope = address && addressScope(address);
  if (!scope) return local?.candidateType === 'host' && remote?.candidateType !== 'srflx' ? 'same' : 'internet';
  if (remote.candidateType !== 'srflx' && ['private', 'link'].includes(scope)) return 'same';
  const net = (a) => (a.includes(':') ? a.split(':').slice(0, 4).map((x) => parseInt(x || '0', 16)).join(':') : a);
  return publics.some((p) => net(p) === net(address)) ? 'same' : 'internet';
}

/** Por onde passa a ligação em uso. */
export async function pathOf(pc) {
  const stats = await pc.getStats().catch(() => null);
  if (!stats) return null;
  const all = [...stats.values()];
  const id = all.find((s) => s.type === 'transport')?.selectedCandidatePairId;
  const pair = stats.get(id) ?? all.find((s) => s.type === 'candidate-pair' && (s.selected || (s.nominated && s.state === 'succeeded')));
  return pair ? kindOf(stats.get(pair.localCandidateId), stats.get(pair.remoteCandidateId), publicAddresses(pc.localDescription?.sdp ?? '')) : null;
}

/** As linhas de endereço que o navegador acha com uma configuração. */
async function listAddresses(config, ms = CHECK_MS) {
  const pc = new RTCPeerConnection(config);
  const lines = [];
  const done = new Promise((resolve) => {
    pc.addEventListener('icecandidate', (e) => (e.candidate?.candidate ? lines.push(e.candidate.candidate) : !e.candidate && resolve()));
    setTimeout(resolve, ms);
  });
  try {
    pc.createDataChannel('check');
    await pc.setLocalDescription(await pc.createOffer());
    await done;
  } finally {
    pc.close();
  }
  return lines;
}

/** O que os endereços dizem da rede. */
export function verdictOf(lines) {
  const sdp = lines.map((l) => `a=${l}`).join('\r\n');
  const found = publicAddresses(sdp);
  return { verdict: changesPorts(sdp) ? 'hard' : found.length || / typ srflx/.test(sdp) ? 'open' : 'blocked', ip6: found.some((a) => a.includes(':')) };
}

/** Esta rede costuma aceitar ligação de longe? */
export async function checkNetwork() {
  if (navigator.onLine === false) return { verdict: 'offline', ip6: false };
  return verdictOf(await listAddresses(iceConfig()));
}

/** O intermediário respondeu e aceitou a senha? */
export async function checkRelay(relay) {
  const lines = await listAddresses({ ...iceConfig({ ...relay, hide: true }) });
  return lines.some((l) => / typ relay/.test(l));
}
