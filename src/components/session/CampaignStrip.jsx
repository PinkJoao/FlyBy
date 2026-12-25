// =============================================================================
// CampaignStrip: o "Join" da campanha no topo da ficha
// =============================================================================
// O QUE FAZ
//   Se o mestre de uma campanha deste personagem está com a sessão aberta, a ficha mostra uma faixa com o Join: um toque e ele
//   entra, sem QR e sem novo aceite (DDL-0455). Daí em diante quem fala é a GuestStrip.
//
// FUNÇÕES
//   CampaignStrip({ character }): a faixa de cada campanha aberta; nada sem campanha, sem sessão aberta ou já numa.
//   useOpenOnes(cards, off): as chaves das campanhas com a sessão aberta agora.
//
// DECISÕES E ARMADILHAS
//   - Olha ao abrir a ficha, a cada 30 s e quando a página volta à frente; escondida, não olha. Só para personagens com campanha.
//   - Sem internet, nada aparece: a ficha funciona igual.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { isOpen } from '../../session/guest';
import { mailboxBase } from '../../session/mailbox';
import { useCards } from '../../store/campaignKeys';
import useSessionStore, { joinSession } from '../../store/sessionStore';
import Button from '../common/Button';
import styles from './Session.module.css';

const LOOK_MS = 30000;
const NONE = [];

/** As campanhas com a sessão aberta agora. */
function useOpenOnes(cards, off) {
  const [open, setOpen] = useState(NONE);
  useEffect(() => {
    const base = mailboxBase();
    if (off || !base || !cards.length) return undefined;
    let live = true;
    const look = async () => {
      if (document.hidden) return;
      const found = await Promise.all(cards.map((c) => isOpen({ base, secret: c.secret, pass: c.pass }).catch(() => false)));
      if (live) setOpen(cards.filter((_, i) => found[i]).map((c) => c.secret));
    };
    look();
    const timer = setInterval(look, LOOK_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [cards, off]);
  return off ? NONE : open;
}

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
