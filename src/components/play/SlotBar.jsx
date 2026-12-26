// =============================================================================
// SlotBar: os espaços de magia à vista, no alto da aba Spells do jogo
// =============================================================================
// O QUE FAZ
//   Todos os espaços do personagem numa faixa que fica presa no alto enquanto a lista rola: um cartão por círculo, o pacto ao lado, com os
//   cristais do que sobra. Tocar num deles abre o ajuste à mão (DDL-0486; antes cada um ficava no cabeçalho do seu círculo).
//
// FUNÇÕES
//   SlotBar(props): `pools` (slotPools), `onPool` (o ajuste) e `dataTour`.
//
// DECISÕES E ARMADILHAS
//   - Ela gruda logo abaixo da barra de abas (--stick-below, da TabBar) e, com muitos círculos, rola de lado numa linha só.
// -----------------------------------------------------------------------------

import Pips from '../common/Pips';
import styles from './SlotBar.module.css';

const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

/** Os espaços de magia, presos no alto. */
export default function SlotBar({ pools, onPool, dataTour }) {
  return (
    <div className={styles.bar} data-tour={dataTour} data-slot-bar="">
      {pools.map((p) => (
        <button key={p.key} type="button" className={p.left ? styles.pool : `${styles.pool} ${styles.out}`} onClick={() => onPool?.(p)} title={`${p.label}: ${p.left} of ${p.max} left. Tap to change by hand`}>
          <span className={styles.label}>{p.kind === 'pact' ? `Pact ${ORDINAL[p.level]}` : ORDINAL[p.level]}</span>
          <Pips left={p.left} max={p.max} shape="gem" />
        </button>
      ))}
    </div>
  );
}
