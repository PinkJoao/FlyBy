// =============================================================================
// StatusCard: Conditions e Effects num cartão só, dividido ao meio
// =============================================================================
// O QUE FAZ
//   As duas metades do alto dizem quantos há e quais (DDL-0488). Tocar numa abre a lista dela embaixo, na largura do cartão; tocar na outra
//   troca a lista no mesmo lugar; tocar de novo fecha. As metades não se mexem nunca. Serve ao personagem e à criatura do mestre.
//
// FUNÇÕES
//   StatusCard({ conditions, effects, who }): `conditions` são as props do ConditionsList e `effects`, as do EffectsList. `who` é o nome de um
//     membro do grupo ("Goblin 2"), quando a ficha é de vários.
//   Half(props): uma das metades. conditionNames(props): por dentro, os nomes do que está ativo.
//
// DECISÕES E ARMADILHAS
//   - Eram dois cartões, e abrir um o esticava e empurrava o outro para cima (DDL-0461). Uma lista por vez, no mesmo lugar, tira o salto.
//   - Os dois Collapse ficam no corpo: ao trocar, um fecha enquanto o outro abre, e a altura vai de uma lista à outra sem fechar no meio.
//   - A exaustão 6 mata: o aviso fica à vista, com a lista aberta ou não.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { CONDITIONS, conditionName } from '../../engine/playEffects';
import Collapse from '../common/Collapse';
import Icon from '../common/Icon';
import ConditionsList from './ConditionsList';
import EffectsList from './EffectsList';
import styles from './StatusCard.module.css';

/** Os nomes do que está ativo. */
function conditionNames({ conditions, concentration, inspiration, levels = true, nameOf = conditionName }) {
  return [
    ...(inspiration ? ['Heroic Inspiration'] : []),
    ...(concentration ? [`Concentration (${concentration.name})`] : []),
    ...Object.entries(conditions ?? {}).filter(([, n]) => n > 0).map(([id, n]) => `${nameOf(id)}${levels && CONDITIONS[id]?.levels ? ` ${n}` : ''}`),
  ];
}

/** Uma das metades do alto. */
function Half({ icon, title, names, open, onClick }) {
  return (
    <button type="button" className={[styles.half, open && styles.open, names.length > 0 && styles.some].filter(Boolean).join(' ')} aria-expanded={open} onClick={onClick}>
      <span className={styles.icon}><Icon name={icon} /></span>
      <span className={styles.text}>
        <span className={styles.title}>{title}{names.length > 0 && <b className={styles.count}>{names.length}</b>}</span>
        <span className={styles.names}>{names.length ? names.join(', ') : 'None'}</span>
      </span>
      <span className={styles.chevron}><Icon name="chevron" /></span>
    </button>
  );
}

/** O cartão. */
export default function StatusCard({ conditions, effects, who = null }) {
  const [open, setOpen] = useState(null);
  const toggle = (key) => setOpen((v) => (v === key ? null : key));
  const names = conditionNames(conditions);
  return (
    <div className={styles.card} data-flip="conditions" data-flip-scale="" data-flip-after="">
      <div className={styles.halves} role="group" aria-label={who ? `Conditions and effects of ${who}` : 'Conditions and effects'}>
        <Half icon="condition" title="Conditions" names={names} open={open === 'conditions'} onClick={() => toggle('conditions')} />
        <Half icon="effect" title="Effects" names={(effects.modifiers ?? []).map((m) => m.label)} open={open === 'effects'} onClick={() => toggle('effects')} />
      </div>
      {(conditions.conditions?.exhaustion ?? 0) >= 6 && <p className={styles.warn}>Exhaustion 6: the character dies.</p>}
      <Collapse open={open === 'conditions'}><ConditionsList {...conditions} /></Collapse>
      <Collapse open={open === 'effects'}><EffectsList {...effects} /></Collapse>
    </div>
  );
}
