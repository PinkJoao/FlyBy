// =============================================================================
// spellReading.test: os números e os passos da janela de uma magia
// =============================================================================
// O QUE FAZ
//   Confere que a janela diz os números de quem lê, que o círculo muda o que muda no texto, e que dois danos no mesmo golpe somam.
//
// FUNÇÕES
//   tile(reading, key): um número da janela. point(amount): o alcance em pés. who: um mago de nível 11.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { creatureWho, playWho, spellReading, spellWho, sumText } from './spellReading';
import { damagePairs, upcastSteps } from './playCatalog';

const point = (amount) => ({ type: 'point', distance: { type: 'feet', amount } });
const ACTION = [{ number: 1, unit: 'action' }];
const FIREBALL = { name: 'Fireball', level: 3, school: 'V', time: ACTION, range: point(150), components: { v: true, s: true }, duration: [{ type: 'instant' }], savingThrow: ['dexterity'], damageInflict: ['fire'], areaTags: ['S'], entries: ['Each creature in a 20-foot-radius Sphere makes a Dexterity saving throw, taking {@damage 8d6} Fire damage on a failed save or half as much damage on a successful one.'], entriesHigherLevel: [{ type: 'entries', name: 'Using a Higher-Level Spell Slot', entries: ['The damage increases by {@scaledamage 8d6|3-9|1d6} for each spell slot level above 3.'] }] };
const FLAME_STRIKE = { ...FIREBALL, name: 'Flame Strike', level: 5, damageInflict: ['fire', 'radiant'], areaTags: ['Y'], entries: ['Each creature in a 10-foot-radius, 40-foot-high Cylinder makes a Dexterity saving throw, taking {@damage 5d6} Fire damage and {@damage 5d6} Radiant damage on a failed save or half as much damage on a successful one.'], entriesHigherLevel: [{ type: 'entries', name: 'Using a Higher-Level Spell Slot', entries: ['The Fire damage and the Radiant damage increase by {@scaledamage 5d6|5-9|1d6} for each spell slot level above 5.'] }] };
const FIRE_BOLT = { name: 'Fire Bolt', level: 0, school: 'V', time: ACTION, range: point(120), components: { v: true }, duration: [{ type: 'instant' }], spellAttack: ['R'], damageInflict: ['fire'], scalingLevelDice: { label: 'Fire damage', scaling: { 1: '1d10', 5: '2d10', 11: '3d10', 17: '4d10' } }, entries: ['Make a ranged spell attack against the target. On a hit, the target takes {@damage 1d10} Fire damage.'] };

const origin = { key: 'class:wizard', kind: 'class', ability: 'int', abilityMod: 3, saveDc: 15, attackBonus: 7 };
const spellcasting = { origins: [origin], slots: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1 } };
const who = spellWho(origin, spellcasting, { level: 11, prof: 4 });
const tile = (reading, key) => reading.tiles.find((t) => t.key === key);

describe('spellReading', () => {
  it('diz a CD de quem lê, com a conta por extenso', () => {
    const r = spellReading(FIREBALL, { who });
    expect(tile(r, 'save')).toMatchObject({ value: 'DC 15', label: 'Dexterity save' });
    expect(tile(r, 'save').how).toBe('15 = 8, +4 proficiency, +3 Intelligence.');
    expect(tile(r, 'range')).toMatchObject({ value: '150 ft', label: '20-foot sphere' });
  });

  it('sem quem lê, diz só o que o livro diz', () => {
    expect(tile(spellReading(FIREBALL), 'save')).toMatchObject({ value: 'Dexterity', label: 'saving throw' });
    expect(tile(spellReading(FIRE_BOLT), 'attack').value).toBe('Ranged');
  });

  it('o círculo muda o dano, e o que está acima dos espaços fica marcado', () => {
    const r = spellReading(FIREBALL, { who, level: 5 });
    expect(tile(r, 'damage').value).toBe('10d6');
    expect(r.levels.map((l) => l.value)).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(r.levels.filter((l) => l.far).map((l) => l.value)).toEqual([7, 8, 9]);
    expect(r.steps.map((s) => s.text).join(' ')).toContain('Failed: 10d6 Fire damage. Succeeded: half.');
  });

  it('dois danos no mesmo golpe somam no mesmo número, cada um com o seu aumento', () => {
    expect(tile(spellReading(FLAME_STRIKE, { who, level: 6 }), 'damage')).toMatchObject({ value: '6d6 + 6d6', label: 'Fire and Radiant' });
  });

  it('o truque usa o dado do nível de quem lê e não tem círculo a escolher', () => {
    const r = spellReading(FIRE_BOLT, { who });
    expect(tile(r, 'attack').value).toBe('+7');
    expect(tile(r, 'damage').value).toBe('3d10');
    expect(r.levels).toBeNull();
  });

  it('a de um item não fala em espaço nem dá círculo a escolher', () => {
    const r = spellReading(FIREBALL, { who, level: 4, slot: false });
    expect(r.levels).toBeNull();
    expect(tile(r, 'damage').how).toContain('At level 4.');
  });
});

describe('quem lê', () => {
  it('a criatura leva a CD do bloco e o nome dela', () => {
    const lich = { name: 'Lich', pb: 7, mods: { int: 5 } };
    const w = creatureWho(lich, { ability: 'int', dc: 20, attack: 12 }, 5);
    expect(sumText(w.numbers[0])).toBe('20 = 8, +7 proficiency, +5 Intelligence.');
    expect(tile(spellReading(FIREBALL, { who: creatureWho(lich, { ability: 'int', dc: 17, attack: 12 }, 5) }), 'save').how).toBe("The Lich's own number for this spell.");
  });

  it('em Play, a magia de um item leva o número do item', () => {
    const w = playWho({ key: 'item:wand', saveDc: 15, attackBonus: null }, { spellcasting }, 11);
    expect(tile(spellReading(FIREBALL, { who: w }), 'save')).toMatchObject({ value: 'DC 15', how: "The item's own number for this spell." });
    expect(playWho(origin, { spellcasting, proficiencyBonus: 4 }, 11).numbers[0].parts).toHaveLength(3);
  });
});

describe('os danos e o aumento lidos do texto', () => {
  it('damagePairs separa o que vem junto do que vem depois', () => {
    expect(damagePairs(FLAME_STRIKE)).toMatchObject([{ dice: '5d6', type: 'fire' }, { dice: '5d6', type: 'radiant', joined: true }]);
  });

  it('upcastSteps só existe quando o aumento pula círculos', () => {
    expect(upcastSteps(FIREBALL)).toBeNull();
  });
});
