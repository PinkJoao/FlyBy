// =============================================================================
// InitiativeList: a lista de iniciativa da página de combate do mestre (DDL-0407)
// =============================================================================
// O QUE FAZ
//   A coluna da esquerda do painel de combate (docs/DM-COMBAT-PANEL-PROPOSAL.md §4), no lugar dos filtros do painel
//   seletor: uma linha por lugar da ordem com a iniciativa, o nome, a CA, a barra de PV com o número, um ponto quando há
//   condição, a concentração e o marcador de ação, ação bônus e reação da rodada (EconomyPips, DDL-0413); um grupo de vários
//   mostra os membros embaixo, recuados, cada um com o PV e o marcador dele.
//   A vez é de um lugar só (DDL-0415: num grupo, o membro que age, `turnMember`), com o fundo de accent e o selo "Turn"; o
//   ator em foco, a borda. No fim, "Not in the fight yet": os grupos fora da ordem com o "Join combat".
//
// FUNÇÕES
//   InitiativeList(props): a lista. `order` (as unidades), `state`, `turn` (a unidade da vez), `turnMember` (o membro dela
//     que age), `focus` ({ unit, member }),
//     `onPick(unit, member)`, `waiting` (os grupos fora da ordem), `onJoin(group)`, `nameOf(member)`, `isDown(unit)`, `tour`,
//     `label` (o nome da navegação: "Initiative list" na gaveta do celular, DDL-0408), `economy` (o turnEconomy do motor).
//   scrollToRow(row): rola só a coluna que rola (a zona da lista, a gaveta) até a linha, sem mexer na página.
//   Marks({ unit, state }): o ponto de condição e "Conc" de uma unidade.
//
// DECISÕES E ARMADILHAS
//   - A lista é a `navigation` "Initiative order", como a faixa (InitiativeStrip): no celular a faixa fica no lugar dela e os
//     dois respondem do mesmo jeito (o teste de interface toca o nome nos dois).
//   - Tocar um membro escolhe a unidade E o membro (a ficha abre nele, `initialMember`); tocar a linha do grupo, a unidade
//     (a página abre o membro da vez, ou o primeiro de pé). A linha do grupo não leva a vez nem o foco: eles são do membro.
//   - O jogador só tem barra e CA ligado numa sessão (DDL-0444): elas vêm do celular dele, e a cena não as guarda. Sem resposta, a
//     linha diz "Away" e fica com os últimos valores.
//   - O retrato (Token, DDL-0450) fica na linha do lugar e ocupa as duas alturas dela; os membros de um grupo não o repetem.
//   - Quem caiu fica riscado e apagado, sem sumir (o Next turn já pula o grupo todo caído).
//   - O marcador fica na linha de quem age sozinho (o jogador, a criatura de um membro) e em cada membro de um grupo, não
//     na linha do grupo: cada membro tem o próprio gasto. Com barra de PV ele vai para o fim da linha do PV (DDL-0415): na
//     primeira linha, com a CA, ele apertava o nome ("Captain Mira of the Silver Watch" em três linhas).
//   - A linha da vez e a do foco mudam de fundo e de borda por transição (o fundo desliza de uma linha à outra no Next
//     turn), e a barra de PV mostra o golpe no lugar (o HpBar comum, DDL-0432); a vez rola para a vista quando a lista passa da altura
//     (scrollToRow, nunca scrollIntoView: ele rolaria a página também, como diz o useActiveInView). Um lugar que muda na
//     ordem (iniciativa nova, um grupo que entra ou se separa) desliza até o lugar novo (useListMotion).
// -----------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import useListMotion from '../../hooks/useListMotion';
import AnimatedNumber from '../common/AnimatedNumber';
import HpBar from '../common/HpBar';
import Button from '../common/Button';
import Tag from '../common/Tag';
import { woundWord } from '../../engine/sessionTable';
import Token from '../common/Token';
import { memberOf, memberView, sideOf } from '../../engine/sceneState';
import { paperMarks } from '../../engine/paper';
import { vitalsView } from '../../engine/session';
import { useSeats } from '../../store/sessionStore';
import EconomyPips from './EconomyPips';
import { usedOf } from './economyOf';
import { reducedMotion } from '../../motion';
import styles from './InitiativeList.module.css';

/** Rola só a coluna que rola até a linha, sem mexer na página. */
function scrollToRow(row) {
  let box = row?.parentElement;
  while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement;
  if (!row || !box || box === document.scrollingElement || box === document.body) return;
  const r = row.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const top = r.top < b.top ? box.scrollTop - (b.top - r.top) - 8 : r.bottom > b.bottom ? box.scrollTop + (r.bottom - b.bottom) + 8 : null;
  if (top != null) box.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
}

/** O ponto de condição e a concentração de uma unidade. */
function Marks({ unit, state, vitals }) {
  const ms = unit.members.map((m) => memberOf(state, m));
  const cond = vitals?.conditions.length > 0 || (unit.kind === 'player' && paperMarks(state, unit).length > 0) || unit.kind !== 'player' && unit.members.some((m) => memberView(state, m, unit.max).conditions.length);
  const conc = ms.some((m) => m.concentration) || !!vitals?.concentration || (unit.kind === 'player' && !!memberOf(state, unit.id).concentration);
  return (
    <span className={styles.marks}>
      {cond && <span className={styles.dot} title="Has a condition" />}
      {conc && <Tag tone="accent" title="Concentrating">Conc</Tag>}
    </span>
  );
}

/**
 * A lista de iniciativa.
 * @param {{ order: object[], state: object, turn: string|null, focus: { unit: string, member: string|null }|null,
 *   onPick: (unit: object, member: string|null) => void, waiting: object[], onJoin: (group: object) => void,
 *   nameOf: (member: string) => string, isDown: (unit: object) => boolean, tour?: string, label?: string, economy?: object }} props
 */
export default function InitiativeList({ order, state, turn, turnMember = null, focus, onPick, waiting, onJoin, nameOf, isDown, tour, label = 'Initiative order', economy = {} }) {
  const ref = useRef(null);
  const seats = useSeats();
  useListMotion(ref);
  useEffect(() => {
    scrollToRow(ref.current?.querySelector('[aria-current="true"]'));
  }, [turn, turnMember]);
  return (
    <nav ref={ref} className={styles.list} aria-label={label} data-tour={tour}>
      {order.map((u) => {
        const seat = u.kind === 'player' ? seats[u.characterId] : null;
        const one = u.kind !== 'player' && u.members.length === 1 && u.max != null ? memberView(state, u.members[0], u.max) : null;
        const single = seat?.vitals ? vitalsView(seat.vitals) : one;
        const ac = u.ac ?? seat?.vitals?.ac;
        const group = u.kind !== 'player' && u.members.length > 1;
        const actor = u.kind === 'player' ? u.id : u.members.length === 1 ? u.members[0] : null;
        const acting = u.id === turn && !group;
        const cls = [
          styles.row,
          acting && styles.turn,
          focus?.unit === u.id && (!group || !focus.member) && styles.focus,
          isDown(u) && styles.down,
        ].filter(Boolean).join(' ');
        return (
          <div key={u.id} data-motion-key={u.id} className={styles.unit}>
            <button type="button" className={cls} onClick={() => onPick(u, null)} aria-current={acting ? 'true' : undefined}>
              <span className={styles.ini}>{state.initiative[u.id] ?? '-'}</span>
              <Token art={u.art} size={34} side={sideOf(state, u)} className={styles.face} wound={single ? woundWord(single) : null} hp={single?.current ?? null} />
              <span className={styles.name}>
                {u.name}{group ? ` x${u.members.length}` : ''}
                {u.kind === 'player' ? <Tag>Player</Tag> : u.kind === 'npc' ? <Tag>NPC</Tag> : null}
                {seat?.state === 'lost' && <Tag title="This player's device is not answering">Away</Tag>}
                {acting && <Tag tone="accent" className="motion-pop">Turn</Tag>}
              </span>
              <Marks unit={u} state={state} vitals={seat?.vitals} />
              {actor && !single && <EconomyPips className={styles.econ} used={usedOf(economy, state, actor)} />}
              {ac != null && <span className={styles.ac}>AC {ac}</span>}
              {single && (
                <span className={styles.hpLine}>
                  <HpBar v={single} className={styles.bar} />
                  <span className={styles.hpText}>{single.down ? 'down' : <><AnimatedNumber value={single.current} />/{single.max}</>}</span>
                  <EconomyPips used={usedOf(economy, state, actor)} />
                </span>
              )}
            </button>
            {group && u.members.map((m) => {
              const v = memberView(state, m, u.max);
              const mine = u.id === turn && turnMember === m;
              const mcls = [styles.row, styles.member, mine && styles.turn, focus?.unit === u.id && focus.member === m && styles.focus, v.down && styles.down].filter(Boolean).join(' ');
              return (
                <button key={m} type="button" className={mcls} onClick={() => onPick(u, m)} aria-current={mine ? 'true' : undefined}>
                  <span className={styles.ini} aria-hidden="true" />
                  <span className={styles.name}>
                    {nameOf(m)}
                    {mine && <Tag tone="accent" className="motion-pop">Turn</Tag>}
                  </span>
                  {v.conditions.length > 0 && <span className={styles.marks}><span className={styles.dot} title="Has a condition" /></span>}
                  {u.max == null && <EconomyPips className={styles.econ} used={usedOf(economy, state, m)} />}
                  {u.max != null && (
                    <span className={styles.hpLine}>
                      <HpBar v={v} className={styles.bar} />
                      <span className={styles.hpText}>{v.down ? 'down' : <><AnimatedNumber value={v.current} />/{v.max}</>}</span>
                      <EconomyPips used={usedOf(economy, state, m)} />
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
