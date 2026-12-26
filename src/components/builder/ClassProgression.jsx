// =============================================================================
// ClassProgression: o que a classe e a subclasse dão, nível por nível
// =============================================================================
// O QUE FAZ
//   Embaixo das escolhas, na aba Class: do nível atual para trás, cada feature numa linha que abre o texto. O nível atual vem primeiro e com
//   os textos abertos; o próximo aparece esmaecido, com o cadeado; a tabela da classe e os 20 níveis ficam atrás de um botão cada.
//   Feature de SUBCLASSE tem borda accent e tag.
//
// FUNÇÕES
//   ClassProgression(props): a progressão. Level(props): um nível.
//   FeatureCard(props): uma feature colapsável.
//
// DECISÕES E ARMADILHAS
//   - Os textos nascem recolhidos fora do nível atual (DDL-0486): abertos, a aba do bruxo 11 tinha 7.800 px. "Open all" abre tudo e fica
//     lembrado no aparelho (settingsStore.classTexts); lista longa de opções nunca abre sozinha no nível atual.
//   - A ordem é do mais novo para o mais antigo: o que o nível trouxe é o que se procura. "All 20 levels" mostra na ordem do livro.
//   - O nome da feature é texto do livro: leva `data-entries`, como o EntryContent (a restrição aos anões da
//     Battlerager do SCAG tem um travessão no nome, que não é texto nosso; o lint da U1 só cobra o nosso, DDL-0354).
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { classFeatureLevels, classTable, isLongFeature } from '../../engine/classProgression';
import useSettingsStore from '../../store/settingsStore';
import Button from '../common/Button';
import EntryContent from '../common/EntryContent';
import ClassTableView from '../common/ClassTableView';
import styles from './ClassProgression.module.css';
import Icon from '../common/Icon';
import Collapse from '../common/Collapse';
import Tag from '../common/Tag';

export default function ClassProgression({ db, classId, classObj, subclass, level }) {
  const [all, setAll] = useState(false);
  const [table, setTable] = useState(false);
  const texts = useSettingsStore((s) => s.classTexts);
  const setTexts = useSettingsStore((s) => s.setClassTexts);

  const levels = classFeatureLevels(db, classId, classObj, subclass);
  const got = levels.filter((l) => l.level <= level).reverse();
  const next = levels.find((l) => l.level > level);
  const shown = all ? levels : [...got, ...(next ? [next] : [])];

  return (
    <section className={styles.progression}>
      <div className={styles.head}>
        <h3 className={styles.title}>Features</h3>
        {levels.length > 0 && <Button variant="link" onClick={() => setTexts(!texts)}>{texts ? 'Close all' : 'Open all'}</Button>}
      </div>
      <div className={styles.acts}>
        {classTable(classObj, subclass) && <Button onPage onClick={() => setTable((v) => !v)} aria-expanded={table}>{table ? 'Hide table' : 'Class table'}</Button>}
        {levels.length > 0 && <Button onPage onClick={() => setAll((v) => !v)} aria-pressed={all}>{all ? 'Up to the next level' : 'All 20 levels'}</Button>}
      </div>
      <Collapse open={table}>
        <ClassTableView classObj={classObj} subclass={subclass} level={level} />
      </Collapse>

      {levels.length === 0 && <p className={styles.empty}>No features yet.</p>}
      {shown.map((l) => (
        <Level key={l.level} at={l} level={level} texts={texts} subclassName={subclass?.shortName} />
      ))}
    </section>
  );
}

/** Um nível e as features dele. */
function Level({ at, level, texts, subclassName }) {
  const locked = at.level > level;
  const now = at.level === level;
  return (
    <div className={locked ? `${styles.levelBlock} ${styles.future}` : styles.levelBlock}>
      <h4 className={now ? `${styles.levelHead} ${styles.now}` : styles.levelHead}>
        {locked && <Icon name="lock" />}
        Level {at.level}
        {now && <Tag tone="accent">Now</Tag>}
      </h4>
      {at.features.map((f) => (
        <FeatureCard key={`${f.key}|${texts}|${now}`} feature={f} subclassName={subclassName} open={texts || (now && !isLongFeature(f.entries))} />
      ))}
    </div>
  );
}

/** Card colapsável de uma feature. */
function FeatureCard({ feature, subclassName, open: start }) {
  const [open, setOpen] = useState(start);
  const sub = feature.from === 'subclass';
  return (
    <div className={sub ? `${styles.feature} ${styles.featureSub}` : styles.feature}>
      <button type="button" className={styles.featureHead} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.featureName} data-entries>{feature.name}</span>
        {sub && <Tag tone="accent">{subclassName ?? 'Subclass'}</Tag>}
        <span className={open ? `${styles.chevron} ${styles.chevronOpen}` : styles.chevron}><Icon name="chevron" /></span>
      </button>
      <Collapse open={open}>
        <div className={styles.featureBody}>
          <EntryContent entries={feature.entries} />
        </div>
      </Collapse>
    </div>
  );
}
