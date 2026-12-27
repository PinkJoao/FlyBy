// =============================================================================
// Home: a tela inicial, com os personagens e (para o mestre) as campanhas
// =============================================================================
// O QUE FAZ
//   Uma linha no topo (o logo, Characters | Campaigns, o menu) e, embaixo, o lado aberto: CharacterRoster ou CampaignRoster
//   (components/home), que trazem a busca, os cartões, o acampamento e a licença numa área que rola. No Samsung Internet, um aviso
//   dispensável sob o topo manda instalar pelo Chrome (installHint).
//
// FUNÇÕES
//   Home(): a página. Por dentro: startNew, createNew e switchSide (o lado).
//   Attribution(): a fonte dos dados e a licença, inteiras, no fim da lista.
//
// DECISÕES E ARMADILHAS
//   - Characters | Campaigns: lembrado no settingsStore (`homeMode`). Só aparece com os recursos em
//     desenvolvimento ligados; sem eles, a Home é sempre a de personagens. No lado Campaigns o menu troca "Import character" por
//     "Import campaign or adventure" (useAdventureImport). No toque, arrastar a lista para o lado troca também (useSwipeNav no <main>), e o conteúdo desliza do lado dele (`sideDir`).
//   - O topo é uma linha e só ela é fixa: a busca, a ordem e a licença rolam com a lista.
//   - Criar respeita a preferência `guidance`: 'ask' abre os três jeitos (NewCharacterWays), com "remember my answer". O guiado vai para a
//     rota do wizard, marca `meta.creating` e usa Standard Array; "Ready to play" abre os heróis prontos; "just the sheet" grava
//     `guided: false`.
//   - Semeadura do tutorial na 1a carga do roster: quem já tem personagens nasce com os tours vistos; instalação nova os mantém para
//     disparar.
//   - O aviso do Samsung Internet lembra que os personagens ficam neste navegador: o Chrome tem armazenamento próprio, então exportar
//     antes evita a surpresa.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { slideClass } from '../motion';
import useCharacterStore from '../store/characterStore';
import useSettingsStore from '../store/settingsStore';
import { useData } from '../data/dataContext';
import useImport from '../hooks/useImport';
import { useSwipeNav } from '../hooks/useSwipeNav';
import { seedTutorials } from '../store/tutorialStore';
import { isSamsungInternet, isStandalone, chromeIntentUrl } from '../installHint';
import { openExport } from '../components/backup/backupDialogs';
import AppMenu from '../components/common/AppMenu';
import Button from '../components/common/Button';
import SegmentedControl from '../components/common/SegmentedControl';
import { buttonClass } from '../components/common/buttonClass';
import { menu } from '../components/common/dialog';
import CampaignRoster from '../components/home/CampaignRoster';
import CharacterRoster from '../components/home/CharacterRoster';
import NewCharacterWays from '../components/home/NewCharacterWays';
import styles from './Home.module.css';

/** A fonte dos dados e a licença, no fim da lista. */
function Attribution() {
  const navigate = useNavigate();
  const { source } = useData();
  return (
    <footer className={styles.attribution}>
      {source?.kind === 'srd' ? 'Built-in game data in the ' : 'Game data from '}
      <a href="https://5e.tools" target="_blank" rel="noopener noreferrer">5e.tools</a>
      {source?.kind === 'srd' ? ' format' : ''}. Includes SRD
      5.2 and SRD 5.1 content © Wizards of the Coast, licensed under{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
        CC BY 4.0
      </a>
      . An unofficial fan-made tool, not affiliated with or endorsed by Wizards of the Coast.{' '}
      <a
        href="/about"
        onClick={(e) => {
          e.preventDefault();
          navigate('/about');
        }}
      >
        Credits
      </a>
    </footer>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { inputProps, pickFile } = useImport();

  const count = useCharacterStore((s) => s.characters.length);
  const loaded = useCharacterStore((s) => s.loaded);
  const load = useCharacterStore((s) => s.load);
  const create = useCharacterStore((s) => s.create);
  const guidance = useSettingsStore((s) => s.guidance);
  const setGuidance = useSettingsStore((s) => s.setGuidance);
  const samsungHintDismissed = useSettingsStore((s) => s.samsungHintDismissed);
  const dismissSamsungHint = useSettingsStore((s) => s.dismissSamsungHint);
  const showSamsungHint = !samsungHintDismissed && isSamsungInternet(navigator.userAgent) && !isStandalone();

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    if (loaded) seedTutorials(count);
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Cria o personagem e navega (guiado vai ao wizard). */
  const startNew = async (guided) => {
    const c = await create(
      guided ? { creating: true, guided: true, scoreMethod: 'standard-array' } : { guided: false },
    );
    navigate(guided ? `/build/${c.id}/wizard` : `/build/${c.id}`);
  };

  /** O fluxo de novo personagem, respeitando a preferência de guidance. */
  const createNew = () => {
    const go = (way) => (way === 'ready' ? navigate('/heroes') : startNew(way === 'on'));
    if (guidance !== 'ask') return go(guidance);
    const onPick = (way, remember) => {
      if (remember) setGuidance(way);
      go(way);
    };
    return menu({ title: 'New character', maxWidth: 440, content: <NewCharacterWays onPick={onPick} /> });
  };

  const view = useSettingsStore((s) => s.selectorView?.roster ?? 'list');
  const side = useSettingsStore((s) => s.homeMode);
  const setHomeMode = useSettingsStore((s) => s.setHomeMode);
  const [sideDir, setSideDir] = useState(null);
  const mainRef = useRef(null);
  /** Troca o lado (Characters | Campaigns), deslizando do lado dele. */
  const switchSide = (v) => {
    setSideDir(v === 'adventures' ? 'next' : 'prev');
    setHomeMode(v);
  };
  useSwipeNav(mainRef, {
    onNext: () => switchSide('adventures'),
    onPrev: () => switchSide('characters'),
    canNext: side === 'characters',
    canPrev: side === 'adventures',
  });

  const foot = <Attribution />;
  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.topbar}>
        <span className={styles.brand}>
          <img src="/logo.svg" alt="FlyBy" className={styles.brandLogo} />
          <span className={styles.brandName} aria-hidden="true">FlyBy</span>
        </span>
        <SegmentedControl
          ariaLabel="Characters or campaigns"
          value={side}
          onChange={switchSide}
          options={[['characters', 'Characters'], ['adventures', 'Campaigns']]}
        />
        <span className={styles.menu}>
          <AppMenu
            subject={side === 'adventures' ? 'Campaigns' : 'Characters'}
            items={[
              { label: 'Import', sub: 'Characters, campaigns, settings', onClick: pickFile },
              { label: 'Export', sub: 'Everything, or only what you pick', onClick: openExport },
            ]}
          />
        </span>
      </header>

      {showSamsungHint && (
        <aside className={styles.installHint}>
          <p className={styles.installHintText}>
            Installing from Samsung Internet is blocked by Google Play Protect. To install
            FlyBy as an app, open it in Chrome. Characters stay in this browser, so export
            any you made here first.
          </p>
          <div className={styles.installHintActions}>
            <a className={buttonClass({ size: 'sm', variant: 'primary' })} href={chromeIntentUrl(window.location)}>
              Open in Chrome
            </a>
            <Button size="sm" onClick={dismissSamsungHint}>Dismiss</Button>
          </div>
        </aside>
      )}

      <main ref={mainRef} className={styles.main}>
        <div key={side} className={`${styles.side} ${slideClass(sideDir)}`}>
          {side === 'adventures'
            ? <CampaignRoster view={view} foot={foot} onImport={pickFile} />
            : <CharacterRoster view={view} foot={foot} onNew={createNew} onImport={pickFile} />}
        </div>
      </main>

      <input {...inputProps} />
    </div>
  );
}
