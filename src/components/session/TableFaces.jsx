// =============================================================================
// TableFaces: quem é da mesa, quem entrou e quem falta
// =============================================================================
// O QUE FAZ
//   Os rostos do grupo de uma campanha lado a lado. Com a sessão aberta, quem está ligado fica aceso, com "In"; quem caiu, "Away"; e quem
//   falta, apagado, com "Missing". Quem foi aceito e não se achou com este aparelho, "No link", com o que tentar embaixo.
//
// FUNÇÕES
//   TableFaces({ campaignId }): os rostos, ou nada sem grupo.
// -----------------------------------------------------------------------------

import useAdventureStore from '../../store/adventureStore';
import useSessionStore from '../../store/sessionStore';
import Token from '../common/Token';
import { reachAdvice } from './guestStatus';
import styles from './Session.module.css';

const NONE = [];

export default function TableFaces({ campaignId }) {
  const party = useAdventureStore((s) => s.campaigns.find((c) => c.id === campaignId)?.party) ?? NONE;
  const seats = useSessionStore((s) => (s.host && s.host.campaignId === campaignId ? s.host.seats : null));
  if (!party.length) return null;
  const stateOf = (p) => ({ connected: 'In', lost: 'Away', linking: 'Joining', failed: 'No link' })[seats?.[p.characterId]?.state] ?? 'Missing';
  const stuck = party.filter((p) => seats?.[p.characterId]?.state === 'failed');
  return (
    <>
    <ul className={styles.faces} aria-label="Players">
      {party.map((p) => {
        const state = seats && stateOf(p);
        return (
          <li key={p.id} className={state && state !== 'In' ? `${styles.face} ${styles.dim}` : styles.face}>
            <Token art={{ src: p.img, icon: 'portrait' }} size={44} side={state === 'In' ? 'ally' : null} />
            <span className={styles.faceName}>{p.name || 'Unnamed'}</span>
            <span className={styles.meta}>{state ?? `Level ${p.level}`}</span>
          </li>
        );
      })}
    </ul>
    {stuck.map((p) => <p key={p.id} className={styles.problem} role="status">{p.name || 'Unnamed'} did not connect. {reachAdvice(seats[p.characterId].reach, p.name || 'the player')}</p>)}
    </>
  );
}
