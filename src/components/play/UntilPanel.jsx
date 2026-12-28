// =============================================================================
// UntilPanel: até quando uma condição dura
// =============================================================================
// O QUE FAZ
//   A pergunta "How long?" ao pôr uma condição no meio de um combate, em linhas tocáveis: até alguém tirar, até uma vez, ou 1 minuto. Com um
//   prazo, ela sai sozinha (engine/until). Fecha com { until }, nulo na primeira linha, ou null se a pessoa desistiu.
//
// FUNÇÕES
//   UntilPanel({ choices, you }): o painel. `choices` vem do untilChoices; `you`, a chave de quem lê.
//
// DECISÕES E ARMADILHAS
//   - A primeira linha é a de sempre, para quem não sabe o prazo: nada muda para ela.
//   - O desenho das linhas é o do SlotPanel (o mesmo CSS).
// -----------------------------------------------------------------------------

import { useDialogClose } from '../common/dialogContext';
import { untilText } from '../../engine/until';
import styles from './ActionPanel.module.css';

/**
 * As linhas do prazo.
 * @param {{ choices: object[], you?: string|null }} props
 */
export default function UntilPanel({ choices, you = null }) {
  const close = useDialogClose();
  const rows = [
    { name: 'Until someone removes it', detail: 'It stays until you take it off', until: null },
    ...choices.map((until) => ({ name: untilText(until, you), until })),
  ];
  return (
    <div className={styles.panel}>
      <ul className={styles.list}>
        {rows.map(({ name, detail, until }) => (
          <li key={name}>
            <button type="button" className={styles.pick} onClick={() => close({ until })}>
              <span className={styles.pickMain}>
                <span className={styles.pickName}>{name}</span>
                {detail && <span className={styles.pickDetail}>{detail}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
