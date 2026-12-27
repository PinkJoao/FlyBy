// =============================================================================
// buildHero: um personagem pronto, montado da receita como o guia montaria
// =============================================================================
// O QUE FAZ
//   Cada herói de `recipes.js` é uma lista de respostas às mesmas perguntas do guia. `buildHero` as responde uma a uma, põe o equipamento
//   da classe e as magias, e devolve um personagem comum, no nível pedido.
//
// FUNÇÕES
//   entryOf(choice, answer, old): a resposta na forma da ficha.
//   openQuestions(character, db): as perguntas de espécie, origem e classe, com as de dentro.
//   openRoot(c, from), setDeep(bag, path, entry): o saco de onde a pergunta nasce, e a resposta gravada no lugar dela.
//   answerAll(character, db, answers): responde até não sobrar pergunta com resposta na receita.
//   withKit(character, db, hero), withSpells(character, db, hero): a bolsa e as magias.
//   withForms(character, db, hero): as formas conhecidas do druida (sem elas o Wild Shape não abria no jogo).
//   heroFace(hero): o retrato e o crédito dele.
//   buildHero(hero, level, db): o personagem.
//
// DECISÕES E ARMADILHAS
//   - Monta na hora com o conteúdo da pessoa, em vez de guardar 48 fichas prontas: o herói segue as regras do app de hoje.
//   - Uma escolha que cresce com o nível (Weapon Mastery, invocações, magias) tem UMA lista, na ordem em que a pessoa aprende: cada nível
//     pega o começo dela, e por isso um nível sempre contém o anterior.
//   - Uma resposta por vez, sobre o personagem recém-mudado: a escolha de um talento abre perguntas novas.
//   - Faltar resposta não é erro aqui: a ficha abre com a pendência à vista. O teste (buildHero.test.js) garante que nada falta no SRD.
// -----------------------------------------------------------------------------

import { licensedPart } from '../data/portraitCatalog';
import { createCharacter, createClassEntry, totalLevel } from '../schema/character';
import { applyBackground, originChoicesFor, resolveBackground } from '../engine/backgrounds';
import { deriveFromDb, resolveClassObj, resolveRaceObj } from '../engine/resolve';
import { lineageLabel, raceLineages, speciesChoices } from '../engine/speciesData';
import { resolveItemObj } from '../engine/items';
import { isGoldOnlyOption, kitChooseAllows, parseStartingEquipment, startingKitCurrency, startingKitInventory } from '../engine/startingEquipment';
import { wildShapeOf } from '../engine/playForms';
import { buildClassChoices } from '../components/builder/classChoices';
import { originFeatChoices } from '../components/builder/originSetup';
import { questionsOf } from '../components/wizard/questions';

const ART = licensedPart().items;
const SUBCLASS_LEVEL = 3;
const ARCANA_LEVEL = 11;
const MOST = 80;

/** Uma resposta da receita na forma da ficha. */
function entryOf(choice, answer, old) {
  const list = [answer].flat();
  if (choice.pool?.type === 'ability') {
    const alts = choice.pool.alternatives ?? [];
    const alt = Math.max(0, alts.findIndex((a) => a.count === list.length && list.every((x) => a.from.includes(x))));
    return { kind: 'ability', alt, picks: list.map((ability) => ({ ability, amount: alts[alt].amount })) };
  }
  return { ...old, kind: choice.kind, picks: list.slice(0, choice.count ?? 1) };
}

/** As perguntas que o personagem ainda tem, na ordem do guia. */
export function openQuestions(character, db) {
  const out = [];
  const add = (path, choices, bag, put) => questionsOf(choices, bag, () => {}, { db, character, path }).forEach((q) => out.push({ ...q, put }));
  const { species, origin } = character;
  const base = resolveRaceObj(db, species.id, species.source);
  const race = resolveRaceObj(db, species.id, species.source, species.lineage);
  add('species/', speciesChoices({ db, baseRace: base, raceObj: race, lineage: species.lineage, level: totalLevel(character), bag: species.choices }), species.choices, (choices) => ({ ...character, species: { ...species, choices } }));
  if (origin.originFeat) add('feat/', originFeatChoices(character, db), origin.originFeat.choices, (choices) => ({ ...character, origin: { ...origin, originFeat: { ...origin.originFeat, choices } } }));
  add('origin/', originChoicesFor(origin, db), origin.choices, (choices) => ({ ...character, origin: { ...origin, choices } }));
  const [cls] = character.classes;
  add('class/', buildClassChoices(db, cls, character), cls.choices, (choices) => ({ ...character, classes: [{ ...cls, choices }] }));
  return out.filter((q) => q.left > 0);
}

/** Responde o que a receita sabe responder. */
function answerAll(character, db, answers) {
  let hero = character;
  for (let i = 0; i < MOST; i += 1) {
    const q = openQuestions(hero, db).find((x) => answers[x.id] !== undefined && ![x.bag[x.choice.id]?.picks ?? []].flat().includes([answers[x.id]].flat()[(x.choice.count ?? 1) - 1]));
    if (!q) return hero;
    const path = q.id.split('/').slice(1);
    const root = openRoot(hero, q.id.split('/')[0]);
    hero = q.put(setDeep(root, path, entryOf(q.choice, answers[q.id], q.bag[q.choice.id])));
  }
  return hero;
}

/** O saco de escolhas de onde a pergunta nasce. */
const openRoot = (c, from) => ({ species: c.species.choices, feat: c.origin.originFeat?.choices, origin: c.origin.choices, class: c.classes[0].choices })[from] ?? {};

/** Grava uma escolha no lugar dela: "id/talento/id". */
function setDeep(bag, [id, key, ...rest], entry) {
  if (key === undefined) return { ...bag, [id]: entry };
  return { ...bag, [id]: { ...bag[id], sub: { ...bag[id]?.sub, [key]: setDeep(bag[id]?.sub?.[key] ?? {}, rest, entry) } } };
}

/** A bolsa da classe e a do passado. */
function withKit(character, db, hero) {
  const [cls] = character.classes;
  const options = parseStartingEquipment(db, resolveClassObj(db, cls.classId, cls.source), resolveBackground(db, character.origin.background)).filter((o) => !isGoldOnlyOption(o));
  const option = options.find((o) => o.key === (hero.kit ?? 'A')) ?? options[0];
  if (!option) return character;
  const mine = [...(hero.kitPicks ?? []), hero.answers['origin/tool']].flat().filter(Boolean).map((name) => ({ name, raw: resolveItemObj(db, name, 'XPHB') }));
  const picks = {};
  (option.chooses ?? []).forEach((choose, i) => {
    const at = mine.findIndex((m) => m.raw && kitChooseAllows(choose, m.raw));
    if (at >= 0) picks[i] = [`${mine.splice(at, 1)[0].name}|XPHB`];
  });
  return { ...character, inventory: startingKitInventory(option, db, picks), currency: startingKitCurrency(option), meta: { ...character.meta, startingKit: option.key, startingKitPicks: picks } };
}

/** Os truques e as magias da classe. */
function withSpells(character, db, hero) {
  const level = totalLevel(character);
  const origin = deriveFromDb(character, db).spellcasting?.origins?.find((o) => o.kind === 'class');
  if (!origin) return character;
  const spells = [...(hero.cantrips ?? []).slice(0, origin.cantripLimit), ...(hero.spells ?? []).slice(0, origin.prepareLimit), ...(level >= ARCANA_LEVEL ? hero.arcana ?? [] : [])].map((id) => ({ id, source: 'XPHB' }));
  return { ...character, classes: [{ ...character.classes[0], spells }] };
}

/** As formas conhecidas do Wild Shape, tantas quanto o nível dá. */
function withForms(character, db, hero) {
  const limits = hero.forms ? wildShapeOf(db, character.classes[0]) : null;
  return limits ? { ...character, wildShapeForms: hero.forms.slice(0, limits.known).map((name) => ({ name, source: 'XMM' })) } : character;
}

/** O retrato do herói, com o crédito do artista. */
export function heroFace(hero) {
  const item = hero.portrait ? ART.find((x) => x.id === `${hero.portrait}.webp`) : null;
  return { portrait: item?.url ?? null, portraitCredit: item?.credit ?? null };
}

/**
 * O herói neste nível, um personagem comum.
 * @param {object} hero   uma receita de recipes.js
 * @param {number} level
 * @param {object} db
 */
export function buildHero(hero, level, db) {
  const c = createCharacter({ name: hero.name, scoreMethod: 'standard-array' });
  const cls = { ...createClassEntry(true), classId: hero.classId, source: 'XPHB', level };
  if (level >= SUBCLASS_LEVEL) Object.assign(cls, { subclassId: hero.subclass, subclassSource: 'XPHB' });
  const line = hero.lineage && raceLineages(db, resolveRaceObj(db, hero.species, 'XPHB')).find((v) => lineageLabel(v.name).startsWith(hero.lineage));
  const blank = { ...c, classes: [cls], scores: { ...hero.scores }, species: { id: hero.species, source: 'XPHB', lineage: line?.name ?? null, choices: {} } };
  const origin = applyBackground({ ...blank.origin, choices: {} }, resolveBackground(db, { id: hero.background, source: 'XPHB' }), db, { classId: hero.classId });
  const [two, one] = hero.boosts;
  const born = { ...blank, origin: { ...origin, abilityBoosts: [{ ability: two, amount: 2 }, { ability: one, amount: 1 }] }, identity: { ...blank.identity, ...hero.identity } };
  const made = answerAll(born, db, hero.answers);
  const done = withForms(withSpells(withKit(made, db, hero), db, hero), db, hero);
  return { ...done, meta: { ...done.meta, ...heroFace(hero), creating: false } };
}
