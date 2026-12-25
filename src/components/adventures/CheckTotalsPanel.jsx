// =============================================================================
// CheckTotalsPanel: um teste em grupo da cena, os totais ditos contra a CD (DDL-0399, DDL-0400)
// =============================================================================
// O QUE FAZ
//   O painel que o "Roll for it" de um segredo e o "Spot" e o "Disarm" de uma armadilha abrem na aba Scene: a perícia e a
//   CD, uma nota (a passiva que basta, quem tenta), e o total que cada jogador diz, comparado na hora com a CD. Fecha com
//   `{ outcome: 'pass'|'fail', by, checks }`: o botão de passar grava por quem passou (o grupo, sem total dito), o de
//   falhar grava o card de quem tentou sem mudar nada.
//
// FUNÇÕES
//   CheckTotalsPanel({ skill, dc, players, note, words, labels }): o painel (`words` o que se diz de quem passou e de
//     quem não, "found it" e "missed it"; `labels` os dois botões, "Found" e "Missed").
//   Por dentro: totalOf(player): o total de um. askFor(players): pede a rolagem às fichas ligadas.
//
// DECISÕES E ARMADILHAS
//   - Era o SecretPanel (DDL-0399); virou comum quando as armadilhas pediram o mesmo gesto (DDL-0400).
//   - O jogador rola do lado dele (DDL-0364), como na Influence: o app não rola nada. Com totais, o botão certo vem como
//     principal; o mestre ainda pode tocar o outro (achou por outro caminho, a passiva de alguém).
//   - Numa sessão, a janela pede a rolagem à ficha e o total entra sozinho (DDL-0448); digitar por cima continua valendo.
//   - Um total vazio não conta: quem não rolou não entra no card.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import { useDialogClose } from '../common/dialogContext';
import useAskedChecks from '../../hooks/useAskedChecks';
import AskRoll from '../session/AskRoll';
import AmountStepper from '../play/AmountStepper';
import panel from '../play/PlayPanels.module.css';

/**
 * Um teste em grupo com os totais ditos.
 * @param {{ skill: string, dc: number, players: { name: string }[], note?: string, words?: string[], labels?: string[] }} props
 */
export default function CheckTotalsPanel({ skill, dc, players, note = '', words = ['found it', 'missed it'], labels = ['Found', 'Missed'] }) {
  const close = useDialogClose();
  const [typed, setTyped] = useState({});
  const asked = useAskedChecks(players, skill);
  const linked = players.filter(asked.canAsk);
  /** O total de um jogador: o digitado vale mais que o que a ficha mandou. */
  const totalOf = (p) => {
    const heard = asked.stateOf(p);
    return typed[p.name] ?? (Number.isFinite(heard) ? String(heard) : '');
  };
  const askFor = (list) => {
    setTyped((t) => Object.fromEntries(Object.entries(t).filter(([name]) => !list.some((p) => p.name === name))));
    asked.ask(list);
  };
  const checks = players
    .filter((p) => String(totalOf(p)).trim() !== '')
    .map((p) => ({ player: p.name, total: Math.trunc(Number(totalOf(p)) || 0) }));
  const by = checks.filter((c) => c.total >= dc).map((c) => c.player);
  const failed = checks.length > 0 && by.length === 0;
  return (
    <div className={panel.form}>
      <p className={panel.note}>{`Each player who tries rolls ${skill} and says the total.${note ? ` ${note}` : ''}`}</p>
      {linked.length > 1 && <Button onClick={() => askFor(linked)}>Ask everyone to roll</Button>}
      {players.map((p) => {
        const said = checks.find((c) => c.player === p.name)?.total ?? null;
        return (
          <div className={panel.field} key={p.name}>
            <span className={panel.label}>{p.name}</span>
            <AmountStepper
              value={totalOf(p)}
              onChange={(v) => setTyped((t) => ({ ...t, [p.name]: v }))}
              label={`${p.name}: ${skill} total`}
              min={null}
              autoFocus={false}
            />
            {said != null && <span className={panel.note}>{`${said} vs DC ${dc}: ${said >= dc ? words[0] : words[1]}.`}</span>}
            {asked.canAsk(p) && <AskRoll name={p.name} state={asked.stateOf(p)} onAsk={() => askFor([p])} />}
          </div>
        );
      })}
      <PanelFoot>
        <Button variant={failed ? 'primary' : 'default'} onClick={() => close({ outcome: 'fail', by: [], checks })}>{labels[1]}</Button>
        <Button variant={failed ? 'default' : 'primary'} onClick={() => close({ outcome: 'pass', by, checks })}>{labels[0]}</Button>
      </PanelFoot>
    </div>
  );
}
