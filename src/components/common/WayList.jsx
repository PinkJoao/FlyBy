// =============================================================================
// WayList: poucos caminhos numa janela, cada um com uma frase
// =============================================================================
// O QUE FAZ
//   As janelas que perguntam "por onde?": o jeito de pôr os atributos no guia, o jeito de começar um personagem. Um toque responde e fecha.
//
// FUNÇÕES
//   WayList({ ways, onPick, children }): `ways`: { value, icon, label, sub }. `children` vem no pé (o "Remember my answer").
// -----------------------------------------------------------------------------

import { useDialogClose } from './dialogContext';
import Icon from './Icon';
import styles from './WayList.module.css';

/** A lista de caminhos. */
export default function WayList({ ways, onPick = null, children = null }) {
  const close = useDialogClose();
  return (
    <div className={styles.list}>
      {ways.map((w) => (
        <button key={w.value} type="button" className={styles.way} data-way={w.value} onClick={() => {
          close();
          onPick?.(w.value);
        }}>
          <span className={styles.icon} aria-hidden="true"><Icon name={w.icon} /></span>
          <span><b>{w.label}</b><small>{w.sub}</small></span>
        </button>
      ))}
      {children}
    </div>
  );
}
