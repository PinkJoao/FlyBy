// =============================================================================
// CampaignTabs: as aventuras e o grupo de uma campanha (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Três abas da página da campanha. A quarta, World, é o StoryTab.
//   - Adventures: a mesa (TableCard), o "Continue" da última cena jogada e um card por aventura, na ordem do mestre, com quantas cenas já
//     foram e quando; o ⋯ do card são os adventureItems (dmActions).
//   - Party: os jogadores, só nome e nível; com a sessão ligada, os PV e a CA de quem entrou.
//   - NPCs: os que voltam, que entram nas cenas de qualquer aventura.
//
// FUNÇÕES
//   AdventuresTab({ campaign }): por dentro, add, move. lineOf(info): "2 of 5 scenes played · Dec 20".
//   PartyTab({ campaign, update }): o grupo. NpcsTab({ campaign }): os NPCs da campanha.
//
// DECISÕES E ARMADILHAS
//   - Tirar do grupo um jogador que já entrou tira também o aparelho dele da campanha, e por isso pergunta antes.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sceneCounts } from '../../data/adventureRepo';
import useCreatures from '../../hooks/useCreatures';
import useListMotion from '../../hooks/useListMotion';
import useNpcs from '../../hooks/useNpcs';
import useWaiting from '../../hooks/useWaiting';
import roster from './RowCard.module.css';
import { createPlayer, inOrder } from '../../schema/adventure';
import { sourceLabel } from '../../schema/ownCreature';
import { isEmptyPatch } from '../../engine/creaturePatch';
import SelectorPanel from '../../selector/SelectorPanel';
import creatureEntity, { creatureArt } from '../../selector/entities/creature';
import useAdventureStore from '../../store/adventureStore';
import useCampaignKeys from '../../store/campaignKeys';
import useSessionStore, { expelPlayer } from '../../store/sessionStore';
import Button from '../common/Button';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import PageLoading from '../common/PageLoading';
import Stepper from '../common/Stepper';
import Token from '../common/Token';
import { buttonClass } from '../common/buttonClass';
import { confirm } from '../common/dialog';
import TableCard from '../session/TableCard';
import SeatLine from '../session/SeatLine';
import ContinueCard from './ContinueCard';
import CreatureRow from './CreatureRow';
import ReorderBar, { MoveArrows } from './ReorderBar';
import { adventureItems, nameOf } from './dmActions';
import { shortDay } from './shortDay';
import styles from './AdventureTabs.module.css';

/** "2 of 5 scenes played · Dec 20", ou "5 scenes" sem nenhuma jogada. */
const lineOf = (info) => {
  if (!info) return '\u00a0';
  const scenes = `${info.total} scene${info.total === 1 ? '' : 's'}`;
  return [info.done ? `${info.done} of ${scenes} played` : scenes, info.at && shortDay(info.at)].filter(Boolean).join(' · ');
};

/** As aventuras da campanha. */
export function AdventuresTab({ campaign, table = true }) {
  const navigate = useNavigate();
  const all = useAdventureStore((s) => s.adventures);
  const { create, reorder } = useAdventureStore.getState();
  const [sorting, setSorting] = useState(false);
  const [counts, setCounts] = useState({});
  const listRef = useRef(null);
  useListMotion(listRef);
  const adventures = inOrder(all.filter((a) => a.campaignId === campaign.id));
  const ids = adventures.map((a) => a.id).join('|');
  useEffect(() => {
    let live = true;
    sceneCounts(ids ? ids.split('|') : []).then((found) => live && setCounts(found));
    return () => {
      live = false;
    };
  }, [ids]);

  const add = async () => {
    const a = await create({ campaignId: campaign.id });
    navigate(`/adventure/${a.id}`);
  };
  const move = (index, delta) => {
    const next = adventures.map((a) => a.id);
    next.splice(index + delta, 0, ...next.splice(index, 1));
    reorder(next);
  };
  return (
    <div className={styles.stack}>
      {table && adventures.length > 0 && <TableCard campaign={campaign} />}
      <ContinueCard adventures={adventures} named />
      {adventures.length === 0 && <p className={styles.muted}>No adventures yet. An adventure holds its scenes, monsters and the NPCs who only show up in it.</p>}
      <ReorderBar text={adventures.length > 1 ? `${adventures.length} adventures` : ''} on={sorting} onToggle={() => setSorting(!sorting)} many={adventures.length > 1} />
      <ul ref={listRef} className={roster.list}>
        {adventures.map((a, i) => (
          <li key={a.id} data-motion-key={a.id} className={roster.card}>
            <button type="button" className={roster.cardMain} data-press onClick={() => navigate(`/adventure/${a.id}`)}>
              {a.cover
                ? <img className={roster.avatarImg} src={a.cover} alt="" aria-hidden="true" />
                : <span className={roster.avatar} aria-hidden="true">{nameOf(a, 'adventure')[0].toUpperCase()}</span>}
              <span className={roster.info}>
                <span className={roster.name}>{nameOf(a, 'adventure')}</span>
                <span className={`${roster.sub} ${roster.subPlain}`}>{lineOf(counts[a.id])}</span>
              </span>
            </button>
            <div className={roster.cardActions}>
              {sorting ? <MoveArrows name={nameOf(a, 'adventure')} index={i} total={adventures.length} onMove={(d) => move(i, d)} /> : <MenuButton
                buttonClassName={buttonClass({ icon: true, size: 'sm' })}
                buttonTitle="Adventure options"
                items={adventureItems(a, { onMove: (to, last) => last && navigate(`/campaign/${to.id}`, { replace: true }) })}
              >
                <span aria-hidden="true"><Icon name="more" /></span>
              </MenuButton>}
            </div>
          </li>
        ))}
      </ul>
      {!sorting && (
        <Button onPage onClick={add}>
          <Icon name="plus" /> New adventure
        </Button>
      )}
      {table && !adventures.length && <TableCard campaign={campaign} />}
    </div>
  );
}

/** O grupo: só nome e nível de cada jogador. */
export function PartyTab({ campaign, update }) {
  const party = campaign.party;
  const seats = useSessionStore((s) => (s.host?.campaignId === campaign.id ? s.host.seats : null));
  const set = (id, patch) => update({ party: party.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const [added, setAdded] = useState(null);
  const add = () => {
    const player = createPlayer({ level: party[party.length - 1]?.level ?? 1 });
    setAdded(player.id);
    update({ party: [...party, player] });
  };
  const remove = async (p) => {
    const known = !!p.characterId && !!useCampaignKeys.getState().doors[campaign.id]?.passes[p.characterId];
    if (known) {
      const ok = await confirm({ title: `Remove ${p.name || 'this player'}?`, message: 'Their device leaves the campaign. To come back, they scan the QR code and you accept them again.', confirmLabel: 'Remove', danger: true });
      if (!ok) return;
      expelPlayer(campaign.id, p.characterId);
    }
    update({ party: (useAdventureStore.getState().getCampaign(campaign.id) ?? campaign).party.filter((x) => x.id !== p.id) });
  };
  const listRef = useRef(null);
  useListMotion(listRef);

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>Only names and levels: each player keeps their own sheet at the table.</p>
      <ul ref={listRef} className={styles.party}>
        {party.map((p) => (
          <li key={p.id} data-motion-key={p.id} className={styles.player}>
            <Token art={{ src: p.img, icon: 'portrait' }} size={36} side="ally" />
            <input
              className={styles.input}
              value={p.name}
              autoFocus={p.id === added}
              placeholder="Player or character name"
              aria-label="Player name"
              onChange={(e) => set(p.id, { name: e.target.value })}
            />
            <Stepper value={p.level} min={1} max={20} onChange={(level) => set(p.id, { level })} ariaLabel="Level" size="sm" />
            <Button icon size="sm" title="Remove player" aria-label={`Remove ${p.name || 'player'}`} onClick={() => remove(p)}>
              <Icon name="trash" />
            </Button>
            {seats && <div className={styles.seat}><SeatLine seat={seats[p.characterId]} /></div>}
          </li>
        ))}
      </ul>
      <Button onPage onClick={add}>
        <Icon name="plus" /> Player
      </Button>
    </div>
  );
}

/** Os NPCs da campanha, que entram nas cenas de qualquer aventura. */
export function NpcsTab({ campaign }) {
  const { npcs, open, addFrom, addBlank, menuOf } = useNpcs(campaign.id);
  const wait = useWaiting(!npcs);
  const [picking, setPicking] = useState(false);
  const listRef = useRef(null);
  useListMotion(listRef);
  const { bestiary, creatureDb, artOf, nameOf: creatureName, want } = useCreatures(npcs?.length > 0);
  if (wait.on) return <PageLoading wait={wait} label="Loading the NPCs…" />;
  const blockOf = (n) => (n.creature ? `${creatureName(n.creature)} · ${sourceLabel(n.creature.source)}` : n.block ? 'Custom stat block' : 'No stat block');

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>The people who come back: these can enter any scene of the campaign. The ones of a single adventure stay in its Cast.</p>
      <ul ref={listRef} className={roster.list}>
        {npcs.map((n) => (
          <CreatureRow
            key={n.id}
            motionKey={n.id}
            art={n.block ? creatureArt(n.block, n.img) : artOf(n.creature, n.img)}
            name={n.name}
            sub={`${blockOf(n)}${isEmptyPatch(n.patch) ? '' : ' · edited'}`}
            onOpen={() => open(n)}
            menu={menuOf(n)}
          />
        ))}
      </ul>
      <div className={styles.buttons}>
        <Button onPage onClick={() => { want(); setPicking(true); }}><Icon name="plus" /> NPC</Button>
        <Button onPage onClick={addBlank} title="An NPC with a plain stat block you fill in"><Icon name="plus" /> Blank NPC</Button>
      </div>
      {picking && (
        <SelectorPanel
          entity={creatureEntity}
          db={creatureDb}
          currentId={null}
          heading="New NPC from a stat block"
          loading={bestiary.loading}
          onSelect={(m) => {
            setPicking(false);
            addFrom(m);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
