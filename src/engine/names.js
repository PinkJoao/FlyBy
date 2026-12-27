// =============================================================================
// names: o sorteio de um nome para o personagem
// =============================================================================
// O QUE FAZ
//   Um nome e um sobrenome da espécie, das nossas listas (nameLists.js) combinadas com as da fonte da pessoa, quando ela tem o
//   `names.json` do 5e.tools: o nome pode vir de uma e o sobrenome da outra.
//
// FUNÇÕES
//   peopleOf(species): a lista nossa que serve à espécie (a própria, ou a parente), ou null.
//   speciesText(character): a espécie da ficha, com a linhagem, para os de baixo.
//   bookTables(species, book): { first, last } da fonte, cada um uma lista de tabelas.
//   drawName({ species, db, recent, rng }): um nome que não está em `recent` nem repete o primeiro nome do último.
//
// DECISÕES E ARMADILHAS
//   - Metade das vezes a nossa lista, metade a do livro: juntas num saco só, as 1.700 do Human do livro engoliam as nossas.
//   - Uma espécie que nem nós nem a fonte temos usa a do Human; a que só o livro tem (Gith, Lizardfolk) fica com um nome só, sem sobrenome.
//   - `species` pode ser um texto solto: o NPC do mestre passa o tipo e o nome do bloco ("Drow Priestess"). Por isso as fronteiras de
//     palavra: "Sorcerer" tem "orc" dentro.
// -----------------------------------------------------------------------------

import { NAME_LISTS } from './nameLists';

const KIN = [
  ['Elf', /\belf\b|eladrin|shadar-kai|\bdrow\b|khoravar/i],
  ['Orc', /\borc\b/i],
  ['Dwarf', /dwarf|duergar/i],
  ['Halfling', /halfling|kender|kithkin/i],
  ['Gnome', /gnome/i],
  ['Dragonborn', /dragonborn|dracthyr/i],
  ['Goliath', /goliath|firbolg/i],
  ['Tiefling', /tiefling/i],
  ['Aasimar', /aasimar/i],
  ['Human', /\bhuman\b/i],
];

/** A lista nossa que serve à espécie, ou null. */
export function peopleOf(species) {
  return KIN.find(([, re]) => re.test(species ?? ''))?.[0] ?? null;
}

/** A espécie da ficha, com a linhagem. */
export function speciesText(character) {
  return [character?.species?.lineage, character?.species?.id].filter(Boolean).join(' ');
}

/** As tabelas da fonte para a espécie: nomes e sobrenomes. */
export function bookTables(species, book) {
  const own = peopleOf(species);
  const text = String(species ?? '').toLowerCase();
  const people = (book?.name ?? []).find((n) => (own ? peopleOf(n.name) === own : text.includes(String(n.name).toLowerCase())));
  const out = { first: [], last: [] };
  const tables = people?.tables ?? [];
  const branch = (t) => String(t.option ?? '').split(/[ ,]/)[0].toLowerCase();
  const mine = tables.filter((t) => branch(t).length > 4 && text.includes(branch(t)));
  for (const t of mine.length ? mine : tables) {
    const option = String(t.option ?? '');
    if (!mine.length && /duergar/i.test(option)) continue;
    const list = (t.table ?? []).map((r) => String(r?.result ?? '').replace(/\s*\(.*$/, '')).filter((r) => /^\p{L}[\p{L}'’ -]*$/u.test(r));
    if (list.length) out[/clan|family|surname/i.test(option) ? 'last' : 'first'].push(list);
  }
  if (mine.length && !out.first.length) out.first = bookTables(own, book).first;
  return out;
}

/**
 * Um nome para a espécie.
 * @param {{ species?: string, db?: object, recent?: string[], rng?: () => number }} options
 * @returns {string}
 */
export function drawName({ species = '', db = null, recent = [], rng = Math.random } = {}) {
  const one = (list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const book = bookTables(species, db?.names);
  const own = NAME_LISTS[peopleOf(species) ?? (book.first.length ? '' : 'Human')] ?? { first: [], last: [] };
  const part = (kind) => {
    const [mine, theirs] = [own[kind], book[kind]];
    if (theirs.length && (!mine.length || rng() < 0.5)) return one(one(theirs));
    return mine.length ? one(mine) : '';
  };
  const [used, before] = [new Set(recent), recent.at(-1)?.split(' ')[0]];
  let name = '';
  for (let i = 0; i < 40; i += 1) {
    name = [part('first'), part('last')].filter(Boolean).join(' ');
    if (!used.has(name) && name.split(' ')[0] !== before) break;
  }
  return name;
}
