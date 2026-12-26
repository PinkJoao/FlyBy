// =============================================================================
// FlipCard: um cartão que vira no próprio lugar
// =============================================================================
// O QUE FAZ
//   Tocado, o cartão vira e mostra o verso: os botões ou os números dele, sem empurrar a página (DDL-0484, no lugar do cartão que crescia).
//   Tocar de novo, no nome do verso ou em qualquer lugar dele que não seja um controle, o desvira. Tocar fora ou Esc também.
//
// FUNÇÕES
//   FlipCard(props): `front` e `back` são o conteúdo das duas faces e `label`, o nome no alto do verso. Sem `back`, o toque faz o `onTap`
//     (abre uma janela) ou o `onRoll` (rola). `flip` é a identidade na troca de modo (data-flip). `summary` vai ao lado do nome, no verso.
//     `wave` é o valor que, ao mudar, acende o cartão (useWave).
//
// DECISÕES E ARMADILHAS
//   - Um cartão virado por vez, em toda a tela: virar outro desvira o anterior.
//   - As duas faces ocupam a mesma célula: o cartão tem a altura da maior, e virar não muda o tamanho de nada.
//   - A face escondida fica com `visibility: hidden`: nem o foco nem o leitor de tela a acham. O foco de quem usa o teclado acompanha a virada.
//   - Tocar fora é pelo `click`, não pelo `pointerdown`: rolar a página com o dedo não desvira.
//   - `data-flip-front` marca a frente que vira: os testes viram um cartão por vez.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import useWave from '../../hooks/useWave';
import RollButton from '../play/RollButton';
import Icon from './Icon';
import styles from './FlipCard.module.css';

let turnedBack = null;

/**
 * Um cartão que vira.
 * @param {{ label: string, front: any, back?: any, summary?: any, onTap?: Function|null, onRoll?: Function|null, title?: string, ariaLabel?: string, flip?: string, className?: string, touched?: boolean, wave?: string|number }} props
 */
export default function FlipCard({ label, front, back = null, summary = null, onTap = null, onRoll = null, title, ariaLabel, flip, className = '', touched = false, wave }) {
  const [on, setOn] = useState(false);
  const box = useRef(null);
  const follow = useRef(false);
  const light = useRef(null);
  useWave(light, wave);
  const turn = (next) => {
    follow.current = !!box.current?.contains(document.activeElement);
    setOn(next);
  };

  useEffect(() => {
    if (follow.current) box.current?.querySelector(on ? '[data-flip-back]' : '[data-flip-front]')?.focus({ preventScroll: true });
    follow.current = false;
    if (!on) return undefined;
    const close = () => setOn(false);
    turnedBack?.();
    turnedBack = close;
    const away = (e) => !box.current?.contains(e.target) && close();
    document.addEventListener('click', away);
    return () => {
      document.removeEventListener('click', away);
      if (turnedBack === close) turnedBack = null;
    };
  }, [on]);

  const glow = <span ref={light} className={styles.glow} aria-hidden="true" />;
  const face = `${styles.face} ${styles.front} ${touched ? styles.touched : ''}`;
  const card = [styles.card, on && back && styles.on, className].filter(Boolean).join(' ');
  const marks = { ref: box, className: card, ...(flip ? { 'data-flip': flip, 'data-flip-scale': '' } : {}) };
  if (!back) {
    return (
      <div {...marks}>
        {onRoll
          ? <RollButton className={face} press title={title} onRoll={onRoll}>{front}</RollButton>
          : <button type="button" className={face} title={title} aria-label={ariaLabel} onClick={onTap}>{front}</button>}
        {glow}
      </div>
    );
  }
  return (
    <div {...marks} onKeyDown={(e) => on && e.key === 'Escape' && (e.stopPropagation(), turn(false))}>
      <div className={styles.inner}>
        <button type="button" className={face} title={title} aria-label={ariaLabel} data-flip-front="" aria-expanded={on} onClick={() => turn(true)}>
          <span className={styles.corner} aria-hidden="true"><Icon name="flipCard" /></span>
          {front}
        </button>
        <div className={`${styles.face} ${styles.back}`} onClick={(e) => !e.target.closest('button, input, a, label') && turn(false)}>
          <button type="button" className={styles.turn} data-flip-back="" title="Turn it back" aria-label={`${label}: turn it back`} onClick={() => turn(false)}>
            <span className={styles.name}>{label}</span>
            {summary != null && <span className={styles.summary}>{summary}</span>}
            <Icon name="flipCard" />
          </button>
          {back}
        </div>
      </div>
      {glow}
    </div>
  );
}
