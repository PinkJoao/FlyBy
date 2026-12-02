// =============================================================================
// AttitudeSwitch: a atitude de uma criatura num alternador (DDL-0397)
// =============================================================================
// O QUE FAZ
//   Friendly | Indifferent | Hostile, as três atitudes do glossário do XPHB, no alternador do app. Usado no elenco da cena
//   em Build (a atitude com que a criatura entra) e na seção People da cena em Play (a troca durante o jogo).
//
// FUNÇÕES
//   AttitudeSwitch({ value, onChange, name }): o alternador; `name` vai no rótulo acessível. LABEL: o nome de cada atitude.
//
// DECISÕES E ARMADILHAS
//   - O SegmentedControl pequeno (`sm`): numa linha de cartão do celular as três palavras cabem; o `md` não cabia ao lado
//     do nome.
// -----------------------------------------------------------------------------

import SegmentedControl from '../common/SegmentedControl';
import { ATTITUDES } from '../../schema/adventure';

/** O nome de cada atitude para a tela. */
const LABEL = { friendly: 'Friendly', indifferent: 'Indifferent', hostile: 'Hostile' };

/** O alternador da atitude de uma criatura. */
export default function AttitudeSwitch({ value, onChange, name }) {
  return (
    <SegmentedControl
      size="sm"
      value={value}
      options={ATTITUDES.map((a) => [a, LABEL[a]])}
      onChange={onChange}
      ariaLabel={`Attitude of ${name}`}
    />
  );
}
