// =============================================================================
// PageLoading: a espera de uma página (ou de uma parte grande dela)
// =============================================================================
// O QUE FAZ
//   O texto de espera, um só no app inteiro (DDL-0428). Na abertura do app ele segura a tela do logo, que cobre o texto até
//   a página estar pronta; no meio do uso é só o texto.
//
// FUNÇÕES
//   PageLoading({ className, children }): o texto padrão é "Loading…".
//
// DECISÕES E ARMADILHAS
//   - É o lugar dos esqueletos da fase VP2 (docs/VISUAL-POLISH-PROPOSAL.md): trocar aqui troca em todas as páginas.
// -----------------------------------------------------------------------------

import BootHold from './BootHold';

export default function PageLoading({ className, children = 'Loading…' }) {
  return (
    <>
      <BootHold />
      <p className={className}>{children}</p>
    </>
  );
}
