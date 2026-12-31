// =============================================================================
// SessionHost: o que a sessão faz em qualquer página
// =============================================================================
// O QUE FAZ
//   Montado uma vez, no App: retoma a sessão depois de recarregar, mostra por cima de tudo quem pede para entrar (mestre) e o que o
//   mestre pede (jogador), mantém a ficha dele respondendo, leva a cena em jogo à mesa, avisa a vez do jogador, segura a tela acesa e guarda que a ligação já
//   funcionou neste aparelho.
//
// FUNÇÕES
//   SessionHost(): os cartões por cima da página, ou nada.
//
// DECISÕES E ARMADILHAS
//   - O pedido aparece onde o mestre estiver (no combate, numa cena): quem chega atrasado não espera ele voltar ao Party.
//   - A tela acesa é o que mantém o celular ligado à mesa sem quedas; o jogador pode desligar isso nas configurações.
//   - A vez é avisada com texto e, onde o aparelho deixa, uma vibração curta: o jogador espera com o celular na mesa.
// -----------------------------------------------------------------------------

import { lazy, Suspense, useEffect, useEffectEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { yourTurn } from '../../engine/sessionTable';
import useWakeLock from '../../hooks/useWakeLock';
import { nearbyWorks } from '../../session/nearby';
import useSessionStore, { isOver, resumeSession } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import { notify } from '../common/notify';
import AskCards from './AskCards';
import PlayerCalls from './PlayerCalls';
import SessionTable from './SessionTable';
import styles from './Session.module.css';

const SessionSheet = lazy(() => import('./SessionSheet'));

export default function SessionHost() {
  const { pathname } = useLocation();
  const keepAwake = useSettingsStore((s) => s.keepAwake);
  const asking = useSessionStore((s) => !!s.host?.asks.length && !s.inviting);
  const inSession = useSessionStore((s) => !!s.host || (!!s.guest && !['ended', 'refused'].includes(s.guest.status)));
  const campaignId = useSessionStore((s) => s.host?.campaignId);
  const scene = useSessionStore((s) => s.host?.scene);
  const turn = useSessionStore((s) => (yourTurn(s.guest?.table) ? `${s.guest.table.fight}|${s.guest.table.round}` : null));
  const said = useSessionStore((s) => s.guest?.said);
  const playing = useSessionStore((s) => !!s.guest && !isOver(s.guest.status));
  const works = useSessionStore((s) => s.guest?.status === 'on' || Object.values(s.host?.seats ?? {}).some((x) => x.state === 'connected'));

  useWakeLock(inSession && keepAwake);
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') resumeSession({ asHost: true }); };
    resumeSession({ asHost: true });
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  useEffect(() => {
    if (works) nearbyWorks();
  }, [works]);

  const callTurn = useEffectEvent(() => {
    if (!pathname.startsWith('/play/')) notify('Your turn');
    navigator.vibrate?.(200);
  });
  useEffect(() => {
    if (turn) callTurn();
  }, [turn]);

  useEffect(() => {
    if (said) notify(said.text);
  }, [said]);

  return (
    <>
      {scene && <SessionTable campaignId={campaignId} scene={scene} />}
      {asking && createPortal(<div className={styles.float}><AskCards /></div>, document.body)}
      {playing && <Suspense fallback={null}><SessionSheet /></Suspense>}
      <PlayerCalls />
    </>
  );
}
