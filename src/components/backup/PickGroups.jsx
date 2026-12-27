// =============================================================================
// PickGroups: marcar o que entra, por grupo e um a um
// =============================================================================
// O QUE FAZ
//   A lista das janelas Export e Import: cada grupo (Characters, Campaigns, Creatures, Settings) com a marca que vale para ele inteiro, e
//   dentro cada coisa com a dela.
//
// FUNÇÕES
//   PickGroups({ groups, picked, onPick }): `groups` são [{ id, label, open, items: [{ key, name, sub, tone }] }]; `picked` é um Set das chaves e
//     onPick recebe o novo.
//   Box({ state }): o quadrado da marca: 'on', 'some' ou 'off'.
//   Group({ group, picked, onPick }): um grupo, com o chevron que mostra as coisas dele.
//
// DECISÕES E ARMADILHAS
//   - Quem usa diz se um grupo nasce aberto: no Export eles nascem fechados ("8 of 8"), e a janela cabe sem rolar.
//   - A marca do grupo fica ao lado do chevron, e não em volta: tocar no nome marca, tocar na seta só mostra.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Collapse from '../common/Collapse';
import Icon from '../common/Icon';
import styles from './PickGroups.module.css';

/** O quadrado da marca. */
function Box({ state }) {
  return (
    <span className={`${styles.box} ${styles[state]}`} aria-hidden="true">
      {state === 'on' && <Icon name="check" />}
      {state === 'some' && <Icon name="minus" />}
    </span>
  );
}

const ARIA = { on: 'true', some: 'mixed', off: 'false' };

/** Um grupo com as coisas dele. */
function Group({ group, picked, onPick }) {
  const { label, items } = group;
  const [open, setOpen] = useState(!!group.open);
  const count = items.filter((x) => picked.has(x.key)).length;
  const state = count === 0 ? 'off' : count === items.length ? 'on' : 'some';
  const set = (keys, on) => {
    const next = new Set(picked);
    keys.forEach((k) => (on ? next.add(k) : next.delete(k)));
    onPick(next);
  };
  return (
    <section className={styles.group}>
      <div className={styles.head}>
        <button type="button" role="checkbox" aria-checked={ARIA[state]} className={styles.row} data-press onClick={() => set(items.map((x) => x.key), state !== 'on')}>
          <Box state={state} />
          <span className={styles.title}>{label}</span>
          <span className={styles.count}>{`${count} of ${items.length}`}</span>
        </button>
        <button type="button" className={open ? `${styles.more} ${styles.turned}` : styles.more} aria-expanded={open} aria-label={`Show ${label.toLowerCase()}`} data-press onClick={() => setOpen(!open)}>
          <Icon name="chevron" />
        </button>
      </div>
      <Collapse open={open}>
        <ul className={styles.items}>
          {items.map((x) => {
            const on = picked.has(x.key);
            return (
              <li key={x.key}>
                <button type="button" role="checkbox" aria-checked={on} className={styles.row} data-press onClick={() => set([x.key], !on)}>
                  <Box state={on ? 'on' : 'off'} />
                  <span className={styles.text}>
                    <span className={styles.name}>{x.name}</span>
                    {x.sub && <span className={x.tone ? `${styles.sub} ${styles[x.tone]}` : styles.sub}>{x.sub}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Collapse>
    </section>
  );
}

/** Os grupos. */
export default function PickGroups({ groups, picked, onPick }) {
  return <div className={styles.groups}>{groups.map((g) => <Group key={g.id} group={g} picked={picked} onPick={onPick} />)}</div>;
}
