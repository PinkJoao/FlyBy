// =============================================================================
// CampaignTabs: as aventuras e o grupo de uma campanha (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Duas abas da página da campanha (DDL-0454). As outras duas são a NpcsTab (AdventureTabs) e o StoryTab.
//   - Adventures: o "Continue" da última cena jogada e um card por aventura, da mais antiga para a mais nova, com quantas cenas tem e
//     quando foi jogada; o menu do card renomeia, exporta, passa para outra campanha e apaga.
//   - Party: os jogadores, só nome e nível (DDL-0364), e a sessão conectada, com os PV e a CA de quem entrou (DDL-0444).
//
// FUNÇÕES
//   AdventuresTab({ campaign }): por dentro, add, rename, askMove e askDelete. nameOf(x, noun): o nome, ou "Untitled <noun>". lineOf(info): "3 scenes · Played Dec 20".
//   PartyTab({ campaign, update }): o grupo.
//
// DECISÕES E ARMADILHAS
//   - A sessão conectada é da campanha: mudar de campanha com ela aberta deixaria a mesa apontando para outra, então o app pede para
//     encerrar antes.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sceneCounts } from '../../data/adventureRepo';
import { downloadAdventure } from '../../hooks/useAdventureImport';
import useListMotion from '../../hooks/useListMotion';
import roster from '../../pages/Home.module.css';
import { stamp } from '../../pages/roster';
import { createPlayer } from '../../schema/adventure';
import useAdventureStore from '../../store/adventureStore';
import useCampaignKeys from '../../store/campaignKeys';
import useSessionStore, { expelPlayer } from '../../store/sessionStore';
import Button from '../common/Button';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import Stepper from '../common/Stepper';
import Token from '../common/Token';
import { buttonClass } from '../common/buttonClass';
import { ask, confirm, problem } from '../common/dialog';
import { notify } from '../common/notify';
import PartySession from '../session/PartySession';
import SeatLine from '../session/SeatLine';
import ContinueCard from './ContinueCard';
import { askText } from './askText';
import { shortDay } from './shortDay';
import styles from './AdventureTabs.module.css';

const nameOf = (x, noun) => x.name || `Untitled ${noun}`;

/** "3 scenes · Played Dec 20". */
const lineOf = (info) => (info ? [`${info.total} scene${info.total === 1 ? '' : 's'}`, info.at && `Played ${shortDay(info.at)}`].filter(Boolean).join(' · ') : ' ');

/** As aventuras da campanha. */
export function AdventuresTab({ campaign }) {
  const navigate = useNavigate();
  const all = useAdventureStore((s) => s.adventures);
  const campaigns = useAdventureStore((s) => s.campaigns);
  const { create, save, remove, move } = useAdventureStore.getState();
  const [counts, setCounts] = useState({});
  const listRef = useRef(null);
  useListMotion(listRef);
  const adventures = all.filter((a) => a.campaignId === campaign.id).sort((a, b) => stamp(a.createdAt) - stamp(b.createdAt));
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
  const rename = async (a) => {
    const name = await askText('Rename adventure', 'Adventure name', a.name);
    if (name != null && name !== a.name) save({ ...a, name });
  };
  const askMove = async (a) => {
    if (useSessionStore.getState().host?.campaignId === campaign.id) {
      await problem({ title: 'A session is on', message: 'End the session of this campaign first, then move the adventure.' });
      return;
    }
    const others = campaigns.filter((c) => c.id !== campaign.id);
    const last = adventures.length === 1;
    const res = await ask({
      title: `Move ${nameOf(a, 'adventure')}`,
      message: last
        ? `It is the only adventure of ${nameOf(campaign, 'campaign')}, so the world, the pictures, the NPCs and the players go with it, and ${nameOf(campaign, 'campaign')} is removed. The same players become one.`
        : 'Its scenes, NPCs and history go with it. The players stay here: the ones with the same name there are matched.',
      fields: [{ type: 'select', name: 'to', label: 'Campaign', default: others[0].id, options: others.map((c) => ({ value: c.id, label: nameOf(c, 'campaign') })) }],
      actions: [{ label: 'Cancel', value: null }, { label: 'Move', value: 'ok', tone: 'primary' }],
      dismissValue: null,
    });
    if (res?.action !== 'ok') return;
    const to = campaigns.find((c) => c.id === res.values.to);
    await move(a.id, to.id);
    notify(`${nameOf(a, 'adventure')} is now in ${nameOf(to, 'campaign')}`);
    if (last) navigate(`/campaign/${to.id}`, { replace: true });
  };
  const askDelete = async (a) => {
    const ok = await confirm({ title: 'Delete adventure', message: `Delete "${nameOf(a, 'adventure')}" with its scenes and NPCs? This cannot be undone.`, confirmLabel: 'Delete', danger: true });
    if (ok) remove(a.id);
  };

  return (
    <div className={styles.stack}>
      <ContinueCard adventures={adventures} named />
      {adventures.length === 0 && <p className={styles.muted}>No adventures yet. An adventure holds its scenes, monsters and the NPCs who only show up in it.</p>}
      <ul ref={listRef} className={roster.list}>
        {adventures.map((a) => (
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
              <MenuButton
                buttonClassName={buttonClass({ icon: true, size: 'sm' })}
                buttonTitle="Adventure options"
                items={[
                  { label: 'Rename', onClick: () => rename(a) },
                  ...(campaigns.length > 1 ? [{ label: 'Move to another campaign', onClick: () => askMove(a) }] : []),
                  { label: 'Export', sub: 'FlyBy adventure file, with scenes, NPCs and images', onClick: () => downloadAdventure(a.id) },
                  { label: 'Delete', danger: true, onClick: () => askDelete(a) },
                ]}
              >
                <span aria-hidden="true"><Icon name="more" /></span>
              </MenuButton>
            </div>
          </li>
        ))}
      </ul>
      <Button onPage onClick={add}>
        <Icon name="plus" /> New adventure
      </Button>
    </div>
  );
}

/** O grupo: só nome e nível de cada jogador (DDL-0364). */
export function PartyTab({ campaign, update }) {
  const party = campaign.party;
  const seats = useSessionStore((s) => (s.host?.campaignId === campaign.id ? s.host.seats : null));
  const set = (id, patch) => update({ party: party.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const add = () => update({ party: [...party, createPlayer({ level: party[party.length - 1]?.level ?? 1 })] });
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
      <PartySession campaign={campaign} />
      <p className={styles.muted}>Only names and levels: each player keeps their own sheet at the table.</p>
      <ul ref={listRef} className={styles.party}>
        {party.map((p) => (
          <li key={p.id} data-motion-key={p.id} className={styles.player}>
            <Token art={{ src: p.img, icon: 'portrait' }} size={36} side="ally" />
            <input
              className={styles.input}
              value={p.name}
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
