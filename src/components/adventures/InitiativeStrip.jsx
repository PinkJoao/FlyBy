// =============================================================================
// InitiativeStrip: a faixa de iniciativa da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   A ordem do combate numa faixa que rola de lado (DM-DESIGN-PROPOSAL §4.2 e §4.4): o número e o
//   nome de cada grupo, a vez de quem está em destaque, quem está todo caído riscado. Tocar escolhe o
//   grupo (a página abre a ficha da criatura ou o painel curto do jogador). Fica no topo da cena e da
//   ficha da criatura enquanto o combate dura.
//
// FUNÇÕES
//   InitiativeStrip({ order, state, turn, selected, isDown, onPick, tour }): a faixa (`tour`: a chave do tutorial).
//
// DECISÕES E ARMADILHAS
//   - `data-wheel-x` (DDL-0130): a roda do mouse rola a faixa de lado, com o esmaecido das bordas.
//   - O grupo aberto na ficha (`selected`) leva a borda; a vez (`turn`) leva o fundo do accent.
// -----------------------------------------------------------------------------

import styles from './ScenePlay.module.css';

/**
 * A faixa de iniciativa.
 * @param {{ order: object[], state: object, turn: string|null, selected?: string|null, isDown?: (group: object) => boolean, onPick: (group: object) => void }} props
 */
export default function InitiativeStrip({ order, state, turn, selected = null, isDown = () => false, onPick, tour }) {
  if (!order.length) return null;
  return (
    <nav className={styles.strip} aria-label="Initiative order" data-wheel-x data-tour={tour}>
      {order.map((g) => (
        <button
          key={g.id}
          type="button"
          className={[styles.stripItem, g.id === turn && styles.stripTurn, g.id === selected && styles.stripSelected, isDown(g) && styles.stripDown].filter(Boolean).join(' ')}
          onClick={() => onPick(g)}
          aria-current={g.id === turn ? 'true' : undefined}
        >
          <span className={styles.stripInit}>{state.initiative[g.id]}</span>
          <span className={styles.stripName}>{g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}</span>
        </button>
      ))}
    </nav>
  );
}
