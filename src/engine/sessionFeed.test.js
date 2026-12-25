// =============================================================================
// sessionFeed.test: as rolagens da mesa
// =============================================================================
// O QUE FAZ
//   Prova o resumo de cada tipo de rolagem, a leitura do que chega, e a lista: trocar, tirar e o limite.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { addRoll, readRoll, rollOf } from './sessionFeed';

describe('as rolagens da mesa', () => {
  it('resume o que foi rolado, e só isso', () => {
    expect(rollOf({ id: 'a', kind: 'attack', label: 'Longsword', rolls: { total: 25, isCritical: true } })).toEqual({ id: 'a', label: 'Longsword', what: 'to hit', total: 25, mark: 'critical' });
    expect(rollOf({ id: 'b', kind: 'check', label: 'Stealth', rolls: { total: 3, isFumble: true } })).toMatchObject({ what: '', mark: 'natural 1' });
    expect(rollOf({ id: 'c', kind: 'use', label: 'Breath', payload: { attack: { total: 14, natural: 9 } }, rolls: { total: 14 } })).toMatchObject({ what: 'to hit', total: 14 });
    expect(rollOf({ id: 'd', kind: 'use', label: 'Rage', payload: {} })).toBeNull();
    expect(rollOf({ id: 'e', kind: 'damage', label: 'Hurt', payload: { taken: 5 }, rolls: { total: 5 } })).toBeNull();
    expect(rollOf(undefined)).toBeNull();
  });

  it('confere o que chega', () => {
    expect(readRoll({ id: 'a', label: ' Long\nsword ', what: 'to hit', total: 99999, mark: 'x', who: 'Aria' })).toEqual({ id: 'a', label: 'Long sword', what: 'to hit', total: 9999, mark: null, who: 'Aria' });
    expect(readRoll({ id: 'a', gone: true })).toEqual({ id: 'a', gone: true });
    expect([readRoll({ id: 'a', label: 'x' }), readRoll({ label: 'x', total: 1 }), readRoll(null)]).toEqual([null, null, null]);
  });

  it('a mais nova primeiro; a mesma troca, a desfeita sai, e a lista tem fim', () => {
    let feed = addRoll(addRoll([], { id: 'a', total: 1 }), { id: 'b', total: 2 });
    expect(feed.map((r) => r.id)).toEqual(['b', 'a']);
    feed = addRoll(feed, { id: 'a', total: 9 });
    expect(feed[1].total).toBe(9);
    expect(addRoll(feed, { id: 'b', gone: true }).map((r) => r.id)).toEqual(['a']);
    for (let i = 0; i < 80; i += 1) feed = addRoll(feed, { id: `n${i}`, total: i });
    expect(feed).toHaveLength(60);
  });
});
