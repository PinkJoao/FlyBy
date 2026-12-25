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
//
// DECISÕES E ARMADILHAS
//   - `data-wheel-x` (DDL-0130): a roda do mouse rola a faixa de lado, com o esmaecido das bordas.
//   - O lugar em foco leva a borda (e `data-selected`, para os testes); a vez leva o fundo do accent e `aria-current`.
//   - O lugar NA TELA rola para a vista (useActiveInView pelo `data-shown`, DDL-0416), como a aba ativa da TabBar: o
//     arrastar entre combatentes, um toque na lista e o Next turn levam a faixa junto. Sem `shown`, segue a vez.
// -----------------------------------------------------------------------------

import { memberLabel, memberView, orderPlaces, sideOf } from '../../engine/sceneState';
import { paperMarks } from '../../engine/paper';
import { vitalsView } from '../../engine/session';
import { useSeats } from '../../store/sessionStore';
import OrderStrip from '../session/OrderStrip';
import EconomyPips from './EconomyPips';
import { usedOf } from './economyOf';
import styles from './ScenePlay.module.css';

/**
 * A faixa de iniciativa.
 * @param {{ order: object[], state: object, turn: string|null, turnMember?: string|null, selected?: string|null,
 *   shown?: string|null, onPick: (unit: object, member: string|null) => void, tour?: string, hp?: boolean, economy?: object|null }} props
 */
export default function InitiativeStrip({ order, state, turn, turnMember = null, selected = null, shown = null, onPick, tour, hp = false, economy = null }) {
  const seats = useSeats();
  const items = orderPlaces(order).map(({ unit: g, member }) => {
    const key = `${g.id}|${member ?? ''}`;
    const vitals = g.kind === 'player' ? seats[g.characterId]?.vitals : null;
    const v = vitals ? { ...vitalsView(vitals), conditions: vitals.conditions } : member && g.max != null ? memberView(state, member, g.max) : null;
    return {
      key,
      unit: g,
      member,
      v,
      name: member && g.members.length > 1 ? memberLabel(g, member) : g.name,
      init: state.initiative[g.id],
      dot: hp && (v?.conditions.length > 0 || (g.kind === 'player' && paperMarks(state, g).length > 0)) ? 'Has a condition' : null,
      now: g.id === turn && (g.kind === 'player' || member === turnMember || g.members.length <= 1),
      selected: key === selected,
      shown: key === shown,
      down: v?.down,
      art: g.art,
      side: sideOf(state, g),
      extra: economy && <EconomyPips className={styles.stripEcon} used={usedOf(economy, state, g.kind === 'player' ? g.id : member)} />,
    };
  });
  return <OrderStrip items={items} label="Initiative order" tour={tour} bars={hp} onPick={(x) => onPick(x.unit, x.member)} />;
}
