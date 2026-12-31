// =============================================================================
// pdfOptions.test: testes das opções da ficha PDF
// =============================================================================
// O QUE FAZ
//   O padrão, a normalização campo a campo de um valor gravado, os atalhos
//   (mantendo tema e papel), a detecção do "Custom", quem conta como tendo escolhido um visual, e o contraste dos três.
//
// FUNÇÕES
//   light(hex): a luminância. contrast(a, b): a razão de contraste.
// -----------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { normalizePdfOptions, applyPreset, presetOf, DEFAULT_PDF_OPTIONS } from './pdfOptions';
import { THEMES, lookForApp } from './theme';

const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe('pdfOptions', () => {
  it('nada gravado vira o padrão', () => {
    expect(normalizePdfOptions(undefined)).toEqual(DEFAULT_PDF_OPTIONS);
  });

  it('valor inválido cai no padrão campo a campo, sem perder os válidos', () => {
    const o = normalizePdfOptions({
      theme: 'neon',
      pageSize: 'LETTER',
      sections: { spells: false, bogus: true },
      detail: { classFeatures: 'titles', spells: 'everything' },
      flavor: { items: 'yes' },
    });
    expect(o.theme).toBe(DEFAULT_PDF_OPTIONS.theme);
    expect(o.pageSize).toBe('LETTER');
    expect(o.sections.spells).toBe(false);
    expect(o.sections).not.toHaveProperty('bogus');
    expect(o.detail.classFeatures).toBe('titles');
    expect(o.detail.spells).toBe(DEFAULT_PDF_OPTIONS.detail.spells);
    expect(o.flavor.items).toBe(DEFAULT_PDF_OPTIONS.flavor.items);
  });

  it('o atalho troca o conteúdo e mantém o tema e o papel', () => {
    const o = applyPreset({ theme: 'white', pageSize: 'LETTER' }, 'compact');
    expect(o.theme).toBe('white');
    expect(o.pageSize).toBe('LETTER');
    expect(o.detail.classFeatures).toBe('titles');
    expect(presetOf(o)).toBe('compact');
    expect(presetOf(applyPreset(o, 'complete'))).toBe('complete');
  });

  it('mexer num campo depois do atalho vira personalizado', () => {
    const o = applyPreset({}, 'compact');
    o.flavor.species = true;
    expect(presetOf(o)).toBe('custom');
  });

  it('o pergaminho gravado sozinho não é escolha, o branco é', () => {
    expect(normalizePdfOptions({ theme: 'parchment' }).themeChosen).toBe(false);
    expect(normalizePdfOptions({ theme: 'white' }).themeChosen).toBe(true);
    expect(normalizePdfOptions({ theme: 'parchment', themeChosen: true }).themeChosen).toBe(true);
    expect(applyPreset({ theme: 'dark', themeChosen: true }, 'compact')).toMatchObject({ theme: 'dark', themeChosen: true });
    expect(['light', 'paper', 'dark'].map(lookForApp)).toEqual(['white', 'parchment', 'dark']);
  });

  it.each(Object.values(THEMES))('$id: o texto se lê em todo fundo da folha', (t) => {
    for (const back of [t.page, t.box, t.panel, t.stripe]) {
      expect(contrast(t.ink, back)).toBeGreaterThan(7);
      expect(contrast(t.muted, back)).toBeGreaterThan(4.5);
    }
    for (const back of [t.page, t.box, t.redSoft]) expect(contrast(t.red, back)).toBeGreaterThan(4.5);
    expect(contrast(t.margin, t.edge)).toBeGreaterThan(4.5);
  });
});
