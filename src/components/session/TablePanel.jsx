// =============================================================================
// TablePanel: a mesa do mestre, a única com o QR da campanha
// =============================================================================
// O QUE FAZ
//   O QR da campanha, quem já entrou e quem falta, e os pedidos que chegam. Com a sessão fechada, "Start session"; aberta,
//   "End session". No celular, "Send the link" abre os aplicativos de mensagem. "More" guarda a imagem para imprimir e a troca do QR; sem internet, os dois códigos.
//
// FUNÇÕES
//   TablePanel({ campaignId, onFull }): o conteúdo da janela (aberta pelo tableDialog); `onFull` a fecha quando todos entraram. Sem ele, é a
//     coluna da campanha no computador, que não fecha.
//     start(), renew(): começa a sessão; troca o QR.
//   FullNote({ onFull }): "Everyone is in", com a contagem e "Keep open".
//
// DECISÕES E ARMADILHAS
//   - Enquanto ela está à vista, os pedidos aparecem nela, e não no aviso por cima de tudo (`inviting` no store conta quantas há).
//   - Fecha sozinha só se o grupo já era conhecido ao abrir: numa campanha nova, o primeiro aceito já seria "todos".
//   - A publicação sem serviço de entrada (mailboxBase vazio) abre direto nos dois códigos.
//   - Com a sessão fechada, abrir isto avisa a sala que nunca abriu (shutDoor): quem lê o QR antes da primeira sessão fica sabendo.
//   - Uma sessão por aparelho: aberta em outra campanha, esta diz qual e só deixa encerrar.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useState } from 'react';
import { REACT_MS } from '../../session/beats';
import { mailboxBase } from '../../session/mailbox';
import useAdventureStore from '../../store/adventureStore';
import useCampaignKeys, { openDoor, shutDoor } from '../../store/campaignKeys';
import useSessionStore, { linkOf, renewKey } from '../../store/sessionStore';
import Button from '../common/Button';
import Collapse from '../common/Collapse';
import { confirm, problem } from '../common/dialog';
import { notify } from '../common/notify';
import AskCards from './AskCards';
import { Countdown } from './CardStage';
import { canSend, copyOut, sendOut } from './copyOut';
import { openLesson } from './lessonDialog';
import PermissionNote from './PermissionNote';
import QrCode from './QrCode';
import { openNetworkCheck } from './networkDialog';
import { savePicture } from './qrPicture';
import { askEndSession, beginSession } from './sessionActions';
import TableFaces from './TableFaces';
import TwoCodes from './TwoCodes';
import styles from './Session.module.css';

/** Todos entraram: a janela sai sozinha. */
function FullNote({ onFull }) {
  const [held, setHeld] = useState(false);
  const leave = useEffectEvent(onFull);
  useEffect(() => {
    if (held) return undefined;
    const t = setTimeout(() => leave(), REACT_MS);
    return () => clearTimeout(t);
  }, [held]);
  return (
    <div className={styles.full} role="status">
      <strong className={styles.askName}>Everyone is in</strong>
      {!held && <Countdown ms={REACT_MS} />}
      {!held && <Button variant="link" onClick={() => setHeld(true)}>Keep open</Button>}
    </div>
  );
}

export default function TablePanel({ campaignId, onFull }) {
  const host = useSessionStore((s) => s.host);
  const campaign = useAdventureStore((s) => s.campaigns.find((c) => c.id === campaignId));
  const other = useAdventureStore((s) => (host && host.campaignId !== campaignId ? s.campaigns.find((c) => c.id === host.campaignId) ?? {} : null));
  const secret = useCampaignKeys((s) => s.doors[campaignId]?.secret);
  const name = campaign?.name || 'Untitled campaign';
  const mine = !!host && !other;
  const party = campaign?.party ?? [];
  const on = mine ? Object.values(host.seats).filter((s) => s.state === 'connected').length : 0;
  const [goal] = useState(party.length);
  const [wasFull] = useState(goal > 0 && on >= goal);
  const full = mine && goal > 0 && party.length <= goal && on >= party.length && !host.asks.length;
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const service = !!mailboxBase();
  const alone = !service || host?.net === false;
  const [picked, setCodes] = useState(null);
  const used = host?.used;
  const [last, setLast] = useState(used);
  if (used !== last) {
    setLast(used);
    setCodes(null);
  }
  const codes = mine && (picked ?? alone);

  useEffect(() => {
    const count = (by) => useSessionStore.setState((s) => ({ inviting: s.inviting + by }));
    count(1);
    return () => count(-1);
  }, []);
  useEffect(() => {
    if (!service || other) return;
    openDoor(campaignId);
    if (!mine) shutDoor(campaignId, name).catch(() => {});
  }, [campaignId, name, mine, other, service]);

  const start = async () => {
    setStarting(true);
    await beginSession(campaignId, false);
    setStarting(false);
  };
  const renew = async () => {
    if (!(await confirm({ title: 'Make a new QR code?', message: 'The one you printed or sent stops working. Players already in the campaign get the new one by themselves.', confirmLabel: 'New QR code' }))) return;
    setBusy(true);
    try {
      await renewKey(campaignId, name);
      notify('New QR code ready');
    } catch {
      await problem({ title: 'The QR code did not change', message: 'This needs the internet. Check your connection and try again.' });
    }
    setBusy(false);
  };

  if (other) {
    return (
      <div className={styles.panel}>
        <p>A session is on in {other.name || 'another campaign'}. This device runs one at a time.</p>
        <div className={styles.actions}><Button onClick={askEndSession}>End session</Button></div>
      </div>
    );
  }

  const link = service && secret ? linkOf(secret) : null;
  return (
    <div className={styles.panel}>
      {mine && <AskCards />}
      {mine && <PermissionNote />}
      {onFull && full && !wasFull && <FullNote onFull={onFull} />}
      <TableFaces campaignId={campaignId} />
      {codes ? <TwoCodes key={used} onDone={() => setCodes(false)} /> : (
        <>
          {link && <QrCode text={link} label="Invite link" />}
          {link && host?.net !== false && (
            <p>
              {mine ? 'Players next to you scan it with the phone camera. For players in other places, send the link.' : 'The session is off. The code is always the same, so it can be sent or printed before.'}
              {' '}You accept each player once; after that they join with one tap.
            </p>
          )}
          {link && host?.net === false && <p className={styles.problem} role="status">No internet right now: requests cannot arrive. Players can still join with two codes.</p>}
          {!link && mine && <p>Players join one at a time, with two codes.</p>}
          {!link && !mine && <p>Players join from their phones, and their hit points and AC show up here and in the initiative.</p>}
          <div className={styles.actions}>
            {!mine && <Button variant="primary" busy={starting} busyLabel="Starting" onClick={start}>Start session</Button>}
            {!link && mine && <Button variant="primary" onClick={() => setCodes(true)}>Show a code</Button>}
            {link && canSend() && <Button variant={mine ? 'primary' : 'default'} onClick={() => sendOut(link, 'Invite link')}>Send the link</Button>}
            {link && <Button variant={mine && !canSend() ? 'primary' : 'default'} onClick={() => copyOut(link, 'Invite link')}>Copy link</Button>}
            {mine && <Button onClick={askEndSession}>End session</Button>}
          </div>
          {link && (
            <div className={styles.links}>
              {mine ? <Button variant="link" onClick={() => setCodes(true)}>No internet? Use two codes</Button> : <Button variant="link" onClick={() => openLesson('dm')}>How a session works</Button>}
              <Button variant="link" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'More'}</Button>
            </div>
          )}
          {link && (
            <Collapse open={more}>
              <div className={styles.actions}>
                <Button onClick={() => savePicture(link, name)}>Save picture</Button>
                <Button onClick={openNetworkCheck}>Check my network</Button>
                <Button busy={busy} busyLabel="Changing" onClick={renew}>New QR code</Button>
              </div>
            </Collapse>
          )}
        </>
      )}
      {codes && on > 0 && <p className={styles.meta}>This code is for the next player.</p>}
    </div>
  );
}
