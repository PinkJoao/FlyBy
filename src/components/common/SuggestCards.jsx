// =============================================================================
// SuggestCards: três cartas viradas para baixo, cada uma com uma sugestão
// =============================================================================
// O QUE FAZ
//   O baralho dá três cartas, uma a uma. Tocar vira a carta e a escolhe; dá para virar as três e ficar com a que quiser. "Keep it" leva a
//   escolhida para a ficha. "Draw again" desvira, recolhe, embaralha e dá outras três.
//
// FUNÇÕES
//   ended(list): espera as animações acabarem.
//   SuggestCards({ icon, draw, onPick, own }): o conteúdo da janela; `draw(seen)` devolve até três frases ainda não vistas. Com `onPick`,
//     as cartas ficam na própria página (o guia): virar já escolhe, tocar de novo desfaz, sem baralho nem "Keep it"; `own` é o botão do lado.
//
// DECISÕES E ARMADILHAS
//   - No celular as cartas são deitadas, na largura da janela, uma embaixo da outra; em pé, três lado a lado, só onde cada uma passa de
//     200 px. Cartas estreitas quebravam a frase em doze linhas.
//   - O texto só troca com as cartas recolhidas e viradas para baixo: ninguém vê a frase nova antes de virar.
//   - `busy` segura os toques enquanto as cartas andam. Com o movimento desligado, `play` devolve null e tudo troca na hora.
//   - Quem recolheu as cartas não cancela a animação delas: canceladas, as antigas voltavam inteiras à mesa por um quadro antes das novas.
//    As novas são outros elementos (a `key` leva a rodada) e nascem sem ela.
//   - O verso não diz nada à vista nem ao leitor de tela: a frase só entra na árvore depois de virada.
// -----------------------------------------------------------------------------

import { useLayoutEffect, useRef, useState } from 'react';
import { calm, DUR, play } from '../../motion';
import Button from './Button';
import { useDialogClose } from './dialogContext';
import Icon from './Icon';
import PanelFoot from './PanelFoot';
import styles from './SuggestCards.module.css';

const TILT = [-9, 5, 10];

/** Espera as animações acabarem (as canceladas também). */
const ended = (list) => Promise.all(list.filter(Boolean).map((a) => a.finished.catch(() => {})));

/** O baralho e as três cartas. */
export default function SuggestCards({ icon, draw, onPick = null, own = null }) {
  const close = useDialogClose();
  const [hand, setHand] = useState(() => ({ round: 0, cards: draw([]) }));
  const [turned, setTurned] = useState([]);
  const [chosen, setChosen] = useState(null);
  const [busy, setBusy] = useState(false);
  const seen = useRef([]);
  const deck = useRef(null);
  const table = useRef(null);
  const slots = () => [...(table.current?.children ?? [])];

  /** O caminho do baralho até o lugar de uma carta. */
  const fromDeck = (slot, i) => {
    if (!deck.current) return `translateY(-18px) rotate(${TILT[i % 3] / 3}deg) scale(0.92)`;
    const [a, b] = [deck.current.getBoundingClientRect(), slot.getBoundingClientRect()];
    const [x, y] = [a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2];
    return `translate(${x}px, ${y}px) rotate(${TILT[i % 3]}deg) scale(0.35)`;
  };

  useLayoutEffect(() => {
    seen.current = [...seen.current, ...hand.cards];
    slots().forEach((slot, i) => play(slot, [
      { transform: fromDeck(slot, i), opacity: 0.2 },
      { opacity: 1, offset: 0.4 },
      { transform: 'none', opacity: 1 },
    ], { duration: DUR.big, delay: DUR.tap * (i + 1), fill: 'backwards' }));
  }, [hand]);

  const turn = (i) => {
    if (busy) return;
    const drop = onPick && chosen === i;
    setChosen(drop ? null : i);
    onPick?.(drop ? null : hand.cards[i]);
    if (turned.includes(i)) return;
    setTurned([...turned, i]);
    play(slots()[i], [{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.03)' }, { transform: 'none' }], { duration: DUR.big });
  };

  /** Leva as cartas para o baralho; `but` fica. */
  const gather = (but = null) => ended(slots().map((slot, i) => (i === but ? null : play(slot, [
    { transform: 'none' },
    { opacity: 1, offset: 0.6 },
    { transform: fromDeck(slot, i), opacity: 0 },
  ], { duration: DUR.enter, delay: DUR.tap * 0.4 * i, fill: 'both' }))));

  const again = async () => {
    setBusy(true);
    onPick?.(null);
    setChosen(null);
    setTurned([]);
    if (!calm()) {
      if (turned.length) await new Promise((r) => { setTimeout(r, DUR.enter); });
      await gather();
      if (deck.current) await ended([...deck.current.children].map((card, i) => play(card, [
        { transform: 'none' },
        { transform: `translateX(${i % 2 ? 26 : -26}px) rotate(${i % 2 ? 12 : -12}deg)` },
        { transform: `translateX(${i % 2 ? -6 : 6}px)` },
        { transform: 'none' },
      ], { duration: DUR.big })));
    }
    setHand({ round: hand.round + 1, cards: draw(seen.current) });
    setBusy(false);
  };

  const keep = async () => {
    setBusy(true);
    const slot = slots()[chosen];
    await Promise.all([gather(chosen), ended([play(slot, [
      { transform: 'none' },
      { transform: 'scale(1.05)', boxShadow: '0 0 0 4px var(--accent-border)' },
      { transform: 'translateY(-26px) scale(1.02)', opacity: 0 },
    ], { duration: DUR.big, fill: 'forwards' })])]);
    close(hand.cards[chosen]);
  };

  const redraw = <Button onClick={again} disabled={busy}><Icon name="drawCards" /> Draw again</Button>;
  return (
    <div className={onPick ? `${styles.panel} ${styles.inline}` : styles.panel}>
      {!onPick && <div className={styles.top}>
        <span ref={deck} className={styles.deck} aria-hidden="true">
          {[0, 1, 2].map((i) => <span key={i} className={styles.mini}><Icon name={icon} /></span>)}
        </span>
        <p>{turned.length ? 'Turn the others too, or keep the one you picked. You can change the words later.' : 'Turn a card to see what it says.'}</p>
      </div>}
      <div ref={table} className={styles.table}>
        {hand.cards.map((text, i) => {
          const up = turned.includes(i);
          return (
            <button
              key={`${hand.round}-${i}`}
              type="button"
              className={[styles.card, up && styles.up, chosen === i && styles.chosen].filter(Boolean).join(' ')}
              aria-pressed={chosen === i}
              aria-label={up ? undefined : `Turn card ${i + 1}`}
              onClick={() => turn(i)}
              data-suggest-card={up ? 'up' : 'down'}
            >
              <span className={styles.inner}>
                <span className={styles.back} aria-hidden="true"><span className={styles.seal}><Icon name={icon} /></span></span>
                <span className={styles.face} aria-hidden={!up} data-entries>
                  <span className={styles.says}>{text}</span>
                  <span className={styles.check} aria-hidden="true"><Icon name="check" /></span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {onPick ? <div className={styles.acts}>{redraw}{own}</div> : (
        <PanelFoot>
          {redraw}
          <Button variant="primary" onClick={keep} disabled={busy || chosen == null}>Keep it</Button>
        </PanelFoot>
      )}
    </div>
  );
}
