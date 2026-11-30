// =============================================================================
// useSceneActions: o que a cena em jogo faz (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   As ações da cena que a página da cena e a ficha da criatura dividem, sobre o documento de jogo
//   (useScenePlay) e o elenco (useSceneCast): começar o combate (com o painel da iniciativa dos
//   jogadores), passar o turno (o começo do turno automático), encerrar, abrir o painel curto de um
//   jogador, o "Apply to" e o "Roll damage" dos cards do log.
//
// FUNÇÕES
//   useSceneActions({ play, cast }): { order, current, targets, startCombat, nextTurn, endCombat,
//     openPlayer(group), onDamage(attackKey, opts), actionsOf(event) }.
//   splitKey(attackKey): o membro, a seção e o índice de uma chave "membro|seção:i".
//
// DECISÕES E ARMADILHAS
//   - O membro é `<grupo>#<n>`: o grupo sai da chave do membro, nunca de um nome.
//   - Os alvos vivos primeiro; um membro caído não é alvo do "Apply to" nem do "Log what they did".
// -----------------------------------------------------------------------------

import { askApply, askPlayer, askStartCombat } from '../components/adventures/sceneDialogs';
import {
  damageRollEvent, endCombatEvent, hurtEvent, initiativeOrder, memberView, nextTurnEvent, playerInitiativeEvent,
  playerNoteEvent, startCombatEvent,
} from '../engine/sceneState';
import { confirm } from '../components/common/dialog';

/** O membro, a seção e o índice de uma chave de ataque ("m:Ogre|XMM#1|actions:0"). */
export function splitKey(attackKey) {
  const at = String(attackKey ?? '').lastIndexOf('|');
  const member = attackKey.slice(0, at);
  const [section, index] = attackKey.slice(at + 1).split(':');
  return { member, section, index: Number(index), group: member.replace(/#\d+$/, '') };
}

/**
 * As ações da cena em jogo.
 * @param {{ play: object, cast: object }} opts
 */
export default function useSceneActions({ play, cast }) {
  const state = play.state;
  const order = state ? initiativeOrder(state, cast.groups, cast.bonus) : [];
  const current = state?.combat.on ? cast.byId.get(state.combat.turn) ?? null : null;

  const targets = state ? cast.groups.flatMap((g) => {
    if (g.kind === 'player') return [{ key: g.id, name: g.name }];
    return g.members.map((m) => {
      const v = memberView(state, m, g.max);
      return v.down ? null : { ...cast.target(g, m), key: m, hp: g.max ? `${v.current}/${v.max}` : '' };
    }).filter(Boolean);
  }) : [];

  const startCombat = async () => {
    const players = cast.groups.filter((g) => g.kind === 'player');
    const res = await askStartCombat({ players: players.map((p) => ({ id: p.id, name: p.name })) });
    if (!res) return;
    const conditions = Object.fromEntries(cast.groups.filter((g) => g.members.length).map((g) => [g.id, memberView(state, g.members[0], g.max).conditions]));
    play.record(startCombatEvent({ state, groups: cast.groups, bonus: cast.bonus, conditions, players: res.players }));
  };

  const nextTurn = () => play.record(nextTurnEvent({ state, groups: cast.groups, bonus: cast.bonus, statsOf: cast.statsOf, maxOf: cast.maxOf }));

  const endCombat = async () => {
    const ok = await confirm({ title: 'End combat', message: 'End the combat? The initiative of everyone is forgotten; hit points and conditions stay.', confirmLabel: 'End combat' });
    if (ok) play.record(endCombatEvent({ state }));
  };

  const openPlayer = async (group) => {
    const res = await askPlayer({
      name: group.name,
      combat: state.combat.on,
      initiative: state.initiative[group.id] ?? null,
      targets: targets.filter((t) => t.key !== group.id),
    });
    if (!res) return;
    if (res.initiative != null) play.record(playerInitiativeEvent({ group: group.id, name: group.name, value: res.initiative }));
    if (res.log) play.record(playerNoteEvent({ state: play.state, player: group.name, ...res.log }));
  };

  const onDamage = (attackKey, { critical = false } = {}) => {
    const k = splitKey(attackKey);
    const group = cast.byId.get(k.group);
    const action = group?.stats?.[k.section]?.[k.index];
    if (!action?.damage?.length) return;
    play.record(damageRollEvent({
      label: `${cast.memberName(group, k.member)}: ${action.name} damage`,
      damage: action.damage,
      critical,
      payload: { attackKey, member: k.member },
    }));
  };

  const applyTo = async (event) => {
    const res = await askApply({ amount: event.rolls?.total ?? 0, types: event.payload?.types ?? [], targets });
    if (!res) return;
    const creatures = res.targets.filter((t) => t.member);
    const players = res.targets.filter((t) => !t.member).map((t) => t.name);
    const hit = creatures.length ? hurtEvent({ state: play.state, targets: creatures, amount: res.amount, type: res.type, save: res.save }) : null;
    if (hit && players.length) hit.payload.lines.push(`${players.join(', ')}: ${res.amount} damage (on their sheet)`);
    if (hit) hit.payload.lines.push(`From ${event.label}`);
    play.record(hit ?? playerNoteEvent({ state: play.state, player: event.label, what: 'applied', targets: res.targets, amount: res.amount, type: res.type }));
  };

  const actionsOf = (event) => (event.kind === 'damageRoll' && event.rolls?.total > 0 && targets.length ? [{ label: 'Apply to', primary: true, onClick: () => applyTo(event) }] : []);

  return { order, current, targets, startCombat, nextTurn, endCombat, openPlayer, onDamage, actionsOf };
}
