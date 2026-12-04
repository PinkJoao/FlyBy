// =============================================================================
// economyOf: o gasto da rodada de um combatente, para o marcador (o painel de combate do mestre, DDL-0413)
// =============================================================================
// O QUE FAZ
//   Junta o que o turnEconomy do motor leu do histórico com a reação gasta do estado (a chave `reaction` do membro, que o
//   Next turn devolve, DDL-0391), e dá o nome das marcas para o leitor de tela.
//
// FUNÇÕES
//   usedOf(economy, state, key): { action, bonus, reaction } do ator (a chave do membro ou o id do jogador), ou null.
//   usedText(used): "Used this round: action, reaction" ou "Nothing used yet this round".
//
// DECISÕES E ARMADILHAS
//   - Fica num arquivo só dele: um componente que exporta uma função quebra o fast refresh
//     (react-refresh/only-export-components), como o hpTone.
// -----------------------------------------------------------------------------

import { memberOf } from '../../engine/sceneState';

/** O gasto de um ator, com a reação gasta do estado; null quando nada foi gasto. */
export function usedOf(economy, state, key) {
  const e = economy?.[key];
  const reaction = !!memberOf(state, key)?.spent?.reaction;
  return e || reaction ? { action: !!e?.action, bonus: !!e?.bonus, reaction: !!e?.reaction || reaction } : null;
}

/** O nome das marcas para o leitor de tela. */
export function usedText(used) {
  const list = [['action', 'action'], ['bonus', 'bonus action'], ['reaction', 'reaction']].filter(([k]) => used?.[k]).map(([, n]) => n);
  return list.length ? `Used this round: ${list.join(', ')}` : 'Nothing used yet this round';
}
