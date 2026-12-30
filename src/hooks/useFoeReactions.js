// =============================================================================
// useFoeReactions: as reações dos monstros, e a magia deles que alguém pode parar
// =============================================================================
// O QUE FAZ
//   Diz quais monstros do combate têm agora uma reação que serve ao que um jogador faz (o ataque que acerta, o dano, a magia), e a usa: o gasto, a CA
//   que sobe, a salvaguarda do Counterspell. E segura a magia de um monstro enquanto um jogador ligado pode interrompê-la.
//
// FUNÇÕES
//   useFoeReactions({ play, state, cast, order, seats, db }): { reactionsOf(member, moment, facts), stoppers(), use(member, reaction, item), stop(casting, stopper),
//     askStop({ member, name, spell, level }) }.
//     reactionsOf: as de um membro (engine/reactionsNow). stoppers(): [{ member, name, reaction }], quem pode parar a magia de um jogador.
//     use: gasta a reação contra um ataque; a que soma à CA muda o cartão. stop: lança a magia que interrompe e pede a salvaguarda à ficha.
//     askStop: 'go', ou o que a janela do mestre decidiu (session/CastWait).
//
// DECISÕES E ARMADILHAS
//   - Só hostis de pé, na ordem do combate e sem uma condição que os segure: o reforço que ainda não entrou não reage.
//   - A distância e a visão o app não sabe: o cartão as lembra, e quem decide é o mestre.
//   - O Shield fica como efeito até a próxima vez do monstro; o Parry vale só para aquele ataque (`act.guard`).
// -----------------------------------------------------------------------------

import { askCastWait } from '../components/adventures/sceneDialogs';
import { creatureSpells } from '../engine/creatureSpells';
import { withRounds } from '../engine/playCombat';
import { sourceModifier } from '../engine/playEffects';
import { fits } from '../engine/reactions';
import { creatureReactions } from '../engine/reactionsNow';
import { castSpellEvent, markEvent, memberView, sideOf, spendEvent } from '../engine/sceneState';
import { newAsk } from '../engine/sessionAsk';
import { isHeld } from '../engine/sessionTable';
import { newSecret } from '../session/room';
import { dropCasting, endCasting, guardAct, tellCasting } from '../store/sessionStore';

const DEFAULT_DC = 10;

export default function useFoeReactions({ play, state, cast, order, seats, db }) {
  const groupOf = (member) => cast.byId.get(member.replace(/#\d+$/, ''));
  const nameOf = (member) => cast.memberName(groupOf(member), member);

  const reactionsOf = (member, moment, facts = {}) => {
    const group = groupOf(member);
    const stats = cast.blockOf(member, state)?.stats;
    if (!state.combat.on || !stats || sideOf(state, group) !== 'foe' || !order.some((u) => u.members.includes(member))) return [];
    const view = memberView(state, member, group.max);
    return creatureReactions({ stats, spells: creatureSpells(stats, db), view, able: !view.down && !isHeld(view.conditions) }).filter((r) => fits(r, moment, facts));
  };

  const castOf = (member, { from }) => castSpellEvent({ state, member, name: nameOf(member), ...from });

  return {
    reactionsOf,
    stoppers: () => cast.groups.filter((g) => g.kind !== 'player').flatMap((g) => g.members.flatMap((member) => {
      const reaction = reactionsOf(member, 'cast').find((r) => r.kind === 'spell');
      return reaction ? [{ member, name: nameOf(member), reaction }] : [];
    })),
    use: (member, reaction, item) => {
      const { section, index } = reaction;
      const name = nameOf(member);
      if (reaction.kind === 'spell') {
        const event = castOf(member, reaction);
        const modifier = sourceModifier(reaction.name);
        const mark = modifier && markEvent({ state, member, name, what: 'effect', mark: reaction.name, on: true, modifier: withRounds(modifier, { combat: state.combat }, 1) });
        play.record(mark ? { ...event, ops: [...event.ops, ...mark.ops] } : event);
        return;
      }
      play.record(spendEvent({ member, name, action: { ...cast.blockOf(member, state).stats[section][index], name: reaction.name }, section, index, reaction: true }));
      if (reaction.guard) guardAct(item, { ...item.act.guard, [member]: reaction.guard });
    },
    stop: (casting, { member, name, reaction }) => {
      const event = castOf(member, reaction);
      const { row, group } = reaction.from;
      const ask = newAsk('save', { ability: 'con', dc: row.action?.save?.dc ?? group.dc ?? DEFAULT_DC, onSave: 'none', counter: casting.id, spell: casting.name, from: name });
      play.record({ ...event, payload: { ...event.payload, sent: [{ to: casting.from, ask }], lines: [...event.payload.lines, `Against ${casting.name}`, 'Sent to their sheet'] } });
      dropCasting('host', casting.id);
    },
    askStop: async ({ member, name, spell, level }) => {
      const players = state.combat.on && level > 0 && sideOf(state, groupOf(member)) === 'foe'
        ? order.filter((u) => u.kind === 'player' && seats[u.characterId]?.state === 'connected' && seats[u.characterId].vitals?.counter && !isHeld(seats[u.characterId].vitals.conditions))
        : [];
      if (!players.length) return 'go';
      const calls = players.map((u) => ({ to: u.characterId, id: newSecret(), name: u.name }));
      tellCasting(calls, { name, key: member, level });
      const done = (await askCastWait({ title: `${name} is casting ${spell}`, calls })) ?? 'go';
      endCasting(calls);
      return done;
    },
  };
}
