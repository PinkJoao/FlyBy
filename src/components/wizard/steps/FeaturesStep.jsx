// =============================================================================
// FeaturesStep: as escolhas que a classe dá, uma por página
// =============================================================================
// O QUE FAZ
//   No guia de criação, o estilo de luta, as armas, as invocações; no guia de nível, também as perícias e o que mais faltar. Cada
//   escolha é uma pergunta, e o que uma opção abre vem na página seguinte.
//
// FUNÇÕES
//   whoOf(cls): "Being a Fighter". FeaturesStep(props): `only`, os ids do guia de nível; sem ele, todas as de feature.
//
// DECISÕES E ARMADILHAS
//   - O texto inteiro da feature não ocupa mais a tela: está no "?".
//   - No guia de nível, as escolhas mostradas são as que estavam por fazer (`only`), e não somem ao serem feitas: a página sumia debaixo
//     do dedo, e o ASI, que nasce preenchido, nem chegava a aparecer.
// -----------------------------------------------------------------------------

import { articleOf } from '../../../engine/guidePicks';
import { buildClassChoices, isFeatureChoice } from '../../builder/classChoices';
import { useGuidePage } from '../guidePages';
import { ChoiceQuestion } from '../Question';
import { questionsOf } from '../questions';
import styles from './steps.module.css';

const whoOf = (cls) => `Being ${articleOf(cls.classId)}`;

export default function FeaturesStep({ character, db, onChange, classUid, only }) {
  const cls = (classUid ? character.classes?.find((c) => c.uid === classUid) : character.classes?.[0]) ?? null;
  const choices = cls?.classId ? buildClassChoices(db, cls, character).filter((ch) => (only ? only.has(ch.id) : isFeatureChoice(ch))) : [];
  const setChoices = (next) => onChange({ ...character, classes: character.classes.map((c) => (c.uid === cls.uid ? { ...c, choices: next } : c)) });
  const questions = questionsOf(choices, cls?.choices, setChoices, { db, character, by: (ch) => ch.feature?.name ?? whoOf(cls) });
  const page = useGuidePage(Math.max(1, questions.length), questions.map((q) => q.name));
  const q = questions[page];
  if (!q) return <p className={styles.note}>Nothing to choose here.</p>;
  return <ChoiceQuestion key={q.id} q={q} character={character} db={db} classId={cls.classId} />;
}
