// =============================================================================
// portraitIcon: o ícone de um personagem sem retrato
// =============================================================================
// O QUE FAZ
//   O ícone da primeira classe, no card da Home, na ficha e na barra compacta (DDL-0428); antes o card tinha a primeira
//   letra do nome e a ficha um ícone igual para todos.
//
// FUNÇÕES
//   portraitIcon(character): o nome do ícone; sem classe, o retrato genérico.
//
// DECISÕES E ARMADILHAS
//   - Em multiclasse, a primeira classe (a resposta V5 da proposta visual).
// -----------------------------------------------------------------------------

import { classIcon } from '../../selector/entities/class';

/** O ícone de um personagem sem retrato. */
export function portraitIcon(character) {
  const first = character?.classes?.[0]?.classId;
  return first ? classIcon(first) : 'portrait';
}
