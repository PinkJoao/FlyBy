// =============================================================================
// BackgroundStep: o passado, e depois cada coisa que ele deixa a escolher
// =============================================================================
// O QUE FAZ
//   A primeira página é o carrossel dos backgrounds do livro, os que servem à classe antes. As seguintes são o que falta escolher: o que
//   o talento abre, a ferramenta, e as perícias da classe. O primeiro cartão é o do background próprio.
//
// FUNÇÕES
//   knows(bg): "The Soldier in you already knows Athletics and Intimidation."
//   Books(props): o carrossel dos backgrounds. BackgroundStep(props): a parada.
//
// DECISÕES E ARMADILHAS
//   - O Custom é o primeiro cartão, à esquerda do que abre no centro: já escolhido e no centro, ele levava o novato à página mais cheia, e
//     só num link embaixo ninguém o via. Na origem não há marca de "escolhi o próprio": é o que ela tem sem background.
//   - Um background pronto já traz o talento, sem página para ele; no próprio, o talento é a primeira.
//   - As perícias da classe moram aqui porque a pessoa aprendeu as duas coisas antes da aventura, e porque uma não pode repetir a outra.
// -----------------------------------------------------------------------------

import { useMemo } from 'react';
import { articleOf, capital, rankBackgrounds } from '../../../engine/guidePicks';
import { backgroundAbilities, backgroundOf, backgroundSkills, originChoicesFor, readyBackgrounds } from '../../../engine/backgrounds';
import InlineSelector from '../../../selector/InlineSelector';
import backgroundEntity, { CUSTOM_BACKGROUND, backgroundIdOf } from '../../../selector/entities/background';
import { buildClassChoices, isProficiencyChoice } from '../../builder/classChoices';
import { ABILITY_FULL, SKILL_LABEL } from '../../builder/labels';
import { OriginFeatPicker } from '../../builder/OriginParts';
import { chooseBackground, classIdOf, originFeatChoices } from '../../builder/originSetup';
import { useGuideHelp, useGuideNav, useGuidePage } from '../guidePages';
import { openStopHelp } from '../openStopHelp';
import Question, { ChoiceQuestion } from '../Question';
import { questionsOf } from '../questions';

const and = (list) => list.join(', ').replace(/, ([^,]*)$/, ' and $1');

/** O que o background já ensinou. */
const knows = (bg) => (bg ? `The ${bg.name} in you already knows ${and(backgroundSkills(bg).map((s) => SKILL_LABEL[s] ?? s))}.` : null);

export default function BackgroundStep({ character, db, onChange }) {
  const nav = useGuideNav();
  const origin = character.origin ?? {};
  const bg = backgroundOf(character, db);
  const cls = character.classes?.[0] ?? null;
  const classId = classIdOf(character);
  const setOrigin = (next) => onChange({ ...character, origin: next });

  const mine = origin.originFeat
    ? questionsOf(originFeatChoices(character, db), origin.originFeat.choices, (choices) => setOrigin({ ...origin, originFeat: { ...origin.originFeat, choices } }), { db, character, by: origin.originFeat.id, path: 'feat/' })
    : [];
  const left = questionsOf(originChoicesFor(origin, db), origin.choices, (choices) => setOrigin({ ...origin, choices }), { db, character, by: 'Your past', path: 'origin/' });
  const taught = cls?.classId
    ? questionsOf(buildClassChoices(db, cls, character).filter(isProficiencyChoice), cls.choices, (choices) => onChange({ ...character, classes: character.classes.map((c, i) => (i === 0 ? { ...c, choices } : c)) }), { db, character, by: `Being ${articleOf(cls.classId)}`, path: 'class/' })
    : [];
  const questions = [...mine, ...left, ...taught];
  const first = bg ? 1 : 2;
  const page = useGuidePage(first + questions.length, ['Background', ...(bg ? [] : ['Talent']), ...questions.map((q) => q.name)]);

  const fits = useMemo(() => rankBackgrounds(readyBackgrounds(db), classId, backgroundAbilities), [db, classId]);
  const ids = useMemo(() => (fits.length ? fits.map((b) => backgroundEntity.idOf(b)) : null), [fits]);
  const pick = async (raw) => {
    const next = await chooseBackground(character, db, raw);
    if (next) setOrigin(next);
    return !!next;
  };
  const choose = async (raw) => {
    if ((raw.custom && !origin.background) || (await pick(raw))) nav?.page(1);
  };
  const best = fits[0];
  const help = () => openStopHelp({
    title: 'What did you do before this?',
    what: 'It says where you learned what you know: two skills, a tool and a talent. It also raises two or three of your scores, two stops ahead. Rather invent your own? The first card, on the left, builds a past piece by piece.',
    classId,
    pick: best ? { names: [best.name], why: `It can raise ${and(backgroundAbilities(best).map((a) => ABILITY_FULL[a]))}, and ${articleOf(classId)} needs that.`, run: bg?.name === best.name && bg?.source === best.source ? null : () => choose(best) } : null,
  });

  const own = !origin.background && (!!origin.originFeat || Object.keys(origin.choices ?? {}).length > 0);
  if (page === 0) return <Books {...{ db, ids, classId, choose, help }} currentId={origin.background || own ? backgroundIdOf(origin) : null} onSelect={(raw) => (raw.custom ? choose(CUSTOM_BACKGROUND) : pick(raw))} />;
  if (!bg && page === 1) {
    return (
      <Question title="What is your talent?" lead="A small gift from your past, on top of your class." need={origin.originFeat ? null : 'Choose a talent'} help="An origin feat is a bonus that stays with you. Your past gives you one, and some species give one more." classId={classId}>
        <OriginFeatPicker character={character} db={db} onChangeOrigin={setOrigin} guided />
      </Question>
    );
  }
  const q = questions[page - first];
  return q ? <ChoiceQuestion key={q.id} q={q} character={character} db={db} classId={classId} lead={q.choice.kind === 'skill' ? knows(bg) : null} /> : null;
}

/** O carrossel. */
function Books({ db, ids, classId, currentId, choose, help, onSelect }) {
  useGuideHelp('Help with this choice', help);
  return (
    <InlineSelector
      entity={backgroundEntity}
      db={db}
      fits={ids}
      fitsLabel={classId ? `fits ${articleOf(capital(classId))}` : null}
      currentId={currentId}
      onSelect={onSelect}
      onChoose={choose}
    />
  );
}
