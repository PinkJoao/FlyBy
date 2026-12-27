// =============================================================================
// guideTrial.test: as provas do guia sobre o pacote do SRD
// =============================================================================
// O QUE FAZ
//   Toda classe do SRD tem com que responder ao ogro, cada magia se resolve pelo que o texto dela diz, as perícias são uma treinada e
//   outra não, e as três perguntas alcançam todas as classes.
//
// FUNÇÕES
//   hero(name): um personagem de nível 1 da classe, com os valores recomendados.
//   race(name): a espécie do SRD.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import { createCharacter, createClassEntry } from '../schema/character';
import { recommendedScores } from './abilityMethods';
import { QUESTIONS, RIVAL, hits, odds, strike, suggestClasses, trialAttack, trialOptions, trialSheet, trialSkills, trialTrait } from './guideTrial';
import { prepareDb } from './prepareDb';
import { SKILL_NAME } from './proficiency';
import { resolveClassObj, resolveRaceObj } from './resolve';

const db = prepareDb(bundle);
const CLASSES = ['barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk', 'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard'];

/** Um personagem de nível 1 de uma classe. */
function hero(name, patch = {}) {
  const ch = createCharacter();
  ch.classes = [{ ...createClassEntry(true), classId: name, source: 'XPHB', level: 1, ...patch }];
  ch.scores = recommendedScores(name);
  return ch;
}

const race = (name) => resolveRaceObj(db, name, 'XPHB');

describe('o ataque da prova', () => {
  it.each(CLASSES)('%s tem o que atacar, com chance justa e dano', (name) => {
    const ch = hero(name);
    const plan = trialAttack(ch, db);
    expect(plan.bonus).toBeGreaterThanOrEqual(4);
    expect(odds(plan.bonus, RIVAL.ac)).toBeGreaterThanOrEqual(65);
    expect(plan.verb).toMatch(/^(Cast|Swing|Shoot|Throw) /);
    expect(ch.inventory ?? []).toHaveLength(0);
  });

  it('quem conjura prova com um truque; a ficha original não muda', () => {
    const ch = hero('wizard');
    expect(trialAttack(ch, db).verb).toBe('Cast Fire Bolt');
    expect(ch.classes[0].spells ?? []).toHaveLength(0);
    expect(trialSheet(ch, db).classes[0].spells).toHaveLength(1);
  });

  it('sem classe, nada a provar', () => {
    expect(trialAttack(createCharacter(), db)).toBeNull();
  });
});

describe('a chance e o acerto', () => {
  it('a chance fica entre 5 e 95, e bate com a contagem das faces', () => {
    expect(odds(5, 11)).toBe(75);
    expect(odds(-10, 20)).toBe(5);
    expect(odds(20, 5)).toBe(95);
  });
  it('o 1 erra e o 20 acerta', () => {
    expect(hits({ natural: 1, total: 30 }, 11)).toBe(false);
    expect(hits({ natural: 20, total: 5 }, 11)).toBe(true);
    expect(hits({ natural: 6, total: 11 }, 11)).toBe(true);
  });
});

describe('o traço da espécie', () => {
  it.each([['halfling', 'reroll'], ['elf', 'dark'], ['dwarf', 'dark'], ['human', 'text']])('%s: %s', (name, kind) => {
    expect(trialTrait(race(name), { senses: {} }).kind).toBe(kind);
  });
  it('sem espécie, nada', () => {
    expect(trialTrait(null, {})).toBeNull();
  });
});

describe('as respostas ao ogro', () => {
  it.each(CLASSES)('%s: a primeira é o melhor ataque, sem repetição', (name) => {
    const { options } = trialOptions(hero(name), db);
    expect(options[0].name).toBe(trialAttack(hero(name), db).attack.name);
    expect(new Set(options.map((o) => o.name)).size).toBe(options.length);
    for (const o of options) expect(o.verb).toMatch(/^(Cast|Swing|Shoot|Throw) /);
  });

  it('as magias da ficha entram pelo que fazem: salvaguarda, ataque ou cura; a que fere depois fica fora', () => {
    const spells = (list) => list.map((id) => ({ id, source: 'XPHB', prepared: true }));
    const cleric = trialOptions(hero('cleric', { spells: spells(['Sacred Flame', 'Guiding Bolt', 'Cure Wounds', 'Bless']) }), db);
    const by = Object.fromEntries(cleric.options.map((o) => [o.name, o]));
    expect(by['Sacred Flame']).toMatchObject({ kind: 'save', level: 0, half: false, save: { ability: 'dex' } });
    expect(by['Guiding Bolt']).toMatchObject({ kind: 'attack', level: 1 });
    expect(by['Cure Wounds']).toMatchObject({ kind: 'heal', level: 1 });
    expect(by.Bless).toBeUndefined();
    expect(cleric.slot).toEqual({ level: 1, max: 2 });
    const wizard = trialOptions(hero('wizard', { spells: spells(['Fire Bolt', 'Burning Hands']) }), db);
    expect(wizard.options.find((o) => o.name === 'Burning Hands')).toMatchObject({ kind: 'save', half: true });
    const ranger = trialOptions(hero('ranger', { spells: spells(["Hunter's Mark"]) }), db);
    expect(ranger.options.some((o) => o.name === "Hunter's Mark")).toBe(false);
    expect(trialOptions(hero('fighter'), db).slot).toBeNull();
  });

  it('quem passa na salvaguarda sofre metade só quando o texto diz', () => {
    const save = { kind: 'save', save: { ability: 'dex', dc: 13 } };
    expect(strike({ ...save, half: true }, { total: 13 }, 9)).toEqual({ hit: false, damage: 4 });
    expect(strike({ ...save, half: false }, { total: 13 }, 9)).toEqual({ hit: false, damage: 0 });
    expect(strike({ ...save, half: true }, { total: 12 }, 9)).toEqual({ hit: true, damage: 9 });
    expect(strike({ kind: 'attack' }, { natural: 1, total: 30 }, 9)).toEqual({ hit: false, damage: 0 });
    expect(strike({ kind: 'attack' }, { natural: 9, total: RIVAL.ac }, 9)).toEqual({ hit: true, damage: 9 });
  });
});

describe('as duas perícias', () => {
  it('a treinada do background vem primeiro, e a outra é a pior sem treino', () => {
    const ch = hero('fighter');
    ch.origin.choices = { skills: { kind: 'skill', picks: ['Arcana'] } };
    const derived = { proficiencyBonus: 2, skills: { ath: { proficiency: 1, ability: 'str', bonus: 5 }, arc: { proficiency: 1, ability: 'int', bonus: 1 }, ste: { proficiency: 0, ability: 'dex', bonus: 2 }, dec: { proficiency: 0, ability: 'cha', bonus: -1 }, per: { proficiency: 0.5, ability: 'cha', bonus: -2 } } };
    expect(trialSkills(ch, derived, SKILL_NAME)).toMatchObject({ trained: { skill: 'arc', bonus: 1, without: -1 }, untrained: { skill: 'dec', bonus: -1 } });
  });
  it('sem perícias, nada a provar', () => {
    expect(trialSkills(createCharacter(), {}, SKILL_NAME)).toEqual({ trained: null, untrained: null });
  });
});

describe('as três perguntas', () => {
  it('sugerem três classes, e o conjunto das respostas alcança todas', () => {
    const classes = CLASSES.map((c) => resolveClassObj(db, c, 'XPHB'));
    const seen = new Set();
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
      const three = suggestClasses(classes, [a, b, c]);
      expect(three).toHaveLength(3);
      three.forEach((x) => seen.add(x.name));
    }
    expect(seen.size).toBe(CLASSES.length);
    expect(QUESTIONS).toHaveLength(3);
  });
});
