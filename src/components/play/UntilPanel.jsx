// =============================================================================
// UntilPanel: até quando uma condição dura
// =============================================================================
// O QUE FAZ
//   A pergunta "How long?" ao pôr uma condição no meio de um combate, em linhas tocáveis: até alguém tirar, até uma vez, ou 1 minuto. Com um
//   prazo, ela sai sozinha (engine/until). Fecha com { until }, nulo na primeira linha, ou null se a pessoa desistiu.
//
// FUNÇÕES
//   UntilPanel({ choices, you, whose, also }): o painel. `choices` vem do untilChoices; `you`, a chave de quem lê; `whose`, a de quem leva a condição; `also`,
//   em quem mais ela pode ir (AlsoTo).
//
// DECISÕES E ARMADILHAS
//   - A primeira linha é a de sempre, para quem não sabe o prazo: nada muda para ela.
//   - Em vários, o prazo da vez é o da vez de cada um, e a linha diz isso.
//   - O desenho das linhas é o do SlotPanel (o mesmo CSS).
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useDialogClose } from '../common/dialogContext';
import { untilText } from '../../engine/until';
import AlsoTo from './AlsoTo';
import styles from './ActionPanel.module.css';

/**
 * As linhas do prazo.
 * @param {{ choices: object[], you?: string|null, whose?: string|null, also?: object[]|null }} props
 */
export default function UntilPanel({ choices, you = null, whose = null, also = null }) {
  const close = useDialogClose();
  const [more, setMore] = useState([]);
  const rows = [
    { name: 'Until someone removes it', detail: 'It stays until you take it off', until: null },
    ...choices.map((until) => ({ name: more.length && until.when && until.key === whose ? `Until the ${until.when} of each one's next turn` : untilText(until, you), until })),
  ];
  return (
    <div className={styles.panel}>
      <AlsoTo list={also} value={more} onChange={setMore} />
      <ul className={styles.list}>
        {rows.map(({ name, detail, until }) => (
          <li key={name}>
            <button type="button" className={styles.pick} onClick={() => close({ until, also: more })}>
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
