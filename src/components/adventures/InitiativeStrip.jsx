// =============================================================================
// InitiativeStrip: a faixa de iniciativa da página de combate no celular (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   A ordem do combate numa faixa que rola de lado (DM-DESIGN-PROPOSAL §4.2 e §4.4): um item por lugar da vez (DDL-0415:
//   o jogador, e cada membro de um grupo, "Giant Boar 2", na iniciativa do grupo), com o número, o nome, a vez em destaque
//   e quem caiu riscado. Tocar escolhe o lugar (a página abre a ficha do membro ou o cartão do jogador). Com `hp`, cada
//   monstro ou NPC leva a barra fina de PV e um ponto quando tem condição; os jogadores não têm barra (o mestre não guarda a
//   vida deles, DDL-0364). Com `economy` (o turnEconomy), cada item leva os três pontos do gasto da rodada (EconomyPips,
//   DDL-0413). Os lugares vêm do orderPlaces do motor (o caído também: ele fica riscado, não some).
//
// FUNÇÕES
//   InitiativeStrip({ order, state, turn, turnMember, selected, shown, onPick, tour, hp, economy }): a faixa (`selected`: a
//     chave "unidade|membro" do lugar em foco marcado; `shown`: a do lugar que está na tela; `tour`: a chave do tutorial).
//   Bar({ v }): a barra de PV de um membro (a cor pelo hpTone, o mesmo da InitiativeList, DDL-0407).
//
// DECISÕES E ARMADILHAS
//   - `data-wheel-x` (DDL-0130): a roda do mouse rola a faixa de lado, com o esmaecido das bordas.
//   - O lugar em foco leva a borda (e `data-selected`, para os testes); a vez leva o fundo do accent e `aria-current`.
//   - O lugar NA TELA rola para a vista (useActiveInView pelo `data-shown`, DDL-0416), como a aba ativa da TabBar: o
//     arrastar entre combatentes, um toque na lista e o Next turn levam a faixa junto. Sem `shown`, segue a vez.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import { memberLabel, memberView, orderPlaces } from '../../engine/sceneState';
import useActiveInView from '../../hooks/useActiveInView';
import EconomyPips from './EconomyPips';
import { usedOf } from './economyOf';
import { hpTone } from './hpTone';
import styles from './ScenePlay.module.css';

/** A barra de PV de um membro. */
function Bar({ v }) {
  return (
    <span className={styles.stripBars} aria-hidden="true">
      <span className={styles.stripBar}>
        <span className={hpTone(v)} style={{ width: `${v.max ? Math.max(0, Math.min(100, (v.current / v.max) * 100)) : 0}%` }} />
      </span>
    </span>
  );
}

/**
 * A faixa de iniciativa.
 * @param {{ order: object[], state: object, turn: string|null, turnMember?: string|null, selected?: string|null,
 *   shown?: string|null, onPick: (unit: object, member: string|null) => void, tour?: string, hp?: boolean, economy?: object|null }} props
 */
export default function InitiativeStrip({ order, state, turn, turnMember = null, selected = null, shown = null, onPick, tour, hp = false, economy = null }) {
  const ref = useRef(null);
  useActiveInView(ref, shown ?? `${turn}|${turnMember ?? ''}`, shown ? '[data-shown="true"]' : undefined);
  if (!order.length) return null;
  return (
    <nav ref={ref} className={styles.strip} aria-label="Initiative order" data-wheel-x data-tour={tour}>
      {orderPlaces(order).map(({ unit: g, member }) => {
        const key = `${g.id}|${member ?? ''}`;
        const v = member ? memberView(state, member, g.max) : null;
        const now = g.id === turn && (g.kind === 'player' || member === turnMember || g.members.length <= 1);
        const name = member && g.members.length > 1 ? memberLabel(g, member) : g.name;
        return (
          <button
            key={key}
            type="button"
            className={[styles.stripItem, hp && styles.stripHp, now && styles.stripTurn, key === selected && styles.stripSelected, v?.down && styles.stripDown].filter(Boolean).join(' ')}
            onClick={() => onPick(g, member)}
            aria-current={now ? 'true' : undefined}
            data-active={now ? 'true' : undefined}
            data-selected={key === selected ? 'true' : undefined}
            data-shown={key === shown ? 'true' : undefined}
          >
            <span className={styles.stripLine}>
              <span className={styles.stripInit}>{state.initiative[g.id]}</span>
              <span className={styles.stripName}>{name}</span>
              {hp && v?.conditions.length > 0 && <span className={styles.stripDot} title="Has a condition" />}
              {economy && <EconomyPips className={styles.stripEcon} size="xs" used={usedOf(economy, state, g.kind === 'player' ? g.id : member)} />}
            </span>
            {hp && v && g.max != null && <Bar v={v} />}
          </button>
        );
      })}
    </nav>
  );
}
