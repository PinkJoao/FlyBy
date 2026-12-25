// =============================================================================
// CampaignStrip: o "Join" da campanha no topo da ficha
// =============================================================================
// O QUE FAZ
//   Se o mestre de uma campanha deste personagem está com a sessão aberta, a ficha mostra uma faixa com o Join: um toque e ele
//   entra, sem QR e sem novo aceite (DDL-0455). Daí em diante quem fala é a GuestStrip.
//
// FUNÇÕES
//   CampaignStrip({ character }): a faixa de cada campanha aberta; nada sem campanha, sem sessão aberta ou já numa.
//
// DECISÕES E ARMADILHAS
//   - Quem olha se a sessão está aberta é o useOpenOnes, que o cartão da lista de personagens também usa (DDL-0474).
//   - Sem internet, nada aparece: a ficha funciona igual.
// -----------------------------------------------------------------------------

import useOpenOnes from '../../hooks/useOpenOnes';
import { useCards } from '../../store/campaignKeys';
import useSessionStore, { joinSession } from '../../store/sessionStore';
import Button from '../common/Button';
import styles from './Session.module.css';

export default function CampaignStrip({ character }) {
  const cards = useCards(character.id);
  const busy = useSessionStore((s) => !!s.host || s.guest?.characterId === character.id);
  const open = useOpenOnes(cards, busy);
  return cards.filter((c) => open.includes(c.secret)).map((c) => (
    <section key={c.secret} className={styles.strip} aria-label={`Session of ${c.name}`}>
      <div className={styles.stripRow}>
        <span className={styles.stripText} role="status">
          <span className={`${styles.dot} ${styles.on}`} aria-hidden="true" />
          <span>The session of {c.name} is on.</span>
        </span>
        <Button size="sm" variant="primary" onClick={() => joinSession(character, c.secret)}>Join</Button>
      </div>
    </section>
  ));
}
