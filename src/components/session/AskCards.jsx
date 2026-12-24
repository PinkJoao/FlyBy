// =============================================================================
// AskCards: quem está pedindo para entrar, com Accept e Refuse
// =============================================================================
// O QUE FAZ
//   Um card por pedido: o nome do personagem, o nível e a classe, e se ele já é alguém do grupo da aventura.
//
// FUNÇÕES
//   AskCards(): os pedidos da sessão aberta neste aparelho; nada sem pedidos. reply(e, act): a resposta a um deles.
//
// DECISÕES E ARMADILHAS
//   - O card diz com quem do grupo o personagem casa ANTES do Accept: aceitar põe os PV dele na linha daquele jogador.
//   - O card some com o botão que tinha o foco: antes, ele volta à janela do convite, senão o Esc não a fecha mais.
// -----------------------------------------------------------------------------

import { describeHello, matchPlayer } from '../../engine/session';
import useAdventureStore from '../../store/adventureStore';
import useSessionStore, { acceptAsk, refuseAsk } from '../../store/sessionStore';
import { sessionProblem } from '../../problems';
import Button from '../common/Button';
import { problem } from '../common/dialog';
import styles from './Session.module.css';

export default function AskCards() {
  const reply = (e, act) => {
    e.currentTarget.closest('[role="dialog"]')?.focus();
    act()?.catch((err) => problem(sessionProblem(err)));
  };
  const host = useSessionStore((s) => s.host);
  const party = useAdventureStore((s) => s.adventures.find((a) => a.id === host?.adventureId)?.party) ?? [];
  if (!host?.asks.length) return null;
  return host.asks.map(({ id, hello }) => {
    const known = matchPlayer(party, hello);
    return (
      <section key={id} className={`${styles.ask} motion-rise`} role="alert" aria-label={`${hello.name} wants to join`}>
        <div className={styles.askText}>
          <strong className={styles.askName}>{hello.name} wants to join</strong>
          <span className={styles.meta}>
            {describeHello(hello)}. {known ? `Matches ${known.name || 'an unnamed player'} in your party.` : 'Not in your party yet: accepting adds them.'}
          </span>
        </div>
        <div className={styles.askActions}>
          <Button onClick={(e) => reply(e, () => refuseAsk(id))}>Refuse</Button>
          <Button variant="primary" onClick={(e) => reply(e, () => acceptAsk(id))}>Accept</Button>
        </div>
      </section>
    );
  });
}
