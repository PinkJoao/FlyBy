// =============================================================================
// sceneDialogs: abre os painéis da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   Os atalhos que a cena e a ficha da criatura chamam para os ScenePanels, cada um num diálogo do
//   app, como o playDialogs do jogador. Cada um resolve com o que o painel devolveu, ou null.
//
// FUNÇÕES
//   openPanel(title, content): abre um painel num diálogo.
//   askStartCombat(props), askPlayer(props), askApply(props): os três painéis.
//   askCastWait({ title, calls }): a magia de um monstro, à espera de quem pode pará-la (session/CastWait).
//   askTurn({ title, rows, slotLabel, used, markable }): a lista de um gasto do turno do monstro (TurnPickPanel).
//   askTargets({ title, note, aim }): em quem uma ação de monstro pega (AimPanel).
//   showStatBlock(raw): o bloco inteiro, como no livro, na janela de prévia.
//   askSave({ name }): a salvaguarda pedida a um jogador ligado (session/SendPanels).
//   askPlayerAction(props): a janela por etapas de uma ação do jogador (PlayerActionPanel), com o gasto no título.
//   showCombatSummary(summary, { treasure }): o resumo do fim na janela de prévia, com "Treasure" só quando a cena tem tesouro; resolve 'treasure' ou 'done'.
//   askInfluence(props): a ação Influence sobre uma pessoa da cena (InfluencePanel).
//   askTableCheck({ players, vitalsOf }): um teste pedido à mesa (TableCheckPanel).
//   askSecret(props): o teste de um segredo da cena, os totais ditos contra a CD (CheckTotalsPanel).
//   askPassTime({ state, groups }): o tempo que passa (PassTimePanel). showPassed(event): o que o tempo fez, no celular. askFall(name): de quantos pés.
//   askObject(): um objeto que se pode quebrar (ObjectPanel).
//   askHazardCheck(props): notar ou desarmar uma armadilha, os totais ditos contra a CD (CheckTotalsPanel).
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte por causa do react-refresh (um arquivo de componentes não exporta funções).
// -----------------------------------------------------------------------------

import CastWait from '../session/CastWait';
import { SavePanel } from '../session/SendPanels';
import useDialogStore from '../../store/dialogStore';
import { openPanel } from '../common/numberDialog';
import TurnPickPanel from './TurnPickPanel';
import EntryContent from '../common/EntryContent';
import { statBlockEntries } from '../../selector/entities/creature';
import { AimPanel, ApplyPanel, CombatSummaryPanel, PlayerPanel, StartCombatPanel } from './ScenePanels';
import PlayerActionPanel from './PlayerActionPanel';
import CheckTotalsPanel from './CheckTotalsPanel';
import ObjectPanel from './ObjectPanel';
import InfluencePanel from './InfluencePanel';
import TableCheckPanel from './TableCheckPanel';
import { FallPanel, PassTimePanel, PassTimeResult } from './PassTimePanel';
import { passiveNote } from '../../engine/timely';
import { ECONOMY_NAME } from './composerDraft';

/** A iniciativa dos jogadores antes do combate. */
export function askStartCombat(props) {
  return openPanel('Roll initiative', <StartCombatPanel {...props} />);
}

/** A magia de um monstro, à espera de quem pode pará-la; resolve 'go', { item, skip } ou null. */
export function askCastWait({ title, ...props }) {
  return openPanel(title, <CastWait {...props} />);
}

/** O painel curto de um jogador. */
export function askPlayer({ name, ...props }) {
  return openPanel(name, <PlayerPanel name={name} {...props} />);
}

/** A janela por etapas de uma ação do jogador; resolve { log }, { pick, scope, heading, draft } ou null. */
export function askPlayerAction({ player, economy, ...props }) {
  return openPanel(props.draft?.title ?? `${player.name}: ${ECONOMY_NAME[economy] ?? 'Action'}`, <PlayerActionPanel player={player} economy={economy} {...props} />);
}

/** A Influence sobre uma pessoa da cena; resolve { player, skill, dc, total, success } ou null. */
export function askInfluence({ group, ...props }) {
  return openPanel(`Influence ${group.name}`, <InfluencePanel group={group} {...props} />);
}

/** Um teste pedido à mesa; resolve { skill, dc, checks } ou null. */
export function askTableCheck({ players, vitalsOf }) {
  return openPanel(players.length === 1 ? `Ask ${players[0].name} for a check` : 'Ask for a check', <TableCheckPanel players={players} vitalsOf={vitalsOf} />);
}

/** O teste de um segredo; resolve { outcome: 'found'|'missed', by, checks } ou null. */
export async function askSecret({ secret, players, vitalsOf }) {
  const note = secret.passive ? `Anyone whose passive ${secret.skill} is ${secret.dc} or higher notices it without rolling. ${passiveNote(players, vitalsOf, secret.skill, secret.dc)}`.trim() : '';
  const r = await openPanel(`${secret.skill} DC ${secret.dc}`, <CheckTotalsPanel skill={secret.skill} dc={secret.dc} players={players} note={note} />);
  return r && { ...r, outcome: r.outcome === 'pass' ? 'found' : 'missed' };
}

/** Notar (`what` 'spot') ou desarmar ('disarm') uma armadilha; resolve { outcome: 'pass'|'fail', by, checks } ou null. */
export function askHazardCheck({ hazard, what, players, vitalsOf }) {
  const rule = what === 'spot' ? hazard.spot : hazard.disarm;
  const spot = what === 'spot';
  return openPanel(`${spot ? 'Spot' : 'Disarm'} ${hazard.name}`, (
    <CheckTotalsPanel
      skill={rule.skill}
      dc={rule.dc}
      players={players}
      note={spot ? `A passive score that meets the DC spots it too. ${passiveNote(players, vitalsOf, rule.skill, rule.dc)}`.trim() : 'Usually only one of them tries.'}
      words={spot ? ['spotted it', 'missed it'] : ['disarmed it', 'failed']}
      labels={spot ? ['Spotted', 'Missed'] : ['Disarmed', 'Failed']}
    />
  ));
}

/** A salvaguarda de um jogador, ligado ou não; resolve { ability, dc, onSave, amount, type } ou null. */
export function askSave({ name, linked = true, ability }) {
  return openPanel(`Ask ${name} for a save`, <SavePanel linked={linked} ability={ability} />);
}

/** O "Apply to" de um dano. */
export function askApply({ title = 'Apply to', ...props }) {
  return openPanel(title, <ApplyPanel {...props} />);
}


/** Quanto tempo passa, e quem sofre com isso; ou null. */
export function askPassTime(props) {
  return openPanel('Let time pass', <PassTimePanel {...props} />, 480);
}

/** O que o tempo fez. */
export function showPassed(event) {
  return useDialogStore.getState().open({ variant: 'preview', kicker: 'Time', title: event.label, message: <PassTimeResult lines={event.payload.lines} />, dismissable: true, showClose: true, actions: [{ label: 'Done', value: true, tone: 'primary' }], maxWidth: 480 });
}

/** De quantos pés alguém caiu; 0 no chão, ou null. */
export function askFall(name) {
  return openPanel(`${name}: a fall`, <FallPanel name={name} />);
}

/** Um objeto que se pode quebrar; resolve com o bloco, ou null. */
export function askObject() {
  return openPanel('An object to break', <ObjectPanel />, 480);
}

/** O bloco inteiro, como no livro. */
export function showStatBlock(raw) {
  return useDialogStore.getState().open({
    variant: 'preview',
    kicker: 'Stat block',
    source: raw.source,
    title: raw.name,
    message: <EntryContent entries={statBlockEntries(raw, { vitals: true })} />,
    dismissable: true,
    showClose: true,
    maxWidth: 620,
  });
}

/** O que um gasto do turno do monstro pode fazer; resolve com a linha, 'mark' ou null. */
export function askTurn({ title, ...props }) {
  return openPanel(title, <TurnPickPanel {...props} />, 680);
}

/** Em quem uma ação pega; resolve com as chaves, ou null. */
export function askTargets({ title, ...props }) {
  return openPanel(title, <AimPanel {...props} />);
}

/** O resumo do fim do combate; resolve 'treasure' (abrir a aba Treasure) ou 'done'. */
export function showCombatSummary(summary, { treasure = true } = {}) {
  return useDialogStore.getState().open({
    variant: 'preview',
    kicker: 'Combat',
    title: 'Combat ends',
    message: <CombatSummaryPanel summary={summary} />,
    dismissable: true,
    showClose: true,
    dismissValue: 'done',
    actions: [...(treasure ? [{ label: 'Treasure', value: 'treasure' }] : []), { label: 'Done', value: 'done', tone: 'primary' }],
    maxWidth: 440,
  });
}
