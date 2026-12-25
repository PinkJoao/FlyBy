// =============================================================================
// CampaignRoster: o lado Campaigns da tela inicial (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   As campanhas (DDL-0454) com a busca, a ordem e os três jeitos de ver dos personagens. Cada cartão é a capa larga (ou a paisagem tirada
//   do nome), os retratos do grupo, quantas aventuras, e "Session on, 2 of 3 in" com a mesa no ar (DDL-0481).
//
// FUNÇÕES
//   many(n, one): "2 adventures".
//   CampaignCard({ campaign, count, on, onOpen }): `on` é { here, of } com a sessão aberta.
//   CampaignRoster({ view, foot, onImport }): a lista. Por dentro: createNew (cria sem perguntar e abre, DDL-0367).
//
// DECISÕES E ARMADILHAS
//   - Sem o "Continue" da última cena (DDL-0474): quem mestra várias campanhas entra na dela, e o cartão mora lá.
//   - "Recent" conta também as aventuras: mexer numa delas traz a campanha para cima.
//   - Sem o recurso em desenvolvimento ligado, a Home nem mostra este lado (DDL-0358).
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useWaiting from '../../hooks/useWaiting';
import { orderCampaigns, stamp } from '../../pages/roster';
import { partyLevels } from '../../schema/adventure';
import { NAME_SORT } from '../../sorting';
import useAdventureStore from '../../store/adventureStore';
import useSessionStore from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import { campaignItems, nameOf } from '../adventures/dmActions';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import PageLoading from '../common/PageLoading';
import Token from '../common/Token';
import { buttonClass } from '../common/buttonClass';
import Landscape from './Landscape';
import NewCard from './NewCard';
import RosterShell, { EmptyRoster } from './RosterShell';
import styles from './Roster.module.css';

const SORTS = [
  { value: 'recent', label: 'Recent', defaultDir: 'desc', dirLabels: ['Oldest first', 'Newest first'] },
  NAME_SORT,
];
const FACES = 5;

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** O cartão de uma campanha. */
function CampaignCard({ campaign: c, count, on, onOpen }) {
  const name = nameOf(c, 'campaign');
  const party = c.party ?? [];
  return (
    <li data-motion-key={c.id} data-tilt="" className={`${styles.card} ${styles.book}`}>
      <div className={styles.face} data-tilt-face="">
        <button type="button" className={styles.openBook} data-press onClick={onOpen}>
          <span className={styles.cover}>
            {c.cover ? <img className={styles.art} src={c.cover} alt="" draggable={false} /> : <Landscape name={name} className={styles.art} />}
            <span className={styles.name}>{name}</span>
            {on && <span className={styles.live}>{`Session on, ${on.here} of ${on.of} in`}</span>}
          </span>
          <span className={styles.about}>
            {party.length > 0 && (
              <span className={styles.faces}>
                {party.slice(0, FACES).map((p) => <Token key={p.id} art={{ src: p.img, icon: 'portrait' }} size={30} />)}
                {party.length > FACES && <span className={styles.meta}>{`+${party.length - FACES}`}</span>}
              </span>
            )}
            <span className={styles.meta}>
              {[count ? many(count, 'adventure') : 'No adventures yet', party.length ? `${many(party.length, 'player')}, ${partyLevels(party)}` : 'No players yet'].join(' · ')}
            </span>
          </span>
        </button>
        <span className={styles.shine} aria-hidden="true" />
        <div className={styles.side}>
          <MenuButton buttonClassName={buttonClass({ icon: true, className: styles.square })} buttonTitle="Campaign options" items={campaignItems(c)}>
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      </div>
    </li>
  );
}

/** O lado Campaigns. */
export default function CampaignRoster({ view, foot, onImport }) {
  const navigate = useNavigate();
  const adventures = useAdventureStore((s) => s.adventures);
  const loaded = useAdventureStore((s) => s.loaded);
  const campaigns = useAdventureStore((s) => s.campaigns);
  const host = useSessionStore((s) => s.host);
  const { load, createCampaign } = useAdventureStore.getState();
  const sort = useSettingsStore((s) => s.rosterSort.campaigns) ?? { value: 'recent', dir: 'desc' };
  const [query, setQuery] = useState('');
  const wait = useWaiting(!loaded);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => {
    const option = SORTS.find((o) => o.value === sort.value) ?? SORTS[0];
    const list = campaigns.map((c) => {
      const own = adventures.filter((a) => a.campaignId === c.id);
      return { campaign: c, name: c.name, count: own.length, updatedAt: own.reduce((at, a) => (stamp(a.updatedAt) > stamp(at) ? a.updatedAt : at), c.updatedAt) };
    });
    return orderCampaigns(list, { query, sortBy: option.value, reverse: sort.dir !== option.defaultDir });
  }, [campaigns, adventures, query, sort.value, sort.dir]);

  const open = (c) => navigate(`/campaign/${c.id}`);
  const createNew = async () => open(await createCampaign());
  const newCard = <NewCard key="new" title="New Campaign" sub="A party, a world and its adventures" onClick={createNew} />;
  const faces = (items[0]?.campaign.party ?? []).map((p) => ({ key: p.id, src: p.img, icon: 'portrait', hue: 270 }));

  if (wait.on) return <PageLoading wait={wait} shape="roster" view={view} label="Loading your campaigns…" />;
  if (!campaigns.length) {
    return (
      <EmptyRoster text="No campaigns yet. A campaign holds your party, your world and its adventures, each with scenes, NPCs and monsters." foot={foot}>
        {newCard}
        <NewCard icon="importFile" title="Import a campaign" sub="A campaign or an adventure, from a FlyBy file" onClick={onImport} />
      </EmptyRoster>
    );
  }

  return (
    <RosterShell side="campaigns" view={view} sorts={SORTS} query={query} onQuery={setQuery} total={campaigns.length} count={items.length} newCard={newCard} foot={foot} faces={faces}>
      {items.map(({ campaign: c, count }) => {
        const seats = host?.campaignId === c.id ? Object.values(host.seats).filter((s) => s.state === 'connected').length : null;
        return <CampaignCard key={c.id} campaign={c} count={count} on={seats === null ? null : { here: seats, of: Math.max(seats, c.party.length) }} onOpen={() => open(c)} />;
      })}
    </RosterShell>
  );
}
