// =============================================================================
// RestLearnPanel: o que o personagem aprende até o próximo descanso longo (DDL-0495)
// =============================================================================
// O QUE FAZ
//   A janela do Trance e das features como ele: a regra, o que o personagem carrega e ainda não sabe usar, e a escolha de armas, ferramentas e
//   perícias pelo mesmo seletor do resto do app, com o texto de cada uma.
//
// FUNÇÕES
//   namesOf(list): os nomes em minúsculas.
//   RestLearnPanel(props): a janela. `rule` é a de restProficiencies; `now`, a escolha que vale agora (learnedNow); `onDone(escolha ou null)`.
//
// DECISÕES E ARMADILHAS
//   - Abre com a escolha do descanso anterior: quase sempre é a mesma, e basta um toque.
//   - O que a pessoa já domina não aparece ("proficiencies that you don't have"); sem arma nova possível, o encaixe de arma some.
//   - É um LargePanel, e não um diálogo: o seletor abre por cima dele (os diálogos ficam acima do seletor).
//   - `character` vai ao PickSet para o bônus de cada perícia; `derived` é a ficha SEM o que foi aprendido, senão a escolha de ontem sumiria da lista.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { useBackLayer } from '../../hooks/useBack';
import { skillCode } from '../../engine/classData';
import { isTrained } from '../../engine/whatIf';
import { makeSkillEntity } from '../../selector/entities/skill';
import toolEntity from '../../selector/entities/tool';
import weaponEntity from '../../selector/entities/weapon';
import PickSet from '../builder/PickSet';
import Button from '../common/Button';
import CloseButton from '../common/CloseButton';
import EntryContent from '../common/EntryContent';
import Icon from '../common/Icon';
import LargePanel from '../common/LargePanel';
import styles from './RestLearnPanel.module.css';

const namesOf = (list) => new Set((list ?? []).map((x) => String(x).toLowerCase()));

/** A janela do que se aprende no descanso. */
export default function RestLearnPanel({ rule, now, character, derived, db, onDone }) {
  const skillEntity = useMemo(() => makeSkillEntity(derived), [derived]);
  const expertEntity = useMemo(() => makeSkillEntity(derived, true), [derived]);
  const all = useMemo(() => ({ weapon: weaponEntity.list(db), tool: toolEntity.list(db), skill: skillEntity.list(db) }), [db, skillEntity]);
  const [things, setThings] = useState(() => [...(now?.weapons ?? []).map((name) => ({ kind: 'weapon', name })), ...(now?.tools ?? []).map((name) => ({ kind: 'tool', name }))]);
  const [skills, setSkills] = useState(() => all.skill.filter((s) => [...(now?.skills ?? []), ...(now?.expertise ?? [])].includes(skillCode(s.name))).map((s) => s.name));
  useBackLayer(true, () => onDone(null));

  const known = namesOf(derived.tools);
  const profOf = (raw) => derived.skills?.[skillCode(raw.name)]?.proficiency ?? 0;
  const can = { weapon: (raw) => !isTrained(derived, raw), tool: (raw) => !known.has(raw.name.toLowerCase()) };
  const has = (kind, name) => things.some((t) => t.kind === kind && t.name === name);
  const entity = { weapon: weaponEntity, tool: toolEntity };
  const adders = ['weapon', 'tool'].filter((kind) => all[kind].some(can[kind])).map((kind) => ({
    key: kind,
    label: `Add ${kind}`,
    heading: `${rule.feature}: choose a ${kind}`,
    entity: entity[kind],
    exclude: (raw) => !can[kind](raw) || has(kind, raw.name),
  }));
  const put = (list, item, swap) => (swap == null ? [...list, item] : list.map((x, i) => (i === swap ? item : x)));
  const bag = (derived.inventory ?? []).map((e) => e.raw?.name).filter(Boolean);
  const carried = ['weapon', 'tool'].flatMap((kind) => all[kind].filter((raw) => bag.includes(raw.name) && can[kind](raw) && !has(kind, raw.name)).map((raw) => ({ kind, name: raw.name })));
  const skillCount = rule.skills || rule.expertise;
  const expert = rule.expertise > 0;
  const left = rule.tools - things.length + (skillCount - skills.length);

  const finish = () => {
    const codes = skills.map(skillCode);
    onDone({
      skills: expert ? [] : codes,
      expertise: expert ? codes : [],
      weapons: things.filter((t) => t.kind === 'weapon').map((t) => t.name),
      tools: things.filter((t) => t.kind === 'tool').map((t) => t.name),
    });
  };

  return (
    <LargePanel fit onDismiss={() => onDone(null)} maxWidth={560} maxHeight={760} z={140} label={rule.feature}>
      <header className={styles.head}>
        <div className={styles.titles}>
          <span className={styles.kicker}>Until your next long rest</span>
          <h2 className={styles.title}>{rule.feature}</h2>
        </div>
        <CloseButton onClick={() => onDone(null)} />
      </header>
      <div className={styles.body}>
        <div className={styles.rule} data-entries><EntryContent entries={rule.entries} /></div>
        {skillCount > 0 && (
          <section>
            <h3 className={styles.label}>{expert ? 'Expertise' : 'Skill'} <span>{skills.length}/{skillCount}</span></h3>
            <PickSet
              choiceId={`rest:${rule.feature}:skill`}
              db={db}
              character={character}
              count={skillCount}
              items={skills.map((name, i) => ({ key: i, label: name, kind: 'skill', adder: 'skill', entity: skillEntity, raw: all.skill.find((s) => s.name === name) }))}
              adders={[{ key: 'skill', label: expert ? 'Add expertise' : 'Add skill', heading: `${rule.feature}: choose a skill`, entity: expert ? expertEntity : skillEntity, exclude: (raw) => skills.includes(raw.name) || (expert ? profOf(raw) !== 1 : profOf(raw) >= 1) }]}
              onPick={(raw, { swap }) => {
                setSkills(put(skills, raw.name, swap));
                return true;
              }}
              onRemove={(key) => setSkills(skills.filter((_, i) => i !== key))}
            />
          </section>
        )}
        {rule.tools > 0 && (
          <section>
            <h3 className={styles.label}>Weapon or tool <span>{things.length}/{rule.tools}</span></h3>
            {things.length < rule.tools && carried.length > 0 && (
              <div className={styles.carried}>
                <span>You carry, and cannot use well yet:</span>
                <span className={styles.chips}>
                  {carried.slice(0, 4).map((c) => (
                    <Button key={`${c.kind}|${c.name}`} size="sm" onClick={() => setThings([...things, c])} aria-label={`Learn ${c.name}`}><Icon name="plus" />{c.name}</Button>
                  ))}
                </span>
              </div>
            )}
            <PickSet
              choiceId={`rest:${rule.feature}:thing`}
              db={db}
              character={character}
              count={rule.tools}
              items={things.map((t, i) => ({ key: i, label: t.name, kind: t.kind === 'weapon' ? 'weaponProf' : 'tool', adder: t.kind, entity: entity[t.kind], raw: all[t.kind].find((r) => r.name === t.name) }))}
              adders={adders}
              onPick={(raw, { adder, swap }) => {
                setThings(put(things, { kind: adder, name: raw.name }, swap));
                return true;
              }}
              onRemove={(key) => setThings(things.filter((_, i) => i !== key))}
            />
          </section>
        )}
      </div>
      <footer className={styles.foot}>
        <Button size="lg" onClick={() => onDone(null)}>Not now</Button>
        <Button size="lg" variant="primary" onClick={finish} disabled={!things.length && !skills.length}>{left > 0 && (things.length || skills.length) ? `Learn, ${left} left` : 'Learn'}</Button>
      </footer>
    </LargePanel>
  );
}
