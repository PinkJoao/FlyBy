// =============================================================================
// Home: o roster de personagens
// =============================================================================
// O QUE FAZ
//   A marca e o menu sanduíche no topo; abaixo, centralizados, o título (ou, com os
//   recursos em desenvolvimento ligados, o alternador Characters | Campaigns), a barra
//   de busca, agrupamento e ordenação (como no Inventário e nas Magias) com o botão
//   "Add", e a lista (só ela rola; a página cabe na tela). O menu tem o
//   glossário, importar, o submenu Settings em janelinha (AppMenus: a fonte de dados,
//   o tema, o guia, os tutoriais) e o feedback. No Samsung Internet, um aviso dispensável sob o topo manda instalar
//   pelo Chrome (installHint, DDL-0095).
//
// FUNÇÕES
//   Home(): a página. Por dentro: startNew, createNew, openSettings (o submenu), switchSide (o lado), open (a ficha ou o guia) e as
//     ações por card (jogar, duplicar,
//     exportar Foundry e PDF, apagar).
//
// DECISÕES E ARMADILHAS
//   - Characters | Campaigns (DDL-0356, DDL-0358): o mesmo SegmentedControl do Build | Play no
//     lugar do título, lembrado no settingsStore (`homeMode`); o lado Campaigns é a
//     CampaignRoster, com os mesmos controles e o mesmo alternador de vista. Só aparece com os
//     recursos em desenvolvimento ligados; sem eles, a Home é sempre a de personagens. No lado
//     Campaigns o menu troca "Import character" por "Import campaign or adventure" (useAdventureImport). No toque, arrastar a
//     lista para o lado troca também (useSwipeNav no <main>, switchSide; DDL-0418), como as abas da ficha.
//     Trocar de lado desliza o conteúdo do lado dele (Campaigns entra da direita; `sideDir`, slideClass, DDL-0413).
//   - A lista tem três jeitos de ver (DDL-0308, fase U6 do docs/UI-STUDY.md): Lista,
//     Grade (no desktop a página alarga até 1240 px) e Carrossel (um card grande por
//     vez, deslizando de lado), lembrados no settingsStore como o modo dos seletores
//     (`selectorView.roster`). O "New Character" é o PRIMEIRO card em todos, e some
//     durante uma busca. Cada card tem os dois caminhos lado a lado, só com ícone: Build
//     (o martelo) e Play (o play), DDL-0309; a atribuição fica presa ao pé da página.
//   - Duplicar, apagar e ordenar movem só os cards que mudam (useListMotion, DDL-0432); buscar e trocar de vista trocam a
//     lista de uma vez.
//   - Abrir pelo card leva o retrato e o nome (`data-travel`) até o topo da ficha, e voltar os traz (usePageTravel, DDL-0433):
//     por isso o `state: TRAVEL` na navegação.
//   - Criar respeita a Character Guidance: 'ask' pergunta, com "remember my
//     answer". O guiado vai para a rota do wizard, marca `meta.creating` e usa
//     Standard Array; "just the sheet" grava `guided: false`.
//   - Semeadura do tutorial na 1a carga do roster: quem já tem personagens nasce
//     com os tours vistos; instalação nova os mantém para disparar.
//   - O PDF usa o mesmo pipeline do Builder, importado dinamicamente.
//   - O botão de play do card abre o play mode (DDL-0004; lançado no DDL-0283, antes só com os recursos experimentais,
//     DDL-0111), e some enquanto a criação guiada não termina, porque não há ficha para jogar ainda.
//   - O aviso do Samsung Internet lembra que os personagens ficam neste navegador:
//     o Chrome tem armazenamento próprio, então exportar antes evita a surpresa.
//   - O menu agrupa em submenus porque passava de dez itens, três deles títulos
//     desabilitados; as escolhas de Settings aplicam na hora (MenuList, keepOpen).
//   - A fonte de dados (trocar, atualizar, o link da mesa) mora em Settings desde o DDL-0367
//     (useGameData), igual em todas as telas.
// -----------------------------------------------------------------------------

import Button from '../components/common/Button';
import SegmentedControl from '../components/common/SegmentedControl';
import SearchField from '../components/common/SearchField';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { slideClass } from '../motion';
import useCampaignKeys from '../store/campaignKeys';
import useCharacterStore from '../store/characterStore';
import useSettingsStore from '../store/settingsStore';
import { useData } from '../data/dataContext';
import useCharacterImport from '../hooks/useCharacterImport';
import { assembleFoundryActor } from '../engine/foundryActor';
import { loadFoundryMechanics } from '../engine/foundryMechanicsData';
import { deriveFromDb } from '../engine/resolve';
import { totalLevel, classNames } from '../schema/character';
import { orderRoster } from './roster';
import MenuButton from '../components/common/MenuButton';
import { openGlossary } from '../store/glossaryStore';
import { FEEDBACK_URL } from '../feedback';
import useTutorialStore, { seedTutorials } from '../store/tutorialStore';
import { confirm, ask, menu, problem } from '../components/common/dialog';
import { isSamsungInternet, isStandalone, chromeIntentUrl } from '../installHint';
import { SettingsMenu } from '../components/common/AppMenus';
import styles from './Home.module.css';
import Icon from '../components/common/Icon';
import { showPdfExport } from '../components/common/pdfExportDialog';
import SortButton from '../components/common/SortButton';
import { NAME_SORT } from '../sorting';
import { buttonClass } from '../components/common/buttonClass';
import CampaignRoster from '../components/adventures/CampaignRoster';
import useAdventureImport from '../hooks/useAdventureImport';
import { useSwipeNav } from '../hooks/useSwipeNav';
import PageLoading from '../components/common/PageLoading';
import useWaiting from '../hooks/useWaiting';
import useListMotion from '../hooks/useListMotion';
import { TRAVEL } from '../hooks/usePageTravel';
import { foundryProblem } from '../problems';
import { withWaiting } from '../components/common/waiting';
import { portraitIcon } from '../components/common/portraitIcon';

const VIEWS = [
  { id: 'list', label: 'List', icon: 'viewList' },
  { id: 'grid', label: 'Grid', icon: 'viewGrid' },
  { id: 'carousel', label: 'Carousel', icon: 'viewCards' },
];

const SORT_OPTIONS = [
  NAME_SORT,
  { value: 'level', label: 'Level', defaultDir: 'desc', dirLabels: ['Lowest first', 'Highest first'] },
  { value: 'created', label: 'Recent', defaultDir: 'desc', dirLabels: ['Oldest first', 'Newest first'] },
  { value: 'class', label: 'Class', defaultDir: 'asc', dirLabels: ['A to Z', 'Z to A'] },
];

export default function Home() {
  const navigate = useNavigate();
  const { inputRef, onFileChange, pickFile } = useCharacterImport();
  const { inputRef: adventureInputRef, onFileChange: onAdventureFile, pickFile: pickAdventureFile } = useAdventureImport();

  const characters = useCharacterStore((s) => s.characters);
  const loaded = useCharacterStore((s) => s.loaded);
  const load = useCharacterStore((s) => s.load);
  const create = useCharacterStore((s) => s.create);
  const duplicate = useCharacterStore((s) => s.duplicate);
  const remove = useCharacterStore((s) => s.remove);
  const guidance = useSettingsStore((s) => s.guidance);
  const setGuidance = useSettingsStore((s) => s.setGuidance);
  const samsungHintDismissed = useSettingsStore((s) => s.samsungHintDismissed);
  const dismissSamsungHint = useSettingsStore((s) => s.dismissSamsungHint);
  const showSamsungHint = !samsungHintDismissed && isSamsungInternet(navigator.userAgent) && !isStandalone();
  const setTutEnabled = useTutorialStore((s) => s.setEnabled);
  const resetTutorials = useTutorialStore((s) => s.resetSeen);
  const replayTutorials = () => {
    setTutEnabled(true);
    resetTutorials();
  };
  const { db, source } = useData();

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    if (loaded) seedTutorials(characters.length);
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

  /** O submenu Settings: tema, guia e tutoriais (AppMenus). */
  const openSettings = () => menu({ title: 'Settings', content: <SettingsMenu onReplayTutorials={replayTutorials} /> });


  const handleExport = async (character) => {
    let actor;
    try {
      actor = await withWaiting('Exporting character', async () => {
        await loadFoundryMechanics();
        return assembleFoundryActor(character, db);
      });
    } catch (e) {
      console.error('Failed to export the character', e);
      await problem(foundryProblem(e));
      return;
    }
    const blob = new Blob([JSON.stringify(actor, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safe = (character.meta.name || 'character').replace(/[^\w.-]+/g, '_');
    a.href = url;
    a.download = `${safe}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = (character) =>
    showPdfExport(async (options) => {
      const { exportCharacterPdf } = await import('../pdf/exportPdf');
      await exportCharacterPdf(character, deriveFromDb(character, db), db, options);
    });

  const askDelete = async (character) => {
    const ok = await confirm({
      title: 'Delete character',
      message: `Delete "${character.meta.name || 'Unnamed'}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) remove(character.id);
  };

  const items = useMemo(
    () => {
      const option = SORT_OPTIONS.find((o) => o.value === sortBy) ?? SORT_OPTIONS[0];
      return orderRoster(characters, { query, sortBy, reverse: sortDir !== option.defaultDir })[0].items;
    },
    [characters, query, sortBy, sortDir],
  );

  const total = characters.length;
  const wait = useWaiting(!loaded);

  const view = useSettingsStore((s) => s.selectorView?.roster ?? 'list');
  const setView = useSettingsStore((s) => s.setSelectorView);
  const experimental = useSettingsStore((s) => s.experimental);
  const homeMode = useSettingsStore((s) => s.homeMode);
  const setHomeMode = useSettingsStore((s) => s.setHomeMode);
  const side = experimental ? homeMode : 'characters';
  const [sideDir, setSideDir] = useState(null);
  const mainRef = useRef(null);
  const listRef = useRef(null);
  useListMotion(listRef, `${view}|${query}`);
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

  const viewToggle = (
    <SegmentedControl
      size="row"
      className={styles.viewToggle}
      ariaLabel={side === 'adventures' ? 'How to show the campaigns' : 'How to show the characters'}
      value={view}
      onChange={(v) => setView('roster', v)}
      options={VIEWS.map((v) => [v.id, <span key={v.id} className={styles.viewOpt} title={v.label}><Icon name={v.icon} /><span className={styles.srOnly}>{v.label}</span></span>])}
    />
  );

  /** Abre a ficha a partir do card (ou o guia, enquanto a criação não termina). */
  const open = (c) => (c.meta?.creating ? navigate(`/build/${c.id}/wizard`) : navigate(`/build/${c.id}`, { state: TRAVEL }));

  const cards = useCampaignKeys((s) => s.cards);
  const renderCard = (c) => {
    const summary = classNames(c);
    return (
      <li key={c.id} data-motion-key={c.id} className={styles.card}>
        <button
          type="button"
          className={styles.cardMain}
          data-press
          onClick={() => open(c)}
        >
          {c.meta.portrait ? (
            <img className={styles.avatarImg} src={c.meta.portrait} alt="" aria-hidden="true" data-travel="portrait" />
          ) : (
            <span className={styles.avatar} aria-hidden="true" data-travel="portrait">
              <Icon name={portraitIcon(c)} />
            </span>
          )}
          <span className={styles.info}>
            <span className={styles.name} data-travel="name">{c.meta.name || 'Unnamed'}</span>
            <span className={styles.sub}>
              Level {totalLevel(c)}
              {summary ? ` · ${summary}` : ''}
            </span>
            {cards[c.id] && <span className={`${styles.sub} ${styles.subPlain}`}>In {cards[c.id].map((x) => x.name).join(', ')}</span>}
          </span>
        </button>
        <div className={styles.cardActions}>
          <Button icon size="sm" title="Build" aria-label={`Build ${c.meta.name || 'character'}`} onClick={() => open(c)}>
            <Icon name="build" />
          </Button>
          {!c.meta?.creating && (
            <Button icon size="sm" title="Play" aria-label={`Play ${c.meta.name || 'character'}`} onClick={() => navigate(`/play/${c.id}`, { state: TRAVEL })}>
              <Icon name="play" />
            </Button>
          )}
          <MenuButton
            buttonClassName={buttonClass({ icon: true, size: 'sm' })}
            buttonTitle="Character options"
            items={[
              { label: 'Duplicate', onClick: () => duplicate(c.id) },
              { label: 'Export', sub: 'Foundry actor JSON', onClick: () => handleExport(c) },
              { label: 'Export PDF', sub: 'Printable character sheet', onClick: () => handleExportPdf(c) },
              { label: 'Delete', danger: true, onClick: () => askDelete(c) },
            ]}
          >
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      </li>
    );
  };

  const attribution = (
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

  return (
    <div className={view === 'grid' ? `${styles.page} ${styles.pageWide} motion-page` : `${styles.page} motion-page`}>
      <header className={styles.topbar}>
        <span className={styles.brand}>
          <img src="/logo.svg" alt="" className={styles.brandLogo} />
          FlyBy
        </span>
        <MenuButton
          buttonClassName={buttonClass({ icon: true })}
          buttonTitle="Settings"
          items={[
            { label: 'Glossary', sub: 'Search every rule, spell, item and feature', onClick: openGlossary },
            side === 'adventures'
              ? { label: 'Import campaign or adventure', sub: 'FlyBy file', onClick: pickAdventureFile }
              : { label: 'Import character', sub: 'Foundry actor JSON', onClick: pickFile },
            ...(side !== 'adventures' ? [{ label: 'Join a session', sub: 'Read the DM\'s code and play connected', onClick: () => navigate('/join') }] : []),
            { label: 'Settings', sub: 'Game data, theme, creation guide and tutorials', onClick: openSettings },
            { label: 'About FlyBy', sub: 'Version, credits and licenses', onClick: () => navigate('/about') },
            { label: 'Feedback / report a bug', sub: 'Sends an e-mail', href: FEEDBACK_URL },
          ]}
        >
          <span aria-hidden="true"><Icon name="menu" /></span>
        </MenuButton>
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
        {experimental ? (
          <SegmentedControl
            className={styles.sideToggle}
            ariaLabel="Characters or campaigns"
            value={side}
            onChange={switchSide}
            options={[['characters', 'Characters'], ['adventures', 'Campaigns']]}
          />
        ) : (
          <h2 className={`${styles.rosterTitle} ornate-rule ornate-rule-center`}>Characters</h2>
        )}

        <div key={side} className={`${styles.side} ${slideClass(sideDir)}`}>
        {side === 'adventures' ? (
          <CampaignRoster view={view} viewToggle={viewToggle} />
        ) : wait.on ? (
          <PageLoading wait={wait} shape="roster" view={view} label="Loading your characters…" />
        ) : total === 0 ? (
          <div className={styles.empty}>
            <p>No characters yet.</p>
            <Button variant="primary" onPage onClick={createNew}>
              <Icon name="plus" /> New Character
            </Button>
          </div>
        ) : (
          <>
            <div className={styles.controls}>
              <SearchField placeholder="Search…" ariaLabel="Search characters" value={query} onChange={setQuery} count={items.length} />
              <SortButton
                options={SORT_OPTIONS}
                value={sortBy}
                dir={sortDir}
                onChange={(value, dir) => {
                  setSortBy(value);
                  setSortDir(dir);
                }}
              />
              {viewToggle}
            </div>

            <div className={`${styles.listScroll} fade-scroll`}>
              <ul ref={listRef} className={`${styles.list} ${styles[view] ?? ''}`} data-wheel-x={view === 'carousel' ? '' : undefined}>
                {!query && (
                  <li className={`${styles.card} ${styles.newCard}`}>
                    <button type="button" className={styles.cardMain} data-press onClick={createNew}>
                      <span className={`${styles.avatar} ${styles.newIcon}`} aria-hidden="true">
                        <Icon name="plus" />
                      </span>
                      <span className={styles.info}>
                        <span className={styles.name}>New Character</span>
                        <span className={styles.newSub}>With the step-by-step guide, or straight to the sheet</span>
                      </span>
                    </button>
                  </li>
                )}
                {items.map(renderCard)}
              </ul>
              {items.length === 0 && query && <p className={styles.muted}>No characters match your search.</p>}
            </div>
          </>
        )}
        </div>
      </main>
      {attribution}


      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={onFileChange} />
      <input ref={adventureInputRef} type="file" accept="application/json,.json" hidden onChange={onAdventureFile} />
    </div>
  );
}
