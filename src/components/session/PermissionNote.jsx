// =============================================================================
// PermissionNote: o que o Android 17 precisa antes de a ligação funcionar
// =============================================================================
// O QUE FAZ
//   Na janela da mesa, o aviso da permissão de rede local, ou os passos quando ela já foi negada.
//
// FUNÇÕES
//   PermissionNote(): o aviso, ou nada.
//
// DECISÕES E ARMADILHAS
//   - No Android 17 o pedido da permissão só aparece se a página o provoca (session/nearby): a janela faz isso ao abrir.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { askNearby, nearbyNeed } from '../../session/nearby';
import NearbySteps from './NearbySteps';

/** O que o Android 17 precisa. */
export default function PermissionNote() {
  const [need, setNeed] = useState(null);
  useEffect(() => {
    let live = true;
    nearbyNeed().then((n) => {
      if (!live) return;
      setNeed(n);
      if (n === 'ask') askNearby();
    }, () => {});
    return () => {
      live = false;
    };
  }, []);
  if (need === 'ask') return <p>This phone may ask to find and connect to nearby devices. Allow it, or the players cannot connect.</p>;
  if (need !== 'steps') return null;
  return (
    <>
      <p>On this phone, the browser needs a permission first. If you have not allowed it yet:</p>
      <NearbySteps />
    </>
  );
}
