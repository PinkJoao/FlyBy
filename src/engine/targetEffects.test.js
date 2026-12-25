// =============================================================================
// targetEffects.test: o que uma fonte faz aos alvos (DDL-0390)
// =============================================================================
// O QUE FAZ
//   Prova o preparo das fontes do turno do jogador sobre magias do SRD 5.2 (o texto do 5e.tools, XPHB): a
//   salvaguarda e a metade, o upcast em cada tipo, a condição e a concentração, o tipo à escolha, o cantrip pelo
//   nível, e as ações curadas (Grapple: o alvo escolhe).
//
// DECISÕES E ARMADILHAS
//   - As magias são as do SRD (CC-BY-4.0), copiadas só nos campos que o leitor usa.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { addDice, curatedSources, targetEffectsOf } from './targetEffects';

const FIREBALL = {"name":"Fireball","source":"XPHB","level":3,"savingThrow":["dexterity"],"damageInflict":["fire"],"duration":[{"type":"instant"}],"entries":["A bright streak flashes from you to a point you choose within range and then blossoms with a low roar into a fiery explosion. Each creature in a 20-foot-radius {@variantrule Sphere [Area of Effect]|XPHB|Sphere} centered on that point makes a Dexterity saving throw, taking {@damage 8d6} Fire damage on a failed save or half as much damage on a successful one.","Flammable objects in the area that aren't being worn or carried start {@hazard burning|XPHB}."],"entriesHigherLevel":[{"type":"entries","name":"Using a Higher-Level Spell Slot","entries":["The damage increases by {@scaledamage 8d6|3-9|1d6} for each spell slot level above 3."]}]};
const FLAME_STRIKE = {"name":"Flame Strike","source":"XPHB","level":5,"savingThrow":["dexterity"],"damageInflict":["fire","radiant"],"duration":[{"type":"instant"}],"entries":["A vertical column of brilliant fire roars down from above. Each creature in a 10-foot-radius, 40-foot-high {@variantrule Cylinder [Area of Effect]|XPHB|Cylinder} centered on a point within range makes a Dexterity saving throw, taking {@damage 5d6} Fire damage and {@damage 5d6} Radiant damage on a failed save or half as much damage on a successful one."],"entriesHigherLevel":[{"type":"entries","name":"Using a Higher-Level Spell Slot","entries":["The Fire damage and the Radiant damage increase by {@scaledamage 5d6|5-9|1d6} for each spell slot level above 5."]}]};
const HOLD_PERSON = {"name":"Hold Person","source":"XPHB","level":2,"savingThrow":["wisdom"],"conditionInflict":["paralyzed"],"duration":[{"type":"timed","duration":{"type":"minute","amount":1},"concentration":true}],"entries":["Choose a Humanoid that you can see within range. The target must succeed on a Wisdom saving throw or have the {@condition Paralyzed|XPHB} condition for the duration. At the end of each of its turns, the target repeats the save, ending the spell on itself on a success."],"entriesHigherLevel":[{"type":"entries","name":"Using a Higher-Level Spell Slot","entries":["You can target one additional Humanoid for each spell slot level above 2."]}]};
const CHROMATIC_ORB = {"name":"Chromatic Orb","source":"XPHB","level":1,"spellAttack":["R"],"damageInflict":["acid","cold","fire","lightning","poison","thunder"],"duration":[{"type":"instant"}],"entries":["You hurl an orb of energy at a target within range. Choose Acid, Cold, Fire, Lightning, Poison, or Thunder for the type of orb you create, and then make a ranged spell attack against the target. On a hit, the target takes {@damage 3d8} damage of the chosen type.","If you roll the same number on two or more of the d8s, the orb leaps to a different target of your choice within 30 feet of the target. Make an attack roll against the new target, and make a new damage roll. The orb can't leap again unless you cast the spell with a level 2+ spell slot."],"entriesHigherLevel":[{"type":"entries","name":"Using a Higher-Level Spell Slot","entries":["The damage increases by {@scaledamage 3d8|1-9|1d8} for each spell slot level above 1. The orb can leap a maximum number of times equal to the level of the slot expended, and a creature can be targeted only once by each casting of this spell."]}]};
const FIRE_BOLT = {"name":"Fire Bolt","source":"XPHB","level":0,"spellAttack":["R"],"damageInflict":["fire"],"duration":[{"type":"instant"}],"scalingLevelDice":{"label":"Fire damage","scaling":{"1":"1d10","5":"2d10","11":"3d10","17":"4d10"}},"entries":["You hurl a mote of fire at a creature or an object within range. Make a ranged spell attack against the target. On a hit, the target takes {@damage 1d10} Fire damage. A flammable object hit by this spell starts {@hazard burning|XPHB} if it isn't being worn or carried."],"entriesHigherLevel":[{"type":"entries","name":"Cantrip Upgrade","entries":["The damage increases by {@damage 1d10} when you reach levels 5 ({@damage 2d10}), 11 ({@damage 3d10}), and 17 ({@damage 4d10})."]}]};

describe('targetEffectsOf', () => {
  it('a save for half with the dice of the slot level', () => {
    const p = targetEffectsOf({ kind: 'spell', raw: FIREBALL }, { level: 5 });
    expect(p).toMatchObject({ mode: 'save', save: { ability: 'dex', onSave: 'half', chooses: false }, levels: { min: 3, at: 5 } });
    expect(p.damage).toEqual([{ dice: '10d6', type: 'fire' }]);
  });

  it('one line per damage type, each with the upcast the text names', () => {
    const p = targetEffectsOf({ kind: 'spell', raw: FLAME_STRIKE }, { level: 6 });
    expect(p.damage).toEqual([{ dice: '6d6', type: 'fire' }, { dice: '6d6', type: 'radiant' }]);
  });

  it('a condition from the data, concentration and the save that repeats', () => {
    const p = targetEffectsOf({ kind: 'spell', raw: HOLD_PERSON }, { level: 2 });
    expect(p).toMatchObject({ mode: 'save', save: { ability: 'wis', onSave: 'none' }, concentration: true, repeat: true });
    expect(p.effects).toEqual([{ kind: 'condition', name: 'Paralyzed' }]);
  });

  it('a damage type of your choice comes without a type, with the options', () => {
    const p = targetEffectsOf({ kind: 'spell', raw: CHROMATIC_ORB }, { level: 1 });
    expect(p.mode).toBe('attack');
    expect(p.damage[0]).toMatchObject({ dice: '3d8', type: '' });
    expect(p.damage[0].typeOptions).toContain('thunder');
  });

  it('a healing spell comes ready, with the upcast; one that only raises the dead does not', () => {
    const cure = { name: 'Cure Wounds', source: 'XPHB', level: 1, miscTags: ['HL'], duration: [{ type: 'instant' }], entries: ['A creature you touch regains a number of {@variantrule Hit Points|XPHB} equal to {@dice 2d8} plus your spellcasting ability modifier.'], entriesHigherLevel: [{ type: 'entries', entries: ['The healing increases by {@scaledice 2d8|1-9|2d8} for each spell slot level above 1.'] }] };
    const p = targetEffectsOf({ kind: 'spell', raw: cure }, { level: 3 });
    expect(p).toMatchObject({ mode: 'heal', damage: [{ dice: '6d8 + spellcasting modifier', type: '' }], levels: { at: 3 } });
    expect(targetEffectsOf({ kind: 'spell', raw: { ...cure, name: 'Revivify', entries: ['You touch a creature that has died within the last minute.'] } }).mode).toBe('effect');
  });

  it('a cantrip scales with the caster level', () => {
    expect(targetEffectsOf({ kind: 'spell', raw: FIRE_BOLT }, { casterLevel: 1 }).damage[0].dice).toBe('1d10');
    expect(targetEffectsOf({ kind: 'spell', raw: FIRE_BOLT }, { casterLevel: 11 }).damage[0].dice).toBe('3d10');
  });

  it('the curated table actions: Grapple lets the target choose STR or DEX', () => {
    const p = targetEffectsOf({ kind: 'curated', key: 'grapple' });
    expect(p).toMatchObject({ what: 'Grapple', mode: 'save', save: { abilities: ['str', 'dex'], chooses: true } });
    expect(p.effects).toEqual([{ kind: 'condition', name: 'Grappled' }]);
    expect(curatedSources().map((s) => s.name)).toEqual(expect.arrayContaining(['Grapple', 'Shove', 'Stunning Strike']));
  });

  it('a spell that was left by hand (DDL-0404): Ray of Enfeeblement brings the numbers, a narrative one brings the rule', () => {
    const ray = targetEffectsOf({ kind: 'spell', raw: { name: 'Ray of Enfeeblement', level: 2, savingThrow: ['constitution'], duration: [{ concentration: true }], entries: ['The target repeats the save at the end of each of its turns.'] } });
    expect(ray.mode).toBe('save');
    expect(ray.repeat).toBe(true);
    expect(ray.effects[0].modifier.effects.map((e) => e.formula ?? e.mode)).toEqual(['disadvantage', 'disadvantage', '-1d8']);
    expect(ray.effects[0].modifier.effects[1].optional).toBe(true);
    const poly = targetEffectsOf({ kind: 'spell', raw: { name: 'Polymorph', level: 4, savingThrow: ['wisdom'], entries: [] } });
    expect(poly.effects).toEqual([]);
    expect(poly.note).toMatch(/Temporary Hit Points/);
  });
});

describe('addDice', () => {
  it('adds the upcast dice of the same size, or appends another size', () => {
    expect(addDice('8d6', '1d6', 2)).toBe('10d6');
    expect(addDice('2d8', '1d6', 1)).toBe('2d8 + 1d6');
    expect(addDice('8d6', '1d6', 0)).toBe('8d6');
  });
});
