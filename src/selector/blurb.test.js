// =============================================================================
// blurb.test: a frase do dado que explica uma opção
// =============================================================================
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { blurbOf, flatText, languageBlurb, listItem, optionBlurb, plainTags, taggedText, toolAbility, toolBlurb } from './blurb';

const kit = { entries: [{ type: 'list', items: [{ type: 'item', name: 'Ability:', entries: ['Dexterity'] }, { type: 'item', name: 'Utilize:', entries: ['Pick a lock ({@dc 15}), or disarm a trap ({@dc 15})'] }] }] };

describe('blurb', () => {
  it('o texto corrido sai sem as tags, ou com elas para os links', () => {
    const trait = [{ type: 'list', items: [{ type: 'item', name: 'Resist.', entries: ['You have {@variantrule Resistance|XPHB}.'] }] }, { type: 'table', rows: [['1']] }];
    expect(flatText(trait)).toBe('Resist: You have Resistance.');
    expect(taggedText(trait)).toBe('Resist: You have {@variantrule Resistance|XPHB}.');
  });

  it('tira as tags, também as aninhadas', () => {
    expect(plainTags('Gain {@variantrule Proficiency|XPHB|Proficiency Bonus} on {@dc 15} and {@hit 5}')).toBe('Gain Proficiency Bonus on DC 15 and +5');
    expect(plainTags('{@b Uses {@spell Shield|XPHB}} now')).toBe('Uses Shield now');
  });
  it('a ferramenta diz o que faz e em que atributo se apoia', () => {
    expect(toolBlurb(kit)).toBe('Pick a lock (DC 15), or disarm a trap (DC 15)');
    expect(toolAbility(kit)).toBe('Dexterity');
    expect(listItem([], 'utilize')).toBeNull();
  });
  it('o idioma diz quem fala ou de onde vem', () => {
    expect(languageBlurb({ typicalSpeakers: ['Dwarves'] })).toBe('Spoken by Dwarves');
    expect(languageBlurb({ origin: 'Demons of the Abyss' })).toBe('Origin: Demons of the Abyss');
    expect(languageBlurb({})).toBe('');
  });
  it('o talento pula o aumento de atributo, que todos têm', () => {
    const feat = { entries: [{ type: 'entries', name: 'Ability Score Increase', entries: ['Increase your Strength by 1.'] }, { type: 'entries', name: 'Mobile', entries: ['Your Speed increases by 10 feet.'] }] };
    expect(optionBlurb(feat)).toBe('Your Speed increases by 10 feet.');
  });
  it('"the following benefits" vira o primeiro benefício e o nome dos outros', () => {
    const lead = 'You gain the following benefits.';
    expect(optionBlurb({ entries: [lead, { type: 'entries', name: 'Ability Score Increase', entries: ['x'] }, { type: 'entries', name: 'Swap', entries: ['Trade places.'] }, { type: 'entries', name: 'Dash', entries: ['x'] }] })).toBe('Swap: Trade places. Also: Dash.');
    expect(optionBlurb({ entries: [lead, { type: 'list', items: ['Increase your Strength by 1.', 'You swim faster.'] }] })).toBe('You swim faster.');
  });
  it('corta numa palavra inteira', () => {
    expect(blurbOf(['one two three four five'], 14)).toBe('one two three...');
    expect(blurbOf(undefined)).toBe('');
  });
});
