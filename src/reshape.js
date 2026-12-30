// =============================================================================
// reshape: a página que muda de forma, cada pedaço indo do lugar antigo ao novo
// =============================================================================
// O QUE FAZ
//   O movimento de toda troca de modo que acontece NA MESMA página: Build e Play, na ficha, na cena e na criatura, e o combate do jogador que começa e acaba.
//   Antes da troca, snapshot guarda onde cada pedaço marcado estava; depois, flip anima dali até o lugar novo (FLIP). Quem chama os dois é o common/Reshape.jsx.
//
// FUNÇÕES
//   snapshot(root): onde estavam a página e cada `data-flip` de `root`, e os que flutuam no body (`data-floats`).
//   flip(root, snap): anima da posição guardada até a nova: o que ficou, o que surgiu e o que sumiu.
//   leave(ghost): a cópia do que sumiu sai: encolhe, esmaece ou volta para o lado de onde veio.
//   swap(el, was): a peça que iria na diagonal, por cima de outra (o nome pelo retrato), some onde estava e aparece onde fica.
//   morph(el, was, r): a peça que muda de largura entre os modos (nível e descansos): enquanto a caixa muda, some o conteúdo antigo e aparece o novo.
//   ghostOf(el): a cópia do pedaço e o lugar dele na tela, para quem pode sumir. pinned(node, rect): a cópia no body, fixa nesse lugar.
//   fadeOut(node, to, options): anima a cópia até sumir e a tira.
//   has(el, how): se o pedaço leva `data-flip-<how>`. edge(el, rect): o deslocamento de quem entra ou sai por um lado. hidden(el): se o que há dentro ainda não
//     tinha aparecido.
//
// DECISÕES E ARMADILHAS
//   - Os atributos: `data-flip` é a identidade (tile-hp, tabs, order): igual nos dois lados, o pedaço desliza; de um lado só, surge ou sai. Os outros dizem como:
//     `-scale` (surge e sai encolhido), `-from` (entra e sai por left, right, top ou bottom), `-out` (sai esmaecendo), `-fade` (ficou, mas mudou por dentro; com "move", só quando anda),
//     `-size` (vai também do tamanho antigo), `-morph` (muda de largura), `-far` (a coluna que entra e sai inteira, como uma gaveta), `-swap` (na diagonal, troca de
//     lugar em vez de deslizar) e `-after` (espera os deslizes). `data-flip-page` é a página, a referência das posições.
//   - O quarto cartão do topo é um só (`tile-last`): o alinhamento, a iniciativa ou o CR. Com um nome para cada, o que saía ficava parado por cima dos atributos que
//     subiam.
//   - A cópia de um campo de texto não leva o que foi digitado nele: ghostOf o põe.
//   - As posições são relativas à página, e o deslocamento dela é animado uma vez só, nela. ATENÇÃO à ordem em flip: medir TUDO antes de animar; um pedaço
//     medido depois da página parecia ter andado junto, e cada cartão andava duas vezes.
//   - A linha do topo desfaz o caminho da página: o Build | Play fica no centro da tela.
//   - Quem some já saiu do DOM quando flip roda: snapshot guarda uma cópia (cloneNode) e o lugar dela.
//   - O deslize dura DUR.big: com DUR.slide, e a curva que anda quase tudo no começo, a troca parecia um pulo. O que entra no espaço por onde algo
//     desliza (`-after`) espera só a saída do que havia ali: esperando mais, a página ficava vazia.
//   - Uma troca no meio da outra (ir ao Play com uma luta em curso: a coluna da ordem nasce logo depois) parte de onde os pedaços estão à vista: as animações em
//     curso são canceladas só depois da foto, e quem ainda estava surgindo recomeça a surgir.
//   - `fill: backwards`, nunca `both`: um transform que fica prende todo `position: fixed` de dentro dele.
//   - Nível e descansos são uma peça só (`-morph`), com a mesma altura fixa nos dois modos: animar a altura fazia os botões tremerem.
// -----------------------------------------------------------------------------

import { DUR, EASE, reducedMotion } from './motion';

const MOVE = { id: 'flip', duration: DUR.big, easing: EASE };
const APPEAR = { id: 'flip-in', duration: DUR.enter, easing: 'ease-out', fill: 'backwards' };
const LEAVE = { duration: DUR.exit, easing: 'ease-in' };
const MORPH_OUT = { duration: DUR.tap, easing: 'ease-out' };
const MORPH_BOX = { id: 'flip', duration: DUR.slide, easing: 'ease-in-out', fill: 'backwards' };
const MORPH_IN = { id: 'flip', duration: DUR.tap, easing: 'ease-out', delay: DUR.tap, fill: 'backwards' };
const SMALL = 'scale(0.82)';
const OFF = 56;
const AWAY = 24;
const has = (el, how) => el.hasAttribute(`data-flip-${how}`);
const hidden = (el) => Number(getComputedStyle(el.firstElementChild ?? el).opacity) < 0.5;

/** O deslocamento de quem entra ou sai por um lado. */
function edge(el, rect) {
  const off = has(el, 'far') ? Math.round(rect.width) : OFF;
  const far = { left: `${-off}px, 0`, right: `${off}px, 0`, top: `0, ${-off}px`, bottom: `0, ${off}px` }[el.dataset.flipFrom];
  return `translate(${far})`;
}

/** A cópia de um pedaço que pode sumir. */
function ghostOf(el, rect) {
  if (!['scale', 'from', 'out', 'morph', 'swap'].some((how) => has(el, how)) || !rect.width) return null;
  if (has(el, 'morph') && hidden(el)) return null;
  const node = el.cloneNode(true);
  const typed = node.querySelectorAll('textarea');
  el.querySelectorAll('textarea').forEach((x, i) => { typed[i].value = x.value; });
  const rolled = [...el.querySelectorAll('*')].map((x, i) => [i, x.scrollTop]).filter(([, top]) => top);
  return { node, rect, rolled };
}

/** Onde estavam a página e cada pedaço marcado. */
export function snapshot(root) {
  if (!root || reducedMotion() || !root.animate) return null;
  const page = root.querySelector('[data-flip-page]') ?? root;
  const base = page.getBoundingClientRect();
  const items = new Map();
  for (const el of [...root.querySelectorAll('[data-flip]'), ...document.querySelectorAll('[data-floats] [data-flip], [data-floats][data-flip]')]) {
    const r = el.getBoundingClientRect();
    const own = page.contains(el);
    items.set(el.dataset.flip, { x: r.left - (own ? base.left : 0), y: r.top - (own ? base.top : 0), w: r.width, h: r.height, ghost: ghostOf(el, r) });
  }
  return { pageX: base.left, items };
}

/** Anima da posição guardada até a nova. */
export function flip(root, snap) {
  if (!root || !snap) return;
  const page = root.querySelector('[data-flip-page]') ?? root;
  const row = page.querySelector('[data-top-row]');
  const els = [...root.querySelectorAll('[data-flip]'), ...document.querySelectorAll('[data-floats] [data-flip], [data-floats][data-flip]')];
  const rising = new Set();
  for (const el of [page, row, ...els]) {
    for (const a of el?.getAnimations?.() ?? []) {
      if (!a.id.startsWith('flip')) continue;
      if (a.id === 'flip-in') rising.add(el);
      a.cancel();
    }
  }
  const base = page.getBoundingClientRect();
  const now = els.map((el) => ({ el, r: el.getBoundingClientRect(), own: page.contains(el) }));
  const present = new Set(els.map((el) => el.dataset.flip));
  const gone = [...snap.items].filter(([key, it]) => it.ghost && !present.has(key) && !has(it.ghost.node, 'morph') && !has(it.ghost.node, 'swap')).map(([, it]) => it.ghost);
  gone.forEach(leave);
  const dx = snap.pageX - base.left;
  if (Math.abs(dx) >= 1) {
    page.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], MOVE);
    row?.animate([{ transform: `translateX(${-dx}px)` }, { transform: 'none' }], MOVE);
  }
  const plan = now.map(({ el, r, own }) => {
    const was = snap.items.get(el.dataset.flip);
    if (!was || !was.w || rising.has(el)) return { el, kind: 'appear', r };
    if (has(el, 'morph')) return { el, kind: 'morph', was, r };
    const x = was.x - (r.left - (own ? base.left : 0));
    const y = was.y - (r.top - (own ? base.top : 0));
    const scale = has(el, 'size') && r.width ? was.w / r.width : 1;
    const fade = has(el, 'fade') || el.dataset.flip === 'tile-last';
    if (has(el, 'swap') && Math.abs(x) >= AWAY && Math.abs(y) >= AWAY / 2) return { el, kind: 'swap', was };
    if (Math.abs(x) >= 1 || Math.abs(y) >= 1 || Math.abs(scale - 1) > 0.01) return { el, kind: 'slide', x, y, scale, fade };
    return { el, kind: fade && el.dataset.flipFade !== 'move' ? 'fade' : 'still' };
  });
  const after = plan.some((p) => p.kind === 'slide') ? DUR.exit : 0;
  for (const { el, kind, was, r, x, y, scale, fade } of plan) {
    if (kind === 'appear') {
      const from = el.dataset.flipFrom;
      const start = from ? { opacity: has(el, 'far') ? 1 : 0, transform: edge(el, r) } : has(el, 'scale') ? { opacity: 0, transform: SMALL } : { opacity: 0 };
      el.animate([start, { opacity: 1, transform: 'none' }], { ...APPEAR, duration: from ? DUR.big : DUR.enter, easing: from ? EASE : 'ease-out', delay: has(el, 'after') ? after : 0 });
    } else if (kind === 'morph') {
      morph(el, was, r);
    } else if (kind === 'swap') {
      swap(el, was);
    } else if (kind === 'slide') {
      const start = { transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: fade ? 0.4 : 1 };
      el.animate([start, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { ...MOVE, fill: 'backwards' });
    } else if (kind === 'fade') {
      el.animate([{ opacity: 0.4 }, { opacity: 1 }], { ...APPEAR, id: 'flip' });
    }
  }
}

/** A cópia no body, fixa no lugar em que o pedaço estava. */
function pinned(node, rect) {
  for (const name of [...node.getAttributeNames()].filter((n) => n.startsWith('data-flip'))) node.removeAttribute(name);
  Object.assign(node.style, {
    position: 'fixed',
    inset: 'auto',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${Math.min(rect.height, window.innerHeight * 2)}px`,
    boxSizing: 'border-box',
    margin: '0',
    translate: 'none',
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: '1',
  });
  node.setAttribute('aria-hidden', 'true');
  node.dataset.ghost = '';
  node.inert = true;
  document.body.appendChild(node);
  return node;
}

/** Anima a cópia e a tira quando acaba. */
function fadeOut(node, to, options) {
  const a = node.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, ...to }], { ...options, fill: 'forwards' });
  a.onfinish = () => node.remove();
  a.oncancel = () => node.remove();
}

/** A cópia do que sumiu sai do lugar em que estava. */
function leave({ node, rect, rolled }) {
  const far = has(node, 'far');
  const to = node.dataset.flipFrom ? { transform: edge(node, rect), ...(far ? { opacity: 1 } : {}) } : has(node, 'scale') ? { transform: SMALL } : {};
  pinned(node, rect);
  const inside = rolled.length ? node.querySelectorAll('*') : [];
  for (const [i, top] of rolled) if (inside[i]) inside[i].scrollTop = top;
  fadeOut(node, to, far ? { ...MOVE, id: '' } : LEAVE);
}

/** Some onde estava, e aparece onde fica, já perto do lugar. */
function swap(el, was) {
  if (was.ghost) fadeOut(pinned(was.ghost.node, was.ghost.rect), {}, MORPH_OUT);
  el.animate([{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }], { ...APPEAR, easing: EASE, delay: DUR.exit });
}

/** A mesma peça com outro conteúdo muda de largura, ao mesmo tempo que ele troca. */
function morph(el, was, r) {
  if (Math.abs(was.w - r.width) < 1) return;
  if (was.ghost) {
    Object.assign(was.ghost.node.style, { background: 'transparent', borderColor: 'transparent', boxShadow: 'none' });
    fadeOut(pinned(was.ghost.node, was.ghost.rect), {}, MORPH_OUT);
  }
  const prev = el.style.overflow;
  el.style.overflow = 'hidden';
  const box = el.animate([{ width: `${was.w}px` }, { width: `${r.width}px` }], MORPH_BOX);
  const done = () => {
    el.style.overflow = prev;
  };
  box.onfinish = done;
  box.oncancel = done;
  for (const child of el.children) child.animate([{ opacity: 0 }, { opacity: 1 }], MORPH_IN);
}
