// =============================================================================
// dockRiders: o que flutua no pé da tela, parado, enquanto a barra de abas passa por ele
// =============================================================================
// O QUE FAZ
//   Os botões flutuantes do jogo têm UM lugar, acima de onde a barra de abas fica presa ao pé, e não saem dele (DDL-0490). Enquanto a barra
//   cruza esse lugar, durante a rolagem, eles somem; quando ela já passou, voltam, no mesmo ponto. Se a página PARA com a barra bem ali,
//   eles aparecem no espaço livre mais perto, logo acima ou logo abaixo dela, para nenhum comando ficar sem acesso.
//
// FUNÇÕES
//   rideRef(el): o `ref` de cada coisa que flutua no pé.
//   watchDock(nav, root): liga a barra de abas (com `dock`) que passa por elas; devolve a limpeza.
//   placeFor(box, bar, floor): quanto subir (negativo: descer) para sair de cima da barra, ou 0 se ela não encosta. `floor` é o fundo da tela.
//   homeOf(el): o lugar dela, sem o desvio. put(el, state, lift): põe o desvio. place(resting): some ou volta com a rolagem.
//   beside(a, b): se um está na mesma coluna do outro. ladder(seats, el, nav): o que o aviso respeita. settle(): refaz a conta com a página parada.
//
// DECISÕES E ARMADILHAS
//   - Nada desliza à vista: o lugar só muda com o elemento apagado (DockRide.module.css). Antes eles subiam junto com a barra, e pareciam
//     grudar nela por um momento (o relato do dono, com fotos).
//   - O lugar de cada um vem do offsetTop, que ignora transform e translate: a conta não se engana com a entrada animada nem com o desvio.
//   - Quem desviou some no primeiro passo da rolagem seguinte, e só volta depois que o apagar terminou (FADE).
//   - Quem nasce com a página parada já nasce fora da barra; no meio da rolagem, espera ela parar.
//   - `data-note` marca o que vai embora sozinho (o aviso da última ação, no Play): ele é o último a achar lugar, e por isso nem ao entrar
//     nem ao sair ele empurra um botão.
//   - ATENÇÃO: o que mede são os retângulos de duas ou três caixas por quadro de rolagem, e só nas páginas com barra presa.
// -----------------------------------------------------------------------------

const GAP = 8;
const NEAR = 4;
const FADE = 140;
const REST = 160;

const riders = new Set();
let bar = null;
let frame = 0;
let timer = 0;

/** Quanto subir para sair de cima da barra; negativo desce. */
export function placeFor(box, nav, floor) {
  if (nav.bottom <= box.top - NEAR || nav.top >= box.bottom + NEAR) return 0;
  const up = box.bottom - (nav.top - GAP);
  const down = nav.bottom + GAP - box.top;
  return box.bottom + down <= floor - GAP && down < up ? -down : up;
}

/** O lugar de um elemento, sem o desvio. */
const homeOf = (el) => ({ top: el.offsetTop, bottom: el.offsetTop + el.offsetHeight });

/** Se dois elementos dividem alguma coluna da tela. */
const beside = (a, b) => {
  const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
  return x.right > y.left - GAP && x.left < y.right + GAP;
};

/** O que o aviso precisa respeitar, de baixo para cima: os botões da coluna dele e a barra. */
const ladder = (seats, el, nav) => [...seats.filter((s) => beside(s.el, el)), nav].sort((a, b) => b.bottom - a.bottom);

/** Muda o estado de um elemento e o desvio dele. */
function put(el, state, lift = 0) {
  if (el.dataset.ride !== state) {
    el.dataset.ride = state;
    if (state === 'away') el.dataset.since = String(performance.now());
  }
  if (state !== 'away') el.style.setProperty('--lift', `${lift}px`);
}

/** Põe cada um no estado dele. */
function place(resting) {
  if (!bar) return;
  const nav = bar.getBoundingClientRect();
  const taken = [];
  const seats = [];
  for (const el of [...riders].sort((a, b) => ('note' in a.dataset) - ('note' in b.dataset) || homeOf(b).bottom - homeOf(a).bottom)) {
    const box = homeOf(el);
    let lift = placeFor(box, nav, window.innerHeight);
    if (!resting) {
      const waiting = el.dataset.ride === 'away' && performance.now() - Number(el.dataset.since) < FADE;
      put(el, lift || waiting || el.dataset.ride === 'aside' ? 'away' : 'home');
      continue;
    }
    for (const other of 'note' in el.dataset ? ladder(seats, el, nav) : taken) {
      if (box.bottom - lift > other.top - GAP && box.top - lift < other.bottom + GAP) lift = box.bottom - other.top + GAP;
    }
    if (lift) taken.push({ top: Math.min(nav.top, box.top - lift), bottom: Math.max(nav.bottom, box.bottom - lift) });
    seats.push({ el, top: box.top - lift, bottom: box.bottom - lift });
    put(el, lift ? 'aside' : 'home', lift);
  }
}

/** Refaz a conta com a página parada. */
export function settle() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = 0;
    place(true);
  }, REST);
}

/** O `ref` do que flutua no pé. */
export function rideRef(el) {
  if (!el) return undefined;
  riders.add(el);
  el.dataset.ride = 'home';
  if (timer) settle();
  else place(true);
  return () => riders.delete(el);
}

/** Liga a barra que passa por eles. */
export function watchDock(nav, root) {
  bar = nav;
  const scroller = root ?? window;
  const onScroll = () => {
    settle();
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      place(false);
    });
  };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', settle);
  const grown = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(settle);
  if (nav.parentElement) grown?.observe(nav.parentElement);
  settle();
  return () => {
    scroller.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', settle);
    grown?.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = 0;
    if (bar !== nav) return;
    bar = null;
    for (const el of riders) put(el, 'home');
  };
}
