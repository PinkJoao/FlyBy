// =============================================================================
// SubclassStep: o passo da subclasse (level-up)
// =============================================================================
// O QUE FAZ
//   Aparece quando a classe alcança o nível de subclasse sem ter uma. Reusa a
//   entity da aba Class num carrossel no próprio passo (InlineSelector):
//   grava `subclassId` (shortName) e `subclassSource`, e descarta os grants `sub:`
//   da antiga.
//
// FUNÇÕES
//   cap(s), article(word): texto ("a" ou "an").
//   dropSubclassGrants(bag): tira os picks `sub:`.
//   SubclassStep(props): o passo.
//
// DECISÕES E ARMADILHAS
//   - Duas páginas no guia (useGuidePage): a primeira só o texto que explica a
//     etapa, no estilo da abertura do guia (ícone e texto centrado), a segunda a
//     escolha.
// -----------------------------------------------------------------------------

import { useMemo } from 'react';
import InlineSelector from '../../../selector/InlineSelector';
import { makeSubclassEntity } from '../../../selector/entities/subclass';
import { resolveClassObj, resolveSubclassObj } from '../../../engine/resolve';
import { parseClass } from '../../../engine/classData';
import styles from './steps.module.css';
import { lineOfPick, suggestedNames } from '../../../engine/guidePicks';
import { useGuideHelp, useGuideNav } from '../guidePages';
import { openStopHelp } from '../openStopHelp';

/** Descarta os picks da subclasse antiga. */
const dropSubclassGrants = (bag) =>
  Object.fromEntries(Object.entries(bag ?? {}).filter(([id]) => !id.startsWith('sub:')));

export default function SubclassStep({ character, db, onChange, classUid }) {
  const nav = useGuideNav();
  const cls = character.classes?.find((c) => c.uid === classUid) ?? null;
  const classObj = cls?.classId ? resolveClassObj(db, cls.classId, cls.source) : null;
  const parsed = classObj ? parseClass(classObj) : null;
  const title = parsed?.subclassTitle || 'Subclass';
  const entity = useMemo(() => makeSubclassEntity(cls?.classId, title), [cls?.classId, title]);

  const subObj =
    cls?.subclassId ? resolveSubclassObj(db, cls.classId, cls.subclassId, cls.subclassSource) : null;

  const setCls = (patch) =>
    onChange({ ...character, classes: character.classes.map((c) => (c.uid === classUid ? { ...c, ...patch } : c)) });

  const pick = (raw) =>
    setCls({ subclassId: raw.shortName, subclassSource: raw.source, choices: dropSubclassGrants(cls.choices) });
  const clear = () =>
    setCls({ subclassId: null, subclassSource: null, choices: dropSubclassGrants(cls.choices) });

  const choose = (raw) => {
    pick(raw);
    nav?.next({ force: true });
  };
  const best = cls?.classId ? entity.list(db).find((r) => r.shortName === suggestedNames('subclass', cls.classId)[0]) : null;
  useGuideHelp('Help with this choice', () => openStopHelp({
    title,
    what: 'It is the path your class takes from here. It brings something new now, and more at later levels.',
    classId: cls?.classId,
    pick: best ? { names: [best.name], why: lineOfPick(best.shortName), run: subObj && entity.idOf(subObj) === entity.idOf(best) ? null : () => choose(best) } : null,
  }));

  if (!cls?.classId) return <p className={styles.note}>No class to choose a subclass for.</p>;

  return (
    <div className={styles.step}>
      <InlineSelector
        entity={entity}
        db={db}
        currentId={subObj ? entity.idOf(subObj) : null}
        onSelect={pick}
        onClear={clear}
        onChoose={choose}
      />
    </div>
  );
}
