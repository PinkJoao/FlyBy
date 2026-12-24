// =============================================================================
// nearby.test: quem precisa da permissão "Dispositivos próximos" e quem sabe pedi-la
// =============================================================================
// O QUE FAZ
//   Confere a regra por versão do Android e do Chromium, com os aparelhos do teste de 2026-12-24.
//
// FUNÇÕES
//   phone(android, chromium): o que o navegador diria de um celular.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { needOf } from './nearby';

const phone = (android, chromium) => ({
  platform: 'Android',
  platformVersion: android,
  fullVersionList: [{ brand: 'Not/A)Brand', version: '99.0.0.0' }, { brand: 'Chromium', version: chromium }],
});

describe('needOf', () => {
  it('no Android 17, pede onde o Chromium sabe pedir e dá os passos onde não sabe', () => {
    expect(needOf(phone('17.0.0', '159.0.8154.112'))).toBe('ask');
    expect(needOf(phone('17.0.0', '152.0.7977.0'))).toBe('ask');
    expect(needOf(phone('17.0.0', '148.0.0.47'))).toBe('steps');
    expect(needOf(phone('18.1.0', undefined))).toBe('steps');
  });

  it('nos outros aparelhos não pede nada', () => {
    expect(needOf(phone('13.0.0', '148.0.0.47'))).toBe(null);
    expect(needOf({ platform: 'Windows', platformVersion: '19.0.0', fullVersionList: [] })).toBe(null);
    expect(needOf(null)).toBe(null);
    expect(needOf(undefined)).toBe(null);
  });
});
