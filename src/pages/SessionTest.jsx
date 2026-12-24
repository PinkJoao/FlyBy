// =============================================================================
// SessionTest: a tela de teste da ligação entre dois aparelhos (a fase R0 da sessão conectada)
// =============================================================================
// O QUE FAZ
//   Liga dois aparelhos por QR (session/link), mostra o estado e registra cada queda e cada volta, com o caminho que
//   funcionou, para decidir como a sessão se reconecta (docs/MULTIPLAYER-PROPOSAL.md). Não toca em ficha nem em cena.
//   Fica em "Features in development".
//
// FUNÇÕES
//   SessionTest(): a página, por passos: escolher o lado, trocar os códigos, ligar, ligado.
//     start(role): cria a ligação de um lado. run(fn): chama a ligação e mostra o erro dela.
//     onCode(text, by): um código do convite ou da resposta, por 'camera', 'photo' ou 'paste'. copy(text): copia e avisa.
//     report(): o texto do "Copy report" (a hora, o lado, o navegador, os pacotes e o registro).
//   NearbySteps(): os passos para liberar a permissão "Dispositivos próximos". ask(): pede essa permissão ao navegador.
//   PasteCode({ onCode }): o campo do código colado. Step({ title, children }): um card.
//   system(): o sistema e o navegador com a versão de verdade, e a permissão de rede local, para o registro.
//   clock(at): a hora de uma linha do registro. network(): a rede que o navegador diz usar ('wifi', 'cellular'), ou '' se não diz.
//
// DECISÕES E ARMADILHAS
//   - A ligação mora na página: sair dela encerra. Na fase R1 ela sobe para um store acima das rotas.
//   - "Start again" mantém o registro: o que deu errado antes é o que o relatório precisa contar. Um erro de leitura e
//     a saída da tela também entram nele.
//   - Lida a resposta, a tela passa a "Connecting", nunca de volta ao passo 1: parecia que a leitura tinha falhado.
//   - O Android 17 barra o navegador de falar com a rede local, hotspot incluído, sem a permissão "Dispositivos próximos", e só
//     a aplica depois de o navegador ser fechado à força. Os pacotes somem sem erro: a tela só tem o zero recebidos como sinal.
//   - O "Android 10; K" do navegador é um texto fixo: a versão de verdade vem do `userAgentData`, que o Firefox e o Safari não têm.
//   - O relatório não leva endereço de rede nenhum, só o tipo de cada um e da rede (Wi-Fi, dados móveis, VPN).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import Button from '../components/common/Button';
import { alert } from '../components/common/dialog';
import { copyText, notify } from '../components/common/notify';
import QrCode from '../components/session/QrCode';
import QrScanner from '../components/session/QrScanner';
import { useLeaveTo } from '../hooks/useBack';
import useWakeLock from '../hooks/useWakeLock';
import { InviteError } from '../session/invite';
import { createLink } from '../session/link';
import { askNearby, nearbyNeed, nearbyWorks } from '../session/nearby';
import useSettingsStore from '../store/settingsStore';
import { APP_VERSION } from '../version';
import styles from '../components/session/Session.module.css';

const STATES = {
  idle: 'Not connected',
  waiting: 'Waiting for the other device',
  linking: 'Connecting',
  failed: 'The devices did not find each other',
  connected: 'Connected',
  lost: 'Connection lost, trying to return',
  invite: 'Connection lost: start again with a new invite',
  closed: 'Closed',
};

/** A hora de uma linha do registro. */
const clock = (at) => new Date(at).toLocaleTimeString('en-GB');

/** A rede que o navegador diz usar, ou '' onde ele não diz. */
const network = () => navigator.connection?.type ?? '';

/** O sistema e o navegador com a versão de verdade, e a permissão de rede local; '' onde o navegador não diz. */
async function system() {
  const facts = await navigator.userAgentData?.getHighEntropyValues(['platformVersion', 'fullVersionList']).catch(() => null);
  const allowed = await navigator.permissions?.query({ name: 'local-network-access' }).catch(() => null);
  const browser = facts?.fullVersionList?.filter((b) => !/not.*brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`).join(', ');
  return [
    facts && `System: ${facts.platform} ${facts.platformVersion}. Browser: ${browser || 'unknown'}.`,
    allowed && `Local network permission for this site: ${allowed.state}.`,
  ].filter(Boolean).join(' ');
}

/** Um passo, num card. */
function Step({ title, children }) {
  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>{title}</h2>
      {children}
    </section>
  );
}

/** Os passos para liberar a permissão pelas configurações do Android. */
function NearbySteps() {
  return (
    <ol className={styles.steps}>
      <li>Open the phone settings, then Apps, then this browser, then Permissions.</li>
      <li>Set Nearby devices to Allow.</li>
      <li>Go back to the browser&apos;s page in the settings and tap Force stop.</li>
      <li>Open FlyBy again and come back to this screen.</li>
    </ol>
  );
}

/** O campo do código colado. */
function PasteCode({ onCode }) {
  const [text, setText] = useState('');
  return (
    <form
      className={styles.paste}
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onCode(text.trim(), 'paste');
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Or paste the code" aria-label="Session code" autoComplete="off" spellCheck={false} />
      <Button type="submit">Use code</Button>
    </form>
  );
}

export default function SessionTest() {
  const experimental = useSettingsStore((s) => s.experimental);
  const leave = useLeaveTo();
  const link = useRef(null);
  const [role, setRole] = useState(null);
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [problem, setProblem] = useState('');
  const [view, setView] = useState({ state: 'idle', rtt: null, path: null, returns: 0, unheard: false });
  const [log, setLog] = useState([]);
  const [need, setNeed] = useState(null);

  useEffect(() => () => link.current?.close(), []);

  useEffect(() => {
    let live = true;
    nearbyNeed().then((n) => live && setNeed(n), () => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (view.state === 'connected') nearbyWorks();
  }, [view.state]);

  useWakeLock(!!role);

  useEffect(() => {
    if (!role) return undefined;
    const seen = () => setLog((l) => [...l, { at: Date.now(), text: document.visibilityState === 'visible' ? 'Back to this screen' : 'Left this screen' }]);
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [role]);

  if (!experimental) return <Navigate to="/" replace />;

  const note = (text) => setLog((l) => [...l, { at: Date.now(), text }]);

  const run = async (fn) => {
    setProblem('');
    try {
      return await fn();
    } catch (e) {
      setProblem(e instanceof InviteError ? e.message : 'This browser could not prepare the connection. Try again, or use another browser on this device.');
      note(`Problem: ${e instanceof InviteError ? e.message : e?.name ?? 'unknown'}`);
      return null;
    }
  };

  const ask = async () => {
    note('Asking the browser for the nearby devices permission');
    await askNearby(link.current?.gateway());
    note('The browser finished asking');
  };

  const start = async (next) => {
    link.current?.close();
    const l = createLink({
      role: next,
      onChange: () => link.current === l && setView(l.view()),
      onMessage: (d) => note(`Received a roll: ${Number(d) || 0}`),
      onLog: note,
    });
    link.current = l;
    if (role) note('Started again');
    note(`This device says it is on: ${network() || 'unknown'}`);
    if (!role) system().then((text) => text && note(text), () => {});
    setCode('');
    setView(l.view());
    setRole(next);
    setScanning(next === 'guest');
    if (next === 'host') setCode((await run(() => l.invite())) ?? '');
    if (next === 'host' && need === 'ask') ask();
  };

  const onCode = async (text, by) => {
    note(`Code read by ${by}`);
    if (role === 'guest') {
      const answer = await run(() => link.current.join(text));
      if (!answer) return;
      setCode(answer);
      setScanning(false);
      if (need === 'ask') ask();
      return;
    }
    if ((await run(() => link.current.accept(text).then(() => true)))) setScanning(false);
  };

  const copy = async (text, what) => {
    if (await copyText(text)) notify(`${what} copied`);
    else await alert({ title: `${what} not copied`, message: `Select it here and copy it:\n\n${text}` });
  };

  const report = ({ sent, answered: back, received }) => [
    `FlyBy ${APP_VERSION} session test, ${new Date().toISOString()}`,
    `Side: ${role}. State: ${view.state}. Round trip: ${view.rtt ?? '-'} ms. Returns: ${view.returns}, last through ${view.path ?? '-'}.`,
    navigator.userAgent,
    `Packets: ${sent} sent, ${back} answered, ${received ?? '?'} received`,
    ...log.map((l) => `${clock(l.at)} ${l.text}`),
  ].join('\n');

  const roll = () => {
    const n = 1 + Math.floor(Math.random() * 20);
    note(link.current.send(n) ? `Sent a roll: ${n}` : 'The roll was not sent: no connection');
  };

  const linked = ['connected', 'lost', 'invite'].includes(view.state);
  const answered = ['linking', 'failed'].includes(view.state);

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton onClick={() => leave()} label="previous page" />
        <h1 className={styles.title}>Session test</h1>
      </header>

      {!role && (
        <Step title="Connect two devices">
          <p>Open this screen on two devices on the same Wi-Fi. One shows an invite, the other reads it. Nothing from your characters is sent.</p>
          {network() === 'cellular' && <p className={styles.problem}>This device is on mobile data. Connect it to the same Wi-Fi as the other one.</p>}
          {need === 'ask' && <p>This phone may ask to find and connect to nearby devices. Allow it, or the two devices cannot connect.</p>}
          {need === 'steps' && (
            <>
              <p>On this phone, the browser needs a permission first, and it cannot ask for it by itself. If you have not allowed it yet:</p>
              <NearbySteps />
            </>
          )}
          <div className={styles.actions}>
            <Button variant="primary" onClick={() => start('host')}>Show an invite</Button>
            <Button onClick={() => start('guest')}>Read an invite</Button>
          </div>
        </Step>
      )}

      {role && !linked && !answered && code && !scanning && (
        <Step title={role === 'host' ? '1. Show this to the other device' : '2. Now show this to the first device'}>
          <QrCode text={code} label={role === 'host' ? 'Invite code' : 'Answer code'} />
          <p>Keep this screen open on both devices until they connect. If you copy the code, come back here after sending it.</p>
          <div className={styles.actions}>
            {role === 'host' && <Button variant="primary" onClick={() => setScanning(true)}>Read the answer</Button>}
            <Button onClick={() => copy(code, 'Code')}>Copy code</Button>
          </div>
        </Step>
      )}

      {role && !linked && !answered && scanning && (
        <Step title={role === 'host' ? '3. Read the answer' : '1. Read the invite'}>
          <QrScanner onRead={onCode} onLog={note} />
          <PasteCode onCode={onCode} />
        </Step>
      )}

      {problem && <p className={styles.problem} role="alert">{problem}</p>}

      {role && (
        <Step title="Connection">
          <p className={styles.status} role="status">
            <span className={`${styles.dot} ${view.state === 'connected' ? styles.on : styles.off}`} aria-hidden="true" />
            {STATES[view.state]}
            {view.state === 'connected' && view.rtt != null ? ` (${view.rtt} ms)` : ''}
          </p>
          {view.state === 'linking' && <p>The answer was read. Keep this screen open on both devices.</p>}
          {view.state === 'failed' && view.unheard && (
            <>
              <p>Nothing arrived from the other device. On Android 17 and newer, the browser needs a permission to reach another device, even on your own Wi-Fi or hotspot. On each Android phone:</p>
              <NearbySteps />
              <p>If one browser still fails with the permission on, try another one, such as Chrome, with the same steps. Guest and work Wi-Fi can also keep devices apart.</p>
            </>
          )}
          {view.state === 'failed' && !view.unheard && <p>The other device is not answering. Open this screen on it and keep it in front: they connect by themselves. If nothing happens, check that both are on the same Wi-Fi, with any VPN off, and tap Start again on both.</p>}
          {linked && <p>Lock the phone for 10 seconds, then 1 minute, then 5 minutes. After each one, unlock it and wait for Connected. Then copy the report from both devices.</p>}
          <div className={styles.actions}>
            {linked && <Button variant="primary" onClick={roll}>Send a roll</Button>}
            {log.length > 0 && <Button onClick={async () => copy(report(await link.current.packets()), 'Report')}>Copy report</Button>}
            {view.state === 'failed' && need === 'ask' && <Button onClick={ask}>Ask for the permission</Button>}
            <Button variant={view.state === 'failed' ? 'primary' : undefined} onClick={() => start(role)}>Start again</Button>
          </div>
        </Step>
      )}

      {log.length > 0 && (
        <Step title="What happened">
          <ul className={styles.log}>
            {log.toReversed().map((l, i) => (
              <li key={log.length - i}>{clock(l.at)} {l.text}</li>
            ))}
          </ul>
        </Step>
      )}
    </div>
  );
}
