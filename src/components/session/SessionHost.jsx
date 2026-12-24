// =============================================================================
// SessionHost: o que a sessão faz em qualquer página
// =============================================================================
// O QUE FAZ
//   Montado uma vez, no App: retoma a sessão depois de recarregar, mostra por cima de tudo quem pede para entrar, segura a tela
//   acesa e guarda que a ligação já funcionou neste aparelho.
//
// FUNÇÕES
//   SessionHost(): os pedidos por cima da página, ou nada.
//
// DECISÕES E ARMADILHAS
//   - O pedido aparece onde o mestre estiver (no combate, numa cena): quem chega atrasado não espera ele voltar ao Party.
//   - A tela acesa é o que mantém o celular ligado à mesa sem quedas; o jogador pode desligar isso nas configurações.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import useWakeLock from '../../hooks/useWakeLock';
import { nearbyWorks } from '../../session/nearby';
import useSessionStore, { resumeSession } from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import AskCards from './AskCards';
import styles from './Session.module.css';

export default function SessionHost() {
  const experimental = useSettingsStore((s) => s.experimental);
  const keepAwake = useSettingsStore((s) => s.keepAwake);
  const asking = useSessionStore((s) => !!s.host?.asks.length && !s.inviting);
  const inSession = useSessionStore((s) => !!s.host || (!!s.guest && !['ended', 'refused'].includes(s.guest.status)));
  const works = useSessionStore((s) => s.guest?.status === 'on' || Object.values(s.host?.seats ?? {}).some((x) => x.state === 'connected'));

  useWakeLock(inSession && keepAwake);
  useEffect(() => {
    resumeSession({ asHost: experimental });
  }, [experimental]);
  useEffect(() => {
    if (works) nearbyWorks();
  }, [works]);

  if (!asking) return null;
  return createPortal(<div className={styles.float}><AskCards /></div>, document.body);
}
