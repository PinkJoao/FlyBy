// =============================================================================
// TwoCodes: entrar sem internet, com dois códigos
// =============================================================================
// O QUE FAZ
//   O convite deste aparelho e a leitura da resposta do jogador: liga um jogador por vez, sem serviço nenhum.
//
// FUNÇÕES
//   TwoCodes({ onDone }): `onDone` quando o jogador entra ou o mestre desiste.
//
// DECISÕES E ARMADILHAS
//   - Este caminho fica em definitivo, ao lado do QR da campanha (N12).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { InviteError } from '../../session/invite';
import { sessionProblem } from '../../problems';
import { hostCode, readAnswer } from '../../store/sessionStore';
import Button from '../common/Button';
import { copyOut } from './copyOut';
import PasteCode from './PasteCode';
import QrCode from './QrCode';
import QrScanner from './QrScanner';
import styles from './Session.module.css';

/** Os dois códigos, sem internet. */
export default function TwoCodes({ onDone }) {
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
