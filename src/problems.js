// =============================================================================
// problems: o que dizer quando algo dá errado
// =============================================================================
// O QUE FAZ
//   Transforma um erro no texto da janela (dialog.js, `problem`): o que aconteceu, o que ficou como estava e o menor passo que
//   resolve; o texto técnico vai em `detail`, a um toque. Puro: não abre janela nenhuma.
//
// FUNÇÕES
//   technical(error): o texto técnico de um erro.
//   isLoadProblem(error): uma parte do app (um pedaço do código, uma fonte) não chegou pela rede.
//   loadProblem(title, error): o texto desse caso.
//   rollProblem(error, title?): uma rolagem ou um uso que não saiu.
//   dieRange(error): "A d20 goes from 1 to 20..." quando o valor digitado não cabe no dado, ou null.
//   pdfProblem(error), foundryProblem(error): os exports. sessionProblem(error): a sessão conectada que não abriu.
//   fileKindOf(raw): o que um JSON escolhido é (`character`, `campaign`, `adventure`, `backup`, `creature` ou null).
//   importProblem(raw, wanted, error): um arquivo que não entrou.
//   missingCreature(list): por que uma criatura não abriu.
//
// DECISÕES E ARMADILHAS
//   - Quando a causa não é conhecida, o texto diz isso; nunca um palpite como certeza.
//   - "Reload" antes de tentar de novo: há navegador que guarda a falha de um pedaço do código até recarregar.
//   - Nas rolagens nada foi gravado: quem chama monta o evento dentro do try e só grava depois.
//   - A lista de criaturas nunca vem vazia de uma fonte que carregou: vazia é falha de leitura, não criatura que falta.
// -----------------------------------------------------------------------------

import { BACKUP_FILE } from './schema/backup';
import { ADVENTURE_FILE, CAMPAIGN_FILE } from './schema/dmFiles';
import { isFoundryActor } from './engine/foundryImport';

const LOAD = /dynamically imported module|importing a module script|failed to fetch|networkerror|load failed|unable to preload/i;

/** O texto técnico de um erro. */
export function technical(error) {
  return String(error?.message ?? error);
}

/** Uma parte do app não chegou pela rede? */
export function isLoadProblem(error) {
  return LOAD.test(technical(error));
}

/** O texto de uma parte do app que não chegou. */
function loadProblem(title, error) {
  return { title, message: 'A part of the app did not download. Check your connection, reload the page, and try again. Your characters are safe.', detail: technical(error) };
}

/** A faixa do dado, quando o valor digitado não cabe nele. */
export function dieRange(error) {
  if (!error?.faces) return null;
  return `A d${error.faces} goes from 1 to ${error.faces}. Enter the number your die shows.`;
}

/** Uma rolagem ou um uso que não saiu. */
export function rollProblem(error, title = 'Nothing was rolled') {
  const range = dieRange(error);
  if (range) return { title, message: `${range} Nothing was spent.` };
  return {
    title,
    message: 'FlyBy could not read the dice of this one in the game data. Nothing was spent. Roll real dice for it, and report it from the menu so it can be fixed.',
    detail: technical(error),
  };
}

/** A ficha em PDF que não saiu. */
export function pdfProblem(error) {
  const title = 'The PDF was not created';
  if (isLoadProblem(error)) return loadProblem(title, error);
  return {
    title,
    message: 'FlyBy could not tell why. Choose Compact under Content and try again: it leaves the long texts out. If that fails too, report it from the menu.',
    detail: technical(error),
  };
}

/** O arquivo do Foundry que não saiu. */
export function foundryProblem(error) {
  const title = 'The file was not created';
  if (isLoadProblem(error)) return loadProblem(title, error);
  return { title, message: 'FlyBy could not tell why. Your character is unchanged. Report it from the menu so it can be fixed.', detail: technical(error) };
}

/** Uma sessão conectada que não abriu. */
export function sessionProblem(error) {
  return { title: 'The connection was not prepared', message: 'Try again. If it keeps failing, use another browser on this device.', detail: technical(error) };
}

/** O que um JSON escolhido é. */
export function fileKindOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.kind === ADVENTURE_FILE) return 'adventure';
  if (raw.kind === CAMPAIGN_FILE) return 'campaign';
  if (raw.kind === BACKUP_FILE) return 'backup';
  if (isFoundryActor(raw) || Array.isArray(raw.classes) || Number.isFinite(raw.schemaVersion)) return 'character';
  if (raw.type === 'npc' && raw.system) return 'creature';
  return null;
}

/** Um arquivo que não entrou como `wanted` ("character" ou "adventure", que vale também para uma campanha). */
export function importProblem(raw, wanted, error) {
  const title = 'Nothing was imported';
  const kind = fileKindOf(raw);
  if (kind === wanted || (wanted === 'adventure' && kind === 'campaign')) {
    return { title, message: `FlyBy read this ${kind} but could not bring it in, and could not tell why. Report it from the menu and attach the file.`, detail: technical(error) };
  }
  if (kind === 'backup') return { title, message: 'This file is a FlyBy export with several things in it. Import it from the menu of the home screen.' };
  if (kind === 'adventure' || kind === 'campaign') return { title, message: `This file is ${kind === 'campaign' ? 'a campaign' : 'an adventure'}. Import it from the menu of the home screen.` };
  if (kind === 'character') return { title, message: 'This file is a character. Import it from the menu of the home screen.' };
  if (kind === 'creature') return { title, message: 'This file is a Foundry creature, not a player character. Export the character itself from Foundry and choose that file.' };
  if (wanted === 'adventure') return { title, message: 'This file is not a campaign or an adventure. Choose a .json file made with Export in FlyBy.' };
  if (wanted === 'any') return { title, message: 'This is not a file FlyBy can read. Choose a .json file made with Export in FlyBy, or a character exported from Foundry VTT.' };
  return { title, message: 'This file is not a character. Choose a .json file exported from Foundry VTT or from FlyBy.' };
}

/** Por que uma criatura não abriu: a lista não carregou, ou a fonte não a tem. */
export function missingCreature(list) {
  return list?.length
    ? 'This creature is not in your game data. To use it, choose a source that has it: Settings, Game data source.'
    : 'The creatures did not load. Check your connection and try again.';
}
