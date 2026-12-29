// =============================================================================
// SceneLine: o foco, a luz e o que está valendo na cena em Play, numa linha
// =============================================================================
// O QUE FAZ
//   Uma linha só em cima das abas, no lugar dos tiles e dos cards: o foco, a luz, "Effect" e, só quando há, uma pílula por
//   condição e por efeito da cena, cada uma com o X. O que está vazio não ocupa lugar.
//
// FUNÇÕES
//   SceneLine({ focus, onFocus, light, vision, onLight, conditions, effects, round, onInfo, onRemoveCondition, onRemoveEffect, onAdd,
//     onCheck, clock, onTime, dataTour }): `onTime` abre o tempo que passa (null em combate; `clock`, os segundos já vividos aqui); `onCheck` pede um teste à mesa; `conditions` são os nomes; `effects`, as marcas da cena; `onAdd(what)`: 'condition', 'effect', 'custom' ou 'hazard'.
//   Pick({ icon, title, label, items, on, children }): um botão que abre a lista de escolhas. leftOf(e, round): "3 rounds left", ou nada.
//
// DECISÕES E ARMADILHAS
//   - A luz é uma condição da cena por dentro (Darkness, Dim Light): a pílula dela não aparece, porque o botão da luz já a diz.
//   - O tempo passa pelo relógio da cena, que já andava no fim de um combate: "Time" fica entre as escolhas da cena, e não num menu,
//     porque é ele que cobra o frio, o calor, a fome e a sede.
//   - O foco só marca a cena: com Combat ela abre no Cast. O XP e a iniciativa saem do elenco, com qualquer foco.
// -----------------------------------------------------------------------------

import { LIGHTS, fmtClock } from '../../engine/sceneState';
import { placeLines } from '../../engine/surroundings';
import { SCENE_FOCUS } from '../../schema/adventure';
import { noteOf } from '../../selector/entities/environment';
import Chip from '../common/Chip';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import styles from './SceneLine.module.css';

const FOCUS = { combat: { label: 'Combat', icon: 'hurt' }, social: { label: 'Social', icon: 'group' }, exploration: { label: 'Exploration', icon: 'search' } };
const ADDS = [
  { what: 'condition', label: 'Light, weather or terrain', sub: 'Heavily obscured, strong wind, difficult terrain' },
  { what: 'effect', label: 'Spell or effect', sub: 'A spell zone, an aura, a feature' },
  { what: 'custom', label: 'Your own effect' },
  { what: 'hazard', label: 'Trap or hazard', sub: 'It goes to Finds' },
];

/** Um botão da linha que abre a lista de escolhas. */
function Pick({ icon, title, label, items, on = false, children }) {
  return (
    <MenuButton buttonClassName={on ? `${styles.pick} ${styles.on}` : styles.pick} buttonTitle={title} buttonLabel={label} align="left" items={items}>
      <Icon name={icon} />
      {children}
    </MenuButton>
  );
}

/** "3 rounds left", ou nada. */
const leftOf = (e, round) => {
  if (!round || !e.rounds || e.startRound == null) return null;
  const left = e.startRound + e.rounds - round;
  return `${left} round${left === 1 ? '' : 's'} left`;
};

export default function SceneLine({ focus, onFocus, light, vision, onLight, conditions, effects, round, onInfo, onRemoveCondition, onRemoveEffect, onAdd, onCheck = null, clock = 0, onTime = null, dataTour }) {
  const look = FOCUS[focus];
  const now = LIGHTS.find((l) => l.value === light);
  return (
    <div className={styles.line} data-tour={dataTour} data-flip="scene-line" data-flip-after="" data-flip-out="">
      <Pick
        icon={look?.icon ?? 'focus'}
        title="What the scene is about"
        label={`Focus: ${look?.label ?? 'none'}`}
        on={!!look}
        items={[...SCENE_FOCUS.map((f) => ({ label: FOCUS[f].label, checked: focus === f, onClick: () => onFocus(f) })), { label: 'No focus', checked: !look, onClick: () => onFocus('') }]}
      >
        {look?.label ?? 'Focus'}
      </Pick>
      <Pick
        icon="light"
        title={`The light in the scene${vision ? `, ${vision.toLowerCase()}` : ''}`}
        label={`Light: ${now?.label}`}
        items={LIGHTS.map((l) => ({ label: l.label, sub: l.condition ? noteOf(l.condition) : 'Everyone sees normally', checked: l.value === light, onClick: () => l.value !== light && onLight(l.value) }))}
      >
        {now?.label}
      </Pick>
      <Pick icon="plus" title="Add something to the whole scene" label="Add an effect" items={ADDS.map(({ what, ...item }) => ({ ...item, onClick: () => onAdd(what) }))}>
        Effect
      </Pick>
      {onTime && (
        <button type="button" className={styles.pick} title="Let time pass in this scene" aria-label={`Time: ${clock ? `${fmtClock(clock)} in this scene` : 'let it pass'}`} onClick={onTime}>
          <Icon name="clock" />
          {clock ? fmtClock(clock) : 'Time'}
        </button>
      )}
      {onCheck && (
        <button type="button" className={styles.pick} title="Ask the players to roll a skill" onClick={onCheck}>
          <Icon name="dice" />
          Check
        </button>
      )}
      {conditions.map((name) => <Chip key={name} title={noteOf(name) ?? placeLines(name)[0]} onClick={() => onInfo(name)} onRemove={() => onRemoveCondition(name)}>{name}</Chip>)}
      {effects.map((e) => <Chip key={e.label} onRemove={() => onRemoveEffect(e.label)} removeLabel={`Remove ${e.label}`}>{[e.label, leftOf(e, round)].filter(Boolean).join(' · ')}</Chip>)}
    </div>
  );
}
