// =============================================================================
// SceneTabs: as abas da página da cena (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   O conteúdo das três abas da cena (a M2b do docs/FUTURE-DM-AND-MULTIPLAYER.md), nos dois
//   modos: Build edita, Play mostra para a mesa (o jogo da cena com o combate é a M4).
//   - Setting: o texto para ler em voz alta, as imagens (o carrossel fica na identidade da
//     página) e as DM notes da cena.
//   - Cast: o orçamento de XP (encounterXp), os jogadores do grupo, os NPCs da aventura e os
//     monstros com quantidade (os separados na aventura primeiro, depois o seletor).
//   - Treasure: os itens, pela loja (o seletor de itens), com quantidade.
//
// FUNÇÕES
//   SettingTab({ scene, play, update, saveNow }), CastTab({ scene, adventure, npcs, play,
//   saveNow }), TreasureTab({ scene, play, saveNow }): as abas.
//   monstersOf(scene): os participantes monstro; withMonsters(scene, list): a cena com outra lista.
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
// -----------------------------------------------------------------------------

import { TUT } from '../../tutorial/anchors';
import { useMemo, useState } from 'react';
import Button from '../common/Button';
import Chip from '../common/Chip';
import Icon from '../common/Icon';
import StatStrip from '../common/StatStrip';
import Stepper from '../common/Stepper';
import { AutoTextarea } from '../common/RoleplayField';
import { fileToPortrait } from '../common/imageFile';
import { showImageSource } from '../common/imageSourceDialog';
import { portraitFromText } from '../common/portraitChoice';
import SelectorPanel from '../../selector/SelectorPanel';
import creatureEntity, { pickCreature } from '../../selector/entities/creature';
import itemEntity from '../../selector/entities/item';
import useBestiary from '../../hooks/useBestiary';
import { useData } from '../../data/dataContext';
import { budgetTable, creatureXp, difficulty, partyBudget } from '../../engine/encounterXp';
import { applyCreaturePatch, patchFor } from '../../engine/creaturePatch';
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
          {hasTable ? 'Add players with their levels in the Party tab to see the budget.' : 'The XP budget per character comes from the DMG data; with the built-in SRD only the total shows.'}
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

/** Quem está na cena, com o orçamento de XP. */
export function CastTab({ scene, adventure, npcs, play, saveNow }) {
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
  const total = ready
    ? monsters.reduce((sum, p) => sum + (xpOf(p.ref) ?? 0) * p.count, 0)
      + npcs.filter((n) => npcIds.includes(n.id)).reduce((sum, n) => sum + npcXp(n), 0)
    : null;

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
        <p className={tabs.muted}>No players in the Party tab yet.</p>
      )}

      <span className={tabs.label}>NPCs</span>
      {npcs.length ? (
        <div className={tabs.chips}>
          {npcs.map((n) => (
            play
              ? npcIds.includes(n.id) && <Chip key={n.id}>{n.name || 'Unnamed'}</Chip>
              : <Chip key={n.id} active={npcIds.includes(n.id)} onClick={() => toggleNpc(n.id)}>{n.name || 'Unnamed'}</Chip>
          ))}
        </div>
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
                <span className={roster.info}>
                  <span className={roster.name}>{p.ref.name}{play ? ` x${p.count}` : ''}</span>
                  <span className={`${roster.sub} ${roster.subPlain}`}>{xp == null ? p.ref.source : `${fmt(xp)} XP each · ${p.ref.source}`}</span>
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
          hint={bestiary.loading ? 'Loading the creatures…' : undefined}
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
