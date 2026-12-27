// =============================================================================
// OptionCards: as opções de uma pergunta, um cartão por linha
// =============================================================================
// O QUE FAZ
//   O cartão do guia: o desenho, o nome, uma frase e, à direita, o botão de informação. Tocar escolhe, tocar de novo tira. Serve a perícias, talentos, magias, linhagens,
//   tamanhos, kits e bônus; o que varia é só o que vem em cada linha.
//
// FUNÇÕES
//   OptionCards({ rows, label, missing, onToggle, note, children }): a lista. `rows`: { key, name, line, icon, art, on, off, value, about };
//     `off` é a que não cabe mais (a conta fechou), `value` o que aparece à direita (a CA, o total), `about` abre o texto
//     inteiro da opção. `children` são os botões embaixo.
//   CardLinks({ children }): a fila de botões e links.
//
// DECISÕES E ARMADILHAS
//   - `data-missing` na lista: o botão principal do guia leva até ela quando ainda falta escolher (wizard/guideMissing.js).
//   - A linha que não cabe continua tocável: quem toca ouve por quê (`onToggle` responde), em vez de um cartão mudo.
//   - Toda opção se lê sem escolher: o botão de informação é irmão do cartão, não filho, porque um botão não
//     cabe dentro de outro. A marca de escolhido fica no canto do desenho, para o nome não perder largura.
//   - `data-option` com a chave: os testes e o robô acham o cartão por ela.
// -----------------------------------------------------------------------------

import Icon from '../common/Icon';
import Thumb from '../common/Thumb';
import styles from './OptionCards.module.css';

/** A lista de cartões. */
export default function OptionCards({ rows, label, missing = false, onToggle, note = null, children = null }) {
  return (
    <div className={styles.root}>
      <div className={styles.cards} role="group" aria-label={label} data-missing={missing ? '' : undefined}>
        {rows.map((r) => (
          <div key={r.key} className={[styles.card, r.on && styles.on, r.off && styles.off].filter(Boolean).join(' ')}>
            <button type="button" className={styles.main} aria-pressed={!!r.on} data-press="" data-option={r.key} onClick={() => onToggle(r.key)}>
              <span className={styles.mark} aria-hidden="true">
                <span className={styles.frame}>{r.art ? <Thumb src={r.art} icon={r.icon} width={44} className={styles.art} /> : <Icon name={r.icon} />}</span>
                {r.on && <span className={styles.tick}><Icon name="check" /></span>}
              </span>
              <span className={styles.text}>
                <b>{r.name}</b>
                {r.line && <small data-entries>{r.line}</small>}
              </span>
              {r.value && <span className={styles.value}>{r.value}</span>}
            </button>
            {r.about && <button type="button" className={styles.about} data-about="" aria-label={`About ${r.name}`} title={`About ${r.name}`} onClick={r.about}><Icon name="info" /></button>}
          </div>
        ))}
      </div>
      {note && <p className={styles.note} aria-live="polite">{note}</p>}
      {children}
    </div>
  );
}

/** Os botões embaixo dos cartões. */
export function CardLinks({ children }) {
  return <div className={styles.links}>{children}</div>;
}
