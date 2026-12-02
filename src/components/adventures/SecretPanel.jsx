// =============================================================================
// SecretPanel: o teste de um segredo da cena (DDL-0399)
// =============================================================================
// O QUE FAZ
//   O painel que o "Roll for it" de um segredo abre na aba Scene: a perícia e a CD, o lembrete da passiva quando ela
//   basta, e o total que cada jogador diz, comparado na hora com a CD. Fecha com `{ outcome, by, checks }`: "Found" grava
//   achado por quem passou (o grupo, sem total dito), "Missed" grava o card de quem tentou sem mudar nada.
//
// FUNÇÕES
//   SecretPanel({ secret, players }): o painel.
//
// DECISÕES E ARMADILHAS
//   - O jogador rola do lado dele (DDL-0364), como na Influence: o app não rola nada. Com totais, o botão certo vem como
//     principal; o mestre ainda pode tocar o outro (achou por outro caminho, a passiva de alguém).
//   - Um total vazio não conta: quem não rolou não entra no card.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import { useDialogClose } from '../common/dialogContext';
import AmountStepper from '../play/AmountStepper';
import panel from '../play/PlayPanels.module.css';

/**
 * O teste de um segredo.
 * @param {{ secret: object, players: { name: string }[] }} props
 */
export default function SecretPanel({ secret, players }) {
  const close = useDialogClose();
  const [totals, setTotals] = useState({});
  const checks = players
    .filter((p) => String(totals[p.name] ?? '').trim() !== '')
    .map((p) => ({ player: p.name, total: Math.trunc(Number(totals[p.name]) || 0) }));
  const by = checks.filter((c) => c.total >= secret.dc).map((c) => c.player);
  const missed = checks.length > 0 && by.length === 0;
  return (
    <div className={panel.form}>
      <p className={panel.note}>
        {`Each player who looks rolls ${secret.skill} and says the total.`}
        {secret.passive ? ` Anyone whose passive ${secret.skill} is ${secret.dc} or higher notices it without rolling.` : ''}
      </p>
      {players.map((p) => {
        const said = String(totals[p.name] ?? '').trim() === '' ? null : Math.trunc(Number(totals[p.name]) || 0);
        return (
          <div className={panel.field} key={p.name}>
            <span className={panel.label}>{p.name}</span>
            <AmountStepper
              value={totals[p.name] ?? ''}
              onChange={(v) => setTotals((t) => ({ ...t, [p.name]: v }))}
              label={`${p.name}: ${secret.skill} total`}
              min={null}
              autoFocus={false}
            />
            {said != null && <span className={panel.note}>{`${said} vs DC ${secret.dc}: ${said >= secret.dc ? 'found it' : 'missed it'}.`}</span>}
          </div>
        );
      })}
      <PanelFoot>
        <Button variant={missed ? 'primary' : 'default'} onClick={() => close({ outcome: 'missed', by: [], checks })}>Missed</Button>
        <Button variant={missed ? 'default' : 'primary'} onClick={() => close({ outcome: 'found', by, checks })}>Found</Button>
      </PanelFoot>
    </div>
  );
}
