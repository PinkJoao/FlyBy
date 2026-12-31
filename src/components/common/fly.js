// =============================================================================
// fly: uma peça que voa de um lugar da tela a outro
// =============================================================================
// O QUE FAZ
//   Copia um desenho (o dado de um botão, um dardo) para cima de tudo e o leva até um ponto, girando, enquanto a tela segue: o dado sai do
//   botão e vira o dado que rola; os dardos saem de quem lança e batem em quem levou.
//
// FUNÇÕES
//   centerOf(el): o centro de um elemento, ou o da tela.
//   fly(el, { to, from, scale, spin, delay, ms, fade }): voa uma cópia de `el`; `to` e `from`, pontos { x, y } (de fábrica, o centro da tela e o lugar de
//     `el`). Devolve a promessa de que chegou (na hora, com a ficha quieta).
//   thump(el): o baque de quem levou.
//
// DECISÕES E ARMADILHAS
//   - Nada espera por ela: a rolagem sai no toque, e a peça só acompanha. A cópia não recebe toque nem existe para o leitor de tela.
//   - Com movimento reduzido ou a ficha quieta (motion.calm), nada voa.
// -----------------------------------------------------------------------------

import { DUR, EASE, calm, play } from '../../motion';

/** O centro de um elemento, ou o da tela. */
export function centerOf(el) {
  const r = el?.getBoundingClientRect?.();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

/** Leva uma cópia de `el` até um ponto. */
export function fly(el, { to = centerOf(null), from = centerOf(el), scale = 2, spin = 540, delay = 0, ms = DUR.big, fade = true } = {}) {
  if (!el?.getBoundingClientRect || calm()) return Promise.resolve();
  const { width, height } = el.getBoundingClientRect();
  const copy = el.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.removeAttribute('role');
  Object.assign(copy.style, { position: 'fixed', left: `${from.x - width / 2}px`, top: `${from.y - height / 2}px`, width: `${width}px`, height: `${height}px`, margin: 0, zIndex: 2000, pointerEvents: 'none', animation: 'none' });
  document.body.append(copy);
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const lift = Math.min(60, Math.hypot(dx, dy) / 4);
  const run = copy.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - lift}px) rotate(${spin * 0.6}deg) scale(${1 + (scale - 1) * 0.6})`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(${scale})`, opacity: fade ? 0 : 1 },
  ], { duration: ms, delay, easing: EASE, fill: 'both' });
  return run.finished.catch(() => {}).then(() => copy.remove());
}

/** O baque de quem levou. */
export const thump = (el) => play(el, [{ transform: 'none' }, { transform: 'translateX(-5px) rotate(-4deg)' }, { transform: 'translateX(4px) rotate(3deg)' }, { transform: 'none' }], { duration: DUR.enter });
