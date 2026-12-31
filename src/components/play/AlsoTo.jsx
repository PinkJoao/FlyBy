// =============================================================================
// AlsoTo: a mesma coisa a mais alguém, na janela que o mestre abre para um
// =============================================================================
// O QUE FAZ
//   Os outros da cena em fichas pequenas; quem se toca entra junto, e o número que ele leva salta na ficha dele.
//
// FUNÇÕES
//   AlsoTo(props): `list` ([{ key, name, art, side }]), `value` (as chaves marcadas), `onChange(value)` e `badge(t)`, o texto curto do que ele leva
//   (`{ text, tone }`: 'hurt' ou 'heal'), ou null.
//
// DECISÕES E ARMADILHAS
//   - Sem mais ninguém na cena, nada aparece.
//   - Muita gente rola dentro da caixa, para o Apply não sair da tela.
// -----------------------------------------------------------------------------

import { buzz } from '../../haptics';
import Token from '../common/Token';
import { thump } from '../common/fly';
import panel from './PlayPanels.module.css';
import styles from './AlsoTo.module.css';

export default function AlsoTo({ list, value, onChange, badge = () => null }) {
  if (!list?.length) return null;
  const toggle = (e, key) => {
    const on = !value.includes(key);
    buzz(on ? 15 : 8);
    if (on) thump(e.currentTarget.firstElementChild);
    onChange(on ? [...value, key] : value.filter((k) => k !== key));
  };
  return (
    <div className={panel.field}>
      <span className={panel.label}>Also to</span>
      <div className={styles.list} role="group" aria-label="Also to">
        {list.map((t) => {
          const on = value.includes(t.key);
          const mark = on ? badge(t) : null;
          return (
            <button key={t.key} type="button" className={styles.chip} aria-pressed={on} onClick={(e) => toggle(e, t.key)}>
              <span className={styles.face}><Token art={t.art} side={t.side} size={28} /></span>
              <span className={styles.name}>{t.name}</span>
              {mark && <span key={mark.text} className={`${styles.badge} ${styles[mark.tone] ?? ''}`}>{mark.text}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
