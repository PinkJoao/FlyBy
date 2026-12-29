// =============================================================================
// TopRow: a linha do topo de uma página, que fica ao rolar
// =============================================================================
// O QUE FAZ
//   Voltar, Build | Play, o guia ou a mesa e o menu numa linha só, a mesma parada e rolando: ela gruda no alto e ganha fundo. Quando
//   a identidade da página sobe, ela se dobra na linha: o medalhão com os PV e, com espaço, a CA e o nome (FoldedSheet). Na ficha do
//   personagem, na da criatura, na cena, na aventura e na campanha.
//
// FUNÇÕES
//   TopRow(props): `back`, `center` (o Build | Play, opcional) e `end` são os controles; `watch` é o elemento da identidade, que leva
//     `data-fold-from`; o que se dobra entra por `fold`, ou por portal no lugar que `foldRef` recebe. Com `over`, parada, ela fica por cima do que vem embaixo.
//   useFolded(el, over): se a identidade já passou por baixo da linha; com `over` ela mora sob a linha, e só dobra ao sair pelo alto.
//
// DECISÕES E ARMADILHAS
//   - É a linha da página, não uma cópia que desce: nenhum botão anda, e o tutorial tem um alvo só. Substitui o CompactBar.
//   - A entrada segue a rolagem (as linhas do tempo do CSS); onde não há isso (Firefox) ou com "reduzir movimento", `data-lifted` e
//     `data-folded` ligam o fundo e a identidade dobrada com uma transição curta.
//   - Antes de estar à vista, o que se dobra fica `inert`: não recebe foco nem toque.
//   - O marcador é `absolute` sem posição: cai no alto do conteúdo da página, em bloco ou em coluna flex, sem ganhar o espaço entre itens.
//   - A altura (56 px) está também no --tabbar-top das barras de abas, que grudam embaixo dela.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import useStuck, { scrollParent } from '../../hooks/useStuck';
import styles from './TopRow.module.css';

const HEIGHT = 56;

/** Se a identidade já passou por baixo da linha, ou, com `over`, se já saiu pelo alto. */
function useFolded(el, over) {
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (es) => setFolded(es.at(-1).intersectionRatio < 0.4 && es.at(-1).boundingClientRect.top < HEIGHT),
      { root: scrollParent(el), rootMargin: `-${over ? 0 : HEIGHT}px 0px 0px 0px`, threshold: [0, 0.4] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [el, over]);
  return folded;
}

/**
 * A linha do topo.
 * @param {{ back: any, center?: any, end: any, watch?: Element|null, fold?: any, foldRef?: Function, over?: boolean }} props
 */
export default function TopRow({ back, center = null, end, watch = null, fold = null, foldRef, over = false }) {
  const mark = useRef(null);
  const row = useRef(null);
  const lifted = useStuck(mark, row, true, -1);
  const folded = useFolded(watch, over);
  return (
    <>
      <div ref={mark} className={styles.mark} aria-hidden="true" />
      <header ref={row} className={over ? `${styles.row} ${styles.over}` : styles.row} data-top-row="" data-lifted={lifted ? 'true' : undefined} data-folded={folded ? 'true' : undefined}>
        <div className={styles.in}>
          <div className={styles.start}>
            {back}
            <div ref={foldRef} className={styles.fold} inert={!folded}>{fold}</div>
          </div>
          <div className={styles.center}>{center}</div>
          <div className={styles.end}>{end}</div>
        </div>
      </header>
    </>
  );
}
