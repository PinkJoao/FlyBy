// =============================================================================
// TwoCodes: entrar com dois códigos, sem serviço nenhum
// =============================================================================
// O QUE FAZ
//   O convite deste aparelho e a leitura da resposta do jogador: liga um jogador por vez. Lado a lado, os códigos são lidos da tela; de
//   longe, vão e voltam por mensagem.
//
// FUNÇÕES
//   TwoCodes({ onDone }): `onDone` quando o jogador entra ou o mestre desiste.
//
// DECISÕES E ARMADILHAS
//   - O convite mandado é um link, que já abre a entrada; a resposta volta como texto, e se cola aqui.
//   - Fechar e abrir de novo mostra o mesmo convite (session/host): quem o recebeu ainda está respondendo. "New code" o troca.
//   - Este caminho fica em definitivo, ao lado do QR da campanha (N12).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { InviteError, codeIn, codeLink } from '../../session/invite';
import { sessionProblem } from '../../problems';
import useSessionStore, { hostCode, readAnswer } from '../../store/sessionStore';
import Button from '../common/Button';
import { canSend, copyOut, sendOut } from './copyOut';
import { reachAdvice } from './guestStatus';
import PasteCode from './PasteCode';
import QrCode from './QrCode';
import QrScanner from './QrScanner';
import styles from './Session.module.css';

/** Os dois códigos. */
export default function TwoCodes({ onDone }) {
  const [code, setCode] = useState('');
  const [reading, setReading] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [trouble, setTrouble] = useState('');

  const failed = useSessionStore((s) => answered && s.host?.code?.state === 'failed');
  const reach = useSessionStore((s) => s.host?.code?.reach);

  const renew = async () => {
    setTrouble('');
    setAnswered(false);
    setReading(false);
    try {
      setCode(await hostCode(true));
    } catch (e) {
      setTrouble(sessionProblem(e).message);
    }
  };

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
      await readAnswer(codeIn(text) ?? text);
      setAnswered(true);
    } catch (e) {
      setTrouble(e instanceof InviteError ? e.message : sessionProblem(e).message);
    }
  };

  return (
    <>
      {!failed && <p>{answered ? 'Connecting. Keep this window open.' : reading ? 'Now read the code on the player\'s screen, or paste the one they sent.' : 'The player opens FlyBy, opens Session in the menu, and reads this code. Far away? Send it as a link. One player at a time.'}</p>}
      {failed && <p className={styles.problem} role="alert">The devices did not find each other. {reachAdvice(reach, 'the player')}</p>}
      {!reading && code && <QrCode text={code} label="Invite code" />}
      {reading && !answered && (
        <>
          <QrScanner onRead={onCode} />
          <PasteCode onCode={onCode} />
        </>
      )}
      {!reading && code && <p className={styles.meta}>If you send it, ask for the answer within a few minutes, and keep FlyBy open here.</p>}
      {trouble && <p className={styles.problem} role="alert">{trouble}</p>}
      <div className={styles.actions}>
        {!reading && <Button variant="primary" disabled={!code} onClick={() => setReading(true)}>Read the player&apos;s code</Button>}
        {!reading && canSend() && <Button disabled={!code} onClick={() => sendOut(codeLink(window.location.origin, code), 'Invite link')}>Send the link</Button>}
        {!reading && <Button disabled={!code} onClick={() => copyOut(codeLink(window.location.origin, code), 'Invite link')}>Copy link</Button>}
        {!reading && <Button disabled={!code} onClick={() => copyOut(code, 'Code')}>Copy code</Button>}
        {failed && <Button variant="primary" onClick={renew}>Start again</Button>}
        <Button onClick={onDone}>Back</Button>
      </div>
      {!reading && code && <div className={styles.links}><Button variant="link" onClick={renew}>New code</Button></div>}
    </>
  );
}
