// =============================================================================
// rosterStore: como cada personagem ficou da última vez que se jogou com ele
// =============================================================================
// O QUE FAZ
//   Os PV de quando o play mode esteve aberto e quando foi, por personagem, neste aparelho: a tela inicial mostra quem está ferido e
//   ordena por "Last played" sem montar ficha nenhuma (DDL-0480).
//
// FUNÇÕES
//   useRosterStore: { seen: { [characterId]: { hp, max, level, at } } }.
//   noteSeen(id, { hp, max, level }): grava o de agora.
//   read(): o que está no aparelho.
//
// DECISÕES E ARMADILHAS
//   - É uma foto, não a ficha: não viaja no arquivo do personagem nem na sessão. Subir de nível no Build muda o máximo, e a foto do
//     nível antigo deixa de valer (pages/roster, shapeOf).
//   - localStorage: cabe em poucos bytes por personagem e está pronto antes da primeira pintura.
// -----------------------------------------------------------------------------

import { create } from 'zustand';

const KEY = 'flyby-roster';

/** O que está no aparelho. */
function read() {
  try {
    return { seen: JSON.parse(localStorage.getItem(KEY))?.seen ?? {} };
  } catch {
    return { seen: {} };
  }
}

const useRosterStore = create(() => read());
export default useRosterStore;

/** Grava como o personagem está agora. */
export function noteSeen(id, { hp, max, level }) {
  const seen = { ...read().seen, [id]: { hp, max, level, at: Date.now() } };
  try {
    localStorage.setItem(KEY, JSON.stringify({ seen }));
  } catch { /* sem armazenamento, vale até recarregar */ }
  useRosterStore.setState({ seen });
}
