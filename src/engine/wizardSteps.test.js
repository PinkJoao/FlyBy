// =============================================================================
// wizardSteps.test: testes do motor de passos da criação
// =============================================================================
// O QUE FAZ
//   Conjurador com cantrips, conjurador sem (Ranger, Paladino) e só magia racial
//   (Aasimar Barbarian com Light, nada a escolher), quem aprende jogando, e o que cada
//   parada diz que falta.
//
// FUNÇÕES
//   withClass(level, extra): o personagem de teste.
//   idsOf(c, d, ctx): as paradas dele, na ordem.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { createCharacter, createClassEntry } from '../schema/character';
import { buildCreateSteps, pendingSubclassClass } from './wizardSteps';

const noCaster = { spellcasting: { origins: [] } };
const caster = { spellcasting: { origins: [{ key: 'class:wizard', kind: 'class', cantripLimit: 3, prepareLimit: 4, cantrips: [], prepared: [] }] } };
const casterNoCantrips = { spellcasting: { origins: [{ key: 'class:ranger', kind: 'class', cantripLimit: 0, prepareLimit: 2, cantrips: [], prepared: [] }] } };
const racialOnly = { spellcasting: { origins: [{ key: 'race', kind: 'race', cantripLimit: 0, prepareLimit: 0 }] } };

function withClass(level = 1, extra = {}) {
  const ch = createCharacter();
  ch.classes = [{ ...createClassEntry(true), classId: 'fighter', source: 'XPHB', level, ...extra }];
  return ch;
}

const BASE = ['start', 'class', 'species', 'background', 'abilities', 'boosts', 'equipment', 'identity', 'personality'];
const idsOf = (c, d, ctx) => buildCreateSteps(c, d, ctx).map((s) => s.id);

describe('buildCreateSteps - quais paradas aparecem', () => {
  it('personagem em branco: sem classe, sem features, magias nem combate', () => {
    expect(idsOf(createCharacter(), noCaster)).toEqual(BASE);
  });

  it('a ordem de quem conjura e aprende jogando', () => {
    expect(idsOf(withClass(1), caster, { hasFeatureChoices: true })).toEqual(['start', 'class', 'species', 'background', 'abilities', 'boosts', 'equipment', 'features', 'spells', 'identity', 'personality']);
  });

  it('quem conhece o jogo não tem a primeira noite', () => {
    expect(idsOf(withClass(1), caster, { hasFeatureChoices: true })).not.toContain('night');
  });

  it('features só com classe e escolhas', () => {
    expect(idsOf(createCharacter(), noCaster, { hasFeatureChoices: true })).not.toContain('features');
    expect(idsOf(withClass(1), noCaster, { hasFeatureChoices: false })).toEqual(BASE);
    expect(idsOf(withClass(1), noCaster, { hasFeatureChoices: true })).toContain('features');
  });

  it('conjurador sem truques (Ranger, Paladino) tem a parada das magias', () => {
    expect(idsOf(withClass(1), casterNoCantrips, {})).toContain('spells');
  });

  it('magia só racial (Aasimar Barbarian) não abre parada', () => {
    expect(idsOf(withClass(1), racialOnly, {})).toEqual(BASE);
  });
});

describe('buildCreateSteps - status e o que falta', () => {
  const at = (c, d, id, ctx = {}) => {
    const s = buildCreateSteps(c, d, ctx).find((x) => x.id === id);
    return [s.status(c, d), s.need];
  };

  it('em branco: o que é obrigatório falta, o nome é opcional', () => {
    const ch = createCharacter();
    for (const id of ['class', 'species', 'background', 'abilities', 'boosts', 'equipment']) expect(at(ch, noCaster, id)[0], id).toBe('incomplete');
    expect(at(ch, noCaster, 'identity')[0]).toBe('optional');
  });

  it('o background diz o que falta, um passo por vez', () => {
    const ch = withClass(1);
    expect(at(ch, noCaster, 'background')).toEqual(['incomplete', 'Choose an origin feat']);
    ch.origin.originFeat = { id: 'Magic Initiate', source: 'XPHB' };
    expect(at(ch, noCaster, 'background', { originFeatComplete: false })).toEqual(['incomplete', 'Finish the feat choices']);
    expect(at(ch, noCaster, 'background', { originFeatComplete: true })).toEqual(['incomplete', 'Choose your proficiencies']);
    expect(at(ch, noCaster, 'background', { originFeatComplete: true, proficienciesComplete: true })[0]).toBe('complete');
  });

  it('os atributos pedem os valores, e a parada seguinte os bônus', () => {
    const ch = withClass(1);
    expect(at(ch, noCaster, 'abilities')[1]).toBe('Set your ability scores');
    ch.scores = { ...ch.scores, str: 15 };
    expect(at(ch, noCaster, 'abilities')[0]).toBe('complete');
    expect(at(ch, noCaster, 'boosts')).toEqual(['incomplete', 'Choose your boosts']);
    ch.origin.abilityBoosts = [{ ability: 'str', amount: 2 }, { ability: 'con', amount: 1 }];
    expect(at(ch, noCaster, 'boosts')[0]).toBe('complete');
  });

  it('as magias pedem os truques primeiro', () => {
    const ch = withClass(1);
    expect(at(ch, caster, 'spells')).toEqual(['incomplete', 'Choose your cantrips']);
    const full = { spellcasting: { origins: [{ ...caster.spellcasting.origins[0], cantrips: [1, 2, 3] }] } };
    expect(at(ch, full, 'spells')).toEqual(['incomplete', 'Choose your spells']);
  });

  it('com classe, espécie e nome, completos', () => {
    const ch = withClass(1);
    ch.meta.name = 'Aria';
    ch.species = { id: 'elf', source: 'XPHB' };
    for (const id of ['class', 'species', 'identity']) expect(at(ch, noCaster, id)[0], id).toBe('complete');
  });
});

describe('subclasse pendente (passo do guia de criação)', () => {
  it('nível < subclasse → sem pendência nem passo', () => {
    const ch = withClass(1);
    ch.species = { id: 'elf', source: 'XPHB' };
    expect(pendingSubclassClass(ch)).toBe(null);
    expect(buildCreateSteps(ch, noCaster).map((s) => s.id)).not.toContain('subclass');
  });

  it('nível ≥ subclasse SEM subclasse → pendente + passo aparece (incomplete)', () => {
    const ch = withClass(3);
    expect(pendingSubclassClass(ch)?.classId).toBe('fighter');
    const sub = buildCreateSteps(ch, noCaster).find((s) => s.id === 'subclass');
    expect(sub).toBeDefined();
    expect(sub.status(ch, noCaster)).toBe('incomplete');
  });

  it('COM subclasse → não pendente, passo completo', () => {
    const ch = withClass(3, { subclassId: 'Champion', subclassSource: 'XPHB' });
    expect(pendingSubclassClass(ch)).toBe(null);
    const sub = buildCreateSteps(ch, noCaster).find((s) => s.id === 'subclass');
    expect(sub.status(ch, noCaster)).toBe('complete');
  });
});
