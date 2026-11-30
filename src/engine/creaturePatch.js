// =============================================================================
// creaturePatch: a edição pontual de um bloco de criatura (o FlyBy do mestre, M5)
// =============================================================================
// O QUE FAZ
//   Um NPC ou um monstro da aventura guarda a REFERÊNCIA ao bloco do bestiário e um PATCH com as
//   mudanças (§6.3: decisões, nunca a cópia; resposta M4 do docs/FUTURE-DM-AND-MULTIPLAYER.md:
//   números e textos, tirar ou duplicar uma ação). applyCreaturePatch devolve o bloco do 5etools
//   já mudado, então o bloco inteiro (statBlockEntries), o núcleo da criatura (creatureStats) e a
//   cena leem o mesmo bloco, sem saber do patch.
//   O patch:
//   - `hp` { average, formula }, `ac` (número), `speed` { walk, fly, swim, climb, burrow } (0 tira),
//     `scores` { str, dex, con, int, wis, cha }: os números do topo;
//   - `remove` [id], `duplicate` { id: quantas }: as linhas das seções;
//   - `items` { id: { name, text, hit, damage, dc } }: uma linha mudada (o nome, o texto inteiro, o
//     bônus do `{@hit}`, a fórmula do primeiro `{@damage}`, a CD de cada `{@dc}`).
//   O id de uma linha é "<campo>:<nome>" (`action:Greatclub`); a cópia é "<id>+<n>".
//
// FUNÇÕES
//   isEmptyPatch(patch): o patch não muda nada.
//   slotsOf(raw, field, patch): as linhas de uma seção depois de tirar e duplicar, com o id de cada uma.
//   applyCreaturePatch(raw, patch): o bloco mudado (uma cópia; o original nunca muda).
//   patchSet(patch, path, value): o patch com um valor posto (undefined tira, e os vazios somem).
//   cleanName(name), recharge(name): o nome sem e só com a marca de recarga.
//   editStrings(entries, fn): aplica fn a cada texto de uma lista de entradas.
//   firstOnly(fn): fn só no primeiro casamento.
//   editItem(item, edit): uma linha com as mudanças dela (nome, texto, ataque, dano, CD).
//   averageOf(formula): a média de uma fórmula simples, para o número antes do dano ("18 (3d8 + 5)").
//   tagValue(item, tag): o primeiro valor de uma marca (`hit`, `damage`, `dc`) nas entradas.
//   prune(obj): tira as chaves vazias.
//   patchFor(target, adventure, npcs): o patch de um NPC (pelo id) ou de um monstro da aventura (pelo nome e fonte).
//   withMonsterPatch(adventure, ref, patch): a lista de monstros da aventura com o patch daquele monstro
//     (o monstro entra na lista se ainda não estava: é o bestiário da aventura).
//
// DECISÕES E ARMADILHAS
//   - O id pelo NOME, não pela posição: uma atualização do dado que reordena as ações não leva o patch para
//     a linha errada; uma ação que sumiu do dado deixa a entrada do patch sem efeito (e sem erro).
//   - O nome mudado mantém a marca de recarga do original ("{@recharge 5}"): é dela que a ficha lê a recarga.
//   - Mudar o texto troca as entradas pela string (com as marcas do 5etools, se o mestre as escrever).
//   - O `{@hit}` e o `{@damage}` mudam só o PRIMEIRO de cada linha (o ataque principal); a CD muda em todas.
//     A média escrita antes do dano ("13 ({@damage 2d8 + 4})") acompanha a fórmula nova.
// -----------------------------------------------------------------------------

export const PATCH_FIELDS = [['trait', 'Traits'], ['action', 'Actions'], ['bonus', 'Bonus Actions'], ['reaction', 'Reactions'], ['legendary', 'Legendary Actions']];
export const SPEEDS = ['walk', 'fly', 'swim', 'climb', 'burrow'];
export const SCORES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const RECHARGE = /\s*[{]@recharge[^}]*[}]/;

/** O nome sem a marca de recarga. */
export const cleanName = (name) => String(name ?? '').replace(RECHARGE, '').trim();
/** Só a marca de recarga do nome (com o espaço antes), ou ''. */
const recharge = (name) => String(name ?? '').match(RECHARGE)?.[0] ?? '';

/** Tira as chaves vazias (objetos sem chave, listas vazias, undefined). */
function prune(obj) {
  if (Array.isArray(obj)) return obj.length ? obj : undefined;
  if (!obj || typeof obj !== 'object') return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const p = prune(v);
    if (p !== undefined && p !== '' && !(p && typeof p === 'object' && !Array.isArray(p) && !Object.keys(p).length)) out[k] = p;
  }
  return out;
}

/** O patch não muda nada. */
export function isEmptyPatch(patch) {
  return !Object.keys(prune(patch ?? {}) ?? {}).length;
}

/**
 * O patch com um valor posto no caminho; `undefined` tira, e os vazios somem.
 * @param {object} patch
 * @param {string[]} path
 * @param {any} value
 */
export function patchSet(patch, path, value) {
  const next = structuredClone(patch ?? {});
  let at = next;
  path.slice(0, -1).forEach((k) => {
    if (!at[k] || typeof at[k] !== 'object') at[k] = {};
    at = at[k];
  });
  if (value === undefined) delete at[path[path.length - 1]];
  else at[path[path.length - 1]] = value;
  return prune(next) ?? {};
}

/** Aplica fn a cada texto de uma lista de entradas do 5etools. */
function editStrings(entries, fn) {
  const walk = (e) => {
    if (typeof e === 'string') return fn(e);
    if (Array.isArray(e)) return e.map(walk);
    if (e && typeof e === 'object') {
      const out = { ...e };
      for (const k of ['entries', 'items', 'entry']) if (k in out) out[k] = walk(out[k]);
      return out;
    }
    return e;
  };
  return walk(entries);
}

/** fn só no primeiro casamento (entre todas as chamadas). */
function firstOnly(fn) {
  let done = false;
  return (s, re) => s.replace(re, (...m) => {
    if (done) return m[0];
    done = true;
    return fn(...m);
  });
}

/**
 * O primeiro valor de uma marca nas entradas de uma linha: `hit` (número), `damage` (fórmula), `dc` (número).
 * @param {object} item
 * @param {'hit'|'damage'|'dc'} tag
 */
export function tagValue(item, tag) {
  const text = JSON.stringify(item?.entries ?? []);
  const m = text.match(new RegExp(`[{]@${tag} ([^}]+)[}]`));
  if (!m) return null;
  return tag === 'damage' ? m[1].trim() : Number(m[1]);
}

/**
 * As linhas de uma seção depois de tirar e duplicar, cada uma com o id.
 * @returns {{ id: string, item: object, copy: boolean, removed: boolean }[]}
 */
export function slotsOf(raw, field, patch = {}) {
  const out = [];
  for (const item of raw?.[field] ?? []) {
    const id = `${field}:${cleanName(item.name)}`;
    out.push({ id, item, copy: false, removed: (patch.remove ?? []).includes(id) });
    const copies = Math.max(0, Math.floor(Number(patch.duplicate?.[id]) || 0));
    for (let n = 1; n <= copies; n++) {
      const cid = `${id}+${n}`;
      out.push({ id: cid, item: { ...item, name: `${cleanName(item.name)} (${n + 1})${recharge(item.name)}` }, copy: true, removed: (patch.remove ?? []).includes(cid) });
    }
  }
  return out;
}

/** A média de uma fórmula simples ("3d8 + 5" dá 18), ou null se ela tem outra coisa. */
export function averageOf(formula) {
  const text = String(formula ?? '').replace(/\s+/g, '');
  if (!/^[+-]?([0-9]+d[0-9]+|[0-9]+)([+-]([0-9]+d[0-9]+|[0-9]+))*$/.test(text)) return null;
  let sum = 0;
  for (const [, sign, n, m, k] of text.matchAll(/([+-]?)(?:([0-9]+)d([0-9]+)|([0-9]+))/g)) {
    const v = m ? (Number(n) * (Number(m) + 1)) / 2 : Number(k);
    sum += sign === '-' ? -v : v;
  }
  return Math.max(0, Math.floor(sum));
}

/** Uma linha com as mudanças dela. */
function editItem(item, edit) {
  if (!edit) return item;
  let entries = item.entries;
  if (typeof edit.text === 'string') entries = [edit.text];
  if (edit.hit != null) {
    const once = firstOnly(() => `{@hit ${Math.trunc(edit.hit)}}`);
    entries = editStrings(entries, (s) => once(s, /[{]@hit -?[0-9]+[}]/));
  }
  if (edit.damage) {
    const avg = averageOf(edit.damage);
    const once = firstOnly((m, before) => `${before != null && avg != null ? `${avg} (` : before != null ? `${before} (` : ''}{@damage ${edit.damage}}`);
    entries = editStrings(entries, (s) => once(s, /(?:([0-9]+) [(])?[{]@damage [^}]+[}]/));
  }
  if (edit.dc != null) entries = editStrings(entries, (s) => s.replace(/[{]@dc [0-9]+[}]/g, `{@dc ${Math.trunc(edit.dc)}}`));
  const name = edit.name ? `${edit.name}${recharge(item.name)}` : item.name;
  return { ...item, name, entries };
}

/**
 * O bloco do 5etools com o patch aplicado (uma cópia).
 * @param {object} raw o bloco do bestiário.
 * @param {object} [patch]
 */
export function applyCreaturePatch(raw, patch) {
  if (!raw || isEmptyPatch(patch)) return raw;
  const out = { ...raw };
  if (patch.hp?.average != null) out.hp = { average: Math.max(1, Math.trunc(patch.hp.average)), formula: patch.hp.formula ?? raw.hp?.formula ?? '' };
  else if (patch.hp?.formula) out.hp = { ...raw.hp, formula: patch.hp.formula };
  if (patch.ac != null) out.ac = [Math.trunc(patch.ac)];
  if (patch.speed) {
    const speed = { ...(raw.speed ?? {}) };
    for (const k of SPEEDS) {
      if (patch.speed[k] == null) continue;
      if (Number(patch.speed[k]) > 0) speed[k] = Math.trunc(patch.speed[k]);
      else delete speed[k];
    }
    out.speed = speed;
  }
  for (const k of SCORES) if (patch.scores?.[k] != null) out[k] = Math.trunc(patch.scores[k]);
  for (const [field] of PATCH_FIELDS) {
    if (!raw[field]) continue;
    out[field] = slotsOf(raw, field, patch).filter((s) => !s.removed).map((s) => editItem(s.item, patch.items?.[s.id]));
  }
  return out;
}

/**
 * O patch de uma criatura da aventura: o do NPC, ou o do monstro na lista da aventura.
 * @param {{ kind: string, ref?: object, npcId?: string }} target
 */
export function patchFor(target, adventure, npcs = []) {
  if (target?.kind === 'npc') return npcs.find((n) => n.id === target.npcId)?.patch ?? {};
  const ref = target?.ref;
  return adventure?.monsters?.find((m) => m.name === ref?.name && m.source === ref?.source)?.patch ?? {};
}

/** A lista de monstros da aventura com o patch de um deles (posto na lista se ainda não estava). */
export function withMonsterPatch(adventure, ref, patch) {
  const list = adventure?.monsters ?? [];
  const at = list.findIndex((m) => m.name === ref.name && m.source === ref.source);
  const entry = { name: ref.name, source: ref.source, ...(isEmptyPatch(patch) ? {} : { patch }) };
  return at === -1 ? [...list, entry] : list.map((m, i) => (i === at ? entry : m));
}
