// =============================================================================
// useStrikes: em quem os monstros acertam (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Dá às rolagens de um monstro os alvos (jogadores, NPCs e outros monstros), compara o ataque com a CA, avisa o jogador ligado na hora e
//   aplica o dano, as condições e as salvaguardas no fim.
//
// FUNÇÕES
//   useStrikes({ play, state, cast, targets }): { strikes, aimAt(member, opts), mark(event, keys, more), sent(event), remark(event), changed(event), rule(strike, outcome), drop(strike),
//     pendingOf(attackKey), actionOf(attackKey), unitOf(member), finish(strike, event, log) }.
//     strikes: os golpes à espera (engine/strikes). aimAt: o campo de alvos do diálogo; `many` para vários, `steps` (os nomes) para um alvo por
//       ataque, `fixed` para já marcados. mark: o evento com os alvos e o resultado contra a CA. sent: o golpe gravado vira cartão, e o jogador
//       ligado é avisado (tell). remark e changed: o mesmo para uma rolagem mudada à mão (engine/rollEdit): a linha contra a CA e o cartão com o número novo, se o golpe ainda não foi aplicado. rule: o mestre trocou o resultado. finish: o turno aplicado, como card do monstro.
//   groupIdOf(member): o grupo de uma chave de membro. hitOf(event): os números de um ataque gravado, para o strikeOutcome.
//
// DECISÕES E ARMADILHAS
//   - O alvo é opcional: sem ele a rolagem é a de sempre, e o "Apply to" do histórico continua.
//   - O atacante fica de fora; ninguém mais é escondido, e os hostis a ele vêm primeiro.
//   - O gasto do turno é do ataque ou do dano, nunca do card aplicado: por isso ele não leva `logged`.
// -----------------------------------------------------------------------------

import { coverBonus, landed } from '../engine/situation';
import { hostileFirst, outcomeLine, strikeOutcome, strikesOf } from '../engine/strikes';
import { creatureSpells } from '../engine/creatureSpells';
import { sideOf } from '../engine/sceneState';
import { sentOf } from '../engine/sessionAct';
import { strikeNews } from '../engine/sessionFeed';
import { useData } from '../data/dataContext';
import { sayStruck, spreadNews } from '../store/sessionStore';
import useStrikeStore, { addStrike, aimLast, closeStrike, openStrike, ruleStrike } from '../store/strikeStore';

const hitOf = ({ rolls, payload }) => ({ total: rolls.total, critical: rolls.isCritical, fumble: rolls.isFumble, near: payload.near, cover: payload.cover });
const groupIdOf = (member) => String(member).replace(/#\d+$/, '');

export default function useStrikes({ play, state, cast, targets }) {
  const { db } = useData();
  const { ids, ruled, closed, last } = useStrikeStore();
  const strikes = strikesOf(play.doc, { ids, ruled, closed });
  const nameOf = (member) => {
    const group = cast.byId.get(groupIdOf(member));
    return group ? cast.memberName(group, member) : member;
  };
  const targetOf = (key) => targets.find((t) => t.key === key);

  /** A ação do bloco, ou da magia, de uma chave "membro|seção:i". */
  const actionOf = (attackKey) => {
    const at = String(attackKey).lastIndexOf('|');
    const [section, index] = attackKey.slice(at + 1).split(':');
    const stats = cast.blockOf(attackKey.slice(0, at), state)?.stats;
    const spells = section.match(/^spell-(\d+)$/);
    return spells ? creatureSpells(stats, db)[spells[1]]?.rows[index]?.action : stats?.[section]?.[index];
  };

  /** Avisa o jogador ligado que foi alvo, e a mesa do golpe. */
  const tell = (act, member, outcome) => {
    const on = act.targets.map(targetOf).filter(Boolean);
    const action = act.key ? actionOf(act.key) : null;
    const types = (action?.damage ?? []).map((d) => d.type).filter(Boolean);
    const reach = action?.attack?.kind ?? null;
    const news = strikeNews({ name: nameOf(member), attack: act.name, targets: on.map((t) => t.name), outcome });
    if (news) spreadNews({ id: `${act.id}|strike`, ...news, own: true });
    for (const t of on) {
      if (t.linked && outcome) sayStruck(t.characterId, { id: act.id, key: member, name: nameOf(member), attack: act.name, total: act.total, ac: t.ac == null ? null : t.ac + coverBonus(act.cover), outcome, types, reach });
    }
  };

  return {
    strikes,
    aimAt: (member, { many = false, steps = null, fixed = null } = {}) => {
      const group = cast.byId.get(groupIdOf(member));
      const list = hostileFirst(targets.filter((t) => t.key !== member), sideOf(state, group))
        .map((t) => ({ ...t, hp: [t.ac != null && `AC ${t.ac}`, t.hp].filter(Boolean).join(', ') }));
      if (!list.length) return null;
      const known = (fixed ?? last[member] ?? []).filter((k) => list.some((t) => t.key === k));
      const picked = many ? known : known.slice(0, 1);
      return { targets: list, single: !many, steps, picked: steps ? steps.map(() => picked[0] ?? null) : picked };
    },
    mark: (event, keys, more = {}) => {
      const at = (keys ?? []).filter(Boolean);
      if (!at.length) return event;
      const on = at.map(targetOf).filter(Boolean);
      const lines = event.kind === 'attack' ? on.map((t) => outcomeLine(t.name, t.ac, strikeOutcome(hitOf(event), t.ac), event.payload.cover)) : [`Against ${on.map((t) => t.name).join(', ')}`];
      const p = event.payload;
      return {
        ...event,
        payload: { ...p, ...more, aims: at, lines: [...(p.lines ?? []), ...lines], targets: on.filter((t) => t.member).map((t) => t.key), players: on.filter((t) => !t.member).map((t) => t.key) },
      };
    },
    sent: (event) => {
      const { aims: at, member, name } = event.payload;
      if (!at?.length) return;
      aimLast(member, at);
      addStrike(event.id);
      if (event.kind === 'attack') tell({ id: event.id, key: event.payload.attackKey, name, total: event.rolls.total, targets: at, cover: event.payload.cover }, member, strikeOutcome(hitOf(event), targetOf(at[0])?.ac));
    },
    remark: (event) => {
      const at = event.payload.aims?.[0];
      if (!at || event.kind !== 'attack') return event;
      const on = targetOf(at);
      const lines = event.payload.lines.map((l) => (!l.startsWith('Against ') ? l : on ? outcomeLine(on.name, on.ac, strikeOutcome(hitOf(event), on.ac), event.payload.cover) : l.replace(/: (hits|misses|critical hit)$/, '')));
      return { ...event, payload: { ...event.payload, lines } };
    },
    changed: (event) => {
      const { aims: at, member, name } = event.payload;
      const over = play.doc.events.some((e) => e.payload?.strike === event.id || e.payload?.of === event.id);
      if (!at?.length || !ids.includes(event.id) || over) return;
      openStrike(event.id);
      if (event.kind === 'attack') tell({ id: event.id, key: event.payload.attackKey, name, total: event.rolls.total, targets: at, cover: event.payload.cover }, member, strikeOutcome(hitOf(event), targetOf(at[0])?.ac));
    },
    rule: ({ act, member }, outcome) => {
      ruleStrike(act.id, landed(outcome, act.near));
      tell(act, member, landed(outcome, act.near));
    },
    drop: ({ act }) => closeStrike(act.id),
    pendingOf: (attackKey) => strikes.find((s) => s.act.kind === 'attack' && s.act.key === attackKey && s.act.ruled !== 'miss') ?? null,
    actionOf,
    unitOf: (member) => {
      const group = cast.byId.get(groupIdOf(member));
      return group && { id: member, name: nameOf(member), art: group.art, side: sideOf(state, group) };
    },
    finish: ({ act, member }, event, log, clock = null) => {
      const { lines, mode, save, targets: hurt, players, concentration } = event.payload;
      const p = { lines, mode, save, targets: hurt, players, concentration };
      const sent = sentOf({ id: member, name: nameOf(member) }, log, clock);
      play.record({ ...event, payload: { ...p, source: member, strike: act.id, ...(sent.length ? { sent, lines: [...p.lines, 'Sent to their sheet'] } : {}) } });
    },
  };
}
