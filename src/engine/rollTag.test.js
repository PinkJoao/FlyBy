// =============================================================================
// rollTag.test: o que uma marcação de dado mostra
// =============================================================================
// O QUE FAZ
//   Prova o texto das marcações de dado, e que a tela, o PDF, o Foundry e as frases curtas dizem o mesmo.
//
// FUNÇÕES
//   (nenhuma: só os casos)
//
// DECISÕES E ARMADILHAS
//   - A Fireball é o caso que apareceu na tela: por círculo acima, 1d6, nunca os 8d6 da base.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { rollText } from './rollTag';
import { entriesToHtml } from './foundryItems';
import { plainTags } from '../selector/blurb';
import { inlineRuns, runsText } from '../pdf/entries';
import EntryContent from '../components/common/EntryContent';

const CASES = [
  ['increases by {@scaledamage 8d6|3-9|1d6} for each', 'increases by 1d6 for each'],
  ['increases by {@scaledice 2d8|1-9|2d8}', 'increases by 2d8'],
  ['costs more: {@scaledamage 1d8|1-7|1d8|psi}', 'costs more: 1d8'],
  ['deals {@damage 8d6} Fire', 'deals 8d6 Fire'],
  ['deals {@damage (summonSpellLevel - 3)d6 + 3|2d6 + 3} Fire', 'deals 2d6 + 3 Fire'],
  ['start with {@dice 5d4×10|5d4 × 10|Starting Gold} GP', 'start with 5d4 × 10 GP'],
  ['a {@chance 25|||It fails!|It works} chance', 'a 25 percent chance'],
];

describe('rollText', () => {
  it('não responde pelo que não é dado', () => {
    expect(rollText('spell', 'Fireball|XPHB')).toBe(null);
  });
  it.each(CASES)('%s', (raw, shown) => {
    expect(plainTags(raw)).toBe(shown);
    expect(entriesToHtml([raw])).toBe(`<p>${shown}</p>`);
    expect(runsText(inlineRuns(raw))).toBe(shown);
    expect(renderToStaticMarkup(createElement(EntryContent, { entries: [raw] })).replace(/<[^>]+>/g, '')).toBe(shown);
  });
});
