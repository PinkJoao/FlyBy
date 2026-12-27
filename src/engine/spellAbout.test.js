// =============================================================================
// spellAbout.test: toda característica de magia tem uma explicação
// =============================================================================
// O QUE FAZ
//   Passa todas as magias do pacote do SRD, confere que cada característica se explica sem buraco no texto, e prova os casos que mudam a regra.
//
// FUNÇÕES
//   textOf(about): o texto corrido de uma explicação. find(name): uma magia do pacote. fact(spell, label): uma característica.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import srd from '../data/srdBundle.json';
import { componentNames, levelAbout, schoolAbout, spellFacts, triggerOf } from './spellAbout';
import { allSpells } from './spells';

const SPELLS = allSpells(srd);
const textOf = (a) => JSON.stringify([a.name, a.entries]);
const find = (name) => SPELLS.find((s) => s.name === name);
const fact = (spell, label) => spellFacts(spell).find((f) => f.label === label);

describe('spellAbout', () => {
  it('toda característica de toda magia se explica, com regra e mesa', () => {
    expect(SPELLS.length).toBeGreaterThan(300);
    for (const s of SPELLS) {
      const all = [...spellFacts(s).flatMap((f) => [f.about, ...(f.parts ?? []).map((p) => p.about)]), levelAbout(s), schoolAbout(s)];
      for (const a of all) {
        const text = textOf(a);
        expect(text, s.name).not.toMatch(/undefined|NaN|null|\[object|\.\.|\s\./);
        expect(text, s.name).toContain('At the table');
        expect(a.entries.every((e) => typeof e === 'string' || e.entries.length > 0), s.name).toBe(true);
      }
    }
  });

  it('os componentes vão por extenso, cada um com a sua explicação', () => {
    const f = fact(find('Fireball'), 'Components');
    expect(f.value).toBe('Verbal, Somatic, Material');
    expect(f.parts.map((p) => p.about.name)).toEqual(['Verbal', 'Somatic', 'Material']);
    expect(componentNames({ components: { v: true, r: true } })).toBe('Verbal, Royalty');
    expect(componentNames({})).toBe('');
  });

  it('o material com preço ou gasto não se troca por um foco', () => {
    const text = (name) => textOf(fact(find(name), 'Materials').about);
    expect(text('Fireball')).toContain('takes its place');
    expect(text('Revivify')).toContain('does not replace it');
    expect(text('Revivify')).toContain('uses it up');
  });

  it('a reação diz o gatilho, e a duração diz as rodadas', () => {
    expect(triggerOf(find('Shield'))).toMatch(/^when you are hit/);
    expect(textOf(fact(find('Shield'), 'Casting Time').about)).toContain('You can do it when you are hit');
    expect(textOf(fact(find('Bless'), 'Duration').about)).toContain('10 rounds');
  });
});
