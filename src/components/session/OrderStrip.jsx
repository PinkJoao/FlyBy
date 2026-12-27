// =============================================================================
// OrderStrip: a ordem do combate numa faixa que rola de lado
// =============================================================================
// O QUE FAZ
//   O desenho da faixa de iniciativa, um item por lugar, com a vez em destaque e sempre à vista. O mestre a usa na página de
//   combate do celular (InitiativeStrip) e o jogador, no topo da ficha (GuestStrip).
//
// FUNÇÕES
//   OrderStrip({ items, label, tour, onPick, bars, className }): a faixa. Cada item é { key, name, init, v, word, dot, now, selected, shown,
//     down, you, extra, art, side }: `art` e `side` são os do retrato (Token); `v` é o PV da barra, `word` como ele está, `dot` o título do ponto de condição e `extra` o que vem no fim da linha.
//
// DECISÕES E ARMADILHAS
//   - Sem `onPick` os itens são só leitura (uma lista), não botões que não fazem nada.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import useActiveInView from '../../hooks/useActiveInView';
import HpBar from '../common/HpBar';
import { woundWord } from '../../engine/sessionTable';
import Token from '../common/Token';
import styles from './OrderStrip.module.css';

export default function OrderStrip({ items, label, tour, onPick = null, bars = false, className = '' }) {
  const ref = useRef(null);
  const shown = items.find((x) => x.shown) ?? null;
  useActiveInView(ref, shown?.key ?? items.find((x) => x.now)?.key ?? '', shown ? '[data-shown="true"]' : undefined);
  if (!items.length) return null;
  const Item = onPick ? 'button' : 'span';
  return (
    <nav ref={ref} className={`${styles.strip} ${className}`} aria-label={label} data-wheel-x data-tour={tour}>
      {items.map((x) => (
        <Item
          key={x.key}
          type={onPick ? 'button' : undefined}
          className={[styles.stripItem, onPick && styles.stripTap, bars && styles.stripHp, x.now && styles.stripTurn, x.selected && styles.stripSelected, x.down && styles.stripDown].filter(Boolean).join(' ')}
          onClick={onPick ? () => onPick(x) : undefined}
          aria-current={x.now ? 'true' : undefined}
          data-active={x.now ? 'true' : undefined}
          data-selected={x.selected ? 'true' : undefined}
          data-shown={x.shown ? 'true' : undefined}
        >
          <span className={styles.stripLine}>
            {x.art && <Token art={x.art} size={26} side={x.side} wound={bars && x.v ? woundWord(x.v) : bars ? x.word : null} hp={bars ? x.v?.current ?? null : null} />}
            {x.init != null && <span className={styles.stripInit}>{x.init}</span>}
            <span className={x.you ? `${styles.stripName} ${styles.stripYou}` : styles.stripName}>{x.name}</span>
            {x.dot && <span className={styles.stripDot} title={x.dot} />}
            {x.extra}
          </span>
          {bars && x.v && <HpBar v={x.v} className={styles.stripBar} />}
          {bars && !x.v && x.word && <span className={styles.stripWord}>{x.word}</span>}
        </Item>
      ))}
    </nav>
  );
}
