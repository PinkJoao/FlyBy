// =============================================================================
// hiding.test: esconder-se, e o que revela
// =============================================================================
// O QUE FAZ
//   Confere o Hide na DC 15, o ataque que o encerra, e a Invisibility que acaba com a concentração sem apagar a da magia lançada agora.
//
// FUNÇÕES
//   st(patch): um estado de jogo.
//
// DECISÕES E ARMADILHAS
//   - As operações são aplicadas de verdade: a ordem delas é o que se confere.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { firstOnly, hideOps, reveal } from './hiding';
import { applyOp, emptyPlayState } from './playState';

const st = (patch = {}) => ({ ...emptyPlayState(), ...patch });

describe('esconder-se', () => {
  it('precisa de 15, e o total vira a CD de quem procura', () => {
    expect(hideOps(st(), 14)).toEqual([]);
    expect(hideOps(st(), 18)[0].add).toMatchObject({ label: 'Hidden', notes: [expect.stringContaining('DC 18'), expect.any(String)] });
  });

  it('o ataque encerra, o teste não', () => {
    const state = st({ modifiers: [{ id: 'h', label: 'Hidden', effects: [] }] });
    expect(reveal(state, { kind: 'check', ops: [], payload: {} }).ops).toEqual([]);
    expect(reveal(state, { kind: 'attack', ops: [], payload: {} })).toMatchObject({ ops: [{ op: 'modifier', remove: 'h' }], payload: { revealed: ['Hidden ends'] } });
  });

  it('a magia nova fica concentrada quando a Invisibility acaba', () => {
    const state = st({ concentration: { name: 'Invisibility' }, modifiers: [{ id: 'i', label: 'Invisibility', concentration: 'k', effects: [] }] });
    const after = reveal(state, { kind: 'cast', ops: [{ op: 'concentration', value: { name: 'Hold Person' } }], payload: {} }).ops.reduce(applyOp, state);
    expect(after.concentration.name).toBe('Hold Person');
    expect(after.modifiers).toEqual([]);
  });

  it('num Multiattack só o primeiro ataque aproveita', () => {
    expect([{ source: 'Hidden' }, { once: 'x', source: 'Sap' }, { source: 'Bless' }].map(firstOnly)).toEqual([true, true, false]);
  });
});
