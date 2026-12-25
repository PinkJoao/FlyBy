// =============================================================================
// UpdateOverlay: a versão nova do app, que entra sozinha num momento calmo
// =============================================================================
// O QUE FAZ
//   Pergunta ao appUpdate o que fazer com a versão que chegou: entrar na hora (ninguém tocou em nada desde que o app abriu ou voltou),
//   contar dez segundos na tela, ou esperar. A tela da contagem é o rosto da abertura (WaitFace) com o anel, "Update now" e "Later".
//   Depois da recarga, devolve a rolagem e diz que o app está atualizado (DDL-0479).
//
// FUNÇÕES
//   UpdateOverlay(): decide, conta e mostra.
//   Counting({ until, onLater }): a tela da contagem.
//   typing(): o foco está num campo?
//
// DECISÕES E ARMADILHAS
//   - Montado pelo main, FORA do App: o App troca a tela inteira enquanto checa ou baixa os dados e a versão nova tem de valer em
//     qualquer tela.
//   - Espera enquanto houver uma janela aberta, um campo em foco, um dado na tela, um combate (`holdUpdate`) ou uma sessão: a recarga
//     derruba a ligação por instantes, e a mesa inteira vê. Quem espera ou adia tem o ponto e o "Update now" no menu (AppMenu).
//   - Tocar em qualquer outro ponto, o Escape e o voltar adiam (DDL-0318). O foco vai para a tela e não para o botão (um Enter de quem
//     digitava recarregaria o app), e nos primeiros ARM_MS nenhum toque vale.
//   - O tempo é um prazo, não uma soma de segundos: numa aba em segundo plano os temporizadores param, e na volta ela já entra.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { COUNT_S, applyUpdate, getUpdateState, isHeld, nextStep, postponeUpdate, subscribeUpdate, usage } from '../../appUpdate';
import { useBackLayer, useLayersOpen } from '../../hooks/useBack';
import { cameBack, restoreScroll } from '../../keepPlace';
import { diceUp } from '../../session/curtain';
import useSessionStore, { isOver } from '../../store/sessionStore';
import Button from './Button';
import WaitFace from './WaitFace';
import { notify } from './notify';
import styles from './UpdateOverlay.module.css';

const ARM_MS = 400;
const ASK_MS = 1000;

/** O foco está num campo? */
const typing = () => !!document.activeElement?.matches?.('input, textarea, select, [contenteditable="true"]');

/** A tela da contagem. */
function Counting({ until, onLater }) {
  const ref = useRef(null);
  const [left, setLeft] = useState(COUNT_S);
  useBackLayer(true, onLater);

  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('[data-face]')?.focus();
    const tick = setInterval(() => {
      const ms = until - Date.now();
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms > 0) return;
      clearInterval(tick);
      applyUpdate({ alone: true });
    }, 200);
    return () => {
      clearInterval(tick);
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, [until]);

  const armed = () => until - Date.now() <= COUNT_S * 1000 - ARM_MS;
  return createPortal(
    <div ref={ref}>
      <WaitFace
        top
        seconds={COUNT_S}
        className={styles.screen}
        data-face=""
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        aria-describedby="update-text"
        onClick={() => armed() && onLater()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') onLater();
        }}
      >
        <h2 id="update-title" className={styles.title}>A new version is here</h2>
        <p id="update-text" className={styles.text}>
          FlyBy updates in <strong className={styles.left}>{left}</strong>
        </p>
        <Button
          variant="primary"
          size="lg"
          block
          onPage
          onClick={(e) => {
            e.stopPropagation();
            if (armed()) applyUpdate();
          }}
        >
          Update now
        </Button>
        <Button variant="link" className={styles.later} onClick={(e) => { e.stopPropagation(); if (armed()) onLater(); }}>Later</Button>
      </WaitFace>
    </div>,
    document.body,
  );
}

/** A versão nova: entra, conta ou espera. */
export default function UpdateOverlay() {
  const { ready, later } = useSyncExternalStore(subscribeUpdate, getUpdateState);
  const layers = useLayersOpen();
  const inSession = useSessionStore((s) => !!s.host || (!!s.guest && !isOver(s.guest.status)));
  const [until, setUntil] = useState(null);

  useEffect(() => {
    if (!cameBack()) return;
    restoreScroll();
    notify('FlyBy is up to date');
  }, []);

  useEffect(() => {
    if (!ready || later || until) return undefined;
    let timer = null;
    const ask = () => {
      const busy = layers > 0 || inSession || isHeld() || diceUp() || typing();
      const step = nextStep({ ready, later, busy, ...usage() }, Date.now());
      if (step === 'enter') applyUpdate({ alone: true });
      else if (step === 'count') setUntil(Date.now() + COUNT_S * 1000);
      else timer = setTimeout(ask, step ?? ASK_MS);
    };
    timer = setTimeout(ask, 0);
    return () => clearTimeout(timer);
  }, [ready, later, until, layers, inSession]);

  const postpone = () => {
    setUntil(null);
    postponeUpdate();
  };
  return ready && until ? <Counting until={until} onLater={postpone} /> : null;
}
