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
//   - `cr` ("1/2"), `save` { dex: 4 } e `skill` { perception: 5 } (a lista inteira; null tira todas), `resist`,
//     `immune`, `vulnerable`, `conditionImmune`, `senses`, `languages` (listas inteiras; null = nenhuma) e
//     `passive` (DDL-0377);
//   - `type`, `size` (a letra), `alignment` (texto), `legendaryActions` (quantas por rodada) e `spellcasting` (a conjuração inteira, creatureSpellEdit);
//   - `remove` [id], `duplicate` { id: quantas }: as linhas das seções;
//   - `added` [{ key, field, name, entries }]: as linhas criadas no editor (DDL-0378), depois das do bloco;
//   - `items` { id: { name, text, hit, damage, dc, recharge, perDay, ability } }: uma linha mudada (o nome, o texto inteiro, o
//     bônus do `{@hit}`, a fórmula do primeiro `{@damage}`, a CD de cada `{@dc}`, a recarga e os usos por dia do nome; `ability`
//     é o atributo que ela segue, para o creatureMath).
//   O id de uma linha é "<campo>:<nome>" (`action:Greatclub`), o da criada "<campo>:new#<chave>"; a cópia é "<id>+<n>".
//
// FUNÇÕES
//   isEmptyPatch(patch): o patch não muda nada.
//   crOf(raw), bonusListText(obj, kind), defenseNames(raw, key): o ND, as salvaguardas ou perícias em texto e uma
//     defesa em nomes simples, para o editor; signedText(n): "+4".
//   parseBonusList(text, kind), parseList(text): o que o mestre digitou ("Dexterity +4, Wisdom +2"; "Common, Draconic").
//   slotsOf(raw, field, patch): as linhas de uma seção (as do bloco e as criadas) depois de tirar e duplicar, com o id
//     e a linha de origem de cada uma; addedId(a): o id de uma linha criada.
//   lineEntries(kind, ctx), formulaMod(n): o texto de uma linha nova (ataque corpo a corpo ou à distância, salvaguarda,
//     só texto) com os números do bloco; addLine(patch, field, name, entries), dropLine(patch, id): pôr e tirar.
//   applyCreaturePatch(raw, patch): o bloco mudado (uma cópia; o original nunca muda).
//   patchSet(patch, path, value): o patch com um valor posto (undefined tira, e os vazios somem).
//   cleanName(name), recharge(name): o nome sem e só com a marca de recarga; bareName(name): sem ela e sem os usos por dia.
//   rechargeOf(name), perDayOf(name): esses dois números; editName(name, edit): o nome com eles trocados.
//   editStrings(entries, fn): aplica fn a cada texto de uma lista de entradas.
//   firstOnly(fn): fn só no primeiro casamento.
//   editItem(item, edit): uma linha com as mudanças dela (nome, texto, ataque, dano, CD).
//   averageOf(formula): a média de uma fórmula simples, para o número antes do dano ("18 (3d8 + 5)").
//   tagValue(item, tag): o primeiro valor de uma marca (`hit`, `damage`, `dc`) nas entradas.
//   prune(obj): tira as chaves vazias.
//   patchFor(target, adventure, npcs): o patch de um NPC (pelo id) ou de um monstro da aventura (pelo nome e fonte).
//   withMonsterFields(adventure, ref, fields): a mesma lista com outros campos dele (a imagem, DDL-0450).
//   withMonsterPatch(adventure, ref, patch): a lista de monstros da aventura com o patch daquele monstro
//     (o monstro entra na lista se ainda não estava: é o bestiário da aventura).
//
// DECISÕES E ARMADILHAS
//   - As listas (salvaguardas, perícias, defesas, sentidos, idiomas) vão INTEIRAS para o patch: "sem mudança" é a
//     chave ausente e "nenhuma" é null (o `prune` guarda o null e tira a lista vazia). Uma defesa com nota no dado
//     ("from nonmagical attacks") vira o nome simples quando o mestre a muda (DDL-0377).
//   - O id pelo NOME, não pela posição: uma atualização do dado que reordena as ações não leva o patch para
//     a linha errada; uma ação que sumiu do dado deixa a entrada do patch sem efeito (e sem erro).
//   - Uma linha criada guarda as ENTRADAS inteiras no patch (não há bloco de onde ler) e um id pela chave, não pelo
//     nome: renomear não a perde. Ela nasce no formato do bloco de 2024 ({@atkr m}, {@actSave}), que o parseAction já
//     lê, então ataque, dano e CD funcionam em jogo e no editor (o Stepper do ataque, a fórmula, a CD) sem código
//     próprio. Tirar uma criada a apaga do patch (dropLine), com as mudanças e as cópias dela: não há Restore.
//   - O nome mudado mantém a marca de recarga do original ("{@recharge 5}"): é dela que a ficha lê a recarga.
//   - Mudar o texto troca as entradas pela string (com as marcas do 5etools, se o mestre as escrever).
//   - O `{@hit}` e o `{@damage}` mudam só o PRIMEIRO de cada linha (o ataque principal); a CD muda em todas.
//     A média escrita antes do dano ("13 ({@damage 2d8 + 4})") acompanha a fórmula nova.
// -----------------------------------------------------------------------------

import { abilityName } from './abilityNames';
import { SKILL_NAME_TO_CODE } from './classData';

export const PATCH_FIELDS = [['trait', 'Traits'], ['action', 'Actions'], ['bonus', 'Bonus Actions'], ['reaction', 'Reactions'], ['legendary', 'Legendary Actions']];
export const SPEEDS = ['walk', 'fly', 'swim', 'climb', 'burrow'];
export const SCORES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const DEFENSE_FIELDS = [['resist', 'Resistances'], ['immune', 'Immunities'], ['vulnerable', 'Vulnerabilities'], ['conditionImmune', 'Condition immunities']];
const LIST_FIELDS = [...DEFENSE_FIELDS.map(([k]) => k), 'senses', 'languages'];
export const CR_STEPS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
const ABILITY_KEYS = { str: 'str', strength: 'str', dex: 'dex', dexterity: 'dex', con: 'con', constitution: 'con', int: 'int', intelligence: 'int', wis: 'wis', wisdom: 'wis', cha: 'cha', charisma: 'cha' };

const RECHARGE = /\s*[{]@recharge[^}]*[}]/;
/** "+4" ou "-1". */
const signedText = (n) => (Number(n) >= 0 ? `+${Math.trunc(Number(n))}` : String(Math.trunc(Number(n))));

/** O ND do bloco como texto ("1/2"; o de fora do covil quando o bloco tem `{ cr, lair }`). */
export function crOf(raw) {
  const cr = raw?.cr;
  return cr && typeof cr === 'object' ? String(cr.cr ?? '0') : cr != null ? String(cr) : '0';
}

/** As salvaguardas ou perícias do bloco como texto ("Dexterity +4, Wisdom +2"). */
export function bonusListText(obj, kind) {
  return Object.entries(obj ?? {})
    .filter(([k]) => kind !== 'skill' || SKILL_NAME_TO_CODE[k.toLowerCase()])
    .map(([k, v]) => `${kind === 'save' ? abilityName(k) : k.split(' ').map((w) => (w === 'of' ? w : w.replace(/^./, (c) => c.toUpperCase()))).join(' ')} ${String(v).trim()}`)
    .join(', ');
}

/**
 * Lê "Dexterity +4, Wisdom +2" (salvaguardas) ou "Perception +5, Stealth +6" (perícias) do que o mestre digitou.
 * @returns {{ values: Record<string, number>, unknown: string[] }} `unknown` são os pedaços que não viraram nada.
 */
export function parseBonusList(text, kind) {
  const values = {};
  const unknown = [];
  for (const piece of String(text ?? '').split(/[,;\n]/).map((s) => s.trim()).filter(Boolean)) {
    const m = piece.match(/^(.+?)\s*([+-]\s*\d+)$/);
    const name = (m?.[1] ?? '').trim().toLowerCase();
    const key = kind === 'save' ? ABILITY_KEYS[name] : SKILL_NAME_TO_CODE[name] ? name : null;
    if (!m || !key) {
      unknown.push(piece);
      continue;
    }
    values[key] = Number(m[2].replace(/\s/g, ''));
  }
  return { values, unknown };
}

/** Uma lista separada por vírgulas ("Common, Draconic"), sem os vazios. */
export function parseList(text) {
  return String(text ?? '').split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
}

/** As entradas de uma defesa do bloco como nomes simples (a de objeto, pelos tipos que ela nomeia). */
export function defenseNames(raw, key) {
  const flat = (list) => (list ?? []).flatMap((x) => (typeof x === 'string' ? [x] : x?.special ? [] : flat(x?.[key])));
  return [...new Set(flat(raw?.[key]).map((t) => t.toLowerCase()))];
}

/** O nome sem a marca de recarga. */
export const cleanName = (name) => String(name ?? '').replace(RECHARGE, '').trim();
const PER_DAY = /\s*[(][0-9]+[/]Day\b[^)]*[)]/i;
/** O nome sem a recarga e sem os usos por dia ("Legendary Resistance"). */
export const bareName = (name) => cleanName(name).replace(PER_DAY, '').trim();
/** A recarga de um nome (5 é "5-6"; 0 sem ela). */
export function rechargeOf(name) {
  const m = String(name ?? '').match(/[{]@recharge ?([0-9])?[}]/);
  return m ? Number(m[1]) || 6 : 0;
}
/** Os usos por dia de um nome ("(3/Day)"), ou 0. */
export const perDayOf = (name) => Number(String(name ?? '').match(/[(]([0-9]+)[/]Day\b/i)?.[1]) || 0;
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
  const bases = [
    ...(raw?.[field] ?? []).map((item) => ({ id: `${field}:${cleanName(item.name)}`, item })),
    ...(patch.added ?? []).filter((a) => a?.field === field).map((a) => ({ id: addedId(a), item: { name: a.name, entries: a.entries }, added: true })),
  ];
  for (const { id, item, added } of bases) {
    out.push({ id, item, original: item, copy: false, removed: (patch.remove ?? []).includes(id), ...(added ? { added: true } : {}) });
    const copies = Math.max(0, Math.floor(Number(patch.duplicate?.[id]) || 0));
    for (let n = 1; n <= copies; n++) {
      const cid = `${id}+${n}`;
      out.push({ id: cid, item: { ...item, name: `${cleanName(item.name)} (${n + 1})${recharge(item.name)}` }, original: item, copy: true, removed: (patch.remove ?? []).includes(cid) });
    }
  }
  return out;
}

/** O id de uma linha criada no editor ("action:new#2"): pela chave, para o nome poder mudar. */
const addedId = (a) => `${a.field}:new#${a.key}`;

/** "+ 3", "- 1" ou nada, para uma fórmula ("1d8 + 3"). */
const formulaMod = (n) => (n ? ` ${n > 0 ? '+' : '-'} ${Math.abs(n)}` : '');

/**
 * As entradas de uma linha nova no formato do bloco de 2024, com números a partir do bloco (o ataque pela FOR ou
 * DES mais o PB, o dano 1d8 mais o modificador, a CD 8 mais o PB mais o maior modificador); o mestre os ajusta depois.
 * @param {'melee'|'ranged'|'save'|'text'} kind
 * @param {{ type?: string, pb?: number, mods?: Record<string, number>, trait?: boolean }} [ctx]
 */
export function lineEntries(kind, { type = 'bludgeoning', pb = 2, mods = {}, trait = false } = {}) {
  const word = String(type).replace(/^./, (c) => c.toUpperCase());
  if (kind === 'melee' || kind === 'ranged') {
    const mod = Number(kind === 'melee' ? mods.str : mods.dex) || 0;
    const formula = `1d8${formulaMod(mod)}`;
    const reach = kind === 'melee' ? 'reach 5 ft.' : 'range 80/320 ft.';
    return [`{@atkr ${kind === 'melee' ? 'm' : 'r'}} {@hit ${pb + mod}}, ${reach} {@h}${averageOf(formula)} ({@damage ${formula}}) ${word} damage.`];
  }
  if (kind === 'save') {
    const best = Math.max(0, ...Object.values(mods).map((n) => Number(n) || 0));
    return [`{@actSave dex} {@dc ${8 + pb + best}}, each creature in a 15-foot Cone. {@actSaveFail} ${averageOf('2d6')} ({@damage 2d6}) ${word} damage. {@actSaveSuccess} Half damage.`];
  }
  return [trait ? 'Describe the trait.' : 'Describe what it does.'];
}

/** O patch com uma linha nova numa seção (a chave é a seguinte às que já existem). */
export function addLine(patch, field, name, entries) {
  const added = patch?.added ?? [];
  const key = added.reduce((n, a) => Math.max(n, Number(a.key) || 0), 0) + 1;
  return patchSet(patch, ['added'], [...added, { key, field, name: String(name).trim() || 'New action', entries }]);
}

/** O patch sem uma linha criada no editor, com as mudanças, as cópias e as remoções dela. */
export function dropLine(patch, id) {
  const added = (patch?.added ?? []).filter((a) => addedId(a) !== id);
  const mine = (k) => k === id || k.startsWith(`${id}+`);
  let next = patchSet(patch, ['added'], added.length ? added : undefined);
  for (const k of Object.keys(next.items ?? {})) if (mine(k)) next = patchSet(next, ['items', k], undefined);
  if (next.duplicate?.[id] != null) next = patchSet(next, ['duplicate', id], undefined);
  const remove = (next.remove ?? []).filter((k) => !mine(k));
  return patchSet(next, ['remove'], remove.length ? remove : undefined);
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

/** O nome de uma linha com o nome novo, os usos por dia e a recarga. */
function editName(name, edit) {
  if (!edit.name && edit.perDay == null && edit.recharge == null) return name;
  const day = edit.perDay != null ? (edit.perDay ? ` (${edit.perDay}/Day)` : '') : edit.name && PER_DAY.test(edit.name) ? '' : cleanName(name).match(PER_DAY)?.[0] ?? '';
  const mark = edit.recharge != null ? (edit.recharge ? ` {@recharge ${edit.recharge}}` : '') : recharge(name);
  return `${edit.name || bareName(name)}${day}${mark}`;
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
  return { ...item, name: editName(item.name, edit), entries };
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
  if (patch.cr != null) out.cr = String(patch.cr);
  for (const k of ['save', 'skill']) {
    if (patch[k] === undefined) continue;
    const list = Object.entries(patch[k] ?? {});
    if (list.length) out[k] = Object.fromEntries(list.map(([key, v]) => [key, signedText(v)]));
    else delete out[k];
  }
  for (const k of LIST_FIELDS) {
    if (patch[k] === undefined) continue;
    if (patch[k]?.length) out[k] = [...patch[k]];
    else delete out[k];
  }
  if (patch.type) out.type = String(patch.type);
  if (patch.size) out.size = [patch.size];
  if (patch.alignment) out.alignment = String(patch.alignment);
  if (patch.legendaryActions != null) out.legendaryActions = Math.max(0, Math.trunc(patch.legendaryActions));
  if (patch.spellcasting !== undefined) out.spellcasting = patch.spellcasting ?? [];
  if (patch.passive != null) out.passive = Math.trunc(patch.passive);
  for (const [field] of PATCH_FIELDS) {
    if (!raw[field] && !(patch.added ?? []).some((a) => a?.field === field)) continue;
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

/** A lista de monstros da aventura com outros campos num deles (posto na lista se ainda não estava); um campo vazio sai. */
export function withMonsterFields(adventure, ref, fields) {
  const list = adventure?.monsters ?? [];
  const at = list.findIndex((m) => m.name === ref.name && m.source === ref.source);
  const entry = Object.fromEntries(Object.entries({ ...(list[at] ?? {}), name: ref.name, source: ref.source, ...fields }).filter(([, v]) => v));
  return at === -1 ? [...list, entry] : list.map((m, i) => (i === at ? entry : m));
}

/** A lista de monstros da aventura com o patch de um deles. */
export const withMonsterPatch = (adventure, ref, patch) => withMonsterFields(adventure, ref, { patch: isEmptyPatch(patch) ? null : patch });
