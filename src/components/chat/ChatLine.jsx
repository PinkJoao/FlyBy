// =============================================================================
// ChatLine: uma linha da mesa, uma mensagem, uma imagem, uma rolagem ou uma notícia
// =============================================================================
// O QUE FAZ
//   Desenha o que não é da própria ficha na lista do chat (engine/chat): quem fez, com o rosto, e o quê. A imagem abre em tela cheia.
//
// FUNÇÕES
//   ChatLine({ line, notes, look, onPicture }): `look(name)` dá o retrato de alguém ({ art, side }) ou null; `notes`, o que a rolagem fez.
//   TurnTitle({ title, undone }): de quem é a vez, entre os cartões.
//   Por dentro: Who({ line, look }): o rosto; timeOf(at): a hora.
//
// DECISÕES E ARMADILHAS
//   - Nenhum botão de próximo passo aqui: ele fica no cartão de quem rolou.
// -----------------------------------------------------------------------------

import { isTalk } from '../../engine/chat';
import Tag from '../common/Tag';
import Token from '../common/Token';
import styles from './Chat.module.css';

const timeOf = (at) => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

/** Quem fez. */
function Who({ line, look }) {
  const face = look(line.mine ? 'You' : line.who);
  return face ? <Token art={face.art} side={face.side} size={26} /> : <span className={styles.dm} aria-hidden="true">{line.who === 'The DM' || line.dm ? 'DM' : (line.who || 'You').slice(0, 1)}</span>;
}

export function TurnTitle({ title, undone = false }) {
  return <li className={`${styles.turn} ${undone ? styles.undone : ''}`}>{title}{undone ? ' (undone)' : ''}</li>;
}

export default function ChatLine({ line, notes = [], look, onPicture }) {
  const name = line.mine ? 'You' : line.who;
  if (isTalk(line)) {
    return (
      <li className={`${styles.say} ${line.mine ? styles.mine : ''}`} data-motion-key={line.id}>
        <Who line={line} look={look} />
        <div className={styles.saidBody}>
          <span className={styles.saidBy}><b>{name}</b><small>{timeOf(line.at)}</small></span>
          {line.say && <p className={styles.said}>{line.say}</p>}
          {line.pic && (
            <button type="button" className={styles.pic} onClick={() => onPicture(line)} aria-label={`Open the picture${line.name ? `: ${line.name}` : ''}`}>
              <img src={line.pic} alt={line.name || `From ${name}`} loading="lazy" decoding="async" />
              {line.name && <span className={styles.picName}>{line.name}</span>}
            </button>
          )}
        </div>
      </li>
    );
  }
  if (line.text) {
    return (
      <li className={styles.news} data-motion-key={line.id}>
        <Who line={line} look={look} />
        <span><b>{name}</b> {line.text}</span>
      </li>
    );
  }
  return (
    <li className={styles.roll} data-motion-key={line.id}>
      <Who line={line} look={look} />
      <span className={styles.rollText}><b>{name}</b> {line.label}</span>
      <span className={styles.rollTotal}>{line.total}{line.what && <small> {line.what}</small>}</span>
      {(line.mark || line.was != null || notes.length > 0) && (
        <span className={styles.rollNotes}>
          {line.mark && <Tag tone={line.mark === 'critical' ? 'success' : 'danger'}>{line.mark === 'critical' ? 'Critical' : 'Natural 1'}</Tag>}
          {line.was != null && <Tag tone="warning">Changed</Tag>}
          {line.was != null && line.was !== line.total && <span>Rolled {line.was}</span>}
          {notes.map((n) => <span key={n}>{n}</span>)}
        </span>
      )}
    </li>
  );
}
