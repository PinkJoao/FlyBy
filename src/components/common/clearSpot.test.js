// =============================================================================
// clearSpot.test: onde o aviso da última ação nasce
// =============================================================================
// O QUE FAZ
//   O aviso sobe até ficar livre da barra de abas e dos botões da coluna dele.
//
// FUNÇÕES
//   tabs(top): a barra de abas naquela altura.
//
// DECISÕES E ARMADILHAS
//   - Os números são os de uma tela de 390 x 700.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { liftOver } from './clearSpot';

const note = { top: 570, bottom: 610, left: 80, right: 310 };
const tabs = (top) => ({ top, bottom: top + 48, left: 0, right: 390 });

describe('liftOver', () => {
  it('fica no lugar com tudo livre', () => {
    expect(liftOver(note, [tabs(652), tabs(300), { top: 440, bottom: 600, left: 0, right: 60 }])).toBe(0);
  });

  it('sobe para cima das abas que estão no lugar dele', () => {
    expect(liftOver(note, [tabs(590)])).toBe(28);
  });

  it('e continua subindo se ali há um botão da mesma coluna', () => {
    expect(liftOver(note, [{ top: 520, bottom: 560, left: 100, right: 200 }, tabs(590)])).toBe(98);
  });
});
