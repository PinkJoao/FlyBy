// =============================================================================
// Spinner: o anel de quem está trabalhando
// =============================================================================
// O QUE FAZ
//   Um anel pequeno, da cor do texto ao lado, no botão ou no item de menu que trabalha (DDL-0429). O lugar é guardado
//   mesmo parado, para o rótulo não andar.
//
// FUNÇÕES
//   Spinner({ on }): `on` gira e aparece; sem ele, só guarda o lugar.
//
// DECISÕES E ARMADILHAS
//   - Só `transform` gira: o navegador continua a animação enquanto o PDF ocupa a thread principal.
//   - É decoração: quem diz o que acontece é o rótulo.
// -----------------------------------------------------------------------------

import styles from './Spinner.module.css';

export default function Spinner({ on = true }) {
  return <span className={on ? `${styles.ring} ${styles.on}` : styles.ring} aria-hidden="true" />;
}
