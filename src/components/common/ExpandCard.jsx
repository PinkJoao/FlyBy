// =============================================================================
// ExpandCard: um cartão que cresce e mostra o que tem dentro
// =============================================================================
// O QUE FAZ
//   Os quatro cartões grandes do topo das fichas (DDL-0488): tocado, o cartão cresce para baixo e mostra as contas, o contador e os botões
//   dele. Os outros da linha ficam onde estavam. Tocar de novo na cabeça o fecha.
//
// FUNÇÕES
//   ExpandCard(props): `front` é a cabeça e `children`, o corpo. Sem corpo, o toque faz o `onTap` (abre uma janela) ou o `onRoll` (rola).
//     `flip` é a identidade na troca de modo (data-flip). `wave` é o valor que, ao mudar, acende o cartão (useWave). `touched`: mudado do original.
//
// DECISÕES E ARMADILHAS
//   - Cresce, e não vira como os seis atributos (FlipCard): o corpo tem lugar para a conta inteira e para os botões com nome.
//   - Cada um abre e fecha sozinho: comparar dois abertos é um uso.
// -----------------------------------------------------------------------------

import { useRef, useState } from 'react';
import useWave from '../../hooks/useWave';
import RollButton from '../play/RollButton';
import Collapse from './Collapse';
import Icon from './Icon';
import styles from './ExpandCard.module.css';

/** Um cartão que cresce. */
export default function ExpandCard({ front, children = null, onTap = null, onRoll = null, title, flip, className = '', touched = false, wave }) {
  const [open, setOpen] = useState(false);
  const light = useRef(null);
  useWave(light, wave);
  const cls = [styles.card, open && children && styles.open, touched && styles.touched, className].filter(Boolean).join(' ');
  return (
    <div className={cls} {...(flip ? { 'data-flip': flip, 'data-flip-scale': '' } : {})}>
      {onRoll && !children ? (
        <RollButton className={styles.head} press title={title} onRoll={onRoll}>{front}</RollButton>
      ) : (
        <button type="button" className={styles.head} data-press title={title} aria-expanded={children ? open : undefined} onClick={children ? () => setOpen((v) => !v) : onTap}>
          {children && <span className={styles.chevron} aria-hidden="true"><Icon name="chevron" /></span>}
          {front}
        </button>
      )}
      {children && (
        <Collapse open={open}>
          <div className={styles.body}>{children}</div>
        </Collapse>
      )}
      <span ref={light} className={styles.glow} aria-hidden="true" />
    </div>
  );
}
