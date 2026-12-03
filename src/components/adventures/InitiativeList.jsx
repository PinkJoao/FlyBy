// =============================================================================
// InitiativeList: a lista de iniciativa da página de combate do mestre (DDL-0407)
// =============================================================================
// O QUE FAZ
//   A coluna da esquerda do painel de combate (docs/DM-COMBAT-PANEL-PROPOSAL.md §4), no lugar dos filtros do painel
//   seletor: uma linha por lugar da ordem com a iniciativa, o nome, a CA, a barra de PV com o número, um ponto quando há
//   condição, a concentração e a reação gasta; um grupo de vários mostra os membros embaixo, recuados, cada um com o PV.
//   A vez leva o fundo de accent; o ator em foco, a borda. No fim, "Not in the fight yet": os grupos fora da ordem com o
//   "Join combat".
//
// FUNÇÕES
//   InitiativeList(props): a lista. `order` (as unidades), `state`, `turn` (a unidade da vez), `focus` ({ unit, member }),
//     `onPick(unit, member)`, `waiting` (os grupos fora da ordem), `onJoin(group)`, `nameOf(member)`, `isDown(unit)`, `tour`,
//     `label` (o nome da navegação: "Initiative list" na gaveta do celular, DDL-0408).
//   HpBar({ v }): a barra de PV de um membro, com a cor do corte do Bloodied (hpTone).
//   Marks({ unit, state }): o ponto de condição, "Conc" e "Reaction used" de uma unidade.
//
// DECISÕES E ARMADILHAS
//   - A lista é a `navigation` "Initiative order", como a faixa (InitiativeStrip): no celular a faixa fica no lugar dela e os
//     dois respondem do mesmo jeito (o teste de interface toca o nome nos dois).
//   - Tocar um membro escolhe a unidade E o membro (a ficha abre nele, `initialMember`); tocar a linha do grupo, a unidade.
//   - O jogador não tem barra nem CA (o mestre não guarda a vida dele, DDL-0364).
//   - Quem caiu fica riscado e apagado, sem sumir (o Next turn já pula o grupo todo caído).
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Tag from '../common/Tag';
import { memberOf, memberView } from '../../engine/sceneState';
import { hpTone } from './hpTone';
import styles from './InitiativeList.module.css';

/** A barra de PV de um membro. */
function HpBar({ v }) {
  const pct = v.max ? Math.max(0, Math.min(100, (v.current / v.max) * 100)) : 0;
  return (
    <span className={styles.bar} aria-hidden="true">
      <span className={hpTone(v)} style={{ width: `${pct}%` }} />
    </span>
  );
}

/** O ponto de condição, a concentração e a reação gasta de uma unidade. */
function Marks({ unit, state }) {
  const ms = unit.members.map((m) => memberOf(state, m));
  const cond = unit.kind !== 'player' && unit.members.some((m) => memberView(state, m, unit.max).conditions.length);
  const conc = ms.some((m) => m.concentration);
  const reaction = unit.kind !== 'player' && ms.length > 0 && ms.every((m) => m.spent?.reaction);
  return (
    <span className={styles.marks}>
      {cond && <span className={styles.dot} title="Has a condition" />}
      {conc && <Tag tone="accent" title="Concentrating">Conc</Tag>}
      {reaction && <Tag dim title="Reaction used">React</Tag>}
    </span>
  );
}

/**
 * A lista de iniciativa.
 * @param {{ order: object[], state: object, turn: string|null, focus: { unit: string, member: string|null }|null,
 *   onPick: (unit: object, member: string|null) => void, waiting: object[], onJoin: (group: object) => void,
 *   nameOf: (member: string) => string, isDown: (unit: object) => boolean, tour?: string, label?: string }} props
 */
export default function InitiativeList({ order, state, turn, focus, onPick, waiting, onJoin, nameOf, isDown, tour, label = 'Initiative order' }) {
  return (
    <nav className={styles.list} aria-label={label} data-tour={tour}>
      {order.map((u) => {
        const single = u.kind !== 'player' && u.members.length === 1 ? memberView(state, u.members[0], u.max) : null;
        const group = u.kind !== 'player' && u.members.length > 1;
        const cls = [
          styles.row,
          u.id === turn && styles.turn,
          focus?.unit === u.id && !focus.member && styles.focus,
          isDown(u) && styles.down,
        ].filter(Boolean).join(' ');
        return (
          <div key={u.id} className={styles.unit}>
            <button type="button" className={cls} onClick={() => onPick(u, null)} aria-current={u.id === turn ? 'true' : undefined}>
              <span className={styles.ini}>{state.initiative[u.id] ?? '-'}</span>
              <span className={styles.name}>
                {u.name}{group ? ` x${u.members.length}` : ''}
                {u.kind === 'player' ? <Tag>Player</Tag> : u.kind === 'npc' ? <Tag>NPC</Tag> : null}
              </span>
              <Marks unit={u} state={state} />
              {u.ac != null && <span className={styles.ac}>AC {u.ac}</span>}
              {single && u.max != null && (
                <span className={styles.hpLine}>
                  <HpBar v={single} />
                  <span className={styles.hpText}>{single.down ? 'down' : `${single.current}/${single.max}`}</span>
                </span>
              )}
            </button>
            {group && u.members.map((m) => {
              const v = memberView(state, m, u.max);
              const mcls = [styles.row, styles.member, focus?.unit === u.id && focus.member === m && styles.focus, v.down && styles.down].filter(Boolean).join(' ');
              return (
                <button key={m} type="button" className={mcls} onClick={() => onPick(u, m)}>
                  <span className={styles.ini} aria-hidden="true" />
                  <span className={styles.name}>{nameOf(m)}</span>
                  {v.conditions.length > 0 && <span className={styles.marks}><span className={styles.dot} title="Has a condition" /></span>}
                  {u.max != null && (
                    <span className={styles.hpLine}>
                      <HpBar v={v} />
                      <span className={styles.hpText}>{v.down ? 'down' : `${v.current}/${v.max}`}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
      {waiting.length > 0 && (
        <div className={styles.waiting}>
          <span className={styles.waitTitle}>Not in the fight yet</span>
          {waiting.map((g) => (
            <div key={g.id} className={styles.waitRow}>
              <span className={styles.name}>{g.name}{g.members.length > 1 ? ` x${g.members.length}` : ''}</span>
              <Button size="sm" variant="primary" onClick={() => onJoin(g)}>Join combat</Button>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}
