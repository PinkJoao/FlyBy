// =============================================================================
// itemReading.test: os números e os passos da janela de um item
// =============================================================================
// O QUE FAZ
//   Confere a arma, a armadura, a poção, a varinha, o contêiner e o que não tem número.
//
// FUNÇÕES
//   values(reading): os valores, em ordem.
//   LONGSWORD, CHAIN, POTION, WAND e FIREBALL são dados do SRD, cortados.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { itemCast, itemReading } from './itemReading';

const LONGSWORD = { name: 'Longsword', source: 'XPHB', type: 'M|XPHB', weaponCategory: 'martial', dmg1: '1d8', dmg2: '1d10', dmgType: 'S', property: ['V|XPHB'], weight: 3, value: 1500 };
const CHAIN = { name: 'Chain Mail', source: 'XPHB', type: 'HA|XPHB', ac: 16, strength: '13', stealth: true, weight: 55 };
const POTION = { name: 'Potion of Healing', source: 'XDMG', type: 'P', rarity: 'common', entries: ['As a {@action Bonus Action}, you can drink it or administer it to another creature within 5 feet of yourself. The creature that drinks the magical red fluid in this vial regains {@dice 2d4 + 2} {@variantrule Hit Points|XPHB}.'] };
const WAND = { name: 'Wand of Fireballs', source: 'XDMG', type: 'WD|DMG', rarity: 'rare', reqAttune: 'by a Spellcaster', charges: 7, recharge: 'dawn', rechargeAmount: '{@dice 1d6 + 1}', attachedSpells: { charges: { 1: ['fireball|xphb'] } }, entries: ['This wand has 7 charges. While holding it, you can expend no more than 3 charges to cast {@spell Fireball|XPHB} (save {@dc 15}) from it. For 1 charge, you cast the level 3 version. You can increase the level by 1 for each additional charge you expend.'] };
const FIREBALL = { name: 'Fireball', level: 3, school: 'V', time: [{ number: 1, unit: 'action' }], range: { type: 'point', distance: { type: 'feet', amount: 150 } }, components: {}, duration: [{ type: 'instant' }], savingThrow: ['dexterity'], damageInflict: ['fire'], areaTags: ['S'], entries: ['Each creature in a 20-foot-radius Sphere takes {@damage 8d6} Fire damage on a failed save or half as much damage on a successful one.'], entriesHigherLevel: [{ type: 'entries', name: 'Using a Higher-Level Spell Slot', entries: ['The damage increases by {@scaledamage 8d6|3-9|1d6} for each spell slot level above 3.'] }] };

const values = (r) => r.tiles.map((t) => t.value);

describe('itemReading', () => {
  it('a arma sem quem a segure diz o dado do livro, nas duas empunhaduras', () => {
    expect(values(itemReading(LONGSWORD))).toEqual(expect.arrayContaining(['1d8', '1d10']));
  });

  it('a armadura diz a CA, a Força que pede e a furtividade', () => {
    expect(values(itemReading(CHAIN))).toEqual(['16', '13', 'Stealth']);
  });

  it('a poção diz quanto cura e o que custa', () => {
    const r = itemReading(POTION);
    expect(values(r)[0]).toBe('2d4+2');
    expect(r.cost).toBe('bonus');
  });

  it('a varinha usa a CD do texto dela, e as cargas mudam o dano', () => {
    expect(itemCast(WAND)).toMatchObject({ dc: 15, max: 3 });
    const r = itemReading(WAND, { resolve: () => FIREBALL, level: 3 });
    expect(r.levels.map((l) => l.value)).toEqual([1, 2, 3]);
    expect(values(r)).toEqual(expect.arrayContaining(['DC 15', '10d6']));
  });

  it('o que não tem número nem uso fica só com a regra', () => {
    const r = itemReading({ name: 'Rope', source: 'XPHB', type: 'G', weight: 5, value: 100, entries: ['It has 2 Hit Points.'] });
    expect(r.tiles).toEqual([]);
    expect(r.steps).toEqual([]);
  });
});
