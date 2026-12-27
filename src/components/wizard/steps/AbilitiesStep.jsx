// =============================================================================
// AbilitiesStep: os seis atributos, por prioridade
// =============================================================================
// O QUE FAZ
//   No Standard Array, os valores ficam parados, do maior para o menor, e os atributos se arrastam entre eles: o que importa vai
//   para o alto. Em Point Buy e Manual, a linha tem um stepper. Cada atributo diz para que serve.
//
// FUNÇÕES
//   Ability({ id, main }): o desenho, o nome e para que serve. Suggest(props): diz ao "?" o que a classe pede.
//   AbilitiesStep(props): o passo.
//
// DECISÕES E ARMADILHAS
//   - A tela mostra só o valor base e o modificador dele: os bônus do background, os PV e a CA são da parada seguinte (BoostsStep).
//   - Trocar por toque em dois não dizia que a ordem é a prioridade; arrastar diz.
//   - Os outros dois modos estão num link no pé: três abas no alto pediam uma decisão antes de se saber o que é um atributo.
//   - Trocar de método parte da recomendação da classe; nenhuma soma mora aqui.
// -----------------------------------------------------------------------------

import AnimatedNumber from '../../common/AnimatedNumber';
import Icon from '../../common/Icon';
import ReorderList from '../../common/ReorderList';
import Button from '../../common/Button';
import { menu } from '../../common/dialog';
import WayList from '../../common/WayList';
import Stepper from '../../common/Stepper';
import { ABILITIES } from '../../../schema/character';
import { abilityModifier, formatBonus } from '../../../engine/math';
import {
  POINT_BUY_MIN,
  POINT_BUY_MAX,
  pointsRemaining,
  canPointBuyStep,
  initialScores,
  moveAbility,
  rankedAbilities,
  recommendedScores,
} from '../../../engine/abilityMethods';
import { scoresTouched } from '../../../engine/wizardSteps';
import { ABILITY_FULL } from '../../builder/labels';
import { CardLinks } from '../../builder/OptionCards';
import { classIdOf } from '../../builder/originSetup';
import Question from '../Question';
import { useOffer } from '../leanPicks';
import styles from './steps.module.css';

const METHODS = [
  { value: 'standard-array', icon: 'stepAbilities', label: 'Put them in order', sub: '15, 14, 13, 12, 10 and 8, in the order you like.' },
  { value: 'point-buy', icon: 'itemTreasure', label: 'Buy points', sub: 'Spend 27 points as you wish.' },
  { value: 'manual', icon: 'dice', label: 'Type your own', sub: 'For scores you rolled at the table.' },
];

const LEAD = {
  'standard-array': 'Drag what matters most to the top.',
  'point-buy': 'Spend 27 points to raise scores from 8 to 15.',
  manual: 'Type the scores you rolled, or any others.',
};

const HINT = {
  str: 'Hit hard, climb, break.',
  dex: 'Dodge, sneak, shoot.',
  con: 'Take hits. More hit points.',
  int: 'Know, and work it out.',
  wis: 'Notice what others miss.',
  cha: 'Convince, lie, lead.',
};
const ICON = { str: 'abilityStr', dex: 'abilityDex', con: 'abilityCon', int: 'abilityInt', wis: 'abilityWis', cha: 'abilityCha' };

/** O desenho, o nome e para que serve. */
function Ability({ id, main }) {
  return (
    <>
      <span className={styles.abilityIcon}><Icon name={ICON[id]} /></span>
      <span className={styles.abilityName}>
        {ABILITY_FULL[id]}{main && <em> main</em>}
        <small>{HINT[id]}</small>
      </span>
    </>
  );
}

/** A sugestão da classe, dentro da página, para o "?" a achar. */
function Suggest({ rec, taken, onTake }) {
  useOffer(rec ? { names: rankedAbilities(rec, ABILITIES).slice(0, 2).map((a) => ABILITY_FULL[a]), run: taken ? null : onTake } : null);
  return null;
}

export default function AbilitiesStep({ character, onChange }) {
  const scores = character.scores;
  const method = character.scoreMethod?.type ?? 'manual';
  const classId = character.classes?.[0]?.classId ?? null;
  const rec = recommendedScores(classId);
  const main = rec && rankedAbilities(rec, ABILITIES)[0];
  const order = rankedAbilities(scores, ABILITIES);

  const setMethod = (m) => {
    if (m !== method) onChange({ ...character, scoreMethod: { type: m }, scores: initialScores(m, ABILITIES, classId) });
  };
  const another = () => menu({ title: 'Another way', maxWidth: 440, content: <WayList ways={METHODS.filter((x) => x.value !== method)} onPick={setMethod} /> });
  const setScore = (a, v) => onChange({ ...character, scores: { ...scores, [a]: v } });
  const pointsLeft = pointsRemaining(scores, ABILITIES);
  const mod = (value) => <span className={styles.abilityMod}>{formatBonus(abilityModifier(value))}</span>;

  return (
    <Question
      title="What are you made of?"
      lead={LEAD[method]}
      help="Each score gives the small number next to it, and you add that number to every roll of its kind. Your best score is the one you will use most."
      need={scoresTouched(character) ? null : 'Set your ability scores'}
      classId={classIdOf(character)}
    >
      <Suggest rec={rec} taken={!!rec && ABILITIES.every((a) => scores[a] === rec[a])} onTake={() => onChange({ ...character, scores: rec })} />
      {method === 'point-buy' && <p className={pointsLeft < 0 ? `${styles.points} ${styles.pointsOver}` : styles.points}>Points left: <strong>{pointsLeft}</strong></p>}

      {method === 'standard-array' ? (
        <ReorderList
          ids={order}
          label="Abilities, most important first"
          nameOf={(a) => ABILITY_FULL[a]}
          rail={(i) => <><span className={styles.abilityTotal}>{scores[order[i]]}</span>{mod(scores[order[i]])}</>}
          say={(a, i) => `${ABILITY_FULL[a]} is now ${scores[order[i]]}`}
          onMove={(a, to) => onChange({ ...character, scores: moveAbility(scores, ABILITIES, a, to) })}
        >
          {(a) => <Ability id={a} main={a === main} />}
        </ReorderList>
      ) : (
        <div className={styles.abilityGrid} data-optional="" data-missing={scoresTouched(character) ? undefined : ''}>
          {ABILITIES.map((a) => (
            <div key={a} className={styles.abilityRow}>
              <Ability id={a} main={a === main} />
              <span className={styles.abilityControl}>
                <Stepper
                  value={scores[a]}
                  min={method === 'point-buy' ? POINT_BUY_MIN : 1}
                  max={method === 'point-buy' ? (canPointBuyStep(scores, ABILITIES, a, 1) ? POINT_BUY_MAX : scores[a]) : 30}
                  maxDigits={2}
                  onChange={(n) => setScore(a, n)}
                  ariaLabel={`Base ${ABILITY_FULL[a]}`}
                  size="md"
                  block
                />
              </span>
              <span className={styles.abilityMod}><AnimatedNumber value={formatBonus(abilityModifier(scores[a]))} /></span>
            </div>
          ))}
        </div>
      )}
      <CardLinks><Button variant="link" data-other-ways="" onClick={another}>{method === 'standard-array' ? 'Roll dice, or buy points' : 'Another way'}</Button></CardLinks>
    </Question>
  );
}
