// =============================================================================
// useTabSwipe: a troca de aba com direção e o arrastar do celular (as telas do mestre, DDL-0413)
// =============================================================================
// O QUE FAZ
//   O que a ficha do jogador faz nas abas dela (Builder.jsx, Play.jsx), numa peça só para as telas do mestre (a aventura, a
//   cena em Build e em Play, a criatura em Build, a ficha da criatura): trocar de aba lembra a direção, para o conteúdo
//   novo entrar do lado certo (slideClass), e no toque arrastar o conteúdo para o lado troca de aba (useSwipeNav).
//
// FUNÇÕES
//   useTabSwipe(tabs, active, setActive, { swipe }): { ref, open(tab), slide }. `ref` vai no contêiner que fica montado
//     (não no que troca com a aba); `open` vai no onChange da TabBar; `slide` é a classe do conteúdo, que leva key={active}.
//
// DECISÕES E ARMADILHAS
//   - `ref` é um ref de callback guardado no estado: o contêiner pode nascer depois da página (a cena troca Build e Play sem
//     remontar), e o useSwipeNav só liga os ouvintes quando o objeto do ref muda.
//   - `swipe: false` desliga o arrastar (a ficha da criatura dentro da página de combate: lá o arrastar troca de ator).
//   - Sem direção (a primeira montagem) não há deslize, só o esmaecido da página.
//   - Quem chama desestrutura o retorno com outros nomes (`ref: tabsRef`): com o objeto inteiro, o lint do React Compiler
//     toma tudo nele por um ref e acusa ler `slide` durante o render.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { directionOf, slideClass } from '../motion';
import { useSwipeNav } from './useSwipeNav';

/**
 * A troca de aba com direção e o arrastar do celular.
 * @param {string[]} tabs as abas na ordem da barra
 * @param {string} active a aba aberta
 * @param {(tab: string) => void} setActive
 * @param {{ swipe?: boolean }} [opts]
 */
export default function useTabSwipe(tabs, active, setActive, { swipe = true } = {}) {
  const [el, setEl] = useState(null);
  const [dir, setDir] = useState(null);
  const holder = useMemo(() => ({ current: swipe ? el : null }), [el, swipe]);
  const at = tabs.indexOf(active);
  /** Abre uma aba lembrando de que lado ela fica. */
  const open = (tab) => {
    if (tab === active || !tabs.includes(tab)) return;
    setDir(directionOf(at, tabs.indexOf(tab)));
    setActive(tab);
  };
  useSwipeNav(holder, {
    onPrev: () => open(tabs[at - 1]),
    onNext: () => open(tabs[at + 1]),
    canPrev: at > 0,
    canNext: at !== -1 && at < tabs.length - 1,
  });
  return { ref: setEl, open, slide: slideClass(dir) };
}
