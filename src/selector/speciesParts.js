// =============================================================================
// speciesParts: o que a aba Species mostra de uma espécie, lido da forma do dado (DDL-0486)
// =============================================================================
// O QUE FAZ
//   Separa os traços de uma espécie dos parágrafos de contexto (idade, tamanho, idiomas), diz quais mudaram com a linhagem,
//   dá o ícone de um traço pelo que o texto faz, e resume cada linhagem pelo que ela tem de diferente das irmãs.
//
// FUNÇÕES
//   sentences(text): as frases de um texto.
//   traitIcon(text): o ícone pelo que o traço faz (voar, conjurar, resistir, enxergar no escuro, atacar).
//   traitsOf(race, base): os traços: { key, name, entries, changed }.
//   lineageLines(versions, base): Map nome -> o que só aquela linhagem dá, em frases.
//   artOf(race, entity, db): as imagens do livro, prontas para o visualizador.
//
// DECISÕES E ARMADILHAS
//   - Nada aqui tem nome de espécie: uma de 2014, uma de 2024 e uma que ainda não saiu passam pela mesma leitura; o que não
//     casa com regra nenhuma ganha o ícone genérico.
//   - A frase que todas as linhagens repetem ("You are the recipient of a legacy...") sai: ela não ajuda a escolher.
// -----------------------------------------------------------------------------

import { flatText, plainTags } from './blurb';
import { imgUrl } from '../components/common/media';

const CONTEXT = new Set(['age', 'alignment', 'size', 'speed', 'languages', 'language', 'creature type', 'ability score increase', 'ability score increases']);

const ICON_CUES = [
  [/darkvision|see (?:normally )?in (?:dim|dark)|blindsight|tremorsense|truesight/i, 'light'],
  [/\b(?:fly|flying|swim|climb|burrow) speed|teleport|your speed (?:increases|is)|\bdash\b/i, 'dash'],
  [/cantrip|\bspells?\b/i, 'stepSpells'],
  [/temporary hit points|regain(?:s)? (?:a number of )?hit points|hit point maximum/i, 'heal'],
  [/resistance to|immunity to|immune to|armor class|\bac\b/i, 'armorClass'],
  [/attack roll|unarmed strike|\bdamage\b/i, 'itemWeapon'],
  [/advantage on|saving throw|d20|reroll/i, 'dice'],
  [/proficien|expertise/i, 'proficiency'],
  [/\bfeat\b/i, 'originFeat'],
  [/size|large|small/i, 'move'],
];

/** O ícone de um traço, pelo que o texto dele faz. */
export function traitIcon(text) {
  return ICON_CUES.find(([re]) => re.test(text))?.[1] ?? 'sparkles';
}

/** Os traços de uma espécie, com o que a linhagem mudou. */
export function traitsOf(race, base = null) {
  const same = new Map((base?.entries ?? []).filter((e) => e?.name).map((e) => [e.name, JSON.stringify(e.entries)]));
  return (race?.entries ?? [])
    .filter((e) => e && typeof e === 'object' && e.name && !CONTEXT.has(String(e.name).toLowerCase()))
    .map((e, i) => {
      return {
        key: `${e.name}-${i}`,
        name: plainTags(e.name),
        entries: e.entries ?? [],
        changed: !!base && base !== race && same.get(e.name) !== JSON.stringify(e.entries),
      };
    });
}

const sentences = (text) => text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

/** O que só cada linhagem dá: as frases dos traços que ela troca, sem as que as irmãs repetem. */
export function lineageLines(versions, base = null) {
  const kept = new Set((base?.entries ?? []).filter((e) => e?.name).map((e) => `${e.name}${JSON.stringify(e.entries)}`));
  const own = versions.map((v) => [
    v.name,
    sentences(flatText((v.entries ?? []).filter((e) => e?.name && !CONTEXT.has(String(e.name).toLowerCase()) && !kept.has(`${e.name}${JSON.stringify(e.entries)}`)))),
  ]);
  const count = new Map();
  for (const [, list] of own) for (const s of new Set(list)) count.set(s, (count.get(s) ?? 0) + 1);
  return new Map(own.map(([name, list]) => {
    const special = list.filter((s) => versions.length < 2 || count.get(s) < versions.length);
    return [name, special.map((s) => s.replace(/^You are descended from [^:]*: /, '').replace(/^[(].*[)] /, '')).join(' ')];
  }));
}

/** As imagens do livro desta espécie. */
export function artOf(race, entity, db) {
  return (entity.fluff?.(race, db)?.images ?? []).filter((i) => i.href).map((i) => ({ src: imgUrl(i.href), credit: i.credit, alt: race.name }));
}
