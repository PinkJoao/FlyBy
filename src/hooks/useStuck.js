// =============================================================================
// useStuck: um elemento sticky está preso no alto?
// =============================================================================
// O QUE FAZ
//   Diz quando um `position: sticky` grudou no `top` dele, para dar o fundo só nesse momento. O CSS não sabe dizer isso ainda.
//
// FUNÇÕES
//   scrollParent(el): o ancestral que rola (o .main do app), ou null para a janela: a raiz do IntersectionObserver.
//   useStuck(markRef, ref, on, slack): `ref` é o elemento e `markRef`, um marcador de altura zero logo depois dele, no fluxo; `slack`, a folga em px.
//
// DECISÕES E ARMADILHAS
//   - O marcador fica no fundo do LUGAR do elemento: quando ele sobe acima de onde o elemento preso termina (o top mais a altura), o lugar
//     ficou para trás. Encostado conta como preso (os 2 px): é onde o toque numa aba para a página. A linha do topo
//     pede -1: parada no alto da página ela já está encostada, e não presa, e o fundo cobria a ficha. Nada se mede na rolagem; a conta é refeita quando o elemento muda de tamanho.
//   - Vale a ÚLTIMA das medidas que o navegador entrega juntas (`es.at(-1)`): a primeira é de antes de a página terminar de se montar, e a
//     barra presa ficava sem fundo, por cima dos números, até a primeira rolagem.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';

/** O ancestral que rola (o .main do app), ou null para a janela. */
export function scrollParent(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

/** O elemento está preso no alto? */
export default function useStuck(markRef, ref, on = true, slack = 2) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const mark = markRef.current;
    const el = ref.current;
    if (!on || !mark || !el || typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') return undefined;
    let io = null;
    const watch = () => {
      io?.disconnect();
      const end = Math.max(0, Math.round((Number.parseFloat(getComputedStyle(el).top) || 0) + el.offsetHeight) + slack);
      io = new IntersectionObserver((es) => setStuck(!es.at(-1).isIntersecting), { root: scrollParent(mark), rootMargin: `-${end}px 0px 100000px 0px` });
      io.observe(mark);
    };
    const ro = new ResizeObserver(watch);
    ro.observe(el);
    ro.observe(mark);
    return () => {
      ro.disconnect();
      io?.disconnect();
    };
  }, [markRef, ref, on, slack]);
  return stuck;
}
