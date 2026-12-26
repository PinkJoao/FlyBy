// =============================================================================
// FeatureMark: o quadradinho com o desenho do que uma feature faz
// =============================================================================
// O QUE FAZ
//   O mesmo lugar e o mesmo tamanho do emblema da escola nas magias, com o ícone de featureIcon; o fogo, o gelo e os outros danos saem na cor
//   deles (DDL-0492).
//
// FUNÇÕES
//   FeatureMark({ name, entries, small }): o desenho; `small` para uma linha baixa.
// -----------------------------------------------------------------------------

import { flatText } from '../../selector/blurb';
import { featureIcon } from '../../selector/featureIcon';
import { tintOf } from './damageTint';
import Icon from './Icon';
import styles from './FeatureMark.module.css';

const TINT = { featFire: 'fire', featCold: 'cold', featStorm: 'lightning', featSun: 'radiant', featPoison: 'poison', featMind: 'psychic', creatureUndead: 'necrotic' };

/** O desenho de uma feature. */
export default function FeatureMark({ name, entries, small = false }) {
  const icon = featureIcon(name, flatText(entries ?? []));
  const tint = TINT[icon] ? tintOf(TINT[icon]) : null;
  return (
    <span className={small ? `${styles.mark} ${styles.small}` : styles.mark} style={tint ? { color: tint } : undefined} aria-hidden="true" data-feature-mark={icon}>
      <Icon name={icon} />
    </span>
  );
}
