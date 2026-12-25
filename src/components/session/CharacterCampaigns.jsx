// =============================================================================
// CharacterCampaigns: as campanhas de um personagem
// =============================================================================
// O QUE FAZ
//   A janela "Campaigns" do menu da ficha: cada campanha em que ele está, com entrar e sair dela (DDL-0455).
//
// FUNÇÕES
//   CharacterCampaigns({ character, named = false }): a lista. Por dentro: join(card), leave(card).
//
// DECISÕES E ARMADILHAS
//   - Entrar com o mestre fora fica esperando: a faixa da ficha diz isso, e ele entra sozinho quando a sessão abre.
//   - Sair apaga só o que está neste aparelho; na lista do mestre o nome fica até ele tirar.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import { dropCard, useCards } from '../../store/campaignKeys';
import useSessionStore, { joinSession, leaveSession } from '../../store/sessionStore';
import Button from '../common/Button';
import { closeAll, confirm } from '../common/dialog';
import styles from './Session.module.css';

export default function CharacterCampaigns({ character, named = false }) {
  const navigate = useNavigate();
  const cards = useCards(character.id);
  const inside = useSessionStore((s) => (s.guest?.characterId === character.id ? s.guest.adventure : null));

  const join = (card) => {
    closeAll();
    navigate(`/play/${character.id}`);
    joinSession(character, card.secret);
  };
  const leave = async (card) => {
    const ok = await confirm({ title: `Leave ${card.name}?`, message: 'This device forgets the campaign. To come back, scan the QR code and the DM accepts you again.', confirmLabel: 'Leave', danger: true });
    if (!ok) return;
    if (inside === card.name) leaveSession();
    dropCard(character.id, card.secret);
  };

  return (
    <div className={styles.panel}>
      {!cards.length && <p>No campaigns.</p>}
      {cards.map((c) => (
        <section key={c.secret} className={styles.session}>
          <div className={styles.askText}>
            <strong className={styles.askName}>{c.name}</strong>
            {(named || inside === c.name) && <span className={styles.meta}>{[named && (character.meta.name || 'Unnamed'), inside === c.name && 'In session'].filter(Boolean).join(' · ')}</span>}
          </div>
          <div className={styles.askActions}>
            {inside !== c.name && <Button size="sm" variant="primary" onClick={() => join(c)}>Join</Button>}
            <Button size="sm" onClick={() => leave(c)}>Leave campaign</Button>
          </div>
        </section>
      ))}
    </div>
  );
}
