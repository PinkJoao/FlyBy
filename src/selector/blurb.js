// =============================================================================
// blurb: a frase que diz para que serve uma opção, tirada do dado
// =============================================================================
// O QUE FAZ
//   O texto curto que os cards do seletor e as escolhidas mostram: o que a perícia faz, em que atributo ela se apoia, o que
//   a ferramenta permite, quem fala o idioma. Nada é escrito por nós: é o texto do livro, sem as tags do 5etools.
//
// FUNÇÕES
//   cut(text, max): corta numa palavra. paragraph(entries): o primeiro texto corrido.
//   plainTags(text): o texto sem as tags ("{@variantrule Size|XPHB}" vira "Size", "{@dc 15}" vira "DC 15").
//   flowOf(entries, say): junta os textos de uma árvore de entries, com o nome das partes e sem as tabelas, cada um passado por `say`.
//   flatText(entries): o texto corrido, sem as tags; taggedText(entries): o mesmo, com elas, para os links seguirem tocáveis.
//   blurbOf(entries, max): o primeiro parágrafo, sem tags, cortado numa palavra.
//   listItem(entries, name): o texto do item nomeado de uma lista ("Utilize:"), ou null.
//   toolBlurb(raw): o que a ferramenta permite (Utilize), senão o primeiro parágrafo; toolAbility(raw): o atributo dela.
//   languageBlurb(raw): quem fala, de onde vem ou o que o livro diz do idioma.
//   saying(entries, max): o começo do texto; se ele só anuncia uma lista de benefícios ou efeitos, o primeiro deles e o nome dos outros.
//   optionBlurb(raw): o texto de um talento, invocação, metamagia ou traço; benefitsOf(entries): o primeiro benefício e o nome dos outros.
//
// DECISÕES E ARMADILHAS
//   - Tudo lê a FORMA do dado, nunca uma lista de nomes: vale para 2014, 2024 e o que vier, e o que não tem texto volta "".
//   - O talento de 2024 abre com "Ability Score Increase", igual em todos: o texto que o distingue vem depois.
//   - "You gain the following benefits." não explica nada: no lugar vem o primeiro benefício com o texto dele, e o nome dos
//     outros; numa lista sem nomes, o texto do primeiro item.
// -----------------------------------------------------------------------------

import { withoutTags } from '../engine/rollTag';

const SKIP = new Set(['quote', 'inset', 'insetReadaloud', 'table', 'image', 'gallery']);
const COMMON = new Set(['ability score increase', 'ability scores', 'age', 'size', 'speed', 'alignment', 'languages']);

/** O texto sem as tags do 5etools, das de dentro para as de fora. */
export function plainTags(text) {
  return withoutTags(text).replace(/\s+/g, ' ').trim();
}

/** Corta numa palavra inteira, com reticências. */
function cut(text, max) {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  return `${head.slice(0, Math.max(head.lastIndexOf(' '), max * 0.6)).replace(/[,;:.]$/, '')}...`;
}

function paragraph(entries) {
  for (const e of entries ?? []) {
    if (typeof e === 'string') {
      if (e.trim()) return e;
    } else if (e && typeof e === 'object' && !SKIP.has(e.type) && !COMMON.has(String(e.name ?? '').toLowerCase().replace(/[.:]$/, ''))) {
      const inner = paragraph(e.entries ?? e.items ?? (e.entry ? [e.entry] : []));
      if (inner) return inner;
    }
  }
  return '';
}

/** Os textos de uma árvore de entries numa linha só, com os nomes das partes. */
function flowOf(entries, say) {
  const out = [];
  const walk = (e) => {
    if (typeof e === 'string') out.push(say(e));
    else if (Array.isArray(e)) e.forEach(walk);
    else if (e && typeof e === 'object') {
      if (e.type === 'table') return;
      if (e.type === 'item' && e.name) out.push(`${say(e.name).replace(/[.:]$/, '')}:`);
      walk(e.entries ?? e.items ?? (e.entry ? [e.entry] : []));
    }
  };
  walk(entries);
  return out.join(' ');
}

/** O texto corrido de uma árvore de entries, sem as tags. */
export const flatText = (entries) => flowOf(entries, plainTags);

/** O texto corrido com as tags, para quem o desenha com os links. */
export const taggedText = (entries) => flowOf(entries, (s) => s.trim());

/** O primeiro parágrafo, sem tags. */
export function blurbOf(entries, max = 150) {
  return cut(plainTags(paragraph(entries)), max);
}

/** O texto do item nomeado de uma lista das entries, ou null. */
export function listItem(entries, name) {
  for (const e of entries ?? []) {
    if (!e || typeof e !== 'object') continue;
    if (String(e.name ?? '').toLowerCase().replace(/:$/, '') === name) return plainTags((e.entries ?? [e.entry]).filter((x) => typeof x === 'string').join(' '));
    const inner = listItem(e.entries ?? e.items, name);
    if (inner) return inner;
  }
  return null;
}

/** O que a ferramenta permite fazer. */
export function toolBlurb(raw) {
  return cut(listItem(raw?.entries, 'utilize') ?? plainTags(paragraph(raw?.entries)), 150);
}

/** O atributo com que a ferramenta se usa, ou null. */
export function toolAbility(raw) {
  return listItem(raw?.entries, 'ability');
}

/** Quem fala o idioma, de onde ele vem, ou o que o livro diz dele. */
export function languageBlurb(raw) {
  const speakers = (raw?.typicalSpeakers ?? []).map(plainTags).filter(Boolean);
  if (speakers.length) return cut(`Spoken by ${speakers.join(', ')}`, 110);
  if (raw?.origin) return cut(`Origin: ${plainTags(raw.origin)}`, 110);
  return blurbOf(raw?.entries, 110);
}

/** O primeiro benefício de um talento, com o texto, e o nome dos outros. */
function benefitsOf(entries) {
  const named = [];
  const texts = [];
  const walk = (list) => {
    for (const e of list ?? []) {
      if (!e || typeof e !== 'object' || SKIP.has(e.type)) continue;
      const name = plainTags(e.name ?? '').replace(/[.:]$/, '');
      if (name && !COMMON.has(name.toLowerCase())) named.push({ name, text: plainTags(paragraph(e.entries ?? [e.entry].filter(Boolean))) });
      else if (e.type === 'list') {
        for (const i of e.items ?? []) if (typeof i === 'string' && !/^increase your/i.test(i)) texts.push(plainTags(i));
        walk(e.items);
      } else walk(e.entries);
    }
  };
  walk(entries);
  if (!named.length) return texts[0] ?? '';
  const [one, ...others] = named;
  const rest = others.length ? ` Also: ${others.map((o) => o.name).join(', ')}.` : '';
  return `${one.name}: ${cut(one.text, Math.max(60, 168 - one.name.length - rest.length))}${rest}`;
}

/** O começo do texto; quando ele só anuncia "the following benefits", o primeiro deles e o nome dos outros. */
export function saying(entries, max = 170) {
  const first = plainTags(paragraph(entries));
  const more = first.length < 220 && /following (?:benefits?|effects?|features?|traits?)[.:]$/i.test(first) ? benefitsOf(entries) : '';
  if (!more) return cut(first, max);
  return cut(/^(?:while you have the [\w ]+ condition, you experience|you gain) the following \w+[.:]$/i.test(first) ? more : `${first} ${more}`, max);
}

/** O texto de um talento, invocação, metamagia ou outra opção. */
export function optionBlurb(raw) {
  return saying(raw?.entries);
}
