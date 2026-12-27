// =============================================================================
// mailbox: o serviço de entrada, que leva o pedido do jogador ao mestre e a resposta de volta
// =============================================================================
// O QUE FAZ
//   Fala com um Realtime Database do Firebase por HTTP comum: o jogador deixa um pedido
//   na sala, o mestre o vê na hora e deixa a resposta. Tudo chega e sai cifrado (session/room). Só serve para entrar: o jogo
//   segue direto entre os aparelhos (session/link).
//
// FUNÇÕES
//   mailboxBase(): o endereço do serviço, ou null se esta publicação não tem um.
//   createMailbox({ base, room, io }): o correio de uma sala.
//     putAsk(id, text), putReply(id, text, more): deixa um pedido ou uma resposta (`more`: opções do fetch, para a página que fecha). dropAsk(id), dropReply(id): tira. clear(): esvazia a sala.
//     readReply(id): a resposta que já está lá, ou null, sem escutar.
//     watchAsks(fn, onNet, alert): chama fn(id, texto ou null, hora) a cada pedido que entra ou sai; devolve a função que para. Enquanto `alert()` diz que
//       alguém está para chegar, escuta na hora; senão, pergunta de tempos em tempos. `look()`, na função devolvida, decide de novo já.
//     watchReply(id, fn, onNet): chama fn(texto) quando a resposta chega; devolve a função que para.
//     onNet(ligado): se o serviço está respondendo.
//   changesOf(event): o que um aviso do serviço muda, em pares [caminho, valor].
//   Por dentro: send(method, path, body, more), watch(path, fn, onNet), get(path).
//
// DECISÕES E ARMADILHAS
//   - Sem biblioteca: o banco aceita PUT e DELETE num endereço `.json` e avisa as mudanças por EventSource.
//   - O endereço vem de `VITE_SESSION_URL`, posta na publicação: o código público não traz nenhum. Sem ela, ficam os dois
//     códigos (N1). Os testes de tela a trocam por `__flybySession`: o build deles é o mesmo que se publica.
//   - O EventSource religa sozinho quando a rede cai, mas desiste quando o serviço recusa: aí a escuta é refeita depois de um
//     tempo. Um celular que dorme pode ficar com uma escuta morta que parece aberta: o serviço manda um sinal a cada 30 s, e
//     sem ele por 75 s ela é refeita.
//   - Cada escuta aberta conta no limite do plano gratuito (100 ao mesmo tempo): o jogador só escuta enquanto espera a resposta, e o mestre
//     só enquanto alguém está para chegar. Uma pergunta comum não ocupa lugar. `known` guarda o que já foi avisado, para as duas
//     formas não repetirem um pedido.
//   - As regras do banco (database.rules.json) aceitam só a forma daqui: quem mudar uma muda a outra.
// -----------------------------------------------------------------------------

const RETRY_MS = 5000;
const QUIET_MS = 75000;
const POLL_MS = 15000;

/** O endereço do serviço de entrada, ou null. */
export function mailboxBase() {
  const url = globalThis.__flybySession ?? import.meta.env.VITE_SESSION_URL;
  return url?.replace(/\/+$/, '') || null;
}

/** O que um aviso do banco muda: o caminho em partes e o valor novo. */
export function changesOf(event) {
  let msg;
  try {
    msg = JSON.parse(event.data);
  } catch {
    return [];
  }
  if (typeof msg?.path !== 'string') return [];
  const at = msg.path.split('/').filter(Boolean);
  if (event.type === 'patch') return Object.entries(msg.data ?? {}).map(([k, v]) => [[...at, ...k.split('/')], v]);
  return [[at, msg.data]];
}

/**
 * O correio de uma sala.
 * @param {{ base: string, room: string, io?: { fetch: typeof fetch, EventSource: typeof EventSource } }} opts
 */
export function createMailbox({ base, room, io = { fetch: (...a) => fetch(...a), EventSource: globalThis.EventSource } }) {
  const url = (path, query = '') => `${base}/rooms/${room}${path}.json${query}`;

  const send = async (method, path, body, more = {}) => {
    const r = await io.fetch(url(path, '?print=silent'), { method, credentials: 'omit', ...more, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (!r.ok) throw new Error(`The entry service refused (${r.status})`);
  };

  const letter = (c) => ({ c, t: { '.sv': 'timestamp' } });

  const watch = (path, fn, onNet = () => {}) => {
    let source = null;
    let heard = 0;
    let retry = null;
    let done = false;
    const open = () => {
      clearTimeout(retry);
      source?.close();
      if (done) return;
      heard = Date.now();
      source = new io.EventSource(url(path));
      const seen = () => {
        heard = Date.now();
        onNet(true);
      };
      for (const type of ['put', 'patch']) {
        source.addEventListener(type, (e) => {
          seen();
          for (const [at, value] of changesOf(e)) fn(at, value);
        });
      }
      source.addEventListener('keep-alive', seen);
      source.addEventListener('cancel', () => {
        onNet(false);
        retry = setTimeout(open, RETRY_MS);
      });
      source.onerror = () => {
        onNet(false);
        if (source.readyState === 2) retry = setTimeout(open, RETRY_MS);
      };
    };
    open();
    const check = setInterval(() => {
      if (Date.now() - heard > QUIET_MS) open();
    }, RETRY_MS);
    return () => {
      done = true;
      clearInterval(check);
      clearTimeout(retry);
      source?.close();
    };
  };

  const get = async (path) => {
    const r = await io.fetch(url(path), { credentials: 'omit', cache: 'no-store' });
    if (!r.ok) throw new Error(`The entry service refused (${r.status})`);
    return r.json();
  };

  const watchAsks = (fn, onNet = () => {}, alert = () => true) => {
    const known = new Map();
    let stop = null;
    let asked = 0;
    let done = false;
    const one = (id, v) => {
      const text = v?.c ?? null;
      if ((known.get(id) ?? null) === text) return;
      if (text == null) known.delete(id);
      else known.set(id, text);
      fn(id, text, v?.t);
    };
    const all = (value) => {
      for (const id of [...known.keys()]) if (!value?.[id]) one(id, null);
      for (const [id, v] of Object.entries(value ?? {})) one(id, v);
    };
    const look = () => {
      if (done) return;
      if (alert()) {
        stop ??= watch('/asks', (at, value) => {
          if (at.length === 0) all(value);
          if (at.length === 1) one(at[0], value);
        }, onNet);
        return;
      }
      stop?.();
      stop = null;
      if (Date.now() - asked < POLL_MS) return;
      asked = Date.now();
      get('/asks').then((value) => {
        if (done || stop) return;
        onNet(true);
        all(value);
      }, () => !done && !stop && onNet(false));
    };
    look();
    const timer = setInterval(look, RETRY_MS);
    return Object.assign(() => {
      done = true;
      clearInterval(timer);
      stop?.();
    }, { look });
  };

  return {
    putAsk: (id, text) => send('PUT', `/asks/${id}`, letter(text)),
    putReply: (id, text, more) => send('PUT', `/replies/${id}`, letter(text), more),
    dropAsk: (id) => send('DELETE', `/asks/${id}`),
    dropReply: (id) => send('DELETE', `/replies/${id}`),
    clear: () => send('DELETE', ''),
    readReply: async (id) => (await get(`/replies/${id}`))?.c ?? null,
    watchAsks,
    watchReply: (id, fn, onNet) => watch(`/replies/${id}`, (at, value) => {
      if (at.length === 0 && typeof value?.c === 'string') fn(value.c);
    }, onNet),
  };
}
