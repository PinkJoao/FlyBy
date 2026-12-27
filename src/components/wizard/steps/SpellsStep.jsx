// =============================================================================
// SpellsStep: os truques e as magias de quem conjura, uma página cada
// =============================================================================
// O QUE FAZ
//   Na criação e na subida de nível, por classe conjuradora: uma página para os truques e outra para as magias. Escreve em
//   `ClassEntry.spells`.
//
// FUNÇÕES
//   leveled(o), short(o, cantrips): as magias preparadas e quantas faltam.
//   partsOf(origins, open): as páginas: { origin, cantrips }. SpellsStep(props): a parada; `classUid`, no guia de nível, só a classe dele.
//
// DECISÕES E ARMADILHAS
//   - O texto da classe (como preparar, como o Warlock recupera os espaços) é a regra da página: a frase diz o essencial.
//   - No guia de nível só entram as páginas com algo por escolher quando a parada abriu, e elas ficam até o fim: a página não some ao
//     fechar a conta.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { resolveClassObj, resolveSubclassObj } from '../../../engine/resolve';
import { cantripEntries, spellcastingFeature, spellSlotEntries } from '../../../engine/spellcastingText';
import { showRulePopup } from '../../common/RulePopup';
import { useGuidePage } from '../guidePages';
import Question from '../Question';
import SpellPicker from './SpellPicker';
import SpellRedundancyNotice from './SpellRedundancyNotice';
import styles from './steps.module.css';

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const leveled = (o) => o.prepared.filter((s) => s.raw?.level >= 1);
const short = (o, cantrips) => Math.max(0, cantrips ? o.cantripLimit - o.cantrips.length : o.prepareLimit - leveled(o).length);

/** As páginas de cada origem. */
function partsOf(origins, open) {
  return origins.flatMap((origin) => [true, false]
    .filter((cantrips) => (cantrips ? origin.cantripLimit : origin.prepareLimit) > 0 && (!open || open.has(`${origin.key}-${cantrips}`)))
    .map((cantrips) => ({ origin, cantrips })));
}

export default function SpellsStep({ character, db, derived, onChange, classUid = null }) {
  const all = derived.spellcasting?.origins ?? [];
  const origins = all.filter((o) => o.kind === 'class' && (!classUid || o.uid === classUid));
  const [open] = useState(() => (classUid ? new Set(partsOf(origins).filter((p) => short(p.origin, p.cantrips) > 0).map((p) => `${p.origin.key}-${p.cantrips}`)) : null));
  const parts = partsOf(origins, open?.size ? open : null);
  const page = useGuidePage(Math.max(1, parts.length), parts.map((p) => (p.cantrips ? 'Cantrips' : 'Spells')));
  const part = parts[page];
  if (!part) return <p className={styles.note}>Nothing new to choose here.</p>;

  const { origin, cantrips } = part;
  const cls = character.classes.find((c) => c.uid === origin.uid);
  const classObj = cls?.classId ? resolveClassObj(db, cls.classId, cls.source) : null;
  const subObj = cls?.subclassId ? resolveSubclassObj(db, cls.classId, cls.subclassId, cls.subclassSource) : null;
  const feature = spellcastingFeature(db, cls.classId, classObj, subObj);
  const text = cantrips ? cantripEntries(feature) : spellSlotEntries(feature);
  const count = cantrips ? origin.cantripLimit : origin.prepareLimit;
  const left = short(origin, cantrips);
  const noun = cantrips ? 'cantrip' : 'spell';
  const top = Math.max(1, origin.maxPrepareLevel ?? 1);

  return (
    <Question
      key={`${origin.key}-${cantrips}`}
      title={cantrips ? 'What magic is always at hand?' : 'Which spells do you know?'}
      lead={`${origins.length > 1 ? `${origin.label}. ` : ''}${cantrips ? 'Cantrips are free, as often as you like.' : 'Each cast spends a spell slot, and rest brings it back.'} ${count === left ? `Pick ${NUMBER[count] ?? count}.` : ''}`.trim()}
      need={left > 0 ? (left === count ? `Choose ${count} ${noun}${count > 1 ? 's' : ''}` : left > 1 ? `Choose ${left} more ${noun}s` : `Choose one more ${noun}`) : null}
      help={cantrips ? 'A cantrip is a small spell you never run out of. One that attacks and one that helps is a good mix.' : `These are the spells you keep ready. ${top > 1 ? `Yours go up to level ${top}, and a stronger one spends a bigger slot.` : 'At level 1 you cast few of them between rests, so pick what you want most.'} You can change them later.`}
      rule={text.length ? () => showRulePopup({ name: cantrips ? 'Cantrips' : feature.name, entries: text, source: feature.source }) : null}
      classId={cls.classId}
    >
      <SpellPicker
        origin={origin}
        origins={all}
        db={db}
        character={character}
        classEntry={cls}
        level={cantrips ? 0 : 1}
        maxLevel={cantrips ? 0 : top}
        limit={count}
        current={cantrips ? origin.cantrips : leveled(origin)}
        onChangeSpells={(uid, spells) => onChange({ ...character, classes: character.classes.map((c) => (c.uid === uid ? { ...c, spells } : c)) })}
      />
      <SpellRedundancyNotice origins={all} cantrips={cantrips} />
    </Question>
  );
}
