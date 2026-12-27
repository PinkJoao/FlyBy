// =============================================================================
// mailbox.test: a conversa com o serviço de entrada
// =============================================================================
// O QUE FAZ
//   Confere, com um EventSource de mentira, os endereços e corpos mandados, a leitura dos avisos do banco e a escuta que
//   se refaz quando o serviço recusa ou emudece.
//
// FUNÇÕES
//   Source: um EventSource falso que guarda os abertos. fake(): o correio com o que foi mandado anotado.
// -----------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changesOf, createMailbox } from './mailbox';

class Source extends EventTarget {
  static open = [];

  constructor(url) {
    super();
    this.url = url;
    this.readyState = 1;
    Source.open.push(this);
  }

  close() {
    this.readyState = 2;
  }

  say(type, data) {
    this.dispatchEvent(Object.assign(new Event(type), { data: JSON.stringify(data) }));
  }
}

function fake(ok = true) {
  const sent = [];
  const box = createMailbox({
    base: 'https://db.test',
    room: 'R',
    io: { EventSource: Source, fetch: async (url, opts) => { sent.push([opts.method, url, opts.body ? JSON.parse(opts.body) : null]); return { ok, status: ok ? 204 : 401 }; } },
  });
  return { sent, box };
}

beforeEach(() => {
  Source.open = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('mailbox', () => {
  it('manda o pedido e a resposta com a hora do servidor', async () => {
    const { sent, box } = fake();
    await box.putAsk('a', 'X');
    await box.putReply('a', 'Y');
    await box.dropAsk('a');
    await box.clear();
    expect(sent).toEqual([
      ['PUT', 'https://db.test/rooms/R/asks/a.json?print=silent', { c: 'X', t: { '.sv': 'timestamp' } }],
      ['PUT', 'https://db.test/rooms/R/replies/a.json?print=silent', { c: 'Y', t: { '.sv': 'timestamp' } }],
      ['DELETE', 'https://db.test/rooms/R/asks/a.json?print=silent', null],
      ['DELETE', 'https://db.test/rooms/R.json?print=silent', null],
    ]);
  });

  it('uma recusa do serviço vira erro', async () => {
    await expect(fake(false).box.putAsk('a', 'X')).rejects.toThrow('401');
  });

  it('avisa os pedidos que já estavam, os que entram e os que saem', () => {
    const got = [];
    fake().box.watchAsks((id, c) => got.push([id, c]));
    const [s] = Source.open;
    expect(s.url).toBe('https://db.test/rooms/R/asks.json');
    s.say('put', { path: '/', data: { a: { c: '1', t: 1 }, b: { c: '2', t: 2 } } });
    s.say('put', { path: '/c', data: { c: '3', t: 3 } });
    s.say('put', { path: '/a', data: null });
    s.say('put', { path: '/', data: null });
    expect(got).toEqual([['a', '1'], ['b', '2'], ['c', '3'], ['a', null], ['b', null], ['c', null]]);
  });

  it('a resposta só avisa quando existe', () => {
    const got = [];
    fake().box.watchReply('a', (c) => got.push(c));
    const [s] = Source.open;
    s.say('put', { path: '/', data: null });
    s.say('put', { path: '/', data: { c: 'Y', t: 1 } });
    expect(got).toEqual(['Y']);
  });

  it('a escuta recusada é refeita, e parada não volta', () => {
    const net = [];
    const stop = fake().box.watchAsks(() => {}, (on) => net.push(on));
    Source.open[0].readyState = 2;
    Source.open[0].onerror();
    expect(net).toEqual([false]);
    vi.advanceTimersByTime(5000);
    expect(Source.open).toHaveLength(2);
    stop();
    vi.advanceTimersByTime(200000);
    expect(Source.open).toHaveLength(2);
    expect(Source.open[1].readyState).toBe(2);
  });

  it('a escuta muda por mais de 75 s é refeita; com o sinal do serviço, não', () => {
    fake().box.watchAsks(() => {});
    for (let i = 0; i < 5; i += 1) {
      vi.advanceTimersByTime(30000);
      Source.open[0].say('keep-alive', null);
    }
    expect(Source.open).toHaveLength(1);
    vi.advanceTimersByTime(81000);
    expect(Source.open).toHaveLength(2);
  });

  it('um aviso quebrado não muda nada', () => {
    expect(changesOf({ type: 'put', data: '{' })).toEqual([]);
    expect(changesOf({ type: 'put', data: 'null' })).toEqual([]);
    expect(changesOf({ type: 'patch', data: '{"path":"/a","data":{"c":"1"}}' })).toEqual([[['a', 'c'], '1']]);
  });

  it('sem ninguém para chegar, pergunta de tempos em tempos e não repete um pedido', async () => {
    const got = [];
    const net = [];
    let near = true;
    let now = { a: { c: '1', t: 1 }, b: { c: '2', t: 2 } };
    const io = { EventSource: Source, fetch: async () => (now ? { ok: true, json: async () => now } : { ok: false, status: 503 }) };
    const stop = createMailbox({ base: 'https://db.test', room: 'R', io }).watchAsks((id, c) => got.push([id, c]), (on) => net.push(on), () => near);
    const [s] = Source.open;
    s.say('put', { path: '/', data: now });
    near = false;
    stop.look();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.readyState).toBe(2);
    expect(got).toEqual([['a', '1'], ['b', '2']]);
    now = { b: { c: '2', t: 2 }, c: { c: '3', t: 3 } };
    await vi.advanceTimersByTimeAsync(15000);
    expect(got.slice(2)).toEqual([['a', null], ['c', '3']]);
    now = null;
    await vi.advanceTimersByTimeAsync(15000);
    expect(net.at(-1)).toBe(false);
    expect(Source.open).toHaveLength(1);
    near = true;
    stop.look();
    expect(Source.open).toHaveLength(2);
    stop();
    expect(Source.open[1].readyState).toBe(2);
  });
});
