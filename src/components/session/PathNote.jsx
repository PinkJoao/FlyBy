// =============================================================================
// PathNote: por onde passa a ligação da sessão
// =============================================================================
// O QUE FAZ
//   "Same network", "Internet" ou "Your relay", com o tempo de ida e volta, na janela Session.
//
// FUNÇÕES
//   PathNote({ of, name }): a linha; `of` é o personagem, no lado do mestre, e vazio no do jogador. Nada enquanto não se sabe.
//
// DECISÕES E ARMADILHAS
//   - Pergunta de 2 em 2 s, e só com a janela aberta: o tempo de resposta muda a cada segundo, e a mesa inteira não precisa se redesenhar
//     por isso.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { linkFacts } from '../../store/sessionStore';
import styles from './Session.module.css';

const ASK_MS = 2000;
const PATHS = { same: 'Same network', internet: 'Internet', relay: 'Your relay' };

export default function PathNote({ of = null, name = null }) {
  const [facts, setFacts] = useState(() => linkFacts(of));
  useEffect(() => {
    const t = setInterval(() => setFacts(linkFacts(of)), ASK_MS);
    return () => clearInterval(t);
  }, [of]);
  if (!facts?.kind) return null;
  return <span className={styles.meta}>{name ? `${name}: ` : ''}{of || facts.kind !== 'relay' ? PATHS[facts.kind] : "The DM's relay"}{facts.rtt == null ? '' : `, ${facts.rtt} ms`}</span>;
}
