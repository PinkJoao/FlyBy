// =============================================================================
// FoilCard: um item mágico como carta na mão
// =============================================================================
// O QUE FAZ
//   A imagem do item numa carta que inclina para o ponteiro ou o dedo, com o brilho na cor da raridade correndo por cima.
//
// FUNÇÕES
//   FoilCard({ color, children }): `children` é a imagem, o ícone ou o botão dela, no tamanho que tiver (58 px na janela de leitura).
//
// DECISÕES E ARMADILHAS
//   - Só o que é mágico: uma corda não brilha.
//   - O brilho não pega o toque: quem recebe é a imagem, que abre no visor.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import useCardTilt from '../../hooks/useCardTilt';
import styles from './FoilCard.module.css';

/** A carta do item. */
export default function FoilCard({ color, children }) {
  const ref = useRef(null);
  useCardTilt(ref, true, true);
  return (
    <div ref={ref} className={styles.stage} style={{ '--rarity': color }} data-tilt="">
      <div className={styles.card} data-tilt-face="">
        {children}
        <span className={styles.foil} aria-hidden="true" />
      </div>
    </div>
  );
}
