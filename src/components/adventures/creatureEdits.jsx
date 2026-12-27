// =============================================================================
// creatureEdits: abre as janelas que mudam a ficha de uma criatura
// =============================================================================
// O QUE FAZ
//   Cada função abre uma janela do CreatureEditPanels no centro da tela e resolve com o que ela fechou, ou null.
//
// FUNÇÕES
//   openEdit(title, content): a janela.
//   editHp, editNumbers, editScore, editKind, editSkills, editLists, editSenses, editLine, editSpells, editScale, editCopy: uma por janela.
//
// DECISÕES E ARMADILHAS
//   - Arquivo à parte por causa do react-refresh (um arquivo de componentes não exporta funções).
// -----------------------------------------------------------------------------

import useDialogStore from '../../store/dialogStore';
import { CopyEdit, HpEdit, KindEdit, LineEdit, ListsEdit, NumbersEdit, ScaleEdit, ScoreEdit, SensesEdit, SkillsEdit, SpellsEdit } from './CreatureEditPanels';

/** Abre uma janela de edição. */
export function openEdit(title, content) {
  return useDialogStore.getState().open({ variant: 'menu', title, message: content, dismissable: true, showClose: true, dismissValue: null, maxWidth: 460 });
}

export const editHp = (props) => openEdit('Hit points', <HpEdit {...props} />);
export const editNumbers = (title, props) => openEdit(title, <NumbersEdit {...props} />);
export const editScore = (title, props) => openEdit(title, <ScoreEdit {...props} />);
export const editKind = (props) => openEdit('Rating, size and type', <KindEdit {...props} />);
export const editSkills = (props) => openEdit('Skills', <SkillsEdit {...props} />);
export const editLists = (title, props) => openEdit(title, <ListsEdit {...props} />);
export const editSenses = (title, props) => openEdit(title, <SensesEdit {...props} />);
export const editLine = (title, props) => openEdit(title, <LineEdit {...props} />);
export const editSpells = (title, props) => openEdit(title, <SpellsEdit {...props} />);
export const editScale = (props) => openEdit('Stronger or weaker', <ScaleEdit {...props} />);
export const editCopy = (from, props) => openEdit(`From ${from}`, <CopyEdit from={from} {...props} />);
