// =============================================================================
// SessionCard: um cartão da sessão, com botões
// =============================================================================
// O QUE FAZ
//   A moldura dos avisos que pedem um toque: o que o mestre mandou ao jogador e o que um jogador fez, na tela do mestre.
//
// FUNÇÕES
//   SessionCard(props): `title`, `text`, `lines` (uma por alvo), `label` (o nome para o leitor de tela; sem ele, o título) e os botões.
//
// DECISÕES E ARMADILHAS
//   - Mora num bloco `.float` (Session.module.css), por cima da página: quem o usa some com ele quando há uma janela aberta.
// -----------------------------------------------------------------------------

import styles from './Session.module.css';

export default function SessionCard({ label, title, text, lines = [], children }) {
  return (
    <section className={`${styles.ask} motion-rise`} role="alert" aria-label={label ?? title}>
      <div className={styles.askText}>
        <strong className={styles.askName}>{title}</strong>
        {text && <span className={styles.meta}>{text}</span>}
        {lines.map((l) => <span key={l} className={styles.askLine}>{l}</span>)}
      </div>
      <div className={styles.askActions}>{children}</div>
    </section>
  );
}
