// =============================================================================
// StatusCard: Conditions e Effects num cartão só, dividido ao meio
// =============================================================================
// O QUE FAZ
//   As duas metades do alto dizem quantos há e quais. Tocar numa abre a lista dela embaixo, na largura do cartão; tocar na outra
//   troca a lista no mesmo lugar; tocar de novo fecha. As metades não se mexem nunca. Serve ao personagem e à criatura do mestre.
//
// FUNÇÕES
//   StatusCard({ conditions, effects, who, places, onPlace }): `conditions` são as props do ConditionsList e `effects`, as do EffectsList. `who` é o nome de um
//     membro do grupo ("Goblin 2"), quando a ficha é de vários.
//     `places`: o lugar em volta ("Around you"), que o mestre pôs na cena, só na ficha de quem está ligado; `onPlace(name)` abre a regra.
//   Half(props): uma das metades. conditionNames(props): por dentro, os nomes do que está ativo.
//
// DECISÕES E ARMADILHAS
//   - Eram dois cartões, e abrir um o esticava e empurrava o outro para cima. Uma lista por vez, no mesmo lugar, tira o salto.
//   - Os dois Collapse ficam no corpo: ao trocar, um fecha enquanto o outro abre, e a altura vai de uma lista à outra sem fechar no meio.
//   - A exaustão 6 mata: o aviso fica à vista, com a lista aberta ou não.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { CONDITIONS, conditionName } from '../../engine/playEffects';
import Collapse from '../common/Collapse';
import Icon from '../common/Icon';
import ConditionsList from './ConditionsList';
import EffectsList from './EffectsList';
import Chip from '../common/Chip';
import { placeLabel } from '../../engine/surroundings';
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
function Half({ icon, title, names, open, low, onClick }) {
  return (
    <button type="button" className={[styles.half, low && styles.low, open && styles.open, names.length > 0 && styles.some].filter(Boolean).join(' ')} aria-expanded={open} onClick={onClick}>
      <span className={styles.icon}><Icon name={icon} /></span>
      <span className={styles.text}>
        <span className={styles.title}>{title}{names.length > 0 && <b className={styles.count}>{names.length}</b>}</span>
        {!low && <span className={styles.names}>{names.length ? names.join(', ') : 'None'}</span>}
      </span>
      <span className={styles.chevron}><Icon name={low && !open ? 'plus' : 'chevron'} /></span>
    </button>
  );
}

/** O cartão. */
export default function StatusCard({ conditions, effects, who = null, places = [], onPlace = null }) {
  const [open, setOpen] = useState(null);
  const toggle = (key) => setOpen((v) => (v === key ? null : key));
  const names = conditionNames(conditions);
  const low = !names.length && !(effects.modifiers ?? []).length;
  return (
    <div className={styles.card} data-flip="conditions" data-flip-scale="" data-flip-after="">
      <div className={styles.halves} role="group" aria-label={who ? `Conditions and effects of ${who}` : 'Conditions and effects'}>
        <Half icon="condition" title="Conditions" names={names} low={low} open={open === 'conditions'} onClick={() => toggle('conditions')} />
        <Half icon="effect" title="Effects" names={(effects.modifiers ?? []).map((m) => m.label)} low={low} open={open === 'effects'} onClick={() => toggle('effects')} />
      </div>
      {(conditions.conditions?.exhaustion ?? 0) >= 6 && <p className={styles.warn}>Exhaustion 6: the character dies.</p>}
      {places.length > 0 && (
        <div className={styles.around} role="group" aria-label="Around you">
          <span className={styles.aroundLabel}>Around you</span>
          {places.map((name) => <Chip key={name} onCard className="motion-pop" title="What it does to you" onClick={() => onPlace(name)}>{placeLabel(name)}</Chip>)}
        </div>
      )}
      <Collapse open={open === 'conditions'}><ConditionsList {...conditions} /></Collapse>
      <Collapse open={open === 'effects'}><EffectsList {...effects} /></Collapse>
    </div>
  );
}
