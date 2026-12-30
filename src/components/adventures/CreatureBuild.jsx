// =============================================================================
// CreatureBuild: a ficha de uma criatura em Build, a mesma de jogo, em que o toque muda
// =============================================================================
// O QUE FAZ
//   A ficha do CreatureSheet com as mesmas peças (CreatureParts) na mesma ordem: o que tem o tracejado se muda ao
//   tocar, no verso do cartão ou numa janela (creatureEdits). As mudanças vão para o patch (creaturePatch), separadas do bloco, e a peça mudada leva a
//   marca "changed"; a janela dela devolve o original. Embaixo, as notas do mestre.
//
// FUNÇÕES
//   CreatureBuild({ raw, patch, onChange, identity, sub, notes, onNotes, tools, spellsDb, bestiary }): `raw` é o bloco sem o patch; `onChange(patch)`
//     é uma mudança (um passo do Undo); `tools` são os botões da página (Undo, Redo). Por dentro: write(ops), changeSlot(slot), addTo(field),
//     changeSpells(gi), changeFact(key), changeSpeed(), changeHp(), scale(), copyFrom(other); stepScore(a, n) é o contador do atributo,
//     touched(key) e back(key, value), a marca e a volta de um cartão.
//   sameAsBook(item, key, value): o valor é o do bloco, e a mudança sai do patch. cap(s), feet(v), acOf(m): textos e números.
//   NotesField({ value, onSave }): as notas, gravadas ao sair do campo.
//
// DECISÕES E ARMADILHAS
//   - A posição de cada linha no bloco mudado vem do slotsOf: a tirada continua na tela, riscada, com "Restore".
//   - Uma seção vazia não aparece: vira um botão na linha do fim ("+ Reaction").
//   - A janela das magias fecha para abrir a escolha de magia, e volta com o rascunho (o mesmo laço da ação do jogador).
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from '../common/Button';
import Chip from '../common/Chip';
import Tag from '../common/Tag';
import { ask, confirm } from '../common/dialog';
import SelectorPanel from '../../selector/SelectorPanel';
import spellEntity from '../../selector/entities/spell';
import creatureEntity, { alignmentText, crValue } from '../../selector/entities/creature';
import {
  DEFENSE_FIELDS, PATCH_FIELDS, SCORES, SPEEDS, addLine, applyCreaturePatch, bareName, crOf, dropLine, isEmptyPatch, lineEntries, patchSet, perDayOf, rechargeOf, slotsOf, tagValue,
} from '../../engine/creaturePatch';
import { creatureStats } from '../../engine/creature';
import { formatBonus } from '../../engine/math';
import { creatureSpells } from '../../engine/creatureSpells';
import { applyChanges, casterAbility, crMedians, lineAbility, recalc, scaleChanges } from '../../engine/creatureMath';
import { convertLine } from '../../engine/creatureCopy';
import { groupNumbers, newSpellGroup, spellRows, withNumbers, withSpellRows } from '../../engine/creatureSpellEdit';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import { ABILITY_FULL } from '../builder/labels';
import { TUT } from '../../tutorial/anchors';
import { maybeStartTutorial } from '../../store/tutorialStore';
import ActButton from '../common/ActButton';
import FoldedSheet from '../common/FoldedSheet';
import { AbilityCard, CardFoot, CardLink, CardStepper, StatCard, StatGrid, StatTop } from '../common/StatCard';
import { PortraitPulse } from '../common/PortraitLife';
import { creatureHue } from './creatureHue';
import { CreatureHead, FactLine, LineRow, LineSection, SkillRow } from './CreatureParts';
import { editCopy, editHp, editKind, editLine, editLists, editNumbers, editScale, editScore, editSenses, editSkills, editSpells } from './creatureEdits';
import { factsOf, numberOf, skillsOf } from './creatureFacts';
import styles from './CreatureBuild.module.css';

const SINGULAR = { trait: 'trait', action: 'action', bonus: 'bonus action', reaction: 'reaction', legendary: 'legendary action' };
const LINE_KINDS = [{ label: 'Melee attack', value: 'melee' }, { label: 'Ranged attack', value: 'ranged' }, { label: 'Saving throw', value: 'save' }, { label: 'Other', value: 'text' }];
const ORDER = ['action', 'bonus', 'reaction', 'legendary', 'trait'];
const SECTIONS = ORDER.map((k) => PATCH_FIELDS.find(([f]) => f === k));
/** A primeira letra em maiúscula. */
const cap = (s) => String(s).replace(/^./, (c) => c.toUpperCase());
/** O número de um deslocamento. */
const feet = (v) => (typeof v === 'number' ? v : Number(v?.number) || 0);
/** A CA de um bloco. */
const acOf = (m) => Number(m.ac?.[0]?.ac ?? m.ac?.[0]) || 10;

/** As notas do mestre. */
function NotesField({ value, onSave }) {
  const [text, setText] = useState(value);
  return (
    <textarea
      className={styles.notes}
      value={text}
      rows={3}
      aria-label="Notes"
      placeholder="How it fights, what it wants, what the players know. Shown in a Notes tab in play."
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text !== value && onSave(text)}
    />
  );
}

/** A ficha em Build. */
export default function CreatureBuild({ raw, patch, onChange, identity = {}, sub = '', notes = '', onNotes, tools = null, spellsDb, bestiary = [], fold = null }) {
  const [picking, setPicking] = useState(null);
  const [copying, setCopying] = useState(false);
  const steps = useRef(null);
  const copyDb = useMemo(() => ({ ...spellsDb, bestiary: { monster: bestiary } }), [spellsDb, bestiary]);
  useEffect(() => {
    const t = setTimeout(() => maybeStartTutorial('creature-edit'), 400);
    return () => clearTimeout(t);
  }, []);
  const shown = useMemo(() => applyCreaturePatch(raw, patch), [raw, patch]);
  const stats = useMemo(() => creatureStats(shown), [shown]);
  const numbers = { mods: stats.mods, pb: stats.pb ?? 2, caster: casterAbility(shown) };
  const write = (ops) => ops?.length && onChange(ops.reduce((p, [path, value]) => patchSet(p, path, value), patch));
  const run = async (opened) => {
    const r = await opened;
    if (r?.ops) write(r.ops);
  };
  const table = useMemo(() => crMedians(bestiary), [bestiary]);
  const hp = shown.hp ?? {};
  const saves = Object.fromEntries(Object.entries(shown.save ?? {}).filter(([k]) => SCORES.includes(k)).map(([k, v]) => [k, numberOf(v)]));
  const mark = (...keys) => (keys.some((k) => patch[k] !== undefined) ? 'changed' : null);

  const changeSpeed = () => run(editNumbers('Speed', {
    fields: SPEEDS.map((k) => ({ path: ['speed', k], label: cap(k), value: feet(shown.speed?.[k]), original: feet(raw.speed?.[k]), max: 300 })),
    note: 'In feet. Zero takes a speed away.',
  }));
  const kindOf = (m) => ({ type: String(creatureStats(m).type || ''), size: m.size?.[0] ?? 'M', alignment: alignmentText(m), cr: crOf(m) });
  const changeKind = () => run(editKind({ ...kindOf(shown), original: kindOf(raw), preview: (next) => recalc(raw, patch, next) }));
  const changeScore = (a) => run(editScore(ABILITY_FULL[a], {
    ability: a, score: shown[a] ?? 10, original: raw[a] ?? 10, saves, pb: numbers.pb, preview: (next) => recalc(raw, patch, next),
  }));
  /** O contador do verso: a conta sai da ficha como estava antes do primeiro toque, então voltar ao número volta a ficha. */
  const stepScore = (a, n) => {
    const from = steps.current;
    const start = from?.ability === a && from.last === patch ? from : { ability: a, patch, score: shown[a] ?? 10 };
    const next = n === start.score ? start.patch : applyChanges(patchSet(start.patch, ['scores', a], n === (raw[a] ?? 10) ? undefined : n), recalc(raw, start.patch, { scores: { [a]: n } }).changes);
    steps.current = { ...start, last: next };
    onChange(next);
  };
  const changeHp = () => run(editHp({ average: hp.average ?? 1, formula: hp.formula ?? '', original: { average: raw.hp?.average ?? 1, formula: raw.hp?.formula ?? '' } }));
  const touched = (key) => patch[key] !== undefined;
  /** A volta ao número do livro, no pé do cartão. */
  const back = (key, value) => (touched(key) ? <CardLink title="Back to the original" onClick={() => write([[[key], undefined]])}>{`Back to ${value}`}</CardLink> : <CardFoot>as in the stat block</CardFoot>);
  const scale = async () => {
    const r = await editScale({ cr: crOf(shown), preview: (cr) => scaleChanges(raw, patch, cr, table) });
    if (r?.ops) onChange(applyChanges(patch, r.ops.map(([path, value]) => ({ path, value }))));
  };
  const changeFact = (key) => {
    if (key === 'speed') return changeSpeed();
    if (key === 'senses') return run(editSenses('Senses', { field: 'senses', value: shown.senses, passive: shown.passive ?? 10, edited: patch.senses !== undefined || patch.passive !== undefined }));
    if (key === 'languages') return run(editSenses('Languages', { field: 'languages', value: shown.languages, edited: patch.languages !== undefined }));
    const keys = key === 'immune' ? ['immune', 'conditionImmune'] : [key];
    return run(editLists(DEFENSE_FIELDS.find(([k]) => k === key)[1], { raw: shown, keys: DEFENSE_FIELDS.filter(([k]) => keys.includes(k)), patch }));
  };

  const changeSlot = async (slot, item) => {
    const edit = patch.items?.[slot.id] ?? {};
    const trait = slot.id.startsWith('trait:');
    const r = await editLine(bareName(item.name), { item, edit, follows: lineAbility(item, numbers), trait, added: !!slot.added, copy: slot.copy });
    if (!r) return;
    if (r.edits) write(r.edits.map(([[k], v]) => [['items', slot.id, k], sameAsBook(slot.item, k, v) ? undefined : v]));
    if (r.act === 'reset') write([[['items', slot.id], undefined]]);
    if (r.act === 'duplicate') write([[['duplicate', slot.id], (patch.duplicate?.[slot.id] ?? 0) + 1]]);
    if (r.act === 'remove') {
      if (!slot.added || slot.copy) write([[['remove'], [...(patch.remove ?? []), slot.id]]]);
      else if (await confirm({ title: 'Delete this line', message: `Delete ${bareName(item.name)}? It was made here, so there is no stat block to bring it back from. Undo brings it back while this page is open.`, confirmLabel: 'Delete', danger: true })) onChange(dropLine(patch, slot.id));
    }
  };

  const addTo = async (field) => {
    const trait = field === 'trait';
    const r = await ask({
      title: `New ${SINGULAR[field]}`,
      message: trait ? 'Tap the new line to write its text.' : 'The numbers start from this creature. Tap the new line to change them.',
      fields: [
        { type: 'text', name: 'name', label: 'Name', placeholder: trait ? 'e.g. Pack Tactics' : 'e.g. Claw' },
        ...(trait ? [] : [
          { type: 'select', name: 'kind', label: 'Kind', options: LINE_KINDS },
          { type: 'select', name: 'type', label: 'Damage type', options: DAMAGE_TYPES.map((t) => ({ label: cap(t), value: t })), default: 'bludgeoning' },
        ]),
      ],
      actions: [{ label: 'Cancel', value: false }, { label: 'Add', value: true, tone: 'primary' }],
    });
    if (!r?.action) return;
    const entries = lineEntries(trait ? 'text' : r.values.kind, { type: r.values.type, pb: numbers.pb, mods: numbers.mods, trait });
    onChange(addLine(patch, field, String(r.values.name ?? '').trim() || cap(`new ${SINGULAR[field]}`), entries));
  };

  /** As linhas de outra criatura, com os números desta. */
  const copyFrom = async (other) => {
    setCopying(false);
    const o = creatureStats(other);
    const from = { mods: o.mods, pb: o.pb ?? 2, caster: casterAbility(other), noun: other.name.toLowerCase() };
    const to = { ...numbers, noun: raw.source === 'Custom' ? 'creature' : raw.name.toLowerCase() };
    const r = await editCopy(other.name, { sections: SECTIONS.map(([field, label]) => ({ field, label, items: other[field] ?? [] })).filter((x) => x.items.length), convert: (item) => convertLine(item, from, to) });
    if (r?.lines) onChange(r.lines.reduce((p, l) => addLine(p, l.field, l.name, l.entries), patch));
  };

  const casting = shown.spellcasting ?? [];
  /** Abre um grupo de magias; escolher uma magia fecha a janela, abre a lista e volta. */
  const changeSpells = async (gi, start = null) => {
    const sc = casting[gi] ?? null;
    const n = groupNumbers(casting, sc ? gi : 0);
    const ability = sc?.ability ?? casting[0]?.ability ?? [...SCORES.slice(3)].sort((a, b) => stats.mods[b] - stats.mods[a])[0];
    const rule = numbers.pb + stats.mods[ability];
    const draft = start ?? { fresh: !sc, ability, dc: n.dc ?? 8 + rule, hit: n.hit ?? rule, rows: sc ? spellRows(sc) : [] };
    const r = await editSpells(sc ? bareName(sc.name ?? 'Spellcasting') : 'Spellcasting', { draft, edited: patch.spellcasting !== undefined });
    if (!r) return;
    if (r.act === 'reset') write([[['spellcasting'], undefined]]);
    else if (r.act === 'remove') write([[['spellcasting'], casting.length > 1 ? casting.filter((_, i) => i !== gi) : null]]);
    else if (r.pick) setPicking({ gi, draft: r.draft });
    else {
      const d = r.draft;
      const base = sc ? casting.map((x, i) => (i === gi ? withSpellRows({ ...x, ability: d.ability }, d.rows) : x)) : [...casting, withSpellRows(newSpellGroup(d), d.rows)];
      const next = sc ? withNumbers(base, gi, { ...(d.dc !== n.dc ? { dc: d.dc } : {}), ...(d.hit !== n.hit ? { hit: d.hit } : {}) }) : base;
      write([[['spellcasting'], next]]);
    }
  };

  const groups = creatureSpells(stats, spellsDb);
  const line = [[stats.size.join(' or '), cap(stats.type)].filter(Boolean).join(' '), alignmentText(shown)].filter(Boolean).join(', ');
  const speed = feet(shown.speed?.walk);
  const sections = SECTIONS.map(([field, label]) => {
    let at = -1;
    const slots = slotsOf(raw, field, patch).map((slot) => {
      if (!slot.removed) at += 1;
      return { slot, item: slot.removed ? slot.item : shown[field]?.[at] ?? slot.item };
    });
    return { field, label, slots };
  });
  const legendary = async () => run(editNumbers('Legendary actions', { fields: [{ path: ['legendaryActions'], label: 'Per round', value: stats.legendaryActions, original: raw.legendary?.length ? raw.legendaryActions ?? 3 : 3, max: 9 }] }));

  return (
    <div className={styles.sheet} data-tour={TUT.CREATURE_EDIT}>
      {fold?.slot && createPortal(
        <FoldedSheet
          src={identity.image}
          icon={identity.icon}
          hue={creatureHue(stats.type)}
          seed={`${raw.name}|${raw.source}`}
          name={identity.name}
          sub={`CR ${crOf(shown)}`}
          hp={{ current: hp.average ?? 1, max: hp.average ?? 1 }}
          ac={acOf(shown)}
          acRows={[['Stat block', acOf(raw)], ...(touched('ac') ? [['Changed by you', acOf(shown), true]] : [])]}
        />,
        fold.slot,
      )}
      <CreatureHead
        headRef={fold?.head ?? null}
        art={{ src: identity.image, icon: identity.icon }}
        hue={creatureHue(stats.type)}
        seed={`${raw.name}|${raw.source}`}
        life={<PortraitPulse value={crValue(crOf(shown)) ?? 0} />}
        artLabel={identity.imageTitle}
        onArt={identity.onImage}
        name={identity.name}
        onName={identity.onName}
        nameLabel={identity.nameLabel}
        placeholder={identity.placeholder}
        dice={identity.dice ?? null}
        source={identity.onName ? null : raw.source}
        sub={<button type="button" className={styles.kind} onClick={changeKind} title="Change the size, the type and the alignment">{line}</button>}
      />
      {sub && <p className={styles.muted} data-flip="creature-from" data-flip-after="" data-flip-out="">{sub}</p>}
      <div className={styles.tools} data-flip="creature-tools" data-flip-after="" data-flip-out="">
        {tools}
        <Button size="sm" onClick={scale} disabled={!table.size}>Stronger or weaker</Button>
        {!isEmptyPatch(patch) && <Button size="sm" variant="link" onClick={() => onChange({})}>Back to the original</Button>}
      </div>

      <StatTop>
        <StatGrid>
          <StatCard
            flip="tile-hp"
            value={hp.average ?? 1}
            label="Hit Points"
            note={hp.formula}
            mark="heal"
            wave={hp.average}
            touched={touched('hp')}
            body={(
              <>
                <CardStepper value={hp.average ?? 1} min={1} max={9999} digits={4} onChange={(n) => write([[['hp'], n === raw.hp?.average && hp.formula === raw.hp?.formula ? undefined : { ...hp, average: n }]])} ariaLabel="Hit points" />
                <ActButton icon="hitDice" label="Hit dice" onClick={changeHp} />
                {back('hp', raw.hp?.average)}
              </>
            )}
          />
          <StatCard
            flip="tile-ac"
            value={acOf(shown)}
            label="Armor Class"
            mark="armorClass"
            wave={acOf(shown)}
            touched={touched('ac')}
            body={(
              <>
                <CardStepper value={acOf(shown)} min={1} max={99} onChange={(n) => write([[['ac'], n === acOf(raw) ? undefined : n]])} ariaLabel="Armor class" />
                {back('ac', acOf(raw))}
              </>
            )}
          />
          <StatCard
            flip="tile-move"
            value={speed}
            small=" ft"
            label="Speed"
            mark="move"
            wave={speed}
            touched={touched('speed')}
            body={(
              <>
                <CardStepper value={speed} min={0} max={300} step={5} onChange={(n) => write([[['speed', 'walk'], n === feet(raw.speed?.walk) ? undefined : n]])} ariaLabel="Walking speed" />
                <ActButton icon="move" label="Other speeds" title="Fly, swim, climb and burrow" onClick={changeSpeed} />
              </>
            )}
          />
          <StatCard flip="tile-last" value={crOf(shown)} label="Challenge" note={`Proficiency +${numbers.pb}`} mark="sparkles" wave={crOf(shown)} touched={touched('cr')} title="Change the challenge rating, the type and the size" onTap={changeKind} />
        </StatGrid>
        <StatGrid kind="abilities">
          {SCORES.map((a) => (
            <AbilityCard
              key={a}
              flip={`ability-${a}`}
              ability={{ ability: a, score: shown[a] ?? 10, mod: stats.mods[a], note: `Save ${formatBonus(saves[a] ?? stats.mods[a])}` }}
              wave={`${shown[a]} ${saves[a] ?? ''}`}
              touched={patch.scores?.[a] != null}
              back={(
                <>
                  <CardStepper value={shown[a] ?? 10} min={1} max={30} maxDigits={2} onChange={(n) => stepScore(a, n)} ariaLabel={ABILITY_FULL[a]} />
                  <CardLink title={`${ABILITY_FULL[a]}: the saving throw, and what follows the score`} onClick={() => changeScore(a)}>{`Save ${formatBonus(saves[a] ?? stats.mods[a])}`}</CardLink>
                </>
              )}
            />
          ))}
        </StatGrid>
      </StatTop>
      <div className={styles.sheet} data-flip="panel-build" data-flip-after="" data-flip-out="">
      <SkillRow skills={skillsOf(stats)} onEdit={() => run(editSkills({ skills: Object.fromEntries(Object.entries(shown.skill ?? {}).filter(([, v]) => typeof v !== 'object').map(([k, v]) => [k, numberOf(v)])), mods: stats.mods, pb: numbers.pb, edited: patch.skill !== undefined }))} />
      <FactLine facts={factsOf(stats).map(([l, t, k]) => [l, t, k, mark(...(k === 'immune' ? ['immune', 'conditionImmune'] : k === 'senses' ? ['senses', 'passive'] : k === 'speed' ? [] : [k]))])} onEdit={changeFact} />

      {sections.filter((s) => s.slots.length).map(({ field, label, slots }) => (
        <LineSection
          key={field}
          title={label}
          aside={field === 'legendary' ? <Button size="xs" onClick={legendary} aria-label={`Legendary actions per round: ${stats.legendaryActions}`}>{`${stats.legendaryActions} per round`}</Button> : null}
          onAdd={() => addTo(field)}
          addLabel={`Add ${SINGULAR[field]}`}
        >
          {slots.map(({ slot, item }) => {
            const recharge = rechargeOf(item.name);
            const perDay = perDayOf(item.name);
            const isNew = slot.added || slot.copy;
            return (
              <LineRow
                key={slot.id}
                name={bareName(item.name)}
                removed={slot.removed}
                mark={slot.removed ? null : isNew ? 'new' : patch.items?.[slot.id] ? 'changed' : null}
                entries={item.entries}
                tags={slot.removed ? null : (
                  <>
                    {recharge > 0 && <Tag>{recharge === 6 ? 'Recharge 6' : `Recharge ${recharge}-6`}</Tag>}
                    {perDay > 0 && <Tag>{`${perDay}/Day`}</Tag>}
                  </>
                )}
                acts={slot.removed ? [{ key: 'restore', label: 'Restore', run: () => write([[['remove'], (patch.remove ?? []).filter((x) => x !== slot.id)]]) }] : []}
                onEdit={slot.removed ? null : () => changeSlot(slot, item)}
              />
            );
          })}
        </LineSection>
      ))}

      {groups.map((g) => (
        <LineSection key={g.index} title={g.name} aside={<>{g.dc != null && <Tag>{`DC ${g.dc}`}</Tag>}{patch.spellcasting !== undefined && <Tag tone="info">changed</Tag>}</>} onAdd={() => changeSpells(g.index)} addLabel={`Edit ${g.name}`} addText="Edit">
          <li className={styles.spells}>{g.rows.map((r) => `${r.name}${r.use?.max && !r.use.pool ? ` (${r.use.max}/Day)` : ''}`).join(', ') || 'No spells yet.'}</li>
        </LineSection>
      ))}

      <div className={styles.tools} role="group" aria-label="Add to the stat block">
        {sections.filter((s) => !s.slots.length).map(({ field }) => <Chip key={field} add onClick={() => addTo(field)}>{cap(SINGULAR[field])}</Chip>)}
        {!casting.length && <Chip add onClick={() => changeSpells(0)}>Spells</Chip>}
        <Chip add onClick={() => setCopying(true)}>From another creature</Chip>
      </div>

      {onNotes && (
        <section className={styles.block}>
          <h3 className={styles.title}>Notes</h3>
          <NotesField key={notes} value={notes} onSave={onNotes} />
        </section>
      )}

      </div>

      {copying && <SelectorPanel entity={creatureEntity} db={copyDb} currentId={null} heading="Copy from which creature?" onSelect={copyFrom} onClose={() => setCopying(false)} />}
      {picking && (
        <SelectorPanel
          entity={spellEntity}
          db={spellsDb}
          currentId={null}
          heading="Which spell?"
          onSelect={(spell) => {
            const { gi, draft } = picking;
            setPicking(null);
            changeSpells(gi, { ...draft, rows: [...draft.rows, { tag: `{@spell ${spell.name}|${spell.source}}`, mode: 'will', n: 0 }] });
          }}
          onClose={() => {
            const { gi, draft } = picking;
            setPicking(null);
            changeSpells(gi, draft);
          }}
        />
      )}
    </div>
  );
}

/** O valor escolhido é o do bloco: a mudança sai do patch. */
function sameAsBook(item, key, value) {
  if (key === 'name') return value === bareName(item.name);
  if (key === 'recharge') return value === rechargeOf(item.name);
  if (key === 'perDay') return value === perDayOf(item.name);
  if (key === 'text') return value === (item.entries ?? []).filter((x) => typeof x === 'string').join('\n\n');
  if (key === 'ability') return false;
  return value === tagValue(item, key);
}
