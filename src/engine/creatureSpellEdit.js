// =============================================================================
// creatureSpellEdit: mudar a conjuração de um bloco (as magias, os usos por dia, a CD e o ataque)
// =============================================================================
// O QUE FAZ
//   Um grupo de conjuração do 5etools vira uma lista de linhas com o uso de cada magia, e a lista muda de volta para o formato
//   dele, que o creatureSpells lê. O patch guarda a conjuração INTEIRA (`spellcasting`), como as outras listas do bloco.
//
// FUNÇÕES
//   spellRows(sc): as linhas `{ tag, mode, n }`: 'will' (à vontade), 'each' (n por dia cada), 'pool' (n por dia somados), 'rest',
//     'recharge' e 'legendary'.
//   withSpellRows(sc, rows): o grupo com as linhas trocadas.
//   groupNumbers(list, gi): a CD e o ataque escritos no grupo, ou no primeiro (o bloco os escreve uma vez só).
//   withNumbers(list, gi, { dc, hit }): a conjuração com esses números trocados onde estão escritos.
//   newSpellGroup({ ability, dc, hit }): um grupo vazio.
//   tagRe(tag), swapTag(node, tag, value), hasTag(node, tag): a troca e a busca de uma marca nas entradas.
//
// DECISÕES E ARMADILHAS
//   - Sem número escrito em lugar nenhum, o withNumbers escreve a frase no grupo: é do cabeçalho que a ficha lê a CD.
//   - O nome da magia fica com o resto da marca ("(level 4 version)"): a versão vem do texto depois dela.
// -----------------------------------------------------------------------------

const BUCKETS = { daily: 'pool', restLong: 'rest', recharge: 'recharge', legendary: 'legendary' };

/** As magias de um grupo, com o uso de cada uma. */
export function spellRows(sc) {
  const out = (sc?.will ?? []).map((tag) => ({ tag, mode: 'will', n: 0 }));
  for (const [key, mode] of Object.entries(BUCKETS)) {
    for (const [k, tags] of Object.entries(sc?.[key] ?? {})) {
      const each = key === 'daily' && k.endsWith('e');
      for (const tag of tags) out.push({ tag, mode: each ? 'each' : mode, n: Number.parseInt(k, 10) || 1 });
    }
  }
  return out;
}

/** O grupo com outras magias. */
export function withSpellRows(sc, rows) {
  const out = { ...sc };
  for (const k of ['will', ...Object.keys(BUCKETS)]) delete out[k];
  const will = rows.filter((r) => r.mode === 'will').map((r) => r.tag);
  if (will.length) out.will = will;
  for (const r of rows.filter((x) => x.mode !== 'will')) {
    const key = r.mode === 'each' ? 'daily' : Object.keys(BUCKETS).find((k) => BUCKETS[k] === r.mode);
    const k = r.mode === 'each' ? `${r.n}e` : String(r.n);
    out[key] = { ...(out[key] ?? {}), [k]: [...(out[key]?.[k] ?? []), r.tag] };
  }
  return out;
}

const tagRe = (tag) => new RegExp(`[{]@${tag} (-?[0-9]+)[}]`, 'g');
/** A marca está nestas entradas. */
const hasTag = (node, tag) => tagRe(tag).test(JSON.stringify(node ?? []));

/** As entradas com o número de uma marca trocado. */
function swapTag(node, tag, value) {
  if (typeof node === 'string') return node.replace(tagRe(tag), `{@${tag} ${value}}`);
  if (Array.isArray(node)) return node.map((x) => swapTag(x, tag, value));
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, swapTag(v, tag, value)]));
  return node;
}

/** A CD e o ataque escritos para um grupo. */
export function groupNumbers(list, gi) {
  const read = (tag) => {
    for (const sc of [list?.[gi], list?.[0]]) {
      const m = JSON.stringify(sc?.headerEntries ?? []).match(new RegExp(`[{]@${tag} (-?[0-9]+)[}]`));
      if (m) return Number(m[1]);
    }
    return null;
  };
  return { dc: read('dc'), hit: read('hit') };
}

/** A conjuração com a CD e o ataque de um grupo trocados. */
export function withNumbers(list, gi, numbers) {
  let out = list;
  for (const [tag, value] of Object.entries(numbers)) {
    if (value == null) continue;
    const at = hasTag(out[gi]?.headerEntries, tag) ? gi : hasTag(out[0]?.headerEntries, tag) ? 0 : -1;
    const text = tag === 'dc' ? `Spell save {@dc ${value}}.` : `{@hit ${value}} to hit with spell attacks.`;
    out = out.map((sc, i) => (i !== (at === -1 ? gi : at) ? sc : { ...sc, headerEntries: at === -1 ? [...(sc.headerEntries ?? []), text] : swapTag(sc.headerEntries, tag, value) }));
  }
  return out;
}

/** Um grupo de conjuração novo. */
export function newSpellGroup({ ability, dc, hit }) {
  return { name: 'Spellcasting', type: 'spellcasting', ability, displayAs: 'action', headerEntries: [`Spell save {@dc ${dc}}, {@hit ${hit}} to hit with spell attacks:`] };
}
