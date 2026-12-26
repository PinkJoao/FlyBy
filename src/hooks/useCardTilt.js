// =============================================================================
// useCardTilt: os cartões de uma lista se inclinam para o ponteiro, como uma carta na mão
// =============================================================================
// O QUE FAZ
//   Com o mouse sobre um item `data-tilt`, a peça `data-tilt-face` dentro dele gira até MAX graus e ganha o reflexo onde o ponteiro
//   está (Grid e Carousel da tela inicial, DDL-0480; o retrato e a carta do item, DDL-0484).
//
// FUNÇÕES
//   useCardTilt(ref, on, touch): liga a lista do `ref` (ou a própria peça, com `data-tilt` nela); `touch` faz o dedo valer também. Por dentro, rest: a carta de volta ao plano.
//
// DECISÕES E ARMADILHAS
//   - Um ouvinte na lista, não um por cartão. Quem se mede é o item, que não gira: medir a peça que gira a faz fugir do ponteiro.
//   - Numa lista, só o mouse: no toque, o dedo é da rolagem. Com `touch`, a peça tem `touch-action: pan-y`: o dedo na horizontal inclina, na
//     vertical rola. Com a ficha quieta (motion.js, calm), nada.
//   - Escreve variáveis (--rx, --ry em graus; --gx, --gy em %; --tx, --ty de -1 a 1, para os planos do fundo); o desenho é do CSS.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { calm } from '../motion';

const MAX = 11;

/** Inclina os cartões da lista para o ponteiro. */
export default function useCardTilt(ref, on, touch = false) {
  useEffect(() => {
    const root = ref.current;
    if (!on || !root) return undefined;
    let held = null;
    const rest = () => {
      if (!held) return;
      held.removeAttribute('data-tilting');
      for (const name of ['--rx', '--ry', '--tx', '--ty']) held.style.removeProperty(name);
      held = null;
    };
    const move = (e) => {
      if ((e.pointerType !== 'mouse' && !touch) || calm()) return;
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
      face.style.setProperty('--tx', (x * 2 - 1).toFixed(2));
      face.style.setProperty('--ty', (y * 2 - 1).toFixed(2));
      face.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      face.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    };
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerleave', rest);
    root.addEventListener('pointercancel', rest);
    return () => {
      rest();
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', rest);
      root.removeEventListener('pointercancel', rest);
    };
  }, [ref, on, touch]);
}
