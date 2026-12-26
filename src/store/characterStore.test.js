// =============================================================================
// characterStore.test: a gravação que não atrapalha a digitação
// =============================================================================
// O QUE FAZ
//   A mudança aparece na hora, a gravação atrasada não volta a ficha, e a que falha a devolve.
// -----------------------------------------------------------------------------

import { beforeEach, describe, expect, it, vi } from 'vitest';

const pending = [];
vi.mock('../data/characterRepo', () => ({ saveCharacter: (c) => new Promise((ok, no) => { pending.push({ ok: () => ok({ ...c, saved: true }), no }); }) }));
const { default: useCharacterStore } = await import('./characterStore');

describe('save', () => {
  beforeEach(() => {
    pending.length = 0;
    useCharacterStore.setState({ characters: [{ id: 'a', name: 'A' }] });
  });
  const now = () => useCharacterStore.getState().getById('a');

  it('mostra na hora, e a gravação atrasada não volta o que veio depois', async () => {
    const { save } = useCharacterStore.getState();
    const first = save({ id: 'a', name: 'Al' });
    expect(now().name).toBe('Al');
    const second = save({ id: 'a', name: 'Ali' });
    pending[0].ok();
    await first;
    expect(now().name).toBe('Ali');
    pending[1].ok();
    await second;
    expect(now()).toEqual({ id: 'a', name: 'Ali', saved: true });
  });

  it('a que falha devolve a ficha de antes, e o erro sobe', async () => {
    const run = useCharacterStore.getState().save({ id: 'a', name: 'Al' });
    pending[0].no(new Error('full'));
    await expect(run).rejects.toThrow('full');
    expect(now().name).toBe('A');
  });
});
