// =============================================================================
// usePlaced: a aba de uma tela, que volta depois de a versão nova entrar
// =============================================================================
// O QUE FAZ
//   Um useState que avisa o keepPlace do valor de agora e começa pelo que ficou guardado antes da recarga (DDL-0479). E o combate
//   que segura a versão nova.
//
// FUNÇÕES
//   usePlaced(key, initial): [valor, troca], como o useState.
//   useHoldUpdate(on): enquanto `on`, a versão nova espera (appUpdate).
//
// DECISÕES E ARMADILHAS
//   - O valor guardado vale para a primeira tela que o pede, e é apagado: voltar a ela mais tarde começa do padrão.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { holdUpdate } from '../appUpdate';
import { dropPlace, notePlace, placed } from '../keepPlace';

/** Um estado que volta depois da recarga da versão nova. */
export default function usePlaced(key, initial) {
  const [value, setValue] = useState(() => placed(key) ?? initial);
  useEffect(() => {
    notePlace(key, value);
    dropPlace(key, { given: true });
    return () => dropPlace(key);
  }, [key, value]);
  return [value, setValue];
}

/** Enquanto `on`, a versão nova espera. */
export function useHoldUpdate(on) {
  useEffect(() => (on ? holdUpdate() : undefined), [on]);
}
