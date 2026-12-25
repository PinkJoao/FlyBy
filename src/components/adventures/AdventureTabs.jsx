// =============================================================================
// AdventureTabs: as abas da página da aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   O conteúdo das abas da aventura (DDL-0361, DDL-0364), sempre editável (a quarta, Notes, é o StoryTab): a página da aventura não tem
//   mais Build | Play (DDL-0393), só as cenas e as criaturas têm.
//   - Scenes: as cenas em ordem (a tabela `scenes`): criar, renomear, subir, descer, marcar como jogada e
//     apagar; a próxima a jogar em destaque.
//   - NPCs: os NPCs da aventura (a tabela `npcs`), escolhidos no bestiário; tocar abre o bloco. Os da campanha aparecem junto, com a
//     etiqueta, e "Keep in the campaign" passa um para lá. A mesma aba serve à página da campanha.
//   - Monsters: os monstros que o mestre separou antes de pôr nas cenas.
//
// FUNÇÕES
//   ScenesTab({ adventure }), NpcsTab({ campaignId, adventureId }), MonstersTab({ adventure, saveNow }): as abas. Sem `adventureId`, a
//     NpcsTab é a da campanha. make(opts), keep(n), blockOf(n): um NPC novo daqui, o que passa à campanha, a linha do bloco.
//   useModePrefix(): '/play' ou '' para os links de cena e criatura, pelo último modo do mestre.
//   useCreatures(): o bestiário sob demanda para o seletor.
//   CreatureRow({ name, sub, tag, onOpen, menu, motionKey }): o card de uma criatura (NPC ou monstro); `motionKey` é o id da
//     useListMotion.
//
// DECISÕES E ARMADILHAS
//   - Os cards usam o CSS da lista da Home (§6.4 do manual: o que parece a lista usa o CSS dela).
//   - Tocar num NPC ou monstro abre a página dele (Creature.jsx, DDL-0368): em Build o bloco, em Play a
//     ficha de play mode. Tocar numa cena abre a página dela (Scene.jsx, DDL-0366). As duas abrem no último
//     modo que o mestre usou numa cena ou criatura (`dmMode` do settingsStore, DDL-0393): na mesa, a cena
//     seguinte já abre em Play.
//   - Monsters mostra também os monstros das cenas ("In: <cena>"), que só saem tirando-os da cena.
//   - Um NPC ou monstro com o bloco mudado (M5) diz "edited"; tirar um monstro mudado pede confirmação.
//   - "+ Blank creature" (DDL-0472) faz o mesmo na aba Monsters, com uma criatura do mestre, que vale em toda campanha.
//   - "+ Blank NPC" (DDL-0377) cria um NPC com o bloco de partida (blankNpcBlock) e abre o editor dele em Build.
//   - As listas (cenas, jogadores, NPCs, monstros) mexem só o que mudou (useListMotion, DDL-0413): a cena que sobe ou desce
//     desliza ao lugar novo, o item novo sobe esmaecendo.
//   - As cenas e os NPCs moram nas próprias tabelas e são lidos pelo repositório aqui, sem store:
//     só esta página os mostra.
// -----------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../common/Button';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import Tag from '../common/Tag';
import Token from '../common/Token';
import { buttonClass } from '../common/buttonClass';
import { confirm } from '../common/dialog';
import { notify } from '../common/notify';
import { askText } from './askText';
import ContinueCard from './ContinueCard';
import { sceneItems } from './dmActions';
import { shortDay } from './shortDay';
import SelectorPanel from '../../selector/SelectorPanel';
import creatureEntity, { creatureArt, pickCreature } from '../../selector/entities/creature';
import useBestiary from '../../hooks/useBestiary';
import useListMotion from '../../hooks/useListMotion';
import { useData } from '../../data/dataContext';
import { listCampaignNpcs, listNpcs, listScenes, playedScenes, removeNpc, saveNpc, saveScene } from '../../data/adventureRepo';
import { blankNpcBlock, createNpc, createScene } from '../../schema/adventure';
import { isOwn, sourceLabel } from '../../schema/ownCreature';
import { keepOwn } from './ownCreatures';
import { isEmptyPatch } from '../../engine/creaturePatch';
import useSettingsStore from '../../store/settingsStore';
import roster from '../../pages/Home.module.css';
import styles from './AdventureTabs.module.css';
import PageLoading from '../common/PageLoading';
import useWaiting from '../../hooks/useWaiting';

/** '/play' ou '' para abrir uma cena ou criatura no último modo do mestre. */
function useModePrefix() {
  return useSettingsStore((s) => s.dmMode) === 'play' ? '/play' : '';
}

/** As cenas da aventura, em ordem. */
export function ScenesTab({ adventure }) {
  const adventureId = adventure.id;
  const prefix = useModePrefix();
  const navigate = useNavigate();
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
  const move = async (index, delta) => {
    const other = scenes[index + delta];
    if (!other) return;
    const s = scenes[index];
    await saveScene({ ...s, order: other.order });
    await saveScene({ ...other, order: s.order });
    reload();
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
                <MenuButton
                  buttonClassName={buttonClass({ icon: true, size: 'sm' })}
                  buttonTitle="Scene options"
                  items={sceneItems(s, {
                    own: [
                      ...(i > 0 ? [{ label: 'Move up', onClick: () => move(i, -1) }] : []),
                      ...(i < scenes.length - 1 ? [{ label: 'Move down', onClick: () => move(i, 1) }] : []),
                      { label: s.played ? 'Mark as not played' : 'Mark as played', onClick: () => togglePlayed(s) },
                    ],
                    after: reload,
                  })}
                >
                  <span aria-hidden="true"><Icon name="more" /></span>
                </MenuButton>
              </div>
            </li>
          );
        })}
      </ul>
      <Button onPage onClick={add}>
        <Icon name="plus" /> New scene
      </Button>
    </div>
  );
}

/** O bestiário sob demanda, para o seletor de criaturas e, com alguém na lista (`needed`), os retratos dela. */
function useCreatures(needed) {
  const { db } = useData();
  const [wanted, setWanted] = useState(false);
  const bestiary = useBestiary(wanted || needed);
  const creatureDb = useMemo(() => ({ ...db, bestiary: { monster: bestiary.list ?? [] } }), [db, bestiary.list]);
  const find = (ref) => (ref ? pickCreature(bestiary.list, ref.name, ref.source) : null);
  const artOf = (ref, img = null) => creatureArt(find(ref), img);
  /** O nome de agora: a criatura do mestre pode ter mudado de nome depois de entrar na cena. */
  const nameOf = (ref) => (isOwn(ref.source) ? find(ref)?.name : null) ?? ref.name;
  return { bestiary, creatureDb, artOf, nameOf, want: () => setWanted(true) };
}

/** O card de uma criatura (NPC ou monstro). */
function CreatureRow({ art, name, sub, tag = null, onOpen, menu, motionKey }) {
  return (
    <li className={roster.card} data-motion-key={motionKey}>
      <button type="button" className={roster.cardMain} data-press onClick={onOpen}>
        <Token art={art} size={44} />
        <span className={roster.info}>
          <span className={styles.titleRow}>
            <span className={roster.name}>{name || 'Unnamed'}</span>
            {tag && <Tag>{tag}</Tag>}
          </span>
          <span className={`${roster.sub} ${roster.subPlain}`}>{sub}</span>
        </span>
      </button>
      {menu && (
        <div className={roster.cardActions}>
          <MenuButton buttonClassName={buttonClass({ icon: true, size: 'sm' })} buttonTitle="Options" items={menu}>
            <span aria-hidden="true"><Icon name="more" /></span>
          </MenuButton>
        </div>
      )}
    </li>
  );
}

/** Os NPCs da campanha, ou os da aventura com os da campanha junto. */
export function NpcsTab({ campaignId, adventureId = null }) {
  const navigate = useNavigate();
  const prefix = useModePrefix();
  const [npcs, setNpcs] = useState(null);
  const wait = useWaiting(!npcs);
  const [picking, setPicking] = useState(false);
  const listRef = useRef(null);
  useListMotion(listRef);
  const { bestiary, creatureDb, artOf, nameOf, want } = useCreatures(npcs?.length > 0);
  const root = adventureId ? `/adventure/${adventureId}` : `/campaign/${campaignId}`;
  const reload = useCallback(() => (adventureId ? listNpcs(adventureId) : listCampaignNpcs(campaignId)).then(setNpcs), [adventureId, campaignId]);
  const make = (opts) => ({ ...createNpc(adventureId ?? '', opts), campaignId: adventureId ? null : campaignId });
  useEffect(() => {
    reload();
  }, [reload]);

  if (wait.on) return <PageLoading wait={wait} label="Loading the NPCs…" />;

  const rename = async (n) => {
    const name = await askText('Rename NPC', 'Name', n.name);
    if (name == null || name === n.name) return;
    await saveNpc({ ...n, name });
    reload();
  };
  /** Um NPC em branco: um bloco simples que o mestre preenche no editor (DDL-0377). */
  const addBlank = async () => {
    const npc = make({ name: 'New NPC', block: blankNpcBlock('New NPC') });
    await saveNpc(npc);
    navigate(`${root}/creature/npc/${npc.id}`);
  };
  const askRemove = async (n) => {
    const ok = await confirm({ title: 'Delete NPC', message: `Delete "${n.name || 'Unnamed'}"?${n.campaignId ? ' It leaves the scenes of every adventure of the campaign.' : ''}`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    await removeNpc(n.id);
    reload();
  };

  /** O NPC passa a ser da campanha, e entra nas cenas de todas as aventuras dela. */
  const keep = async (n) => {
    await saveNpc({ ...n, adventureId: '', campaignId });
    notify(`${n.name || 'The NPC'} is now in every adventure of the campaign`);
    reload();
  };
  const blockOf = (n) => (n.creature ? `${nameOf(n.creature)} · ${sourceLabel(n.creature.source)}` : n.block ? 'Custom stat block' : 'No stat block');

  return (
    <div className={styles.stack}>
      {!adventureId && <p className={styles.muted}>The people who come back: these can enter any scene of the campaign. The ones of a single adventure stay in it.</p>}
      {adventureId && npcs.length === 0 && <p className={styles.muted}>An NPC starts from a stat block of the bestiary with its own name, or blank, with a plain stat block you fill in.</p>}
      <ul ref={listRef} className={roster.list}>
        {npcs.map((n) => (
          <CreatureRow
            key={n.id}
            motionKey={n.id}
            art={n.block ? creatureArt(n.block, n.img) : artOf(n.creature, n.img)}
            name={n.name}
            sub={`${blockOf(n)}${isEmptyPatch(n.patch) ? '' : ' · edited'}`}
            tag={adventureId && n.campaignId ? 'Campaign' : null}
            onOpen={() => navigate(`${root}${prefix}/creature/npc/${n.id}`)}
            menu={[
              { label: 'Rename', onClick: () => rename(n) },
              ...(n.campaignId ? [] : [{ label: 'Keep in the campaign', sub: 'For the scenes of every adventure', onClick: () => keep(n) }]),
              { label: 'Delete', danger: true, onClick: () => askRemove(n) },
            ]}
          />
        ))}
      </ul>
      <div className={styles.buttons}>
        <Button onPage onClick={() => { want(); setPicking(true); }}>
          <Icon name="plus" /> NPC
        </Button>
        <Button onPage onClick={addBlank} title="An NPC with a plain stat block you fill in">
          <Icon name="plus" /> Blank NPC
        </Button>
      </div>
      {picking && (
        <SelectorPanel
          entity={creatureEntity}
          db={creatureDb}
          currentId={null}
          heading="New NPC from a stat block"
          loading={bestiary.loading}
          onSelect={async (m) => {
            setPicking(false);
            await saveNpc(make({ name: m.name, creature: { name: m.name, source: m.source } }));
            reload();
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

/** Os monstros que o mestre separou para a aventura. */
export function MonstersTab({ adventure, saveNow }) {
  const navigate = useNavigate();
  const prefix = useModePrefix();
  const [picking, setPicking] = useState(false);
  const [scenes, setScenes] = useState([]);
  const listRef = useRef(null);
  useListMotion(listRef);
  useEffect(() => {
    listScenes(adventure.id).then(setScenes);
  }, [adventure.id]);
  const { bestiary, creatureDb, artOf, nameOf, want } = useCreatures(adventure.monsters.length > 0 || scenes.some((sc) => sc.participants.some((p) => p.kind === 'monster')));
  const monsters = adventure.monsters;
  const openPage = (ref) => navigate(`/adventure/${adventure.id}${prefix}/creature/monster/${encodeURIComponent(`${ref.name}|${ref.source}`)}`);
  const keyOf = (m) => `${m.name}|${m.source}`;
  const chosen = new Set(monsters.map(keyOf));
  const remove = async (key) => {
    const m = monsters.find((x) => keyOf(x) === key);
    if ((m?.patch || m?.img) && !isOwn(m.source) && !(await confirm({ title: 'Remove monster', message: `Remove ${nameOf(m)}? Your changes to it go with it.`, confirmLabel: 'Remove', danger: true }))) return;
    saveNow({ monsters: monsters.filter((x) => keyOf(x) !== key) });
  };
  /** Uma criatura do mestre em branco: fica guardada no aparelho e abre em Build. */
  const addBlank = async () => {
    const ref = await keepOwn({ name: 'New creature', block: blankNpcBlock('New creature') });
    await saveNow({ monsters: [...monsters, ref] });
    navigate(`/adventure/${adventure.id}/creature/monster/${encodeURIComponent(keyOf(ref))}`);
  };
  const inScenes = new Map();
  for (const sc of scenes) {
    for (const p of sc.participants) {
      if (p.kind !== 'monster') continue;
      const k = keyOf(p.ref);
      if (!inScenes.has(k)) inScenes.set(k, { ref: p.ref, scenes: [] });
      inScenes.get(k).scenes.push(sc.name || 'Untitled scene');
    }
  }
  const fromScenes = [...inScenes.entries()].filter(([k]) => !chosen.has(k));
  const where = (k) => (inScenes.has(k) ? ` · In: ${inScenes.get(k).scenes.join(', ')}` : '');

  return (
    <div className={styles.stack}>
      <p className={styles.muted}>The monsters of this adventure. Pick them ahead to keep a theme; the ones you put in scenes will show here too.</p>
      <ul ref={listRef} className={roster.list}>
        {monsters.map((m) => (
          <CreatureRow
            key={keyOf(m)}
            motionKey={keyOf(m)}
            art={artOf(m, m.img)}
            name={nameOf(m)}
            sub={`${sourceLabel(m.source)}${m.patch ? ' · edited' : ''}${where(keyOf(m))}`}
            onOpen={() => openPage(m)}
            menu={[{ label: 'Remove', danger: true, onClick: () => remove(keyOf(m)) }]}
          />
        ))}
        {fromScenes.map(([k, v]) => (
          <CreatureRow key={k} motionKey={k} art={artOf(v.ref)} name={nameOf(v.ref)} sub={`${sourceLabel(v.ref.source)}${where(k)}`} onOpen={() => openPage(v.ref)} />
        ))}
      </ul>
      <div className={styles.buttons}>
        <Button onPage onClick={() => { want(); setPicking(true); }}>
          <Icon name="plus" /> Monster
        </Button>
        <Button onPage onClick={addBlank} title="A plain stat block you fill in, kept with your creatures">
          <Icon name="plus" /> Blank creature
        </Button>
      </div>
      {picking && (
        <SelectorPanel
          entity={creatureEntity}
          db={creatureDb}
          currentId={null}
          heading="Add a monster"
          loading={bestiary.loading}
          exclude={(m) => chosen.has(keyOf(m))}
          onSelect={(m) => {
            setPicking(false);
            saveNow({ monsters: [...monsters, { name: m.name, source: m.source }] });
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
