// =============================================================================
// situation: o que a situação do alvo muda num ataque contra ele
// =============================================================================
// O QUE FAZ
//   Diz, para cada alvo da mesa, se o ataque vem com Advantage ou Disadvantage e por quê (Prone, Paralyzed, Dodge, Reckless Attack), se um
//   acerto de perto é crítico, e o que a cobertura e a distância fazem. A janela da rolagem já abre com isso escolhido, e um toque muda.
//
// FUNÇÕES
//   guardsOf(modifiers): os efeitos ligados em alguém que pesam nos ataques CONTRA ele, pelo nome ('Dodge', 'Faerie Fire'): o que viaja na mesa.
//   readGuards(raw): a mesma lista, conferida na chegada.
//   targetEdges(targets, { melee }): os efeitos da rolagem de ataque, cada um com `on`, as chaves dos alvos em que vale.
//   edgesOf(target, melee): por dentro, o que vale contra um alvo só.
//   isMelee(attack): o ataque da ficha é corpo a corpo (a arma, ou a magia de toque).
//   rangeEdges(attack): os dois do tiro que só a pessoa sabe: inimigo a 5 ft e além do alcance normal. Desligados.
//   COVER, coverBonus(cover), coverText(cover): a cobertura e o que ela soma à CA (e à salvaguarda de Dexterity).
//   SURPRISED: o efeito da surpresa na rolagem da iniciativa.
//   coverPart(cover): a parte que ela soma numa salvaguarda, ou null.
//   landed(outcome, near): o acerto que vira crítico por ser de perto num alvo Paralyzed ou Unconscious.
//
// DECISÕES E ARMADILHAS
//   - O app não mede distância: "within 5 feet" é presumido num golpe corpo a corpo, com a nota escrita, e a pessoa desliga.
//   - Prone é o único que muda de lado: de perto, Advantage; de longe, Disadvantage.
//   - As condições já viajam na linha da ordem; aqui só entram os efeitos que não são condição, e só os desta lista: nenhum texto livre.
//   - Cobertura total não impede: a janela avisa, e o mestre decide.
// -----------------------------------------------------------------------------

import { CONDITIONS, conditionId } from './playEffects';

const AGAINST = {
  Dodge: { dis: 1, note: 'Unless they cannot see you' },
  'Reckless Attack': { adv: 1, note: 'Until the start of their next turn' },
  'Faerie Fire': { adv: 1, note: 'If you can see them' },
  'Guiding Bolt': { adv: 1, note: 'The next attack against them' },
  Blur: { dis: 1, note: 'Unless you see without sight' },
  Invisibility: { label: 'Invisible', dis: 1, note: 'Unless you can see them' },
  Hidden: { dis: 1, note: 'Unless you can see them' },
  'Greater Invisibility': { label: 'Invisible', dis: 1, note: 'Unless you can see them' },
  Foresight: { dis: 1 },
  'Holy Aura': { dis: 1 },
};
const STATES = {
  blinded: { adv: 1 },
  invisible: { dis: 1, note: 'Unless you can see them' },
  paralyzed: { adv: 1, near: true },
  petrified: { adv: 1 },
  restrained: { adv: 1 },
  stunned: { adv: 1 },
  unconscious: { adv: 1, near: true },
};
const FIVE = 'You are within 5 feet';

export const COVER = [
  { value: 'none', label: 'None', bonus: 0 },
  { value: 'half', label: 'Half', bonus: 2 },
  { value: 'three', label: 'Three-quarters', bonus: 5 },
  { value: 'total', label: 'Total', bonus: 0 },
];
export const SURPRISED = { id: 'surprised', label: 'Surprised', source: 'Surprise', dis: 1, defaultOn: true };
export const coverBonus = (cover) => COVER.find((c) => c.value === cover)?.bonus ?? 0;
export const coverText = (cover) => ({ half: 'half cover', three: 'three-quarters cover', total: 'total cover' }[cover] ?? '');
export const coverPart = (cover) => (coverBonus(cover) ? { label: cover === 'half' ? 'Half cover' : 'Three-quarters cover', formula: coverBonus(cover) } : null);

/** Os efeitos em alguém que pesam nos ataques contra ele. */
export const guardsOf = (modifiers) => [...new Set((modifiers ?? []).map((m) => m.label).filter((l) => Object.hasOwn(AGAINST, l)))];

/** A mesma lista, conferida. */
export const readGuards = (raw) => (Array.isArray(raw) ? raw : []).filter((l) => typeof l === 'string' && Object.hasOwn(AGAINST, l)).slice(0, 10);

/** O que vale contra um alvo, num ataque. */
function edgesOf(target, melee) {
  const ids = new Set();
  const add = (id) => {
    if (!id || ids.has(id)) return;
    ids.add(id);
    for (const x of CONDITIONS[id]?.includes ?? []) add(x);
  };
  for (const name of target.conditions ?? []) add(conditionId(String(name).replace(/ \d+$/, '')));
  const out = [...ids].filter((id) => STATES[id]).map((id) => {
    const { near, ...edge } = STATES[id];
    return { id: `at:${id}`, label: CONDITIONS[id].name, ...edge, ...(near && melee ? { near: true, note: `${FIVE}: a hit is critical` } : {}) };
  });
  if (ids.has('prone')) out.push(melee ? { id: 'at:prone', label: 'Prone', adv: 1, note: FIVE } : { id: 'at:prone', label: 'Prone', dis: 1, note: 'You are farther than 5 feet' });
  return [...out, ...readGuards(target.guards).map((label) => ({ id: `at:${label}`, label, ...AGAINST[label] }))];
}

/** Os efeitos da situação dos alvos, para a janela do ataque. */
export function targetEdges(targets, { melee = false } = {}) {
  const all = new Map();
  for (const t of targets ?? []) {
    for (const e of edgesOf(t, melee)) {
      if (!all.has(e.id)) all.set(e.id, { ...e, label: `Target: ${e.label}`, source: e.label, on: [], defaultOn: false });
      all.get(e.id).on.push(t.key);
    }
  }
  return [...all.values()];
}

/** O ataque da ficha é corpo a corpo? */
export const isMelee = (attack) => attack?.range === 'melee' || !!attack?.touch;

/** O que só quem atira sabe. */
export function rangeEdges(attack) {
  if (isMelee(attack)) return [];
  const [normal, long] = String(attack.distance ?? '').match(/\d+/g) ?? [];
  return [
    { id: 'range:near', label: 'An enemy within 5 feet of you', source: 'Range', dis: 1, defaultOn: false },
    ...(long ? [{ id: 'range:far', label: `Farther than ${normal} feet`, source: 'Range', dis: 1, defaultOn: false }] : []),
  ];
}

/** O acerto de perto num alvo sem defesa é crítico. */
export const landed = (outcome, near) => (outcome === 'hit' && near ? 'crit' : outcome);
