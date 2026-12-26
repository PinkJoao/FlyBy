// =============================================================================
// featureIcon.test: testes do desenho das features
// =============================================================================
// O QUE FAZ
//   O nome manda, depois o assunto que o texto diz primeiro; todo ícone que a regra devolve existe.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ICONS } from '../components/common/iconsData';
import { featureIcon } from './featureIcon';

describe('featureIcon', () => {
  it('o nome de regra manda sobre o texto', () => {
    expect(featureIcon('Extra Attack', 'You can cast spells.')).toBe('featAttack');
    expect(featureIcon('Ability Score Improvement', 'You gain a feat.')).toBe('stepBoosts');
    expect(featureIcon('Improved Critical', 'Your attack rolls score a hit on 19.')).toBe('featCrit');
  });

  it('no texto, o assunto que aparece primeiro', () => {
    expect(featureIcon('Draconic Gift', 'You gain a Fly Speed. Your attacks deal extra damage.')).toBe('featWings');
    expect(featureIcon('Draconic Gift', 'Your attacks deal extra damage. You gain a Fly Speed.')).toBe('featAttack');
    expect(featureIcon('Ember', 'The target takes 1d6 Fire damage.')).toBe('featFire');
  });

  it('sem pista nenhuma, o genérico', () => {
    expect(featureIcon('Something Odd', '')).toBe('sparkles');
  });

  it('todo ícone citado existe', () => {
    const cited = [...readFileSync(new URL('./featureIcon.js', import.meta.url), 'utf8').matchAll(/\/i, '([a-zA-Z]+)'\]/g)].map((m) => m[1]);
    expect(cited.length).toBeGreaterThan(40);
    expect(cited.filter((icon) => !ICONS[icon])).toEqual([]);
  });
});
