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
//   askTurn({ title, rows, slotLabel, used, markable }): a lista de um gasto do turno do monstro (TurnPickPanel, DDL-0453).
//   askTargets({ title, note, aim }): em quem uma ação de monstro pega (AimPanel, DDL-0452).
//   askNumber(title, { rows, note, acts }): um número da ficha da criatura (NumberPanel, DDL-0469).
//   showStatBlock(raw): o bloco inteiro, como no livro, na janela de prévia.
//   askSave({ name }): a salvaguarda pedida a um jogador ligado (session/SendPanels, DDL-0446).
//   askPlayerAction(props): a janela por etapas de uma ação do jogador (PlayerActionPanel, DDL-0394), com o gasto no título.
//   showCombatSummary(summary): o resumo do fim na janela de prévia; resolve 'treasure' ou 'done' (DDL-0392).
//   askInfluence(props): a ação Influence sobre uma pessoa da cena (InfluencePanel, DDL-0398).
//   askSecret(props): o teste de um segredo da cena, os totais ditos contra a CD (CheckTotalsPanel, DDL-0399).
//   askHazardCheck(props): notar ou desarmar uma armadilha, os totais ditos contra a CD (CheckTotalsPanel, DDL-0400).
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte por causa do react-refresh (um arquivo de componentes não exporta funções).
// -----------------------------------------------------------------------------

import { SavePanel } from '../session/SendPanels';
import useDialogStore from '../../store/dialogStore';
import TurnPickPanel from './TurnPickPanel';
import NumberPanel from './NumberPanel';
import EntryContent from '../common/EntryContent';
import { statBlockEntries } from '../../selector/entities/creature';
import { AimPanel, ApplyPanel, CombatSummaryPanel, PlayerPanel, StartCombatPanel } from './ScenePanels';
import PlayerActionPanel from './PlayerActionPanel';
import CheckTotalsPanel from './CheckTotalsPanel';
import InfluencePanel from './InfluencePanel';
import { ECONOMY_NAME } from './composerDraft';

/** Abre um painel num diálogo; resolve com o que o painel fechar, ou null. */
function openPanel(title, content) {
  return useDialogStore.getState().open({
    variant: 'menu',
    title,
    message: content,
    dismissable: true,
    showClose: true,
    dismissValue: null,
    maxWidth: 440,
  });
}

/** A iniciativa dos jogadores antes do combate. */
export function askStartCombat(props) {
  return openPanel('Roll initiative', <StartCombatPanel {...props} />);
}

/** O painel curto de um jogador. */
export function askPlayer({ name, ...props }) {
  return openPanel(name, <PlayerPanel name={name} {...props} />);
}

/** A janela por etapas de uma ação do jogador; resolve { log }, { pick, scope, heading, draft } ou null. */
export function askPlayerAction({ player, economy, ...props }) {
  return openPanel(`${player.name}: ${ECONOMY_NAME[economy] ?? 'Action'}`, <PlayerActionPanel player={player} economy={economy} {...props} />);
}

/** A Influence sobre uma pessoa da cena; resolve { player, skill, dc, total, success } ou null. */
export function askInfluence({ group, ...props }) {
  return openPanel(`Influence ${group.name}`, <InfluencePanel group={group} {...props} />);
}

/** O teste de um segredo; resolve { outcome: 'found'|'missed', by, checks } ou null. */
export async function askSecret({ secret, players }) {
  const note = secret.passive ? `Anyone whose passive ${secret.skill} is ${secret.dc} or higher notices it without rolling.` : '';
  const r = await openPanel(`${secret.skill} DC ${secret.dc}`, <CheckTotalsPanel skill={secret.skill} dc={secret.dc} players={players} note={note} />);
  return r && { ...r, outcome: r.outcome === 'pass' ? 'found' : 'missed' };
}

/** Notar (`what` 'spot') ou desarmar ('disarm') uma armadilha; resolve { outcome: 'pass'|'fail', by, checks } ou null. */
export function askHazardCheck({ hazard, what, players }) {
  const rule = what === 'spot' ? hazard.spot : hazard.disarm;
  const spot = what === 'spot';
  return openPanel(`${spot ? 'Spot' : 'Disarm'} ${hazard.name}`, (
    <CheckTotalsPanel
      skill={rule.skill}
      dc={rule.dc}
      players={players}
      note={spot ? 'A passive score that meets the DC spots it too.' : 'Usually only one of them tries.'}
      words={spot ? ['spotted it', 'missed it'] : ['disarmed it', 'failed']}
      labels={spot ? ['Spotted', 'Missed'] : ['Disarmed', 'Failed']}
    />
  ));
}

/** A salvaguarda de um jogador, ligado ou não; resolve { ability, dc, onSave, amount, type } ou null. */
export function askSave({ name, linked = true }) {
  return openPanel(`Ask ${name} for a save`, <SavePanel linked={linked} />);
}

/** O "Apply to" de um dano. */
export function askApply({ title = 'Apply to', ...props }) {
  return openPanel(title, <ApplyPanel {...props} />);
}

/** Um número da ficha da criatura; resolve com o `value` do botão, ou null. */
export function askNumber(title, props) {
  return openPanel(title, <NumberPanel {...props} />);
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
  return openPanel(title, <TurnPickPanel {...props} />);
}

/** Em quem uma ação pega; resolve com as chaves, ou null. */
export function askTargets({ title, ...props }) {
  return openPanel(title, <AimPanel {...props} />);
}

/** O resumo do fim do combate; resolve 'treasure' (abrir a aba Treasure) ou 'done'. */
export function showCombatSummary(summary) {
  return useDialogStore.getState().open({
    variant: 'preview',
    kicker: 'Combat',
    title: 'Combat ends',
    message: <CombatSummaryPanel summary={summary} />,
    dismissable: true,
    showClose: true,
    dismissValue: 'done',
    actions: [{ label: 'Treasure', value: 'treasure' }, { label: 'Done', value: 'done', tone: 'primary' }],
    maxWidth: 440,
  });
}
