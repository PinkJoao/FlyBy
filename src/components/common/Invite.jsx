// =============================================================================
// Invite: o convite de uma aba ainda vazia (DDL-0486)
// =============================================================================
// O QUE FAZ
//   O desenho do assunto, uma frase que diz o que aquilo dá ao personagem e os botões: escolher, ou deixar a sorte escolher.
//
// FUNÇÕES
//   Invite(props): `icon`, `text`, `label` (o botão de escolher), `onChoose`, `onRandom` e `onCancel` (opcional).
// -----------------------------------------------------------------------------

import Button from './Button';
import Icon from './Icon';
import styles from './Invite.module.css';

/** O convite de uma aba vazia. */
export default function Invite({ icon, text, label, onChoose, onRandom, onCancel }) {
  return (
    <div className={styles.invite}>
      <span className={styles.icon} aria-hidden="true"><Icon name={icon} /></span>
      <p>{text}</p>
      <div className={styles.acts}>
        <Button variant="primary" onPage onClick={onChoose}>{label}</Button>
        <Button onPage onClick={onRandom}><Icon name="dice" /> Surprise me</Button>
        {onCancel && <Button onPage onClick={onCancel}>Cancel</Button>}
      </div>
    </div>
  );
}
