// =============================================================================
// useSessionVitals: os sinais do personagem em jogo, mandados ao mestre
// =============================================================================
// O QUE FAZ
//   Publica os PV, a CA, as condições e a concentração na sessão conectada, cada vez que um deles muda. Sem sessão, nada.
//
// FUNÇÕES
//   useSessionVitals(characterId, ready, now): `now` é { hp, ac, conditions, concentration, saves }; `ready` é o jogo já ter sido lido.
//
// DECISÕES E ARMADILHAS
//   - Compara pelo texto: a tela refaz os objetos a cada desenho, e a ligação só leva o que mudou.
//   - Entrar na sessão com a ficha aberta também publica: por isso o estado da sessão está entre os gatilhos. O gatilho é a entrada (`visit`), e não
//     só o personagem: quem troca de uma mesa para outra com a mesma ficha é o mesmo personagem numa ligação nova, que ainda não sabe nada dele.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { vitalsOf } from '../engine/session';
import useSessionStore, { publishVitals } from '../store/sessionStore';

/** Publica os sinais quando mudam. */
export default function useSessionVitals(characterId, ready, now) {
  const visit = useSessionStore((s) => (s.guest?.characterId === characterId ? s.guest.visit : null));
  const text = JSON.stringify(vitalsOf(now));
  useEffect(() => {
    if (visit && ready) publishVitals(characterId, JSON.parse(text));
  }, [visit, ready, characterId, text]);
}
