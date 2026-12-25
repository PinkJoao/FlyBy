// =============================================================================
// PageLoading: a espera de uma página (ou de uma parte grande dela)
// =============================================================================
// O QUE FAZ
//   Uma espera só no app inteiro (DDL-0428, DDL-0429). Na abertura do app ela segura a tela do logo até a página estar pronta;
//   no meio do uso, mostra o desenho da página (Skeleton) quando o useWaiting manda. O texto é só para o leitor de tela.
//
// FUNÇÕES
//   PageLoading({ wait, shape, label, ...rest }): `wait` é o que o useWaiting devolveu; o resto vai para o Skeleton.
//
// DECISÕES E ARMADILHAS
//   - Quem chama usa `wait.on` como condição, senão o desenho some antes do tempo mínimo.
//   - O texto entra junto com o desenho: uma espera curta também não é anunciada.
// -----------------------------------------------------------------------------

import BootHold from './BootHold';
import Skeleton from './Skeleton';
import styles from './PageLoading.module.css';

/**
 * A espera de uma página.
 * @param {{ wait: { on: boolean, shown: boolean }, shape?: string, label?: string }} props
 */
export default function PageLoading({ wait, shape, label = 'Loading…', ...rest }) {
  return (
    <>
      <BootHold />
      <span role="status" className={styles.label}>{wait.shown ? label : ''}</span>
      {wait.shown && <Skeleton shape={shape} {...rest} />}
    </>
  );
}
