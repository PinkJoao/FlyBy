// =============================================================================
// mastery: as Weapon Masteries que mudam alguém, agindo sozinhas
// =============================================================================
// O QUE FAZ
//   A nota da mastery (engine/playWeapons, masteryNote) diz o que ela faz; aqui ela acontece. O Vex fica na ficha de quem bateu, como
//   vantagem no próximo ataque contra aquele alvo; o Graze vira um dano no erro; Sap, Slow e Topple vão com o dano até o mestre,
//   que os aplica no mesmo toque.
//
// FUNÇÕES
//   masteryOf(attack, catalog): { id, dc?, amount?, type? } de um ataque, ou null quando a mastery não muda ninguém.
//   vexOps({ state, clock, you, target }): as operações do Vex na ficha.
//   grazeEvent({ attack, mastery }): o dano do Graze. grazeText(mastery): o texto do botão.
//   masteryEffects(mastery): o que o golpe põe no alvo ao aplicar (Sap, Slow). masteryRider(mastery): a salvaguarda que ele pede (Topple).
//   riderText(rider): essa salvaguarda por extenso, para o cartão.
//   readMastery(raw): o que chegou da ficha, conferido, ou null.
//
// DECISÕES E ARMADILHAS
//   - "Until the start of your next turn" é de quem bateu: `time` com `whose: 'source'`, que a cena resolve pela ordem (engine/until).
//   - O Vex pede dano, então nasce com a rolagem de dano, e só conta contra o mesmo alvo; sem mesa, a janela o oferece desligado.
//   - Cleave, Nick e Push ficam na nota: dependem de quem está ao lado ou de onde o alvo vai parar.
// -----------------------------------------------------------------------------

import { DAMAGE_TYPES, makeModifier } from './playEffects';
import { makeEvent } from './playState';
import { ABILITY_NAME } from './playChecks';
import { rollParts } from './dice';
import { untilOf } from './until';

const IDS = ['graze', 'sap', 'slow', 'topple', 'vex'];
const NEXT_TURN = { whose: 'source', when: 'start' };

/** O que a mastery de um ataque faz a alguém. */
export function masteryOf(attack, catalog) {
  const id = String(attack?.mastery ?? '').trim().toLowerCase();
  if (!IDS.includes(id)) return null;
  const mod = catalog?.rollData?.abilities?.[attack.ability]?.mod ?? 0;
  if (id === 'graze') return mod > 0 ? { id, amount: mod, type: (attack.damage?.types ?? [])[0] ?? '' } : null;
  return id === 'topple' ? { id, dc: 8 + mod + (catalog?.stats?.profBonus ?? 0) } : { id };
}

/** O Vex na ficha de quem bateu. */
export function vexOps({ state, clock = null, you = 'you', target = null }) {
  const old = (state.modifiers ?? []).filter((m) => m.label === 'Vex' && (m.mark?.key ?? null) === (target?.key ?? null)).map((m) => ({ op: 'modifier', remove: m.id }));
  const add = makeModifier({
    label: 'Vex',
    source: 'feature',
    once: true,
    ...(target ? { mark: { key: target.key, name: target.name } } : {}),
    ...(clock ? { until: untilOf({ key: you, name: 'You' }, 'end', clock) } : {}),
    notes: [`Advantage on your next attack roll against ${target?.name ?? 'the creature you hit'}`],
    effects: [{ targets: ['attack'], mode: 'advantage', optional: true, ...(target ? { onMark: true } : {}), label: 'Vex', note: 'Only against the creature you hit' }],
  });
  return [...old, { op: 'modifier', add }];
}

/** "Graze: 4 slashing". */
export const grazeText = ({ amount, type }) => `Graze: ${amount}${type ? ` ${type}` : ''}`;

/** O dano de um erro com Graze. */
export function grazeEvent({ attack, mastery, now = new Date() }) {
  return makeEvent('damageRoll', {
    label: `${attack.name}: Graze`,
    payload: { attackKey: `graze:${attack.key}`, name: 'Graze', types: mastery.type ? [mastery.type] : [], critical: false, save: null, effects: [], graze: true },
    rolls: rollParts([{ label: 'Graze', formula: String(mastery.amount) }], {}),
  }, now);
}

/** O que o golpe deixa no alvo quando o dano é aplicado. */
export function masteryEffects(mastery) {
  if (mastery?.id === 'sap') return [{ kind: 'effect', name: 'Sap', time: NEXT_TURN, modifier: { label: 'Sap', once: true, notes: ['Disadvantage on its next attack roll'], effects: [{ targets: ['attack'], mode: 'disadvantage', label: 'Sap' }] } }];
  if (mastery?.id === 'slow') return [{ kind: 'effect', name: 'Slow (mastery)', time: NEXT_TURN, modifier: { label: 'Slow (mastery)', speed: -10, notes: ['Speed 10 feet lower'] } }];
  return [];
}

/** A salvaguarda que o golpe pede ao alvo. */
export function masteryRider(mastery) {
  return mastery?.id === 'topple' ? { name: 'Topple', ability: 'con', dc: mastery.dc, conditions: ['Prone'], time: null } : null;
}

/** "DC 15 Constitution save or Prone". */
export const riderText = (r) => `DC ${r.dc} ${ABILITY_NAME[r.ability]} save or ${r.conditions.join(' and ')}`;

/** A mastery que chegou da ficha. */
export function readMastery(raw) {
  if (!IDS.includes(raw?.id)) return null;
  if (raw.id !== 'topple') return { id: raw.id, ...(raw.id === 'graze' && Number.isInteger(raw.amount) ? { amount: Math.min(30, Math.max(0, raw.amount)), type: DAMAGE_TYPES.includes(raw.type) ? raw.type : '' } : {}) };
  return Number.isInteger(raw.dc) && raw.dc > 0 && raw.dc <= 40 ? { id: 'topple', dc: raw.dc } : null;
}
