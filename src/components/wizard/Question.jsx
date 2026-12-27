// =============================================================================
// Question: uma página do guia, com uma decisão só
// =============================================================================
// O QUE FAZ
//   O título em forma de pergunta, uma frase, e a escolha em cartões. O "?" do rodapé diz o que ela faz, qual é uma boa opção para a
//   classe e por quê, e pode escolher pela pessoa.
//
// FUNÇÕES
//   Question(props): a página: { title, lead, need, help, rule, classId, owned, children }.
//   ChoiceQuestion({ q, ... }): a página de uma pergunta de questions.js, pelo ChoiceList de sempre.
//   ruleOf(q, db): o texto inteiro da regra que pede a escolha.
//
// DECISÕES E ARMADILHAS
//   - Quem desenha o título é a página, não o Wizard: cada uma tem o seu. As paradas que só têm perguntas levam `asks` no catálogo.
//   - A sugestão chega pela própria lista (`useOffer`), então o "?" nunca recomenda o que a tela não oferece.
//   - `key` é o id da pergunta em quem chama: a lista de sugestões se decide na montagem.
// -----------------------------------------------------------------------------

import { useMemo, useRef } from 'react';
import { ownedFromDb } from '../../engine/resolve';
import ChoiceList from '../builder/ChoiceList';
import { kindRuleEntry } from '../builder/choiceRules';
import EntryContent from '../common/EntryContent';
import { showRulePopup } from '../common/RulePopup';
import { useGuideHelp, useGuideNeed } from './guidePages';
import { LeanPicks } from './leanPicks';
import { openStopHelp } from './openStopHelp';
import { needOf } from './questions';
import styles from './Question.module.css';

/** Uma página do guia. */
export default function Question({ title, lead = null, need = null, help = null, rule = null, classId = null, owned = null, children }) {
  const pick = useRef(null);
  const lean = useMemo(() => ({ classId, owned, offer: (suggestion) => { pick.current = suggestion; } }), [classId, owned]);
  useGuideNeed(need);
  useGuideHelp('Help with this choice', () => openStopHelp({ title, what: help, rule, classId, pick: pick.current }));
  return (
    <div className={styles.page}>
      <h2 className={`${styles.title} ornate-rule ornate-rule-center`}>{title}</h2>
      {lead && <div className={styles.lead}><EntryContent entries={[lead]} /></div>}
      <LeanPicks.Provider value={lean}>{children}</LeanPicks.Provider>
    </div>
  );
}

/** O texto inteiro da regra que pede a escolha. */
const ruleOf = (q, db) => q.rule ?? q.choice.ruleEntry ?? kindRuleEntry(db, q.choice.kind);

/** A página de uma pergunta. */
export function ChoiceQuestion({ q, character, db, classId, lead = null }) {
  const owned = ownedFromDb(character, db);
  const bag = useMemo(() => new Set((character.inventory ?? []).map((i) => String(i.name ?? i.id ?? '').split('|')[0].toLowerCase())), [character.inventory]);
  const entry = ruleOf(q, db);
  const rule = useMemo(() => (entry ? () => showRulePopup(entry) : null), [entry]);
  return (
    <Question
      title={q.title}
      lead={[q.lead, lead].filter(Boolean).join(' ')}
      help={q.help}
      rule={rule}
      classId={classId}
      owned={bag}
      need={needOf(q)}
    >
      <ChoiceList choices={[q.choice]} bag={q.bag} onChange={q.onChange} whatIf={q.whatIf} db={db} owned={owned} character={character} />
    </Question>
  );
}
