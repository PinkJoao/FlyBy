// =============================================================================
// reactions: a que momento cada reação serve, lido no texto
// =============================================================================
// O QUE FAZ
//   Lê no texto o que dispara uma reação: ser acertado, tomar dano ou ver alguém conjurar. É o que decide se um aviso com tempo aparece, e com que
//   nome. Quem pode usar qual agora está em engine/reactionsNow.
//
// FUNÇÕES
//   triggerOf(text, { me, more }): { hit, damage, cast, wards, types, reach }; `me` é como o texto chama quem reage (YOU, ou NAMED para o bloco de
//     um monstro), e `more`, o que vem depois do disparo, só para saber se corta o dano.
//   fits(reaction, moment, { types, reach }): se serve ao momento ('hit', 'damage' ou 'cast'). namesFor(list, moment, facts): os nomes das que servem.
//
// DECISÕES E ARMADILHAS
//   - O texto decide, não uma lista de nomes: a reação de um livro novo entra sozinha. A que ele não deixa claro fica no botão Reaction, sem aviso.
//   - A que corta o dano (Absorb Elements, Uncanny Dodge) serve já no acerto: depois do dano, a conta teria de ser refeita.
//   - A que fala do dano de certos tipos só serve se o golpe tem um deles.
//   - "A creature within 5 feet of you is hit" não é quem reage: só conta "you are", ou "you or a creature".
// -----------------------------------------------------------------------------

import { DAMAGE_TYPES } from './playEffects';

export const YOU = { hit: "you(?:'re| are)|you or an?(?:other)? [^.]*? is", take: 'you take|you or an?(?:other)? [^.]*? takes', it: 'you|yourself' };
const WHO = "the [\\w' -]{3,40}?";
export const NAMED = { hit: `${WHO} is`, take: `${WHO} takes`, it: `it|${WHO}` };

export function triggerOf(text, { me = YOU, more = '' } = {}) {
  const has = (source, where = text) => new RegExp(source, 'i').test(where);
  const damage = has(`\\b(?:${me.take})\\b[^.]*\\bdamage`) || has('response to (?:you or [^.]* )?(?:taking|being) damage') || has(`\\bdamage to (?:${me.it})\\b`);
  return {
    hit: has(`\\b(?:${me.hit}) (?:hit|targeted|attacked) by`) || has(`\\b(?:hits?|attacks?) (?:${me.it})\\b`) || has(`\\battack(?: roll)? against (?:${me.it})\\b`),
    damage,
    cast: has('\\bcreature\\b[^.]*\\b(?:casting|casts|starts to cast) a spell'),
    wards: damage && has('reduce|halve|half|resistance|immunity', `${text} ${more}`),
    types: DAMAGE_TYPES.filter((t) => has(`\\b${t}\\b`)),
    reach: has('melee attack') ? 'melee' : has('ranged attack') ? 'ranged' : null,
  };
}

export function fits(r, moment, { types = null, reach = null } = {}) {
  if (moment === 'cast') return !!r.cast;
  if (r.types.length && types && !types.some((t) => r.types.includes(t))) return false;
  if (moment === 'damage') return r.damage && !r.hit;
  return (r.hit && (!r.reach || !reach || r.reach === reach)) || (r.damage && r.wards);
}

export const namesFor = (list, moment, facts) => [...new Set((list ?? []).filter((r) => fits(r, moment, facts)).map((r) => r.name))];
