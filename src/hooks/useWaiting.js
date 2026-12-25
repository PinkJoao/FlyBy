// =============================================================================
// useWaiting: quando mostrar e quando tirar o desenho de uma espera
// =============================================================================
// O QUE FAZ
//   A regra das esperas (O3 do docs/VISUAL-POLISH-PROPOSAL.md, DDL-0429): o desenho só aparece depois de SHOW_AFTER e, uma vez
//   na tela, fica ao menos MIN_SHOWN. Uma página rápida nunca pisca, e uma quase rápida não mostra um relance.
//
// FUNÇÕES
//   nextSwitch({ waiting, shown, since }, now): em quantos ms o desenho muda de estado, ou null se já está certo.
//   useWaiting(waiting): { on, shown }. `on`: a página ainda não pode mostrar o conteúdo; `shown`: o desenho está à vista.
//
// DECISÕES E ARMADILHAS
//   - Quem usa troca a condição de espera por `on` (não por `waiting`): é o `on` que segura o desenho até o mínimo.
//   - Com a tela do logo à frente o desenho não conta como mostrado: o mínimo só atrasaria a abertura do app, escondido
//     atrás dela.
//   - Medido (4x mais lento que o PC): as páginas ficam prontas em 30 a 170 ms, e uma criatura de uma fonte de dados em
//     quase 1 s só para ler, sem contar a rede. O desenho é para esses casos.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { bootShowing } from '../bootScreen';

export const SHOW_AFTER = 150;
export const MIN_SHOWN = 300;

/** Em quantos ms o desenho muda de estado, ou null se já está certo. */
export function nextSwitch({ waiting, shown, since }, now) {
  if (waiting === shown) return null;
  return waiting ? SHOW_AFTER : Math.max(0, since + MIN_SHOWN - now);
}

/** A espera de uma página: se ela ainda segura o conteúdo e se o desenho está à vista. */
export default function useWaiting(waiting) {
  const [shown, setShown] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    const ms = nextSwitch({ waiting, shown, since: since.current }, Date.now());
    if (ms === null) return undefined;
    const t = setTimeout(() => {
      if (waiting && bootShowing()) return;
      since.current = Date.now();
      setShown(waiting);
    }, ms);
    return () => clearTimeout(t);
  }, [waiting, shown]);
  return { on: waiting || shown, shown };
}
