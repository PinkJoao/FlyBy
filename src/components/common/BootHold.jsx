// =============================================================================
// BootHold: segura a tela de abertura enquanto está montado
// =============================================================================
// O QUE FAZ
//   Não desenha nada: liga o ciclo de vida do React ao bootScreen (DDL-0428).
//
// FUNÇÕES
//   BootHold({ reopen }): `reopen` traz de volta a tela que já saiu (o portão de dados).
//
// DECISÕES E ARMADILHAS
//   - No efeito de layout: segura no mesmo commit em que o anterior solta, antes de pintar.
// -----------------------------------------------------------------------------

import { useLayoutEffect } from 'react';
import { holdBoot } from '../../bootScreen';

export default function BootHold({ reopen = false }) {
  useLayoutEffect(() => holdBoot({ reopen }), [reopen]);
  return null;
}
