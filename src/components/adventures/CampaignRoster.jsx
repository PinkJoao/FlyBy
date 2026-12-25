// =============================================================================
// CampaignRoster: o lado Campaigns da tela inicial (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   A lista de campanhas (DDL-0454) com a mesma cara da lista de personagens: busca, ordenar, os três jeitos de ver (o alternador vem
//   da Home), o "Continue" da última cena jogada, o card "New Campaign" primeiro e um card por campanha (capa ou inicial, nome,
//   quantas aventuras e o grupo); o menu do card renomeia, exporta e apaga.
//
// FUNÇÕES
//   nameOf(c): o nome, ou "Untitled campaign". many(n, one): "2 adventures".
//   CampaignRoster({ view, viewToggle }): a lista. Por dentro: createNew (cria sem perguntar e abre, como o personagem, DDL-0367),
//     rename, askDelete e renderCard.
//
// DECISÕES E ARMADILHAS
//   - Usa o CSS da Home (§6.4: o que parece a lista de personagens usa o CSS dela).
//   - "Recent" conta também as aventuras: mexer numa delas traz a campanha para cima.
//   - Os cards que entram, saem e mudam de lugar se movem, como na lista de personagens (useListMotion, DDL-0432).
//   - Sem o recurso em desenvolvimento ligado, a Home nem mostra este lado (DDL-0358).
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAdventureStore from '../../store/adventureStore';
import { orderCampaigns, stamp } from '../../pages/roster';
import { confirm } from '../common/dialog';
import ContinueCard from './ContinueCard';
import { askText } from './askText';
import Button from '../common/Button';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import SearchField from '../common/SearchField';
import SortButton from '../common/SortButton';
import { buttonClass } from '../common/buttonClass';
import { NAME_SORT } from '../../sorting';
import { downloadCampaign } from '../../hooks/useAdventureImport';
import { partyLevels } from '../../schema/adventure';
import useSessionStore, { endHost } from '../../store/sessionStore';
import styles from '../../pages/Home.module.css';
import PageLoading from '../common/PageLoading';
import useWaiting from '../../hooks/useWaiting';
import useListMotion from '../../hooks/useListMotion';

const SORT_OPTIONS = [
  { value: 'recent', label: 'Recent', defaultDir: 'desc', dirLabels: ['Oldest first', 'Newest first'] },
  NAME_SORT,
];

const nameOf = (c) => c.name || 'Untitled campaign';
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export default function CampaignRoster({ view, viewToggle }) {
  const navigate = useNavigate();
  const adventures = useAdventureStore((s) => s.adventures);
  const loaded = useAdventureStore((s) => s.loaded);
  const campaigns = useAdventureStore((s) => s.campaigns);
  const { load, createCampaign, saveCampaign, removeCampaign } = useAdventureStore.getState();

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [sortDir, setSortDir] = useState('desc');
  const listRef = useRef(null);
  useListMotion(listRef, `${view}|${query}`);

  const wait = useWaiting(!loaded);
  useEffect(() => {
    if (!loaded) load();
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => {
    const option = SORT_OPTIONS.find((o) => o.value === sortBy) ?? SORT_OPTIONS[0];
    const list = campaigns.map((c) => {
      const own = adventures.filter((a) => a.campaignId === c.id);
      return { campaign: c, name: c.name, count: own.length, updatedAt: own.reduce((at, a) => (stamp(a.updatedAt) > stamp(at) ? a.updatedAt : at), c.updatedAt) };
    });
    return orderCampaigns(list, { query, sortBy, reverse: sortDir !== option.defaultDir });
  }, [campaigns, adventures, query, sortBy, sortDir]);

  const open = (c) => navigate(`/campaign/${c.id}`);

  const createNew = async () => open(await createCampaign());

  const rename = async (c) => {
    const name = await askText('Rename campaign', 'Campaign name', c.name);
    if (name != null && name !== c.name) saveCampaign({ ...c, name });
  };

  const askDelete = async (c) => {
    const ok = await confirm({
      title: 'Delete campaign',
      message: `Delete "${nameOf(c)}" with its adventures, scenes and NPCs? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    if (useSessionStore.getState().host?.campaignId === c.id) endHost();
    removeCampaign(c.id);
  };

  const renderCard = ({ campaign: c, count }) => {
    const sub = [many(count, 'adventure'), c.party.length ? [many(c.party.length, 'player'), partyLevels(c.party)].join(', ') : null].filter(Boolean).join(' · ');
    return (
      <li key={c.id} data-motion-key={c.id} className={styles.card}>
        <button type="button" className={styles.cardMain} data-press onClick={() => open(c)}>
          {c.cover ? (
            <img className={styles.avatarImg} src={c.cover} alt="" aria-hidden="true" />
          ) : (
            <span className={styles.avatar} aria-hidden="true">{nameOf(c).charAt(0).toUpperCase()}</span>
          )}
          <span className={styles.info}>
            <span className={styles.name}>{nameOf(c)}</span>
            <span className={`${styles.sub} ${styles.subPlain}`}>
              {sub}
            </span>
          </span>
        </button>
        <div className={styles.cardActions}>
          <MenuButton
            buttonClassName={buttonClass({ icon: true, size: 'sm' })}
            buttonTitle="Campaign options"
            items={[
              { label: 'Rename', onClick: () => rename(c) },
              { label: 'Export', sub: 'FlyBy campaign file, with every adventure', onClick: () => downloadCampaign(c.id) },
              { label: 'Delete', danger: true, onClick: () => askDelete(c) },
            ]}
          >
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      </li>
    );
  };

  if (wait.on) return <PageLoading wait={wait} shape="roster" view={view} label="Loading your campaigns…" />;

  if (campaigns.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No campaigns yet. A campaign holds your party, your world and its adventures, each with scenes, NPCs and monsters.</p>
        <Button variant="primary" onPage onClick={createNew}>
          <Icon name="plus" /> New Campaign
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className={styles.controls}>
        <SearchField placeholder="Search…" ariaLabel="Search campaigns" value={query} onChange={setQuery} count={items.length} />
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

      {!query && <ContinueCard adventures={adventures} named />}

      <div className={`${styles.listScroll} fade-scroll`}>
        <ul ref={listRef} className={`${styles.list} ${styles[view] ?? ''}`} data-wheel-x={view === 'carousel' ? '' : undefined}>
          {!query && (
            <li className={`${styles.card} ${styles.newCard}`}>
              <button type="button" className={styles.cardMain} data-press onClick={createNew}>
                <span className={`${styles.avatar} ${styles.newIcon}`} aria-hidden="true">
                  <Icon name="plus" />
                </span>
                <span className={styles.info}>
                  <span className={styles.name}>New Campaign</span>
                  <span className={styles.newSub}>A party, a world and its adventures</span>
                </span>
              </button>
            </li>
          )}
          {items.map(renderCard)}
        </ul>
        {items.length === 0 && query && <p className={styles.muted}>No campaigns match your search.</p>}
      </div>
    </>
  );
}
