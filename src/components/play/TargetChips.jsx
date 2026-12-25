// =============================================================================
// TargetChips: os alvos em blocos com o retrato
// =============================================================================
// O QUE FAZ
//   A lista de alvos em blocos que ligam e desligam, com o retrato, o nome e como cada um está: na rolagem do jogador numa sessão, na dos monstros
//   e no "Apply to" do mestre.
//
// FUNÇÕES
//   TargetChips(props): `targets` [{ key, name, hp?, art?, side? }] (`hp`: a linha de baixo), `chosen` (as chaves), `onToggle(key)`, `label`,
//     `compact` (blocos menores).
//
// DECISÕES E ARMADILHAS
//   - Quem usa decide se cabe mais de um: aqui só se avisa qual foi tocado.
//   - Com mais de MANY alvos os blocos encolhem sozinhos.
// -----------------------------------------------------------------------------

import Token from '../common/Token';
import styles from './TargetChips.module.css';

const MANY = 8;

export default function TargetChips({ targets, chosen, onToggle, label = 'Targets', compact = false }) {
  const small = compact || targets.length > MANY;
  return (
    <div className={small ? `${styles.grid} ${styles.small}` : styles.grid} role="group" aria-label={label}>
      {targets.map((t) => (
        <button key={t.key} type="button" className={styles.block} aria-pressed={chosen.includes(t.key)} onClick={() => onToggle(t.key)}>
          <Token art={t.art} side={t.side} size={small ? 24 : 36} />
          <span className={styles.text}>
            <span className={styles.name}>{t.name}</span>
            {t.hp && <span className={styles.hp}>{t.hp}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
