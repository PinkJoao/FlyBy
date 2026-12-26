// =============================================================================
// SelectorTray: a bandeja de uma escolha de várias: o que já foi escolhido e o que falta
// =============================================================================
// O QUE FAZ
//   No pé do painel, um quadradinho por escolha feita, com o desenho dela, e um vazio numerado por escolha que falta (DDL-0495). Tocar numa feita a tira.
//
// FUNÇÕES
//   SelectorTray({ total, chosen, onRemove, onDone }): `chosen` são { key, label, thumb }.
//
// DECISÕES E ARMADILHAS
//   - Sair com escolhas faltando é livre: a aba continua mostrando o que falta. Por isso o botão diz quantas, e não impede.
//   - Até EMPTY vazios são desenhados; o mago de nível alto tem mais de vinte magias a preparar, e o botão já diz o número.
// -----------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import Thumb from '../components/common/Thumb';
import styles from './SelectorTray.module.css';

const EMPTY = 8;

/** A bandeja. */
export default function SelectorTray({ total, chosen, onRemove, onDone }) {
  const left = Math.max(0, total - chosen.length);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const last = el?.querySelectorAll('button')[chosen.length - 1];
    if (last) el.scrollTo?.({ left: last.offsetLeft - el.clientWidth / 2, behavior: 'smooth' });
  }, [chosen.length]);
  return (
    <div className={styles.foot} data-tray="">
      <div className={styles.tray} ref={ref} aria-label="Chosen" role="group" data-wheel-x="">
        {chosen.map((c) => (
          <button key={c.key} type="button" className={`${styles.slot} motion-pop`} title={c.label} aria-label={`Remove ${c.label}`} onClick={() => onRemove(c.key)} data-press>
            <Thumb src={c.thumb?.src} icon={c.thumb?.icon ?? 'check'} tint={c.thumb?.tint} width={44} className={c.thumb?.src ? styles.art : `${styles.art} ${styles.glyph}`} />
            {!c.thumb?.src && <span className={styles.name}>{c.label}</span>}
            <span className={styles.off} aria-hidden="true"><Icon name="close" /></span>
          </button>
        ))}
        {Array.from({ length: Math.min(left, EMPTY) }, (_, i) => <span key={i} className={styles.empty} aria-hidden="true">{chosen.length + i + 1}</span>)}
      </div>
      <Button variant={left ? 'default' : 'primary'} onClick={onDone}>{left ? `Done, ${left} left` : 'Done'}</Button>
    </div>
  );
}
