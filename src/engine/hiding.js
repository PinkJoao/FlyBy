// =============================================================================
// hiding: ficar escondido, e o que revela alguém
// =============================================================================
// O QUE FAZ
//   A ação Hide pede DC 15 de Stealth e, no sucesso, dá a condição Invisible enquanto a pessoa segue escondida. Aqui isso vira o efeito
//   "Hidden", na ficha do jogador e no monstro, e o ataque ou a magia que o encerra. A Invisibility, a magia, acaba do mesmo jeito.
//
// FUNÇÕES
//   HIDE_DC: 15. hiddenModifier(total): o efeito de quem se escondeu; o total é a CD de quem o procura.
//   hideOps(state, total): as operações na ficha, ou nenhuma se não chegou a 15.
//   revealed(modifiers, kind): os efeitos que uma ação encerra. `kind`: o tipo do evento.
//   firstOnly(effect): o efeito não passa do primeiro ataque de vários?
//   reveal(state, event): o evento da ficha com o que ele encerrou.
//
// DECISÕES E ARMADILHAS
//   - Quem ataca escondido ainda tem a Advantage daquele ataque: o efeito sai no mesmo evento, depois da rolagem.
//   - As operações do fim vão antes das do evento: uma magia de concentração lançada agora não pode ser apagada pelo fim da Invisibility.
//   - Uma magia sem componente Verbal não revela quem se escondeu; o app encerra assim mesmo e o desfazer resolve, porque é raro.
//   - O dano só encerra a Invisibility ("deals damage"); de quem se escondeu, o ataque já cuidou.
// -----------------------------------------------------------------------------

import { endConcentrationOps, makeModifier } from './playEffects';

export const HIDE_DC = 15;
const ENDS = {
  Hidden: ['attack', 'cast'],
  Invisibility: ['attack', 'cast', 'damageRoll'],
};

/** O efeito de quem se escondeu. */
export const hiddenModifier = (total) => makeModifier({
  label: 'Hidden',
  source: 'feature',
  notes: [`Invisible while you stay hidden: attack rolls against you have Disadvantage. It takes a DC ${total} Perception check to find you`, 'Ends when you attack, cast a spell, make noise or are found'],
  effects: [{ targets: ['attack', 'initiative'], mode: 'advantage', label: 'Hidden' }],
});

/** As operações de um Hide que deu certo. */
export function hideOps(state, total) {
  if (total < HIDE_DC) return [];
  return [...(state.modifiers ?? []).filter((m) => m.label === 'Hidden').map((m) => ({ op: 'modifier', remove: m.id })), { op: 'modifier', add: hiddenModifier(total) }];
}

/** Os efeitos que uma ação encerra. */
export const revealed = (modifiers, kind) => (modifiers ?? []).filter((m) => Object.hasOwn(ENDS, m.label) && ENDS[m.label].includes(kind));

/** Um efeito de rolagem que só vale no primeiro ataque: o de uma vez só, e o de quem estava escondido. */
export const firstOnly = (effect) => !!effect.once || revealed([{ label: effect.source }], 'attack').length > 0;

/** O evento com o que ele revelou. */
export function reveal(state, event) {
  const kind = event.kind === 'use' && event.payload?.attack ? 'attack' : event.kind;
  const over = revealed(state.modifiers, kind);
  if (!over.length) return event;
  const ops = over.flatMap((m) => (m.concentration && state.concentration?.name === m.label ? endConcentrationOps(state) : [{ op: 'modifier', remove: m.id }]));
  return { ...event, ops: [...ops, ...event.ops], payload: { ...event.payload, revealed: over.map((m) => `${m.label} ends`) } };
}
