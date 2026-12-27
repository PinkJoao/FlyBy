// =============================================================================
// SpeciesStep: a espécie, e depois cada escolha dela numa página
// =============================================================================
// O QUE FAZ
//   A primeira página é o carrossel. As seguintes são a linhagem e as escolhas da espécie (tamanho, perícia, talento), uma por vez.
//
// FUNÇÕES
//   Pick(props): o carrossel. SpeciesStep(props): a parada.
//
// DECISÕES E ARMADILHAS
//   - "Choose Elf" vai para a página 2 quando a espécie tem linhagens ou escolhas; senão segue para a próxima parada.
//   - O traço que pede a escolha é a regra do "?" da página, achado por speciesChoiceGroups; as da linhagem vêm logo
//     depois dela.
//   - Trocar de linhagem limpa as escolhas: elas são da linhagem anterior.
// -----------------------------------------------------------------------------

import { resolveRaceObj } from '../../../engine/resolve';
import { totalLevel } from '../../../schema/character';
import { raceLineages, lineageSelectorLabel, speciesChoices } from '../../../engine/speciesData';
import { articleOf, suggestedNames, whySpecies } from '../../../engine/guidePicks';
import { speciesChoiceGroups, lineageTrait } from '../speciesChoiceGroups';
import raceEntity from '../../../selector/entities/race';
import InlineSelector from '../../../selector/InlineSelector';
import { showRulePopup } from '../../common/RulePopup';
import LineagePicker from '../../builder/LineagePicker';
import { classIdOf } from '../../builder/originSetup';
import { useGuideHelp, useGuideNav, useGuidePage } from '../guidePages';
import { openStopHelp } from '../openStopHelp';
import Question, { ChoiceQuestion } from '../Question';
import { questionsOf } from '../questions';
import styles from './steps.module.css';

/** O carrossel. */
function Pick({ character, db, current, onPick, onClear, onChoose }) {
  const classId = classIdOf(character);
  const good = suggestedNames('species', classId);
  const best = good.length ? raceEntity.list(db).find((r) => r.name === good[0] && r.source === 'XPHB') : null;
  useGuideHelp('Help with this choice', () => openStopHelp({
    title: 'What are you?',
    what: 'Your species sets your size and speed, and gives you traits that work at every level. Any species works with any class.',
    classId,
    pick: best ? { names: [best.name], why: whySpecies(best.name), run: current && raceEntity.idOf(best) === raceEntity.idOf(current) ? null : () => onChoose(best) } : null,
  }));
  return <InlineSelector entity={raceEntity} db={db} currentId={current ? raceEntity.idOf(current) : null} onSelect={onPick} onClear={onClear} onChoose={onChoose} />;
}

export default function SpeciesStep({ character, db, onChange }) {
  const species = character.species;
  const base = species ? resolveRaceObj(db, species.id, species.source) : null;
  const race = species ? resolveRaceObj(db, species.id, species.source, species.lineage) : null;
  const lineages = base ? raceLineages(db, base) : [];
  const label = lineages.length ? lineageSelectorLabel(base) : null;
  const level = totalLevel(character);
  const choices = speciesChoices({ db, baseRace: base, raceObj: race, lineage: species?.lineage, level, bag: species?.choices });
  const groups = speciesChoiceGroups(race, choices, label);
  const rules = new Map(groups.flatMap((g) => g.choices.map((c) => [c.id, g.entry])));
  const ordered = [...groups.filter((g) => g.lineage), ...groups.filter((g) => !g.lineage)].flatMap((g) => g.choices);
  const setChoices = (next) => onChange({ ...character, species: { ...character.species, choices: next } });
  const questions = questionsOf(ordered, species?.choices, setChoices, { db, character, by: base ? `Being ${articleOf(base.name)}` : 'This' })
    .map((q) => (rules.get(q.id) ? { ...q, rule: rules.get(q.id) } : q));

  const first = lineages.length ? 2 : 1;
  const page = useGuidePage(first + questions.length, ['Species', ...(label ? ['Lineage'] : []), ...questions.map((q) => q.name)]);
  const nav = useGuideNav();
  const needsMore = (r) => raceLineages(db, r).length > 0 || speciesChoices({ db, baseRace: r, raceObj: r, lineage: null, level, bag: {} }).length > 0;
  const pick = (r) => onChange({ ...character, species: { id: r.name.toLowerCase(), source: r.source, choices: {}, lineage: null } });

  if (page === 0) {
    return (
      <div className={styles.step}>
        <Pick
          character={character}
          db={db}
          current={base}
          onPick={pick}
          onClear={() => onChange({ ...character, species: null })}
          onChoose={(r) => {
            pick(r);
            if (needsMore(r)) nav?.page(1);
            else nav?.next({ force: true });
          }}
        />
      </div>
    );
  }
  if (label && page === 1) {
    const trait = lineageTrait(race, label) ?? lineageTrait(base, label);
    return (
      <Question
        title={`What kind of ${base.name} are you?`}
        lead="Each has a gift of its own."
        help={`Every ${base.name} shares the same traits, plus the ones of the kind you pick.`}
        rule={trait ? () => showRulePopup(trait) : null}
        need={species.lineage ? null : 'Choose one of them'}
        classId={classIdOf(character)}
      >
        <LineagePicker character={character} base={base} race={race} lineages={lineages} current={species.lineage} db={db} onChange={(lineage) => onChange({ ...character, species: { ...character.species, lineage, choices: {} } })} />
      </Question>
    );
  }
  const q = questions[page - first];
  return q ? <ChoiceQuestion key={q.id} q={q} character={character} db={db} classId={classIdOf(character)} /> : null;
}
