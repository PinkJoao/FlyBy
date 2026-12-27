// =============================================================================
// clearSpot: onde o aviso da última ação nasce, sem cobrir as abas nem os botões
// =============================================================================
// O QUE FAZ
//   O aviso é largo e fica no centro do pé da tela. Se a barra de abas ou um botão flutuante está no lugar dele quando ele nasce, ele
//   sobe até o primeiro espaço livre, e fica ali até ir embora.
//
// FUNÇÕES
//   clearSpot(el): o `ref` do aviso: mede uma vez e põe --lift.
//   liftOver(box, others): quanto subir para não encostar em nenhum dos outros retângulos.
//
// DECISÕES E ARMADILHAS
//   - Só o aviso faz isso, e só ao nascer: os botões nunca somem, e a barra passa por trás deles.
//   - Com o aviso em cima das abas, o toque dado nelas abria o histórico.
//   - Medir já fixa o estilo de partida: sem desligar a transição, o aviso nasceria em cima das abas e subiria à vista.
//   - `data-floats` marca o que o aviso respeita: a barra de abas com `dock` e o que flutua no pé. O lugar dele vem do offsetTop, que ignora a entrada animada.
// -----------------------------------------------------------------------------

const GAP = 8;

/** Quanto subir para ficar livre de todos, de baixo para cima. */
export function liftOver(box, others) {
  let lift = 0;
  for (const o of [...others].sort((a, b) => b.bottom - a.bottom)) {
    const beside = box.right > o.left - GAP && box.left < o.right + GAP;
    if (beside && box.bottom - lift > o.top - GAP && box.top - lift < o.bottom + GAP) lift = box.bottom - o.top + GAP;
  }
  return lift;
}

/** O `ref` do aviso: acha o lugar dele uma vez. */
export function clearSpot(el) {
  if (!el) return;
  const down = Number.parseFloat(getComputedStyle(el).translate.split(' ')[1]) || 0;
  const half = el.offsetWidth / 2;
  const box = { top: el.offsetTop + down, bottom: el.offsetTop + down + el.offsetHeight, left: window.innerWidth / 2 - half, right: window.innerWidth / 2 + half };
  const others = [...document.querySelectorAll('[data-floats]')].map((o) => o.getBoundingClientRect());
  el.style.transition = 'none';
  el.style.setProperty('--lift', `${liftOver(box, others)}px`);
  void el.offsetTop;
  el.style.transition = '';
}
