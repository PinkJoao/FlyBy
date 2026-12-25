// =============================================================================
// creatureCopy: levar linhas de uma criatura para outra, e separar um membro de um grupo da cena (DDL-0472)
// =============================================================================
// O QUE FAZ
//   - Uma ação ou um traço de outra criatura entra com os números de quem o recebe: o ataque, a CD e a parte fixa do dano que
//     seguiam um atributo de lá passam a seguir o mesmo atributo daqui.
//   - Um dos três Ogres passa a ser uma criatura própria: a cena ganha um participante, e o histórico troca a chave dele, com os
//     PV, as condições e a vez.
//
// FUNÇÕES
//   convertLine(item, from, to): `{ name, entries }` com os números de `to`; `from` e `to` são `{ mods, pb, caster, noun }`.
//   splitScene(scene, group, member, ref): a cena com um a menos no grupo e a criatura nova logo depois.
//   splitDoc(doc, from, to): o histórico com a chave `from` do membro trocada por `to`.
//   tradeNoun(node, from, to): o nome da criatura trocado nas frases. num(member): o número no fim da chave.
//
// DECISÕES E ARMADILHAS
//   - O grupo guarda em `gone` os números que saíram: sem isso o "Ogre 3" viraria "Ogre 2", com os PV do outro.
//   - A iniciativa mora na chave do grupo; quem sai a leva pelo evento "joins the combat" (joinCombatEvent), depois da troca.
// -----------------------------------------------------------------------------

import { applyCreaturePatch, tagValue } from './creaturePatch';
import { formulaConst, lineAbility, withConst } from './creatureMath';

/** O número de um membro. */
const num = (member) => Number(String(member).match(/#(\d+)$/)?.[1]) || 1;

/** O nome da criatura trocado nas frases ("the lich" vira "the ogre"). */
function tradeNoun(node, from, to) {
  if (!from || !to || from === to) return node;
  const words = [...new Set([from, from.split(' ').pop()])].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`\\b([Tt])he (${words.join('|')})\\b`, 'g');
  const walk = (n) => (typeof n === 'string' ? n.replace(re, `$1he ${to}`) : Array.isArray(n) ? n.map(walk) : n && typeof n === 'object' ? Object.fromEntries(Object.entries(n).map(([k, v]) => [k, walk(v)])) : n);
  return walk(node);
}

/** Uma linha com os números de quem a recebe. */
export function convertLine(item, from, to) {
  const a = lineAbility(item, from);
  let out = item;
  if (a) {
    const was = from.mods[a] + from.pb;
    const now = to.mods[a] + to.pb;
    const hit = tagValue(item, 'hit');
    const dc = tagValue(item, 'dc');
    const damage = tagValue(item, 'damage');
    const edit = {
      ...(hit === was ? { hit: now } : {}),
      ...(dc === 8 + was ? { dc: 8 + now } : {}),
      ...(hit != null && damage && formulaConst(damage) != null && formulaConst(damage) === from.mods[a] ? { damage: withConst(damage, to.mods[a]) } : {}),
    };
    out = applyCreaturePatch({ action: [{ ...item, name: 'x' }] }, { items: { 'action:x': edit } }).action[0];
  }
  return { name: item.name, entries: tradeNoun(out.entries, from.noun, to.noun) };
}

/** A cena com um membro do grupo trocado por outra criatura. */
export function splitScene(scene, group, member, ref) {
  return {
    ...scene,
    participants: scene.participants.flatMap((p) => {
      if (p.kind !== 'monster' || p.ref.name !== group.ref.name || p.ref.source !== group.ref.source) return [p];
      const rest = p.count > 1 ? [{ ...p, count: p.count - 1, gone: [...(p.gone ?? []), num(member)] }] : [];
      return [...rest, { ...p, ref, count: 1, gone: undefined }];
    }),
  };
}

/** O histórico com a chave de um membro trocada. */
export function splitDoc(doc, from, to) {
  const re = new RegExp(`${JSON.stringify(from).slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\d)`, 'g');
  return JSON.parse(JSON.stringify(doc).replace(re, () => JSON.stringify(to).slice(1, -1)));
}
