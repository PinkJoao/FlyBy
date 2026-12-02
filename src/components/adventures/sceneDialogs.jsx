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
//   showCombatSummary(summary): o resumo do fim na janela de prévia; resolve 'treasure' ou 'done' (DDL-0392).
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte por causa do react-refresh (um arquivo de componentes não exporta funções).
// -----------------------------------------------------------------------------

import useDialogStore from '../../store/dialogStore';
import { ApplyPanel, CombatSummaryPanel, PlayerPanel, StartCombatPanel } from './ScenePanels';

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

/** O "Apply to" de um dano. */
export function askApply({ title = 'Apply to', ...props }) {
  return openPanel(title, <ApplyPanel {...props} />);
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
