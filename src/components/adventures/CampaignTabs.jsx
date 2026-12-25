// =============================================================================
// CampaignTabs: as aventuras e o grupo de uma campanha (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Duas abas da página da campanha (DDL-0454). As outras duas são a NpcsTab (AdventureTabs) e o StoryTab.
//   - Adventures: o "Continue" da última cena jogada e um card por aventura, da mais antiga para a mais nova, com quantas cenas tem e
//     quando foi jogada; o ⋯ do card são os adventureItems (dmActions).
//   - Party: os jogadores, só nome e nível (DDL-0364), e a sessão conectada, com os PV e a CA de quem entrou (DDL-0444).
//
// FUNÇÕES
//   AdventuresTab({ campaign }): por dentro, add. lineOf(info): "3 scenes · Played Dec 20".
//   PartyTab({ campaign, update }): o grupo.
//
// DECISÕES E ARMADILHAS
//   - A sessão conectada é da campanha: mudar de campanha com ela aberta deixaria a mesa apontando para outra, então o app pede para
//     encerrar antes.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sceneCounts } from '../../data/adventureRepo';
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
import { confirm } from '../common/dialog';
import PartySession from '../session/PartySession';
import SeatLine from '../session/SeatLine';
import ContinueCard from './ContinueCard';
import { adventureItems, nameOf } from './dmActions';
import { shortDay } from './shortDay';
import styles from './AdventureTabs.module.css';

/** "3 scenes · Played Dec 20". */
const lineOf = (info) => (info ? [`${info.total} scene${info.total === 1 ? '' : 's'}`, info.at && `Played ${shortDay(info.at)}`].filter(Boolean).join(' · ') : ' ');

/** As aventuras da campanha. */
export function AdventuresTab({ campaign }) {
  const navigate = useNavigate();
  const all = useAdventureStore((s) => s.adventures);
  const { create } = useAdventureStore.getState();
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
                items={adventureItems(a, { onMove: (to, last) => last && navigate(`/campaign/${to.id}`, { replace: true }) })}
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
