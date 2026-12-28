// =============================================================================
// unarmed: o que o Unarmed Strike faz além do dano, e a arma improvisada
// =============================================================================
// O QUE FAZ
//   Grapple e Shove são jeitos de usar o Unarmed Strike: o alvo faz uma salvaguarda de Strength ou Dexterity contra 8 + o atributo do golpe + a
//   proficiência. Quem está Grappled escapa com Athletics ou Acrobatics contra a mesma CD. E um objeto qualquer serve de arma: 1d4.
//
// FUNÇÕES
//   HOLDS: os dois jeitos ({ id, label, choices, note }). holdDc(attack, catalog): a CD.
//   holdEvent({ attack, catalog, kind, choice, now }): o evento, que o mestre recebe como uma salvaguarda.
//   grappleDc(doc, member): a CD de quem agarrou este membro, pelo histórico da cena, ou null.
//   improvisedAttack(derived, { proficient }): a arma improvisada, no formato dos outros ataques.
//   attackByKey(catalog, key): um ataque do catálogo, com a arma improvisada entre eles.
//
// DECISÕES E ARMADILHAS
//   - O atributo é o do golpe: com o Martial Arts, o Monk usa Dexterity também na CD.
//   - A arma improvisada não soma a proficiência, a não ser com o Tavern Brawler. Ela mora fora de `attacks`: só a janela do Attack a mostra.
// -----------------------------------------------------------------------------

import { makeEvent } from './playState';

export const HOLDS = [
  { id: 'grapple', label: 'Grapple', note: 'On a failure the target is Grappled: Speed 0 and Disadvantage on attacks against anyone but you. You need a hand free, and it can be one size larger than you at most.' },
  { id: 'shove', label: 'Shove', choices: [['prone', 'Knock prone'], ['push', 'Push 5 feet']], note: 'It can be one size larger than you at most.' },
];

/** 8 + o atributo do golpe + a proficiência. */
export function holdDc(attack, catalog) {
  const mod = (catalog.checks?.abilities ?? []).find((a) => a.ability === (attack.ability ?? 'str'))?.mod ?? 0;
  return 8 + mod + (catalog.stats?.profBonus ?? 0);
}

/** O evento de um Grapple ou de um Shove. */
export function holdEvent({ attack, catalog, kind, choice = null, now = new Date() }) {
  const hold = HOLDS.find((h) => h.id === kind);
  const dc = holdDc(attack, catalog);
  const how = hold.choices?.find(([value]) => value === choice)?.[1] ?? null;
  return makeEvent('use', {
    label: `${hold.label}${how ? ` (${how.toLowerCase()})` : ''}`,
    payload: { actionKey: 'unarmed', activityId: kind, logged: true, option: `DC ${dc} Strength or Dexterity save`, save: { abilities: ['str', 'dex'], dc }, ...(choice ? { choice } : {}) },
  }, now);
}

/** A CD de quem agarrou o membro. */
export function grappleDc(doc, member) {
  const held = (doc?.events ?? []).slice(0, doc?.cursor ?? 0).findLast((e) => e.ops?.some((o) => o.op === 'condition' && o.member === member && o.on && /^grappled$/i.test(o.name)));
  return held?.payload?.save?.dc ?? null;
}

/** Um objeto qualquer como arma. */
export function improvisedAttack(derived, { proficient = false } = {}) {
  const str = derived.modifiers?.str ?? 0;
  const prof = proficient ? derived.proficiencyBonus ?? 0 : 0;
  return {
    key: 'improvised',
    kind: 'improvised',
    name: 'Improvised Weapon',
    range: 'melee',
    equipped: true,
    ability: 'str',
    proficient,
    toHit: { total: str + prof, parts: [{ label: 'Strength', formula: str }, ...(proficient ? [{ label: 'Proficiency', formula: prof }] : [])] },
    damage: { dice: '1d4', bonus: str, types: ['bludgeoning'], typeOptions: ['bludgeoning', 'piercing', 'slashing'] },
    versatile: null,
    properties: [],
    mastery: null,
    thrown: false,
    ammunition: false,
    distance: null,
  };
}

/** Um ataque pela chave. */
export const attackByKey = (catalog, key) => (catalog?.attacks ?? []).find((a) => a.key === key) ?? (catalog?.improvised?.key === key ? catalog.improvised : null);
