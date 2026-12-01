// =============================================================================
// InitiativeStrip: a faixa de iniciativa da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   A ordem do combate numa faixa que rola de lado (DM-DESIGN-PROPOSAL §4.2 e §4.4): o número e o
//   nome de cada grupo, a vez de quem está em destaque, quem está todo caído riscado. Tocar escolhe o
//   grupo (a página abre a ficha da criatura ou o painel curto do jogador). Fica no topo da cena e da
//   ficha da criatura enquanto o combate dura. Com `hp`, cada monstro ou NPC leva uma barra fina de PV por membro e
//   um ponto quando tem condição (a aba Turn, DDL-0388); os jogadores não têm barra (o mestre não guarda a vida
//   deles, DDL-0364).
//
// FUNÇÕES
//   InitiativeStrip({ order, state, turn, selected, isDown, onPick, tour, hp }): a faixa (`tour`: a chave do tutorial).
//   Bars({ unit, state }): as barras de PV de uma unidade. tone(v): a cor da barra pela fração do PV.
//
// DECISÕES E ARMADILHAS
//   - `data-wheel-x` (DDL-0130): a roda do mouse rola a faixa de lado, com o esmaecido das bordas.
//   - O grupo aberto na ficha (`selected`) leva a borda; a vez (`turn`) leva o fundo do accent.
//   - A barra fica verde acima da metade, amarela até um quarto e vermelha abaixo (o mesmo corte do "Bloodied" à
//     metade); o caído é a barra vazia.
// -----------------------------------------------------------------------------

import { memberView } from '../../engine/sceneState';
import styles from './ScenePlay.module.css';

/** A cor da barra pela fração do PV. */
function tone(v) {
  const f = v.max ? v.current / v.max : 0;
  return f > 0.5 ? styles.barOk : f > 0.25 ? styles.barMid : styles.barLow;
}

/** As barras de PV de uma unidade, uma por membro. */
function Bars({ unit, state }) {
  return (
    <span className={styles.stripBars} aria-hidden="true">
      {unit.members.map((m) => {
        const v = memberView(state, m, unit.max);
        return (
          <span key={m} className={styles.stripBar}>
            <span className={tone(v)} style={{ width: `${v.max ? Math.max(0, Math.min(100, (v.current / v.max) * 100)) : 0}%` }} />
          </span>
        );
      })}
    </span>
  );
}

/**
 * A faixa de iniciativa.
 * @param {{ order: object[], state: object, turn: string|null, selected?: string|null, isDown?: (group: object) => boolean, onPick: (group: object) => void, tour?: string, hp?: boolean }} props
 */
export default function InitiativeStrip({ order, state, turn, selected = null, isDown = () => false, onPick, tour, hp = false }) {
  if (!order.length) return null;
  return (
    <nav className={styles.strip} aria-label="Initiative order" data-wheel-x data-tour={tour}>
      {order.map((g) => (
        <button
          key={g.id}
          type="button"
          className={[styles.stripItem, hp && styles.stripHp, g.id === turn && styles.stripTurn, g.id === selected && styles.stripSelected, isDown(g) && styles.stripDown].filter(Boolean).join(' ')}
          onClick={() => onPick(g)}
          aria-current={g.id === turn ? 'true' : undefined}
        >
          <span className={styles.stripLine}>
            <span className={styles.stripInit}>{state.initiative[g.id]}</span>
            <span className={styles.stripName}>{g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}</span>
            {hp && g.kind !== 'player' && g.members.some((m) => memberView(state, m, g.max).conditions.length) && <span className={styles.stripDot} title="Has a condition" />}
          </span>
          {hp && g.kind !== 'player' && g.max != null && <Bars unit={g} state={state} />}
        </button>
      ))}
    </nav>
  );
}
