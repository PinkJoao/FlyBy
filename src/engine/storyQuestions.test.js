// =============================================================================
// storyQuestions.test: testes das perguntas da história
// =============================================================================
// O QUE FAZ
//   As perguntas saem das escolhas, sem repetir, e entram no texto sem tocar no que já está escrito.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { addQuestion, askedIn, storyQuestions } from './storyQuestions';

describe('storyQuestions', () => {
  it('uma por escolha, com o artigo certo', () => {
    const all = storyQuestions({ background: 'Acolyte', species: 'Elf', classes: ['Wizard'], skills: ['arc', 'his'], tools: ["Calligrapher's Supplies"], languages: ['Dwarvish'], feat: 'Lucky' });
    expect(all).toContain('Why did you leave your life as an Acolyte?');
    expect(all).toContain('When did you know you would be a Wizard?');
    expect(all).toContain('What do people expect when they see an Elf?');
    expect(all).toContain('Who taught you about magic?');
    expect(all).toContain("Who showed you how to use Calligrapher's Supplies?");
    expect(new Set(all).size).toBe(all.length);
  });

  it('sem escolhas, ainda há por onde começar', () => {
    expect(storyQuestions()).toHaveLength(1);
    expect(storyQuestions({ skills: ['não existe'] })).toHaveLength(1);
  });

  it('entra no fim, numa linha própria, e é reconhecida depois', () => {
    const text = addQuestion('Born in the north.  \n', 'Who do you speak Elvish with?');
    expect(text).toBe('Born in the north.\n\nWho do you speak Elvish with?\n');
    expect(askedIn(text, 'Who do you speak Elvish with?')).toBe(true);
    expect(addQuestion('', 'Who?')).toBe('Who?\n');
  });
});
