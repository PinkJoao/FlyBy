// =============================================================================
// Usage: quantos aparelhos usam o FlyBy
// =============================================================================
// O QUE FAZ
//   Rota `/usage`, de quem conduz o app: quantos agora, hoje, na semana e no mês, e quantos em cada dia do mês escolhido. Os números
//   se refazem sozinhos a cada minuto.
//
// FUNÇÕES
//   Usage(): a página. Locked({ onKey }): o aparelho sem a chave: cria a primeira, que só existe uma vez.
//   firstKey(): a chave do endereço ou a do aparelho. monthBy(month, n): o mês `n` depois. monthName(month), dayName(day): por extenso.
//
// DECISÕES E ARMADILHAS
//   - A chave chega a outro aparelho pelo link, depois do `#`: ela não vai em pedido nenhum, e sai do endereço ao abrir.
//   - Abrir com a chave tira este aparelho da conta: quem lê os números não é um dos que eles contam.
//   - Onde o navegador nega a cópia, o link aparece numa janela (copyOut): antes o botão falhava calado.
//   - Os dias são uma lista com a barra ao lado do número: a tabela e o gráfico são a mesma coisa.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import AppMenu from '../components/common/AppMenu';
import BackButton from '../components/common/BackButton';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import { copyOut } from '../components/session/copyOut';
import useSettingsStore from '../store/settingsStore';
import { useLeaveTo } from '../hooks/useBack';
import { claimUsage, dayOf, ownerKey, readUsage, saveOwnerKey, summary } from '../usage';
import styles from './Usage.module.css';

const monthBy = (month, n) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
const monthName = (month) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayName = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** A chave que veio no endereço ou a que o aparelho guarda. */
function firstKey() {
  const given = location.hash.slice(1);
  if (/^-[\w-]{21}$/.test(given)) {
    saveOwnerKey(given);
    useSettingsStore.getState().setCountMe(false);
  }
  return ownerKey();
}

/** O aparelho sem a chave. */
function Locked({ onKey }) {
  const [said, setSaid] = useState('');
  const claim = async () => {
    try {
      onKey(await claimUsage());
      useSettingsStore.getState().setCountMe(false);
    } catch {
      setSaid('The key was already created on another device, or the service is not ready. Open this page there and copy the link.');
    }
  };
  return (
    <div className={styles.locked}>
      <p>These numbers are only for whoever runs FlyBy. The first device to create the key can read them.</p>
      <Button variant="primary" onClick={claim}>Create the key</Button>
      {said && <p role="alert">{said}</p>}
    </div>
  );
}

export default function Usage() {
  const leave = useLeaveTo();
  const [thisMonth] = useState(() => dayOf(Date.now()).slice(0, 7));
  const [key, setKey] = useState(firstKey);
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (location.hash) history.replaceState(history.state, '', location.pathname);
  }, []);

  useEffect(() => {
    if (!key) return undefined;
    let gone = false;
    const load = async () => {
      const current = dayOf(Date.now()).slice(0, 7);
      const months = [...new Set([current, monthBy(current, -1), month])];
      try {
        const read = await Promise.all(months.map((m) => readUsage(m, key)));
        if (gone) return;
        setData({ at: Date.now(), months: Object.fromEntries(months.map((m, i) => [m, read[i]])) });
        setFailed(false);
      } catch {
        if (!gone) setFailed(true);
      }
    };
    load();
    const timer = setInterval(load, 60_000);
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [key, month]);

  const all = data && summary(data.months, data.at);
  const days = all?.days.filter(([d]) => d.startsWith(month)) ?? [];
  const most = Math.max(1, ...days.map(([, n]) => n));
  const inMonth = data?.months[month] ? Object.keys(data.months[month]).length : null;
  const copy = () => copyOut(`${location.origin}/usage#${key}`, 'Link');

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton onClick={() => leave()} label="previous page" />
        <AppMenu />
      </header>
      <h1 className={styles.title}>People using FlyBy</h1>
      {!key && <Locked onKey={setKey} />}
      {key && failed && <p className={styles.note} role="alert">The numbers could not be read. Trying again every minute.</p>}
      {all && (
        <>
          <dl className={styles.tiles} aria-label="Devices">
            {[['Right now', all.now], ['Today', all.today], ['Last 7 days', all.week], ['This month', all.month]].map(([label, n]) => (
              <div key={label} className={styles.tile}>
                <dt>{label}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <section className={styles.card} aria-labelledby="usage-month">
            <div className={styles.monthRow}>
              <Button icon aria-label="Previous month" onClick={() => setMonth(monthBy(month, -1))}><Icon name="chevronLeft" /></Button>
              <h2 id="usage-month">{monthName(month)}</h2>
              <Button icon aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth(monthBy(month, 1))}><Icon name="chevronRight" /></Button>
            </div>
            <p className={styles.note}>{inMonth == null ? 'Reading the month' : `${inMonth} ${inMonth === 1 ? 'device' : 'devices'} in the month`}</p>
            <ul className={styles.days}>
              {days.map(([d, n]) => (
                <li key={d}>
                  <span>{dayName(d)}</span>
                  <span className={styles.track} aria-hidden="true"><span className={styles.bar} style={{ width: `${(n / most) * 100}%` }} /></span>
                  <strong>{n}</strong>
                </li>
              ))}
            </ul>
          </section>
          <p className={styles.note}>A device counts once in each period, by the time in Brasília. “Right now” is the last six minutes. A phone and a computer of the same person are two devices. This device is not counted while “Count this device” is off in Settings. Whoever has the link below can read these numbers.</p>
          <Button onClick={copy}>Copy the link for my other device</Button>
        </>
      )}
    </div>
  );
}
