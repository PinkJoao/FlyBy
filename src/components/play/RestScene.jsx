// =============================================================================
// RestScene: o descanso como uma cena
// =============================================================================
// O QUE FAZ
//   O personagem na fogueira do acampamento da tela inicial (CampScene). No descanso longo o sol se põe, a noite passa e amanhece; no curto,
//   só o fogo, com os Hit Dice gastos jogados nele. No fim, os PV sobem e os cristais acendem na ficha (DDL-0484).
//
// FUNÇÕES
//   RestScene({ kind, dice, face, onDone }): `kind` é 'long' ou 'short'; `face`, o retrato; `onDone`, uma vez só, no fim ou no toque.
//
// DECISÕES E ARMADILHAS
//   - Um toque em qualquer lugar, Esc ou Enter a pulam: quem está na mesa não espera um desenho.
//   - O descanso só é gravado depois dela, para a ficha mudar à vista. Quem saísse da página no meio não teria descansado: por isso ela é curta.
//   - A cena é do tema (DDL-0488): noite estrelada no escuro, um céu de aquarela no claro, tinta sépia no pergaminho.
//   - Com a ficha quieta (calm) ela nem abre: quem chama resolve na hora.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DUR } from '../../motion';
import CampScene from '../home/CampScene';
import Icon from '../common/Icon';
import styles from './RestScene.module.css';

const STARS = [[12, 18], [23, 34], [31, 12], [44, 26], [58, 9], [66, 31], [77, 17], [88, 28], [8, 44], [52, 42], [93, 8], [38, 48]];

/** A cena do descanso. */
export default function RestScene({ kind, dice = 0, face, onDone }) {
  const over = useRef(false);
  const ref = useRef(null);
  /** Acaba, uma vez só. */
  const end = () => {
    if (over.current) return;
    over.current = true;
    onDone();
  };
  const timeUp = useEffectEvent(() => end());
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const t = setTimeout(() => timeUp(), kind === 'long' ? DUR.sweep * 1.8 : DUR.sweep * 1.1);
    return () => clearTimeout(t);
  }, [kind]);
  return createPortal(
    <button ref={ref} type="button" className={`${styles.scene} ${styles[kind]}`} onClick={end} onKeyDown={(e) => e.key === 'Escape' && end()} aria-label={`${kind === 'long' ? 'Long' : 'Short'} rest. Tap to skip`}>
      {kind === 'long' && <span className={styles.night} />}
      {kind === 'long' && STARS.map(([x, y]) => <i key={x} className={styles.star} style={{ left: `${x}%`, top: `${y}%` }} />)}
      {kind === 'long' && <span className={styles.dawn} />}
      {kind === 'long' && <span className={styles.orbit}><span className={styles.moon} /></span>}
      <span className={styles.camp}>
        <CampScene bare faces={[face]} />
        {Array.from({ length: Math.min(dice, 6) }, (_, i) => <span key={i} className={styles.die} style={{ '--i': i }}><Icon name="hitDice" /></span>)}
      </span>
    </button>,
    document.body,
  );
}
