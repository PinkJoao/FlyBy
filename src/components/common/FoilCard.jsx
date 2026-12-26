// =============================================================================
// FoilCard: um item mágico como carta na mão
// =============================================================================
// O QUE FAZ
//   A imagem do item numa carta que inclina para o ponteiro ou o dedo, com o brilho na cor da raridade correndo por cima (DDL-0484).
//
// FUNÇÕES
//   FoilCard({ color, icon, children }): `children` é a imagem (ou o botão dela); sem imagem, o ícone do tipo do item.
//
// DECISÕES E ARMADILHAS
//   - Só o que é mágico: uma corda não brilha.
//   - O brilho não pega o toque: quem recebe é a imagem, que abre no visor.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import useCardTilt from '../../hooks/useCardTilt';
import Icon from './Icon';
import styles from './FoilCard.module.css';

/** A carta do item. */
export default function FoilCard({ color, icon = 'itemOther', children = null }) {
  const ref = useRef(null);
  useCardTilt(ref, true, true);
  return (
    <div ref={ref} className={styles.stage} style={{ '--rarity': color }} data-tilt="">
      <div className={styles.card} data-tilt-face="">
        {children ?? <span className={styles.icon}><Icon name={icon} /></span>}
        <span className={styles.foil} aria-hidden="true" />
      </div>
    </div>
  );
}
