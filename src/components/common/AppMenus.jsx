// =============================================================================
// AppMenus: os submenus dos menus sanduíche (Home e ficha)
// =============================================================================
// O QUE FAZ
//   O conteúdo das janelinhas que os menus abrem (dialog.js, `menu()`), montado
//   com o MenuList. É o PADRÃO de menu do app (DDL-0098): o dropdown fica curto
//   (glossário, os grupos, feedback) e cada grupo abre uma janelinha.
//     Settings (Home, ficha, play mode, aventura e cena): a fonte de dados (DDL-0091: trocar,
//       atualizar e copiar o link da mesa, por useGameData; dentro de Settings desde o DDL-0367),
//       o tema (src/theme.js), a Character Guidance padrão, os tutoriais, o play mode (dados, sons,
//       munição, a janela do histórico) e os recursos experimentais (DDL-0111).
//     Export & import (ficha): Foundry, PDF e importar outro personagem.
//     Character guide (ficha): refazer o guia de criação e ligar o guia DESTE
//       personagem.
//
// FUNÇÕES
//   SettingsMenu({ onReplayTutorials }): as preferências, vivas (lê os stores).
//   onLoadTestCharacters(), onRemoveTestCharacters(): carregar e tirar os personagens
//     modelo, perguntando antes (DDL-0218).
//   SheetFilesMenu({ onExportFoundry, onExportPdf, onImport }): exportar e
//     importar.
//   SheetGuideMenu({ characterId, onRerun, onSetGuided }): o guia do
//     personagem, vivo (lê o personagem do store).
//
// DECISÕES E ARMADILHAS
//   - Tema, guia e ligar tutoriais são escolhas com keepOpen: o tema muda na hora,
//     com o submenu aberto, e serve de pré-visualização. "Replay tutorials" fecha,
//     porque o tour dispara nas telas, não aqui.
//   - A janela do histórico (HISTORY_EVENT_CHOICES, HISTORY_DAY_CHOICES) vale o
//     que vier PRIMEIRO; o padrão do plano é 500 ações ou 30 dias (DDL-0108).
//   - "Features in development" liga o que ainda não foi publicado; o play mode saiu dele no lançamento
//     (DDL-0283) e as opções do jogo (dados, sons, munição, histórico) ficam sempre. Com ele ligado aparecem
//     "Load test characters" e "Remove test characters" (DDL-0218, src/dev) e "Session test" (a tela da fase R0 da sessão
//     conectada, DDL-0423).
//   - Update e o link da mesa só existem com fonte por URL: o SRD embutido não tem
//     o que re-baixar nem endereço a passar.
//   - A Character Guidance aparece duas vezes, de propósito: em Settings é o
//     PADRÃO para personagens novos; em Character guide, o liga/desliga do
//     personagem aberto (`meta.guided`). Os subtítulos dizem qual é qual.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import MenuList from './MenuList';
import useSettingsStore from '../../store/settingsStore';
import useSessionStore from '../../store/sessionStore';
import useTutorialStore from '../../store/tutorialStore';
import useCharacterStore from '../../store/characterStore';
import { guidanceActive } from '../wizard/guidancePendencies';
import { describeSource } from '../../data/dataSource';
import useGameData from '../../hooks/useGameData';
import { THEME_CHOICES } from '../../theme';
import { confirm, problem } from './dialog';
import { foundryProblem } from '../../problems';
import { notify } from './notify';
import { withWaiting } from './waiting';
import { loadTestCharacters, removeTestCharacters } from '../../dev/testCharacters';

const GUIDANCE_CHOICES = [
  { value: 'ask', label: 'Ask each time', sub: 'Choose when you create a character' },
  { value: 'on', label: 'Always guided', sub: 'The step-by-step creation guide' },
  { value: 'off', label: 'Never guided', sub: 'Go straight to the sheet' },
];

const HISTORY_EVENT_CHOICES = [100, 500, 2000];
const HISTORY_DAY_CHOICES = [7, 30, 90];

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

/** As preferências do aparelho: tema, guia e tutoriais. */
export function SettingsMenu({ onReplayTutorials }) {
  const navigate = useNavigate();
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const { source, chooseSource, updateData, copySetupLink } = useGameData();
  const guidance = useSettingsStore((s) => s.guidance);
  const setGuidance = useSettingsStore((s) => s.setGuidance);
  const tutEnabled = useTutorialStore((s) => s.enabled);
  const setTutEnabled = useTutorialStore((s) => s.setEnabled);
  const playHistory = useSettingsStore((s) => s.playHistory);
  const setPlayHistory = useSettingsStore((s) => s.setPlayHistory);
  const experimental = useSettingsStore((s) => s.experimental);
  const setExperimental = useSettingsStore((s) => s.setExperimental);
  const diceAnimation = useSettingsStore((s) => s.diceAnimation);
  const setDiceAnimation = useSettingsStore((s) => s.setDiceAnimation);
  const diceSound = useSettingsStore((s) => s.diceSound);
  const setDiceSound = useSettingsStore((s) => s.setDiceSound);
  const physicalDice = useSettingsStore((s) => s.physicalDice);
  const setPhysicalDice = useSettingsStore((s) => s.setPhysicalDice);
  const rollAtOnce = useSettingsStore((s) => s.rollAtOnce);
  const setRollAtOnce = useSettingsStore((s) => s.setRollAtOnce);
  const trackAmmo = useSettingsStore((s) => s.trackAmmo);
  const setTrackAmmo = useSettingsStore((s) => s.setTrackAmmo);
  const keepAwake = useSettingsStore((s) => s.keepAwake);
  const setKeepAwake = useSettingsStore((s) => s.setKeepAwake);
  const askFirst = useSettingsStore((s) => s.askFirst);
  const setAskFirst = useSettingsStore((s) => s.setAskFirst);
  const shareRolls = useSettingsStore((s) => s.shareRolls);
  const setShareRolls = useSettingsStore((s) => s.setShareRolls);
  const dmRolls = useSettingsStore((s) => s.dmRolls);
  const setDmRolls = useSettingsStore((s) => s.setDmRolls);
  const inSession = useSessionStore((s) => !!(s.host || s.guest));

  return (
    <MenuList
      items={[
        { heading: 'Game data' },
        { label: 'Game data source', sub: describeSource(source), onClick: chooseSource },
        ...(source?.kind === 'url'
          ? [
              { label: 'Update game data', sub: 'Re-download from the data source', onClick: updateData },
              { label: 'Copy setup link', sub: 'Players who open it get this game data. They can keep it as their link to FlyBy', onClick: copySetupLink },
            ]
          : []),
        { heading: 'Theme' },
        ...THEME_CHOICES.map((t) => ({
          label: t.label,
          checked: theme === t.value,
          keepOpen: true,
          onClick: () => setTheme(t.value),
        })),
        { heading: 'Guide for new characters' },
        ...GUIDANCE_CHOICES.map((g) => ({
          label: g.label,
          sub: g.sub,
          checked: guidance === g.value,
          keepOpen: true,
          onClick: () => setGuidance(g.value),
        })),
        { heading: 'Tutorials' },
        {
          label: 'Show tutorials',
          sub: 'Short walkthroughs the first time you see each screen',
          checked: tutEnabled,
          toggle: true,
          keepOpen: true,
          onClick: () => setTutEnabled(!tutEnabled),
        },
        { label: 'Replay tutorials', sub: 'Show them all again as you navigate', onClick: onReplayTutorials },
        { heading: 'Rolling' },
        { label: 'Roll at once', sub: 'One tap rolls, unless there is something to choose. Adjust it on the result card', checked: rollAtOnce, toggle: true, keepOpen: true, onClick: () => setRollAtOnce(!rollAtOnce) },
        { heading: 'Dice animation' },
        { label: 'All dice', sub: 'Every roll shows its dice: the d20 up close, the rest in a tray', checked: diceAnimation === 'all', keepOpen: true, onClick: () => setDiceAnimation('all') },
        { label: 'Only the d20', sub: 'Damage, healing and hit dice show just the result', checked: diceAnimation === 'd20', keepOpen: true, onClick: () => setDiceAnimation('d20') },
        { label: 'Off', sub: 'Only the result appears', checked: diceAnimation === 'off', keepOpen: true, onClick: () => setDiceAnimation('off') },
        { heading: 'Physical dice' },
        { label: 'Off', sub: 'The app rolls every die', checked: physicalDice === 'off', keepOpen: true, onClick: () => setPhysicalDice('off') },
        { label: 'Only the d20', sub: 'Type the d20 you rolled at the table; the app rolls the rest', checked: physicalDice === 'd20', keepOpen: true, onClick: () => setPhysicalDice('d20') },
        { label: 'All rolls', sub: 'Type every die you rolled at the table', checked: physicalDice === 'all', keepOpen: true, onClick: () => setPhysicalDice('all') },
        { heading: 'Ammunition' },
        { label: 'Track ammunition', sub: 'Each shot spends an arrow, bolt or bullet from the inventory', checked: trackAmmo !== false, toggle: true, keepOpen: true, onClick: () => setTrackAmmo(trackAmmo === false) },
        { heading: 'Sound' },
        { label: 'Dice sounds', sub: 'Rolling, landing, bonuses, natural 20 and natural 1', checked: diceSound !== false, toggle: true, keepOpen: true, onClick: () => setDiceSound(diceSound === false) },
        ...(experimental || inSession
          ? [
              { heading: 'Connected session' },
              { label: 'Keep the screen on', sub: 'While this device is in a session. Off saves battery, and the connection returns when you unlock', checked: keepAwake, toggle: true, keepOpen: true, onClick: () => setKeepAwake(!keepAwake) },
              { label: 'Ask me first', sub: 'Damage, healing and conditions from the DM wait for your OK', checked: askFirst, toggle: true, keepOpen: true, onClick: () => setAskFirst(!askFirst) },
              { label: 'Share my rolls', sub: 'The table sees what your character rolls', checked: shareRolls, toggle: true, keepOpen: true, onClick: () => setShareRolls(!shareRolls) },
              ...(experimental ? [{ label: 'Show the DM rolls', sub: 'The players see what you roll as the DM', checked: dmRolls, toggle: true, keepOpen: true, onClick: () => setDmRolls(!dmRolls) }] : []),
            ]
          : []),
        { heading: 'Play history' },
        ...HISTORY_EVENT_CHOICES.map((n) => ({
          label: `Last ${n} actions`,
          checked: playHistory.maxEvents === n,
          keepOpen: true,
          onClick: () => setPlayHistory({ maxEvents: n }),
        })),
        ...HISTORY_DAY_CHOICES.map((n) => ({
          label: `Up to ${n} days old`,
          sub: n === HISTORY_DAY_CHOICES[0] ? 'Older actions leave the history and can no longer be undone' : undefined,
          checked: playHistory.maxAgeDays === n,
          keepOpen: true,
          onClick: () => setPlayHistory({ maxAgeDays: n }),
        })),
        { heading: 'Experimental' },
        {
          label: 'Features in development',
          sub: 'Tools that are still being built; today, the SRD test characters, Adventures (the game master side) and connected sessions',
          checked: experimental,
          toggle: true,
          keepOpen: true,
          onClick: () => setExperimental(!experimental),
        },
        ...(experimental
          ? [
              { label: 'Load test characters', sub: 'The SRD model characters of every class, at levels 3, 11 and 20', onClick: onLoadTestCharacters },
              { label: 'Remove test characters', sub: 'Deletes only the model characters from this device', onClick: onRemoveTestCharacters },
              { label: 'Session test', sub: 'Connect two devices on the same Wi-Fi and measure the connection', onClick: () => navigate('/session-test') },
            ]
          : []),
      ]}
    />
  );
}

/** Exportar a ficha (Foundry, PDF) e importar outro personagem. */
export function SheetFilesMenu({ onExportFoundry, onExportPdf, onImport }) {
  return (
    <MenuList
      items={[
        { label: 'Export to Foundry VTT', sub: 'Foundry actor JSON', busyLabel: 'Creating the file…', onClick: onExportFoundry, onProblem: (e) => problem(foundryProblem(e)) },
        { label: 'Export PDF', sub: 'Printable character sheet', onClick: onExportPdf },
        { label: 'Import character', sub: 'Opens a new character from a Foundry file', onClick: onImport },
      ]}
    />
  );
}

/** O guia deste personagem: refazer a criação e ligar ou desligar a ajuda. */
export function SheetGuideMenu({ characterId, onRerun, onSetGuided }) {
  const character = useCharacterStore((s) => s.getById(characterId));
  const guided = character ? guidanceActive(character) : false;
  return (
    <MenuList
      items={[
        { label: 'Re-run the creation guide', sub: 'The full step-by-step, from the start', onClick: onRerun },
        {
          label: 'Guide for this character',
          sub: 'The guide button and the level-up help on this sheet',
          checked: guided,
          toggle: true,
          keepOpen: true,
          onClick: () => onSetGuided(!guided),
        },
      ]}
    />
  );
}
