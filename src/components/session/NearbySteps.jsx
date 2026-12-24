// =============================================================================
// NearbySteps: os passos para liberar a permissão "Dispositivos próximos" do Android 17
// =============================================================================
// O QUE FAZ
//   A lista do que fazer nas configurações do celular, onde o navegador não sabe pedir a permissão sozinho (session/nearby).
//
// FUNÇÕES
//   NearbySteps(): os passos.
//
// DECISÕES E ARMADILHAS
//   - A permissão só vale depois de o navegador ser fechado à força: sem esse passo, ligar parece não ter adiantado.
// -----------------------------------------------------------------------------

import styles from './Session.module.css';

export default function NearbySteps() {
  return (
    <ol className={styles.steps}>
      <li>Open the phone settings, then Apps, then this browser, then Permissions.</li>
      <li>Set Nearby devices to Allow.</li>
      <li>Go back to the browser&apos;s page in the settings and tap Force stop.</li>
      <li>Open FlyBy again and come back to this screen.</li>
    </ol>
  );
}
