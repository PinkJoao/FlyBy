// =============================================================================
// InvitePanel: a janela "Invite players" do mestre
// =============================================================================
// O QUE FAZ
//   Mostra um QR só para a mesa inteira, os pedidos que chegam e quem já entrou. Sem internet, troca para os dois códigos,
//   que ligam um jogador por vez sem serviço nenhum.
//
// FUNÇÕES
//   InvitePanel(): o conteúdo da janela (aberta pelo inviteDialog).
//   TwoCodes({ onDone }): o convite deste aparelho e a leitura da resposta do jogador; `onDone` quando ele entra ou o mestre desiste.
//   PermissionNote(): o que o Android 17 precisa antes de a ligação funcionar.
//
// DECISÕES E ARMADILHAS
//   - Enquanto a janela está aberta, os pedidos aparecem nela, e não no aviso por cima de tudo (`inviting` no store).
//   - A publicação sem serviço de entrada (mailboxBase vazio) abre direto nos dois códigos.
//   - No Android 17 o pedido da permissão só aparece se a página o provoca (session/nearby): a janela faz isso ao abrir.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { InviteError } from '../../session/invite';
import { askNearby, nearbyNeed } from '../../session/nearby';
import { sessionProblem } from '../../problems';
import useSessionStore, { hostCode, readAnswer } from '../../store/sessionStore';
import Button from '../common/Button';
import AskCards from './AskCards';
import CampaignCode from './CampaignCode';
import { copyOut } from './copyOut';
import NearbySteps from './NearbySteps';
import PasteCode from './PasteCode';
import QrCode from './QrCode';
import QrScanner from './QrScanner';
import styles from './Session.module.css';

/** O que o Android 17 precisa. */
function PermissionNote() {
  const [need, setNeed] = useState(null);
  useEffect(() => {
    let live = true;
    nearbyNeed().then((n) => {
      if (!live) return;
      setNeed(n);
      if (n === 'ask') askNearby();
    }, () => {});
    return () => {
      live = false;
    };
  }, []);
  if (need === 'ask') return <p>This phone may ask to find and connect to nearby devices. Allow it, or the players cannot connect.</p>;
  if (need !== 'steps') return null;
  return (
    <>
      <p>On this phone, the browser needs a permission first. If you have not allowed it yet:</p>
      <NearbySteps />
    </>
  );
}

/** Os dois códigos, sem internet. */
function TwoCodes({ onDone }) {
  const [code, setCode] = useState('');
  const [reading, setReading] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [trouble, setTrouble] = useState('');

  useEffect(() => {
    let live = true;
    hostCode().then((c) => live && setCode(c), (e) => live && setTrouble(sessionProblem(e).message));
    return () => {
      live = false;
    };
  }, []);

  const onCode = async (text) => {
    setTrouble('');
    try {
      await readAnswer(text);
      setAnswered(true);
    } catch (e) {
      setTrouble(e instanceof InviteError ? e.message : sessionProblem(e).message);
    }
  };

  return (
    <>
      <p>{answered ? 'Connecting. Keep this window open.' : reading ? 'Now read the code on the player\'s screen.' : 'The player opens FlyBy, opens Session in the menu, and reads this code. One player at a time.'}</p>
      {!reading && code && <QrCode text={code} label="Invite code" />}
      {reading && !answered && (
        <>
          <QrScanner onRead={onCode} />
          <PasteCode onCode={onCode} />
        </>
      )}
      {trouble && <p className={styles.problem} role="alert">{trouble}</p>}
      <div className={styles.actions}>
        {!reading && <Button variant="primary" disabled={!code} onClick={() => setReading(true)}>Read the player&apos;s code</Button>}
        {!reading && <Button disabled={!code} onClick={() => copyOut(code, 'Code')}>Copy code</Button>}
        <Button onClick={onDone}>Back</Button>
      </div>
    </>
  );
}

export default function InvitePanel() {
  const link = useSessionStore((s) => s.host?.link ?? null);
  const campaignId = useSessionStore((s) => s.host?.campaignId);
  const seats = useSessionStore((s) => s.host?.seats);
  const net = useSessionStore((s) => s.host?.net);
  const alone = !link || net === false;
  const [picked, setCodes] = useState(null);
  const used = useSessionStore((s) => s.host?.used);
  const [last, setLast] = useState(used);
  if (used !== last) {
    setLast(used);
    setCodes(null);
  }
  const codes = picked ?? alone;
  const names = Object.values(seats ?? {}).filter((s) => s.state === 'connected').map((s) => s.hello.name);

  useEffect(() => {
    useSessionStore.setState({ inviting: true });
    return () => useSessionStore.setState({ inviting: false });
  }, []);

  return (
    <div className={styles.panel}>
      <AskCards />
      <PermissionNote />
      {codes ? <TwoCodes key={used} onDone={() => setCodes(false)} /> : (
        <>
          {link ? <CampaignCode campaignId={campaignId} /> : <p>Players join one at a time, with two codes.</p>}
          {link && net === false && <p className={styles.problem} role="status">No internet right now: requests cannot arrive. Players can still join with two codes.</p>}
          <div className={styles.actions}>
            <Button variant={link ? 'link' : 'primary'} onClick={() => setCodes(true)}>{link ? 'No internet? Use two codes' : 'Show a code'}</Button>
          </div>
        </>
      )}
      {names.length > 0 && <p className={styles.meta} role="status">Joined: {names.join(', ')}{codes ? '. This code is for the next player.' : ''}</p>}
    </div>
  );
}
