// =============================================================================
// useListMotion: uma lista que mexe só o que mudou (as listas do mestre, DDL-0413; as do jogador e a saída, DDL-0432)
// =============================================================================
// O QUE FAZ
//   Os filhos de uma lista marcados com `data-motion-key` (o id do item): a cada render, o que mudou de lugar desliza do
//   lugar antigo ao novo (FLIP: guarda o antes, mede o depois, anima a diferença), o que entrou agora sobe esmaecendo, e o
//   que saiu esmaece no lugar enquanto o espaço dele fecha. O que ficou no mesmo lugar não se mexe (a regra do dono,
//   DDL-0325). A lista de personagens, as condições, os efeitos, o histórico, as cenas, a ordem de iniciativa.
//
// FUNÇÕES
//   useListMotion(ref, resetKey): liga a lista do `ref` (o contêiner dos itens). Quando o `resetKey` muda (outra vista, uma
//     busca, um filtro), a lista troca de uma vez, sem animar.
//   changesOf(prev, now): o que se moveu, o que entrou e o que saiu entre dois mapas id -> { x, y }.
//   placeOf(el, root): o lugar de um item em relação à lista, pelo layout.
//   snapshot(root, resetKey): a lista como está: os lugares, a altura e a largura.
//   fadeOut(root, item, at): a cópia do que saiu, esmaecendo no lugar antigo (`at`, na tela).
//
// DECISÕES E ARMADILHAS
//   - Roda a cada render (useLayoutEffect sem dependências), antes de a tela pintar: o item já está no lugar novo e a
//     animação começa do antigo, sem piscar.
//   - O lugar é o do LAYOUT (offsetTop, offsetLeft), não o getBoundingClientRect: um render no meio de uma animação media o
//     item a caminho e o fazia pular para o lado errado (DDL-0432). A rolagem também não conta.
//   - A primeira montagem não anima (não há o antes), nem a lista que fechou e abriu de novo (outro elemento), nem a que
//     mudou de largura (o celular virado). O que entra anima só se a lista já tinha itens: uma lista que carrega de uma vez
//     não sobe item por item.
//   - Só o que está na tela, antes ou depois, anima: um histórico de centenas de cards não vira centenas de camadas.
//   - Quem sai já não existe para o React: o que esmaece é uma cópia fora do fluxo, `inert` e sem id nem chave, que some
//     sozinha. Ela entra no fim da lista; o React só mexe nos nós que conhece. O contêiner precisa de `position: relative`
//     para a cópia ser cortada e rolada com ele (sem isso ela só fica no lugar certo).
//   - A cópia fica por BAIXO de quem sobe (z-index -1, com a lista isolada enquanto ela existe): por cima, os dois textos se
//     misturavam no meio do caminho.
//   - O que vem DEPOIS da lista sobe junto por um margin-bottom que vai a zero, só na saída: na entrada, uma margem negativa
//     encolheria a página e mudaria a rolagem de quem está no fim dela.
//   - Web Animations API por item, sem `fill` nos que ficam: nada fica preso no estilo depois (um transform preso vira o
//     bloco de contenção dos `fixed` de dentro, motion.css). Com "reduzir movimento", nada.
// -----------------------------------------------------------------------------

import { useLayoutEffect, useRef } from 'react';
import { DUR, EASE, reducedMotion } from '../motion';

const OWN_ATTRS = ['id', 'data-motion-key', 'data-tour', 'data-flip'];

/** O lugar de um item em relação ao topo da lista, sem contar transform nem rolagem. */
function placeOf(el, root) {
  let x = 0;
  let y = 0;
  let node = el;
  for (;;) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent = node.offsetParent;
    if (!parent || parent === root) return { x, y };
    if (!root.contains(parent)) return { x: x - root.offsetLeft, y: y - root.offsetTop };
    node = parent;
  }
}

/** A lista como está agora. */
function snapshot(root, resetKey) {
  const items = new Map();
  for (const el of root.querySelectorAll('[data-motion-key]')) {
    items.set(el.dataset.motionKey, { el, ...placeOf(el, root), w: el.offsetWidth, h: el.offsetHeight });
  }
  return { root, resetKey, items, width: root.offsetWidth, height: root.offsetHeight };
}

/** O que se moveu, o que entrou e o que saiu, pelas chaves. */
export function changesOf(prev, now) {
  const moved = [];
  const entered = [];
  for (const [key, to] of now) {
    const from = prev.get(key);
    if (!from) entered.push(key);
    else if (Math.abs(from.x - to.x) > 1 || Math.abs(from.y - to.y) > 1) moved.push({ key, dx: from.x - to.x, dy: from.y - to.y });
  }
  return { moved, entered: prev.size ? entered : [], left: [...prev.keys()].filter((key) => !now.has(key)) };
}

/** A cópia do que saiu, esmaecendo no lugar antigo. */
function fadeOut(root, item, at) {
  const copy = item.el.cloneNode(true);
  for (const node of [copy, ...copy.querySelectorAll('*')]) for (const name of OWN_ATTRS) node.removeAttribute(name);
  copy.setAttribute('aria-hidden', 'true');
  copy.setAttribute('inert', '');
  copy.setAttribute('data-leaving', '');
  Object.assign(copy.style, { position: 'absolute', left: '0', top: '0', margin: '0', boxSizing: 'border-box', width: `${item.w}px`, height: `${item.h}px`, pointerEvents: 'none', zIndex: '-1' });
  root.style.isolation = 'isolate';
  root.append(copy);
  const now = copy.getBoundingClientRect();
  copy.style.left = `${at.x - now.left}px`;
  copy.style.top = `${at.y - now.top}px`;
  const fade = copy.animate([{ opacity: getComputedStyle(copy).opacity }, { opacity: 0 }], { duration: DUR.exit, easing: 'ease-out', fill: 'forwards' });
  const done = () => {
    copy.remove();
    if (!root.querySelector(':scope > [data-leaving]')) root.style.isolation = '';
  };
  fade.onfinish = done;
  fade.oncancel = done;
}

/** Liga a lista do `ref`: o que mudou de lugar desliza, o que entrou sobe, o que saiu esmaece. */
export default function useListMotion(ref, resetKey = null) {
  const before = useRef(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !root.offsetWidth) {
      before.current = null;
      return;
    }
    const now = snapshot(root, resetKey);
    const prev = before.current;
    before.current = now;
    if (!prev || prev.root !== root || prev.resetKey !== resetKey || Math.abs(prev.width - now.width) > 24) return;
    if (reducedMotion() || typeof root.animate !== 'function') return;
    const { moved, entered, left } = changesOf(prev.items, now.items);
    if (!moved.length && !entered.length && !left.length) return;

    const box = root.getBoundingClientRect();
    const screen = (it) => ({ x: box.left + it.x - root.scrollLeft, y: box.top + it.y - root.scrollTop });
    const seen = (it) => {
      const { x, y } = screen(it);
      return y + it.h > 0 && y < window.innerHeight && x + it.w > 0 && x < window.innerWidth;
    };
    for (const { key, dx, dy } of moved) {
      const it = now.items.get(key);
      if (seen(it) || seen(prev.items.get(key))) it.el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: DUR.slide, easing: EASE });
    }
    for (const key of entered) {
      const it = now.items.get(key);
      if (seen(it)) it.el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: getComputedStyle(it.el).opacity, transform: 'none' }], { duration: DUR.enter, easing: EASE });
    }
    const gone = left.map((key) => prev.items.get(key)).filter((it) => it.h > 0 && !it.el.isConnected && seen(it));
    for (const it of gone) fadeOut(root, it, screen(it));
    const closed = prev.height - now.height;
    if (gone.length && closed > 1) {
      const margin = parseFloat(getComputedStyle(root).marginBottom) || 0;
      root.animate([{ marginBottom: `${margin + closed}px` }, { marginBottom: `${margin}px` }], { duration: DUR.slide, easing: EASE });
    }
  });
}
