// =============================================================================
// strikeStore: o que o mestre já decidiu sobre os golpes dos monstros (Zustand)
// =============================================================================
// O QUE FAZ
//   Guarda, enquanto o app está aberto, quais rolagens de monstros têm alvo e esperam um cartão, o que o mestre trocou, o que já foi
//   tratado e o último alvo de cada monstro. Os golpes em si saem do histórico da cena (engine/strikes, strikesOf).
//
// FUNÇÕES
//   useStrikeStore: { ids, ruled, closed, last }. addStrike(id), ruleStrike(id, outcome), closeStrike(id), openStrike(id): esquece o que o mestre decidiu, porque a rolagem mudou. aimLast(member, keys).
//
// DECISÕES E ARMADILHAS
//   - Só na memória: um golpe esquecido não volta a perguntar depois de recarregar; o histórico ainda rola e aplica o dano dele.
//   - É do app, não da página: ir da página de combate à cena e voltar não perde o cartão.
// -----------------------------------------------------------------------------

import { create } from 'zustand';

const useStrikeStore = create(() => ({ ids: [], ruled: {}, closed: [], last: {} }));

export const addStrike = (id) => useStrikeStore.setState((s) => ({ ids: [...s.ids, id] }));
export const ruleStrike = (id, outcome) => useStrikeStore.setState((s) => ({ ruled: { ...s.ruled, [id]: outcome } }));
export const closeStrike = (id) => useStrikeStore.setState((s) => ({ closed: [...s.closed, id] }));
export const openStrike = (id) => useStrikeStore.setState((s) => ({ ruled: { ...s.ruled, [id]: undefined }, closed: s.closed.filter((x) => x !== id) }));
export const aimLast = (member, keys) => useStrikeStore.setState((s) => ({ last: { ...s.last, [member]: keys } }));

export default useStrikeStore;
