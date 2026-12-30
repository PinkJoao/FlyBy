// =============================================================================
// keyboard: as janelas no espaço que sobra acima do teclado do celular
// =============================================================================
// O QUE FAZ
//   Com o teclado aberto, diz ao CSS que parte da página está à vista, para a janela inteira (o título, o X, o campo) caber nela.
//
// FUNÇÕES
//   seenArea({ inner, height, top, scale }): { top, height } da parte à vista com o teclado aberto, ou null sem ele.
//   installKeyboard(): escuta o teclado: `data-keyboard`, `--seen-top` e `--seen-height` no <html>.
//
// DECISÕES E ARMADILHAS
//   - O teclado não encolhe a página: o navegador a empurra para cima, e o topo de uma janela alta sumia com o X (visto no Android 13).
//     `interactive-widget=resizes-content` encolheria tudo, com a barra de abas e os botões flutuantes subindo por cima do teclado, e o Safari não o tem.
//   - A pinça de ampliar também muda a parte à vista: com ela, nada é ajustado.
// -----------------------------------------------------------------------------

const LEAST = 120;

export function seenArea({ inner, height, top, scale }) {
  if (scale > 1.01 || inner - height < LEAST) return null;
  return { top: Math.round(top), height: Math.round(height) };
}

export function installKeyboard() {
  const seen = window.visualViewport;
  if (!seen) return;
  const root = document.documentElement;
  const tell = () => {
    const area = seenArea({ inner: window.innerHeight, height: seen.height, top: seen.offsetTop, scale: seen.scale });
    root.toggleAttribute('data-keyboard', !!area);
    if (!area) return;
    root.style.setProperty('--seen-top', `${area.top}px`);
    root.style.setProperty('--seen-height', `${area.height}px`);
  };
  seen.addEventListener('resize', tell);
  seen.addEventListener('scroll', tell);
}
