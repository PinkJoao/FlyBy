// =============================================================================
// useWakeLock: a tela do aparelho acesa enquanto algo depende dela
// =============================================================================
// O QUE FAZ
//   Pede ao navegador que não apague a tela sozinho. O botão de ligar continua apagando, e um navegador sem o recurso
//   segue como antes.
//
// FUNÇÕES
//   useWakeLock(on): segura a tela enquanto `on`.
//
// DECISÕES E ARMADILHAS
//   - O navegador solta a tela quando a página sai da frente: o pedido é refeito quando ela volta.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';

/** A tela acesa enquanto `on`. */
export default function useWakeLock(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return undefined;
    let live = true;
    let lock = null;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => {
        if (live) lock = l;
        else l.release();
      }, () => {});
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', hold);
      lock?.release();
    };
  }, [on]);
}
