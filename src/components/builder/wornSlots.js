// =============================================================================
// wornSlots: o que está em cada mão, no corpo e em cada sintonia
// =============================================================================
// O QUE FAZ
//   Lê do inventário derivado quem ocupa cada encaixe da aba Inventory (DDL-0486) e o que cabe num encaixe vazio.
//
// FUNÇÕES
//   codes(entry): os códigos das propriedades da arma. isTwoHanded(entry), isShield(entry).
//   wornSlots(entries, attuneMax): { slots, also, held }: os encaixes { key, label, icon, entry, blocked }, o que está em uso e não tem
//     encaixe, e os uids que a lista de baixo não repete.
//   fitsSlot(slot, entry): este item, solto e fora de uso, cabe no encaixe?
//   slotLine(entry): o dano ou a CA, curto.
//
// DECISÕES E ARMADILHAS
//   - A ficha guarda só "equipado", sem dizer a mão: a primeira arma vai para a mão principal, o escudo ou a segunda arma para a outra. A
//     terceira arma equipada, o foco e as ferramentas vão para a linha "Also in use". Nada disso é gravado.
//   - A arma de duas mãos fecha a outra mão; se mesmo assim há um escudo ou outra arma, ele aparece: a ficha não esconde o que está marcado.
//   - Um item sintonizado e equipado (a Flame Tongue) aparece na mão E na sintonia: são dois usos dele.
// -----------------------------------------------------------------------------

import { DAMAGE_NAME } from '../../engine/playCatalog';

const codes = (entry) => (entry?.raw?.property ?? []).map((p) => (typeof p === 'string' ? p : p?.uid ?? '').split('|')[0]);
const isTwoHanded = (entry) => codes(entry).includes('2H');
const isShield = (entry) => entry?.group === 'armor' && entry.armorSlot === 'shield';

/** Quem ocupa cada encaixe. */
export function wornSlots(entries, attuneMax) {
  const on = entries.filter((e) => e.equipped && !e.container);
  const weapons = on.filter((e) => e.group === 'weapon');
  const armor = on.filter((e) => e.group === 'armor' && !isShield(e));
  const main = weapons[0] ?? null;
  const off = on.find(isShield) ?? weapons[1] ?? null;
  const bonded = entries.filter((e) => e.attuned);
  const slots = [
    { key: 'main', label: 'Main hand', icon: 'itemWeapon', entry: main },
    { key: 'off', label: 'Off hand', icon: 'armorClass', entry: off, blocked: !off && isTwoHanded(main) },
    { key: 'armor', label: 'Armor', icon: 'itemArmor', entry: armor[0] ?? null },
  ];
  const bonds = Array.from({ length: Math.max(attuneMax, bonded.length) }, (_, i) => ({ key: `bond-${i}`, label: 'Free bond', icon: 'sparkles', entry: bonded[i] ?? null, over: i >= attuneMax }));
  const shown = new Set([main, off, armor[0]].filter(Boolean).map((e) => e.uid));
  const also = on.filter((e) => !shown.has(e.uid) && !e.attuned);
  return { slots, bonds, also, held: new Set([...on, ...bonded].map((e) => e.uid)) };
}

/** O item cabe neste encaixe? */
export function fitsSlot(key, entry) {
  if (entry.container) return false;
  if (key.startsWith('bond')) return !!entry.required && !entry.attuned;
  if (entry.equipped) return false;
  if (key === 'armor') return entry.group === 'armor' && !isShield(entry);
  if (key === 'main') return entry.group === 'weapon';
  return isShield(entry) || (entry.group === 'weapon' && !isTwoHanded(entry));
}

/** O dano ou a CA de um item, curto. */
export function slotLine(entry) {
  const raw = entry.raw;
  if (raw?.dmg1) return `${raw.dmg1}${raw.dmg2 && codes(entry).includes('V') ? ` (${raw.dmg2})` : ''} ${DAMAGE_NAME[raw.dmgType] ?? ''}`.trim();
  if (isShield(entry)) return `+${raw?.ac ?? 2} AC`;
  if (raw?.ac) return `AC ${raw.ac}`;
  return '';
}
