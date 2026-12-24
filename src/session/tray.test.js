// =============================================================================
// tray.test: nada se perde e nada se repete, com a ligação caindo e os lados fechando
// =============================================================================
// O QUE FAZ
//   Duas caixas uma contra a outra sobre um fio que cai, engole mensagens e volta, com o que cada lado guardou.
//
// FUNÇÕES
//   pair(): as duas caixas e o fio: { a, b, got, wire, saved, reopen(side, lost) }. all(n): "m1" até "mN".
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { createTray } from './tray';

function pair() {
  const wire = { up: true, swallow: false };
  const got = { a: [], b: [] };
  const saved = { a: null, b: null };
  const p = { wire, got, saved };
  const other = { a: 'b', b: 'a' };
  p.reopen = (side, lost = false) => {
    if (lost) saved[side] = null;
    p[side] = createTray({
      saved: saved[side],
      send: (raw) => {
        if (!wire.up) return false;
        if (!wire.swallow) p[other[side]].take(JSON.parse(JSON.stringify(raw)));
        return true;
      },
      deliver: (m) => got[side].push(m),
      onSave: (box) => { saved[side] = JSON.parse(JSON.stringify(box)); },
    });
  };
  p.reopen('a');
  p.reopen('b');
  return p;
}

const all = (n) => Array.from({ length: n }, (_, i) => `m${i + 1}`);

describe('tray', () => {
  it('entrega na ordem e esvazia com a confirmação', () => {
    const p = pair();
    all(3).forEach((m) => p.a.push(m));
    p.b.push('de volta');
    expect(p.got).toEqual({ b: all(3), a: ['de volta'] });
    expect([p.a.pending(), p.b.pending()]).toEqual([0, 0]);
  });

  it('o que foi dito com a ligação caída chega na volta, uma vez', () => {
    const p = pair();
    p.a.push('m1');
    p.wire.up = false;
    p.a.push('m2');
    p.a.push('m3');
    expect(p.a.pending()).toBe(2);
    p.wire.up = true;
    p.a.resend();
    p.a.resend();
    expect(p.got.b).toEqual(all(3));
    expect(p.a.pending()).toBe(0);
  });

  it('um canal morto que engole sem erro: a seguinte espera a que falta', () => {
    const p = pair();
    p.wire.swallow = true;
    p.a.push('m1');
    p.wire.swallow = false;
    p.a.push('m2');
    expect(p.got.b).toEqual([]);
    p.a.beat(Date.now() + 1000);
    expect(p.got.b).toEqual([]);
    p.a.beat(Date.now() + 5000);
    expect(p.got.b).toEqual(all(2));
  });

  it('a confirmação que se perde não repete a entrega', () => {
    const p = pair();
    const take = p.a.take;
    p.a.take = () => true;
    p.a.push('m1');
    expect([p.got.b, p.a.pending()]).toEqual([['m1'], 1]);
    p.a.take = take;
    p.a.resend();
    expect([p.got.b, p.a.pending()]).toEqual([['m1'], 0]);
  });

  it('os dois lados fecham e abrem com o que guardaram', () => {
    const p = pair();
    p.a.push('m1');
    p.wire.up = false;
    p.a.push('m2');
    p.reopen('a');
    p.reopen('b');
    p.wire.up = true;
    p.a.resend();
    p.a.push('m3');
    expect(p.got.b).toEqual(all(3));
  });

  it('um lado que perdeu tudo não trava o outro', () => {
    const p = pair();
    all(2).forEach((m) => p.a.push(m));
    p.reopen('b', true);
    p.a.push('m3');
    expect(p.got.b).toEqual(all(3));
    p.reopen('a', true);
    p.a.push('outra');
    expect(p.got.b).toEqual([...all(3), 'outra']);
  });

  it('o que não é da caixa passa adiante, e o torto não derruba', () => {
    const p = pair();
    expect(p.a.take({ t: 'vitals' })).toBe(false);
    expect(p.a.take(null)).toBe(false);
    expect(p.a.take({ t: 'n', e: 3, n: 'x' })).toBe(true);
    expect(p.a.take({ t: 'ack', e: 'zz', n: 9 })).toBe(true);
    expect(p.got.a).toEqual([]);
  });
});
