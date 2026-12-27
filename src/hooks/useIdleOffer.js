// =============================================================================
// useIdleOffer: avisa quando a pessoa fica muito tempo na mesma tela
// =============================================================================
// O QUE FAZ
//   Conta os segundos com a tela à vista e chama uma função uma vez, para oferecer ajuda.
//
// FUNÇÕES
//   useIdleOffer(seconds, onIdle): `seconds` 0 desliga.
//
// DECISÕES E ARMADILHAS
//   - Só conta com a aba à vista e sem outra janela aberta, e nunca avisa no meio de um gesto: pede QUIET segundos sem toque.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent } from 'react';

const QUIET = 3;

/** Chama `onIdle` uma vez, depois de `seconds` com a tela à vista. */
export default function useIdleOffer(seconds, onIdle) {
  const offer = useEffectEvent(() => onIdle());
  useEffect(() => {
    if (!seconds) return undefined;
    let left = seconds;
    let quiet = 0;
    const touch = () => { quiet = 0; };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'];
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      left -= 1;
      quiet += 1;
      if (left > 0 || quiet < QUIET) return;
      clearInterval(timer);
      offer();
    }, 1000);
    return () => {
      clearInterval(timer);
      events.forEach((name) => window.removeEventListener(name, touch));
    };
  }, [seconds]);
}
