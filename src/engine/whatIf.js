// =============================================================================
// whatIf: o que mudaria na ficha se esta opção fosse escolhida ou este item, vestido
// =============================================================================
// O QUE FAZ
//   Deriva a ficha como ela ficaria e devolve só o que muda, em linhas para o painel de escolha (DDL-0495): números "de, para", e o que se ganha ou se
//   perde em perícias, idiomas, proficiências, sentidos e deslocamento.
//
// FUNÇÕES
//   choiceChanges(before, after): as linhas entre duas fichas derivadas: { label, from, to } ou { label, value }.
//   signed(n), lower(list), skillsAt(derived, min), gained(label, before, after), skillLines(before, after): por dentro: o "+2", os nomes em minúsculas,
//     as perícias por treino, o que entrou e saiu de uma lista, e as perícias que mudaram.
//   withReplaced(character, target, next): o personagem com o objeto `target` trocado por `next`, onde quer que esteja.
//   itemChanges(character, db, raw): vestir a armadura, empunhar a arma ou usar o item: CA, ataque, dano e carga.
//   isTrained(derived, raw): a ficha sabe usar esta arma ou armadura? (true no que não pede treino)
//
// DECISÕES E ARMADILHAS
//   - withReplaced procura pela IDENTIDADE do objeto (o saco de escolhas é o mesmo da ficha): quem escolhe não precisa saber onde ele mora. Se o
//     saco ainda não existe na ficha, nada é trocado e não há o que mostrar.
//   - O item mágico que pede sintonia é contado como sintonizado: a pergunta é o que ele faz quando em uso.
//   - Só o que se ganha a mais aparece: uma perícia que já se tinha não é novidade.
// -----------------------------------------------------------------------------

import { createInventoryItem } from '../schema/character';
import { attunementInfo, itemTypeInfo } from './items';
import { weaponAttacks } from './playCatalog';
import { SKILL_NAME } from './proficiency';
import { deriveFromDb } from './resolve';
import { sheetChanges } from './sheetChanges';

const ABILITY = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const signed = (n) => (n >= 0 ? `+${n}` : String(n));
const lower = (list) => new Set((list ?? []).map((x) => String(x).toLowerCase()));

/** As perícias por nível de treino. */
function skillsAt(derived, min) {
  return Object.entries(derived?.skills ?? {}).filter(([, s]) => s.proficiency >= min).map(([k]) => SKILL_NAME[k] ?? k);
}

/** O que entrou e o que saiu de uma lista. */
function gained(label, before, after) {
  const [a, b] = [lower(before), lower(after)];
  const plus = [...new Set(after ?? [])].filter((x) => !a.has(String(x).toLowerCase()));
  const minus = [...new Set(before ?? [])].filter((x) => !b.has(String(x).toLowerCase()));
  return [
    plus.length && { label: `New ${label}`, value: plus.join(', ') },
    minus.length && { label: `Lost ${label}`, value: minus.join(', ') },
  ].filter(Boolean);
}

/** As perícias cujo treino mudou: uma ou duas com o bônus, de e para; mais que isso, só os nomes. */
function skillLines(before, after) {
  const moved = Object.keys(after.skills ?? {}).filter((k) => (before.skills?.[k]?.proficiency ?? 0) !== after.skills[k].proficiency);
  if (moved.length < 3) return moved.map((k) => ({ label: SKILL_NAME[k] ?? k, from: signed(before.skills?.[k]?.bonus ?? 0), to: signed(after.skills[k].bonus) }));
  return [...gained('skills', skillsAt(before, 1), skillsAt(after, 1)), ...gained('expertise', skillsAt(before, 2), skillsAt(after, 2))];
}

/** As linhas do que muda entre duas fichas. */
export function choiceChanges(before, after) {
  if (!before || !after) return [];
  const out = sheetChanges(before, after).map(({ label, from, to }) => ({ label, from, to }));
  for (const sense of new Set([...Object.keys(before.senses ?? {}), ...Object.keys(after.senses ?? {})])) {
    const [from, to] = [before.senses?.[sense] ?? 0, after.senses?.[sense] ?? 0];
    if (from !== to) out.push({ label: sense[0].toUpperCase() + sense.slice(1), from: from ? `${from} ft` : null, to: to ? `${to} ft` : 'none' });
  }
  out.push(
    ...skillLines(before, after),
    ...gained('saving throws', (before.proficientSaves ?? []).map((k) => ABILITY[k]), (after.proficientSaves ?? []).map((k) => ABILITY[k])),
    ...gained('tools', before.tools, after.tools),
    ...gained('languages', before.languages, after.languages),
    ...gained('training', [...(before.armor ?? []), ...(before.weapons ?? [])], [...(after.armor ?? []), ...(after.weapons ?? [])]),
    ...gained('resistances', before.damageTraits?.resist, after.damageTraits?.resist),
  );
  return out;
}

/** O personagem com um objeto trocado por outro. */
export function withReplaced(character, target, next) {
  if (!target || typeof target !== 'object') return null;
  let found = false;
  const walk = (node) => {
    if (node === target) {
      found = true;
      return next;
    }
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) {
      const list = node.map(walk);
      return list.some((x, i) => x !== node[i]) ? list : node;
    }
    let out = node;
    for (const [k, v] of Object.entries(node)) {
      const to = walk(v);
      if (to === v) continue;
      if (out === node) out = { ...node };
      out[k] = to;
    }
    return out;
  };
  const out = walk(character);
  return found ? out : null;
}

/** A ficha sabe usar isto? */
export function isTrained(derived, raw) {
  const info = itemTypeInfo(raw);
  if (info.group === 'armor') {
    const have = lower(derived?.armor);
    const want = info.armorSlot === 'shield' ? 'shield' : info.armorSlot;
    return [...have].some((a) => a.includes(want) || a.startsWith('all armor'));
  }
  if (!raw?.weaponCategory) return true;
  const names = lower([...(derived?.weapons ?? []), ...(derived?.weaponNames ?? [])]);
  const own = String(raw.baseItem ?? raw.name).split('|')[0].toLowerCase();
  return names.has(`${raw.weaponCategory} weapons`.toLowerCase()) || names.has(own) || names.has(`${own}s`);
}

/** O que vestir, empunhar ou usar este item muda. */
export function itemChanges(character, db, raw, before) {
  const info = itemTypeInfo(raw);
  const entry = { ...createInventoryItem(raw.name, raw.source), equipped: true, attuned: attunementInfo(raw).required };
  const same = (it) => {
    if (info.group !== 'armor') return false;
    const e = before.inventory?.find((x) => x.uid === it.uid);
    return e?.group === 'armor' && (e.armorSlot === 'shield') === (info.armorSlot === 'shield');
  };
  const inventory = [...(character.inventory ?? []).map((it) => (same(it) ? { ...it, equipped: false } : it)), entry];
  const next = { ...character, inventory };
  const after = deriveFromDb(next, db);
  const out = choiceChanges(before, after);
  if (info.group === 'weapon' && raw.dmg1) {
    const a = weaponAttacks(next, after).find((x) => x.uid === entry.uid);
    if (a) out.unshift(
      { label: 'Your attack', value: `${signed(a.toHit.total)} to hit${a.proficient ? '' : ', not trained'}` },
      ...(a.damage ? [{ label: 'Your damage', value: `${a.damage.dice}${a.damage.bonus ? ` ${a.damage.bonus > 0 ? '+' : '-'} ${Math.abs(a.damage.bonus)}` : ''} ${a.damage.types.join(' and ')}`.trim() }] : []),
    );
  }
  if (raw.weight) {
    const [w, cap] = [after.encumbrance.totalWeight, after.encumbrance.capacity];
    out.push({ label: 'Load', value: `${Math.round(before.encumbrance.totalWeight * 10) / 10} to ${Math.round(w * 10) / 10} lb, of ${cap}` });
  }
  return out;
}
