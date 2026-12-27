// =============================================================================
// SpellRedundancyNotice: a magia que duas origens dão de graça, numa linha
// =============================================================================
// O QUE FAZ
//   Avisa, embaixo dos cartões, que a mesma magia veio de dois lugares e que uma das escolhas pode mudar. Só informa.
//
// FUNÇÕES
//   listed(names): "A, B and C". SpellRedundancyNotice({ origins, cantrips }): as linhas dos truques, ou as das magias.
//
// DECISÕES E ARMADILHAS
//   - A que a pessoa preparou apesar de já ter de graça não entra aqui: a linha do cartão dela já o diz (SpellPicker).
//   - Era uma faixa no alto, e empurrava a escolha para fora da tela curta.
// -----------------------------------------------------------------------------

import { redundantPreparations } from '../../../engine/spellcasting';
import styles from './steps.module.css';

const listed = (names) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');

export default function SpellRedundancyNotice({ origins, cantrips }) {
  return redundantPreparations(origins)
    .filter((r) => r.alsoFrom.length === 0 && (r.level === 0) === cantrips)
    .map((r) => <p key={r.name} className={styles.note}><strong>{r.name}</strong> comes from {listed(r.grantedFrom)}. You could change one of them.</p>);
}
