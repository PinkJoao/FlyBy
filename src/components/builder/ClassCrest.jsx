// =============================================================================
// ClassCrest: o brasão de uma classe (DDL-0486)
// =============================================================================
// O QUE FAZ
//   O emblema da classe na cor dela, o nome, a subclasse e o nível. O inteiro, da aba Class, tem o próprio contador, "Change" e o remover,
//   e há um por classe, lado a lado (DDL-0488); o pequeno é um botão, na janela que pergunta qual classe muda de nível.
//
// FUNÇÕES
//   cap(s): o nome da classe com a maiúscula.
//   Emblem(props): o desenho da classe, ou a inicial dela quando não temos um.
//   Crest(props): o pequeno. OpenCrest(props): o inteiro; `active` é a classe que a aba mostra embaixo, e tocar em outra a abre (`onOpen`).
//
// DECISÕES E ARMADILHAS
//   - A cor vem de classHue e só decora: o nome está sempre escrito, e a classe que não conhecemos usa o matiz do app.
//   - Tocar no nome abre a classe inteira, com "Change" e "Remove" no pé, como toda escolha (PickSet); os dois também estão à vista.
// -----------------------------------------------------------------------------

import { classIcon } from '../../selector/entities/class';
import { hueOf } from '../home/classHue';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Stepper from '../common/Stepper';
import styles from './ClassCrest.module.css';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : 'New class');

/** O emblema, ou a inicial. */
function Emblem({ classId }) {
  const icon = classIcon(classId);
  return (
    <span className={styles.emblem} aria-hidden="true">
      {icon === 'originClass' && classId ? <b>{cap(classId).charAt(0)}</b> : <Icon name={icon} />}
    </span>
  );
}

/** O brasão fechado: um botão. */
export function Crest({ cls, first = false, missing = 0, label, onClick }) {
  return (
    <button type="button" className={styles.crest} style={{ '--hue': hueOf(cls.classId) }} onClick={onClick} aria-label={missing ? `${label}, ${missing} left to choose` : label}>
      {first && <span className={styles.first}>First</span>}
      {missing > 0 && <span className={styles.missing}>{missing}</span>}
      <Emblem classId={cls.classId} />
      <span className={styles.name}>{cap(cls.classId)}</span>
      {cls.classId && <b className={styles.level}>{cls.level}</b>}
    </button>
  );
}

/** O brasão inteiro de uma classe. */
export function OpenCrest({ cls, first, missing = 0, active, subtitle, pending, max, onOpen, onAbout, onChange, onRemove, onSubclass, onLevel }) {
  const name = cap(cls.classId);
  return (
    <div className={active ? `${styles.crest} ${styles.open}` : `${styles.crest} ${styles.open} ${styles.other}`} style={{ '--hue': hueOf(cls.classId) }} data-active={active} data-crest={cls.classId} onClick={active ? undefined : onOpen}>
      {first && <span className={styles.first} title="The first class gives the saving throws and the starting proficiencies">First</span>}
      {missing > 0 && !active && <span className={styles.missing}>{missing}</span>}
      <h3 className={styles.heading}>
        <button
          type="button"
          className={styles.about}
          onClick={active ? onAbout : undefined}
          aria-label={active ? undefined : `${name}, level ${cls.level}${missing ? `, ${missing} left to choose` : ''}`}
          title={active ? `About ${name}` : `Open ${name}`}
        >
          <Emblem classId={cls.classId} />
          <span className={styles.name}>{name}</span>
        </button>
      </h3>
      {onSubclass ? (
        <button type="button" className={pending ? `${styles.sub} ${styles.pending}` : styles.sub} onClick={onSubclass}>{subtitle}</button>
      ) : (
        <span className={styles.later}>{subtitle}</span>
      )}
      <div className={styles.foot}>
        <Stepper value={cls.level} min={1} max={max} maxDigits={2} onChange={onLevel} ariaLabel={`${name} level`} size="md" />
        <Button onClick={onChange} aria-label={`Change ${name}`}>Change</Button>
        <Button icon onClick={onRemove} aria-label={`Remove ${name}`} title={`Remove ${name}`}><Icon name="trash" /></Button>
      </div>
    </div>
  );
}
