// =============================================================================
// FeedList: as linhas do que acontece na mesa
// =============================================================================
// O QUE FAZ
//   Desenha as rolagens e as notícias da mesa (engine/sessionFeed), da mais nova para a mais velha, com o retrato de quem fez e um divisor
//   por vez. É a mesma lista na faixa da sessão e no histórico.
//
// FUNÇÕES
//   FeedList({ feed, look, label, live }): `look(name)` dá o retrato de alguém ({ art, side }) ou null; `live` anuncia o que chega.
// -----------------------------------------------------------------------------

import Tag from '../common/Tag';
import Token from '../common/Token';
import styles from './Session.module.css';

export default function FeedList({ feed, look = () => null, label, live = false }) {
  return (
    <ul className={styles.feed} aria-label={label} aria-live={live ? 'polite' : undefined}>
      {feed.map((r) => {
        if (r.turn) return <li key={r.id} className={styles.feedTurn}>{`${r.text}, ${r.who === 'You' ? 'your' : `${r.who}'s`} turn`}</li>;
        const face = look(r.who);
        return (
          <li key={r.id} className="motion-rise">
            {face && <Token art={face.art} side={face.side} size={26} />}
            <span className={styles.feedText}><b>{r.who}</b> {r.text ?? r.label}</span>
            {r.mark && <Tag tone={r.mark === 'critical' ? 'success' : 'danger'}>{r.mark === 'critical' ? 'Critical' : 'Natural 1'}</Tag>}
            {r.total != null && <span className={styles.feedTotal}>{r.total}{r.what && <small> {r.what}</small>}</span>}
          </li>
        );
      })}
    </ul>
  );
}
