// =============================================================================
// readContext: onde um termo de regra tocado abre: numa janela, ou no lugar
// =============================================================================
// O QUE FAZ
//   O glossário lê um termo no mesmo lugar, com a volta (DDL-0495); no resto do app ele abre a janela de sempre. Quem desenha o link pergunta aqui.
//
// FUNÇÕES
//   ReadContext: null (a janela) ou uma função que recebe { entity, raw } ou { rule }.
// -----------------------------------------------------------------------------

import { createContext } from 'react';

export const ReadContext = createContext(null);
