// =============================================================================
// SceneTabs: as abas da página da cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   O conteúdo das três abas da cena (a M2b do docs/FUTURE-DM-AND-MULTIPLAYER.md), nos dois
//   modos: Build edita, Play mostra para a mesa (o jogo da cena com o combate é a M4).
//   - Setting: o texto para ler em voz alta, as imagens (o carrossel fica na identidade da
//     página) e as DM notes da cena.
//   - Cast: o orçamento de XP (encounterXp), os jogadores do grupo, os NPCs da aventura e os
//     monstros com quantidade (os separados na aventura primeiro, depois o seletor), cada NPC e monstro com a atitude
//     com que entra na cena (DDL-0397).
//   - Treasure: os itens, pela loja (o seletor de itens), com quantidade.
//
// FUNÇÕES
//   SettingTab({ scene, play, update, saveNow }), CastTab({ scene, adventure, npcs, play,
//   update, saveNow }), TreasureTab({ scene, play, saveNow }): as abas.
//   TalkNotes({ entry, name, onChange }): o que a criatura quer, sabe e oferece nesta cena, dobrado atrás de um botão
//     (DDL-0398).
//   monstersOf(scene): os participantes monstro; withMonsters(scene, list): a cena com outra lista.
//   Dentro do CastTab: setAttitude(match, value), a atitude de um participante; foe(p), se ele conta no XP;
//   setTalk(entry, key, value), um texto de conversa (gravação adiada, como o texto do Setting).
//   fmt(n): o número com separador de milhar; keyOf(r): "Nome|Fonte" de uma criatura ou item.
//   XpStrip({ total, budget, hasTable }): a faixa do orçamento.
//
// DECISÕES E ARMADILHAS
//   - Do jogador só se mostra o nome e o nível (DDL-0364): o Cast não guarda nada dele; todo o
//     grupo da aventura entra na cena.
//   - O XP de cada monstro vem do bloco no bestiário (carregado sob demanda); antes de carregar, a
//     soma espera em vez de mostrar zero. O bloco leva o patch (xpOf, npcXp): o ND mudado no editor conta, e o NPC
//     em branco entra pelo bloco próprio (DDL-0377).
//   - O orçamento vem dos dados configurados (budgetTable); sem a tabela do XDMG (só o SRD) a faixa
//     mostra a soma e diz de onde vem o resto.
//   - Os cards usam o CSS da lista da Home e das abas da aventura (§6.4 do manual).
//   - A atitude (DDL-0397): o XP da faixa soma só quem entra Hostile (o aliado não é encontro). O NPC escolhido vira um
//     cartão com a atitude e o X; os outros NPCs ficam como Chips de pôr, como os monstros separados.
//   - Wants / Knows / Offers (DDL-0398) ficam dobrados no cartão (três campos abertos em cada criatura empurravam o elenco
//     para baixo); o botão diz quantos estão escritos, e abre sozinho quando algum já está.
// -----------------------------------------------------------------------------

import { TUT } from '../../tutorial/anchors';
import { useMemo, useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import Icon from '../common/Icon';
import StatStrip from '../common/StatStrip';
import Stepper from '../common/Stepper';
import Token from '../common/Token';
import { AutoTextarea } from '../common/RoleplayField';
import { fileToPortrait } from '../common/imageFile';
import { showImageSource } from '../common/imageSourceDialog';
import { portraitFromText } from '../common/portraitChoice';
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
import tabs from './AdventureTabs.module.css';
import roster from '../../pages/Home.module.css';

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

/** O cenário: o texto para ler, as imagens e as notas do mestre. */
export function SettingTab({ scene, play, update, saveNow }) {
  const addImage = (src) => src && saveNow({ images: [...scene.images, src] });
  const removeImage = (i) => saveNow({ images: scene.images.filter((_, j) => j !== i) });
  const pick = () =>
    showImageSource({
      title: 'Add image',
      onUpload: () => document.getElementById('scene-image')?.click(),
      onUseUrl: async (text) => addImage((await portraitFromText(text)).portrait),
      onImage: async (file) => addImage(await fileToPortrait(file).catch(() => null)),
    });
  return (
    <div className={tabs.stack}>
      {!play && (
        <div className={tabs.chips}>
          {scene.images.map((src, i) => (
            <Chip key={`${i}-${src.slice(-12)}`} onRemove={() => removeImage(i)}>Image {i + 1}</Chip>
          ))}
          <Chip add onClick={pick}>Image</Chip>
          <input
            id="scene-image"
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
      )}
      <label className={tabs.field}>
        <span className={tabs.label}>Read aloud</span>
        {play ? (
          <p className={tabs.reading}>{scene.setting || 'Nothing written yet.'}</p>
        ) : (
          <AutoTextarea
            className={tabs.text}
            value={scene.setting}
            placeholder="What the players see, hear and feel when the scene opens…"
            onChange={(e) => update({ setting: e.target.value })}
          />
        )}
      </label>
      <label className={tabs.field}>
        <span className={tabs.label}>DM notes (only you)</span>
        {play ? (
          <p className={tabs.reading}>{scene.notes || 'No notes.'}</p>
        ) : (
          <AutoTextarea
            className={tabs.text}
            value={scene.notes}
            placeholder="What is hidden, how the monsters fight, when they flee…"
            onChange={(e) => update({ notes: e.target.value })}
          />
        )}
      </label>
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

/** Quem está na cena, com o orçamento de XP. */
export function CastTab({ scene, adventure, npcs, play, update, saveNow }) {
  const { db } = useData();
  const [picking, setPicking] = useState(false);
  const bestiary = useBestiary(true);
  const creatureDb = useMemo(() => ({ ...db, bestiary: { monster: bestiary.list } }), [db, bestiary.list]);
  const monsters = monstersOf(scene);
  const npcIds = scene.participants.filter((p) => p.kind === 'npc').map((p) => p.ref);
  const table = budgetTable(db);
  const budget = partyBudget(adventure.party, table);

  const ready = !bestiary.loading;
  /** O XP de um monstro com o patch da aventura (o ND mudado no editor conta, DDL-0377). */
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

      <span className={tabs.label}>Players</span>
      {adventure.party.length ? (
        <div className={tabs.chips}>
          {adventure.party.map((p) => <Chip key={p.id}>{p.name || 'Unnamed player'} · {p.level}</Chip>)}
        </div>
      ) : (
        <p className={tabs.muted}>No players in the Party of the campaign yet.</p>
      )}

      <span className={tabs.label}>NPCs</span>
      {npcs.length ? (
        <>
          <ul className={roster.list}>
            {npcs.filter((n) => npcIds.includes(n.id)).map((n) => {
              const entry = npcEntry(n.id);
              return (
                <li key={n.id} className={roster.card}>
                  <div className={roster.cardMain}>
                    <Token art={n.block ? creatureArt(n.block, n.img) : artOf(n.creature, n.img)} size={44} side={side(entry)} />
                    <span className={roster.info}>
                      <span className={roster.name}>{n.name || 'Unnamed'}</span>
                      {play
                        ? <span className={`${roster.sub} ${roster.subPlain}`}>{attitudeOf(entry)}</span>
                        : <AttitudeSwitch value={attitudeOf(entry)} name={n.name || 'Unnamed'} onChange={(v) => setAttitude((p) => p === entry, v)} />}
                      {!play && <TalkNotes entry={entry} name={n.name || 'Unnamed'} onChange={(k, v) => setTalk(entry, k, v)} />}
                    </span>
                  </div>
                  {!play && (
                    <div className={roster.cardActions}>
                      <Button size="sm" icon onClick={() => toggleNpc(n.id)} title={`Take ${n.name || 'this NPC'} out of the scene`} aria-label={`Take ${n.name || 'this NPC'} out of the scene`}>
                        <Icon name="close" />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {!play && npcs.some((n) => !npcIds.includes(n.id)) && (
            <div className={tabs.chips}>
              {npcs.filter((n) => !npcIds.includes(n.id)).map((n) => <Chip key={n.id} add onClick={() => toggleNpc(n.id)}>{n.name || 'Unnamed'}</Chip>)}
            </div>
          )}
        </>
      ) : (
        <p className={tabs.muted}>No NPCs in this adventure yet.</p>
      )}

      <span className={tabs.label}>Monsters</span>
      <ul className={roster.list}>
        {monsters.map((p) => {
          const xp = xpOf(p.ref);
          return (
            <li key={keyOf(p.ref)} className={roster.card}>
              <div className={roster.cardMain}>
                <Token art={artOf(p.ref, adventure.monsters.find((m) => keyOf(m) === keyOf(p.ref))?.img)} size={44} side={side(p)} />
                <span className={roster.info}>
                  <span className={roster.name}>{nameNow(p.ref)}{play ? ` x${p.count}` : ''}</span>
                  <span className={`${roster.sub} ${roster.subPlain}`}>{xp == null ? sourceLabel(p.ref.source) : `${fmt(xp)} XP each · ${sourceLabel(p.ref.source)}`}{play && !foe(p) ? ` · ${attitudeOf(p)}` : ''}</span>
                  {!play && <AttitudeSwitch value={attitudeOf(p)} name={p.ref.name} onChange={(v) => setAttitude((q) => q === p, v)} />}
                  {!play && <TalkNotes entry={p} name={p.ref.name} onChange={(k, v) => setTalk(p, k, v)} />}
                </span>
              </div>
              {!play && (
                <div className={roster.cardActions}>
                  <Stepper value={p.count} min={1} max={99} onChange={(c) => setCount(keyOf(p.ref), c)} onMinReached={() => removeMonster(keyOf(p.ref))} ariaLabel={`How many ${p.ref.name}`} size="sm" />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!play && shortcuts.length > 0 && (
        <div className={tabs.chips}>
          {shortcuts.map((m) => <Chip key={keyOf(m)} add onClick={() => addMonster(m)}>{m.name}</Chip>)}
        </div>
      )}
      {!play && (
        <Button onPage onClick={() => setPicking(true)}>
          <Icon name="plus" /> Monster
        </Button>
      )}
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
export function TreasureTab({ scene, play, saveNow }) {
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
  return (
    <div className={tabs.stack}>
      {items.length === 0 && <p className={tabs.muted}>{play ? 'No treasure in this scene.' : 'What the players can find here.'}</p>}
      <ul className={roster.list}>
        {items.map((i) => (
          <li key={keyOf(i)} className={roster.card}>
            <div className={roster.cardMain}>
              <span className={roster.info}>
                <span className={roster.name}>{i.name}{play && i.quantity > 1 ? ` x${i.quantity}` : ''}</span>
                <span className={`${roster.sub} ${roster.subPlain}`}>{i.source}</span>
              </span>
            </div>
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
    </div>
  );
}
