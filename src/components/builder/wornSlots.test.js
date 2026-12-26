// =============================================================================
// wornSlots.test: quem ocupa cada encaixe do inventário (DDL-0486)
// =============================================================================
// FUNÇÕES
//   item(uid, group, raw, extra): uma entrada do inventário, em uso.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { canEquip, fitsSlot, slotLine, wornSlots } from './wornSlots';

const item = (uid, group, raw = {}, extra = {}) => ({ uid, name: uid, group, raw: { name: uid, ...raw }, quantity: 1, equipped: true, attuned: false, ...extra });

describe('os encaixes do que está em uso', () => {
  it('põe a arma, o escudo e a armadura cada um no seu', () => {
    const sword = item('sword', 'weapon', { weapon: true, dmg1: '1d8', dmgType: 'S', type: 'M' });
    const mail = item('mail', 'armor', { armor: true, type: 'HA', ac: 16 });
    const shield = item('shield', 'armor', { armor: true, type: 'S', ac: 2 }, { armorSlot: 'shield' });
    const { slots } = wornSlots([sword, mail, shield], 3);
    expect(slots.map((s) => s.entry?.uid ?? null)).toEqual(['sword', 'shield', 'mail']);
  });

  it('a arma de duas mãos fecha a outra mão', () => {
    const { slots } = wornSlots([item('great', 'weapon', { weapon: true, type: 'M', property: ['H', '2H'] })], 3);
    expect(slots[1]).toMatchObject({ entry: null, blocked: true });
  });

  it('a terceira arma e a sintonia a mais continuam à vista', () => {
    const arms = ['a', 'b', 'c'].map((u) => item(u, 'weapon', { weapon: true, type: 'M' }));
    const bonds = ['r1', 'r2', 'r3', 'r4'].map((u) => item(u, 'wondrous', { reqAttune: true }, { equipped: false, attuned: true }));
    const out = wornSlots([...arms, ...bonds], 3);
    expect(out.also.map((e) => e.uid)).toEqual(['c']);
    expect(out.bonds.filter((s) => s.entry)).toHaveLength(4);
  });

  it('o que não está em uso não ocupa nada', () => {
    const out = wornSlots([item('x', 'weapon', { weapon: true, type: 'M' }, { equipped: false })], 3);
    expect(out.slots.every((s) => !s.entry)).toBe(true);
    expect(out.held.size).toBe(0);
  });

  it('veste o que não é arma nem armadura nem pede sintonia', () => {
    const boots = item('boots', 'wondrous', { name: 'Boots of Elvenkind' });
    const ring = item('ring', 'ring', {}, { equipped: false });
    const robe = item('robe', 'gear', { name: 'Robe' }, { equipped: false });
    const bag = item('bag', 'wondrous', { name: 'Bag of Holding' }, { equipped: false });
    const bond = item('bond', 'ring', { reqAttune: true }, { equipped: false, required: true });
    const out = wornSlots([boots, ring, robe, bag, bond], 3);
    expect(out.worn.map((s) => s.entry?.uid ?? null)).toEqual(['boots', null]);
    expect(out.also).toEqual([]);
    expect([boots, ring, robe, bag, bond].map((e) => fitsSlot('worn', { ...e, equipped: false }))).toEqual([true, true, true, false, false]);
    expect([ring, bag, bond, { ...ring, container: 'x' }].map(canEquip)).toEqual([true, true, false, false]);
  });

  it('só oferece o que cabe', () => {
    const mail = item('mail', 'armor', { armor: true, type: 'HA', ac: 16 }, { equipped: false });
    expect(fitsSlot('armor', mail)).toBe(true);
    expect(fitsSlot('main', mail)).toBe(false);
    expect(slotLine(mail)).toBe('AC 16');
  });
});
