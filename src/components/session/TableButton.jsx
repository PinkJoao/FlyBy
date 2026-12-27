// =============================================================================
// TableButton: o botão da mesa, no topo de toda tela do mestre
// =============================================================================
// O QUE FAZ
//   Ao lado do menu, o desenho do QR: um toque abre a janela da mesa (TablePanel). Com a sessão aberta fica verde e diz quantos do
//   grupo estão ligados.
//
// FUNÇÕES
//   TableButton({ campaignId }): o botão.
//
// DECISÕES E ARMADILHAS
//   - Está sempre ali, com ou sem sessão: o lugar não muda de um dia para o outro.
// -----------------------------------------------------------------------------

import useAdventureStore from '../../store/adventureStore';
import useSessionStore from '../../store/sessionStore';
import { TUT } from '../../tutorial/anchors';
import useTour from '../../hooks/useTour';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { openTable } from './tableDialog';
import styles from './TableButton.module.css';

export default function TableButton({ campaignId }) {
  const size = useAdventureStore((s) => s.campaigns.find((c) => c.id === campaignId)?.party.length ?? 0);
  const on = useSessionStore((s) => (s.host && s.host.campaignId === campaignId ? Object.values(s.host.seats).filter((x) => x.state === 'connected').length : null));
  const asks = useSessionStore((s) => (s.host && s.host.campaignId === campaignId ? s.host.asks.length : 0));
  const live = on != null;
  useTour('session-host', on > 0);
  const label = live ? `Table: ${on} of ${Math.max(size, on)} connected` : 'Table and QR code';
  return (
    <Button icon className={live ? `${styles.button} ${styles.live}` : styles.button} onClick={() => openTable(campaignId)} title={label} aria-label={label} data-tour={TUT.TABLE}>
      <Icon name="qr" />
      {live && <span className={styles.count}>{`${on}/${Math.max(size, on)}`}</span>}
      {asks > 0 && <span className={`${styles.asks} motion-pop`} aria-hidden="true">{asks}</span>}
    </Button>
  );
}
