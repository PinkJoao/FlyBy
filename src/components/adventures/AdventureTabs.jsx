// =============================================================================
// AdventureTabs: as cenas e o elenco de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Duas das três abas da página da aventura (DDL-0361, DDL-0475), sempre editáveis; a terceira, Notes, é o StoryTab.
//   - Scenes: o "Continue", quantas já foram e as cenas em ordem (a tabela `scenes`): criar, renomear, "Reorder", marcar como jogada e
//     apagar; a próxima a jogar em destaque.
//   - Cast: os monstros e os NPCs juntos, cada um com a etiqueta do que é e as cenas em que está; os NPCs da campanha num grupo à parte.
//
// FUNÇÕES
//   ScenesTab({ adventure }), CastTab({ adventure, saveNow }): as abas. moved(list, index, delta): a lista com uma linha noutro lugar.
//   whereOf(names): "In The bridge, The gate and 2 more", ou "Not in a scene yet".
//
// DECISÕES E ARMADILHAS
//   - Os cards usam o CSS da lista da Home (§6.4 do manual: o que parece a lista usa o CSS dela), e a lista mexe só o que mudou
//     (useListMotion, DDL-0413).
//   - Tocar numa cena ou criatura abre a página dela no último modo do mestre (useModePrefix).
//   - O Cast mostra também os monstros que só estão nas cenas: esses saem tirando-os da cena, e por isso não têm ⋯.
//   - Um NPC ou monstro com o bloco mudado (M5) diz "edited"; tirar um monstro mudado pede confirmação.
//   - "+ Blank creature" (DDL-0472) cria uma criatura do mestre, que vale em toda campanha.
//   - As cenas e os NPCs moram nas próprias tabelas e são lidos pelo repositório aqui, sem store: só esta página os mostra.
// -----------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../common/Button';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import PageLoading from '../common/PageLoading';
import Tag from '../common/Tag';
import { buttonClass } from '../common/buttonClass';
import { confirm } from '../common/dialog';
import { askText } from './askText';
import ContinueCard from './ContinueCard';
import CreatureRow from './CreatureRow';
import { sceneItems } from './dmActions';
import { keepOwn } from './ownCreatures';
import ReorderBar, { MoveArrows } from './ReorderBar';
import { shortDay } from './shortDay';
import SelectorPanel from '../../selector/SelectorPanel';
import creatureEntity, { creatureArt } from '../../selector/entities/creature';
import useCreatures from '../../hooks/useCreatures';
import useListMotion from '../../hooks/useListMotion';
import useModePrefix from '../../hooks/useModePrefix';
import useNpcs from '../../hooks/useNpcs';
import useWaiting from '../../hooks/useWaiting';
import { listScenes, orderScenes, playedScenes, saveScene } from '../../data/adventureRepo';
import { blankNpcBlock, createScene } from '../../schema/adventure';
import { isOwn, sourceLabel } from '../../schema/ownCreature';
import { isEmptyPatch } from '../../engine/creaturePatch';
import roster from '../../pages/Home.module.css';
import styles from './AdventureTabs.module.css';

/** A lista com uma linha noutro lugar. */
const moved = (list, index, delta) => {
  const out = [...list];
  out.splice(index + delta, 0, ...out.splice(index, 1));
  return out;
};

/** "In The bridge, The gate and 2 more", ou "Not in a scene yet". */
const whereOf = (names) => {
  if (!names?.length) return 'Not in a scene yet';
  return `In ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}`;
};

/** As cenas da aventura, em ordem. */
export function ScenesTab({ adventure }) {
  const adventureId = adventure.id;
  const prefix = useModePrefix();
  const navigate = useNavigate();
  const [sorting, setSorting] = useState(false);
  const [{ scenes, played }, setRead] = useState({ scenes: null, played: {} });
  const wait = useWaiting(!scenes);
  const listRef = useRef(null);
  useListMotion(listRef);
  const reload = useCallback(() => Promise.all([listScenes(adventureId), playedScenes(adventureId)]).then(([list, dates]) => setRead({ scenes: list, played: dates })), [adventureId]);
  useEffect(() => {
    reload();
  }, [reload]);

  if (wait.on) return <PageLoading wait={wait} label="Loading the scenes…" />;

  const add = async () => {
    const name = await askText('New scene', 'Scene name');
    if (name == null) return;
    const order = scenes.reduce((m, s) => Math.max(m, s.order), 0) + 1;
    await saveScene(createScene(adventureId, { name, order }));
    reload();
  };
  const move = (index, delta) => {
    const list = moved(scenes, index, delta);
    setRead({ scenes: list, played });
    orderScenes(list.map((s) => s.id));
  };
  const togglePlayed = async (s) => {
    await saveScene({ ...s, played: !s.played });
    reload();
  };
  const done = (s) => s.played || !!played[s.id];
  const last = scenes.reduce((a, s) => (played[s.id] && !(played[a?.id]?.at > played[s.id].at) ? s : a), null);
  const next = scenes.slice(scenes.indexOf(last) + 1).find((s) => !done(s)) ?? scenes.find((s) => !done(s));

  return (
    <div className={styles.stack}>
      <ContinueCard adventures={[adventure]} />
      {scenes.length === 0 && (
        <p className={styles.muted}>No scenes yet. A scene is a place, a moment or an encounter.</p>
      )}
      <ReorderBar text={scenes.length ? `${scenes.filter(done).length} of ${scenes.length} played` : ''} on={sorting} onToggle={() => setSorting(!sorting)} many={scenes.length > 1} />
      <ul ref={listRef} className={roster.list}>
        {scenes.map((s, i) => {
          const line = (s.setting || '').trim().split(/\r?\n/)[0];
          const isNext = s === next;
          return (
            <li key={s.id} data-motion-key={s.id} className={`${roster.card} ${done(s) && s !== last ? styles.played : ''} ${isNext ? styles.next : ''}`}>
              <button type="button" className={roster.cardMain} data-press onClick={() => navigate(`/adventure/${adventureId}${prefix}/scene/${s.id}`)}>
                <span className={roster.info}>
                  <span className={styles.titleRow}>
                    <span className={roster.name}>{i + 1}. {s.name || 'Untitled scene'}</span>
                    {s === last ? <Tag tone="accent">Last played</Tag> : done(s) && <Tag>{played[s.id] ? `Played ${shortDay(played[s.id].at)}` : 'Played'}</Tag>}
                    {isNext && <Tag tone="accent">Next</Tag>}
                  </span>
                  <span className={`${roster.sub} ${roster.subPlain}`}>{line || 'No setting written yet'}</span>
                </span>
              </button>
              <div className={roster.cardActions}>
                {sorting ? <MoveArrows name={s.name || 'Untitled scene'} index={i} total={scenes.length} onMove={(d) => move(i, d)} /> : <MenuButton
                  buttonClassName={buttonClass({ icon: true, size: 'sm' })}
                  buttonTitle="Scene options"
                  items={sceneItems(s, {
                    own: [
                      { label: s.played ? 'Mark as not played' : 'Mark as played', onClick: () => togglePlayed(s) },
                    ],
                    after: reload,
                  })}
                >
                  <span aria-hidden="true"><Icon name="more" /></span>
                </MenuButton>}
              </div>
            </li>
          );
        })}
      </ul>
      {!sorting && (
        <Button onPage onClick={add}>
          <Icon name="plus" /> New scene
        </Button>
      )}
    </div>
  );
}

/** Os monstros e os NPCs da aventura, com os da campanha à parte. */
export function CastTab({ adventure, saveNow }) {
  const navigate = useNavigate();
  const prefix = useModePrefix();
  const [picking, setPicking] = useState(null);
  const [scenes, setScenes] = useState(null);
  const people = useNpcs(adventure.campaignId, adventure.id);
  const npcs = people.npcs;
  const wait = useWaiting(!npcs || !scenes);
  const listRef = useRef(null);
  useListMotion(listRef);
  useEffect(() => {
    listScenes(adventure.id).then(setScenes);
  }, [adventure.id]);
  const monsters = adventure.monsters;
  const { bestiary, creatureDb, artOf, nameOf, want } = useCreatures(npcs?.length > 0 || monsters.length > 0 || !!scenes?.some((sc) => sc.participants.some((p) => p.kind === 'monster')));
  if (wait.on) return <PageLoading wait={wait} label="Loading the cast…" />;

  const root = `/adventure/${adventure.id}`;
  const keyOf = (m) => `${m.name}|${m.source}`;
  const chosen = new Set(monsters.map(keyOf));
  const inScenes = new Map();
  for (const sc of scenes) {
    for (const p of sc.participants) {
      const k = p.kind === 'monster' ? keyOf(p.ref) : p.ref;
      if (!inScenes.has(k)) inScenes.set(k, { ref: p.ref, kind: p.kind, names: [] });
      inScenes.get(k).names.push(sc.name || 'Untitled scene');
    }
  }
  const all = [...monsters, ...[...inScenes.entries()].filter(([k, v]) => v.kind === 'monster' && !chosen.has(k)).map(([, v]) => ({ ...v.ref, only: true }))];

  const remove = async (m) => {
    if ((m.patch || m.img) && !isOwn(m.source) && !(await confirm({ title: 'Remove monster', message: `Remove ${nameOf(m)}? Your changes to it go with it.`, confirmLabel: 'Remove', danger: true }))) return;
    saveNow({ monsters: monsters.filter((x) => keyOf(x) !== keyOf(m)) });
  };
  /** Uma criatura do mestre em branco: fica guardada no aparelho e abre em Build. */
  const addBlank = async () => {
    const ref = await keepOwn({ name: 'New creature', block: blankNpcBlock('New creature') });
    await saveNow({ monsters: [...monsters, ref] });
    navigate(`${root}/creature/monster/${encodeURIComponent(keyOf(ref))}`);
  };
  const pick = (what) => {
    want();
    setPicking(what);
  };
  const npcRow = (n) => (
    <CreatureRow
      key={n.id}
      motionKey={n.id}
      art={n.block ? creatureArt(n.block, n.img) : artOf(n.creature, n.img)}
      name={n.name}
      sub={`${whereOf(inScenes.get(n.id)?.names)}${isEmptyPatch(n.patch) ? '' : ' · edited'}`}
      tags={['NPC']}
      onOpen={() => people.open(n)}
      menu={people.menuOf(n)}
    />
  );
  const mine = npcs.filter((n) => !n.campaignId);
  const shared = npcs.filter((n) => n.campaignId);

  return (
    <div className={styles.stack} ref={listRef}>
      <h3 className={styles.group}>In this adventure</h3>
      {all.length + mine.length === 0 && <p className={styles.muted}>Nobody yet. Pick monsters ahead to keep a theme, or add an NPC with a name of its own; the ones you put in scenes show here too.</p>}
      <ul className={roster.list}>
        {mine.map(npcRow)}
        {all.map((m) => (
          <CreatureRow
            key={keyOf(m)}
            motionKey={keyOf(m)}
            art={artOf(m, m.img)}
            name={nameOf(m)}
            sub={`${whereOf(inScenes.get(keyOf(m))?.names)}${m.patch ? ' · edited' : ''}`}
            tags={['Monster', sourceLabel(m.source)]}
            onOpen={() => navigate(`${root}${prefix}/creature/monster/${encodeURIComponent(keyOf(m))}`)}
            menu={m.only ? null : [{ label: 'Remove', danger: true, onClick: () => remove(m) }]}
          />
        ))}
      </ul>
      <div className={styles.buttons}>
        <Button onPage onClick={() => pick('monster')}><Icon name="plus" /> Monster</Button>
        <Button onPage onClick={() => pick('npc')}><Icon name="plus" /> NPC</Button>
        <Button onPage onClick={addBlank} title="A plain stat block you fill in, kept with your creatures"><Icon name="plus" /> Blank creature</Button>
        <Button onPage onClick={people.addBlank} title="An NPC with a plain stat block you fill in"><Icon name="plus" /> Blank NPC</Button>
      </div>
      {shared.length > 0 && (
        <>
          <h3 className={styles.group}>From the campaign</h3>
          <ul className={roster.list}>{shared.map(npcRow)}</ul>
        </>
      )}
      {picking && (
        <SelectorPanel
          entity={creatureEntity}
          db={creatureDb}
          currentId={null}
          heading={picking === 'npc' ? 'New NPC from a stat block' : 'Add a monster'}
          loading={bestiary.loading}
          exclude={picking === 'npc' ? undefined : (m) => chosen.has(keyOf(m))}
          onSelect={(m) => {
            setPicking(null);
            if (picking === 'npc') people.addFrom(m);
            else saveNow({ monsters: [...monsters, { name: m.name, source: m.source }] });
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}
