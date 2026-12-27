// =============================================================================
// ClassStep: o passo de classe (o template de referência dos passos)
// =============================================================================
// O QUE FAZ
//   Escolhe a classe original (índice 0) com a mesma entity das abas, num carrossel
//   no próprio passo (InlineSelector): a arte, o resumo e as chips de cada
//   classe à vista, deslizar e "Choose"; "Search and filter" abre o painel completo.
//   Nenhuma regra nova.
//
// FUNÇÕES
//   ClassStep(props): o passo.
//
// DECISÕES E ARMADILHAS
//   - Como o Builder: soma o ouro inicial da classe (só com a carteira padrão) e
//     semeia os scores recomendados (só sobre o padrão ou um spread já
//     auto-semeado, nunca sobre um digitado).
//   - Quem não sabe o que jogar tem três perguntas atrás do botão de interrogação do rodapé; elas se oferecem sozinhas, uma vez por
//     criação, depois de PATIENCE segundos na tela sem escolher.
//   - Remover a classe reseta tudo dela (a regra da aba Class).
// -----------------------------------------------------------------------------

import InlineSelector from '../../../selector/InlineSelector';
import classEntity from '../../../selector/entities/class';
import { resolveClassObj } from '../../../engine/resolve';
import { seedStartingGold } from '../../../engine/startingGold';
import { recommendedScores, isDefaultScores, matchesAnyRecommendation } from '../../../engine/abilityMethods';
import { createClassEntry, ABILITIES } from '../../../schema/character';
import { ask } from '../../common/dialog';
import useIdleOffer from '../../../hooks/useIdleOffer';
import { openClassHelp } from '../openClassHelp';
import { useGuideFits, useGuideHelp, useGuideNav } from '../guidePages';
import styles from './steps.module.css';

const PATIENCE = 45;

export default function ClassStep({ character, db, onChange }) {
  const suggested = useGuideFits();
  const nav = useGuideNav();
  const cls = character.classes?.[0] ?? createClassEntry(true);

  const classObj = cls.classId ? resolveClassObj(db, cls.classId, cls.source) : null;

  const help = () => openClassHelp({ db, onFits: (ids) => suggested?.setFits(ids) });
  useGuideHelp('Not sure what to play?', help);
  useIdleOffer(suggested && !suggested.asked && !suggested.fits && !cls.classId ? PATIENCE : 0, async () => {
    suggested.setAsked();
    const yes = await ask({
      title: 'Not sure what to play?',
      message: 'Answer three questions, and see three classes that fit you.',
      actions: [
        { label: 'Keep looking', value: false },
        { label: 'Ask me', value: true, tone: 'primary', autoFocus: true },
      ],
      dismissValue: false,
    });
    if (yes) help();
  });

  const setClass = (raw) => {
    const classId = raw.name.toLowerCase();
    const nextClasses = character.classes.map((c, i) =>
      i === 0 ? { ...c, classId, source: raw.source, subclassId: null, subclassSource: null, choices: {} } : c,
    );
    let next = { ...character, classes: nextClasses };
    const currency = seedStartingGold(next, db);
    if (currency) next = { ...next, currency };
    const rec = recommendedScores(classId);
    if (rec && (isDefaultScores(next.scores, ABILITIES) || matchesAnyRecommendation(next.scores, ABILITIES))) {
      next = { ...next, scores: rec };
    }
    onChange(next);
  };

  const clearClass = () => {
    const nextClasses = character.classes.map((c, i) =>
      i === 0
        ? {
            ...c,
            classId: '',
            source: '',
            level: 1,
            subclassId: null,
            subclassSource: null,
            hitPoints: {},
            choices: {},
            spells: [],
          }
        : c,
    );
    onChange({ ...character, classes: nextClasses });
  };

  return (
    <div className={styles.step}>
      <InlineSelector
        entity={classEntity}
        db={db}
        fits={suggested?.fits}
        currentId={classObj ? classEntity.idOf(classObj) : null}
        onSelect={setClass}
        onClear={clearClass}
        onChoose={(raw) => {
          setClass(raw);
          nav?.next({ force: true });
        }}
      />
    </div>
  );
}
