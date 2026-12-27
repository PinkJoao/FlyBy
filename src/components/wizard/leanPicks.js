// =============================================================================
// leanPicks: diz às listas de escolha que elas estão numa página do guia
// =============================================================================
// O QUE FAZ
//   Na ficha, uma escolha é uma fila de fichinhas com um encaixe vazio. No guia, a mesma escolha é a página inteira: poucos cartões, os
//   que combinam com a classe, e o resto atrás de um link. O contexto liga esse jeito (PickSet, ChoiceList e LineagePicker o leem).
//
// FUNÇÕES
//   LeanPicks: { classId, owned, offer }: a classe, os nomes do inventário e `offer(sugestão)`, que diz ao "?" da página o que ele pode
//     escolher pela pessoa. Null fora do guia.
//   useLean(): o contexto. useOffer(suggestion): registra a sugestão da página enquanto ela estiver na tela.
//
// DECISÕES E ARMADILHAS
//   - A sugestão vai numa ref, não no estado: o "?" só a lê quando é tocado, e nenhum render depende dela.
// -----------------------------------------------------------------------------

import { createContext, useContext, useEffect } from 'react';

export const LeanPicks = createContext(null);

/** O contexto do guia, ou null. */
export const useLean = () => useContext(LeanPicks);

/** Registra o que o "?" da página pode escolher: { names, why, run }. */
export function useOffer(suggestion) {
  const offer = useContext(LeanPicks)?.offer;
  useEffect(() => {
    if (!offer) return undefined;
    offer(suggestion);
    return () => offer(null);
  });
}
