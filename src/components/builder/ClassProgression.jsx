// =============================================================================
// ClassProgression: o que a classe e a subclasse dão, nível por nível
// =============================================================================
// O QUE FAZ
//   Embaixo das escolhas, na aba Class: do nível atual para trás, cada feature numa linha que abre o texto. O nível atual vem primeiro e com
//   os textos abertos; o próximo aparece esmaecido, com o cadeado. A tabela da classe está sempre à vista, na linha do nível, e um alternador
//   troca entre "Up to next level" e "All 20 levels".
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
//   - A tabela e o alternador à vista são pedido do dono (DDL-0493): no DDL-0486 os dois tinham virado botões.
//   - O nome da feature é texto do livro: leva `data-entries`, como o EntryContent (a restrição aos anões da
//     Battlerager do SCAG tem um travessão no nome, que não é texto nosso; o lint da U1 só cobra o nosso, DDL-0354).
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { classFeatureLevels, isLongFeature } from '../../engine/classProgression';
import useSettingsStore from '../../store/settingsStore';
import Button from '../common/Button';
import SegmentedControl from '../common/SegmentedControl';
import EntryContent from '../common/EntryContent';
import FeatureMark from '../common/FeatureMark';
import ClassTableView from '../common/ClassTableView';
import styles from './ClassProgression.module.css';
import Icon from '../common/Icon';
import Collapse from '../common/Collapse';
import Tag from '../common/Tag';

const VIEWS = [['next', 'Up to next level'], ['all', 'All 20 levels']];

export default function ClassProgression({ db, classId, classObj, subclass, level }) {
  const [view, setView] = useState('next');
  const texts = useSettingsStore((s) => s.classTexts);
  const setTexts = useSettingsStore((s) => s.setClassTexts);

  const levels = classFeatureLevels(db, classId, classObj, subclass);
  const got = levels.filter((l) => l.level <= level).reverse();
  const next = levels.find((l) => l.level > level);
  const shown = view === 'all' ? levels : [...got, ...(next ? [next] : [])];

  return (
    <section className={styles.progression}>
      <div className={styles.head}>
        <h3 className={styles.title}>Features</h3>
        {levels.length > 0 && <Button variant="link" onClick={() => setTexts(!texts)}>{texts ? 'Close all' : 'Open all'}</Button>}
      </div>
      <ClassTableView classObj={classObj} subclass={subclass} level={level} />
      {levels.length > 0 && <SegmentedControl className={styles.view} ariaLabel="Which levels to show" value={view} onChange={setView} options={VIEWS} />}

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
        <FeatureMark small name={feature.name} entries={feature.entries} />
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
