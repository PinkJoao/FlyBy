// =============================================================================
// imagesReady: esperar as imagens de um pedaço da tela antes de fotografá-lo
// =============================================================================
// O QUE FAZ
//   Uma View Transition fotografa a tela nova assim que ela existe; a imagem que ainda não carregou sairia vazia (ou com a
//   largura errada, no retrato que segue a proporção da foto). Usada pela troca Lista | Cards do seletor (DDL-0300) e pela
//   viagem do retrato (usePageTravel, DDL-0433).
//
// FUNÇÕES
//   imagesReady(roots, ms): espera as imagens visíveis dentro de `roots` terminarem de carregar (ou `ms`, o que vier antes).
//
// DECISÕES E ARMADILHAS
//   - Um root pode ser a própria imagem. As `lazy` viram `eager`: com a tela parada elas não começariam a baixar.
// -----------------------------------------------------------------------------

/** Espera as imagens visíveis dentro de `roots` terminarem de carregar (ou `ms`, o que vier antes). */
export function imagesReady(roots, ms = 350) {
  const pending = roots
    .filter(Boolean)
    .flatMap((r) => (r.tagName === 'IMG' ? [r] : [...r.querySelectorAll('img')]))
    .filter((img) => !img.complete && img.getBoundingClientRect().width > 0)
    .map((img) => new Promise((res) => {
      img.loading = 'eager';
      img.addEventListener('load', res, { once: true });
      img.addEventListener('error', res, { once: true });
    }));
  if (!pending.length) return Promise.resolve();
  return Promise.race([Promise.all(pending), new Promise((res) => setTimeout(res, ms))]);
}
