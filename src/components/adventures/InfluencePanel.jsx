// =============================================================================
// InfluencePanel: a ação Influence do XPHB sobre uma pessoa da cena (DDL-0398)
// =============================================================================
// O QUE FAZ
//   O painel que o "Influence" do cartão da aba Scene abre: quem tenta (um jogador do grupo), a abordagem (a tabela
//   Influence Checks do XPHB, com o que cada uma é), a CD (a padrão do bloco, que o mestre muda), o lembrete da vantagem
//   ou desvantagem pela atitude, as abordagens que já falharam, e o total que o jogador diz. Fecha com
//   `{ player, skill, dc, total, success }`, e quem chamou grava o influenceEvent.
//
// FUNÇÕES
//   InfluencePanel({ group, attitude, players, dc, failed }): o painel.
//
// DECISÕES E ARMADILHAS
//   - O jogador rola do lado dele (DDL-0364): o app não rola nada aqui. Com o total, o botão certo vem como principal
//     (o total contra a CD); sem ele, o mestre toca o que aconteceu.
//   - Numa sessão, a janela pede a rolagem à ficha de quem tenta, já com a vantagem ou desvantagem (DDL-0448).
//   - Uma abordagem que falhou continua escolhível, com o aviso das 24 horas: o XPHB deixa o tempo com o mestre.
//   - Sem jogador no grupo, a escolha de quem some e o card sai só com "Influence <nome>".
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import ChoiceChips from '../common/ChoiceChips';
import PanelFoot from '../common/PanelFoot';
import { useDialogClose } from '../common/dialogContext';
import useAskedChecks from '../../hooks/useAskedChecks';
import AskRoll from '../session/AskRoll';
import AmountStepper from '../play/AmountStepper';
import { INFLUENCE_CHECKS, influenceMode } from '../../engine/sceneState';
import panel from '../play/PlayPanels.module.css';

const MODE_NOTE = {
  advantage: 'is Friendly: the player rolls with advantage.',
  disadvantage: 'is Hostile: the player rolls with disadvantage.',
};

/**
 * O painel da Influence.
 * @param {{ group: object, attitude: string, players: object[], dc: number, failed: string[] }} props
 */
export default function InfluencePanel({ group, attitude, players, dc: defaultDc, failed }) {
  const close = useDialogClose();
  const [player, setPlayer] = useState(players[0]?.name ?? '');
  const [skill, setSkill] = useState(INFLUENCE_CHECKS[0].skill);
  const [dc, setDc] = useState(String(defaultDc));
  const [typed, setTyped] = useState(null);
  const mode = influenceMode(attitude);
  const asked = useAskedChecks(players, skill);
  const who = players.find((p) => p.name === player) ?? null;
  const heard = asked.stateOf(who);
  const total = typed ?? (Number.isFinite(heard) ? String(heard) : '');
  const dcValue = Math.trunc(Number(dc) || 0);
  const said = String(total).trim() === '' ? null : Math.trunc(Number(total) || 0);
  const passes = said == null ? null : said >= dcValue;
  const finish = (success) => close({ player, skill, dc: dcValue, total: said, success });
  return (
    <div className={panel.form}>
      <p className={panel.note}>
        Only when {group.name} is hesitant: if the request suits them they just do it, and if it is repugnant to them they refuse,
        with no roll.
      </p>
      {players.length > 0 && (
        <div className={panel.field}>
          <span className={panel.label}>Who tries</span>
          <ChoiceChips options={players.map((p) => ({ value: p.name, label: p.name }))} value={player} onChange={setPlayer} clearable={false} ariaLabel="Who tries" />
        </div>
      )}
      <div className={panel.field}>
        <span className={panel.label}>How</span>
        <ChoiceChips options={INFLUENCE_CHECKS.map((c) => ({ value: c.skill, label: c.skill, title: c.what }))} value={skill} onChange={setSkill} clearable={false} ariaLabel="How they try" />
        <span className={panel.note}>
          {INFLUENCE_CHECKS.find((c) => c.skill === skill)?.what}.
          {failed.includes(skill) ? ` This already failed here: the rules say to wait 24 hours before trying this way again.` : ''}
        </span>
      </div>
      <div className={panel.field}>
        <span className={panel.label}>DC</span>
        <AmountStepper value={dc} onChange={setDc} label="Influence DC" autoFocus={false} />
        <span className={panel.note}>15 or the Intelligence of {group.name}, whichever is higher.{mode ? ` ${group.name} ${MODE_NOTE[mode]}` : ''}</span>
      </div>
      <div className={panel.field}>
        <span className={panel.label}>The player's total (optional)</span>
        <AmountStepper value={total} onChange={setTyped} label="Influence total" min={null} autoFocus={false} />
        {passes != null && <span className={panel.note}>{`${said} vs DC ${dcValue}: ${passes ? 'success' : 'failure'}.`}</span>}
        {asked.canAsk(who) && <AskRoll name={player} state={heard} onAsk={() => { setTyped(null); asked.ask([who], mode ?? 'normal'); }} />}
      </div>
      <PanelFoot>
        <Button variant={passes === false ? 'primary' : 'default'} onClick={() => finish(false)}>Failed</Button>
        <Button variant={passes === false ? 'default' : 'primary'} onClick={() => finish(true)}>Succeeded</Button>
      </PanelFoot>
    </div>
  );
}
