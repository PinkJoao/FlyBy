// =============================================================================
// useListMotion: uma lista que mexe só o que mudou (as listas do mestre, DDL-0413)
// =============================================================================
// O QUE FAZ
//   Os filhos de uma lista marcados com `data-motion-key` (o id do item): a cada render, o que mudou de lugar desliza do
//   lugar antigo ao novo (FLIP: mede antes, mede depois, anima a diferença), e o que entrou agora sobe esmaecendo. O que
//   ficou no mesmo lugar não se mexe (a regra do dono, DDL-0325). As cenas que sobem e descem, a ordem de iniciativa que
//   muda com uma iniciativa nova ou um grupo que entra, um NPC, um monstro ou um jogador novo.
//
// FUNÇÕES
//   useListMotion(ref): liga a lista do `ref` (o contêiner dos itens).
//   positions(root): o mapa id -> topo de cada item, pelo getBoundingClientRect.
//
// DECISÕES E ARMADILHAS
//   - Roda a cada render (useLayoutEffect sem dependências), antes de a tela pintar: o item já está no lugar novo e a
//     animação começa do antigo, sem piscar. Medir é barato para as listas do mestre (dezenas de itens).
//   - A primeira montagem não anima (não há o antes): a página já entra esmaecendo. O que entra depois da primeira medida
//     anima só se a lista já tinha itens: uma lista que carrega de uma vez não sobe item por item.
//   - Web Animations API por item, sem `fill`: nada fica preso no estilo depois (um transform preso vira o bloco de
//     contenção dos `fixed` de dentro, motion.css). Com "reduzir movimento", nada.
//   - Uma rolagem entre dois renders muda o topo de todos igualmente: a diferença é medida em relação ao topo da lista.
// -----------------------------------------------------------------------------

import { useLayoutEffect, useRef } from 'react';
import { reducedMotion } from '../motion';

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** O mapa id -> topo de cada item, em relação ao topo da lista. */
function positions(root) {
  const base = root.getBoundingClientRect().top;
  const out = new Map();
  for (const el of root.querySelectorAll('[data-motion-key]')) out.set(el.dataset.motionKey, el.getBoundingClientRect().top - base);
  return out;
}

/** Liga a lista do `ref`: o que mudou de lugar desliza, o que entrou sobe. */
export default function useListMotion(ref) {
  const before = useRef(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const now = positions(root);
    const prev = before.current;
    before.current = now;
    if (!prev || reducedMotion() || typeof root.animate !== 'function') return;
    for (const el of root.querySelectorAll('[data-motion-key]')) {
      const key = el.dataset.motionKey;
      if (prev.has(key)) {
        const dy = prev.get(key) - now.get(key);
        if (Math.abs(dy) > 1) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: EASE });
      } else if (prev.size > 0) {
        el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
      }
    }
  });
}
