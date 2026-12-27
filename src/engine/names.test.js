// =============================================================================
// names.test: o dado do nome
// =============================================================================
// O QUE FAZ
//   As listas nossas (tamanho, forma, nada repetido, nada do livro) e o sorteio: combina a nossa com a da fonte, não repete, e toda
//   espécie do SRD e do 5e.tools sai com um nome.
//
// FUNÇÕES
//   local(file): um arquivo da cópia local. many(options, n): vários sorteios.
//
// DECISÕES E ARMADILHAS
//   - O que depende da cópia local do 5e.tools é pulado sem ela (`DnD Source Material` não viaja com o clone).
// -----------------------------------------------------------------------------

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import srd from '../data/srdBundle.json';
import { NAME_LISTS } from './nameLists';
import { bookTables, drawName, peopleOf } from './names';

const DATA = 'DnD Source Material/5etools Source Code/data/';
const local = (file) => JSON.parse(readFileSync(DATA + file, 'utf8'));
const hasBook = existsSync(`${DATA}names.json`);
const many = (options, n = 200) => Array.from({ length: n }, () => drawName(options));

describe('as listas nossas', () => {
  it.each(Object.entries(NAME_LISTS))('%s: 30 nomes e 20 sobrenomes, sem repetir', (_, { first, last }) => {
    expect(new Set(first).size).toBe(30);
    expect(new Set(last).size).toBe(20);
    for (const w of [...first, ...last]) expect(w).toMatch(/^[A-Z][a-z]{1,13}$/);
  });

  it('nenhum nome serve a duas espécies', () => {
    const all = Object.values(NAME_LISTS).flatMap((l) => [...l.first, ...l.last]);
    expect(all.filter((w, i) => all.indexOf(w) !== i)).toEqual([]);
  });

  it('toda espécie do SRD tem a lista dela', () => {
    for (const r of srd.races.race) expect(peopleOf(r.name), r.name).not.toBe(null);
  });

  it.runIf(hasBook)('nada vem do livro', () => {
    const book = new Set(local('names.json').name.flatMap((n) => n.tables.flatMap((t) => t.table.map((r) => r.result))));
    expect(Object.values(NAME_LISTS).flatMap((l) => [...l.first, ...l.last]).filter((w) => book.has(w))).toEqual([]);
  });
});

describe('o sorteio', () => {
  it('sem a fonte: nome e sobrenome da espécie', () => {
    for (const name of many({ species: 'Dwarf' })) {
      const [first, last] = name.split(' ');
      expect(NAME_LISTS.Dwarf.first).toContain(first);
      expect(NAME_LISTS.Dwarf.last).toContain(last);
    }
  });

  it('com a fonte, combina os dois', () => {
    const names = { name: [{ name: 'Dwarf', tables: [{ option: 'Female', table: [{ result: 'Bookname' }] }, { option: 'Clan', table: [{ result: 'Bookclan' }] }, { option: 'Duergar Clan', table: [{ result: 'Deepclan' }] }] }] };
    const got = many({ species: 'Dwarf', db: { names } }, 400).map((n) => n.split(' '));
    const kinds = new Set(got.map(([a, b]) => `${a === 'Bookname'}|${b === 'Bookclan'}`));
    expect(kinds.size, 'as quatro combinações').toBe(4);
    expect(got.some(([, b]) => b === 'Deepclan'), 'o clã dos duergar é só deles').toBe(false);
    expect(many({ species: 'Duergar', db: { names } }).some((n) => n.endsWith('Deepclan'))).toBe(true);
  });

  it('não repete os últimos, nem o primeiro nome seguido', () => {
    const recent = [];
    for (let i = 0; i < 60; i += 1) {
      const name = drawName({ species: 'Elf', recent });
      expect(recent).not.toContain(name);
      expect(name.split(' ')[0]).not.toBe(recent.at(-1)?.split(' ')[0]);
      recent.push(name);
    }
  });

  it('parentes, quem não tem lista, e o texto de um NPC', () => {
    expect(['Half-Elf', 'Sea Elf', 'Half-Orc', 'Gnome (Deep)', 'Drow Priestess'].map(peopleOf)).toEqual(['Elf', 'Elf', 'Orc', 'Gnome', 'Elf']);
    expect(peopleOf('Sorcerer')).toBe(null);
    expect(NAME_LISTS.Human.first).toContain(drawName({ species: 'Tabaxi' }).split(' ')[0]);
    expect(drawName({})).toMatch(/^\S+ \S+$/);
  });

  it.runIf(hasBook)('com o livro inteiro, toda espécie do 5e.tools sai com um nome', () => {
    const db = { names: local('names.json') };
    for (const { name } of local('races.json').race) for (const got of many({ species: name, db }, 40)) expect(got, name).toMatch(/^\p{L}[\p{L}'’ -]+$/u);
    expect(bookTables('Githyanki', db.names).first).toHaveLength(2);
    expect(many({ species: 'Lizardfolk', db }, 5).every((n) => !NAME_LISTS.Human.last.includes(n.split(' ').at(-1)))).toBe(true);
  });
});
