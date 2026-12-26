// =============================================================================
// SelectorRow: uma opção do painel numa linha: o desenho, o nome, os fatos e a frase
// =============================================================================
// O QUE FAZ
//   A linha que todo uso do painel mostra (DDL-0495): diz o que a opção é antes de abri-la. O fim da linha é um encaixe de quem usa: o "+" de uma
//   escolha de várias, a quantidade da loja, a marca do que já está na ficha ou o cadeado do que ainda não abriu.
//
// FUNÇÕES
//   SelectorRow(props): `row` é o rowOf, `facts` os fatos que sobram na prateleira, `end` o encaixe, `selected`, `pinned`, `chosen` e `locked` o estado.
//   AddButton({ on, label, onClick }): o "+" que vira um visto.
//
// DECISÕES E ARMADILHAS
//   - O botão da linha é o PRIMEIRO do <li> e o encaixe vem depois: os testes e o guia abrem uma opção por `li[data-item-id] button`.
//   - O nome do botão para o leitor de tela é só o da opção; os fatos e a frase são a descrição dele.
//   - A arte é `lazy` e pedida já pequena (Thumb): só baixa a que chega perto da tela.
//   - No Compact a frase e a arte grande saem; o nome, os fatos e o encaixe ficam.
// -----------------------------------------------------------------------------

import Icon from '../components/common/Icon';
import Thumb from '../components/common/Thumb';
import styles from './SelectorRow.module.css';

/** O "+" de uma escolha de várias. */
export function AddButton({ on, label, onClick }) {
  return (
    <button type="button" className={on ? `${styles.add} ${styles.on}` : styles.add} aria-pressed={on} aria-label={on ? `Remove ${label}` : `Add ${label}`} data-press onClick={onClick}>
      <Icon name={on ? 'check' : 'plus'} />
    </button>
  );
}

/** Uma opção. */
export default function SelectorRow({ id, row, facts, end = null, selected = false, pinned = false, chosen = false, locked = false, ...go }) {
  const cls = [styles.row, selected && styles.selected, pinned && styles.pinned, chosen && styles.chosen, locked && styles.locked].filter(Boolean).join(' ');
  const about = [...facts.map((f) => f.text), row.line].filter(Boolean).join('. ');
  return (
    <li className={cls} data-item-id={id} data-chosen={chosen || undefined} data-locked={locked || undefined}>
      <button type="button" className={styles.go} data-press aria-label={row.sub ? `${row.title}, ${row.sub}` : row.title} aria-description={about || undefined} {...go}>
        <Thumb src={row.thumb?.src} icon={row.thumb?.icon} tint={row.thumb?.tint} width={52} className={row.thumb?.src ? styles.emblem : `${styles.emblem} ${styles.glyph}`} />
        <span className={styles.body}>
          <span className={styles.name}>
            <span>{row.title}</span>
            {row.sub && <small title={row.subFull}>{row.sub}</small>}
          </span>
          {facts.length > 0 && (
            <span className={styles.facts}>
              {facts.map((f, i) => (
                <span key={i} className={f.tag ? styles[f.tone] ?? undefined : undefined} style={f.color ? { color: f.color } : undefined}>{f.text}</span>
              ))}
            </span>
          )}
          {row.line && <span className={styles.line} data-entries>{row.line}</span>}
        </span>
      </button>
      {(end || selected || locked) && (
        <span className={styles.end}>
          {end}
          {!end && selected && <span className={styles.mark} role="img" aria-label="On your sheet"><Icon name="check" /></span>}
          {!end && !selected && locked && <span className={styles.shut} role="img" aria-label="Not open yet"><Icon name="lock" /></span>}
        </span>
      )}
    </li>
  );
}
