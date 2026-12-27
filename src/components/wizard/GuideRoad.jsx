// =============================================================================
// GuideRoad: a estrada do guia, uma parada por escolha
// =============================================================================
// O QUE FAZ
//   No alto do guia, as paradas em fila ligadas por um caminho: as feitas mostram o desenho do que foi escolhido, a atual fica
//   acesa, e um toque leva a qualquer uma.
//
// FUNÇÕES
//   GuideRoad({ stops, at, onGo }): stops = [{ id, name, icon, label, done }].
//
// DECISÕES E ARMADILHAS
//   - Cada parada tem 40 px de toque; onde não cabem todas (o celular), a fila rola sozinha até a atual.
//   - Uma parada à frente também abre: o guia avisa o que falta, nunca tranca.
// -----------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import { calm } from '../../motion';
import Icon from '../common/Icon';
import styles from './GuideRoad.module.css';

/** A estrada. */
export default function GuideRoad({ stops, at, onGo }) {
  const row = useRef(null);
  useEffect(() => {
    const el = row.current?.children[at];
    if (el) row.current.scrollTo({ left: el.offsetLeft - (row.current.clientWidth - el.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  }, [at, stops.length]);
  return (
    <nav className={styles.road} aria-label="Creation stops">
      <ol ref={row} className={styles.row}>
        {stops.map((s, i) => {
          const cls = [styles.stop, i === at && styles.now, s.done && styles.done, i <= at && styles.walked].filter(Boolean).join(' ');
          return (
            <li key={s.id} className={cls}>
              <button type="button" onClick={() => onGo(i)} aria-current={i === at ? 'step' : undefined} aria-label={[s.name, s.label, s.done && 'done'].filter(Boolean).join(', ')} title={s.label ? `${s.name}: ${s.label}` : s.name}>
                <span key={s.icon}><Icon name={s.icon} /></span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
