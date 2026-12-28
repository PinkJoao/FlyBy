// =============================================================================
// SceneTabs: as abas da página da cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   As três abas da cena, as mesmas em Build e em Play: Story, Cast e Finds.
//   - Story: o texto para ler em voz alta, as notas do mestre e as imagens, que abrem no visualizador; em Play, só para ler.
//   - Cast em Build: o orçamento de XP (encounterXp), os jogadores do grupo, os NPCs e os monstros com quantidade, cada um com a atitude com
//     que entra na cena. Em Play, é o SceneCast.
//   - Finds: o que há para achar, em três grupos: Secrets (SceneSecrets), Hazards (SceneHazards) e Treasure, pela loja (o seletor de itens).
//
// FUNÇÕES
//   SceneStory({ scene, play, update, onImage, onAddImage }), CastTab({ scene, adventure, npcs, update, saveNow }),
//   FindsTab({ scene, adventure, npcs, update, saveNow }): as abas; em Play, o Finds é o SceneFinds.
//   SceneFinds({ scene, groups, state, secret, hazard }): o Finds em Play; `secret` e `hazard` são o que se faz com cada um.
//   TreasurePart({ scene, play, saveNow }): o tesouro nos dois modos; openItem(i) abre o detalhe do item.
//   TalkNotes({ entry, name, onChange }): o que a criatura quer, sabe e oferece nesta cena, dobrado atrás de um botão.
//   CastCard(props): um participante em Build. PutChips({ items }): os que dá para pôr na cena, os seis primeiros e "n more".
//   monstersOf(scene): os participantes monstro; withMonsters(scene, list): a cena com outra lista.
//   Dentro do CastTab: setAttitude(match, value), a atitude de um participante; foe(p), se ele conta no XP;
//   setTalk(entry, key, value), um texto de conversa (gravação adiada, como o texto da Story).
//   fmt(n): o número com separador de milhar; keyOf(r): "Nome|Fonte" de uma criatura ou item.
//   XpStrip({ total, budget, hasTable }): a faixa do orçamento.
//
// DECISÕES E ARMADILHAS
//   - Do jogador só se mostra o nome e o nível: o Cast não guarda nada dele; todo o
//     grupo da aventura entra na cena.
//   - O XP de cada monstro vem do bloco no bestiário (carregado sob demanda); antes de carregar, a
//     soma espera em vez de mostrar zero. O bloco leva o patch (xpOf, npcXp): o ND mudado no editor conta, e o NPC
//     em branco entra pelo bloco próprio.
//   - O orçamento vem dos dados configurados (budgetTable); sem a tabela do XDMG (só o SRD) a faixa
//     mostra a soma e diz de onde vem o resto.
//   - Os cards usam o CSS da lista da Home e das abas da aventura.
//   - A atitude: o XP da faixa soma só quem entra Hostile (o aliado não é encontro). O NPC escolhido vira um
//     cartão com a atitude e o X; os outros NPCs ficam como Chips de pôr, como os monstros separados. Só os seis primeiros à vista: numa
//     campanha grande, eram 60 controles na tela.
//   - Wants / Knows / Offers ficam dobrados no cartão (três campos abertos em cada criatura empurravam o elenco
//     para baixo); o botão diz quantos estão escritos, e abre sozinho quando algum já está.
// -----------------------------------------------------------------------------

import { TUT } from '../../tutorial/anchors';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../common/Button';
import Chip from '../common/Chip';
import Icon from '../common/Icon';
import { askObject } from './sceneDialogs';
import { keepOwn } from './ownCreatures';
import StatStrip from '../common/StatStrip';
import Stepper from '../common/Stepper';
import Token from '../common/Token';
import { AutoTextarea } from '../common/TextLine';
import { showDetailPopup } from '../common/detailPopup';
import SelectorPanel from '../../selector/SelectorPanel';
import creatureEntity, { creatureArt, pickCreature } from '../../selector/entities/creature';
import itemEntity from '../../selector/entities/item';
import useBestiary from '../../hooks/useBestiary';
import { useData } from '../../data/dataContext';
import { budgetTable, creatureXp, difficulty, partyBudget } from '../../engine/encounterXp';
import { applyCreaturePatch, patchFor } from '../../engine/creaturePatch';
import { isOwn, sourceLabel } from '../../schema/ownCreature';
import { TALK_FIELDS, attitudeOf, talkOf, withAttitude } from '../../schema/adventure';
import Collapse from '../common/Collapse';
import AttitudeSwitch from './AttitudeSwitch';
import SceneHazards, { HazardsTab } from './SceneHazards';
import SceneSecrets, { SecretsTab } from './SceneSecrets';
import { findsOf } from './sceneParts';
import people from './SceneCast.module.css';
import tabs from './AdventureTabs.module.css';
import roster from './RowCard.module.css';

const fmt = (n) => n.toLocaleString('en-US');
const keyOf = (r) => `${r.name}|${r.source}`;

/** Os participantes monstro da cena. */
function monstersOf(scene) {
  return scene.participants.filter((p) => p.kind === 'monster');
}

/** A cena com outra lista de monstros (os outros participantes ficam). */
function withMonsters(scene, list) {
  return [...scene.participants.filter((p) => p.kind !== 'monster'), ...list];
}

/** A faixa do orçamento de XP. */
export function XpStrip({ total, budget, hasTable }) {
  const step = difficulty(total, budget);
  const label = { none: 'This scene', low: 'This scene · Low', moderate: 'This scene · Moderate', high: 'This scene · High', beyond: 'Beyond High' }[step];
  const cells = budget
    ? [
        { key: 'low', value: fmt(budget.low), label: 'Low' },
        { key: 'moderate', value: fmt(budget.moderate), label: 'Moderate' },
        { key: 'high', value: fmt(budget.high), label: 'High' },
        { key: 'scene', value: total == null ? '…' : fmt(total), label, tone: step === 'beyond' ? 'danger' : undefined },
      ]
    : [{ key: 'scene', value: total == null ? '…' : fmt(total), label: 'XP in this scene' }];
  return (
    <div className={tabs.stack}>
      <div data-tour={TUT.SCENE_XP}><StatStrip cells={cells} /></div>
      {!budget && (
        <p className={tabs.muted}>
          {hasTable ? 'Add players with their levels in the Party of the campaign to see the budget.' : 'The XP budget per character comes from the DMG data; with the built-in SRD only the total shows.'}
        </p>
      )}
    </div>
  );
}

/** A história da cena: o texto para ler, as notas do mestre e as imagens. */
export function SceneStory({ scene, play = false, update, onImage, onAddImage }) {
  const pictures = (scene.images.length > 0 || !play) && (
    <section className={tabs.field}>
      <h3 className={tabs.label}>Pictures</h3>
      <div className={tabs.thumbs}>
        {scene.images.map((src, i) => (
          <button key={`${i}-${src.slice(-12)}`} type="button" className={tabs.thumb} data-press onClick={() => onImage(i)} aria-label={`View picture ${i + 1}`}>
            <img src={src} alt="" />
          </button>
        ))}
        {!play && <Chip add onClick={onAddImage}>Picture</Chip>}
      </div>
    </section>
  );
  if (play) {
    return (
      <div className={tabs.stack}>
        {scene.setting && <section className={tabs.field}><h3 className={tabs.label}>Read aloud</h3><p className={tabs.aloud}>{scene.setting}</p></section>}
        {scene.notes && <section className={tabs.field}><h3 className={tabs.label}>DM notes (only you)</h3><p className={tabs.reading}>{scene.notes}</p></section>}
        {!scene.setting && !scene.notes && <p className={tabs.muted}>No text yet. In Build, write what the players hear when the scene opens, and your notes.</p>}
        {pictures}
      </div>
    );
  }
  return (
    <div className={tabs.stack}>
      <label className={tabs.field}>
        <span className={tabs.label}>Read aloud</span>
        <AutoTextarea className={tabs.text} value={scene.setting} placeholder="What the players see, hear and feel when the scene opens…" onChange={(e) => update({ setting: e.target.value })} />
      </label>
      <label className={tabs.field}>
        <span className={tabs.label}>DM notes (only you)</span>
        <AutoTextarea className={tabs.text} value={scene.notes} placeholder="What is hidden, how the monsters fight, when they flee…" onChange={(e) => update({ notes: e.target.value })} />
      </label>
      {pictures}
    </div>
  );
}

const FIRST = 6;

/** Os que dá para pôr na cena: os primeiros, e o resto a um toque. */
function PutChips({ items }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const shown = all || items.length <= FIRST + 1 ? items : items.slice(0, FIRST);
  return (
    <div className={tabs.chips}>
      {shown.map((x) => <Chip key={x.key} add onClick={x.onClick}>{x.name}</Chip>)}
      {shown.length < items.length && <Chip onClick={() => setAll(true)}>{`${items.length - shown.length} more`}</Chip>}
    </div>
  );
}

const TALK_LABEL = { wants: 'Wants', knows: 'Knows', offers: 'Offers' };
const TALK_HINT = { wants: 'What they are after here', knows: 'What they can tell, if convinced', offers: 'What they can give or trade' };

/** O que a criatura quer, sabe e oferece nesta cena, dobrado atrás de um botão. */
function TalkNotes({ entry, name, onChange }) {
  const written = Object.keys(talkOf(entry)).length;
  const [open, setOpen] = useState(written > 0);
  return (
    <>
      <Button size="sm" variant="link" className={tabs.start} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {`Wants, knows, offers${written ? ` (${written})` : ''}`}
      </Button>
      <Collapse open={open}>
        <div className={tabs.stack}>
          {TALK_FIELDS.map((k) => (
            <label key={k} className={tabs.field}>
              <span className={tabs.label}>{TALK_LABEL[k]}</span>
              <AutoTextarea
                className={tabs.text}
                value={entry[k] ?? ''}
                placeholder={TALK_HINT[k]}
                aria-label={`${name}: ${TALK_LABEL[k]}`}
                onChange={(e) => onChange(k, e.target.value)}
              />
            </label>
          ))}
        </div>
      </Collapse>
    </>
  );
}

/** Um participante em Build: o retrato e o nome, o que há à direita (`children`), a atitude e a conversa. */
function CastCard({ entry, name, sub = null, token, onAttitude, onTalk, children }) {
  return (
    <li className={people.person}>
      <div className={people.row}>
        {token}
        <span className={people.info}>
          <span className={people.name}>{name}</span>
          {sub && <span className={tabs.muted}>{sub}</span>}
        </span>
        {children}
      </div>
      <AttitudeSwitch value={attitudeOf(entry)} name={name} onChange={onAttitude} />
      <div className={people.fill}><TalkNotes entry={entry} name={name} onChange={onTalk} /></div>
    </li>
  );
}

/** Quem está na cena, com o orçamento de XP. */
export function CastTab({ scene, adventure, npcs, update, saveNow }) {
  const { db } = useData();
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);
  const bestiary = useBestiary(true);
  const creatureDb = useMemo(() => ({ ...db, bestiary: { monster: bestiary.list } }), [db, bestiary.list]);
  const monsters = monstersOf(scene);
  const npcIds = scene.participants.filter((p) => p.kind === 'npc').map((p) => p.ref);
  const table = budgetTable(db);
  const budget = partyBudget(adventure.party, table);

  const ready = !bestiary.loading;
  /** O XP de um monstro com o patch da aventura (o ND mudado no editor conta). */
  const xpOf = (ref) => {
    if (!ready) return null;
    const base = pickCreature(bestiary.list, ref.name, ref.source);
    return base ? creatureXp(applyCreaturePatch(base, patchFor({ kind: 'monster', ref }, adventure))) : 0;
  };
  /** O XP de um NPC: o bloco dele (do bestiário ou em branco) com o patch. */
  const npcXp = (n) => {
    const base = n.block ?? (n.creature ? pickCreature(bestiary.list, n.creature.name, n.creature.source) : null);
    return base ? creatureXp(applyCreaturePatch(base, n.patch)) : 0;
  };
  /** O retrato de um participante. */
  const nameNow = (ref) => (isOwn(ref.source) ? pickCreature(bestiary.list, ref.name, ref.source)?.name : null) ?? ref.name;
  const artOf = (ref, img) => creatureArt(ref ? pickCreature(bestiary.list, ref.name, ref.source) : null, img);
  const foe = (p) => attitudeOf(p) === 'hostile';
  const side = (p) => ({ friendly: 'ally', hostile: 'foe' })[attitudeOf(p)];
  const npcEntry = (id) => scene.participants.find((p) => p.kind === 'npc' && p.ref === id);
  const total = ready
    ? monsters.filter(foe).reduce((sum, p) => sum + (xpOf(p.ref) ?? 0) * p.count, 0)
      + npcs.filter((n) => npcIds.includes(n.id) && foe(npcEntry(n.id))).reduce((sum, n) => sum + npcXp(n), 0)
    : null;
  /** A atitude de entrada de um participante (achado por `match`). */
  const setAttitude = (match, value) => saveNow({ participants: scene.participants.map((p) => (match(p) ? withAttitude(p, value) : p)) });
  /** Um texto de conversa de um participante. */
  const setTalk = (entry, key, value) => update({ participants: scene.participants.map((p) => (p === entry ? { ...p, [key]: value } : p)) });

  const setCount = (key, count) => saveNow({ participants: withMonsters(scene, monsters.map((p) => (keyOf(p.ref) === key ? { ...p, count } : p))) });
  const removeMonster = (key) => saveNow({ participants: withMonsters(scene, monsters.filter((p) => keyOf(p.ref) !== key)) });
  const addMonster = (ref) => {
    const found = monsters.find((p) => keyOf(p.ref) === keyOf(ref));
    if (found) return setCount(keyOf(ref), found.count + 1);
    return saveNow({ participants: withMonsters(scene, [...monsters, { kind: 'monster', ref: { name: ref.name, source: ref.source }, count: 1 }]) });
  };
  /** Um objeto que se pode quebrar: fica entre as criaturas do mestre, e entra na cena. */
  const addObject = async () => {
    const block = await askObject();
    if (block) addMonster(await keepOwn({ name: block.name, block }));
  };
  const toggleNpc = (id) =>
    saveNow({
      participants: npcIds.includes(id)
        ? scene.participants.filter((p) => !(p.kind === 'npc' && p.ref === id))
        : [...scene.participants, { kind: 'npc', ref: id }],
    });
  const shortcuts = adventure.monsters.filter((m) => !monsters.some((p) => keyOf(p.ref) === keyOf(m)));

  return (
    <div className={tabs.stack}>
      <XpStrip total={total} budget={budget} hasTable={!!table} />

      <h3 className={people.heading}>Players</h3>
      {adventure.party.length ? (
        <div className={tabs.chips}>
          {adventure.party.map((p) => <Chip key={p.id}>{p.name || 'Unnamed player'} · {p.level}</Chip>)}
        </div>
      ) : (
        <>
          <p className={tabs.muted}>Nobody yet. The players are in the Party of the campaign.</p>
          <Button onPage onClick={() => navigate(`/campaign/${adventure.campaignId}`, { state: { tab: 'Party' } })}><Icon name="plus" /> Player</Button>
        </>
      )}

      <h3 className={people.heading}>NPCs</h3>
      {npcs.length ? (
        <>
          <ul className={roster.list}>
            {npcs.filter((n) => npcIds.includes(n.id)).map((n) => {
              const entry = npcEntry(n.id);
              return (
                <CastCard
                  key={n.id}
                  entry={entry}
                  name={n.name || 'Unnamed'}
                  token={<Token art={n.block ? creatureArt(n.block, n.img) : artOf(n.creature, n.img)} size={40} side={side(entry)} />}
                  onAttitude={(v) => setAttitude((p) => p === entry, v)}
                  onTalk={(k, v) => setTalk(entry, k, v)}
                >
                  <Button size="sm" icon onClick={() => toggleNpc(n.id)} title={`Take ${n.name || 'this NPC'} out of the scene`} aria-label={`Take ${n.name || 'this NPC'} out of the scene`}>
                    <Icon name="close" />
                  </Button>
                </CastCard>
              );
            })}
          </ul>
          <PutChips items={npcs.filter((n) => !npcIds.includes(n.id)).map((n) => ({ key: n.id, name: n.name || 'Unnamed', onClick: () => toggleNpc(n.id) }))} />
        </>
      ) : (
        <p className={tabs.muted}>Nobody yet. The NPCs are in the Cast of the adventure, ready for any scene.</p>
      )}
      <Button onPage onClick={() => navigate(`/adventure/${adventure.id}`, { state: { tab: 'Cast' } })}><Icon name="plus" /> NPC</Button>

      <h3 className={people.heading}>Monsters</h3>
      <ul className={roster.list}>
        {monsters.map((p) => {
          const xp = xpOf(p.ref);
          return (
            <CastCard
              key={keyOf(p.ref)}
              entry={p}
              name={nameNow(p.ref)}
              sub={xp == null ? sourceLabel(p.ref.source) : `${fmt(xp)} XP each · ${sourceLabel(p.ref.source)}`}
              token={<Token art={artOf(p.ref, adventure.monsters.find((m) => keyOf(m) === keyOf(p.ref))?.img)} size={40} side={side(p)} />}
              onAttitude={(v) => setAttitude((q) => q === p, v)}
              onTalk={(k, v) => setTalk(p, k, v)}
            >
              <Stepper value={p.count} min={1} max={99} onChange={(c) => setCount(keyOf(p.ref), c)} onMinReached={() => removeMonster(keyOf(p.ref))} ariaLabel={`How many ${p.ref.name}`} size="sm" />
            </CastCard>
          );
        })}
      </ul>
      <PutChips items={shortcuts.map((m) => ({ key: keyOf(m), name: nameNow(m), onClick: () => addMonster(m) }))} />
      <Button onPage onClick={() => setPicking(true)}>
        <Icon name="plus" /> Monster
      </Button>
      <Button onPage onClick={addObject} title="A door, a chest, a statue: something the players can break">
        <Icon name="plus" /> Object
      </Button>
      {picking && (
        <SelectorPanel
          entity={creatureEntity}
          db={creatureDb}
          currentId={null}
          heading="Add a monster to the scene"
          loading={bestiary.loading}
          onSelect={(m) => {
            setPicking(false);
            addMonster(m);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

/** O tesouro da cena. */
function TreasurePart({ scene, play = false, saveNow }) {
  const { db } = useData();
  const [picking, setPicking] = useState(false);
  const items = scene.items;
  const set = (key, quantity) => saveNow({ items: items.map((i) => (keyOf(i) === key ? { ...i, quantity } : i)) });
  const remove = (key) => saveNow({ items: items.filter((i) => keyOf(i) !== key) });
  const add = (raw) => {
    const found = items.find((i) => keyOf(i) === keyOf(raw));
    if (found) return set(keyOf(raw), found.quantity + 1);
    return saveNow({ items: [...items, { name: raw.name, source: raw.source, quantity: 1, givenTo: null }] });
  };
  const openItem = (i) => {
    const raw = itemEntity.list(db).find((x) => x.name === i.name && (!i.source || x.source === i.source));
    if (raw) showDetailPopup({ entity: itemEntity, raw, db });
  };
  return (
    <section className={tabs.stack} aria-label="Treasure">
      <h3 className={people.heading}>Treasure</h3>
      {items.length === 0 && <p className={tabs.muted}>What the players can take from here.</p>}
      <ul className={roster.list}>
        {items.map((i) => (
          <li key={keyOf(i)} className={roster.card}>
            <button type="button" className={roster.cardMain} data-press onClick={() => openItem(i)}>
              <span className={roster.info}>
                <span className={roster.name}>{i.name}{play && i.quantity > 1 ? ` x${i.quantity}` : ''}</span>
                <span className={`${roster.sub} ${roster.subPlain}`}>{i.source}</span>
              </span>
            </button>
            {!play && (
              <div className={roster.cardActions}>
                <Stepper value={i.quantity} min={1} max={999} onChange={(q) => set(keyOf(i), q)} onMinReached={() => remove(keyOf(i))} ariaLabel={`How many ${i.name}`} size="sm" />
              </div>
            )}
          </li>
        ))}
      </ul>
      {!play && (
        <Button onPage onClick={() => setPicking(true)}>
          <Icon name="plus" /> Item
        </Button>
      )}
      {picking && (
        <SelectorPanel
          entity={itemEntity}
          db={db}
          currentId={null}
          heading="Add treasure"
          onSelect={(raw) => {
            setPicking(false);
            add(raw);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </section>
  );
}

/** O que há para achar na cena, em Build. */
export function FindsTab({ scene, adventure, npcs, update, saveNow }) {
  return (
    <div className={tabs.groups}>
      <SecretsTab scene={scene} adventure={adventure} npcs={npcs} update={update} saveNow={saveNow} />
      <HazardsTab scene={scene} update={update} saveNow={saveNow} />
      <TreasurePart scene={scene} saveNow={saveNow} />
    </div>
  );
}

/** O que há para achar na cena, em Play: só os grupos que têm algo. */
export function SceneFinds({ scene, groups, state, secret, hazard }) {
  if (!findsOf(scene)) return <p className={tabs.muted}>Nothing to find here. In Build, Finds holds the secrets, the hazards and the treasure.</p>;
  return (
    <div className={tabs.groups}>
      {scene.secrets.length > 0 && <SceneSecrets secrets={scene.secrets} groups={groups} state={state} onCheck={secret.check} onFound={secret.found} onReveal={secret.reveal} onHide={secret.hide} />}
      {scene.hazards.length > 0 && <SceneHazards hazards={scene.hazards} state={state} onRead={hazard.read} onSpot={hazard.spot} onDisarm={hazard.disarm} onTrigger={hazard.trigger} onReset={hazard.reset} />}
      {scene.items.length > 0 && <TreasurePart scene={scene} play />}
    </div>
  );
}
