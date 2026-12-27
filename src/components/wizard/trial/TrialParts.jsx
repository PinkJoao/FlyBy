// =============================================================================
// TrialParts: as peças do teste do personagem
// =============================================================================
// O QUE FAZ
//   A cena com o herói e o ogro, o resultado do dado, a barra da chance e a regra que acabou de ser usada. O TryOut só as arruma.
//
// FUNÇÕES
//   Duel({ character, hurt, down, children }): a cena; `hurt.who` ('hero' ou 'foe') é quem levou o golpe, `down` o ogro que vai embora.
//   Result({ value, good, title, children }): o dado e o que ele disse.
//   Odds({ label, value, faint }): a chance, em barra.
//   Lesson({ ids }): as regras recém-usadas, uma por linha, com o texto inteiro a um toque.
//
// DECISÕES E ARMADILHAS
//   - A regra aparece DEPOIS do dado: antes dele, quem não conhece o jogo não tem onde encaixá-la.
// -----------------------------------------------------------------------------

import { useContext, useEffect, useRef } from 'react';
import { DataContext } from '../../../data/dataContext';
import { LESSONS } from '../../../engine/guideTrial';
import { DUR, play } from '../../../motion';
import { classHue } from '../../home/classHue';
import Landscape from '../../home/Landscape';
import Icon from '../../common/Icon';
import { portraitIcon } from '../../common/portraitIcon';
import { ruleOpener } from '../../common/ruleNamed';
import Thumb from '../../common/Thumb';
import styles from './Trial.module.css';

const SHAKE = [{ translate: '0' }, { translate: '-9px 2px', filter: 'brightness(1.8)' }, { translate: '7px 0' }, { translate: '-3px 0' }, { translate: '0' }];

/** A cena do herói contra o ogro. */
export function Duel({ character, hurt = null, down = false, children = null }) {
  const hero = useRef(null);
  const foe = useRef(null);
  useEffect(() => {
    if (hurt) play((hurt.who === 'foe' ? foe : hero).current, SHAKE, { duration: DUR.big });
  }, [hurt]);
  return (
    <div className={styles.duel} style={{ '--hue': classHue(character) }}>
      <Landscape name="the road at night" hue={classHue(character)} className={styles.land} />
      <span ref={hero} className={styles.hero}><Thumb src={character.meta?.portrait} icon={portraitIcon(character)} width={64} /></span>
      <span ref={foe} className={down ? `${styles.foe} ${styles.down}` : styles.foe}><Icon name="creatureGiant" /></span>
      {children}
    </div>
  );
}

/** O dado e o que ele disse. */
export function Result({ value, good = null, title, children }) {
  const tone = good == null ? '' : good ? styles.good : styles.bad;
  return (
    <div className={styles.result} role="status">
      <svg className={`${styles.die} ${tone}`} viewBox="0 0 100 110" aria-hidden="true">
        <path d="M50 4 94 29v52L50 106 6 81V29z" />
        <path d="M50 4 22 72h56zM6 29l16 43M94 29 78 72M22 72l28 34 28-34" />
        <text x="50" y="62">{value}</text>
      </svg>
      <div><b>{title}</b>{children && <small>{children}</small>}</div>
    </div>
  );
}

/** A chance de dar certo, em barra. */
export function Odds({ label, value, faint = false }) {
  return (
    <div className={faint ? `${styles.odds} ${styles.faint}` : styles.odds}>
      <span>{label}</span><b>{value}%</b>
      <i style={{ '--v': value }} aria-hidden="true" />
    </div>
  );
}

/** Uma regra recém-usada, com o texto inteiro a um toque. */
export function Lesson({ ids }) {
  const { db } = useContext(DataContext) ?? {};
  return ids.map((id) => LESSONS.find((l) => l.id === id)).filter(Boolean).map((l) => {
    const open = l.rule ? ruleOpener(db, l.rule) : null;
    const body = <><Icon name={l.icon} /><span><b>{l.name}</b><small>{l.text}</small></span></>;
    return open
      ? <button key={l.id} type="button" className={styles.lesson} onClick={open} title="Read the rule">{body}</button>
      : <div key={l.id} className={styles.lesson}>{body}</div>;
  });
}
