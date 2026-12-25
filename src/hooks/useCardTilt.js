// =============================================================================
// useCardTilt: os cartões de uma lista se inclinam para o ponteiro, como uma carta na mão
// =============================================================================
// O QUE FAZ
//   Com o mouse sobre um item `data-tilt`, a peça `data-tilt-face` dentro dele gira até MAX graus e ganha o reflexo onde o ponteiro
//   está (Grid e Carousel da tela inicial, DDL-0480).
//
// FUNÇÕES
//   useCardTilt(ref, on): liga a lista do `ref`. Por dentro, rest: a carta de volta ao plano.
//
// DECISÕES E ARMADILHAS
//   - Um ouvinte na lista, não um por cartão. Quem se mede é o item, que não gira: medir a peça que gira a faz fugir do ponteiro.
//   - Só o mouse: no toque, o dedo é da rolagem. Com "reduzir movimento", nada.
//   - Escreve variáveis (--rx, --ry, --gx, --gy); o desenho é do CSS.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { reducedMotion } from '../motion';

const MAX = 11;

/** Inclina os cartões da lista para o ponteiro. */
export default function useCardTilt(ref, on) {
  useEffect(() => {
    const root = ref.current;
    if (!on || !root) return undefined;
    let held = null;
    const rest = () => {
      if (!held) return;
      held.removeAttribute('data-tilting');
      for (const name of ['--rx', '--ry']) held.style.removeProperty(name);
      held = null;
    };
    const move = (e) => {
      if (e.pointerType !== 'mouse' || reducedMotion()) return;
      const item = e.target.closest?.('[data-tilt]');
      const face = item?.querySelector('[data-tilt-face]') ?? null;
      if (face !== held) rest();
      if (!face) return;
      held = face;
      const r = item.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      face.setAttribute('data-tilting', '');
      face.style.setProperty('--ry', `${((x - 0.5) * MAX).toFixed(2)}deg`);
      face.style.setProperty('--rx', `${((0.5 - y) * MAX).toFixed(2)}deg`);
      face.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      face.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    };
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerleave', rest);
    return () => {
      rest();
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', rest);
    };
  }, [ref, on]);
}
