// =============================================================================
// ConditionsCard: o painel expansível das condições no play mode
// =============================================================================
// O QUE FAZ
//   Um card no estilo do de proficiências (o mesmo CSS), logo abaixo dele: o
//   cabeçalho conta as condições ativas; aberto, lista cada uma com o que ela faz
//   (lido do registro CONDITIONS, engine/playEffects), o nível da exaustão com os
//   botões de menos e mais, o botão de tirar, e "Add condition" (que abre o painel
//   seletor, na tela). Status e doenças também entram aqui, e a CONCENTRAÇÃO
//   (DDL-0121), com o save e o fim dela; tocar no nome abre a regra. A Heroic Inspiration (DDL-0275) é um
//   interruptor no topo do card: o mestre a dá, o descanso longo do Resourceful liga, e o "Reroll" do card do
//   histórico a gasta.
//
// FUNÇÕES
//   ConditionsCard(props): o card.
//   effectLines(condition, level, levels): as linhas do que a condição faz.
//
// DECISÕES E ARMADILHAS
//   - A criatura do mestre usa o mesmo card (DDL-0373) com `title` ("Conditions · Goblin 2"); desde o DDL-0376 a cena
//     guarda o nível da exaustão e aplica o redutor, então o stepper vale lá também. `levels={false}` fica para quem
//     não guarda o nível (o card não promete o que não se aplica).
//   - O texto do que a condição faz sai dos MESMOS campos que as rolagens usam
//     (attack, check, speedZero, autoFail...): o card promete o que o engine aplica.
//   - Uma condição fora do registro (Surprised, Sewer Plague) só tem o nome e a
//     regra: não mexe em rolagem, então o card não promete efeito nenhum. A cena do mestre (DDL-0381) põe no card
//     as condições do lugar (Darkness, Difficult Terrain, um perigo do ambiente) e dá a linha curta de cada uma por
//     `noteOf(id)` e o nome escrito por `nameOf(id)`.
//   - A linha que entra e a que sai se movem (useListMotion, DDL-0432); o "No conditions." é uma linha da lista também, para
//     trocar de lugar com a primeira sem a lista sumir.
//   - A exaustão 6 mata: o aviso fica no card, aberto ou não, porque é o fim do
//     personagem e não um detalhe.
// -----------------------------------------------------------------------------

import Stepper from '../common/Stepper';
import Button from '../common/Button';
import { useRef, useState } from 'react';
import useListMotion from '../../hooks/useListMotion';
import { CONDITIONS, conditionName } from '../../engine/playEffects';
import Icon from '../common/Icon';
import Collapse from '../common/Collapse';
import Chip from '../common/Chip';
import Toggle from '../common/Toggle';
import card from '../builder/ProficienciesCard.module.css';
import styles from './PlayCards.module.css';

const MODE = { adv: 'Advantage', dis: 'Disadvantage' };
const ABILITY_SHORT = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' };

/** As linhas do que uma condição faz, dos campos que o engine aplica. */
function effectLines(c, level, levels = true) {
  if (!c) return [];
  const lines = [];
  if (c.levels && levels) lines.push(`-${2 * level} to d20 tests, -${5 * level} ft speed`);
  if (c.attack) lines.push(`${MODE[c.attack]} on attack rolls`);
  if (c.check) lines.push(`${MODE[c.check]} on ability checks`);
  if (c.initiative) lines.push(`${MODE[c.initiative]} on Initiative`);
  if (c.speedZero) lines.push('Speed 0');
  if (c.autoFail) lines.push(`Fails ${c.autoFail.map((a) => ABILITY_SHORT[a]).join(' and ')} saves`);
  if (c.resistAll) lines.push('Resistance to all damage');
  if (c.conditional) lines.push(`(${c.conditional})`);
  return [...lines, ...(c.notes ?? [])];
}

/**
 * O card das condições.
 * @param {{ conditions: object, concentration: object|null, combat: object|null, onAdd: Function, onSet: Function,
 *   onInfo: Function, onConcentrationSave: Function, onConcentrationEnd: Function }} props
 */
export default function ConditionsCard({ conditions, concentration, combat, inspiration = false, onInspiration = null, onAdd, onSet, onInfo, onConcentrationSave, onConcentrationEnd, title = 'Conditions', levels = true, noteOf = null, nameOf = conditionName }) {
  const [open, setOpen] = useState(false);
  const listRef = useRef(null);
  useListMotion(listRef);
  const active = Object.entries(conditions ?? {}).filter(([, level]) => level > 0);
  const count = active.length + (concentration ? 1 : 0) + (inspiration ? 1 : 0);
  const names = [
    ...(inspiration ? ['Heroic Inspiration'] : []),
    ...(concentration ? [`Concentration (${concentration.name})`] : []),
    ...active.map(([id, level]) => `${nameOf(id)}${levels && CONDITIONS[id]?.levels ? ` ${level}` : ''}`),
  ];
  const roundsLeft = combat && concentration?.expiresRound ? concentration.expiresRound - combat.round : null;
  const dead = (conditions?.exhaustion ?? 0) >= 6;

  return (
    <div className={open ? `${card.card} ${card.open}` : card.card} data-flip="conditions" data-flip-scale="" data-flip-after="">
      <button type="button" className={card.head} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={card.icon}><Icon name="condition" /></span>
        <span className={card.title}>{title}</span>
        <span className={card.bonusWrap}>
          <span className={card.bonusLabel}>{count ? 'Active' : 'None'}</span>
          {count > 0 && <span className={card.bonus}>{count}</span>}
        </span>
        <span className={card.chevron}><Icon name="chevron" /></span>
      </button>
      {!open && count > 0 && <p className={styles.summary}>{names.join(', ')}</p>}
      {dead && <p className={styles.warn}>Exhaustion 6: the character dies.</p>}

      <Collapse open={open}>
        <div className={card.body}>
          {onInspiration && <Toggle size="sm" checked={inspiration} onChange={onInspiration} label="Heroic Inspiration" hint="Spend it from Reroll on a roll in the history" />}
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
              return (
                <li key={id} data-motion-key={id} className={styles.row}>
                  <div className={styles.rowMain}>
                    <button type="button" className={styles.rowName} onClick={() => onInfo(id)}>{nameOf(id)}</button>
                    {[...effectLines(c, level, levels), ...(noteOf?.(id) ? [noteOf(id)] : [])].map((l) => <span key={l} className={styles.rowNote}>{l}</span>)}
                  </div>
                  <div className={styles.rowCtrl}>
                    {levels && c?.levels ? (
                      <>
                        <Stepper value={level} min={0} max={c.levels} editable={false} buttonSize={26} onChange={(n) => onSet(id, n)} ariaLabel={`${nameOf(id)} level`} />
                      </>
                    ) : (
                      <Button icon size="xs" onClick={() => onSet(id, 0)} aria-label={`End ${nameOf(id)}`} title="End it">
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
      </Collapse>
    </div>
  );
}
