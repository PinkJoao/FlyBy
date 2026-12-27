// =============================================================================
// room: a sala de uma sessão, com a chave que só está no convite
// =============================================================================
// O QUE FAZ
//   O convite de um QR só é um link com 16 bytes sorteados depois do `#`. Deles saem duas coisas que não se ligam entre
//   si para quem vê de fora: o endereço da sala no serviço de entrada e a chave que cifra o que passa por ele.
//
// FUNÇÕES
//   newSecret(): um segredo novo (22 sinais). secretFrom(text): o segredo de um link ou de um texto colado, ou null.
//   joinLink(origin, secret): o link do convite.
//   openRoom(secret): { id, seal(where, value), open(where, text) }; `open` devolve null se o texto não é desta sala.
//   proofOf(pass, text): a prova de quem já foi aceito: só quem tem o passe a faz.
//   Por dentro: toText(bytes), toBytes(text): bytes em base64 de URL e de volta.
//
// DECISÕES E ARMADILHAS
//   - O que vem depois do `#` não sai do aparelho: nem o servidor do app nem o serviço de entrada o recebem.
//   - `where` entra na cifra: um pedido copiado para o lugar de outro não abre.
//   - O passe não viaja no pedido, só a prova dele sobre a oferta: todos da mesa têm a chave da sala e o leriam.
//   - A cifra do navegador só existe em https ou em localhost.
// -----------------------------------------------------------------------------

const te = new TextEncoder();
const SECRET = /^[\w-]{22}$/;

/** Bytes em base64 de URL. */
const toText = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

/** O base64 de URL de volta a bytes. */
const toBytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

/** Um segredo novo. */
export const newSecret = () => toText(crypto.getRandomValues(new Uint8Array(16)));

/** O segredo de um link de convite ou de um texto colado, ou null. */
export function secretFrom(text) {
  const t = String(text ?? '').trim();
  const last = t.includes('#') ? t.slice(t.lastIndexOf('#') + 1) : t;
  return SECRET.test(last) ? last : null;
}

/** O link do convite. */
export const joinLink = (origin, secret) => `${origin}/join#${secret}`;

/**
 * A sala de um segredo.
 * @param {string} secret
 */
export async function openRoom(secret) {
  const base = await crypto.subtle.importKey('raw', toBytes(secret), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const way = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: te.encode(info) });
  const id = toText(await crypto.subtle.deriveBits(way('flyby room'), base, 128));
  const key = await crypto.subtle.deriveKey(way('flyby key'), base, { name: 'AES-GCM', length: 128 }, false, ['encrypt', 'decrypt']);
  return {
    id,
    async seal(where, value) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const out = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(where) }, key, te.encode(JSON.stringify(value)));
      return toText([...iv, ...new Uint8Array(out)]);
    },
    async open(where, text) {
      try {
        const bytes = toBytes(text);
        const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: te.encode(where) }, key, bytes.slice(12));
        return JSON.parse(new TextDecoder().decode(out));
      } catch {
        return null;
      }
    },
  };
}

/** A prova de que este aparelho tem o passe. */
export async function proofOf(pass, text) {
  const key = await crypto.subtle.importKey('raw', toBytes(pass), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toText(await crypto.subtle.sign('HMAC', key, te.encode(text)));
}
