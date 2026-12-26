// =============================================================================
// LiquidFill: os pontos de vida como um líquido no fundo do quadro
// =============================================================================
// O QUE FAZ
//   O quadro Hit Points enche e esvazia: a altura e a cor são as da barra de PV (verde, amarelo da metade, vermelho de um quarto), e a
//   superfície faz uma onda quando o valor muda (DDL-0484).
//
// FUNÇÕES
//   LiquidFill({ v }): `v` é { current, max }. Ocupa o quadro em volta, que precisa de `position` e de `overflow: hidden`.
//
// DECISÕES E ARMADILHAS
//   - Parado, é só uma cor de fundo: a onda nasce com a mudança (a `key`) e acaba.
//   - O leitor de tela lê os PV escritos por cima. `data-hp-fill` leva a fração, para os testes.
//   - Só `translate`: o líquido tem a altura do quadro e desce por baixo dele.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { calm } from '../../motion';
import styles from './LiquidFill.module.css';

/** O líquido dos PV. */
export default function LiquidFill({ v }) {
  const left = v.max ? Math.max(0, Math.min(1, v.current / v.max)) : 0;
  const [was, setWas] = useState(left);
  const [stir, setStir] = useState(0);
  if (left !== was) {
    setWas(left);
    setStir(stir + 1);
  }
  const tone = left > 0.5 ? styles.ok : left > 0.25 ? styles.mid : styles.low;
  return (
    <span className={`${styles.glass} ${tone}`} aria-hidden="true" data-hp-fill={left.toFixed(2)}>
      <span className={styles.body} style={{ translate: `0 ${(1 - left) * 100}%` }}>
        {stir > 0 && !calm() && (
          <svg key={stir} className={styles.wave} viewBox="0 0 400 10" preserveAspectRatio="none" focusable="false">
            <path d="M0 10V5q25-9 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0V10z" />
          </svg>
        )}
      </span>
    </span>
  );
}
