// =============================================================================
// usePageTravel: o retrato e o nome viajam do card do personagem ao topo da ficha, e de volta
// =============================================================================
// O QUE FAZ
//   Fica entre o router e as rotas (App.jsx): devolve o endereço que a tela deve mostrar. Quase sempre é o do router, na hora.
//   Quando se vai da Home à ficha ou ao jogo pelo card (`navigate(url, { state: TRAVEL })`), ou se volta de lá para a Home por
//   qualquer caminho, a troca de página acontece dentro de uma View Transition: as duas peças marcadas com `data-travel`
//   (portrait, name) vão do lugar antigo ao novo e o resto da página entra esmaecendo, como sempre.
//   Na volta, a lista rola até o card do personagem, com ou sem animação.
//
//   Entre as telas de uma cena em Play (a cena, o combate, a ficha de uma criatura dela, a cena seguinte), a tela antiga fica à vista até a nova estar
//   pronta, e as duas se cruzam, com a ordem, o histórico e o pé indo cada um ao seu lugar.
//
// FUNÇÕES
//   TRAVEL: o `state` de quem abre a ficha pelo card.
//   travelOf(from, to): o id do personagem que viaja entre dois endereços do router, ou null.
//   usePageTravel(location): o endereço que a tela mostra agora. Por dentro, arrive: troca a página e rola a lista.
//   betweenScenes(from, to): se os dois endereços são telas de uma cena em Play. crossScenes(arrive, native): a View Transition entre elas.
//   pageReady(): espera a tela nova marcar que está pronta (`data-page-ready`), até READY_MS.
//   settled(): a troca de tela que acabou de começar chegou ao fim (para abrir uma janela só depois dela).
//   play(id, arrive): a View Transition; devolve false quando não há (sem a API, "reduzir movimento", gesto do sistema).
//   tagPiece(el, piece, tagged): dá o nome da viagem a uma peça, e a guarda para clearTags(tagged) tirá-lo. sceneName(): o nome da cena à vista.
//   cardOf(id): o card do personagem na Home, ou null.
//   piecesOf(id): as peças à vista, { portrait, name }: as do card na Home, as do topo na ficha.
//   inSight(el): se o meio do elemento está na tela e dentro do que rola em volta dele.
//   wraps(el): se o nome quebrou em mais de uma linha.
//   textWidth(el): a largura do texto do nome (num título ou num campo).
//   scrollToCard(card): põe o card no meio da lista (ou do carrossel) quando ele ficou fora da vista.
//
// DECISÕES E ARMADILHAS
//   - Aqui, e não em cada botão: o voltar do celular e o do navegador não passam por botão nenhum, e quando o popstate
//     chega o router já está trocando a página. Segurar o endereço ANTIGO na tela até a foto é o que dá tempo de tirá-la.
//   - A ida só viaja quando sai do card: criar e importar também abrem a ficha, e ali não há card de onde sair.
//   - Só viaja o que está à vista dos DOIS lados: com a ficha rolada, a volta só esmaece. Uma peça marcada de um lado só
//     apareceria parada no meio da tela.
//   - O nome vai com a caixa do tamanho do TEXTO: na ficha ele é um campo da largura da página, e no celular o texto fica no
//     centro dele; sem isso as duas fotos do nome não se alinham.
//   - A caixa encolhida fica onde o texto ESTAVA (`translate`), medido, e não onde a tela a põe: dentro do NameDice ela encostava à
//     esquerda, e no celular o nome viajava até a borda e pulava para o centro no fim.
//   - O nome que no card quebra em duas linhas não casa com o da ficha, de uma só: com `data-travel-lines` no <html> o antigo
//     some antes de o novo aparecer, em vez de os dois se cruzarem dobrados.
//   - Só as duas peças entram na foto (`data-travel-page` no <html> tira a página dela). Com a página inteira fotografada, a
//     tela antiga e a nova se cruzavam mais bonito, mas no Chromium e no WebKit o que está na foto não recebe toque: por
//     0,4 s nenhum botão nem a rolagem da tela nova respondia. Também é menos para um celular fraco desenhar.
//   - Um gesto de voltar que o próprio navegador já anima (`hasUAVisualTransition`) não ganha a segunda animação.
//   - Os nomes da transição são postos só durante a troca: um nome repetido na página a cancela.
//   - Voltar antes de a ida acabar: a viagem nova limpa a anterior antes de começar (`endTrip`), senão o fim atrasado dela
//     apagaria os nomes que a nova acabou de pôr, nas mesmas peças.
//   - Entre as telas da cena a página inteira entra na foto: sem isso a tela apagava e acendia, vazia, enquanto a nova lia os dados. O toque perdido são os
//     0,24 s da troca. As animações de entrada da própria tela terminam na hora (`finish`): duas entradas juntas tremiam. Encurtá-las no CSS mexia também nas da
//     tela antiga, que saía vazia na foto.
//   - Da cena ao combate o nome da cena encolhe até a linha do alto, a cena recua e a ficha sobe; na volta, o contrário (motion.css, `data-scene-part`).
//   - A tela antiga espera a nova até READY_MS: com 600 ms, um aparelho lento ainda mostrava a página vazia no meio.
//   - Dentro da troca o navegador não desenha: nada de requestAnimationFrame para esperar a tela nova, só o MutationObserver.
//   - A animação está em motion.css (travel-portrait, travel-name).
// -----------------------------------------------------------------------------

import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigationType } from 'react-router-dom';
import { DUR, reducedMotion } from '../motion';
import { imagesReady } from '../components/common/imagesReady';

/** O `state` de quem abre a ficha pelo card. */
export const TRAVEL = { fromCard: true };

const SHEET = /^\/(?:build|play)\/([^/]+)$/;
const IN_SCENE = /^\/adventure\/[^/]+\/play\/scene\//;
const PIECES = ['portrait', 'name'];
const READY_MS = 1200;
let trip = null;

let nativeSwipe = false;
let endTrip = null;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (e) => {
    nativeSwipe = e.hasUAVisualTransition === true;
  });
}

/** O id do personagem que viaja entre dois endereços, ou null. */
export function travelOf(from, to) {
  if (from.pathname === '/' && to.state?.fromCard) return SHEET.exec(to.pathname)?.[1] ?? null;
  if (to.pathname === '/') return SHEET.exec(from.pathname)?.[1] ?? null;
  return null;
}

/** Espera a troca de tela que acabou de começar, se houver uma. */
export async function settled() {
  await new Promise((done) => {
    setTimeout(done, DUR.tap);
  });
  await trip;
}

/** Os dois endereços são telas de uma cena em Play? */
export function betweenScenes(from, to) {
  return from.pathname !== to.pathname && IN_SCENE.test(from.pathname) && IN_SCENE.test(to.pathname);
}

/** O endereço que a tela mostra: o do router, ou o anterior enquanto a transição tira a foto. */
export default function usePageTravel(location) {
  const popped = useNavigationType() === 'POP';
  const [shown, setShown] = useState(location);
  const moving = useRef(false);
  const id = travelOf(shown, location);
  const inScene = betweenScenes(shown, location);
  const travels = !!id || inScene;
  if (!travels && shown !== location) setShown(location);

  const arrive = useEffectEvent(() => {
    moving.current = false;
    flushSync(() => setShown(location));
    if (location.pathname === '/') scrollToCard(cardOf(id));
  });

  useLayoutEffect(() => {
    if (!travels || moving.current) return;
    moving.current = true;
    const native = popped && nativeSwipe;
    if (!(inScene ? crossScenes(() => arrive(), native) : play(id, () => arrive(), native))) queueMicrotask(() => arrive());
  }, [id, inScene, travels, popped]);

  return travels ? shown : location;
}

/** Espera a tela nova estar pronta, sem passar do limite. */
function pageReady() {
  const there = () => document.querySelector('[data-page-ready]');
  if (there()) return Promise.resolve();
  return new Promise((done) => {
    const seen = new MutationObserver(() => there() && end());
    const t = setTimeout(end, READY_MS);
    function end() {
      seen.disconnect();
      clearTimeout(t);
      done();
    }
    seen.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-page-ready'] });
  });
}

/** Dá a uma peça o nome da viagem; o nome escrito fica do tamanho do texto. */
function tagPiece(el, piece, tagged) {
  tagged.push([el, el.style.width, el.style.translate]);
  el.style.viewTransitionName = `travel-${piece}`;
  if (piece !== 'name') return;
  if (wraps(el)) document.documentElement.dataset.travelLines = '';
  const was = el.getBoundingClientRect();
  const width = textWidth(el);
  el.style.width = `${width}px`;
  const off = was.left + (getComputedStyle(el).textAlign === 'center' ? (was.width - width) / 2 : 0) - el.getBoundingClientRect().left;
  if (Math.abs(off) > 0.5) el.style.translate = `${off}px`;
}

/** Tira os nomes da viagem. */
function clearTags(tagged) {
  delete document.documentElement.dataset.travelLines;
  for (const [el, width, translate] of tagged) {
    el.style.viewTransitionName = '';
    el.style.width = width;
    el.style.translate = translate;
  }
}

/** O nome da cena à vista: o grande, na cena, ou o da linha do alto, no combate. */
function sceneName() {
  const el = document.querySelector('[data-scene-name]');
  return el && inSight(el) ? el : null;
}

/** A View Transition entre as telas de uma cena; false quando não há. */
function crossScenes(arrive, native) {
  if (native || !document.startViewTransition || reducedMotion()) return false;
  endTrip?.();
  const root = document.documentElement;
  root.dataset.travelScene = '';
  const tagged = [];
  const old = sceneName();
  if (old) tagPiece(old, 'name', tagged);
  const clear = () => {
    if (endTrip !== clear) return;
    endTrip = null;
    delete root.dataset.travelScene;
    clearTags(tagged);
  };
  endTrip = clear;
  const vt = document.startViewTransition(async () => {
    arrive();
    await pageReady();
    for (const a of document.getAnimations()) if (a.effect?.target?.matches?.('.motion-page, .motion-rise, .motion-pop, .motion-next, .motion-prev')) a.finish();
    const now = sceneName();
    if (old && now) tagPiece(now, 'name', tagged);
  });
  vt.ready.catch(() => {});
  trip = vt.finished.then(clear, clear);
  return true;
}

/** A View Transition da troca de página; false quando não há. */
function play(id, arrive, native) {
  if (native || !document.startViewTransition || reducedMotion()) return false;
  endTrip?.();
  const root = document.documentElement;
  const tagged = [];
  const old = piecesOf(id);
  if (!old.portrait && !old.name) return false;
  root.dataset.travelPage = '';
  for (const piece of PIECES) if (old[piece]) tagPiece(old[piece], piece, tagged);
  const clear = () => {
    if (endTrip !== clear) return;
    endTrip = null;
    delete root.dataset.travelPage;
    clearTags(tagged);
  };
  endTrip = clear;
  const vt = document.startViewTransition(async () => {
    arrive();
    await imagesReady([document.querySelector('[data-travel="portrait"]')]);
    const now = piecesOf(id);
    for (const piece of PIECES) if (old[piece] && now[piece]) tagPiece(now[piece], piece, tagged);
  });
  vt.ready.catch(() => {});
  vt.finished.then(clear, clear);
  return true;
}

/** O card do personagem na Home. */
function cardOf(id) {
  return document.querySelector(`li[data-motion-key="${CSS.escape(id)}"]`);
}

/** As peças à vista: as do card na Home, as do topo na ficha. */
function piecesOf(id) {
  const root = cardOf(id) ?? document;
  return Object.fromEntries(PIECES.map((piece) => {
    const el = root.querySelector(`[data-travel="${piece}"]`);
    return [piece, el && inSight(el) ? el : null];
  }));
}

/** Se o meio do elemento está na tela e dentro do que rola em volta dele. */
function inSight(el) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  for (let box = el.parentElement; box; box = box.parentElement) {
    if (getComputedStyle(box).overflow === 'visible') continue;
    const b = box.getBoundingClientRect();
    if (x < b.left || x > b.right || y < b.top || y > b.bottom) return false;
  }
  return true;
}

/** Se o nome quebrou em mais de uma linha. */
function wraps(el) {
  return el.getBoundingClientRect().height > 1.5 * parseFloat(getComputedStyle(el).lineHeight);
}

/** A largura do texto do nome, num título ou num campo. */
function textWidth(el) {
  const room = el.getBoundingClientRect().width;
  if (el.value === undefined) {
    const range = document.createRange();
    range.selectNodeContents(el);
    return Math.min(room, Math.ceil(range.getBoundingClientRect().width));
  }
  const css = getComputedStyle(el);
  const pen = document.createElement('canvas').getContext('2d');
  pen.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  return Math.min(room, Math.ceil(pen.measureText(el.value || el.placeholder).width) + 2);
}

/** Põe o card no meio da lista (ou do carrossel) quando ele ficou fora da vista. */
function scrollToCard(card) {
  if (!card || inSight(card)) return;
  for (let box = card.parentElement; box; box = box.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(box);
    const c = card.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (overflowY === 'auto' && box.scrollHeight > box.clientHeight) box.scrollTop += c.top - b.top - (b.height - c.height) / 2;
    if (overflowX === 'auto' && box.scrollWidth > box.clientWidth) box.scrollLeft += c.left - b.left - (b.width - c.width) / 2;
  }
}
