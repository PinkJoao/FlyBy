// =============================================================================
// SettingsPanel: as configurações do app, em sete assuntos
// =============================================================================
// O QUE FAZ
//   A janela Settings do menu do app: sete assuntos, cada um dizendo como está agora. No celular, tocar num deles abre a
//   janelinha dele por cima, com a volta; no computador, os assuntos ficam à esquerda e o conteúdo à direita.
//     Appearance: o tema, o movimento das fichas e a vibração. Dice and rolls: "Roll at once", a animação, os dados físicos, os sons e a munição.
//     Characters: o guia para personagens novos, os tutoriais e a janela do histórico de jogo.
//     Session: a tela acesa, "Ask me first", o que a mesa vê das rolagens, "Check my network" e o intermediário da mesa. Game data: a fonte, atualizar e o link da mesa.
//     Your data: exportar e importar tudo ou uma parte, e a conta de uso.
//     Experimental: "Features in development" e, com ele ligado, os personagens de teste e o Session test.
//
// FUNÇÕES
//   SettingsPanel(): os assuntos.
//   Subject({ id }): o conteúdo de um assunto.
//   Choice({ label, options, value, onChange }): uma escolha de 2 a 4 opções numa linha, com a dica da escolhida.
//   Switch({ label, hint, name }): um liga e desliga de uma preferência do settingsStore.
//   Action({ label, sub, onClick }): uma linha que faz algo.
//   chosen(options, value): a opção escolhida de uma lista.
//   useStates(): como cada assunto está agora, numa frase curta.
//   onLoadTestCharacters(), onRemoveTestCharacters(): os personagens modelo, perguntando antes.
//
// DECISÕES E ARMADILHAS
//   - A lista única de antes tinha 42 linhas e 2.487 px no celular; os assuntos cabem sem rolar.
//   - Uma preferência nova entra num assunto daqui, com um valor padrão que não muda o app de quem já usa.
//   - Tudo vale na hora, com a janela aberta: o tema serve de pré-visualização.
//   - A janela do histórico vale o que vier PRIMEIRO; o padrão é 500 ações ou 30 dias.
//   - Update e o link da mesa só existem com fonte por URL: o SRD embutido não tem o que baixar de novo nem endereço a passar.
//   - O guia daqui é o PADRÃO para personagens novos; o do personagem aberto está no menu da ficha.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PHONE_QUERY } from '../../breakpoints';
import { describeSource } from '../../data/dataSource';
import { useData } from '../../data/dataContext';
import { loadTestCharacters, removeTestCharacters } from '../../dev/testCharacters';
import useGameData from '../../hooks/useGameData';
import useImport from '../../hooks/useImport';
import useMediaQuery from '../../hooks/useMediaQuery';
import useSettingsStore from '../../store/settingsStore';
import useTutorialStore from '../../store/tutorialStore';
import { shortDay } from '../adventures/shortDay';
import { openExport } from '../backup/backupDialogs';
import { openNetworkCheck } from '../session/networkDialog';
import { openRelay } from '../session/relayDialog';
import { THEME_CHOICES } from '../../theme';
import Icon from './Icon';
import SegmentedControl from './SegmentedControl';
import Toggle from './Toggle';
import { closeAll, confirm, menu } from './dialog';
import { notify } from './notify';
import { withWaiting } from './waiting';
import { countsHere, ownerKey } from '../../usage';
import styles from './SettingsPanel.module.css';

const SUBJECTS = [
  { id: 'appearance', label: 'Appearance', icon: 'appearance' },
  { id: 'dice', label: 'Dice and rolls', icon: 'dice' },
  { id: 'characters', label: 'Characters', icon: 'person' },
  { id: 'session', label: 'Session', icon: 'session' },
  { id: 'data', label: 'Game data', icon: 'gameData' },
  { id: 'backup', label: 'Your data', icon: 'importFile' },
  { id: 'experimental', label: 'Experimental', icon: 'experimental' },
];

const GUIDANCE = [
  { value: 'ask', label: 'Ask', hint: 'Choose each time you create a character', state: 'Asks first' },
  { value: 'on', label: 'Guide', hint: 'New characters start in the step-by-step guide', state: 'Guided' },
  { value: 'ready', label: 'Ready hero', hint: 'New characters start from the twelve ready heroes', state: 'Ready hero' },
  { value: 'off', label: 'Blank', hint: 'New characters go straight to the sheet', state: 'Blank sheet' },
];

const ANIMATION = [
  { value: 'all', label: 'All', hint: 'Every roll shows its dice', state: 'All dice animated' },
  { value: 'd20', label: 'Only the d20', hint: 'Damage, healing and hit dice show just the result', state: 'Only the d20 animated' },
  { value: 'off', label: 'Off', hint: 'Only the result appears', state: 'No animation' },
];

const PHYSICAL = [
  { value: 'off', label: 'Off', hint: 'The app rolls every die', state: 'the app rolls' },
  { value: 'd20', label: 'Only the d20', hint: 'Type the d20 you rolled at the table; the app rolls the rest', state: 'you roll the d20' },
  { value: 'all', label: 'All', hint: 'Type every die you rolled at the table', state: 'you roll every die' },
];

const MOTION = [
  { value: 'full', label: 'Full', hint: 'The sheet answers to what happens: the portrait, the cards, the slots', state: 'full motion' },
  { value: 'calm', label: 'Calm', hint: 'Only colors and numbers change on the sheet', state: 'calm' },
];

const HISTORY_EVENTS = [100, 500, 2000].map((n) => ({ value: n, label: String(n) }));
const HISTORY_DAYS = [7, 30, 90].map((n) => ({ value: n, label: String(n), hint: 'Older actions leave the history and can no longer be undone' }));

/** A opção escolhida de uma lista. */
const chosen = (options, value) => options.find((o) => o.value === value) ?? options[0];

/** Grava os personagens modelo, perguntando antes. */
async function onLoadTestCharacters() {
  if (!(await confirm({ title: 'Load test characters', message: 'Adds the SRD model characters (every class at levels 3, 11 and 20) to this device. Loading again replaces them.', confirmLabel: 'Load' }))) return;
  const n = await withWaiting('Adding the model characters', loadTestCharacters);
  notify(`${n} model characters added`);
}

/** Tira os personagens modelo, perguntando antes. */
async function onRemoveTestCharacters() {
  if (!(await confirm({ title: 'Remove test characters', message: 'Deletes the model characters and their play history from this device. Your own characters stay.', confirmLabel: 'Remove', danger: true }))) return;
  const n = await removeTestCharacters();
  notify(n ? `${n} model characters removed` : 'There were no model characters here');
}

/** Uma escolha numa linha só. */
function Choice({ label, options, value, onChange }) {
  const { hint } = chosen(options, value);
  return (
    <div className={styles.choice}>
      <span className={styles.label}>{label}</span>
      <SegmentedControl spread role="radiogroup" ariaLabel={label} value={value} onChange={onChange} options={options.map((o) => [o.value, o.label])} />
      {hint && <span className={styles.hint}>{hint}</span>}
    </div>
  );
}

/** Um liga e desliga de uma preferência. */
function Switch({ label, hint, name }) {
  const on = useSettingsStore((s) => s[name]);
  const set = useSettingsStore((s) => s[`set${name[0].toUpperCase()}${name.slice(1)}`]);
  return <Toggle className={styles.row} label={label} hint={hint} checked={!!on} onChange={set} />;
}

/** Uma linha que faz algo. */
function Action({ label, sub, onClick }) {
  return (
    <button type="button" className={styles.row} data-press onClick={onClick}>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        <span className={styles.hint}>{sub}</span>
      </span>
      <Icon name="chevronRight" />
    </button>
  );
}

/** Como cada assunto está agora. */
function useStates() {
  const s = useSettingsStore();
  const tutorials = useTutorialStore((t) => t.enabled);
  const { source } = useData();
  return {
    appearance: `${chosen(THEME_CHOICES, s.theme).label}, ${chosen(MOTION, s.motion).state}`,
    dice: `${chosen(ANIMATION, s.diceAnimation).state}, ${chosen(PHYSICAL, s.physicalDice).state}`,
    characters: `${chosen(GUIDANCE, s.guidance).state}, tutorials ${tutorials ? 'on' : 'off'}`,
    session: `Screen ${s.keepAwake ? 'stays on' : 'can turn off'}, rolls ${s.shareRolls ? 'shared' : 'private'}`,
    data: describeSource(source),
    backup: s.lastExport ? `Last export ${shortDay(s.lastExport)}` : 'Nothing exported yet',
    experimental: s.experimental ? 'On' : 'Off',
  };
}

/** O conteúdo de um assunto. */
function Subject({ id }) {
  const navigate = useNavigate();
  const s = useSettingsStore();
  const tutorials = useTutorialStore((t) => t.enabled);
  const setTutorials = useTutorialStore((t) => t.setEnabled);
  const { source, chooseSource, updateData, copySetupLink } = useGameData();
  const { inputProps, pickFile } = useImport();
  const openSessionTest = () => {
    closeAll();
    navigate('/session-test');
  };
  return (
    <div className={styles.subject}>
      {id === 'appearance' && (
        <>
          <Choice label="Theme" options={THEME_CHOICES.map((t) => ({ value: t.value, label: t.short ?? t.label, hint: t.hint }))} value={s.theme} onChange={s.setTheme} />
          <Choice label="Motion on the sheets" options={MOTION} value={s.motion} onChange={s.setMotion} />
          <Switch name="haptics" label="Vibration" hint="A short buzz on damage, a natural 20 and a table request, on devices that can" />
        </>
      )}
      {id === 'dice' && (
        <>
          <Switch name="rollAtOnce" label="Roll at once" hint="One tap rolls, unless there is something to choose. Adjust it on the result card" />
          <Choice label="Dice animation" options={ANIMATION} value={s.diceAnimation} onChange={s.setDiceAnimation} />
          <Choice label="Physical dice" options={PHYSICAL} value={s.physicalDice} onChange={s.setPhysicalDice} />
          <Switch name="diceSound" label="Dice sounds" hint="Rolling, landing, bonuses, natural 20 and natural 1" />
          <Switch name="trackAmmo" label="Track ammunition" hint="Each shot spends an arrow, bolt or bullet from the inventory" />
        </>
      )}
      {id === 'characters' && (
        <>
          <Choice label="How new characters start" options={GUIDANCE} value={s.guidance} onChange={s.setGuidance} />
          <Toggle className={styles.row} label="Show tutorials" hint="A short walkthrough the first time you see each screen" checked={tutorials} onChange={setTutorials} />
          <Choice label="Play history: how many actions" options={HISTORY_EVENTS} value={s.playHistory.maxEvents} onChange={(maxEvents) => s.setPlayHistory({ maxEvents })} />
          <Choice label="Play history: for how many days" options={HISTORY_DAYS} value={s.playHistory.maxAgeDays} onChange={(maxAgeDays) => s.setPlayHistory({ maxAgeDays })} />
        </>
      )}
      {id === 'session' && (
        <>
          <Switch name="keepAwake" label="Keep the screen on" hint="While this device is in a session. Off saves battery, and the connection returns when you unlock" />
          <Switch name="askFirst" label="Ask me first" hint="Damage, healing and conditions from the DM wait for your OK" />
          <Switch name="shareRolls" label="Share my rolls" hint="The table sees what your character rolls. The DM always sees Death Saving Throws" />
          <Switch name="dmRolls" label="Show the DM rolls" hint="When you are the DM, the players see what you roll" />
          <Switch name="callHits" label="I call each hit" hint="When you are the DM, every attack of the players waits for you. Off, the AC decides, and you see the damage with the hit" />
          <Switch name="secretDeath" label="Secret death saves" hint="When you are the DM, only you and the player see them" />
          <Action label="Check my network" sub="See if people in other places can connect to this device" onClick={openNetworkCheck} />
          <Action label="Relay for hard networks" sub={s.relay ? 'Set up on this device' : 'Optional: a server of your own, for players who cannot connect'} onClick={openRelay} />
        </>
      )}
      {id === 'data' && (
        <>
          <Action label="Game data source" sub={describeSource(source)} onClick={chooseSource} />
          {source?.kind === 'url' && (
            <>
              <Action label="Update game data" sub="Download it again from the source" onClick={updateData} />
              <Action label="Copy setup link" sub="Players who open it get this game data. They can keep it as their link to FlyBy" onClick={copySetupLink} />
            </>
          )}
        </>
      )}
      {id === 'backup' && (
        <>
          <Action label="Export" sub="Everything in one file, or only what you pick" onClick={openExport} />
          <Action label="Import" sub="A FlyBy file, a Foundry character, or several at once" onClick={pickFile} />
          <span className={`${styles.hint} ${styles.note}`}>FlyBy keeps everything in this browser, on this device. A file is your safe copy, and the way to another device.</span>
          <input {...inputProps} />
          {countsHere() && <Switch name="countMe" label="Count this device" hint="A random number, new every month, and the time tell how many people use FlyBy. Nothing about you or your characters" />}
          {ownerKey() && <Action label="People using FlyBy" sub="How many devices, now and in each day" onClick={() => { closeAll(); navigate('/usage'); }} />}
        </>
      )}
      {id === 'experimental' && (
        <>
          <Switch name="experimental" label="Features in development" hint="What is still being built. Today, only tools to test FlyBy: ready characters and a connection test" />
          {s.experimental && (
            <>
              <Action label="Load test characters" sub="The SRD model characters of every class, at levels 3, 11 and 20" onClick={onLoadTestCharacters} />
              <Action label="Remove test characters" sub="Deletes only the model characters from this device" onClick={onRemoveTestCharacters} />
              <Action label="Session test" sub="Connect two devices and measure the connection" onClick={openSessionTest} />
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function SettingsPanel() {
  const phone = useMediaQuery(PHONE_QUERY);
  const states = useStates();
  const [open, setOpen] = useState('appearance');
  const pick = (x) => (phone ? menu({ title: x.label, content: <Subject id={x.id} /> }) : setOpen(x.id));
  return (
    <div className={styles.panel}>
      <nav className={styles.subjects} aria-label="Settings subjects">
        {SUBJECTS.map((x) => (
          <button key={x.id} type="button" className={!phone && open === x.id ? `${styles.pick} ${styles.on}` : styles.pick} aria-current={!phone && open === x.id ? 'true' : undefined} data-press onClick={() => pick(x)}>
            <Icon name={x.icon} />
            <span className={styles.text}>
              <span className={styles.label}>{x.label}</span>
              <span className={`${styles.hint} ${styles.state}`}>{states[x.id]}</span>
            </span>
            {phone && <Icon name="chevronRight" />}
          </button>
        ))}
      </nav>
      {!phone && <div key={open} className={`${styles.body} fade-scroll`}><div className="motion-rise"><Subject id={open} /></div></div>}
    </div>
  );
}
