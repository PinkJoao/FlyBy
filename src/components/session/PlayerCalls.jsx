// =============================================================================
// PlayerCalls: o que o mestre pede ao jogador, por cima de qualquer página
// =============================================================================
// O QUE FAZ
//   O cartão "Roll initiative" quando o mestre chama o combate. O botão abre a ficha em jogo, e ela faz a rolagem.
//
// FUNÇÕES
//   PlayerCalls(): os cartões, ou nada.
//
// DECISÕES E ARMADILHAS
//   - A rolagem é da ficha (os bônus, os efeitos, o dado na tela): aqui só se deixa o recado em `todo`, que o Play lê.
//   - Some enquanto uma janela está aberta: a da própria rolagem ficaria por baixo dele.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import useDialogStore from '../../store/dialogStore';
import useSessionStore, { setTodo } from '../../store/sessionStore';
import Button from '../common/Button';
import styles from './Session.module.css';

export default function PlayerCalls() {
  const navigate = useNavigate();
  const id = useSessionStore((s) => s.guest?.characterId);
  const calling = useSessionStore((s) => !!s.guest?.table?.call && !s.guest.answered);
  const busy = useDialogStore((s) => s.dialogs.length > 0);
  if (!calling || busy) return null;
  const roll = () => {
    setTodo('initiative');
    navigate(`/play/${id}`);
  };
  return (
    <section className={`${styles.ask} motion-rise`} role="alert" aria-label="The DM calls for initiative">
      <div className={styles.askText}>
        <strong className={styles.askName}>Roll for initiative</strong>
        <span className={styles.meta}>The DM is starting a combat. The total goes straight to the order.</span>
      </div>
      <div className={styles.askActions}>
        <Button variant="primary" onClick={roll}>Roll initiative</Button>
      </div>
    </section>
  );
}
