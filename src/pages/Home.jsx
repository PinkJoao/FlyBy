// =============================================================================
// Home: a tela inicial, com os personagens e (para o mestre) as campanhas
// =============================================================================
// O QUE FAZ
//   Uma linha no topo (o logo, Characters | Campaigns, o menu) e, embaixo, o lado aberto: CharacterRoster ou CampaignRoster
//   (components/home), que trazem a busca, os cartões, o acampamento e a licença numa área que rola. No Samsung Internet, um aviso
//   dispensável sob o topo manda instalar pelo Chrome (installHint, DDL-0095).
//
// FUNÇÕES
//   Home(): a página. Por dentro: startNew, createNew e switchSide (o lado).
//   Attribution(): a fonte dos dados e a licença, inteiras, no fim da lista.
//
// DECISÕES E ARMADILHAS
//   - Characters | Campaigns (DDL-0356, DDL-0358): lembrado no settingsStore (`homeMode`). Só aparece com os recursos em
//     desenvolvimento ligados; sem eles, a Home é sempre a de personagens. No lado Campaigns o menu troca "Import character" por
//     "Import campaign or adventure" (useAdventureImport). No toque, arrastar a lista para o lado troca também (useSwipeNav no <main>,
//     DDL-0418), e o conteúdo desliza do lado dele (`sideDir`, DDL-0413).
//   - O topo é uma linha e só ela é fixa (DDL-0480): a busca, a ordem e a licença rolam com a lista.
//   - Criar respeita a Character Guidance: 'ask' pergunta, com "remember my answer". O guiado vai para a rota do wizard, marca
//     `meta.creating` e usa Standard Array; "just the sheet" grava `guided: false`.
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
import useAdventureImport from '../hooks/useAdventureImport';
import useCharacterImport from '../hooks/useCharacterImport';
import { useSwipeNav } from '../hooks/useSwipeNav';
import { seedTutorials } from '../store/tutorialStore';
import { isSamsungInternet, isStandalone, chromeIntentUrl } from '../installHint';
import AppMenu from '../components/common/AppMenu';
import Button from '../components/common/Button';
import SegmentedControl from '../components/common/SegmentedControl';
import { buttonClass } from '../components/common/buttonClass';
import { ask } from '../components/common/dialog';
import CampaignRoster from '../components/home/CampaignRoster';
import CharacterRoster from '../components/home/CharacterRoster';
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
  const { inputRef, onFileChange, pickFile } = useCharacterImport();
  const { inputRef: adventureInputRef, onFileChange: onAdventureFile, pickFile: pickAdventureFile } = useAdventureImport();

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
  const createNew = async () => {
    if (guidance === 'on') return startNew(true);
    if (guidance === 'off') return startNew(false);
    const res = await ask({
      title: 'Character Guidance',
      message: 'Want a step-by-step guide through creation, or jump straight into the sheet?',
      fields: [{ type: 'checkbox', name: 'remember', label: 'Remember my answer' }],
      actions: [
        { label: 'Just the sheet', value: 'plain' },
        { label: 'Guide me', value: 'guided', tone: 'primary', autoFocus: true },
      ],
      dismissValue: null,
    });
    if (!res || res.action == null) return;
    const guided = res.action === 'guided';
    if (res.values.remember) setGuidance(guided ? 'on' : 'off');
    startNew(guided);
  };

  const view = useSettingsStore((s) => s.selectorView?.roster ?? 'list');
  const experimental = useSettingsStore((s) => s.experimental);
  const homeMode = useSettingsStore((s) => s.homeMode);
  const setHomeMode = useSettingsStore((s) => s.setHomeMode);
  const side = experimental ? homeMode : 'characters';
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
    canNext: experimental && side === 'characters',
    canPrev: experimental && side === 'adventures',
  });

  const foot = <Attribution />;
  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.topbar}>
        <span className={styles.brand}>
          <img src="/logo.svg" alt="FlyBy" className={styles.brandLogo} />
          <span className={styles.brandName} aria-hidden="true">FlyBy</span>
        </span>
        {experimental ? (
          <SegmentedControl
            ariaLabel="Characters or campaigns"
            value={side}
            onChange={switchSide}
            options={[['characters', 'Characters'], ['adventures', 'Campaigns']]}
          />
        ) : (
          <h2 className={styles.rosterTitle}>Characters</h2>
        )}
        <span className={styles.menu}>
          {side === 'adventures'
            ? <AppMenu subject="Campaigns" items={[{ label: 'Import campaign or adventure', onClick: pickAdventureFile }]} />
            : <AppMenu subject="Characters" items={[{ label: 'Import character', sub: 'Foundry JSON', onClick: pickFile }]} />}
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
            ? <CampaignRoster view={view} foot={foot} onImport={pickAdventureFile} />
            : <CharacterRoster view={view} foot={foot} onNew={createNew} onImport={pickFile} />}
        </div>
      </main>

      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={onFileChange} />
      <input ref={adventureInputRef} type="file" accept="application/json,.json" hidden onChange={onAdventureFile} />
    </div>
  );
}
