// =============================================================================
// ConditionsList: as condições, dentro do cartão Conditions | Effects
// =============================================================================
// O QUE FAZ
//   O corpo da metade Conditions (StatusCard): lista cada uma com o que ela faz
//   (lido do registro CONDITIONS, engine/playEffects), o nível da exaustão com os
//   botões de menos e mais, o botão de tirar, e "Add condition" (que abre o painel
//   seletor, na tela). Status e doenças também entram aqui, e a CONCENTRAÇÃO,
//  com o save e o fim dela; tocar no nome abre a regra. A Heroic Inspiration é um
//   interruptor no topo da lista: o mestre a dá, o descanso longo do Resourceful liga, e o "Reroll" do card do
//   histórico a gasta.
//
// FUNÇÕES
//   ConditionsList(props): a lista. standNote(stand): o custo de levantar, por extenso.
//
// DECISÕES E ARMADILHAS
//   - O Prone em combate ganha "Stand up": `stand` traz os pés que custa (null com Speed 0), os que sobram e o
//     que fazer. Fora do combate não há deslocamento a gastar, e o X basta.
//   - A criatura do mestre usa a mesma lista a cena guarda o nível da exaustão e aplica o redutor, então o
//     stepper vale lá também. `levels={false}` fica para quem não guarda o nível (a lista não promete o que não se aplica).
//   - O texto do que a condição faz sai dos MESMOS campos que as rolagens usam
//     (attack, check, speedZero, autoFail...): o card promete o que o engine aplica.
//   - Uma condição fora do registro (Surprised, Sewer Plague) só tem o nome e a
//     regra: não mexe em rolagem, então o card não promete efeito nenhum. A cena do mestre põe no card
//     as condições do lugar (Darkness, Difficult Terrain, um perigo do ambiente) e dá a linha curta de cada uma por
//     `noteOf(id)` e o nome escrito por `nameOf(id)`.
//   - `acts` traz os botões que só o fogo e a falta de ar têm (bodyActs).
//   - A linha que entra e a que sai se movem (useListMotion); o "No conditions." é uma linha da lista também, para
//     trocar de lugar com a primeira sem a lista sumir.
// -----------------------------------------------------------------------------

import Stepper from '../common/Stepper';
import Button from '../common/Button';
import { useRef } from 'react';
import useListMotion from '../../hooks/useListMotion';
import { CONDITIONS, conditionLines, conditionName } from '../../engine/playEffects';
import Icon from '../common/Icon';
import Chip from '../common/Chip';
import Toggle from '../common/Toggle';
import card from '../builder/ProficienciesCard.module.css';
import styles from './PlayCards.module.css';

/** O que levantar custa agora. */
function standNote({ feet, left }) {
  if (feet == null) return "Speed 0: standing up isn't possible";
  return `Standing up costs ${feet} ft of movement${left < feet ? ` (${Math.max(0, left)} ft left this turn)` : ''}`;
}

/**
 * A lista das condições.
 * @param {{ conditions: object, concentration: object|null, combat: object|null, onAdd: Function, onSet: Function,
 *   onInfo: Function, onConcentrationSave: Function, onConcentrationEnd: Function,
 *   stand?: { feet: number|null, left: number, onStand: Function }|null, escape?: Function|null,
 *   acts?: Record<string, { label: string, title: string, onClick: Function }[]> }} props `acts`: os botões próprios de uma condição (bodyActs)
 */
export default function ConditionsList({ conditions, concentration, combat, inspiration = false, onInspiration = null, onGiveInspiration = null, onAdd, onSet, onInfo, onConcentrationSave, onConcentrationEnd, levels = true, stand = null, escape = null, acts = {}, noteOf = null, nameOf = conditionName }) {
  const listRef = useRef(null);
  useListMotion(listRef);
  const active = Object.entries(conditions ?? {}).filter(([, level]) => level > 0);
  const count = active.length + (concentration ? 1 : 0) + (inspiration ? 1 : 0);
  const roundsLeft = combat && concentration?.expiresRound ? concentration.expiresRound - combat.round : null;

  return (
    <div className={card.body}>
      {onInspiration && <Toggle size="sm" checked={inspiration} onChange={onInspiration} label="Heroic Inspiration" hint="Spend it from Reroll on a roll in the history" />}
      {onGiveInspiration && <Button size="sm" onClick={onGiveInspiration}>Give Heroic Inspiration to an ally</Button>}
      <ul ref={listRef} className={styles.list}>
        {count === 0 && <li key="_none" data-motion-key="_none" className={card.empty}>No conditions.</li>}
        {concentration && (
          <li key="_concentration" data-motion-key="_concentration" className={styles.row}>
            <div className={styles.rowMain}>
              <button type="button" className={styles.rowName} onClick={() => onInfo('concentration')}>Concentration</button>
              <span className={styles.rowNote}>On {concentration.name}</span>
              {roundsLeft != null && <span className={styles.rowNote}>{roundsLeft} round{roundsLeft === 1 ? '' : 's'} left</span>}
            </div>
            <div className={styles.rowCtrl}>
              <Button icon size="xs" onClick={onConcentrationSave} aria-label="Concentration save" title="Concentration save">
                <Icon name="dice" />
              </Button>
              <Button icon size="xs" onClick={onConcentrationEnd} aria-label="End concentration" title="End it">
                <Icon name="close" />
              </Button>
            </div>
          </li>
        )}
        {active.map(([id, level]) => {
          const c = CONDITIONS[id];
          const up = id === 'prone' ? stand : null;
          const out = id === 'grappled' ? escape : null;
          return (
            <li key={id} data-motion-key={id} className={acts[id] ? `${styles.row} ${styles.wide}` : styles.row}>
              <div className={styles.rowMain}>
                <button type="button" className={styles.rowName} onClick={() => onInfo(id)}>{nameOf(id)}</button>
                {[...conditionLines(c, level, levels), ...(noteOf?.(id) ? [noteOf(id)] : [])].map((l) => <span key={l} className={styles.rowNote}>{l}</span>)}
                {up && <span className={styles.rowNote}>{standNote(up)}</span>}
              </div>
              <div className={styles.rowCtrl}>
                {up?.feet != null && <Button size="sm" onClick={up.onStand}>Stand up</Button>}
                {(acts[id] ?? []).map((a) => <Button key={a.label} size="sm" title={a.title} onClick={a.onClick}>{a.label}</Button>)}
                {out && <Button size="sm" title="Takes the action: Athletics or Acrobatics against the grapple's DC" onClick={out}>Escape</Button>}
                {levels && c?.levels ? (
                  <>
                    <Stepper value={level} min={0} max={c.levels} editable={false} onChange={(n) => onSet(id, n)} ariaLabel={`${nameOf(id)} level`} />
                  </>
                ) : (
                  <Button icon size={out || acts[id] || up?.feet != null ? 'sm' : 'xs'} onClick={() => onSet(id, 0)} aria-label={`End ${nameOf(id)}`} title="End it">
                    <Icon name="close" />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className={styles.adds}>
        <Chip add onCard onClick={onAdd}>Add condition</Chip>
      </div>
    </div>
  );
}
