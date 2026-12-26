// =============================================================================
// dockRiders.test: para onde vai o que flutua no pé quando a barra para em cima dele
// =============================================================================
// O QUE FAZ
//   A conta do desvio, com a barra longe, em cima e embaixo dos botões.
//
// FUNÇÕES
//   at(top): a barra naquela altura.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { placeFor } from './dockRiders';

const pod = { top: 740, bottom: 790 };
const at = (top) => ({ top, bottom: top + 46 });

describe('placeFor', () => {
  it('não mexe em quem a barra não encosta', () => {
    expect(placeFor(pod, at(800), 846)).toBe(0);
    expect(placeFor(pod, at(680), 846)).toBe(0);
  });
  it('sobe para cima da barra quando ela está na metade de baixo', () => {
    const lift = placeFor(pod, at(780), 846);
    expect(pod.bottom - lift).toBe(772);
  });
  it('desce para baixo da barra quando ali é mais perto e cabe', () => {
    const lift = placeFor(pod, at(710), 846);
    expect(lift).toBeLessThan(0);
    expect(pod.top - lift).toBe(764);
    expect(pod.bottom - lift).toBeLessThanOrEqual(838);
  });
  it('nunca passa do fundo da tela', () => {
    for (let top = 640; top <= 800; top += 2) {
      const lift = placeFor(pod, at(top), 846);
      expect(pod.bottom - lift).toBeLessThanOrEqual(838);
      const box = { top: pod.top - lift, bottom: pod.bottom - lift };
      expect(box.bottom <= top || box.top >= top + 46).toBe(true);
    }
  });
});
