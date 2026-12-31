// =============================================================================
// welcome: onde a mudança de endereço deixa o recado para o app
// =============================================================================
// O QUE FAZ
//   A chave do localStorage que o takeIn.js grava e o MovedWelcome lê, e o endereço antigo. Fica à parte para o app não carregar a
//   mudança.
//
// FUNÇÕES
//   bringLink(): o endereço que manda de novo o que ficou no antigo, ou null onde não faz sentido (uma cópia local, o iPhone com o app instalado).
//
// DECISÕES E ARMADILHAS
//   - ATENÇÃO: OLD é fixo no código; vindo do endereço, qualquer site poderia dizer que é o antigo.
// -----------------------------------------------------------------------------

export const WELCOME = 'flyby:welcome';
export const OLD = globalThis.__flybyOld ?? 'https://flyby-hub.web.app';

/** Onde buscar o que ficou no endereço antigo, ou null. */
export function bringLink() {
  const moved = globalThis.__flybyOld || location.hostname === 'flyby5.web.app';
  return moved && navigator.standalone !== true ? `${OLD}/#again` : null;
}
