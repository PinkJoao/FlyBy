// =============================================================================
// BoostsStep: os bônus de atributo do background, numa parada deles
// =============================================================================
// O QUE FAZ
//   Uma lista só, com os atributos que o passado pode melhorar e o total já somado: o primeiro toque dá +2, o segundo +1.
//
// FUNÇÕES
//   Cards(props): a lista e o link do outro jeito de dividir. BoostsStep(props): a parada.
//
// DECISÕES E ARMADILHAS
//   - Entra já com o que a classe recomenda, como a peça da aba Background (BoostPicker), que segue na ficha.
//   - Com os dois dados, tocar num terceiro recomeça: ele leva o +2, e o +1 espera o toque seguinte. Tirar um põe o que sobra no +2.
//   - O +1 nos três de um background pronto não tem o que escolher: os cartões ficam acesos e o link leva de volta.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { boostsEmpty, recommendedBoosts } from '../../../engine/abilityMethods';
import { allowedBoostAbilities, backgroundOf } from '../../../engine/backgrounds';
import { articleOf } from '../../../engine/guidePicks';
import { abilityModifier, formatBonus } from '../../../engine/math';
import { ABILITY_FULL } from '../../builder/labels';
import { showAbility } from '../../builder/abilityAbout';
import OptionCards, { CardLinks } from '../../builder/OptionCards';
import { boostMode, classIdOf, isBoostFixed } from '../../builder/originSetup';
import Button from '../../common/Button';
import { useOffer } from '../leanPicks';
import Question from '../Question';

const ICON = { str: 'abilityStr', dex: 'abilityDex', con: 'abilityCon', int: 'abilityInt', wis: 'abilityWis', cha: 'abilityCha' };
const PLANS = { '2-1': [2, 1], '1-1-1': [1, 1, 1] };

/** Os atributos, e o outro jeito de dividir. */
function Cards({ scores, allowed, boosts, mode, fixed, classId, put }) {
  const [full, setFull] = useState(false);
  const plan = PLANS[mode];
  const mine = boosts.map((b) => b.ability).filter(Boolean);
  const set = (list) => put(plan.map((amount, i) => ({ ability: list[i] ?? '', amount })));
  const toggle = (a) => {
    setFull(false);
    if (fixed) return setFull(true);
    if (mine.includes(a)) return set(mine.filter((x) => x !== a));
    if (mine.length < plan.length) return set([...mine, a]);
    return mode === '2-1' ? set([a]) : setFull(true);
  };
  const best = recommendedBoosts(classId, '2-1', allowed) ?? [];
  const same = mode === '2-1' && best.length > 0 && best.every((b, i) => b.ability === mine[i]);
  useOffer(best[0]?.ability && classId ? { names: best.map((b) => ABILITY_FULL[b.ability]), run: same ? null : () => put(best) } : null);
  const rows = allowed.map((a) => {
    const by = boosts.find((b) => b.ability === a)?.amount ?? 0;
    const total = (scores[a] ?? 10) + by;
    return { key: a, name: ABILITY_FULL[a], icon: ICON[a], line: by ? `+${by} from your past` : `${scores[a]} now`, on: by > 0, about: () => showAbility(a), value: <>{total}<small>{formatBonus(abilityModifier(total))}</small></> };
  });
  const other = mode === '2-1' ? '1-1-1' : '2-1';
  return (
    <OptionCards rows={rows} label="Abilities your past can raise" missing={mine.length < plan.length} onToggle={toggle} note={full ? (fixed ? 'All three go up together.' : 'That is all three. Tap one of yours to let it go.') : null}>
      <CardLinks>
        <Button variant="link" onClick={() => {
          setFull(false);
          put(recommendedBoosts(classId, other, allowed) ?? PLANS[other].map((amount) => ({ ability: '', amount })));
        }}>{other === '1-1-1' ? `+1 to ${allowed.length === 3 ? 'all three' : 'three of them'} instead` : '+2 and +1 instead'}</Button>
      </CardLinks>
    </OptionCards>
  );
}

export default function BoostsStep({ character, db, onChange }) {
  const origin = character.origin ?? {};
  const bg = backgroundOf(character, db);
  const allowed = allowedBoostAbilities(origin, db);
  const boosts = origin.abilityBoosts ?? [];
  const mode = boostMode(boosts) ?? '2-1';
  const classId = classIdOf(character);
  const put = (abilityBoosts) => onChange({ ...character, origin: { ...origin, abilityBoosts } });
  useEffect(() => {
    if (boosts.length === 0 || (classId && boostsEmpty(boosts))) put(recommendedBoosts(classId, mode, bg ? allowed : null) ?? PLANS[mode].map((amount) => ({ ability: '', amount })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const next = boosts.find((b) => !b.ability);
  return (
    <Question
      title="What did your past make you better at?"
      lead={mode === '2-1' ? 'Tap one for +2, then one for +1.' : 'Three scores go up by 1.'}
      need={next ? `Choose what gets +${next.amount}` : null}
      help={`${bg ? `Being ${articleOf(bg.name)} can raise these scores.` : 'Your past raises two or three of your scores.'} The small number is what you add to your rolls, and it goes up when the score reaches an even number.`}
      classId={classId}
    >
      <Cards {...{ scores: character.scores, allowed, boosts, mode, classId, put }} fixed={isBoostFixed(origin, db)} />
    </Question>
  );
}
