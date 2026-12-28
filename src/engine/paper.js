// =============================================================================
// paper: o que o mestre faz a um jogador que não está ligado (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   O par de session/sessionAsk para quem joga no papel, ou está sem o celular: o mesmo pedido (dano, cura, condição, efeito, salvaguarda)
//   vira um evento da cena, com o que dizer à pessoa. A ficha dela segue fora do FlyBy.
//
// FUNÇÕES
//   paperEvent({ state, player, ask, saved }): o evento. A condição e o efeito ficam na cena, no lugar do jogador na ordem; o resto só entra
//     no histórico. `saved` é o resultado da salvaguarda que a mesa disse.
//   paperMarks(state, player): as condições e os efeitos que a cena guarda dele: [{ what, name }].
//
// DECISÕES E ARMADILHAS
//   - Os PV e a CA dele não se guardam: o mestre diz o número, e a pessoa faz a conta com as defesas que só ela sabe.
//   - As marcas são as mesmas de um monstro (`markEvent`): as que têm rodadas acabam sozinhas, e as de uma concentração, com ela.
//   - Quem se concentra e toma dano ganha a CD da salvaguarda na linha: a ficha ligada lembra sozinha, o papel não.
// -----------------------------------------------------------------------------

import { conditionName } from './playEffects';
import { ABILITY_NAME } from './playChecks';
import { concentrationDc, saveDamage } from './playHealth';
import { makeEvent } from './playState';
import { markEvent, memberOf, TELL } from './sceneState';
import { askText } from './sessionAsk';

/** As condições e os efeitos que a cena guarda de um jogador. */
export function paperMarks(state, player) {
  const m = memberOf(state, player.id);
  return [...m.conditions.map((name) => ({ what: 'condition', name })), ...m.effects.map((name) => ({ what: 'effect', name }))];
}

/** O pedido do mestre, para quem não está ligado. */
export function paperEvent({ state, player, ask, saved = null, now = new Date() }) {
  const who = { player: player.name, playerId: player.id, players: [player.id] };
  if (ask.what === 'condition' || ask.what === 'effect') {
    const effect = ask.what === 'effect';
    const event = markEvent({ state, member: player.id, name: player.name, what: ask.what, mark: effect ? ask.modifier.label : conditionName(ask.condition), on: effect || ask.level > 0, modifier: effect ? ask.modifier : null, now });
    return { ...event, payload: { ...event.payload, ...who, lines: [...event.payload.lines, TELL] } };
  }
  const save = ask.what === 'save';
  const taken = !ask.amount ? 0 : !save ? ask.amount : !saved ? ask.amount : ask.onSave === 'none' ? 0 : saveDamage(ask.amount, 'saved');
  const hurts = (save || ask.what === 'damage') && taken > 0;
  const { concentration, conditions } = memberOf(state, player.id);
  const lands = !!ask.fell && taken > 0;
  return makeEvent('note', {
    label: `${player.name}: ${askText(ask)}${save ? `: ${saved ? 'saved' : 'failed'}` : ''}`,
    ops: lands && !conditions.includes('Prone') ? [{ op: 'condition', member: player.id, name: 'Prone', on: true }] : [],
    payload: {
      ...who,
      lines: [
        save && ask.amount ? (taken ? `${taken}${ask.type ? ` ${ask.type}` : ''} damage` : 'No damage') : '',
        hurts && concentration ? `Concentrating on ${concentration.name}: DC ${concentrationDc(taken)} ${ABILITY_NAME.con} save` : '',
        lands ? 'Prone, if the fall hurt them' : '',
        TELL,
      ].filter(Boolean),
    },
  }, now);
}
