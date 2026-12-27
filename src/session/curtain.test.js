// =============================================================================
// curtain.test: o que sai espera o dado, na ordem, e nunca para sempre
// =============================================================================
// O QUE FAZ
//   A fila de session/curtain: na hora sem dado, na ordem quando ele sai, e o limite de tempo.
// -----------------------------------------------------------------------------

import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterDice, diceEnd, dropCurtain, raiseCurtain } from './curtain';

afterEach(() => {
  dropCurtain();
  vi.useRealTimers();
});

describe('curtain', () => {
  it('sem dado na tela, faz na hora', () => {
    const said = [];
    afterDice(() => said.push(1));
    expect(said).toEqual([1]);
  });

  it('com o dado na tela, espera e sai na ordem', async () => {
    const said = [];
    raiseCurtain();
    afterDice(() => said.push('golpe'));
    afterDice(() => said.push('vida'));
    const end = diceEnd().then(() => said.push('fim'));
    expect(said).toEqual([]);
    dropCurtain();
    expect(said).toEqual(['golpe', 'vida']);
    await end;
    expect(said).toEqual(['golpe', 'vida', 'fim']);
  });

  it('uma segunda rolagem sobre a primeira não solta nada antes da hora, e o limite solta sozinho', () => {
    vi.useFakeTimers();
    const said = [];
    raiseCurtain();
    afterDice(() => said.push(1));
    vi.advanceTimersByTime(8000);
    raiseCurtain();
    vi.advanceTimersByTime(8000);
    expect(said).toEqual([]);
    vi.advanceTimersByTime(5000);
    expect(said).toEqual([1]);
  });
});
