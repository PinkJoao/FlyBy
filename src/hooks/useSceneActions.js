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
//   useSceneActions({ play, cast }): { order, current, turnMember, targets, startCombat, joinCombat(group), leaveCombat(unit), nextTurn, previousTurn,
//     canPreviousTurn (voltar uma vez), endCombat,
//     openPlayer(group), rollTest(opts), rollMultiattack(opts), onDamage(attackKey, opts), concentrationSave(member, dc, quick), nameOf(member),
//     actionsOf(event), rollShow, closeRoll, result (o que o RollResult mostra), effectPick, closeEffectPick(source), split(group, member), rejoin(group, member),
//     pickEffectSource(heading), pickCondition(heading), playerTargets(player), lastDc(player), rollPlayerSaves(targets, ability, dc),
//     previewPlayer(player, log), applyPlayer(player, log), pickSource(heading, currentId, scope), prepOf(entry, level, player),
//     logPlayerAction(player, economy, start, card), applyHeal(player, chosen, card), sendTo, endMark, endCondition, triggerHazard(hazard, quick) } (o turno do
//     jogador), rollRepeatSave(member, label, name), reminders() (fora da vez). Por dentro também:
//     askCheckOf(players) (um teste pedido à mesa), withZone(player, log, event) e catchInZone(zone, member) (as áreas que ficam, engine/zones), concOf(player, src) (de quem é a concentração),
//     effectsOf e previewEffects (os efeitos do turno, com a concentração), followUp(player, log) (a salvaguarda que segue o golpe).
//     Por dentro: pickEffectSource(heading) abre o seletor de efeitos na página; effectModifier(source) o efeito de um causador; recordRoll(event) grava e anima; applyTo(event) é o "Apply to"; pendingChecks(event) os saves de
//     concentração que um card de dano ainda pede.
//   triggerHazard(hazard, quick): uma armadilha disparada: o dano dela pelo diálogo de rolagem (sem crítico;
//     Shift rola direto) e a salvaguarda dita, num card só com o "Apply to"; sem dano, só o card do disparo.
//   sendTo(group, what): o que o mestre faz a um jogador: ligado, vai à ficha dele (engine/sessionAsk); no papel, fica na cena
//     (engine/paper). endCondition(group, name) tira uma condição da ficha; endMark(group, mark), o que a cena guarda dele.
//     Por dentro: toldSave(group, ask), a salvaguarda dita na mesa; concentrateOn(group), a concentração que a cena guarda.
//     dcSaveOf(save, text): a salvaguarda de um dano (`payload.dcSave`), que o "Apply to" pede aos jogadores ligados.
//   recordStrike(at, event, more): grava a rolagem com os alvos, que vira um cartão (useStrikes, no `strikes` do objeto). callSaves(attackKey, make): uma ação que
//     só pede salvaguarda; `make` dá o evento no lugar do gasto comum (a magia).
//   foes: as reações dos monstros (useFoeReactions). castStopped({ member, row, event }): espera quem pode parar a magia de um monstro, e grava a que falhou.
//   splitKey(attackKey): o membro, a seção e o índice de uma chave "membro|seção:i". signed(n): "+3".
//   againstOf(aim, action, { places, senses, spell }): o que a situação do alvo, a distância e o lugar fazem num ataque de monstro (engine/situation e
//     engine/surroundings). bare(name): o nome de uma condição sem o nível.
//   O ambiente: places, os lugares da cena; openPlace(name), a janela de um (o gelo fino quebra ou aguenta ali); passTime(), o tempo que
//     passa; answerTrial(lembrete), o fogo, a falta de ar, o gelo, o vento e a queda. Por dentro: outside() (cada um com o que o ambiente pesa),
//     trialOfPlayer(player, lembrete) (à ficha dele, ou dito à mesa), marksOfPlayer(unit) (as condições, de onde ele estiver),
//     flightOfPlayer(unit) (se voa, e quando perdeu o voo; só de quem está ligado).
//   hurtOf(vitals): se faltam PV a um jogador ligado.
//   hurtPlan(attackKey, { critical, strike }): o que a rolagem de dano põe na janela; damageStep(strike): a conta dela no botão que já rola, ou null.
//   putCondition(who, name): uma condição com o prazo dela, em um ou em vários. Por dentro, o "Also to": alsoOf(key), em quem mais; pickedOf(keys), os
//     marcados; changeHp(list, r), o dano, a cura e os PV temporários de todos num evento só (engine/sceneState, togetherEvent).
//   damagePartsOf(damage): as partes de um dano, para a janela de rolar.
//
// DECISÕES E ARMADILHAS
//   - As rolagens da criatura passam pelo diálogo do jogador: o rollDialog com vantagem, desvantagem, o
//     bônus livre e os dados da mesa; as condições do membro vêm como caixas (memberRollEffects), ligadas, e o mestre
//     pode desligar uma. Shift rola direto (`quick`). O dano só oferece o crítico numa ação com ataque (canCrit). O `rollShow` leva o d20 em destaque ou a bandeja, pelas mesmas regras do
//     play mode (useRollStage); a página desenha os overlays, e a mesa só sabe quando o dado sai.
//   - O teste leva o membro inteiro (`view`): as condições, a exaustão e os efeitos com mecânica viram caixas no diálogo;
//    o dano, os efeitos que somam ao dano. `current` é a UNIDADE da vez (o grupo ou um membro separado);
//     `turnMember` o membro dela que age agora (num grupo, cada membro tem a vez dele).
//   - O card de dano (e o do jogador que aplicou dano) com um membro concentrado ganha "Concentration save",
//     até o membro rolar depois dele ou deixar de se concentrar naquilo.
//   - Uma magia do monstro tem a chave `membro|spell-<grupo>:<i>`: o onDamage a acha no creatureSpells (com o
//     db), e o card do Cast de uma magia de dano sem ataque ganha "Roll damage".
//   - O painel do jogador (openPlayer) é a iniciativa e os botões do turno: o gasto escolhido abre a mesma
//     janela por etapas do cartão do jogador da página de combate (logPlayerAction), que recebe o próprio objeto de ações (`api`).
//   - O efeito do "Log what they did" vira o modificador do jogo pelo mesmo caminho do "Add effect" da ficha
//     (effectModifier: o curado da magia, ou o efeito próprio preenchido com o nome e as rodadas).
//   - Um Multiattack sem alvo abre um cartão com os golpes (`volley`), cada um com o dano, e volta depois de cada dano (volleyDamage);
//     o "Apply to" diz num aviso quem perdeu quanto, onde o histórico não está à vista.
//   - O Multiattack: rollMultiattack pergunta a forma quando há mais de uma (o `ask` com a escolha), abre
//     o diálogo de rolagem uma vez (a nota diz os ataques, o bônus de cada um quando mudam e o que se usa à mão) e grava
//     um card por ataque (multiattackEvents). Com um ataque só, o d20 anima como sempre; com vários, os cards bastam.
//   - A salvaguarda do "Log what they did": a janela devolve `save`; o bônus do bloco de cada monstro ou NPC
//     alvo vem do saveBonusOf e o rollPlayerSaves rola a de cada um.
//   - Reforços e troca de fase: o começo do combate deixa de fora os grupos marcados "Not yet" (`waiting`); um
//     grupo fora da ordem entra com joinCombat (rola, diz um número ou toma a iniciativa de outra unidade, e com
//     "Takes the place" a outra sai, a vez inclusive); leaveCombat tira uma unidade da ordem (pergunta antes).
//   - O turno do jogador (a janela por etapas): os alvos levam a CA que vale agora (memberEffective) e o PV;
//     rollPlayerSaves rola a de cada um (playerSaves, o bônus do bloco e a cobertura na de DES) e, para quem falha com
//     Legendary Resistance sobrando, pergunta (o `ask`) se usa: sim marca `lrKey`, que o evento gasta. previewPlayer
//     monta o evento sem gravar (as linhas são a prévia); applyPlayer acha o modificador de cada efeito escolhido
//     (effectModifier, como o "Add effect" da ficha) e grava. O seletor da página (`effectPick`) serve aos efeitos e às
//     condições e às fontes (`kind`). Com a fonte, uma concentração ou uma salvaguarda que se repete põe as
//     condições DENTRO de um efeito com o nome da fonte (`conditions`, `concentrationOf`, as notas da repetição e da etapa):
//     o fim da concentração do jogador tira os dois. Sem condição nem nota, o efeito próprio da magia basta (o Hex). "O alvo escolhe" rola o atributo de bônus maior de cada monstro.
//   - Reações: o rollTest com `reaction` (o membro) grava o gasto junto da rolagem; o turno do jogador fora da vez
//     vai com `reaction` (o botão Reaction da janela por etapas). Os lembretes (reminders) são o offTurnReminders do motor sobre o
//     documento da cena; a salvaguarda que se repete rola direto, com o bônus do bloco, como as do turno do jogador.
//   - O que chega da ficha de um jogador ligado (`card`, engine/sessionAct) vai no evento (`payload.item`): desfazer devolve o cartão.
//   - A janela por etapas do jogador: logPlayerAction(player, economy) abre o PlayerActionPanel com o gasto do turno
//     (Action, Bonus action, Free action, Reaction); como o painel do jogador, ele fecha para o seletor da página ({ pick,
//     scope, draft }) e volta com o rascunho; uma fonte escolhida entra por withPicked (a do glossário e Custom perguntam o
//     jeito). O gasto vai no `economy` do evento, que o rótulo diz.
//   - Os golpes dos monstros: o alvo escolhido na rolagem, o cartão e o Apply são do useStrikes; rolar o dano de uma ação com recarga a gasta.
//   - O membro é `<grupo>#<n>`: o grupo sai da chave do membro, nunca de um nome.
//   - startCombat resolve `true` quando o combate começou (a cena então abre a página de combate).
//   - Os alvos vivos primeiro; um membro caído não é alvo do "Apply to" nem do "Log what they did".
// -----------------------------------------------------------------------------

import { abilityName } from '../engine/abilityNames';
import { useState } from 'react';
import { askApply, askFall, askPassTime, askPlayer, askPlayerAction, askSave, askStartCombat, askTableCheck, askTargets, showCombatSummary, showPassed } from '../components/adventures/sceneDialogs';
import {
  concentrationSaveEvent, damageRollEvent, endCombatEvent, healEvent, hurtEvent, initiativeOrder, joinCombatEvent, leaveCombatEvent, memberRollEffects, memberView, nextTurnEvent, previousTurnEvent,
  multiattackEvents, playerInitiativeEvent, playerNoteEvent, rejoinEvent, saveBonusOf, splitEvent, startCombatEvent, testEvent,
  turnMemberOf, turnSlotIndex, turnSlots,
  memberOf, placesOf, TELL,
  lastPlayerDc, memberEffective, playerResultEvent, playerSaves, offTurnReminders, reactionOp, repeatSaveEvent, combatSummary,
  clockOf, concentrationEvent, hazardTriggerEvent, joinEvents, joinTargets, togetherEvent, tableCheckEvent, markEvent, sideOf, spendEvent,
} from '../engine/sceneState';
import { conditionalDamage, parseAction } from '../engine/creature';
import { cleanName } from '../engine/creaturePatch';
import { canEditRoll, editedRoll, shownTotal } from '../engine/rollEdit';
import { mustAsk } from '../engine/rollAsk';
import { rollLabel } from '../engine/rollText';
import { targetEffectsOf } from '../engine/targetEffects';
import sourceEntity, { sourceOf } from '../selector/entities/source';
import { useData } from '../data/dataContext';
import { rollFormula } from '../engine/dice';
import { zoneOp } from '../engine/zones';
import { actionDraft, emptyDraft, logOf, withSource } from '../components/adventures/composerDraft';
import { withPicked } from '../components/adventures/composerDraft';
import { attackSteps } from '../engine/multiattack';
import { conditionId, makeModifier, sourceModifier, spellEffectChoice } from '../engine/playEffects';
import { roundsOf, withRounds } from '../engine/playCombat';
import { askHeal, askHp, askHurt, askModifier, askRollChange, askUntil } from '../components/play/playDialogs';
import { vitalsView } from '../engine/session';
import { untilFor } from '../engine/until';
import { draftOf, hitOfAct, healActEvent, resultText, sentOf, splitLog } from '../engine/sessionAct';
import { stoppedCast } from '../engine/counter';
import { askNoteEvent, askText, newAsk } from '../engine/sessionAsk';
import { isObject } from '../engine/objects';
import { paperEvent } from '../engine/paper';
import { ask, confirm } from '../components/common/dialog';
import { notify } from '../components/common/notify';
import { pageTop } from '../components/common/pageTop';
import { WIDE_QUERY } from '../breakpoints';
import { ABILITY_NAME } from '../engine/playChecks';
import { dimmed, rollEdges } from '../engine/surroundings';
import { burnEvent, burnRoll, chokeEvent, fallEvent, fallRoll, iceBreaksEvent, iceEvent, iceHoldsEvent, landEvent, passTimeEvent } from '../engine/trials';
import { showPlace } from '../components/common/placeDialog';
import useRollDesk from './useRollDesk';
import useFoeReactions from './useFoeReactions';
import useStrikes from './useStrikes';
import { guardsOf, landed, rangeEdges, targetEdges } from '../engine/situation';
import { sureDamage, traitEdges } from '../engine/strikes';
import useSettingsStore from '../store/settingsStore';
import useSessionStore, { callInitiative, sayResult, setCall, takeAct, useSeats } from '../store/sessionStore';
import { CUSTOM_SOURCE_ID } from '../selector/entities/source';
import { settled } from './usePageTravel';

const signed = (n) => (n >= 0 ? `+${n}` : String(n));
const PART_TITLE = { attack: 'Attack', save: 'Save bonus', check: 'Modifier', initiative: 'Initiative bonus' };

/** O membro, a seção e o índice de uma chave de ataque ("m:Ogre|XMM#1|actions:0"). */
export function splitKey(attackKey) {
  const at = String(attackKey ?? '').lastIndexOf('|');
  const member = attackKey.slice(0, at);
  const [section, index] = attackKey.slice(at + 1).split(':');
  return { member, section, index: Number(index), group: member.replace(/#\d+$/, '') };
}

/** O nome de uma condição sem o nível. */
const bare = (name) => name.replace(/ \d+$/, '');

/** Faltam PV a um jogador ligado? null sem saber. */
const hurtOf = (vitals) => (vitals ? vitals.hp < vitals.max : null);

/** O que a situação do alvo, a distância e o lugar fazem num ataque de monstro. */
const againstOf = (aim, action, { places, senses, spell = false }) => {
  const melee = /melee/.test(action?.attack?.kind ?? 'melee');
  return [...rollEdges({ places, senses, roll: { kind: 'attack', ranged: !melee && !spell }, targets: aim?.targets }), ...targetEdges(aim?.targets, { melee }), ...(melee ? [] : rangeEdges({ range: 'ranged', distance: JSON.stringify(action?.text ?? '').match(/range (\d+\/\d+) ft/)?.[1] }))];
};

/** As partes de um dano, para a janela de rolar. */
const damagePartsOf = (damage) => damage.map((d) => ({ label: d.type ? `${d.type[0].toUpperCase()}${d.type.slice(1)}` : 'Damage', formula: d.formula }));

/** A salvaguarda que acompanha um dano, para pedir aos jogadores ligados: { dcSave } ou nada. */
function dcSaveOf(save, text) {
  if (!save?.dc || !save.ability) return {};
  return { dcSave: { ability: save.ability.slice(0, 3).toLowerCase(), dc: save.dc, onSave: /half/i.test(text) ? 'half' : 'none' } };
}

/**
 * As ações da cena em jogo.
 * @param {{ play: object, cast: object }} opts
 */
export default function useSceneActions({ play, cast }) {
  const state = play.state;
  const seats = useSeats();
  const { db } = useData();
  const physicalDice = useSettingsStore((x) => x.physicalDice);
  const desk = useRollDesk({
    undo: play.undo,
    redo: play.redo,
    steps: (event) => (event.kind === 'damageRoll' && (!!event.payload.aims?.length || nextSteps(event).length > 0)),
    tell: (event) => event.rolls && notify(`${event.label}: ${shownTotal(event) ?? 'rolled'}`),
  });
  const [volley, setVolley] = useState(null);
  const [effectPick, setEffectPick] = useState(null);
  const order = state ? initiativeOrder(state, cast.groups, cast.bonus) : [];
  const current = state?.combat.on ? order.find((u) => u.id === state.combat.turn) ?? null : null;
  const turnMember = current ? turnMemberOf(state, current, cast.maxOf) : null;
  const clock = clockOf(state, order, cast.maxOf);

  const places = placesOf(state);

  const targets = state ? cast.groups.flatMap((g) => {
    if (g.kind === 'player') return [{ key: g.id, name: g.name, linked: !!seats[g.characterId], characterId: g.characterId, art: g.art, side: 'ally', ac: seats[g.characterId]?.vitals?.ac ?? null, hurt: hurtOf(seats[g.characterId]?.vitals), conditions: seats[g.characterId]?.vitals?.conditions ?? memberView(state, g.id, 0).conditions, guards: seats[g.characterId]?.vitals?.guards ?? [], senses: seats[g.characterId]?.vitals?.body?.senses ?? null }];
    return g.members.map((m) => {
      const v = memberView(state, m, g.max);
      const now = cast.blockOf(m, state);
      return v.down ? null : { ...cast.target(now, m), key: m, hp: g.max ? `${v.current}/${v.max}` : '', hurt: g.max ? v.current < v.max : null, art: g.art, side: sideOf(state, g), ac: (now.stats ? memberEffective(now.stats, v).ac : null) ?? now.ac ?? null, conditions: v.conditions, guards: guardsOf(v.modifiers), senses: now.stats?.senses ?? null };
    }).filter(Boolean);
  }) : [];

  const strikes = useStrikes({ play, state, cast, targets });
  const foes = useFoeReactions({ play, state, cast, order, seats, db });

  const startCombat = async () => {
    const players = cast.groups.filter((g) => g.kind === 'player');
    const linked = players.filter((p) => seats[p.characterId]);
    const creatures = cast.groups.filter((g) => g.kind !== 'player' && g.members.length && !g.owner && !isObject(g.stats));
    const still = cast.groups.filter((g) => isObject(g.stats)).map((g) => g.id);
    callInitiative(linked.map((p) => p.characterId));
    const res = await askStartCombat({ players: players.map((p) => ({ id: p.id, name: p.name, characterId: linked.includes(p) ? p.characterId : null })), creatures: creatures.map((g) => ({ id: g.id, name: g.name })) });
    callInitiative(res ? linked.filter((p) => res.players[p.id] == null).map((p) => p.characterId) : []);
    if (!res) return false;
    const marks = Object.fromEntries(cast.groups.filter((g) => g.members.length).map((g) => [g.id, memberView(state, g.members[0], g.max)]));
    play.record(startCombatEvent({ state, groups: cast.groups, bonus: cast.bonus, marks, players: res.players, waiting: [...(res.waiting ?? []), ...still], surprised: res.surprised ?? [] }));
    return true;
  };

  /** Um grupo que não está na ordem entra no combate: rola, diz um número ou toma a iniciativa (e o lugar) de outro. */
  const joinCombat = async (group) => {
    const linked = !!seats[group.characterId];
    const r = await ask({
      title: `${group.name} joins the combat`,
      message: 'Ties go to the higher initiative bonus, then to the order of the cast.',
      fields: [
        {
          type: 'select',
          name: 'how',
          label: 'Initiative',
          default: linked ? 'ask' : 'roll',
          options: [...(linked ? [{ label: 'Ask them to roll on their device', value: 'ask' }] : []), { label: group.kind === 'player' ? 'Roll a d20' : 'Roll', value: 'roll' }, ...order.map((u) => ({ label: `As ${u.name} (${state.initiative[u.id]})`, value: `same:${u.id}` }))],
        },
        { type: 'text', name: 'value', label: 'Or the number they rolled (optional)', placeholder: 'e.g. 14' },
        { type: 'checkbox', name: 'replaces', label: 'Takes the place of that one, which leaves the combat (a new phase)', default: false },
      ],
      actions: [{ label: 'Cancel', value: false }, { label: 'Join', value: true, tone: 'primary' }],
    });
    if (!r?.action) return;
    if (r.values.how === 'ask' && !String(r.values.value ?? '').trim()) {
      setCall(group.characterId, 'asked');
      return;
    }
    const sameAs = String(r.values.how).startsWith('same:') ? order.find((u) => u.id === r.values.how.slice(5)) ?? null : null;
    const view = group.kind === 'player' || !group.members.length ? {} : memberView(state, group.members[0], group.max);
    recordRoll(joinCombatEvent({ state, group, bonus: cast.bonus[group.id] ?? 0, view, value: sameAs ? null : r.values.value, sameAs, replaces: !!(sameAs && r.values.replaces) }));
  };

  /** Uma unidade da ordem sai do combate (pergunta antes). */
  const leaveCombat = async (unit) => {
    const ok = await confirm({ title: 'Leave combat', message: `Take ${unit.name} out of the initiative order? Hit points and conditions stay.`, confirmLabel: 'Leave combat' });
    if (ok) play.record(leaveCombatEvent({ state, unit, groups: cast.groups, bonus: cast.bonus }));
  };

  const nextTurn = () => play.record(nextTurnEvent({ state, groups: cast.groups, bonus: cast.bonus, statsOf: cast.statsOf, maxOf: cast.maxOf }));
  /** Volta uma vez na ordem (nada na rodada 1 do primeiro). */
  const previousTurn = () => {
    const e = previousTurnEvent({ state, groups: cast.groups, bonus: cast.bonus, maxOf: cast.maxOf });
    if (e) play.record(e);
  };
  const canPreviousTurn = !!state?.combat.on && !(state.combat.round <= 1 && turnSlotIndex(state, turnSlots(state, order, cast.maxOf), cast.maxOf) <= 0);

  const endCombat = async ({ treasure = true } = {}) => {
    const due = [...new Set((useSessionStore.getState().host?.saves ?? []).map((s) => cast.groups.find((g) => g.characterId === s.to)?.name).filter(Boolean))];
    const late = due.length ? ` ${due.join(', ')} did not roll a save you asked for: it is dropped.` : '';
    const ok = await confirm({ title: 'End combat', message: `End the combat? The initiative of everyone is forgotten; hit points and conditions stay.${late}`, confirmLabel: 'End combat' });
    if (!ok) return null;
    callInitiative([]);
    const summary = combatSummary({ doc: play.doc, state, groups: cast.groups });
    play.record(endCombatEvent({ state, groups: cast.groups, summary }));
    await settled();
    return showCombatSummary(summary, { treasure });
  };

  /** O seletor de efeitos na página (SceneOverlays); resolve com o causador escolhido, ou null. */
  const pickEffectSource = (heading) => new Promise((resolve) => setEffectPick({ heading, resolve, kind: 'effect' }));
  /** O seletor de condições na página; resolve com o nome escolhido, ou null. */
  const pickCondition = (heading) => new Promise((resolve) => setEffectPick({ heading, resolve, kind: 'condition' }));
  /** O seletor de fontes na página (o turno do jogador); marca a atual (Custom sem fonte). */
  const pickSource = (heading, currentId = CUSTOM_SOURCE_ID, scope = null) => new Promise((resolve) => setEffectPick({ heading, resolve, kind: 'source', currentId, scope }));
  const closeEffectPick = (source) => {
    effectPick?.resolve(source);
    setEffectPick(null);
  };

  const openPlayer = async (group) => {
    const res = await askPlayer({ name: group.name, player: group, combat: state.combat.on, initiative: state.initiative[group.id] ?? null, linked: !!seats[group.characterId] });
    if (!res) return;
    if (res.initiative != null) play.record(playerInitiativeEvent({ group: group.id, name: group.name, value: res.initiative }));
    if (res.economy) await logPlayerAction(group, res.economy);
    if (res.send) await sendTo(group, res.send);
  };

  /** Um teste pedido a estes jogadores, com os totais no histórico. */
  const askCheckOf = async (list) => {
    const r = await askTableCheck({ players: list, vitalsOf: (p) => dimmed(seats[p.characterId]?.vitals, places) });
    const event = r && tableCheckEvent(r);
    return event ? play.record(event) : null;
  };

  /** O que acontece a um jogador, pela ficha dele ou só na cena: 'damage', 'heal', 'condition', 'effect', 'save' ou 'check'. */
  const sendTo = async (group, what, { ability, also = [] } = {}) => {
    const linked = !!seats[group.characterId];
    const seat = seats[group.characterId]?.vitals;
    const vitals = seat ? vitalsView(seat) : null;
    let ask;
    if (what === 'check') return askCheckOf([group]);
    if (what === 'damage' || what === 'heal') {
      const more = { vitals, also: alsoOf(group.id), alsoAt: also };
      const r = what === 'damage' ? await askHurt({ title: `Damage to ${group.name}`, defenses: {}, ...more }) : await askHeal({ title: `Heal ${group.name}`, ...more });
      return r ? changeHp([{ key: group.id, group }, ...pickedOf(r.also)], { kind: 'hurt', ...r }) : null;
    }
    if (what === 'condition') {
      const name = await pickCondition(`A condition for ${group.name}`);
      if (name && conditionId(name) === 'concentration') return concentrateOn(group);
      return name ? putCondition({ key: group.id, name: group.name, group }, name) : null;
    }
    if (what === 'save') {
      const r = await askSave({ name: group.name, linked, ability });
      ask = r && newAsk('save', r);
    } else {
      const source = await pickEffectSource(`An effect for ${group.name}`);
      const modifier = source ? await effectModifier(source) : null;
      ask = modifier && newAsk('effect', { modifier, ...(source.categoryLabel === 'Spell' ? { spell: source.name } : {}) });
    }
    return ask ? sendAsk(group, ask) : null;
  };
  /** Manda um pedido à ficha dele, ou o anota na cena de quem está no papel. */
  const sendAsk = async (group, ask) => {
    const saved = ask.what === 'save' && !seats[group.characterId] ? await toldSave(group, ask) : null;
    return saved === undefined ? null : play.record(askEvent(group, ask, saved));
  };
  const askEvent = (group, ask, saved = null) => (seats[group.characterId] ? askNoteEvent({ player: group, asks: [ask] }) : paperEvent({ state, player: group, ask, saved }));

  /** Quem mais está na cena, para levar a mesma coisa: os do mesmo grupo e do mesmo lado antes. */
  const alsoOf = (key) => {
    const own = cast.groups.find((g) => g.id === key || g.members?.includes(key));
    const side = own ? (own.kind === 'player' ? 'ally' : sideOf(state, own)) : null;
    const near = (t) => (own?.members?.includes(t.key) ? 0 : t.side === side ? 1 : 2);
    return targets.filter((t) => t.key !== key).sort((a, b) => near(a) - near(b));
  };
  const pickedOf = (keys = []) => targets.filter((t) => keys.includes(t.key)).map((t) => (t.member ? t : { ...t, group: cast.groups.find((g) => g.id === t.key) }));

  /** O mesmo dano ou a mesma cura a cada um da lista, num cartão só. */
  const changeHp = (list, r) => {
    const hurt = r.kind === 'hurt';
    const foes = list.filter((t) => t.member);
    const ofFoes = !foes.length ? [] : hurt
      ? [hurtEvent({ state, targets: foes, amount: r.amount, type: r.type, save: r.save, affectMax: r.affectMax, fell: r.fell ?? 0, mercy: !!r.mercy })]
      : foes.map((t) => healEvent({ state, member: t.member, name: t.name, max: t.max, kind: r.kind, amount: r.amount, replace: r.replace }));
    const asked = hurt ? newAsk('damage', { amount: r.amount, type: r.type, save: r.save, max: r.affectMax, ...(r.fell ? { fell: r.fell } : {}) }) : newAsk(r.kind, { amount: r.amount });
    const ofPlayers = list.filter((t) => !t.member).map((t) => askEvent(t.group, { ...asked, id: newAsk('damage', {}).id }));
    return play.record(togetherEvent([...ofFoes, ...ofPlayers], `${hurt ? 'Damage to' : r.kind === 'temp' ? 'Temporary hit points for' : r.kind === 'max' ? 'Hit point maximum of' : 'Healing for'} ${list.length} creatures`));
  };

  /** Uma condição em alguém, com o prazo dela num combate, e em quem mais o mestre marcar; `mark`: como ela se grava num monstro. */
  const putCondition = async (who, name) => {
    const time = await askUntil({ name, target: who, source: turnMember ? { key: turnMember, name: nameOf(turnMember) } : null, clock, also: alsoOf(who.key) });
    if (!time) return null;
    const list = [who, ...pickedOf(time.also)];
    return play.record(togetherEvent(list.map((t) => {
      const until = untilFor(time.until, who, t, clock);
      return t.group ? askEvent(t.group, newAsk('condition', { condition: conditionId(name), level: 1, ...(until ? { until } : {}) })) : markEvent({ state, member: t.member, name: t.name, what: 'condition', mark: name, on: true, until });
    }), `${name} on ${list.length} creatures`));
  };
  /** Os PV de quem quer que seja, pela mesma janela: um número num toque, ou o Hurt e o Heal inteiros. */
  const openHp = async (group, member = null, { top = false } = {}) => {
    const player = group.kind === 'player';
    const vitals = player ? seats[group.characterId]?.vitals ?? null : null;
    const view = player ? null : memberView(state, member, group.max);
    const stats = player ? null : cast.blockOf(member, state)?.stats;
    const eff = stats ? memberEffective(stats, view) : null;
    const hp = player ? (vitals ? vitalsView(vitals) : null) : view;
    const conc = player ? vitals?.concentration : view.concentration?.name;
    const status = [...(conc ? [`concentration on ${conc}`] : []), ...(view?.exhaustion ? ['Exhaustion'] : []), ...((player ? vitals : view)?.conditions ?? [])];
    const r = await askHp({ vitals: hp, defenses: eff?.defenses, dice: false, status, ac: player ? vitals?.ac ?? null : eff?.ac ?? stats?.ac?.value ?? null, top, also: alsoOf(player ? group.id : member) });
    if (!r) return null;
    if (r.open === 'top') return pageTop();
    if (player) return r.open ? sendTo(group, r.open === 'hurt' ? 'damage' : 'heal', { also: r.also }) : changeHp([{ key: group.id, group }, ...pickedOf(r.also)], r);
    const who = nameOf(member);
    const target = { member, name: who, max: group.max, defenses: group.defenses };
    const more = { also: alsoOf(member), alsoAt: r.also };
    const res = !r.open ? r : r.open === 'hurt'
      ? await askHurt({ title: `Hurt ${who}`, vitals: view, defenses: eff?.defenses, mercy: true, ...more })
      : await askHeal({ title: `Heal ${who}`, vitals: view, maxNote: 'Raises the maximum for this scene.', ...more });
    if (!res) return null;
    return changeHp([target, ...pickedOf(res.also)], { kind: 'hurt', ...res });
  };
  /** O que a mesa disse da salvaguarda de quem não está ligado; undefined se o mestre desistir. */
  const toldSave = async (group, a) => {
    const harm = a.amount ? `${a.amount}${a.type ? ` ${a.type}` : ''} damage on a failure, ${a.onSave === 'none' ? 'none' : 'half'} on a success. ` : '';
    const r = await ask({ title: `${group.name}: ${askText(a)}`, message: `${harm}They roll it at the table. How did it go?`, actions: [{ label: 'Failed', value: 'failed' }, { label: 'Saved', value: 'saved', tone: 'primary' }] });
    return ['failed', 'saved'].includes(r) ? r === 'saved' : undefined;
  };
  /** A concentração de um jogador, que a cena guarda. */
  const concentrateOn = async (group) => {
    const r = await ask({ title: `${group.name} concentrates`, fields: [{ type: 'text', name: 'spell', label: 'On what?', placeholder: 'e.g. Bless' }], actions: [{ label: 'Cancel', value: false }, { label: 'Start', value: true, tone: 'primary' }] });
    const spell = r?.action && String(r.values.spell ?? '').trim();
    return spell ? play.record(concentrationEvent({ state, member: group.id, name: group.name, spell })) : null;
  };
  /** Tira uma marca que a cena guarda de um jogador, e uma condição da ficha de quem está ligado. */
  const endMark = (group, { what, name }) => play.record(markEvent({ state, member: group.id, name: group.name, what, mark: name, on: false }));
  const endCondition = (group, name) => play.record(askNoteEvent({ player: group, asks: [newAsk('condition', { condition: conditionId(name.replace(/ \d+$/, '')), level: 0 })] }));

  /** O modificador de um causador de efeito: o curado da magia, ou o efeito próprio preenchido (null se o mestre desistir). */
  const effectModifier = async (source) => {
    const combat = state.combat.on ? state.combat : null;
    const rounds = source.kind === 'entity' ? roundsOf(source.duration) : null;
    const curated = source.categoryLabel === 'Spell' && !spellEffectChoice({ name: source.name }) ? sourceModifier(source.name) : null;
    const modifier = curated ?? await askModifier({ rollData: {}, inCombat: !!combat, initialLabel: source.name, initialRounds: rounds });
    return modifier ? withRounds(modifier, { combat }, curated ? rounds : modifier.rounds) : null;
  };

  /** Grava uma rolagem e mostra o dado e o resultado, como o play mode do jogador. */
  const recordRoll = (event, opts) => {
    if (event.kind !== 'damageRoll') setVolley(null);
    desk.show(event, opts);
    play.record(event);
    return event;
  };

  /**
   * Pergunta (ou não: o atalho, "Roll at once"), rola e grava; o "Adjust" passa pelo mesmo `write`.
   * @param {{ dialog: object, effects?: object[], aim?: object|null, quick?: boolean }} opts
   * @param {(options: object, how: object) => object} write grava com as opções e devolve o evento
   */
  const rollWith = async ({ dialog, effects = [], aim = null, quick = false }, write) => {
    const options = await desk.choose({ dialog, effects, aim, quick });
    if (!options) return;
    const again = async (chosen) => {
      const event = write(chosen, { still: chosen.tape.replay && !chosen.tape.fresh });
      if (!event.payload?.aims?.length) desk.keep(event, { dialog, effects, aim, options: chosen, again });
      return event;
    };
    await again(options);
  };

  /** Grava uma rolagem com os alvos dela, que vira um cartão (useStrikes). */
  const recordStrike = (at, event, more, how) => {
    const marked = strikes.mark(event, at, more);
    recordRoll(marked, how);
    strikes.sent(marked);
    return marked;
  };

  /**
   * Um teste de d20 de um membro, pelo diálogo de rolagem do jogador (Shift rola direto).
   * @param {{ title: string, label: string, kind: 'attack'|'check'|'save'|'initiative', bonus: number, ability?: string, view?: object, payload?: object, quick?: boolean }} opts
   */
  const rollTest = async ({ title, label, kind, bonus, ability, skill = null, view = {}, payload = {}, quick = false, reaction = null, spend = [], also = (event) => event }) => {
    const marks = { exhaustion: view.exhaustion ?? 0, modifiers: view.modifiers ?? [] };
    const edges = kind === 'attack' && payload.member ? traitEdges(groupOf(payload.member)?.stats, view) : [];
    const effects = [...memberRollEffects(view.conditions ?? [], { kind, ability }, marks), ...edges];
    const aim = kind === 'attack' && payload.attackKey ? strikes.aimAt(payload.member) : null;
    const { senses } = groupOf(payload.member)?.stats ?? {};
    if (kind === 'attack') effects.push(...againstOf(aim, strikes.actionOf(payload.attackKey), { places, senses, spell: /\|spell-/.test(payload.attackKey ?? '') }));
    else if (payload.member) effects.push(...rollEdges({ places, senses, roll: { kind, skill } }));
    const name = reaction && !/opportunity attack/i.test(label) ? `${label} (reaction)` : label;
    await rollWith(
      { dialog: { title, kind: 'd20', cover: kind === 'attack' ? 'attack' : null, parts: [{ label: PART_TITLE[kind] ?? 'Modifier', formula: bonus }], rollData: {} }, effects, aim, quick },
      (options, how) => recordStrike(options.at, also(testEvent({ label: name, bonus, kind, ability, conditions: view.conditions ?? [], ...marks, options, payload, ops: [...(reaction ? [reactionOp(reaction)] : []), ...spend] })), {}, how),
    );
  };

  /**
   * Os ataques de uma forma do Multiattack de um membro: um diálogo de rolagem para todos (Shift rola direto), um card
   * por ataque. Com mais de uma forma, pergunta qual antes.
   * @param {{ member: string, name: string, stats: object, plan: object, view?: object, quick?: boolean }} opts
   */
  const rollMultiattack = async ({ member, name, stats, plan, view = {}, quick = false }) => {
    let option = plan.options[0];
    if (plan.options.length > 1) {
      const r = await ask({
        title: `${name}: Multiattack`,
        message: 'Which attacks?',
        fields: [{ type: 'select', name: 'option', label: 'Attacks', default: '0', options: plan.options.map((o, i) => ({ label: o.label, value: String(i) })) }],
        actions: [{ label: 'Cancel', value: false }, { label: 'Next', value: true, tone: 'primary' }],
      });
      if (!r?.action) return;
      option = plan.options[Number(r.values.option)] ?? option;
    }
    const marks = { exhaustion: view.exhaustion ?? 0, modifiers: view.modifiers ?? [] };
    const effects = [...memberRollEffects(view.conditions ?? [], { kind: 'attack' }, marks), ...traitEdges(stats, view)];
    const steps = attackSteps(option);
    const aim = strikes.aimAt(member, { steps: steps.map((x) => (x.of > 1 ? `${x.name} (${x.n} of ${x.of})` : x.name)) });
    effects.push(...againstOf(aim, stats.actions[steps[0]?.index], { places, senses: stats.senses }));
    const bonuses = [...new Set(steps.map((s) => stats.actions[s.index].attack?.bonus ?? 0))];
    const options = await desk.choose({
      dialog: {
        title: `${name}: Multiattack`,
        kind: 'd20',
        cover: 'attack',
        parts: [{ label: 'Attack', formula: bonuses[0] }],
        rollData: {},
        note: `${option.label}${bonuses.length > 1 ? ` (${option.steps.map((s) => `${s.name} ${signed(stats.actions[s.index].attack?.bonus ?? 0)}`).join(', ')})` : ''}${option.uses.length ? `. Also ${option.uses.join(' and ')}, by hand.` : ''}`,
      },
      effects,
      aim,
      quick,
    });
    if (!options) return;
    const events = multiattackEvents({ member, name, stats, option, conditions: view.conditions ?? [], ...marks, effects, options });
    const rolled = events.map((e, i) => {
      const marked = strikes.mark(e, [options.at?.[i]], { member });
      if (events.length === 1) recordRoll(marked);
      else play.record(marked);
      strikes.sent(marked);
      return marked;
    });
    if (rolled.length > 1 && !rolled.some((e) => e.payload?.aims?.length)) setVolley({ label: `${name}: Multiattack`, events: rolled, done: [], open: true });
  };

  /** O que a rolagem de dano de uma ação põe na janela, ou null se ela não dá dano. */
  const hurtPlan = (attackKey, { critical: crit = false, strike = null } = {}) => {
    const k = splitKey(attackKey);
    const group = groupOf(k.member);
    const action = strikes.actionOf(attackKey);
    const hit = strike ?? strikes.pendingOf(attackKey);
    if (!action?.damage?.length) return null;
    const name = `${cast.memberName(group, k.member)}: ${cleanName(action.name)} damage`;
    const ruled = hit?.act.ruled;
    const critical = ['crit', 'hit'].includes(ruled) ? landed(ruled, hit.act.near) === 'crit' : !!(crit || hit?.act.critical || hit?.act.near);
    const view = memberView(state, k.member, group.max);
    const { modifiers } = view;
    const sure = sureDamage(action.damage);
    const types = sure.map((d) => d.type).filter(Boolean);
    const effects = [...memberRollEffects([], { kind: 'damage', types }, { modifiers }), ...conditionalDamage(action.damage, { advantage: hit?.act.mode === 'advantage', view })];
    return { k, action, hit, name, view, modifiers, sure, effects, dialog: { title: name, kind: 'damage', parts: damagePartsOf(sure), rollData: {}, defaultCritical: critical, canCrit: !!action.attack } };
  };

  /** A conta do dano de um golpe, para o botão que já rola; null se há o que escolher. */
  const damageStep = (strike) => {
    const plan = hurtPlan(strike.act.key, { strike });
    if (!plan || mustAsk({ dialog: plan.dialog, effects: plan.effects, physicalDice })) return null;
    const { text, faces } = rollLabel(plan);
    return { label: `Roll ${text}`, die: faces };
  };

  const onDamage = async (attackKey, { critical = false, quick = false, strike = null, spend = [] } = {}) => {
    const plan = hurtPlan(attackKey, { critical, strike });
    if (!plan) return;
    const { k, action, hit, name, view, modifiers, sure, effects, dialog } = plan;
    const aim = strikes.aimAt(k.member, { many: !action.attack, fixed: hit?.act.targets ?? null });
    const usable = action.recharge ? `recharge:${k.section}:${k.index}` : action.perDay ? `day:${k.section}:${k.index}` : null;
    const uses = [
      ...(usable && !action.attack && (action.perDay || !view.spent[usable]) ? [{ op: 'spend', member: k.member, key: usable }] : []),
      ...(k.section === 'reactions' && !view.spent.reaction ? [reactionOp(k.member)] : []),
      ...spend,
    ];
    await rollWith(
      { dialog, effects, aim, quick },
      (options, how) => {
        const event = damageRollEvent({
          label: name,
          damage: sure,
          critical: !!options.critical,
          modifiers,
          options,
          payload: { attackKey, member: k.member, name: cleanName(action.name), ...dcSaveOf(action.save, JSON.stringify(action.text ?? '')) },
        });
        const at = options.at ?? hit?.act.targets;
        return recordStrike(at, { ...event, ops: [...event.ops, ...uses] }, at?.length && hit ? { of: hit.act.id } : {}, how);
      },
    );
  };

  /** Uma ação que só pede salvaguarda: os alvos, o gasto e o cartão. */
  const callSaves = async (attackKey, make = null, spend = []) => {
    const k = splitKey(attackKey);
    const action = strikes.actionOf(attackKey);
    const name = cleanName(action.name);
    const aim = strikes.aimAt(k.member, { many: true });
    const at = aim ? await askTargets({ title: `${nameOf(k.member)}: ${name}`, note: `DC ${action.save.dc} ${ABILITY_NAME[action.save.ability.slice(0, 3).toLowerCase()]} save`, aim }) : [];
    if (!at) return;
    const event = make?.() ?? spendEvent({ member: k.member, name: nameOf(k.member), action: { ...action, name }, section: k.section, index: k.index, reaction: k.section === 'reactions' });
    recordStrike(at, spend.length ? { ...event, ops: [...event.ops, ...spend], payload: { ...event.payload, economy: 'legendary' } } : event, { attackKey, name, ...dcSaveOf(action.save, '') });
  };

  const triggerHazard = async (hazard, quick = false) => {
    if (!hazard.damage.length) {
      play.record(hazardTriggerEvent({ state: play.state, hazard, roll: null }));
      return;
    }
    await rollWith(
      { dialog: { title: `${hazard.name}: damage`, kind: 'damage', parts: damagePartsOf(hazard.damage), rollData: {}, canCrit: false }, quick },
      (options, how) => recordRoll(hazardTriggerEvent({
        state: play.state,
        hazard,
        roll: damageRollEvent({ label: hazard.name, damage: hazard.damage, options, payload: dcSaveOf(hazard.save, 'half') }),
      }), how),
    );
  };

  const applyTo = async (event) => {
    const strike = strikes.strikes.find((x) => x.act.id === event.id);
    const res = await askApply({ amount: event.rolls?.total ?? 0, types: event.payload?.types ?? [], targets, dcSave: event.payload?.dcSave ?? null });
    if (!res) return;
    if (strike) strikes.drop(strike);
    const creatures = res.targets.filter((t) => t.member);
    const players = res.targets.filter((t) => !t.member).map((t) => t.name);
    const { ability, dc, onSave } = res.ask ?? {};
    const from = event.payload?.member ? nameOf(event.payload.member) : event.payload?.hazard ? event.label.replace(/^[^:]+: /, '') : '';
    const sent = res.targets.filter((t) => t.linked).map((t) => ({
      to: t.characterId,
      ask: res.ask ? newAsk('save', { ability, dc, onSave, amount: res.amount, type: res.type, from }) : newAsk('damage', { amount: res.amount, type: res.type, save: res.save, from }),
    }));
    const hit = creatures.length ? hurtEvent({ state: play.state, targets: creatures, amount: res.amount, type: res.type, save: res.save }) : null;
    if (hit && players.length) hit.payload.lines.push(`${players.join(', ')}: ${res.amount} damage (on their sheet)`);
    if (hit) hit.payload.lines.push(`From ${event.label}`);
    const done = hit ?? playerNoteEvent({ state: play.state, player: event.payload?.hazard ? from : event.label, what: 'applied', targets: res.targets, amount: res.amount, type: res.type });
    const playerIds = res.targets.filter((t) => !t.member && t.key).map((t) => t.key);
    if (!window.matchMedia(WIDE_QUERY).matches) notify(done.payload.lines?.[0] ?? done.label);
    play.record({ ...done, payload: { ...done.payload, ...(event.payload?.member ? { source: event.payload.member } : {}), ...(playerIds.length ? { players: playerIds } : {}), ...(sent.length ? { sent, lines: [...(done.payload.lines ?? []), res.ask ? `Asked for a ${abilityName(ability)} save, DC ${dc}, on their device` : 'Sent to their sheet'] } : {}) } });
  };

  /**
   * O save de CON de um membro para manter a concentração, pelo diálogo de rolagem do jogador (Shift rola direto).
   * @param {string} member
   * @param {number} dc
   */
  const concentrationSave = async (member, dc, quick = false) => {
    const group = groupOf(member);
    const stats = group?.stats;
    const view = stats ? memberView(play.state, member, group.max) : null;
    if (!view?.concentration) return;
    const bonus = saveBonusOf(stats, 'con');
    const name = cast.memberName(group, member);
    const marks = { exhaustion: view.exhaustion, modifiers: view.modifiers };
    const effects = memberRollEffects(view.conditions, { kind: 'save', ability: 'con' }, marks);
    await rollWith(
      {
        dialog: {
          title: `${name}: concentration save`,
          kind: 'd20',
          parts: [{ label: 'Constitution save', formula: bonus }],
          rollData: {},
          note: `DC ${dc} to keep concentrating on ${view.concentration.name}`,
        },
        effects,
        quick,
      },
      (options, how) => recordRoll(concentrationSaveEvent({ state: play.state, member, name, dc, bonus, view, options }), how),
    );
  };

  /** Os saves de concentração que um card de dano ainda pede (o membro segue concentrado e não rolou depois dele). */
  const pendingChecks = (event) => {
    const events = play.doc?.events ?? [];
    const at = events.findIndex((e) => e.id === event.id);
    const later = at === -1 ? [] : events.slice(at + 1, play.doc.cursor);
    return (event.payload?.concentration ?? []).filter((c) => {
      const now = memberView(state, c.member, 0).concentration;
      return now && now.name === c.spell && !later.some((e) => e.kind === 'concentrationCheck' && e.payload?.member === c.member);
    });
  };

  /** Muda à mão o resultado de uma rolagem, e tudo o que dependia dele na cena; a mesa recebe o número novo. */
  const changeRoll = async (event) => {
    const applied = play.doc.events.slice(0, play.doc.cursor).some((e) => e.payload?.strike === event.id || e.payload?.lines?.includes(`From ${event.label}`));
    const change = await askRollChange({ event, note: applied ? 'What was already applied from this roll stays as it is; undo it in the history to apply it again.' : '' });
    const done = change && play.edit(event.id, (was, before, last) => {
      const next = editedRoll({ event: was, change, before, ctx: { groups: cast.groups, bonus: cast.bonus, maxOf: cast.maxOf, last } });
      return next === was ? was : strikes.remark(next);
    });
    if (!done) return;
    strikes.changed(done);
    setVolley((v) => v && { ...v, events: v.events.map((e) => (e.id === done.id ? done : e)) });
    desk.show(done, { still: true });
  };

  const adjust = desk.adjustOf(play.doc);
  const actionsOf = (event) => [
    ...(adjust && desk.lastId === event.id ? [{ label: 'Adjust', onClick: adjust }] : []),
    ...(canEditRoll(event) ? [{ label: 'Change', onClick: () => changeRoll(event) }] : []),
    ...(event.kind === 'damageRoll' && event.rolls?.total > 0 && targets.length ? [{ label: 'Apply to', primary: true, onClick: () => applyTo(event) }] : []),
    ...(event.kind === 'cast' && event.payload?.spellDamage && event.payload.attackKey ? [{ label: 'Roll damage', primary: true, onClick: (e) => onDamage(event.payload.attackKey, { quick: !!e?.shiftKey }) }] : []),
    ...(event.kind === 'damage' || event.kind === 'note' ? pendingChecks(event).map((c) => ({
      label: `Concentration save: ${c.name} (DC ${c.dc})`,
      primary: true,
      onClick: () => concentrationSave(c.member, c.dc),
    })) : []),
  ];

  /** Um membro sai do grupo na iniciativa e rola a dele (M10). */
  const split = (group, member) => play.record(splitEvent({ state, group, member, bonus: cast.bonus[group.id], view: memberView(state, member, group.max) }));
  /** O membro separado volta ao turno do grupo. */
  const rejoin = (group, member) => play.record(rejoinEvent({ state, group, member }));

  /** O nome de um membro de qualquer grupo da cena ("Ogre 2"). */
  const nameOf = (member) => {
    const group = groupOf(member);
    return group ? cast.memberName(group, member) : member;
  };

  /** O jogador deste personagem: o lugar dele na ordem, ou o do elenco fora de um combate. */
  const playerOf = (characterId) => order.find((u) => u.characterId === characterId) ?? cast.groups.find((g) => g.characterId === characterId) ?? null;
  /** A salvaguarda pedida a um jogador que está fora, rolada aqui com o bônus que a ficha dele mandou. */
  const rollForPlayer = async (unit, save) => {
    const { ability, dc, from } = save.ask;
    const bonus = seats[save.to]?.vitals?.saves?.[ability] ?? 0;
    const label = `${unit.name}: ${ABILITY_NAME[ability]} save`;
    await rollWith(
      { dialog: { title: label, kind: 'd20', parts: [{ label: `${ABILITY_NAME[ability]} save`, formula: bonus }], rollData: {}, note: `DC ${dc}${from ? `, from ${from}` : ''}. Their sheet takes the result when they are back` } },
      (options, how) => {
        const event = testEvent({ label, bonus, kind: 'save', ability, options, payload: { player: unit.name, playerId: unit.id, rolledFor: { to: save.to, ask: save.ask } } });
        event.payload.lines = [`${event.rolls.total >= dc ? 'Saved' : 'Failed'} against DC ${dc}. Rolled for them`];
        return recordRoll(event, how);
      },
    );
  };

  const groupOf = (member) => cast.blockOf(member, state);
  /** Os alvos do turno de um jogador: os outros jogadores pelo nome, os membros vivos com a CA e o PV. */
  const playerTargets = (player) => targets.filter((t) => t.key !== player.id);
  /** A última CD que o mestre anotou para o jogador nesta cena. */
  const lastDc = (player) => lastPlayerDc(play.doc, player.id);
  /** A Legendary Resistance de um membro: a chave do uso e quantos sobram (null sem ela). */
  const resistanceOf = (member) => {
    const g = groupOf(member);
    const index = (g?.stats?.traits ?? []).findIndex((tr) => /^Legendary Resistance/i.test(tr.name) && parseAction(tr).perDay);
    if (index < 0) return null;
    const key = `day:traits:${index}`;
    const left = parseAction(g.stats.traits[index]).perDay - (memberView(state, member, g.max).spent[key] ?? 0);
    return left > 0 ? { key, left } : null;
  };
  /** Rola a salvaguarda de cada alvo (o atributo de bônus maior quando o alvo escolhe) e pergunta a Legendary Resistance. */
  const rollPlayerSaves = async (list, ability, dc, abilities = null) => {
    const out = {};
    const shown = [];
    for (const t of list) {
      const stats = groupOf(t.member)?.stats;
      const pickAb = abilities?.length ? abilities.reduce((best, a) => (saveBonusOf(stats, a) > saveBonusOf(stats, best) ? a : best), abilities[0]) : ability;
      Object.assign(out, playerSaves({ state, targets: [{ ...t, saveBonus: saveBonusOf(stats, pickAb) }], ability: pickAb, dc }));
      shown.push({ t, ab: pickAb });
    }
    for (const { t, ab } of shown) {
      const r = out[t.member];
      const lr = r && !r.saved ? resistanceOf(t.member) : null;
      if (!lr) continue;
      const use = await ask({
        title: 'Use Legendary Resistance?',
        message: `${t.name} fails the ${abilityName(ab)} save (${r.total} against DC ${dc}). ${lr.left} ${lr.left === 1 ? 'use' : 'uses'} left today.`,
        actions: [{ label: 'Let it fail', value: false }, { label: 'Use it', value: true, tone: 'primary' }],
      });
      if (use) out[t.member] = { ...r, lrKey: lr.key };
    }
    return out;
  };
  /** O preparo de uma fonte escolhida na lista (targetEffectsOf), no círculo e no nível do jogador. */
  const prepOf = (entry, level, player, choice = null) => targetEffectsOf(sourceOf(entry), { level, casterLevel: player?.level ?? 1, choice });
  /**
   * Os efeitos do turno: com concentração ou salvaguarda que se repete, as condições vão DENTRO de um efeito com o nome da
   * fonte (o fim da concentração tira os dois); `resolve` acha o modificador de um efeito escolhido no seletor.
   */
  const concOf = (player, src) => (src?.concentration || src?.held ? player.id : null);
  const effectsOf = async (player, log, resolve) => {
    const src = log.source;
    const conc = concOf(player, src);
    const notes = [];
    if (src?.repeat && log.save) notes.push(`${abilityName(log.save.ability)} save DC ${log.save.dc} at the end of each of its turns ends it`);
    if (src?.stage) notes.push(`Fails the save again: ${src.stage}`);
    const time = src?.time ?? null;
    const conditions = log.effects.filter((e) => e.kind === 'condition').map((e) => e.name);
    const own = log.effects.some((e) => e.kind === 'effect') && !conditions.length;
    const linked = !!(src && (notes.length || (conc && !own) || (src.endsOnDamage && conditions.length)));
    const out = linked
      ? [{ kind: 'effect', name: src.name, time, modifier: makeModifier({ label: src.name, conditions, ...(src.endsOnDamage ? { endsOnDamage: true } : {}), notes: [...notes, ...(src.endsOnDamage ? ['Ends if it takes damage'] : []), ...(conc ? [`Ends with ${player.name}'s concentration`] : [])], ...(conc ? { concentrationOf: conc } : {}), ...(src.repeat && log.save ? { repeat: { ability: String(log.save.ability).slice(0, 3), dc: log.save.dc } } : {}), ...(src.stage ? { stage: src.stage } : {}) }) }]
      : log.effects.filter((e) => e.kind === 'condition').map((e) => ({ kind: 'condition', name: e.name, time: e.time ?? time }));
    for (const e of log.effects.filter((x) => x.kind === 'effect')) {
      const modifier = e.modifier ? makeModifier({ ...e.modifier }) : await resolve(e);
      if (modifier) out.push({ kind: 'effect', name: modifier.label ?? e.name, time: e.time ?? time, modifier: conc ? { ...modifier, concentrationOf: conc, notes: linked ? modifier.notes : [...(modifier.notes ?? []), `Ends with ${player.name}'s concentration`] } : modifier });
    }
    return out;
  };
  /** O turno do jogador; com quanto cada alvo leva, uma conta por alvo no mesmo cartão. */
  const resultOf = (player, log, effects) => splitLog(log).map((one) => oneResult(player, one, effects)).reduce(joinTargets);
  const oneResult = (player, log, effects) => playerResultEvent({
    state, player: player.name, playerId: player.id, what: log.what, mode: log.mode, targets: log.targets,
    damage: log.damage, save: log.save, outcomes: log.outcomes, effects,
    concentration: log.source?.concentration ? { name: log.source.name } : null,
    reaction: !!log.reaction,
    economy: log.economy ?? null,
    mercy: !!log.mercy,
    clock,
  });
  /** As linhas que o turno do jogador vai gravar (a prévia; o efeito escolhido no seletor só pelo nome). */
  const previewPlayer = (player, log) => resultOf(player, log, previewEffects(player, log)).payload.lines;
  /** Os efeitos da prévia, sem esperar (o mesmo arranjo do effectsOf, com o nome no lugar do modificador escolhido). */
  const previewEffects = (player, log) => {
    const src = log.source;
    const conc = concOf(player, src);
    const conditions = log.effects.filter((e) => e.kind === 'condition').map((e) => e.name);
    const own = log.effects.some((e) => e.kind === 'effect') && !conditions.length;
    const linked = !!(src && ((src.repeat && log.save) || src.stage || (conc && !own) || (src.endsOnDamage && conditions.length)));
    const base = linked ? [{ kind: 'effect', name: src.name, modifier: { label: src.name, conditions } }] : conditions.map((name) => ({ kind: 'condition', name }));
    return [...base, ...log.effects.filter((e) => e.kind === 'effect').map((e) => ({ kind: 'effect', name: e.modifier?.label ?? e.name }))];
  };
  /** A salvaguarda que segue o golpe (Topple, a garra do ghoul), rolada para os monstros atingidos: { event, said } ou null. */
  const followUp = async (player, log) => {
    const hit = log.targets.filter((t) => t.member && (log.mode !== 'attack' || log.outcomes[t.member]?.hit !== 'miss'));
    if (!log.riders?.length || !hit.length) return null;
    let event = null;
    const said = [];
    for (const r of log.riders) {
      const outcomes = await rollPlayerSaves(hit, r.ability, r.dc);
      const effects = r.endsOnDamage
        ? [{ kind: 'effect', name: r.name, time: r.time, modifier: makeModifier({ label: r.name, conditions: r.conditions, endsOnDamage: true, notes: ['Ends if it takes damage'] }) }]
        : r.conditions.map((name) => ({ kind: 'condition', name, time: r.time }));
      const next = playerResultEvent({ state, player: player.name, playerId: player.id, what: r.name, mode: 'save', targets: hit, save: { ability: r.ability, dc: r.dc, onSave: 'none' }, outcomes, effects, clock });
      event = event ? joinEvents(event, next) : next;
      said.push(resultText(r.name, { mode: 'save', targets: hit, outcomes }));
    }
    return { event, said: said.join('. ') };
  };
  /** O turno de uma magia que fica no lugar: a zona na cena, ou, na volta dela, de quem já se cuidou. */
  const withZone = (player, log, event) => {
    if (log.source?.held) return { ...event, payload: { ...event.payload, zone: log.source.name } };
    return log.source?.zone && state.combat.on ? { ...event, ops: [...event.ops, zoneOp({ log, player })] } : event;
  };
  /** Quem começou ou terminou a vez numa zona: o turno do jogador de novo, já preenchido. */
  const catchInZone = async ({ label, zone, concentrationOf }, member) => {
    const player = playerOf(cast.byId.get(zone.by)?.characterId) ?? cast.byId.get(zone.by);
    const entry = sourceEntity.list(db).find((e) => e.id === zone.entry);
    if (!player || !entry) return null;
    const base = withSource(emptyDraft(zone.save?.dc ?? 15), entry, prepOf(entry, zone.level, player));
    const mode = zone.save ? 'save' : 'damage';
    return logPlayerAction(player, null, {
      ...base,
      what: label,
      title: `${label} (${player.name})`,
      mode,
      kind: 'cast',
      economy: null,
      chosen: [member],
      ...(zone.save ? { ability: zone.save.ability, dc: String(zone.save.dc), onSave: zone.save.onSave } : {}),
      damage: base.damage.map((d) => (d.dice ? { ...d, amount: String(rollFormula(d.dice).total) } : d)),
      concentrate: false,
      source: { ...base.source, zone: null, held: !!concentrationOf, note: `${label} catches it again` },
      step: mode === 'save' ? 'saves' : 'details',
      trail: ['details'],
    });
  };
  /** Grava o turno do jogador: os efeitos viram modificadores do jogo como no "Add effect" da ficha. */
  const applyPlayer = async (player, log, item = null) => {
    const effects = await effectsOf(player, log, (e) => effectModifier(e.source ?? { name: e.name }));
    const follow = await followUp(player, log);
    const event = withZone(player, log, joinEvents(resultOf(player, log, effects), follow?.event));
    if (item?.member) return strikes.finish(item, event, { ...log, effects }, clock);
    const sent = sentOf(player, { ...log, effects }, clock);
    const { lines } = event.payload;
    play.record({ ...event, payload: { ...event.payload, ...(sent.length ? { sent, lines: [...lines, 'Sent to their sheet'] } : {}), ...(item ? { item, heard: true } : {}) } });
    if (item) sayResult(item.from, [resultText(item.act.name, log), follow?.said].filter(Boolean).join('. '), item.act.kind === 'attack' ? hitOfAct(item.act, 'miss', log.targets) : null);
  };
  /** A magia de um monstro antes de sair: espera quem pode pará-la; true se ela não sai (e o turno já conta o gasto). */
  const castStopped = async ({ member, row, event }) => {
    const done = await foes.askStop({ member, name: nameOf(member), spell: row.name, level: row.version ?? row.level ?? 0 });
    if (done === 'go') return false;
    const { item, skip } = done;
    const { act } = item;
    if (skip || !act.save) {
      takeAct(item);
      sayResult(item.from, `${act.name}: no effect`);
      return false;
    }
    const by = playerOf(item.from);
    const [on] = targets.filter((t) => t.key === member);
    const outcomes = await rollPlayerSaves([on], act.save.ability, act.save.dc);
    await applyPlayer(by, logOf({ ...draftOf(actionDraft('reaction'), { ...act, targets: [member] }, targets), outcomes }, targets), item);
    if (outcomes[member].saved) return false;
    play.record(stoppedCast(event(), row.use, by.name));
    return true;
  };
  /** A cura que um jogador ligado fez em outros. */
  const applyHeal = (player, chosen, item) => {
    const event = healActEvent({ player, act: item.act, state, targets: chosen });
    play.record({ ...event, payload: { ...event.payload, item } });
    if (chosen.length) sayResult(item.from, `${item.act.name}: ${chosen.map((t) => t.name).join(', ')} healed`);
  };

  /** A janela por etapas de uma ação do jogador: reabre depois de cada escolha no seletor da página. */
  const logPlayerAction = async (group, economy, start = null, card = null) => {
    let draft = start;
    for (;;) {
      const res = await askPlayerAction({ player: group, economy, actions: api, draft });
      if (!res) return;
      if (res.log) {
        await applyPlayer(group, res.log, card);
        return;
      }
      const cur = res.draft;
      if (res.pick === 'source') {
        const entry = await pickSource(res.heading, cur.source?.entry?.id ?? CUSTOM_SOURCE_ID, res.scope ?? null);
        draft = entry ? withPicked(cur, entry, sourceOf(entry) ? prepOf(entry, null, group) : null) : cur;
        continue;
      }
      const heading = `What did ${group.name} put on the targets?`;
      const got = res.pick === 'condition' ? await pickCondition(heading) : await pickEffectSource(heading);
      const item = got ? (res.pick === 'condition' ? { kind: 'condition', name: got } : { kind: 'effect', name: got.name, source: got }) : null;
      draft = { ...cur, effects: item ? [...cur.effects, item] : cur.effects };
    }
  };

  /** Rola a salvaguarda que um efeito repete no fim da vez do alvo (o lembrete da faixa fora da vez). */
  const rollRepeatSave = (member, label, name) => {
    const group = groupOf(member);
    const mod = (memberView(state, member, group?.max).modifiers ?? []).find((m) => m.label === label);
    const bonus = saveBonusOf(group?.stats, mod?.repeat?.ability ?? 'wis');
    recordRoll(repeatSaveEvent({ state, member, name, label, bonus }));
  };
  /** O que lembrar fora da vez: lendárias, reações do bloco, concentração e a salvaguarda que se repete. */
  const reminders = () => offTurnReminders({ state, doc: play.doc, order, statsOf: (u) => cast.statsOf(u), maxOf: (u) => cast.maxOf(u), marksOf: marksOfPlayer, flightOf: flightOfPlayer });
  /** As condições de um jogador, pela ficha de quem está ligado ou pela cena, sem o nível no nome. */
  const marksOfPlayer = (u) => (seats[u.characterId]?.vitals?.conditions ?? memberOf(state, u.id).conditions).map(bare);
  /** Se um jogador ligado voa, e quando perdeu o voo. */
  const flightOfPlayer = (u) => ({ flies: !!seats[u.characterId]?.vitals?.body?.flies && !seats[u.characterId].vitals.body.hovers, dropped: seats[u.characterId]?.dropped ?? null });

  /** O que o lugar ou um estado dele cobra de um jogador na vez, na ficha dele ou contado à mesa. */
  const trialOfPlayer = async (player, { kind, key }) => {
    const asks = {
      burn: () => newAsk('damage', { amount: burnRoll(), type: 'fire', from: 'Burning' }),
      choke: () => newAsk('condition', { condition: 'suffocation', level: 1, more: 1 }),
      ice: () => newAsk('save', { ability: 'dex', dc: 10, onSave: 'none', marks: ['prone'], from: 'Slippery Ice' }),
    };
    const put = (event, more = []) => play.record({ ...event, ops: [...event.ops, ...more], payload: { ...event.payload, trial: key } });
    if (kind === 'wind' || kind === 'fall') {
      const feet = await askFall(player.name);
      if (feet == null) return null;
      if (!feet) return put(landEvent({ member: player.id, name: player.name }));
      return put(askNoteEvent({ player, asks: [newAsk('damage', { amount: fallRoll(feet), type: 'bludgeoning', fell: feet })] }));
    }
    const a = asks[kind]();
    if (seats[player.characterId]) return put(askNoteEvent({ player, asks: [a] }));
    if (kind === 'choke') {
      const event = chokeEvent({ state, member: player.id, name: player.name });
      return put({ ...event, payload: { ...event.payload, lines: [...event.payload.lines, TELL] } });
    }
    const saved = kind === 'ice' ? await toldSave(player, a) : null;
    if (saved === undefined) return null;
    return put(paperEvent({ state, player, ask: a, saved }), kind === 'ice' && !saved ? [{ op: 'condition', member: player.id, name: 'Prone', on: true }] : []);
  };
  /** Responde um lembrete do lugar: o fogo, a falta de ar, o gelo, o vento e a queda. */
  const answerTrial = async (x) => {
    const player = cast.groups.find((g) => g.id === x.member && g.kind === 'player');
    if (player) return trialOfPlayer(player, x);
    const { member, name, key: trial } = x;
    const at = { state, member, name, trial };
    const target = targets.find((t) => t.key === member);
    if (x.kind === 'choke') return play.record(chokeEvent(at));
    if (x.kind === 'ice') return recordRoll(iceEvent({ ...at, bonus: saveBonusOf(groupOf(member)?.stats, 'dex') }));
    if (x.kind === 'burn') return target ? play.record(burnEvent({ ...at, target })) : null;
    const feet = await askFall(name);
    if (feet == null || !target) return null;
    return play.record(feet ? fallEvent({ ...at, target, feet }) : landEvent(at));
  };

  /** Cada um da cena, com o que o ambiente pesa nele, para o tempo que passa: uma escolha por jogador e por grupo. */
  const outside = () => cast.groups.filter((g) => !isObject(g.stats)).map((g) => {
    if (g.kind === 'player') {
      const seat = seats[g.characterId]?.vitals;
      const m = memberOf(state, g.id);
      const worn = seat ? { ...(seat.body ?? {}), save: seat.saves?.con ?? null, conditions: seat.conditions, exhaustion: Number(seat.conditions.find((c) => /^Exhaustion/.test(c))?.match(/\d+/)?.[0] ?? (seat.conditions.some((c) => /^Exhaustion/.test(c)) ? 1 : 0)) } : { save: null, conditions: m.conditions, exhaustion: m.exhaustion };
      return { key: g.id, name: g.name, player: true, people: [{ key: g.id, name: g.name, linked: !!seat, characterId: g.characterId, ...worn }] };
    }
    const people = g.members.map((m) => ({ m, v: memberView(state, m, g.max), block: groupOf(m) })).filter(({ v }) => !v.down).map(({ m, v, block }) => {
      const { stats } = block;
      const guard = memberEffective(stats, v);
      return { key: m, name: cast.memberName(g, m), linked: false, con: stats.scores?.con ?? 10, save: saveBonusOf(stats, 'con'), conditions: v.conditions, exhaustion: v.exhaustion, modifiers: v.modifiers, resist: [...(guard.defenses.resist ?? []), ...(guard.defenses.immune ?? [])], swims: !!guard.speeds.swim?.feet };
    });
    return { key: g.id, name: g.members.length > 1 ? `${g.name} (${people.length})` : g.name, player: false, people };
  }).filter((g) => g.people.length);
  /** O tempo que passa na cena, com as salvaguardas do lugar. */
  const passTime = async () => {
    const groups = outside();
    const r = await askPassTime({ state, groups });
    if (!r) return;
    const event = passTimeEvent({ state, people: groups.flatMap((g) => g.people), ...r });
    play.record(event);
    if (event.payload.lines.length > 1 && !window.matchMedia(WIDE_QUERY).matches) await showPassed(event);
  };
  /** Um lugar tocado: a regra, o que o app faz ali, e o que só o gelo fino tem. */
  const openPlace = async (name) => {
    const r = await showPlace({ name, db, actions: name === 'Thin Ice' ? [{ label: 'It breaks', value: 'breaks', tone: 'danger' }, { label: 'Roll what it holds', value: 'holds', tone: 'primary' }] : [] });
    if (r === 'holds') {
      const event = iceHoldsEvent();
      play.record(event);
      notify(event.label);
    } else if (r === 'breaks') play.record(iceBreaksEvent());
  };

  /** O cartão do resultado (RollResult): sem alvo escolhido, que com alvo o cartão é o do golpe. */
  const shown = desk.result && !desk.result.payload?.aims?.length ? desk.result : null;
  /** O dano de um golpe do Multiattack: o cartão dos ataques volta depois dele. */
  const volleyDamage = (e) => {
    setVolley({ ...volley, open: false, done: [...volley.done, e.id] });
    onDamage(e.payload.attackKey, { critical: !!e.rolls.isCritical });
  };
  const volleyCard = !shown && volley?.open && {
    event: { id: volley.events[0].id, label: volley.label, rows: volley.events.map((e) => ({ event: e, done: volley.done.includes(e.id), onDamage: strikes.actionOf(e.payload.attackKey)?.damage?.length ? () => volleyDamage(e) : null })) },
    onClose: () => setVolley((x) => (x?.open ? null : x)),
  };
  /** O que fazer com uma rolagem que não vira um golpe: o dano do ataque, aplicar, os outros ataques. */
  function nextSteps(event) {
    const hits = event.kind === 'attack' && !event.rolls.isFumble && strikes.actionOf(event.payload.attackKey)?.damage?.length;
    return [
      ...(hits ? [{ label: `Roll damage${event.rolls.isCritical ? ' (critical)' : ''}`, onClick: () => onDamage(event.payload.attackKey, { critical: !!event.rolls.isCritical }) }] : []),
      ...actionsOf(event).filter((a) => a.primary),
      ...(volley && event.kind === 'damageRoll' && volley.done.length < volley.events.length ? [{ label: 'Other attacks', onClick: () => setVolley({ ...volley, open: true }) }] : []),
    ];
  }
  const result = shown ? {
    event: shown,
    steps: nextSteps(shown),
    onAdjust: adjust,
    onChange: canEditRoll(shown) ? () => changeRoll(shown) : null,
    onUndo: play.doc?.events[play.doc.cursor - 1]?.id === shown.id ? play.undo : null,
    onClose: desk.hush,
  } : volleyCard || null;

  const api = { putCondition, strikes, foes, castStopped, clock, blockOf: groupOf, catchInZone, playerOf, rollForPlayer, callSaves, order, current, turnMember, targets, startCombat, joinCombat, leaveCombat, nextTurn, previousTurn, canPreviousTurn, endCombat, openPlayer, rollTest, rollMultiattack, onDamage, damageStep, concentrationSave, nameOf, actionsOf, rollShow: desk.rollShow, closeRoll: desk.closeRoll, result, effectPick, closeEffectPick, split, rejoin, pickEffectSource, pickCondition, playerTargets, lastDc, rollPlayerSaves, previewPlayer, applyPlayer, applyHeal, askCheckOf, pickSource, prepOf, rollRepeatSave, reminders, answerTrial, passTime, openPlace, places, logPlayerAction, sendTo, openHp, endMark, endCondition, triggerHazard };
  return api;
}
