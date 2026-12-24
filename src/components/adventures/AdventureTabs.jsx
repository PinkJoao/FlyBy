// =============================================================================
// AdventureTabs: as abas da página da aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   O conteúdo das cinco abas da aventura (DDL-0361, DDL-0364), sempre editável: a página da aventura não tem
//   mais Build | Play (DDL-0393), só as cenas e as criaturas têm.
//   - Scenes: as cenas em ordem (a tabela `scenes`): criar, renomear, subir, descer, marcar como jogada e
//     apagar; a próxima a jogar em destaque.
//   - World: o texto do cenário da campanha, as imagens (carrossel) e as DM notes.
//   - Party: os jogadores, só nome e nível (DDL-0364), e a sessão conectada, com os PV e a CA de quem entrou (DDL-0444).
//   - NPCs: os NPCs da aventura (a tabela `npcs`), escolhidos no bestiário; tocar abre o bloco.
//   - Monsters: os monstros que o mestre separou antes de pôr nas cenas.
//
// FUNÇÕES
//   ScenesTab({ adventure }), WorldTab({ adventure, update, saveNow }),
//   PartyTab({ adventure, update }), NpcsTab({ adventureId }),
//   MonstersTab({ adventure, saveNow }): as abas.
//   useModePrefix(): '/play' ou '' para os links de cena e criatura, pelo último modo do mestre.
//   useCreatures(): o bestiário sob demanda para o seletor.
//   CreatureRow({ name, sub, onOpen, menu, motionKey }): o card de uma criatura (NPC ou monstro); `motionKey` é o id da
//     useListMotion.
//   askText(title, label, current): pergunta um texto; null se cancelou.
//
// DECISÕES E ARMADILHAS
//   - Os cards usam o CSS da lista da Home (§6.4 do manual: o que parece a lista usa o CSS dela).
//   - Tocar num NPC ou monstro abre a página dele (Creature.jsx, DDL-0368): em Build o bloco, em Play a
//     ficha de play mode. Tocar numa cena abre a página dela (Scene.jsx, DDL-0366). As duas abrem no último
//     modo que o mestre usou numa cena ou criatura (`dmMode` do settingsStore, DDL-0393): na mesa, a cena
//     seguinte já abre em Play.
//   - Monsters mostra também os monstros das cenas ("In: <cena>"), que só saem tirando-os da cena.
//   - Um NPC ou monstro com o bloco mudado (M5) diz "edited"; tirar um monstro mudado pede confirmação.
//   - "+ Blank NPC" (DDL-0377) cria um NPC com o bloco de partida (blankNpcBlock) e abre o editor dele em Build.
//   - As listas (cenas, jogadores, NPCs, monstros) mexem só o que mudou (useListMotion, DDL-0413): a cena que sobe ou desce
//     desliza ao lugar novo, o item novo sobe esmaecendo.
//   - As cenas e os NPCs moram nas próprias tabelas e são lidos pelo repositório aqui, sem store:
//     só esta página os mostra.
// -----------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../common/Button';
import Chip from '../common/Chip';
import Icon from '../common/Icon';
import ImageCarousel from '../common/ImageCarousel';
import MenuButton from '../common/MenuButton';
import Stepper from '../common/Stepper';
import Tag from '../common/Tag';
import Token from '../common/Token';
import { AutoTextarea } from '../common/RoleplayField';
import { buttonClass } from '../common/buttonClass';
import { ask, confirm } from '../common/dialog';
import { fileToPortrait } from '../common/imageFile';
import { showImageSource } from '../common/imageSourceDialog';
import { portraitFromText } from '../common/portraitChoice';
import ContinueCard from './ContinueCard';
import { shortDay } from './shortDay';
import PartySession from '../session/PartySession';
import SeatLine from '../session/SeatLine';
import useSessionStore from '../../store/sessionStore';
import SelectorPanel from '../../selector/SelectorPanel';
import creatureEntity, { creatureArt, pickCreature } from '../../selector/entities/creature';
import useBestiary from '../../hooks/useBestiary';
import useListMotion from '../../hooks/useListMotion';
import { useData } from '../../data/dataContext';
import { listNpcs, listScenes, playedScenes, removeNpc, removeScene, saveNpc, saveScene } from '../../data/adventureRepo';
import { blankNpcBlock, createNpc, createPlayer, createScene } from '../../schema/adventure';
import { isEmptyPatch } from '../../engine/creaturePatch';
import useSettingsStore from '../../store/settingsStore';
import roster from '../../pages/Home.module.css';
import styles from './AdventureTabs.module.css';
import PageLoading from '../common/PageLoading';
import useWaiting from '../../hooks/useWaiting';

/** Pergunta um texto; devolve o texto, ou null se cancelou. */
async function askText(title, label, current = '') {
  const res = await ask({
    title,
    fields: [{ type: 'text', name: 'value', label, default: current }],
    actions: [
      { label: 'Cancel', value: null },
      { label: 'Save', value: 'ok', tone: 'primary' },
    ],
    dismissValue: null,
  });
  if (!res || res.action !== 'ok') return null;
  return (res.values.value ?? '').trim();
}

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
  const rename = async (s) => {
    const name = await askText('Rename scene', 'Scene name', s.name);
    if (name == null || name === s.name) return;
    await saveScene({ ...s, name });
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
  const askRemove = async (s) => {
    const ok = await confirm({
      title: 'Delete scene',
      message: `Delete "${s.name || 'Untitled scene'}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await removeScene(s.id);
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
                  items={[
                    { label: 'Rename', onClick: () => rename(s) },
                    ...(i > 0 ? [{ label: 'Move up', onClick: () => move(i, -1) }] : []),
                    ...(i < scenes.length - 1 ? [{ label: 'Move down', onClick: () => move(i, 1) }] : []),
                    { label: s.played ? 'Mark as not played' : 'Mark as played', onClick: () => togglePlayed(s) },
                    { label: 'Delete', danger: true, onClick: () => askRemove(s) },
                  ]}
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

/** O mundo da campanha: o texto, as imagens e as notas do mestre. */
export function WorldTab({ adventure, update, saveNow }) {
  const images = adventure.images;
  const addImage = (src) => src && saveNow({ images: [...images, src] });
  const removeImage = (i) => saveNow({ images: images.filter((_, j) => j !== i) });
  const pick = () =>
    showImageSource({
      title: 'Add image',
      onUpload: () => document.getElementById('adventure-world-image')?.click(),
      onUseUrl: async (text) => addImage((await portraitFromText(text)).portrait),
      onImage: async (file) => addImage(await fileToPortrait(file).catch(() => null)),
    });

  return (
    <div className={styles.stack}>
      {images.length > 0 && <ImageCarousel images={images.map((src, i) => ({ src, alt: `World image ${i + 1}` }))} />}
      <div className={styles.chips}>
        {images.map((src, i) => (
          <Chip key={`${i}-${src.slice(-12)}`} onRemove={() => removeImage(i)}>Image {i + 1}</Chip>
        ))}
        <Chip add onClick={pick}>Image</Chip>
        <input
          id="adventure-world-image"
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) addImage(await fileToPortrait(file).catch(() => null));
          }}
        />
      </div>
      <label className={styles.field}>
        <span className={styles.label}>The world</span>
        <AutoTextarea
          className={styles.text}
          value={adventure.world}
          placeholder="The tone, the places, the factions, what the players know…"
          onChange={(e) => update({ world: e.target.value })}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>DM notes (only you)</span>
        <AutoTextarea
          className={styles.text}
          value={adventure.notes}
          placeholder="Secrets, hooks, what happens if…"
          onChange={(e) => update({ notes: e.target.value })}
        />
      </label>
    </div>
  );
}

/** O grupo: só nome e nível de cada jogador (DDL-0364). */
export function PartyTab({ adventure, update }) {
  const party = adventure.party;
  const seats = useSessionStore((s) => (s.host?.adventureId === adventure.id ? s.host.seats : null));
  const set = (id, patch) => update({ party: party.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const add = () => update({ party: [...party, createPlayer({ level: party[party.length - 1]?.level ?? 1 })] });
  const remove = (id) => update({ party: party.filter((p) => p.id !== id) });
  const listRef = useRef(null);
  useListMotion(listRef);

  return (
    <div className={styles.stack}>
      <PartySession adventure={adventure} />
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
            <Button icon size="sm" title="Remove player" aria-label={`Remove ${p.name || 'player'}`} onClick={() => remove(p.id)}>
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

/** O bestiário sob demanda, para o seletor de criaturas e, com alguém na lista (`needed`), os retratos dela. */
function useCreatures(needed) {
  const { db } = useData();
  const [wanted, setWanted] = useState(false);
  const bestiary = useBestiary(wanted || needed);
  const creatureDb = useMemo(() => ({ ...db, bestiary: { monster: bestiary.list ?? [] } }), [db, bestiary.list]);
  const artOf = (ref, img = null) => creatureArt(ref ? pickCreature(bestiary.list, ref.name, ref.source) : null, img);
  return { bestiary, creatureDb, artOf, want: () => setWanted(true) };
}

/** O card de uma criatura (NPC ou monstro). */
function CreatureRow({ art, name, sub, onOpen, menu, motionKey }) {
  return (
    <li className={roster.card} data-motion-key={motionKey}>
      <button type="button" className={roster.cardMain} data-press onClick={onOpen}>
        <Token art={art} size={44} />
        <span className={roster.info}>
          <span className={roster.name}>{name || 'Unnamed'}</span>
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

/** Os NPCs da aventura. */
export function NpcsTab({ adventureId }) {
  const navigate = useNavigate();
  const prefix = useModePrefix();
  const [npcs, setNpcs] = useState(null);
  const wait = useWaiting(!npcs);
  const [picking, setPicking] = useState(false);
  const listRef = useRef(null);
  useListMotion(listRef);
  const { bestiary, creatureDb, artOf, want } = useCreatures(npcs?.length > 0);
  const reload = useCallback(() => listNpcs(adventureId).then(setNpcs), [adventureId]);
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
    const npc = createNpc(adventureId, { name: 'New NPC', block: blankNpcBlock('New NPC') });
    await saveNpc(npc);
    navigate(`/adventure/${adventureId}/creature/npc/${npc.id}`);
  };
  const askRemove = async (n) => {
    const ok = await confirm({ title: 'Delete NPC', message: `Delete "${n.name || 'Unnamed'}"?`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    await removeNpc(n.id);
    reload();
  };

  return (
    <div className={styles.stack}>
      {npcs.length === 0 && <p className={styles.muted}>An NPC starts from a stat block of the bestiary with its own name, or blank, with a plain stat block you fill in.</p>}
      <ul ref={listRef} className={roster.list}>
        {npcs.map((n) => (
          <CreatureRow
            key={n.id}
            motionKey={n.id}
            art={n.block ? creatureArt(n.block, n.img) : artOf(n.creature, n.img)}
            name={n.name}
            sub={n.creature ? `${n.creature.name} · ${n.creature.source}${isEmptyPatch(n.patch) ? '' : ' · edited'}` : n.block ? `Custom stat block${isEmptyPatch(n.patch) ? '' : ' · edited'}` : 'No stat block'}
            onOpen={() => navigate(`/adventure/${adventureId}${prefix}/creature/npc/${n.id}`)}
            menu={[
              { label: 'Rename', onClick: () => rename(n) },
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
            await saveNpc(createNpc(adventureId, { name: m.name, creature: { name: m.name, source: m.source } }));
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
  const { bestiary, creatureDb, artOf, want } = useCreatures(adventure.monsters.length > 0 || scenes.some((sc) => sc.participants.some((p) => p.kind === 'monster')));
  const monsters = adventure.monsters;
  const openPage = (ref) => navigate(`/adventure/${adventure.id}${prefix}/creature/monster/${encodeURIComponent(`${ref.name}|${ref.source}`)}`);
  const keyOf = (m) => `${m.name}|${m.source}`;
  const chosen = new Set(monsters.map(keyOf));
  const remove = async (key) => {
    const m = monsters.find((x) => keyOf(x) === key);
    if ((m?.patch || m?.img) && !(await confirm({ title: 'Remove monster', message: `Remove ${m.name}? Your changes to it go with it.`, confirmLabel: 'Remove', danger: true }))) return;
    saveNow({ monsters: monsters.filter((x) => keyOf(x) !== key) });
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
            name={m.name}
            sub={`${m.source}${m.patch ? ' · edited' : ''}${where(keyOf(m))}`}
            onOpen={() => openPage(m)}
            menu={[{ label: 'Remove', danger: true, onClick: () => remove(keyOf(m)) }]}
          />
        ))}
        {fromScenes.map(([k, v]) => (
          <CreatureRow key={k} motionKey={k} art={artOf(v.ref)} name={v.ref.name} sub={`${v.ref.source}${where(k)}`} onOpen={() => openPage(v.ref)} />
        ))}
      </ul>
      <Button onPage onClick={() => { want(); setPicking(true); }}>
        <Icon name="plus" /> Monster
      </Button>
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
