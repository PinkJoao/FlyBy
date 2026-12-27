// =============================================================================
// Campaign: a página de uma campanha (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/campaign/:id`, aberta pelo lado Campaigns da Home: a capa, o nome e o grupo no topo, e o que serve à mesa
//   inteira em quatro abas (CampaignTabs): Adventures, Party, NPCs e World. A partir de 1140 px, a mesa (o QR e quem entrou) fica numa coluna
//   ao lado, sem o botão do topo e sem o cartão da aba.
//
// FUNÇÕES
//   Campaign(): a página. partyLine(party): "4 players · level 5".
//
// DECISÕES E ARMADILHAS
//   - Sem Build | Play, como a aventura.
//   - Renomear, exportar e apagar são os campaignItems (dmActions), os mesmos do ⋯ da lista.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { campaignItems } from '../components/adventures/dmActions';
import { AdventuresTab, NpcsTab, PartyTab } from '../components/adventures/CampaignTabs';
import CoverIdentity from '../components/adventures/CoverIdentity';
import scene from '../components/adventures/ScenePlay.module.css';
import StoryTab from '../components/adventures/StoryTab';
import AppMenu from '../components/common/AppMenu';
import BackButton from '../components/common/BackButton';
import FoldedSheet from '../components/common/FoldedSheet';
import TopRow from '../components/common/TopRow';
import PageLoading from '../components/common/PageLoading';
import TableButton from '../components/session/TableButton';
import TablePanel from '../components/session/TablePanel';
import TabBar from '../components/common/TabBar';
import { WIDE_QUERY } from '../breakpoints';
import useAdventureImport from '../hooks/useAdventureImport';
import useLazySave from '../hooks/useLazySave';
import useMediaQuery from '../hooks/useMediaQuery';
import useTabSwipe from '../hooks/useTabSwipe';
import usePlaced from '../hooks/usePlaced';
import useWaiting from '../hooks/useWaiting';
import { partyLevels } from '../schema/adventure';
import useAdventureStore from '../store/adventureStore';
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
  const [headEl, setHeadEl] = useState(null);
  const loaded = useAdventureStore((s) => s.loaded);
  const stored = useAdventureStore((s) => s.campaigns.find((c) => c.id === id) ?? null);
  const { value: campaign, update, saveNow, forget } = useLazySave(id, stored, REPO);
  const [tab, setTab] = usePlaced('campaign', useLocation().state?.tab ?? 'Adventures');
  const { ref: tabsRef, open: openTab, slide } = useTabSwipe(TABS, tab, setTab);
  const { inputRef, onFileChange, pickFile } = useAdventureImport(id);
  const wait = useWaiting(!loaded);
  const wide = useMediaQuery(WIDE_QUERY);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded]);
  useEffect(() => {
    if (!loaded) return undefined;
    const t = setTimeout(() => maybeStartTutorial('campaign'), 400);
    return () => clearTimeout(t);
  }, [loaded]);

  if (wait.on) return <div className={styles.page}><PageLoading wait={wait} shape="sheet" mode={false} tiles={0} label="Loading the campaign…" /></div>;
  if (!campaign) return <Navigate to="/" replace />;

  return (
    <div className={`${styles.page} ${wide ? styles.pageWide : ''} motion-page`}>
      <TopRow
        watch={headEl}
        back={<BackButton to="/" label="campaigns" />}
        fold={<FoldedSheet src={campaign.cover} icon={null} hue={null} seed={campaign.name} name={campaign.name || 'Untitled campaign'} sub={partyLine(campaign.party)} />}
        end={(
          <>
            {!wide && <TableButton campaignId={id} />}
            <AppMenu
              subject={campaign.name || 'Untitled campaign'}
              items={campaignItems(campaign, {
                own: [{ label: 'Import an adventure', sub: 'FlyBy file', onClick: pickFile }],
                onRename: (name) => update({ name }),
                before: forget,
                after: () => navigate('/', { replace: true }),
              })}
            />
          </>
        )}
      />

      <CoverIdentity headRef={setHeadEl} cover={campaign.cover} setCover={(cover) => saveNow({ cover })} name={campaign.name} onName={(name) => update({ name })} noun="campaign" sub={partyLine(campaign.party)} />

      <div className={wide ? scene.columns : undefined}>
        <div className={scene.main}>
          <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={openTab} ariaLabel="Campaign sections" stick dock className={styles.tabBar} data-tour={TUT.CAMP_TABS} />

          <div ref={tabsRef}>
            <div key={tab} className={`${styles.panel} ${slide}`}>
              {tab === 'Adventures' && <AdventuresTab campaign={campaign} table={!wide} />}
              {tab === 'Party' && <PartyTab campaign={campaign} update={update} />}
              {tab === 'NPCs' && <NpcsTab campaign={campaign} />}
              {tab === 'World' && <StoryTab record={campaign} field="world" label="The world" placeholder="The tone, the places, the factions, what the players know…" update={update} saveNow={saveNow} />}
            </div>
          </div>
        </div>
        {wide && (
          <section className={scene.table} aria-labelledby="table-title" data-tour={TUT.TABLE}>
            <h2 id="table-title">Join the table</h2>
            <TablePanel key={id} campaignId={id} />
          </section>
        )}
      </div>
      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={onFileChange} />
    </div>
  );
}
