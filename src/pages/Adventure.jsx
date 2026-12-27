// =============================================================================
// Adventure: a página de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id`, aberta pela página da campanha: o topo com o voltar e o menu, a identidade (capa, nome e a
//   campanha) e três abas, sempre editáveis: Scenes e Cast (AdventureTabs) e Notes (StoryTab). O grupo e o mundo são da
//   campanha.
//
// FUNÇÕES
//   Adventure(): a página. O que se faz com a aventura inteira são os adventureItems (dmActions), os mesmos do ⋯ da campanha.
//
// DECISÕES E ARMADILHAS
//   - O texto grava sozinho quando a digitação para (useLazySave); a capa, as imagens e os monstros, na hora.
//   - Sem Build | Play aqui: o Play só escondia a edição, sem mudar o que a página faz. As cenas e as
//     criaturas abrem no último modo do mestre (`dmMode`). O endereço antigo `/adventure/:id/play` volta para cá.
//   - Um combate em curso numa cena (useSceneCombat) põe o pod "Back to combat" (CombatReturn), que leva à página de
//     combate da cena: sair da cena não encerra o combate.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { adventureItems } from '../components/adventures/dmActions';
import { CastTab, ScenesTab } from '../components/adventures/AdventureTabs';
import CoverIdentity from '../components/adventures/CoverIdentity';
import StoryTab from '../components/adventures/StoryTab';
import AppMenu from '../components/common/AppMenu';
import BackButton from '../components/common/BackButton';
import FoldedSheet from '../components/common/FoldedSheet';
import TopRow from '../components/common/TopRow';
import PageLoading from '../components/common/PageLoading';
import TableButton from '../components/session/TableButton';
import TabBar from '../components/common/TabBar';
import { CombatReturn } from '../components/play/CombatControls';
import useLazySave from '../hooks/useLazySave';
import useSceneCombat from '../hooks/useSceneCombat';
import useTabSwipe from '../hooks/useTabSwipe';
import usePlaced from '../hooks/usePlaced';
import useWaiting from '../hooks/useWaiting';
import useAdventureStore, { useCampaignOf } from '../store/adventureStore';
import { maybeStartTutorial } from '../store/tutorialStore';
import { TUT } from '../tutorial/anchors';
import styles from './Adventure.module.css';

const TABS = ['Scenes', 'Cast', 'Notes'];
const { getById, save, load } = useAdventureStore.getState();
const REPO = { latest: getById, save };

export default function Adventure() {
  const { id } = useParams();
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const [headEl, setHeadEl] = useState(null);
  const combatScene = useSceneCombat(id);
  const loaded = useAdventureStore((s) => s.loaded);
  const stored = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const campaign = useCampaignOf(id);
  const { value: adventure, update, saveNow, forget } = useLazySave(id, stored, REPO);
  const [tab, setTab] = usePlaced('adventure', state?.tab ?? 'Scenes');
  const { ref: tabsRef, open: openTab, slide: tabSlide } = useTabSwipe(TABS, tab, setTab);
  const wait = useWaiting(!loaded);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded]);
  useEffect(() => {
    if (!loaded) return undefined;
    const t = setTimeout(() => maybeStartTutorial('adventure'), 400);
    return () => clearTimeout(t);
  }, [loaded]);

  if (pathname.endsWith('/play')) return <Navigate to={`/adventure/${id}`} replace />;
  if (wait.on) return <div className={styles.page}><PageLoading wait={wait} shape="sheet" mode={false} tiles={0} label="Loading the adventure…" /></div>;
  if (!adventure) return <Navigate to="/" replace />;

  const back = `/campaign/${adventure.campaignId}`;
  return (
    <div className={`${styles.page} motion-page`}>
      <TopRow
        watch={headEl}
        back={<BackButton to={back} label="campaign" />}
        fold={<FoldedSheet src={adventure.cover} icon={null} hue={null} seed={adventure.name} name={adventure.name || 'Untitled adventure'} sub={campaign?.name} />}
        end={(
          <>
            <TableButton campaignId={adventure.campaignId} />
            <AppMenu
              subject={adventure.name || 'Untitled adventure'}
              items={adventureItems(adventure, { onRename: (name) => update({ name }), before: forget, after: () => navigate(back, { replace: true }) })}
            />
          </>
        )}
      />

      <CoverIdentity headRef={setHeadEl} cover={adventure.cover} setCover={(cover) => saveNow({ cover })} name={adventure.name} onName={(name) => update({ name })} noun="adventure" path={[{ label: campaign?.name || 'Untitled campaign', to: back }]} />

      <TabBar items={TABS.map((t) => ({ id: t, label: t }))} active={tab} onChange={openTab} ariaLabel="Adventure sections" stick dock className={styles.tabBar} data-tour={TUT.ADV_TABS} />

      <div ref={tabsRef}>
        <div key={tab} className={`${styles.panel} ${tabSlide}`}>
          {tab === 'Scenes' && <ScenesTab adventure={adventure} />}
          {tab === 'Cast' && <CastTab adventure={adventure} saveNow={saveNow} />}
          {tab === 'Notes' && <StoryTab record={adventure} field="story" label="The story" placeholder="What happens, who wants what, how it can end…" update={update} saveNow={saveNow} />}
        </div>
      </div>

      {combatScene && (
        <CombatReturn
          round={combatScene.round}
          label={`The combat in ${combatScene.name}`}
          onClick={() => navigate(`/adventure/${id}/play/scene/${combatScene.id}/combat`)}
        />
      )}
    </div>
  );
}
