// =============================================================================
// PopupDetail: o corpo da janela aberta por showDetailPopup
// =============================================================================
// O QUE FAZ
//   Guarda o círculo escolhido na janela da magia e troca os botões do rodapé com ele ("Cast at level 5").
//
// FUNÇÕES
//   PopupDetail(props): `actions` como função do círculo, `first` o de partida, `extra` o que vem antes da regra; o resto vai ao DetailView.
// -----------------------------------------------------------------------------

import { useContext, useState } from 'react';
import DetailView from './DetailView';
import { DialogActionsContext } from './dialogContext';

/** O corpo da janela, com o círculo escolhido. */
export default function PopupDetail({ actions, first, extra, ...props }) {
  const setActions = useContext(DialogActionsContext);
  const [level, setLevel] = useState(first);
  const pick = (n) => {
    setLevel(n);
    if (typeof actions === 'function') setActions?.(actions(n));
  };
  return <DetailView {...props} capImage hideHeader level={level} onLevel={pick}>{extra}</DetailView>;
}
