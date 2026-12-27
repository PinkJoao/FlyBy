// =============================================================================
// useTour: um tour que espera a hora dele
// =============================================================================
// O QUE FAZ
//   Dispara um tour quando o que ele explica aparece (a sessão ligada, a ordem do combate), sem passar por cima de uma janela nem de
//   outro tour: espera os dois saírem.
//
// FUNÇÕES
//   useTour(id, ready): `ready` é se o alvo já está na tela.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import useTutorialStore, { maybeStartTutorial } from '../store/tutorialStore';
import { useLayersOpen } from './useBack';

const CALM_MS = 700;

/** Dispara o tour com a tela livre. */
export default function useTour(id, ready) {
  const busy = useTutorialStore((s) => !!s.tourId);
  const free = useLayersOpen() === 0 && !busy;
  useEffect(() => {
    if (!ready || !free) return undefined;
    const t = setTimeout(() => maybeStartTutorial(id), CALM_MS);
    return () => clearTimeout(t);
  }, [id, ready, free]);
}
