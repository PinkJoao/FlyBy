// =============================================================================
// ProficienciesCard: a lista única de proficiências
// =============================================================================
// O QUE FAZ
//   O cabeçalho mostra o bônus de proficiência; expandido, lista Saving Throws,
//   Skills, Expertise, Tools, Languages, os sentidos (Senses: visão no escuro e os outros, DDL-0270) e os
//   traços de dano. Tudo vem do derived.
//   Os traços de dano do personagem e dos itens aparecem juntos (o export os
//   separa; TC-0014).
//
//   No play mode (DDL-0120), saves, perícias, expertise e ferramentas são
//   botões que abrem a rolagem (`onSave`, `onSkill`, `onTool`); na ficha, sem
//   essas props, é só listagem. `extra` soma ao número da ficha o que a rolagem soma
//   ligado e fixo (a Aura of Protection nas salvaguardas, DDL-0247): a lista mostrava +4 e o
//   paladino rolava +7.
//
//   A criatura do mestre usa o mesmo card (DDL-0373) com um `derived` montado do bloco: `senseNotes` são
//   sentidos escritos como o bloco os traz ("Blindsight 60 ft.", "Passive Perception 14"),
//   `conditionImmunities` a seção das imunidades a condição, e `empty` o texto do card vazio.
//
// FUNÇÕES
//   ProficienciesCard(props): o card.
//   Section(props): um grupo; o item com `onRoll` vira botão de rolar.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { ABILITIES } from '../../schema/character';
import { formatBonus } from '../../engine/math';
import { ABILITY_FULL, SKILL_LABEL } from './labels';
import styles from './ProficienciesCard.module.css';
import Icon from '../common/Icon';
import Collapse from '../common/Collapse';

/**
 * O card de proficiências; com os callbacks, os itens roláveis viram botões.
 * @param {{ derived: object, onSave?: Function, onSkill?: Function, onTool?: Function, extra?: { saves?: object, skills?: object }, empty?: string }} props
 */
export default function ProficienciesCard({ derived, onSave, onSkill, onTool, extra = null, empty = 'No proficiencies yet. Pick a species, background and class to gain them.' }) {
  const [open, setOpen] = useState(false);

  const saves = ABILITIES.filter((a) => derived.proficientSaves.includes(a)).map((a) => ({
    name: ABILITY_FULL[a],
    bonus: derived.saves[a] + (extra?.saves?.[a] ?? 0),
    onRoll: onSave ? () => onSave(a) : null,
  }));

  const skillCodes = Object.keys(SKILL_LABEL);
  const skills = skillCodes
    .filter((s) => derived.skills[s]?.proficiency >= 1)
    .map((s) => ({ name: SKILL_LABEL[s], bonus: derived.skills[s].bonus + (extra?.skills?.[s] ?? 0), onRoll: onSkill ? () => onSkill(s) : null }));
  const expertise = skillCodes
    .filter((s) => derived.skills[s]?.proficiency >= 2)
    .map((s) => ({ name: SKILL_LABEL[s], bonus: derived.skills[s].bonus + (extra?.skills?.[s] ?? 0), onRoll: onSkill ? () => onSkill(s) : null }));

  const armor = (derived.armor ?? []).map((a) => ({ name: a }));
  const weapons = (derived.weapons ?? []).map((w) => ({ name: w }));
  const tools = (derived.tools ?? []).map((t) => ({ name: t, onRoll: onTool ? () => onTool(t) : null }));
  const languages = (derived.languages ?? []).map((l) => ({ name: l }));
  const senses = [
    ...Object.entries(derived.senses ?? {}).map(([k, ft]) => ({ name: `${k.charAt(0).toUpperCase()}${k.slice(1)} ${ft} ft.` })),
    ...(derived.senseNotes ?? []).map((s) => ({ name: s })),
    ...(derived.skills?.prc ? [{ name: `Passive Perception ${10 + derived.skills.prc.bonus + (extra?.skills?.prc ?? 0)}` }] : []),
  ];

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const dt = derived.damageTraits ?? {};
  const damageTrait = (kind) =>
    [...(dt[kind] ?? []), ...(dt.fromItems?.[kind] ?? [])].map((t) => ({ name: cap(t) }));
  const resistances = damageTrait('resist');
  const immunities = damageTrait('immune');
  const vulnerabilities = damageTrait('vulnerable');
  const conditionImmunities = (derived.conditionImmunities ?? []).map((c) => ({ name: cap(c) }));

  const isEmpty =
    !saves.length &&
    !skills.length &&
    !expertise.length &&
    !armor.length &&
    !weapons.length &&
    !tools.length &&
    !languages.length &&
    !senses.length &&
    !resistances.length &&
    !immunities.length &&
    !vulnerabilities.length &&
    !conditionImmunities.length;

  return (
    <div className={open ? `${styles.card} ${styles.open}` : styles.card}>
      <button type="button" className={styles.head} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.icon}><Icon name="proficiency" /></span>
        <span className={styles.title}>Proficiencies</span>
        <span className={styles.bonusWrap}>
          <span className={styles.bonusLabel}>Bonus</span>
          <span className={styles.bonus}>{formatBonus(derived.proficiencyBonus)}</span>
        </span>
        <span className={styles.chevron}><Icon name="chevron" /></span>
      </button>

      <Collapse open={open}>
        <div className={styles.body}>
          {isEmpty ? (
            <p className={styles.empty}>
              {empty}
            </p>
          ) : (
            <>
              <Section title="Saving Throws" items={saves} />
              <Section title="Skills" items={skills} />
              <Section title="Expertise" items={expertise} />
              <Section title="Armor" items={armor} />
              <Section title="Weapons" items={weapons} />
              <Section title="Tools" items={tools} />
              <Section title="Languages" items={languages} />
              <Section title="Senses" items={senses} />
              <Section title="Damage Resistances" items={resistances} />
              <Section title="Damage Immunities" items={immunities} />
              <Section title="Damage Vulnerabilities" items={vulnerabilities} />
              <Section title="Condition Immunities" items={conditionImmunities} />
            </>
          )}
        </div>
      </Collapse>
    </div>
  );
}

function Section({ title, items }) {
  if (!items.length) return null;
  return (
    <div className={styles.section}>
      <span className={styles.sectionTitle}>{title}</span>
      <div className={styles.pills}>
        {items.map((it) => (it.onRoll ? (
          <button type="button" className={`${styles.pill} ${styles.pillRoll}`} key={it.name} onClick={it.onRoll} title={`Roll ${it.name}`}>
            <span className={styles.pillDice} aria-hidden="true"><Icon name="dice" /></span>
            {it.name}
            {it.bonus != null && <span className={styles.pillBonus}>{formatBonus(it.bonus)}</span>}
          </button>
        ) : (
          <span className={styles.pill} key={it.name}>
            {it.name}
            {it.bonus != null && <span className={styles.pillBonus}>{formatBonus(it.bonus)}</span>}
          </span>
        )))}
      </div>
    </div>
  );
}
