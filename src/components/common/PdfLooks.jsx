// =============================================================================
// PdfLooks: a escolha do visual da ficha PDF, em três folhinhas
// =============================================================================
// O QUE FAZ
//   Light, Parchment e Dark como três folhas em leque, com o nome e o retrato do personagem e as cores de verdade de cada visual.
//   A escolhida se endireita e se levanta das outras. Enquanto o PDF é montado, as outras se recolhem e as linhas dela se escrevem.
//
// FUNÇÕES
//   Leaf({ t, who }): o desenho de uma folha.
//   PdfLooks({ value, onChange, who, busy }): o leque; `who` é `{ name, sub, portrait, icon }`.
//
// DECISÕES E ARMADILHAS
//   - As cores vêm de pdf/theme.js, a mesma fonte da ficha: mudar um visual lá muda a folhinha aqui.
//   - O texto da folha é decorativo (aria-hidden): o nome do visual está escrito embaixo e é o nome acessível do botão.
//   - O PDF não leva retrato quando o campo está desligado, mas a folhinha mostra assim mesmo: ela serve para reconhecer o personagem.
// -----------------------------------------------------------------------------

import { THEMES } from '../../pdf/theme';
import Icon from './Icon';
import styles from './PdfLooks.module.css';

const LOOKS = [['white', 'Light'], ['parchment', 'Parchment'], ['dark', 'Dark']];
const LINES = [92, 78, 88, 64, 84, 70];

/** O desenho de uma folha. */
function Leaf({ t, who }) {
  return (
    <span
      className={styles.leaf}
      aria-hidden="true"
      style={{ '--page': t.page, '--edge': t.edge, '--ink': t.ink, '--lead': t.red, '--rule': t.rule, '--box': t.box }}
    >
      <span className={styles.top}>
        {who.portrait ? <img src={who.portrait} alt="" className={styles.face} /> : <span className={styles.face}><Icon name={who.icon} /></span>}
        <span className={styles.who}>
          <b>{who.name || 'Unnamed Hero'}</b>
          <i>{who.sub}</i>
        </span>
      </span>
      <span className={styles.boxes}>{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</span>
      <span className={styles.lines}>{LINES.map((w, i) => <i key={i} style={{ '--w': `${w}%`, '--i': i }} />)}</span>
    </span>
  );
}

/** O leque com os três visuais. */
export default function PdfLooks({ value, onChange, who, busy = false }) {
  return (
    <div className={styles.fan} role="radiogroup" aria-label="Look" data-busy={busy || undefined}>
      {LOOKS.map(([id, label], i) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          className={styles.look}
          style={{ '--turn': `${(i - 1) * 5}deg` }}
          onClick={() => onChange(id)}
        >
          <Leaf t={THEMES[id]} who={who} />
          <span className={styles.label}>{label}</span>
        </button>
      ))}
    </div>
  );
}
