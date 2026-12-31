// =============================================================================
// wire: o que os dois lados da mudança de endereço usam
// =============================================================================
// O QUE FAZ
//   A mudança leva o que está guardado de um endereço do FlyBy para outro, na mesma aba, sem ninguém tocar em nada: um navegador não deixa
//   um site ler o que é de outro, então os dois se revezam e passam os dados pelo `#` do endereço, que nunca sai do aparelho. Aqui mora o
//   que eles têm em comum: o texto do `#`, a cifra, a compressão e uma gaveta para o que espera entre uma ida e outra.
//
//   A conversa: `#hi=` (o antigo chama), `#key=` (o novo manda uma chave), `#part=` e `#next=` (os pedaços), `#done=` (gravado) e `#home=`
//   (a página que a pessoa queria).
//
// FUNÇÕES
//   toText(bytes), fromText(text): bytes em letras que cabem num endereço, e de volta.
//   newKeys(), publicOf(keys), sharedKey(mine, theirs): as chaves de uma mudança só, e a que os dois calculam sem mandar.
//   seal(value, key), unseal(iv, text, key): um valor comprimido e cifrado, e de volta; o que mudou no caminho não abre.
//   split(text, size): os pedaços. moving(at, total): o que se lê enquanto eles passam. newId(): o número de uma mudança, com a hora na frente.
//   keep(name, value), kept(name), forget(): a gaveta, no banco `flyby-move` de cada endereço. sweep(): tira dela o que ficou de uma mudança velha.
//   done(request): espera um pedido do IndexedDB. Por dentro: pipe(bytes, stream), drawer(mode, act).
//   here(place): o endereço de uma página deste site, ou '/'. go(url): vai, sem deixar a página de agora no botão de voltar.
//
// DECISÕES E ARMADILHAS
//   - PART é o maior que passa com folga: o Firefox recusa um endereço de 1 MB, e os outros um de 2 MB (medido). Menos pedaços, menos tempo para
//     alguém sair no meio: com 500 KB, uma campanha cheia de imagens levava 25 s.
//   - Cada mudança guarda o que é seu com o número dela no nome: duas janelas mudando ao mesmo tempo não apagam uma a da outra.
//   - ATENÇÃO: `here` só aceita uma página deste site: o `#home=` pode vir de qualquer lugar, e um `javascript:` ali rodaria com os dados da pessoa.
//   - A chave particular não pode ser lida nem por quem a guardou, e a gaveta se esvazia no fim: o que fica no histórico do navegador não abre mais.
// -----------------------------------------------------------------------------

const PART = (/Firefox/.test(globalThis.navigator?.userAgent) ? 500 : 1400) * 1024;
const STALE_MS = 10 * 60_000;
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const CIPHER = 'AES-GCM';
const STORE = 'kept';

/** Bytes em letras de endereço. */
export function toText(bytes) {
  const all = new Uint8Array(bytes);
  let out = '';
  for (let i = 0; i < all.length; i += 0x8000) out += String.fromCharCode(...all.subarray(i, i + 0x8000));
  return btoa(out).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** E de volta. */
export const fromText = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Um par de chaves só para esta mudança. */
export const newKeys = () => crypto.subtle.generateKey(CURVE, false, ['deriveKey']);

/** A metade que se manda. */
export const publicOf = async (keys) => toText(await crypto.subtle.exportKey('raw', keys.publicKey));

/** A chave que os dois lados calculam. */
export async function sharedKey(mine, theirs) {
  const other = await crypto.subtle.importKey('raw', fromText(theirs), CURVE, false, []);
  return crypto.subtle.deriveKey({ name: 'ECDH', public: other }, mine, { name: CIPHER, length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Um valor comprimido e cifrado. */
export async function seal(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const small = await pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'));
  return { iv: toText(iv), text: toText(await crypto.subtle.encrypt({ name: CIPHER, iv }, key, small)) };
}

/** O valor, de volta. */
export async function unseal(iv, text, key) {
  const small = await crypto.subtle.decrypt({ name: CIPHER, iv: fromText(iv) }, key, fromText(text));
  return JSON.parse(new TextDecoder().decode(await pipe(small, new DecompressionStream('gzip'))));
}

/** Um texto em pedaços que cabem num endereço. */
export const split = (text, size = PART) => Array.from({ length: Math.max(1, Math.ceil(text.length / size)) }, (_, i) => text.slice(i * size, (i + 1) * size));

/** O que se lê enquanto eles passam. */
export const moving = (at, total) => `Moving your characters${total > 1 ? `: ${at + 1} of ${total}` : ''}. Keep this page open.`;

/** O número de uma mudança, com a hora na frente. */
export const newId = () => `${Date.now().toString(36)}-${toText(crypto.getRandomValues(new Uint8Array(12)))}`;

/** Espera um pedido do IndexedDB. */
export const done = (request) => new Promise((ok, fail) => {
  request.onsuccess = () => ok(request.result);
  request.onerror = () => fail(request.error);
});

/** Abre a gaveta e faz uma coisa nela. */
async function drawer(mode, act) {
  const open = indexedDB.open('flyby-move', 1);
  open.onupgradeneeded = () => open.result.createObjectStore(STORE);
  const db = await done(open);
  try {
    const tx = db.transaction(STORE, mode);
    const end = new Promise((ok, fail) => { tx.oncomplete = ok; tx.onabort = () => fail(tx.error); });
    const out = await done(act(tx.objectStore(STORE)));
    await end;
    return out;
  } finally {
    db.close();
  }
}

export const keep = (name, value) => drawer('readwrite', (s) => s.put(value, name));
export const kept = (name) => drawer('readonly', (s) => s.get(name));
export const forget = () => drawer('readwrite', (s) => s.clear());

/** Tira o que ficou de uma mudança velha. */
export async function sweep(now = Date.now()) {
  const names = await drawer('readonly', (s) => s.getAllKeys());
  const old = names.filter((n) => !(now - parseInt(n, 36) < STALE_MS));
  for (const n of old) await drawer('readwrite', (s) => s.delete(n));
}

/** O endereço de uma página deste site, ou '/'. */
export function here(place, origin = location.origin) {
  try {
    const url = new URL(place, origin);
    return url.origin === origin ? url.pathname + url.search + url.hash : '/';
  } catch {
    return '/';
  }
}

/** Vai, sem deixar a página de agora no botão de voltar. */
export const go = (url) => location.replace(url);
