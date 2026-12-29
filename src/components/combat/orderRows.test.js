// =============================================================================
// orderRows.test: as linhas da ordem, das três fontes
// =============================================================================
// O QUE FAZ
//   Prova que a cena do mestre, a mesa do jogador e o combate sem mesa viram a mesma linha, e que cada um só vê o que pode.
//
// FUNÇÕES
//   table(rows, more): uma mesa recebida.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { lastLine, soloRows, spendSlots, tableRows } from './orderRows';

const table = (rows, more = {}) => ({ you: 'pc', turn: 'ogre#1', round: 2, rows, ...more });

describe('a mesa do jogador', () => {
  const rows = tableRows({
    table: table([
      { key: 'ogre#1', name: 'Ogre 1', side: 'foe', word: 'Bloodied', conditions: ['Prone'], hp: null, init: 12, icon: 'creatureGiant', face: 'ogre' },
      { key: 'ogre#2', name: 'Ogre 2', side: 'foe', word: 'Unhurt', conditions: [], hp: null, face: 'ogre' },
      { key: 'pc', name: 'Aria', side: 'ally', word: 'Hurt', conditions: [], hp: { current: 9, max: 20 }, init: 5, used: { action: false } },
      { key: 'lone', name: 'Goblin 7', side: 'other', word: 'Down', conditions: [], hp: null },
    ]),
    faces: { ogre: 'data:x' },
    used: { action: true },
  });

  it('dá a cada ogro a sua linha, com o número, e não numera quem está sozinho', () => {
    expect(rows.map((r) => r.num)).toEqual(['1', '2', null, null]);
    expect(rows[0]).toMatchObject({ now: true, art: { src: 'data:x', icon: 'creatureGiant' }, state: 'Bloodied, Prone', v: null, init: 12 });
  });

  it('chama o jogador de You, com os gastos da ficha dele', () => {
    expect(rows[2]).toMatchObject({ you: true, name: 'You', used: { action: true }, v: { current: 9, max: 20 } });
  });

  it('uma mesa de versão antiga, sem iniciativa nem silhueta, ainda se lê', () => {
    expect(rows[1]).toMatchObject({ init: null, used: null, art: { icon: 'creatureMonstrosity' } });
    expect(rows[3]).toMatchObject({ down: true, side: null });
  });
});

describe('sem mesa', () => {
  it('ele e o que ele invocou', () => {
    const state = { combat: { round: 3, initiative: 15, used: { bonus: true } }, conditions: {}, concentration: { name: 'Bless' }, summons: [{ id: 'w', label: 'Wolf', turn: { order: 'after' } }] };
    const rows = soloRows({ state, hp: { current: 5, max: 20, temp: 0 }, art: null });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ name: 'You', init: 15, now: true, used: { action: false, bonus: true, reaction: false }, conc: 'Bless' });
    expect(rows[1]).toMatchObject({ name: 'Wolf', state: 'Right after you' });
  });
});

describe('os gastos e a última notícia', () => {
  it('spendSlots traz os três, sempre nessa ordem', () => {
    expect(spendSlots({ action: true }, { bonus: true })).toEqual([{ slot: 'action', used: true, none: false }, { slot: 'bonus', used: false, none: true }, { slot: 'reaction', used: false, none: false }]);
    expect(spendSlots(null).every((s) => !s.used)).toBe(true);
  });

  it('lastLine pula a passagem da vez e o que foi desfeito', () => {
    const hit = { id: 'a', kind: 'note', label: 'Aria: Dodge', ops: [], payload: {} };
    const pass = { id: 'b', kind: 'combat', label: "Ogre's turn", ops: [{ op: 'combat', turn: 'ogre' }], payload: { round: 1 } };
    const undone = { id: 'c', kind: 'note', label: 'x', ops: [], payload: {} };
    expect(lastLine({ events: [hit, pass, undone], cursor: 2 })).toEqual({ id: 'a', text: 'Aria: Dodge' });
    expect(lastLine(null)).toBeNull();
  });
});
