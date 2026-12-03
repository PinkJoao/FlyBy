// =============================================================================
// SceneHazards: as armadilhas e os perigos da cena, preparados em Build e usados em Play (DDL-0400)
// =============================================================================
// O QUE FAZ
//   A seção Hazards da proposta dos tipos de cena (§6 do docs/DM-SCENE-TYPES-PROPOSAL.md):
//   - HazardsTab, a aba Hazards da cena em Build: cada armadilha ou perigo, do `trapshazards.json` ("+ From the rules",
//     os números lidos do texto por `hazardRules`) ou escrito pelo mestre ("+ Own trap"), com a percepção (Spot), o
//     desarme (Disarm, só armadilha), a salvaguarda e o dano, todos editáveis;
//   - SceneHazards, a seção Hazards da aba Scene em Play: cada um com o que tem e o estado (notado, desarmado,
//     disparado), e "Spot" (os totais contra a CD), "Disarm" (os totais, ou na hora quando desarmar não pede teste),
//     "Trigger" (rola o dano pelo diálogo do mestre e diz a salvaguarda; o card tem o "Apply to") e "Reset".
//
// FUNÇÕES
//   HazardsTab({ scene, update, saveNow }): a aba de Build; por dentro, set(id, patch, later), add(hazard),
//     remove(id), fromRules(raw) (a armadilha do dado com os números do texto).
//   HazardCard({ hazard, index, set, remove, onRead }): o cartão de uma em Build.
//   RuleLine({ label, of, children, onRemove }): uma linha de regra (Spot, Disarm, Save, uma parte do dano) com o X
//     (`of`, "hazard 2", deixa o rótulo do X único).
//   SceneHazards({ hazards, state, onRead, onSpot, onDisarm, onTrigger, onReset }): a seção de Play.
//   readOf(db, hazard): o "Read" de uma armadilha do dado (abre a entrada), ou null.
//   ruleTags(hazard): as etiquetas do que a armadilha tem (Spot, Disarm, a salvaguarda, o dano).
//   SKILLS, DISARM_SKILLS, ABILITY_OPTIONS, TYPE_OPTIONS, KINDS: as opções dos menus.
//
// DECISÕES E ARMADILHAS
//   - Os números são COPIADOS do texto ao pôr na cena, e o mestre os edita (o nível do grupo muda a CD e o dano; o
//     "At Higher Levels" do texto diz quanto). O texto continua o do dado: "Read" abre a entrada.
//   - Desarmar sem teste é o comum nas armadilhas de 2024 (cortar o fio, calçar a placa): sem `disarm`, o botão
//     marca na hora. Perigo (Thin Ice, Extreme Cold) não se desarma: só Spot e Trigger.
//   - O cartão usa as classes do SceneSecrets (a mesma superfície e as mesmas linhas); os botões, o .actions do
//     ScenePeople; a linha de regra, a do SceneHazards.module.css (o rótulo e o X em cima, os controles embaixo).
//   - Os campos de texto gravam adiado (`update`); o resto na hora (`saveNow`), como os segredos.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import ChoiceChips from '../common/ChoiceChips';
import ChoiceMenuButton from '../common/ChoiceMenuButton';
import Chip from '../common/Chip';
import Icon from '../common/Icon';
import Stepper from '../common/Stepper';
import Tag from '../common/Tag';
import { AutoTextarea } from '../common/RoleplayField';
import { showDetailPopup } from '../common/detailPopup';
import SelectorPanel from '../../selector/SelectorPanel';
import trapHazardEntity from '../../selector/entities/trapHazard';
import { SKILL_LABEL } from '../builder/labels';
import { useData } from '../../data/dataContext';
import { createHazard } from '../../schema/adventure';
import { ABILITIES, hazardRules } from '../../engine/hazards';
import { DAMAGE_TYPES } from '../../engine/playEffects';
import { hazardState } from '../../engine/sceneState';
import { TUT } from '../../tutorial/anchors';
import card from './SceneSecrets.module.css';
import people from './ScenePeople.module.css';
import tabs from './AdventureTabs.module.css';
import styles from './SceneHazards.module.css';

const SKILLS = Object.values(SKILL_LABEL).sort().map((s) => ({ value: s, label: s }));
const DISARM_SKILLS = [{ value: "Thieves' Tools", label: "Thieves' Tools" }, ...SKILLS];
const ABILITY_OPTIONS = ABILITIES.map((a) => ({ value: a, label: a }));
const TYPE_OPTIONS = DAMAGE_TYPES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }));
const KINDS = [{ value: 'trap', label: 'Trap' }, { value: 'hazard', label: 'Hazard' }];

/** O texto de uma armadilha do dado, aberto no toque. */
const readOf = (db, hazard) => {
  const raw = hazard.ref ? trapHazardEntity.list(db).find((x) => x.name === hazard.ref.name && x.source === hazard.ref.source) : null;
  return raw ? () => showDetailPopup({ entity: trapHazardEntity, raw, db }) : null;
};

/** Uma linha de regra com o X que a tira. */
function RuleLine({ label, of, children, onRemove }) {
  return (
    <div className={styles.rule}>
      <div className={styles.ruleHead}>
        <span className={styles.label}>{label}</span>
        <Button size="sm" icon onClick={onRemove} title={`Remove ${label} of ${of}`} aria-label={`Remove ${label} of ${of}`}>
          <Icon name="close" />
        </Button>
      </div>
      <div className={styles.body}>{children}</div>
    </div>
  );
}

/** O cartão de uma armadilha ou de um perigo em Build. */
function HazardCard({ hazard: h, index, set, remove, onRead }) {
  const n = index + 1;
  const dcStepper = (key, value, label) => (
    <Stepper value={value.dc} min={5} max={30} onChange={(dc) => set(h.id, { [key]: { ...value, dc } })} ariaLabel={`${label} DC of hazard ${n}`} size="sm" />
  );
  return (
    <li className={card.secret}>
      <div className={card.head}>
        <span className={card.title}>{h.ref ? h.name : `Hazard ${n}`}</span>
        {h.ref && <Tag>{h.ref.source}</Tag>}
        {onRead && <Button size="sm" onClick={onRead}>Read</Button>}
        <Button size="sm" icon onClick={() => remove(h.id)} title={`Remove hazard ${n}`} aria-label={`Remove hazard ${n}`}>
          <Icon name="close" />
        </Button>
      </div>
      {!h.ref && (
        <>
          <input className={tabs.input} value={h.name} placeholder="Name it…" aria-label={`Name of hazard ${n}`} onChange={(e) => set(h.id, { name: e.target.value }, true)} />
          <ChoiceChips options={KINDS} value={h.kind} onChange={(kind) => set(h.id, { kind, ...(kind === 'hazard' ? { disarm: null } : {}) })} clearable={false} ariaLabel={`Kind of hazard ${n}`} />
          <AutoTextarea className={tabs.text} value={h.text} placeholder="What it does when it goes off…" aria-label={`Text of hazard ${n}`} onChange={(e) => set(h.id, { text: e.target.value }, true)} />
        </>
      )}
      {h.spot && (
        <RuleLine of={`hazard ${n}`} label="Spot" onRemove={() => set(h.id, { spot: null })}>
          <ChoiceMenuButton icon="search" label="Spot skill" options={SKILLS} value={h.spot.skill} onChange={(skill) => set(h.id, { spot: { ...h.spot, skill } })} />
          {dcStepper('spot', h.spot, 'Spot')}
        </RuleLine>
      )}
      {h.kind === 'trap' && h.disarm && (
        <RuleLine of={`hazard ${n}`} label="Disarm" onRemove={() => set(h.id, { disarm: null })}>
          <ChoiceMenuButton icon="itemTool" label="Disarm with" options={DISARM_SKILLS} value={h.disarm.skill} onChange={(skill) => set(h.id, { disarm: { ...h.disarm, skill } })} />
          {dcStepper('disarm', h.disarm, 'Disarm')}
        </RuleLine>
      )}
      {h.save && (
        <RuleLine of={`hazard ${n}`} label="Save" onRemove={() => set(h.id, { save: null })}>
          <ChoiceMenuButton icon="proficiency" label="Save" options={ABILITY_OPTIONS} value={h.save.ability} onChange={(ability) => set(h.id, { save: { ...h.save, ability } })} />
          {dcStepper('save', h.save, 'Save')}
        </RuleLine>
      )}
      {h.damage.map((d, i) => (
        <RuleLine key={i} of={`hazard ${n}`} label={h.damage.length > 1 ? `Damage ${i + 1}` : 'Damage'} onRemove={() => set(h.id, { damage: h.damage.filter((_, j) => j !== i) })}>
          <input
            className={`${tabs.input} ${styles.formula}`}
            value={d.formula}
            aria-label={`Damage ${i + 1} of hazard ${n}`}
            placeholder="2d10"
            onChange={(e) => set(h.id, { damage: h.damage.map((x, j) => (j === i ? { ...x, formula: e.target.value } : x)) }, true)}
          />
          <ChoiceMenuButton icon="hurt" label="Damage type" options={TYPE_OPTIONS} value={d.type || 'bludgeoning'} onChange={(type) => set(h.id, { damage: h.damage.map((x, j) => (j === i ? { ...x, type } : x)) })} />
        </RuleLine>
      ))}
      {h.kind === 'trap' && !h.disarm && <p className={tabs.muted}>Disarmed without a check (cut the wire, wedge the plate).</p>}
      <div className={tabs.chips}>
        {!h.spot && <Chip add onClick={() => set(h.id, { spot: { skill: 'Perception', dc: 15 } })}>Spot check</Chip>}
        {h.kind === 'trap' && !h.disarm && <Chip add onClick={() => set(h.id, { disarm: { skill: "Thieves' Tools", dc: 15 } })}>Disarm check</Chip>}
        {!h.save && <Chip add onClick={() => set(h.id, { save: { ability: 'Dexterity', dc: 15 } })}>Save</Chip>}
        <Chip add onClick={() => set(h.id, { damage: [...h.damage, { formula: '2d10', type: 'bludgeoning' }] })}>Damage</Chip>
      </div>
    </li>
  );
}

/** A aba Hazards da cena em Build. */
export function HazardsTab({ scene, update, saveNow }) {
  const { db } = useData();
  const [picking, setPicking] = useState(false);
  const hazards = scene.hazards ?? [];
  const set = (id, patch, later = false) => (later ? update : saveNow)({ hazards: hazards.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const add = (h) => saveNow({ hazards: [...hazards, h] });
  const remove = (id) => saveNow({ hazards: hazards.filter((x) => x.id !== id) });
  const fromRules = (raw) => {
    const r = hazardRules(raw);
    add(createHazard({ ...r, name: raw.name, ref: { name: raw.name, source: raw.source } }));
  };
  const listed = trapHazardEntity.list(db).length > 0;
  return (
    <div className={tabs.stack}>
      {hazards.length === 0 && (
        <p className={tabs.muted}>
          The traps and hazards of this place: a hidden pit, poisoned darts, thin ice. In play each one can be spotted, disarmed or set off.
        </p>
      )}
      <ul className={people.list}>
        {hazards.map((h, i) => <HazardCard key={h.id} hazard={h} index={i} set={set} remove={remove} onRead={readOf(db, h)} />)}
      </ul>
      <div className={tabs.buttons}>
        <Button onPage onClick={() => setPicking(true)} disabled={!listed} title={listed ? undefined : 'The game data has no traps yet: set a 5e.tools source in Settings'}>
          <Icon name="plus" /> From the rules
        </Button>
        <Button onPage onClick={() => add(createHazard())}>
          <Icon name="plus" /> Own trap
        </Button>
      </div>
      {picking && (
        <SelectorPanel
          entity={trapHazardEntity}
          db={db}
          currentId={null}
          heading="Add a trap or a hazard"
          onSelect={(raw) => {
            setPicking(false);
            fromRules(raw);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

/** As etiquetas do que a armadilha tem. */
function ruleTags(h) {
  return [
    ...(h.spot ? [`Spot: ${h.spot.skill} DC ${h.spot.dc}`] : []),
    ...(h.kind === 'trap' ? [h.disarm ? `Disarm: ${h.disarm.skill} DC ${h.disarm.dc}` : 'Disarm: no check'] : []),
    ...(h.save ? [`DC ${h.save.dc} ${h.save.ability} save`] : []),
    ...(h.damage.length ? [h.damage.map((d) => `${d.formula} ${d.type}`).join(' + ')] : []),
  ];
}

/**
 * A seção Hazards da aba Scene em Play.
 * @param {{ hazards: object[], state: object, onRead: (hazard: object) => (() => void)|null, onSpot: Function, onDisarm: Function,
 *   onTrigger: Function, onReset: Function }} props
 */
export default function SceneHazards({ hazards, state, onRead, onSpot, onDisarm, onTrigger, onReset }) {
  const armed = hazards.filter((h) => !hazardState(state, h.id)?.disarmed).length;
  return (
    <section className={people.section} aria-label="Hazards" data-tour={TUT.SCENE_HAZARDS}>
      <h3 className={people.heading}>{`Hazards · ${armed} of ${hazards.length} still there`}</h3>
      <ul className={people.list}>
        {hazards.map((h) => {
          const s = hazardState(state, h.id);
          const read = onRead(h);
          return (
            <li key={h.id} className={s?.disarmed ? `${card.secret} ${card.found}` : card.secret}>
              <div className={card.head}>
                <span className={card.title}>{h.name || 'A trap'}</span>
                <Tag>{h.kind === 'trap' ? 'Trap' : 'Hazard'}</Tag>
              </div>
              {h.text && <p className={card.text}>{h.text}</p>}
              <div className={card.foot}>
                <span className={card.tags}>
                  {ruleTags(h).map((t) => <Tag key={t}>{t}</Tag>)}
                  {s?.spotted && !s.disarmed && <Tag tone="info">{s.spotted.length ? `Spotted by ${s.spotted.join(', ')}` : 'Spotted'}</Tag>}
                  {s?.disarmed && <Tag tone="success">Disarmed</Tag>}
                  {s?.triggered > 0 && <Tag tone="danger">{s.triggered > 1 ? `Triggered x${s.triggered}` : 'Triggered'}</Tag>}
                </span>
                <span className={people.actions}>
                  {read && <Button size="sm" onClick={read}>Read</Button>}
                  {s && <Button size="sm" onClick={() => onReset(h)}>Reset</Button>}
                  {!s?.disarmed && h.spot && !s?.spotted && <Button size="sm" onClick={() => onSpot(h)}>Spot</Button>}
                  {!s?.disarmed && h.kind === 'trap' && <Button size="sm" onClick={() => onDisarm(h)}>Disarm</Button>}
                  {!s?.disarmed && <Button size="sm" variant="primary" onClick={(e) => onTrigger(h, !!e?.shiftKey)}>{h.kind === 'trap' ? 'Trigger' : 'It hits'}</Button>}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
