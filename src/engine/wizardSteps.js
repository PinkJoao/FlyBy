// =============================================================================
// wizardSteps: as paradas da criação guiada (Character Guidance)
// =============================================================================
// O QUE FAZ
//   Decide QUAIS paradas de criação existem para um personagem e o ESTADO de cada
//   uma; não desenha tela (isso é components/wizard). As telas escrevem no MESMO
//   `character` e derivam pelo mesmo engine: o guia nunca é uma segunda fonte de
//   verdade da mecânica.
//
//   Cada parada: { id, name, title, icon, lead, need, status(character, derived) } com status
//   'complete', 'incomplete', 'optional' ou 'info'. O status alimenta a estrada, o botão
//   principal e a Revisão, que não é uma parada: o shell a acrescenta no fim.
//
// FUNÇÕES
//   hasClass(c), nameSet(c), toldOf(c): utilitários (tem classe, tem nome, quantos campos da personalidade).
//   classSpellOrigins(d), hasCantrips(d), hasClassPrepared(d), cantripsFull(d),
//     preparedFull(d): o estado das magias de CLASSE.
//   scoresTouched(c), boostsComplete(c): atributos (também usados pelo
//     guidancePendencies do botão do guia).
//   subclassLevelOf(c), pendingSubclassClass(c): a pendência de subclasse.
//   buildCreateSteps(character, derived, ctx): as paradas relevantes, na ordem.
//
// DECISÕES E ARMADILHAS
//   - Dez a treze paradas no lugar de vinte telas: o talento, as perícias e as ferramentas são do Background;
//     truques e magias, uma parada só; história e alinhamento, o "Tell more" do nome. Os bônus voltaram a ter a parada
//     deles: no guia, menos coisa por tela vale mais do que menos telas. `skip: false` tira o botão Skip. As
//     telas só de texto viraram a frase do alto (`lead`), que aceita as marcas do 5e.tools ({@variantrule ...}).
//   - As escolhas de feature (`features`) seguem à parte, depois do Gear: a Expertise do Rogue só pode vir depois das
//     perícias.
//   - Completo é PROFUNDO: espécie com linhagem e todas as sub-escolhas, talento com as dele, kit com os itens a
//     escolher. Essas flags precisam do db e vêm do `ctx`; sem ctx, cai no check raso.
//   - Magia de espécie ou talento não abre parada (não há o que ESCOLHER): só as origens de CLASSE contam.
//   - A parada de subclasse só aparece para quem já passou do nível dela.
//   - `need` diz o que falta AGORA (o texto do botão principal, que leva até lá).
//   - O guia leve de fixup e level-up precisa do db e mora em components/wizard/fixupSteps.js.
// -----------------------------------------------------------------------------

const hasClass = (c) => (c?.classes ?? []).some((x) => x.classId);
const toldOf = (c) => ['personality', 'ideals', 'bonds', 'flaws', 'backstory', 'alignment'].filter((k) => c?.identity?.[k]).length;
const nameSet = (c) => !!c?.meta?.name && c.meta.name !== 'New Character';

const classSpellOrigins = (d) => (d?.spellcasting?.origins ?? []).filter((o) => o.kind === 'class');
const hasCantrips = (d) => classSpellOrigins(d).some((o) => o.cantripLimit > 0);
const hasClassPrepared = (d) => classSpellOrigins(d).some((o) => o.prepareLimit > 0);
const cantripsFull = (d) =>
  classSpellOrigins(d).filter((o) => o.cantripLimit > 0).every((o) => (o.cantrips?.length ?? 0) >= o.cantripLimit);
const preparedFull = (d) =>
  classSpellOrigins(d).filter((o) => o.prepareLimit > 0).every((o) => (o.prepared?.length ?? 0) >= o.prepareLimit);

const DEFAULT_SCORE = 10;
/** O jogador mexeu nos scores base? */
export const scoresTouched = (c) => {
  const m = c?.scoreMethod?.type;
  if (m && m !== 'manual') return true;
  return Object.values(c?.scores ?? {}).some((v) => v !== DEFAULT_SCORE);
};
/** Todo boost do background tem atributo escolhido? */
export const boostsComplete = (c) => {
  const b = c?.origin?.abilityBoosts ?? [];
  return b.length > 0 && b.every((x) => x.ability);
};

/** O nível em que a classe ganha subclasse. */
const subclassLevelOf = (c) => c?.rulesConfig?.subclassLevel ?? 3;
/** Uma classe no nível de subclasse sem subclasse escolhida, ou null. */
export const pendingSubclassClass = (c) =>
  (c?.classes ?? []).find((x) => x.classId && x.level >= subclassLevelOf(c) && !x.subclassId) ?? null;

const CREATE_CATALOG = [
  {
    id: 'start',
    name: 'Start',
    icon: 'featRest',
    title: 'Someone waves you over to the fire',
    lead: 'Who are you? Let us find out together. Nothing here is set in stone: every choice can change later, on the sheet.',
    when: () => true,
    status: () => 'info',
  },
  {
    id: 'class',
    name: 'Class',
    icon: 'originClass',
    title: 'What do you do best?',
    lead: 'Your class is how you fight and what you learn as you grow.',
    need: () => 'Choose a class',
    when: () => true,
    status: (c) => (hasClass(c) ? 'complete' : 'incomplete'),
  },
  {
    id: 'subclass',
    name: 'Subclass',
    icon: 'stepFeatures',
    title: 'What is your specialty?',
    lead: 'It shapes most of what your class gives you from here on.',
    need: () => 'Choose a subclass',
    when: (c) => (c?.classes ?? []).some((x) => x.classId && x.level >= subclassLevelOf(c)),
    status: (c) => (pendingSubclassClass(c) ? 'incomplete' : 'complete'),
  },
  {
    id: 'species',
    name: 'Species',
    icon: 'originSpecies',
    title: 'What are you?',
    lead: 'Your species gives you a size, a speed and traits that are always with you.',
    need: (c) => (c?.species?.id ? 'Finish the species choices' : 'Choose a species'),
    when: () => true,
    status: (c, d, ctx) => (c?.species && (ctx?.speciesComplete ?? true) ? 'complete' : 'incomplete'),
  },
  {
    id: 'background',
    name: 'Background',
    icon: 'stepStory',
    title: 'What did you do before this?',
    lead: 'Your past leaves you a feat, two skills and a tool. Take one from the books, or build your own.',
    need: (c, d, ctx) => {
      if (!c?.origin?.originFeat) return 'Choose an origin feat';
      return ctx?.originFeatComplete === false ? 'Finish the feat choices' : 'Choose your proficiencies';
    },
    when: () => true,
    status: (c, d, ctx) => {
      const feat = c?.origin?.originFeat && (ctx?.originFeatComplete ?? true);
      return feat && ctx?.proficienciesComplete ? 'complete' : 'incomplete';
    },
  },
  {
    id: 'abilities',
    asks: true,
    name: 'Abilities',
    icon: 'stepAbilities',
    title: 'What are you made of?',
    lead: 'Six {@variantrule Ability Score and Modifier|XPHB|ability scores} stand behind every roll you make.',
    need: () => 'Set your ability scores',
    when: () => true,
    status: (c) => (scoresTouched(c) ? 'complete' : 'incomplete'),
  },
  {
    id: 'boosts',
    asks: true,
    name: 'Boosts',
    icon: 'stepBoosts',
    title: 'What did your past make you better at?',
    lead: 'Your background raises two or three of the scores you just set.',
    need: () => 'Choose your boosts',
    when: () => true,
    status: (c) => (boostsComplete(c) ? 'complete' : 'incomplete'),
  },
  {
    id: 'equipment',
    asks: true,
    name: 'Gear',
    icon: 'stepGear',
    title: 'What do you carry?',
    lead: 'Your class packs a bag for you. Or take the gold and buy your own.',
    need: (c) => (c?.meta?.startingKit ? 'Finish your kit' : 'Choose your gear'),
    when: () => true,
    status: (c, d, ctx) => (c?.meta?.startingKit && (ctx?.kitComplete ?? true) ? 'complete' : 'incomplete'),
  },
  {
    id: 'features',
    asks: true,
    name: 'Class choices',
    icon: 'stepFeatures',
    title: 'What can only you do?',
    lead: 'The choices your class gives you right away.',
    need: () => 'Make the class choices',
    when: (c, d, ctx) => hasClass(c) && !!ctx?.hasFeatureChoices,
    status: (c, d, ctx) => (ctx?.featuresComplete ? 'complete' : 'incomplete'),
  },
  {
    id: 'spells',
    asks: true,
    name: 'Spells',
    icon: 'stepSpells',
    title: 'What magic do you know?',
    lead: 'Cantrips are free, as often as you like. Every other spell spends a spell slot.',
    need: (c, d) => (cantripsFull(d) ? 'Choose your spells' : 'Choose your cantrips'),
    when: (c, d) => hasCantrips(d) || hasClassPrepared(d),
    status: (c, d) => (cantripsFull(d) && preparedFull(d) ? 'complete' : 'incomplete'),
  },
  {
    id: 'identity',
    name: 'Name',
    icon: 'portrait',
    title: 'What do they call you?',
    lead: 'A name and a face. Both can change later, on the sheet.',
    skip: false,
    when: () => true,
    status: (c) => (nameSet(c) ? 'complete' : 'optional'),
  },
  {
    id: 'personality',
    asks: true,
    name: 'Personality',
    icon: 'traitPersonality',
    title: 'What do people remember about you?',
    skip: false,
    when: () => true,
    status: (c) => (toldOf(c) ? 'complete' : 'optional'),
  },
];

/**
 * As paradas de criação relevantes para o personagem, na ordem.
 * @param {object} character
 * @param {object} derived
 * @param {{ hasFeatureChoices?: boolean }} [ctx]
 * @returns {Array<{id,name,title,icon,lead,need,status:Function}>}
 */
export function buildCreateSteps(character, derived, ctx = {}) {
  return CREATE_CATALOG.filter((s) => s.when(character, derived, ctx)).map((s) => ({
    id: s.id,
    name: s.name,
    title: s.title,
    icon: s.icon,
    lead: s.lead,
    skip: s.skip,
    asks: s.asks,
    need: s.need?.(character, derived, ctx),
    status: (c, d) => s.status(c, d, ctx),
  }));
}
