// =============================================================================
// ShotField: em quem vai cada projétil da magia, na janela de lançar
// =============================================================================
// O QUE FAZ
//   Os dardos do Magic Missile, ou os raios do Eldritch Blast e do Scorching Ray, em fila; o primeiro toque num alvo manda todos, que voam até ele,
//   um toque em outro leva um para lá, e o menos o traz de volta.
//
// FUNÇÕES
//   ShotField(props): `shots` ({ count, noun }), `targets` (os de TargetChips), `value` (a chave do alvo de cada projétil, na ordem) e `onChange(value)`.
//   Dart({ on }): por dentro, um projétil. capital(word): com a primeira letra maiúscula.
//
// DECISÕES E ARMADILHAS
//   - Sem projétil sobrando, o toque num alvo tira um do que mais tem: trocar de ideia não pede o menos.
//   - Um projétil sem alvo não impede o Cast: a linha avisa, e ele não sai.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import { fly, centerOf, thump } from '../common/fly';
import { buzz } from '../../haptics';
import { DUR } from '../../motion';
import Icon from '../common/Icon';
import Token from '../common/Token';
import panel from './PlayPanels.module.css';
import styles from './ShotField.module.css';

const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/** Um projétil. */
function Dart({ on = false }) {
  return (
    <svg className={on ? `${styles.dart} ${styles.gone}` : styles.dart} viewBox="0 0 12 28" aria-hidden="true">
      <path d="M6 0l4 11-2.6 1L9 28 6 23l-3 5 1.6-16L2 11z" />
    </svg>
  );
}

export default function ShotField({ shots, targets, value, onChange }) {
  const { count, noun } = shots;
  const ref = useRef(null);
  const left = count - value.length;
  const of = (key) => value.filter((k) => k === key).length;
  const token = (key) => ref.current?.querySelector(`[data-shot="${CSS.escape(key)}"]`);

  /** O projétil voa de onde estava até o alvo; `wait`, na fila dos que saem juntos. */
  const send = (from, key, wait = 0) => {
    const [a, b] = [centerOf(from), centerOf(token(key))];
    const dart = ref.current?.querySelector('svg');
    buzz(15);
    fly(dart, { from: a, to: b, scale: 1.3, spin: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90, delay: (wait * DUR.tap) / 2, ms: DUR.enter, fade: false }).then(() => thump(token(key)));
  };
  const add = (key) => {
    if (!value.length) {
      onChange(Array(count).fill(key));
      ref.current.querySelectorAll('[data-quiver] svg').forEach((el, i) => send(el, key, i));
      return;
    }
    if (left > 0) {
      onChange([...value, key]);
      send(ref.current.querySelectorAll('[data-quiver] svg')[value.length], key);
      return;
    }
    const rich = [...new Set(value)].filter((k) => k !== key).sort((a, b) => of(b) - of(a))[0];
    if (!rich) return;
    onChange([...value.toSpliced(value.lastIndexOf(rich), 1), key]);
    send(token(rich), key);
  };
  const drop = (key) => onChange(value.toSpliced(value.lastIndexOf(key), 1));

  return (
    <div className={panel.field} ref={ref}>
      <span className={styles.head}>
        <span className={panel.label}>{`${capital(noun)}s`}</span>
        <span className={styles.quiver} data-quiver="">{Array.from({ length: count }, (_, i) => <Dart key={i} on={i < value.length} />)}</span>
        <span className={styles.left} role="status">{left ? `${left} left` : 'All aimed'}</span>
      </span>
      <div className={styles.grid} role="group" aria-label={`${capital(noun)}s`}>
        {targets.map((t) => {
          const n = of(t.key);
          return (
            <div key={t.key} className={n ? `${styles.target} ${styles.on}` : styles.target}>
              <button type="button" className={styles.aim} aria-label={`${capital(noun)} at ${t.name}${n ? `, ${n} aimed` : ''}`} onClick={() => add(t.key)}>
                <span data-shot={t.key}><Token art={t.art} side={t.side} size={36} /></span>
                <span className={styles.text}>
                  <span className={styles.name}>{t.name}</span>
                  <span className={styles.hp}>{t.hp}</span>
                </span>
                {n > 0 && <span key={n} className={styles.count}>{n}</span>}
              </button>
              {n > 0 && <button type="button" className={styles.minus} aria-label={`One less at ${t.name}`} onClick={() => drop(t.key)}><Icon name="minus" /></button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
