// =============================================================================
// Pips: o contador de um recurso em marcadores (bolinhas ou cristais)
// =============================================================================
// O QUE FAZ
//   O que sobra de um recurso, desenhado: bolinhas (até 12) ou o número; `shape="gem"` desenha cristais: os espaços de magia (DDL-0201,
//   DDL-0321), e no monstro as ações lendárias, as resistências e os usos por dia. Gastar um cristal o quebra, e o que volta acende, um
//   depois do outro (DDL-0484).
//
// FUNÇÕES
//   Pips(props): `left`, `max`, `shape` e `label` (o texto do leitor de tela; sem ele, "2 of 4 left").
//
// DECISÕES E ARMADILHAS
//   - A mudança vem do número: gastar por uma conjuração, pela mão ou por um Undo faz o mesmo cristal quebrar ou acender.
//   - Os estilhaços só existem depois de uma mudança, e somem no fim: uma lista de magias não guarda dezenas de peças invisíveis.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { calm } from '../../motion';
import styles from './Pips.module.css';

const SHARDS = [0, 1, 2, 3, 4];

/** O contador em marcadores, ou em número acima de 12. */
export default function Pips({ left, max, shape, label }) {
  const text = label ?? `${left} of ${max} left`;
  const [seen, setSeen] = useState({ left, from: left, n: 0 });
  if (seen.left !== left) setSeen({ left, from: seen.left, n: seen.n + 1 });
  if (max > 12) return <span className={styles.count} aria-label={text}>{left}/{max}</span>;
  const gem = shape === 'gem';
  const moved = seen.n > 0 && !calm();
  return (
    <span className={styles.pips} role="img" aria-label={text}>
      {Array.from({ length: max }, (_, i) => {
        const broke = moved && i >= left && i < seen.from;
        const lit = moved && i < left && i >= seen.from;
        return (
          <span
            key={broke || lit ? `${i}-${seen.n}` : i}
            className={[styles.pip, gem && styles.gem, i < left && styles.pipOn, lit && styles.lit, broke && styles.broke].filter(Boolean).join(' ')}
            data-pip={i < left ? 'left' : 'spent'}
            style={lit ? { '--i': i - seen.from } : undefined}
          >
            {broke && gem && SHARDS.map((k) => <i key={k} className={styles.shard} style={{ '--k': k }} />)}
          </span>
        );
      })}
    </span>
  );
}
