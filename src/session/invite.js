// =============================================================================
// invite: o convite e a resposta de uma sessão, curtos o bastante para um QR
// =============================================================================
// O QUE FAZ
//   A oferta (ou a resposta) de um canal de dados WebRTC é um texto de uns 700 caracteres, quase todo fixo. Aqui
//   ficam só as partes que mudam (a credencial, a impressão digital, os endereços) num bloco de bytes escrito com 41
//   sinais, e o texto inteiro é refeito do outro lado.
//
// FUNÇÕES
//   packInvite({ type, sdp, id }): o código curto de uma oferta ou resposta; `id` liga a resposta ao convite dela.
//   unpackInvite(code): { type, sdp, id }; lança InviteError se o código não serve.
//   newInviteId(): um id aleatório de 32 bits.
//   describeAddresses(sdp): o que o aparelho ofereceu, sem o endereço: "ip4 private on wifi", "hidden" (o `.local`).
//   sameNetwork(a, b): os tipos ('ip4', 'ip6') em que dois SDP estão na mesma rede; [] se em nenhum, null quando não dá
//     para saber (só nomes `.local`).
//   gatewayOf(sdp): o endereço `.1` da rede local do aparelho, ou null se ele não a mostra.
//   renewCandidates(sdp, turn): os endereços do SDP com outra identidade a cada volta, para o navegador testá-los de novo.
//   InviteError: o erro com a frase que a tela mostra.
//   Por dentro: field(sdp, re, what), candidatesOf(sdp), addressBytes(address), addressText(kind, bytes),
//     toCode(bytes), fromCode(code), sdpOf(parts), writer(), reader(bytes), networksOf(sdp), scopeOf(c), carrierOf(cost).
//
// DECISÕES E ARMADILHAS
//   - O código leva a impressão digital do certificado: quem o leu na mesa liga com aquele aparelho e nenhum outro.
//   - Os 41 sinais (`SIGNS`) são do modo alfanumérico do QR, que gasta 5,5 bits por sinal: o
//     mesmo convite cabe num QR bem menos denso que em base64. Ficam de fora o espaço, que a colagem perde, e o
//     asterisco, que um aplicativo de mensagens troca por negrito.
//   - Só UDP e só endereços diretos (`host` e `srflx`): o TCP não ajuda na mesma rede e dobraria o QR.
//   - O navegador esconde o IP local atrás de um nome `<uuid>.local`: vira os 16 bytes do uuid.
//   - A prioridade dos endereços é refeita pela ordem em que vieram: só a ordem importa para o ICE.
//   - O 192.0.0.x é o IPv4 que o Android inventa no 4G e no 5G (464XLAT), igual em todo celular, e o fe80:: existe em toda rede:
//     nenhum dos dois prova a mesma rede.
//   - O tipo da rede sai do `network-cost` do navegador (0 cabo, 10 Wi-Fi, 250 ou mais dados móveis, mais 1 com VPN);
//     sem a permissão da câmera ele vem 999 e o endereço vem escondido.
//   - O código vem de fora (câmera, texto colado): todo tamanho é conferido antes de ler, e o que vai para o SDP
//     é conferido por caractere, para uma credencial não carregar uma linha a mais.
// -----------------------------------------------------------------------------

const VERSION = 2;
const PREFIX = 'FB';
const SIGNS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+-./:';
const BASE = SIGNS.length;
const OTHER_VERSION = 'The two devices have different versions of FlyBy. Update both and try again.';
const TYPES = ['offer', 'answer'];
const KINDS = ['name', 'ip4', 'ip6'];
const TYPS = ['host', 'srflx'];
const MAX_CANDIDATES = 6;
const ICE_TEXT = /^[A-Za-z0-9+/]+$/;
const MID_TEXT = /^[A-Za-z0-9]{1,16}$/;

/** Um código que não serve, com a frase para a tela. */
export class InviteError extends Error {}

/** Um id aleatório de 32 bits. */
export function newInviteId() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

/** Um campo do SDP, ou o erro dizendo qual faltou. */
function field(sdp, re, what) {
  const m = sdp.match(re);
  if (!m) throw new InviteError(`This browser gave an incomplete connection (${what}).`);
  return m[1].trim();
}

/** Os bytes de um endereço e o tipo dele, ou null se não é um que o código leva. */
function addressBytes(address) {
  const name = address.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.local$/i);
  if (name) return { kind: 'name', bytes: name[1].replaceAll('-', '').match(/../g).map((h) => parseInt(h, 16)) };
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(address)) {
    const bytes = address.split('.').map(Number);
    return bytes.every((b) => b < 256) ? { kind: 'ip4', bytes } : null;
  }
  if (!/^[0-9a-f:]+$/i.test(address) || !address.includes(':')) return null;
  const [head, tail] = address.split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const groups = address.includes('::') ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a;
  if (groups.length !== 8) return null;
  return { kind: 'ip6', bytes: groups.flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]) };
}

/** O endereço de volta ao texto do SDP. */
function addressText(kind, bytes) {
  if (kind === 'ip4') return bytes.join('.');
  const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  if (kind === 'ip6') return hex.match(/.{4}/g).join(':');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}.local`;
}

/** Os endereços UDP diretos do SDP, na ordem de prioridade. */
function candidatesOf(sdp) {
  const found = [];
  for (const m of sdp.matchAll(/^a=candidate:\S+ 1 (\S+) (\d+) (\S+) (\d+) typ (\S+)(?:.* network-cost (\d+))?/gm)) {
    const address = addressBytes(m[3]);
    if (m[1].toLowerCase() !== 'udp' || !TYPS.includes(m[5]) || !address) continue;
    found.push({ ...address, port: Number(m[4]), typ: m[5], priority: Number(m[2]), cost: Number(m[6]) });
  }
  return found.sort((x, y) => y.priority - x.priority).slice(0, MAX_CANDIDATES);
}

/** Os endereços com identidade nova e prioridade menor: repetido igual, o navegador o ignora. */
export function renewCandidates(sdp, turn) {
  return candidatesOf(sdp).map((c, i) => `candidate:${turn * 100 + i} 1 udp ${2113937151 - (turn * 8 + i) * 256} ${addressText(c.kind, c.bytes)} ${c.port} typ ${c.typ}${c.typ === 'srflx' ? ' raddr 0.0.0.0 rport 0' : ''}`);
}

/** De onde é um endereço: 'private', 'public', 'carrier' (da operadora) ou 'link' (só do próprio cabo ou antena). */
function scopeOf({ kind, bytes: [a, b, c] }) {
  if (kind === 'ip6') return a === 0xfe && b >> 6 === 2 ? 'link' : a >> 1 === 0x7e ? 'private' : 'public';
  if ((a === 192 && b === 0 && c === 0) || (a === 100 && b >> 6 === 1)) return 'carrier';
  if (a === 169 && b === 254) return 'link';
  return a === 10 || (a === 172 && b >> 4 === 1) || (a === 192 && b === 168) ? 'private' : 'public';
}

/** O tipo de rede pelo custo que o navegador dá a ela, ou '' se ele não diz. */
function carrierOf(cost) {
  if (!Number.isFinite(cost) || cost >= 999) return '';
  const name = cost >= 250 ? 'mobile data' : cost >= 50 ? 'another network' : cost >= 10 ? 'wifi' : 'cable';
  return ` on ${name}${cost % 10 === 1 ? ' with VPN' : ''}`;
}

/** O que o aparelho ofereceu, um texto por endereço, sem mostrar o endereço. */
export function describeAddresses(sdp) {
  return candidatesOf(sdp).map((c) => (c.kind === 'name' ? 'hidden' : `${c.kind} ${scopeOf(c)}${carrierOf(c.cost)}`));
}

/** O endereço `.1` da rede local de um SDP, ou null. */
export function gatewayOf(sdp) {
  const own = candidatesOf(sdp).find((c) => c.kind === 'ip4' && scopeOf(c) === 'private');
  return own ? [...own.bytes.slice(0, 3), 1].join('.') : null;
}

/** As redes dos endereços de um SDP: as três primeiras partes do IPv4 e a metade alta do IPv6. */
function networksOf(sdp) {
  return candidatesOf(sdp).filter((c) => c.kind !== 'name').map((c) => ({
    kind: c.kind,
    net: ['private', 'public'].includes(scopeOf(c)) ? c.bytes.slice(0, c.kind === 'ip4' ? 3 : 8).join('.') : null,
  }));
}

/** Os tipos de endereço em que os dois lados estão na mesma rede; null se um deles só mostra nomes. */
export function sameNetwork(a, b) {
  const [x, y] = [networksOf(a), networksOf(b)];
  if (!x.length || !y.length) return null;
  return ['ip4', 'ip6'].filter((kind) => x.some((n) => n.kind === kind && n.net && y.some((m) => m.kind === kind && m.net === n.net)));
}

/** Bytes em 41 sinais, com o prefixo do app: dois bytes em três sinais, e o que sobra em dois. */
function toCode(bytes) {
  let out = PREFIX;
  for (let i = 0; i < bytes.length; i += 2) {
    const pair = i + 1 < bytes.length;
    let n = pair ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
    for (let k = pair ? 3 : 2; k > 0; k -= 1) {
      out += SIGNS[n % BASE];
      n = Math.floor(n / BASE);
    }
  }
  return out;
}

/** O código de volta aos bytes. */
function fromCode(code) {
  const text = String(code ?? '').replace(/\s+/g, '');
  if (!text.startsWith(PREFIX) || text.length > 600) throw new InviteError('This is not a FlyBy session code.');
  if (/[a-z_]/.test(text)) throw new InviteError(OTHER_VERSION);
  const out = [];
  for (let i = PREFIX.length; i < text.length; i += 3) {
    const signs = [...text.slice(i, i + 3)].map((c) => SIGNS.indexOf(c));
    const n = signs.reduceRight((sum, v) => sum * BASE + v, 0);
    if (signs.includes(-1) || signs.length < 2 || n > (signs.length === 3 ? 65535 : 255)) throw new InviteError('This code is damaged. Copy or scan it again.');
    if (signs.length === 3) out.push(n >> 8);
    out.push(n & 255);
  }
  return out;
}

/** Escreve bytes, números e textos curtos em sequência. */
function writer() {
  const out = [];
  return {
    out,
    byte: (n) => out.push(n & 255),
    bytes: (list) => out.push(...list),
    text: (s) => out.push(s.length, ...[...s].map((c) => c.charCodeAt(0))),
  };
}

/** Lê o que o writer escreveu, com o erro de código cortado. */
function reader(bytes) {
  let at = 0;
  const take = (n) => {
    if (at + n > bytes.length) throw new InviteError('This code is incomplete. Copy or scan it again.');
    at += n;
    return bytes.slice(at - n, at);
  };
  return { take, byte: () => take(1)[0], text: () => String.fromCharCode(...take(take(1)[0])), done: () => at === bytes.length };
}

/**
 * O código curto de uma oferta ou de uma resposta.
 * @param {{ type: 'offer'|'answer', sdp: string, id: number }} opts
 */
export function packInvite({ type, sdp, id }) {
  const w = writer();
  w.byte(VERSION);
  w.byte(TYPES.indexOf(type));
  w.bytes([id >>> 24, id >>> 16, id >>> 8, id].map((n) => n & 255));
  w.text(field(sdp, /^a=mid:(.+)$/m, 'media id'));
  w.text(field(sdp, /^a=ice-ufrag:(.+)$/m, 'credential'));
  w.text(field(sdp, /^a=ice-pwd:(.+)$/m, 'credential'));
  const print = field(sdp, /^a=fingerprint:sha-256 (.+)$/im, 'fingerprint').split(':').map((h) => parseInt(h, 16));
  if (print.length !== 32) throw new InviteError('This browser gave an incomplete connection (fingerprint).');
  w.bytes(print);
  const candidates = candidatesOf(sdp);
  if (!candidates.length) throw new InviteError('This device has no network address to share. Check the Wi-Fi.');
  w.byte(candidates.length);
  for (const c of candidates) {
    w.byte(KINDS.indexOf(c.kind) | (TYPS.indexOf(c.typ) << 4));
    w.bytes(c.bytes);
    w.bytes([c.port >> 8, c.port & 255]);
  }
  return toCode(w.out);
}

/** O SDP inteiro a partir das partes. */
function sdpOf({ type, mid, ufrag, pwd, print, candidates }) {
  return [
    'v=0',
    'o=- 1 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    `a=group:BUNDLE ${mid}`,
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    ...candidates.map((c, i) => `a=candidate:${i + 1} 1 udp ${2113937151 - i * 256} ${c.address} ${c.port} typ ${c.typ}${c.typ === 'srflx' ? ' raddr 0.0.0.0 rport 0' : ''}`),
    `a=ice-ufrag:${ufrag}`,
    `a=ice-pwd:${pwd}`,
    `a=fingerprint:sha-256 ${print.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':')}`,
    `a=setup:${type === 'offer' ? 'actpass' : 'active'}`,
    `a=mid:${mid}`,
    'a=sctp-port:5000',
    'a=max-message-size:262144',
    '',
  ].join('\r\n');
}

/**
 * O código de volta à oferta ou à resposta.
 * @param {string} code
 * @returns {{ type: 'offer'|'answer', sdp: string, id: number }}
 */
export function unpackInvite(code) {
  const r = reader(fromCode(code));
  if (r.byte() !== VERSION) throw new InviteError(OTHER_VERSION);
  const type = TYPES[r.byte()];
  const id = r.take(4).reduce((n, b) => n * 256 + b, 0);
  const mid = r.text();
  const ufrag = r.text();
  const pwd = r.text();
  const print = r.take(32);
  const count = r.byte();
  const damaged = new InviteError('This code is damaged. Copy or scan it again.');
  if (!type || !MID_TEXT.test(mid) || !ICE_TEXT.test(ufrag) || !ICE_TEXT.test(pwd) || count < 1 || count > MAX_CANDIDATES) throw damaged;
  const candidates = [];
  for (let i = 0; i < count; i += 1) {
    const head = r.byte();
    const kind = KINDS[head & 15];
    const typ = TYPS[head >> 4];
    if (!kind || !typ) throw damaged;
    const address = addressText(kind, r.take(kind === 'ip4' ? 4 : 16));
    const [hi, lo] = r.take(2);
    candidates.push({ address, typ, port: hi * 256 + lo });
  }
  if (!r.done()) throw damaged;
  return { type, id, sdp: sdpOf({ type, mid, ufrag, pwd, print, candidates }) };
}
