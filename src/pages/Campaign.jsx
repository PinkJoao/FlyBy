// =============================================================================
// Campaign: a página de uma campanha (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/campaign/:id`, aberta pelo lado Campaigns da Home (DDL-0454): a capa, o nome e o grupo no topo, e o que serve à mesa
//   inteira em quatro abas (CampaignTabs): Adventures, Party, NPCs e World.
//
// FUNÇÕES
//   Campaign(): a página. partyLine(party): "4 players · level 5".
//
// DECISÕES E ARMADILHAS
//   - Sem Build | Play, como a aventura (DDL-0393). Sem o recurso em desenvolvimento ligado, volta para a Home (DDL-0359).
//   - Renomear, exportar e apagar são os campaignItems (dmActions), os mesmos do ⋯ da lista.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { campaignItems } from '../components/adventures/dmActions';
import { NpcsTab } from '../components/adventures/AdventureTabs';
import { AdventuresTab, PartyTab } from '../components/adventures/CampaignTabs';
import CoverIdentity from '../components/adventures/CoverIdentity';
import StoryTab from '../components/adventures/StoryTab';
import AppMenu from '../components/common/AppMenu';
import BackButton from '../components/common/BackButton';
import PageLoading from '../components/common/PageLoading';
import TabBar from '../components/common/TabBar';
import useAdventureImport from '../hooks/useAdventureImport';
import useLazySave from '../hooks/useLazySave';
import useTabSwipe from '../hooks/useTabSwipe';
import useWaiting from '../hooks/useWaiting';
import { partyLevels } from '../schema/adventure';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import { maybeStartTutorial } from '../store/tutorialStore';
import { TUT } from '../tutorial/anchors';
import styles from './Adventure.module.css';

const TABS = ['Adventures', 'Party', 'NPCs', 'World'];
const { getCampaign, saveCampaign, load } = useAdventureStore.getState();
const REPO = { latest: getCampaign, save: saveCampaign };

/** "4 players · level 5". */
const partyLine = (party) => [party.length ? `${party.length} player${party.length === 1 ? '' : 's'}` : 'No players yet', partyLevels(party)].filter(Boolean).join(' · ');

export default function Campaign() {
  const { id } = useParams();
  const navigate = useNavigate();
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const stored = useAdventureStore((s) => s.campaigns.find((c) => c.id === id) ?? null);
  const { value: campaign, update, saveNow, forget } = useLazySave(id, stored, REPO);
  const [tab, setTab] = useState('Adventures');
  const { ref: tabsRef, open: openTab, slide } = useTabSwipe(TABS, tab, setTab);
  const { inputRef, onFileChange, pickFile } = useAdventureImport(id);
  const wait = useWaiting(!loaded);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded]);
  useEffect(() => {
    if (!experimental || !loaded) return undefined;
    const t = setTimeout(() => maybeStartTutorial('campaign'), 400);
    return () => clearTimeout(t);
  }, [experimental, loaded]);

  if (!experimental) return <Navigate to="/" replace />;
  if (wait.on) return <div className={styles.page}><PageLoading wait={wait} shape="sheet" mode={false} tiles={0} label="Loading the campaign…" /></div>;
  if (!campaign) return <Navigate to="/" replace />;

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton to="/" label="campaigns" />
        <div className={styles.grow} />
        <AppMenu
          subject={campaign.name || 'Untitled campaign'}
          items={campaignItems(campaign, {
            own: [{ label: 'Import an adventure', sub: 'FlyBy file', onClick: pickFile }],
            onRename: (name) => update({ name }),
            before: forget,
            after: () => navigate('/', { replace: true }),
          })}
        />
      </header>

      <CoverIdentity cover={campaign.cover} setCover={(cover) => saveNow({ cover })} name={campaign.name} onName={(name) => update({ name })} noun="campaign" sub={partyLine(campaign.party)} />

      <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={openTab} ariaLabel="Campaign sections" stick dock className={styles.tabBar} data-tour={TUT.CAMP_TABS} />

      <div ref={tabsRef}>
        <div key={tab} className={`${styles.panel} ${slide}`}>
          {tab === 'Adventures' && <AdventuresTab campaign={campaign} />}
          {tab === 'Party' && <PartyTab campaign={campaign} update={update} />}
          {tab === 'NPCs' && <NpcsTab campaignId={id} />}
          {tab === 'World' && <StoryTab record={campaign} field="world" label="The world" placeholder="The tone, the places, the factions, what the players know…" update={update} saveNow={saveNow} />}
        </div>
      </div>
      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={onFileChange} />
    </div>
  );
}
