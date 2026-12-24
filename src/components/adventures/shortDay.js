// =============================================================================
// shortDay: um dia escrito curto
// =============================================================================
// FUNÇÕES
//   shortDay(iso): "Dec 20"; com o ano, se não é o de agora.
// -----------------------------------------------------------------------------

/** O dia de uma data ISO, curto. */
export function shortDay(iso) {
  const d = new Date(iso);
  const year = d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...year });
}
