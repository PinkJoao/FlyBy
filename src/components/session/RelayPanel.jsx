// =============================================================================
// RelayPanel: o intermediário da mesa
// =============================================================================
// O QUE FAZ
//   Settings, Session, "Relay for hard networks": o endereço, o usuário e a senha de um servidor TURN que é de quem conduz a mesa,
//   com o teste antes de guardar.
//
// FUNÇÕES
//   RelayPanel(): o conteúdo da janela (aberta pelo relayDialog).
//
// DECISÕES E ARMADILHAS
//   - O FlyBy não tem um, nem indica nenhum: o limite, a conta e o risco são de quem o criou, e a frase diz isso.
//   - A senha fica só neste aparelho: nem no convite, nem na ficha, nem num arquivo exportado.
//   - Guardar não exige que o teste passe: quem prepara a mesa pode estar sem internet.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { checkRelay, relayUrls } from '../../session/net';
import useSettingsStore from '../../store/settingsStore';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import Toggle from '../common/Toggle';
import { useDialogClose } from '../common/dialogContext';
import { notify } from '../common/notify';
import field from '../common/Field.module.css';
import styles from './Session.module.css';

const FIELDS = [
  { key: 'url', label: 'Address', placeholder: 'turn:relay.example.com:3478' },
  { key: 'username', label: 'Username' },
  { key: 'credential', label: 'Password', type: 'password' },
];
const EMPTY = { url: '', username: '', credential: '', hide: false };
const TESTS = { yes: 'The relay answered. It is ready to use.', no: 'The relay did not answer, or refused the username and password.' };

export default function RelayPanel() {
  const close = useDialogClose();
  const saved = useSettingsStore((s) => s.relay);
  const setRelay = useSettingsStore((s) => s.setRelay);
  const [relay, setForm] = useState(saved ?? EMPTY);
  const [test, setTest] = useState(null);
  const [trouble, setTrouble] = useState('');
  const change = (patch) => {
    setForm({ ...relay, ...patch });
    setTest(null);
    setTrouble('');
  };
  const ready = () => {
    if (relayUrls(relay.url)) return true;
    setTrouble('Write the address like turn:relay.example.com:3478.');
    return false;
  };
  const tryIt = async () => {
    if (!ready()) return;
    setTest('busy');
    setTest((await checkRelay(relay).catch(() => false)) ? 'yes' : 'no');
  };
  const save = () => {
    if (!ready()) return;
    setRelay(relay);
    notify('Relay saved');
    close();
  };
  const remove = () => {
    setRelay(null);
    notify('Relay removed');
    close();
  };
  return (
    <div className={styles.panel}>
      <p>Some networks cannot connect directly. A relay is a server that passes the connection along, and reaches almost all of them. FlyBy does not have one: this is for a TURN server of your own, from a hosting service or your own machine. Its limits and costs are yours.</p>
      {FIELDS.map(({ key, label, placeholder, type = 'text' }) => (
        <label key={key} className={field.field}>
          <span className={field.label}>{label}</span>
          <input className={field.input} type={type} value={relay[key]} placeholder={placeholder} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => change({ [key]: e.target.value })} />
        </label>
      ))}
      <Toggle label="Hide my address" hint="Every player connects through the relay, even on the same Wi-Fi, and never sees where you are" checked={relay.hide} onChange={(hide) => change({ hide })} />
      <p className={styles.meta}>Your players do not set up anything. The password stays on this device. It counts from the next connection on.</p>
      {trouble && <p className={styles.problem} role="alert">{trouble}</p>}
      {TESTS[test] && <p className={test === 'no' ? styles.problem : styles.status} role="status">{test === 'yes' && <span className={`${styles.dot} ${styles.on}`} aria-hidden="true" />}{TESTS[test]}</p>}
      <PanelFoot>
        {saved && <Button onClick={remove}>Remove</Button>}
        <Button busy={test === 'busy'} busyLabel="Testing" onClick={tryIt}>Test</Button>
        <Button variant="primary" onClick={save}>Save</Button>
      </PanelFoot>
    </div>
  );
}
