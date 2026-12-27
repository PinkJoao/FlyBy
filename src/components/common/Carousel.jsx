// =============================================================================
// Carousel: o trilho de cartões do app (os seletores)
// =============================================================================
// O QUE FAZ
//   Um cartão por vez no centro, os vizinhos espiando nas bordas, e a navegação: deslizar,
//   as setas, as teclas e o toque num vizinho (que o traz ao centro). Quem chama desenha cada
//   vaga (`renderSlot(i, active)`) e guarda o índice (`index`, `onIndex`). Saiu do
//   SelectorCarousel para a aba Turn da cena usar o MESMO carrossel (a aba saiu com a página de combate) (uma peça por tipo de controle).
//
// FUNÇÕES
//   Carousel(props): o carrossel. `count`, `index`, `onIndex`, `renderSlot(i, active)`,
//     `slotKey(i)`, `label` (o aria-label), `coverLabel(i)` (o do toque num vizinho), `near` (quantos
//     vizinhos são desenhados de cada lado), `fit` ('fill': as vagas ocupam a altura dada, o seletor;
//     'content': a altura é a do cartão do centro), `arrows`, `className`.
//   ownSwipe(target): se o gesto começou num lugar que rola de lado ou num campo (o deslize é dele).
//
// DECISÕES E ARMADILHAS
//   - O trilho anda pelo `left` (posição relativa), NUNCA por `transform`: um ancestral com transform prende
//     o `position: fixed` dos painéis de dentro (o SelectorPanel da ficha da criatura abria dentro do cartão).
//   - Só as vagas perto do centro (`near`) são desenhadas; as outras são quadros vazios do mesmo tamanho, para
//     o trilho não pular e listas longas (as 179 espécies) não pesarem.
//   - Um pulo maior que `near` (o toque num quadradinho longe) não desliza: o trilho passaria por vagas vazias e o
//     cartão sumia por um instante. O cartão novo aparece no lugar (`data-jump`).
//   - O vizinho é coberto por um botão transparente que o traz ao centro: os controles de dentro dele não
//     recebem clique nem foco (`inert`); o do centro leva `data-active` (os testes de interface o acham por ele).
//   - `data-own-swipe` na janela: a troca de abas da página (useSwipeNav) não pega o deslize do carrossel. O
//     deslize do próprio carrossel ignora o que começa numa faixa que rola de lado (`data-wheel-x`) ou num
//     campo, e pede um gesto mais de lado que de pé.
//   - As teclas de seta não andam o carrossel quando o foco está num campo (o número de um stepper).
//   - Em 'content', os vizinhos são cortados numa altura fixa: senão um vizinho mais alto esticaria a página
//     abaixo do cartão do centro.
//   - As medidas vêm de variáveis: --carousel-peek, --carousel-gap e --carousel-arrows (none ou grid), que
//     quem chama muda por container query (o seletor largo mostra as setas e espia mais).
// -----------------------------------------------------------------------------

import { useRef, useState } from 'react';
import Icon from './Icon';
import styles from './Carousel.module.css';

const FIELD = 'input, textarea, select, [contenteditable="true"]';

/** Se o gesto começou num lugar que rola de lado ou num campo. */
function ownSwipe(target) {
  return !!target?.closest?.(`[data-wheel-x], ${FIELD}`);
}

/**
 * O carrossel de cartões.
 * @param {{ count: number, index: number, onIndex: (i: number) => void, renderSlot: (i: number, active: boolean) => any,
 *   slotKey?: (i: number) => string|number, label?: string, coverLabel?: (i: number) => string, near?: number,
 *   fit?: 'fill'|'content', arrows?: boolean, className?: string }} props
 */
export default function Carousel({ count, index, onIndex, renderSlot, slotKey = (i) => i, label, coverLabel = (i) => `Show ${i + 1}`, near = 2, fit = 'fill', arrows = true, className }) {
  const at = Math.max(0, Math.min(index, count - 1));
  const go = (i) => onIndex(Math.max(0, Math.min(count - 1, i)));
  const start = useRef(null);
  const [move, setMove] = useState({ at, jump: false });
  if (move.at !== at) setMove({ at, jump: Math.abs(at - move.at) > near });

  const onTouchStart = (e) => {
    const t = e.touches[0];
    start.current = ownSwipe(e.target) ? null : { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? at + 1 : at - 1);
  };
  const onKeyDown = (e) => {
    if (e.target.closest?.(FIELD)) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(at - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(at + 1);
    }
  };

  return (
    <div
      className={[styles.viewport, className].filter(Boolean).join(' ')}
      data-fit={fit}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      data-own-swipe=""
      aria-roledescription="carousel"
      aria-label={label ? `${label}: ${at + 1} of ${count}` : undefined}
    >
      <div className={styles.track} data-jump={move.jump ? '' : undefined} style={{ '--i': at }}>
        {Array.from({ length: count }, (_, i) => {
          const drawn = Math.abs(i - at) <= near;
          const active = i === at;
          return (
            <div key={slotKey(i)} className={active ? `${styles.slot} ${styles.slotActive}` : styles.slot}>
              {drawn && (
                <div className={styles.inner} inert={active ? undefined : true} data-active={active ? '' : undefined}>
                  {renderSlot(i, active)}
                </div>
              )}
              {drawn && !active && <button type="button" className={styles.cover} onClick={() => go(i)} aria-label={coverLabel(i)} />}
            </div>
          );
        })}
      </div>
      {arrows && at > 0 && (
        <button type="button" className={`${styles.arrow} ${styles.prev}`} onClick={() => go(at - 1)} aria-label="Previous">
          <Icon name="chevronLeft" />
        </button>
      )}
      {arrows && at < count - 1 && (
        <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={() => go(at + 1)} aria-label="Next">
          <Icon name="chevronRight" />
        </button>
      )}
    </div>
  );
}
