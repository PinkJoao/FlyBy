// =============================================================================
// gifts: o que um personagem faz em outro da mesa
// =============================================================================
// O QUE FAZ
//   Diz quem uma magia, uma feature ou a ação Help alcança, quantos, e o que cai na ficha de cada um: um efeito com a duração dele, o fim de uma
//   condição, a volta de quem morreu, a forma de uma fera, um item. Cada coisa é um pedido (engine/sessionAsk), o mesmo que o mestre manda.
//
// FUNÇÕES
//   giftOfSpell(spell, { raw, level }): o que a magia dá a outro, ou null: { limit, single, self, choice, form, asksOf({ choice, level, origin }) }.
//     `limit` é quantas criaturas ela alcança nesse círculo; `self`, se quem lança pode se escolher; `choice`, a pergunta antes ({ message, options }).
//   giftOfFeature(name, catalog): o mesmo, das features que dão algo a um aliado (Bardic Inspiration), ou null.
//   helpAsks({ skill, mark }): o que o Help dá: vantagem no próximo teste da perícia, ou no próximo ataque contra o alvo.
//   itemAsk(entry): o item que passa de uma ficha a outra; GIVE_INSPIRATION, a Heroic Inspiration.
//   limitText(gift): "Who gets it (up to 3)".
//   giftId(id, n), endId(id, n), askIdFor(id, to): o nome de cada pedido, o mesmo nos dois aparelhos sem ninguém guardar nada.
//   giftSent({ to, asks, from }): os pedidos prontos ({ to, ask }), um por pessoa e por coisa. endAsk(gift, n): o fim do que foi dado.
//   liveGift(gift, state): o que foi dado ainda vale? Não, se a concentração que o sustentava acabou ou a vez de quem deu voltou.
//   Por dentro: condition(id), o fim de uma condição como pedido; cures(message, list), a pergunta de qual acaba. touchesOther(raw, spell), a magia fora do registro cujo texto a põe numa criatura disposta.
//
// DECISÕES E ARMADILHAS
//   - O efeito vai pelo NOME da magia, com a escolha e o círculo: a ficha que recebe monta o dela pelo próprio registro (engine/playEffects), e nada
//     do texto de um livro atravessa a ligação.
//   - Quem dá é quem sabe quando acaba (a concentração, a vez dele): a ficha dele manda o fim. A duração em rodadas conta na ficha de quem recebeu.
//   - O limite é um aviso na janela, nunca uma trava.
//   - Polymorph pede o sim de quem vai mudar de forma: é a regra ("willing creature") e muda a ficha inteira.
//   - A magia que o registro não conhece vai com o nome e a duração, sem conta: a pessoa lê o texto.
// -----------------------------------------------------------------------------

import { spellGiftOf } from './playEffects';
import { SKILL_NAME } from './proficiency';

/** Quantas criaturas, e quantas a mais por círculo acima do dela. */
const REACH = {
  bless: [3, 1], aid: [3, 1], 'beacon of hope': [20, 0], 'feather fall': [5, 0], 'water breathing': [10, 0], 'water walk': [10, 0], 'wind walk': [11, 0], 'telepathic bond': [8, 0], "heroes' feast": [12, 0],
  'animal shapes': [20, 0],
  fly: [1, 1], invisibility: [1, 1], longstrider: [1, 1], jump: [1, 1], heroism: [1, 1], 'enhance ability': [1, 1], 'freedom of movement': [1, 1], 'spider climb': [1, 1], 'gaseous form': [1, 1], 'intellect fortress': [1, 1], 'protection from evil and good': [1, 1],
};
const ALL = 20;
const condition = (id) => [{ what: 'condition', condition: id, level: 0 }];
const cures = (message, list) => ({ message, options: list.map((c) => ({ label: c, value: c.toLowerCase() })) });

/** As magias que mexem na ficha de outro sem deixar um efeito ligado. */
const DEEDS = {
  'spare the dying': { asks: () => [{ what: 'stable' }] },
  revivify: { asks: () => [{ what: 'revive', amount: 1 }] },
  'raise dead': { asks: () => [{ what: 'revive', amount: 1 }] },
  resurrection: { asks: () => [{ what: 'revive', amount: 9999 }] },
  'true resurrection': { asks: () => [{ what: 'revive', amount: 9999 }] },
  reincarnate: { asks: () => [{ what: 'revive', amount: 9999 }] },
  'lesser restoration': { self: true, choice: cures('Which condition ends?', ['Blinded', 'Deafened', 'Paralyzed', 'Poisoned']), asks: ({ choice }) => condition(choice) },
  'greater restoration': {
    self: true,
    choice: { message: 'What does it end?', options: [{ label: 'Charmed', value: 'charmed' }, { label: 'Petrified', value: 'petrified' }, { label: '1 level of Exhaustion', value: 'exhaustion' }] },
    asks: ({ choice }) => (choice === 'exhaustion' ? [{ what: 'condition', condition: choice, level: 0, less: 1 }] : condition(choice)),
  },
  polymorph: { self: true, form: 'polymorph', asks: ({ beast }) => (beast ? [{ what: 'form', rule: 'polymorph', beast }] : []) },
  'true polymorph': { self: true, form: 'true polymorph', asks: ({ beast }) => (beast ? [{ what: 'form', rule: 'true polymorph', beast }] : []) },
  'animal shapes': { self: true, form: 'animal shapes', asks: ({ beast }) => (beast ? [{ what: 'form', rule: 'animal shapes', beast }] : []) },
};

const FEATURES = {
  'bardic inspiration': {
    asks: ({ catalog }) => {
      const die = catalog?.rollData?.['scale.bard.inspiration'] ?? '1d6';
      return [{
        what: 'effect',
        modifier: { label: 'Bardic Inspiration', once: true, notes: [`Once within the next hour: add ${die} to a D20 Test you just failed`], effects: [{ targets: ['attack', 'check', 'save'], formula: String(die), optional: true, label: 'Bardic Inspiration' }] },
      }];
    },
  },
  musician: { limit: ALL, asks: () => [{ what: 'inspire' }] },
};

export const GIVE_INSPIRATION = { what: 'inspire' };

/** O texto põe a magia numa criatura disposta, sem ataque, salvaguarda nem dano? */
function touchesOther(raw, spell) {
  const m = spell.mechanics ?? {};
  if (!raw || m.attack || m.save || m.damage?.dice || m.heal?.dice || (raw.miscTags ?? []).includes('SMN')) return false;
  if ((raw.duration ?? []).every((d) => d.type === 'instant')) return false;
  return /willing creature|creature you touch|you touch (?:a|one|up to)[^.]{0,30} creature|friendly creature/i.test(JSON.stringify(raw.entries ?? []));
}

/** O que uma magia dá a outro, ou null. */
export function giftOfSpell(spell, { raw = null, level = spell?.level ?? 0 } = {}) {
  const name = String(spell?.name ?? '').toLowerCase();
  const curated = spellGiftOf(spell);
  const deed = DEEDS[name];
  if (!curated && !deed && !touchesOther(raw, spell)) return null;
  const [base, more] = curated?.aura ? [ALL, 0] : REACH[name] ?? [1, 0];
  const limit = base + more * Math.max(0, level - (spell.level ?? 0));
  const rounds = spell.durationRounds ?? null;
  const plain = { label: spell.name, notes: ['The spell says what it does'], effects: [] };
  return {
    limit,
    single: limit === 1 && more === 0,
    self: deed ? !!deed.self : true,
    aura: !!curated?.aura,
    choice: deed?.choice ?? null,
    form: deed?.form ?? null,
    asksOf: (x) => (deed ? deed.asks(x) : [{
      what: 'effect',
      ...(curated ? { spell: spell.name, ctx: { choice: x.choice ?? null, level: x.level ?? spell.level, mod: x.origin?.abilityMod ?? 0 } } : {}),
      modifier: { ...(curated ? { label: spell.name } : plain), ...(rounds ? { rounds } : {}) },
    }]),
  };
}

/** O que uma feature dá a outro, ou null. */
export function giftOfFeature(name, catalog) {
  const entry = FEATURES[String(name ?? '').toLowerCase()];
  return entry ? { limit: entry.limit ?? 1, single: !entry.limit, self: false, choice: null, form: null, asksOf: () => entry.asks({ catalog }) } : null;
}

/** O que o Help dá: um teste, ou o ataque contra alguém. */
export function helpAsks({ skill = null, tool = null, mark = null }) {
  const effect = mark
    ? { targets: ['attack'], mode: 'advantage', onMark: true, optional: true, label: 'Help', note: 'The next attack against the target' }
    : skill ? { targets: [`skill:${skill}`], mode: 'advantage', label: 'Help' } : { targets: ['check'], mode: 'advantage', optional: true, label: 'Help', ...(tool ? { note: tool } : {}) };
  const what = mark ? `Advantage on your next attack roll against ${mark.name}` : `Advantage on your next check with ${skill ? SKILL_NAME[skill] : tool ?? 'the task'}`;
  return [{ what: 'effect', modifier: { label: 'Help', once: true, ...(mark ? { mark } : {}), notes: [what], effects: [effect] } }];
}

/** O item, sem o que só vale na ficha de quem o dá. */
export function itemAsk(entry, quantity = 1) {
  const given = { ...entry, quantity };
  for (const own of ['uid', 'equipped', 'attuned', 'container', ...(entry.customImg?.length > 500 ? ['customImg'] : [])]) delete given[own];
  return { what: 'item', entry: given };
}

/** O rótulo do campo de quem recebe. */
export const limitText = (gift) => (gift.limit > 1 && gift.limit < ALL ? `Who gets it (up to ${gift.limit})` : gift.aura ? 'Who is in it' : 'Who gets it');

export const giftId = (id, n) => `${id}|${n}`;
export const endId = (id, n) => `${id}|end${n}`;

/** O nome de um pedido na ficha de cada pessoa. */
export const askIdFor = (id, to) => `${id}|${to.slice(0, 8)}`;

/** Os pedidos de um presente, um por pessoa e por coisa. */
export function giftSent({ to, asks, from }) {
  return to.flatMap((who) => asks.map((ask) => ({ to: who, ask: { ...ask, id: askIdFor(ask.id, who), from, ...(ask.of ? { of: ask.of.map((id) => askIdFor(id, who)) } : {}) } })));
}

/** O fim do que foi dado, como pedido. */
export const endAsk = (gift, n) => ({ id: endId(gift.id, n), what: 'end', label: gift.label, of: Array.from({ length: gift.asks }, (_, i) => giftId(gift.id, i)) });

/** O que foi dado ainda vale? */
export function liveGift(gift, state) {
  return gift.conc ? state.concentration?.castId === (gift.by ?? gift.id) : !!state.combat && state.combat.round <= gift.round;
}
