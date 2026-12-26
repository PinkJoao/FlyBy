// =============================================================================
// sheetChanges: o que mudou nos números da ficha entre dois momentos
// =============================================================================
// O QUE FAZ
//   Compara duas fichas derivadas e diz, em pares "de, para", o que vestir um item ou subir de nível mudou (DDL-0484).
//
// FUNÇÕES
//   sheetNumbers(derived): os números comparados, [{ key, label, value }].
//   sheetChanges(before, after): [{ key, label, from, to }], só os que mudaram.
//   levelGains({ before, after, features }): as cartas do nível novo: { key, kind, title, big, lines, entries }. `features` são as do nível, no
//     formato do classFeatureLevels.
//   ordinal(n): por dentro, "1st" a "9th".
//
// DECISÕES E ARMADILHAS
//   - Só o que o jogador reconhece na mesa: a lista não é a ficha inteira.
//   - O marco "Wizard Subclass" não vira carta: as features da subclasse já dizem o que veio.
// -----------------------------------------------------------------------------

const SCORES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const ordinal = (n) => `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n] ?? 'th'}`;

/** Os números comparados. */
export function sheetNumbers(derived) {
  if (!derived) return [];
  const caster = (derived.spellcasting?.origins ?? []).find((o) => o.kind === 'class');
  return [
    { key: 'ac', label: 'Armor Class', value: derived.armorClass?.total },
    { key: 'hp', label: 'Hit Points', value: derived.maxHp },
    ...Object.entries(SCORES).map(([k, label]) => ({ key: k, label, value: derived.scores?.[k] })),
    { key: 'saves', label: 'Saving throws', value: derived.itemSaveBonus?.bonus },
    { key: 'dc', label: 'Spell save DC', value: caster?.saveDc },
    { key: 'spellAttack', label: 'Spell attack', value: caster?.attackBonus },
  ].filter((x) => Number.isFinite(x.value));
}

/** O que mudou. */
export function sheetChanges(before, after) {
  const was = new Map(sheetNumbers(before).map((x) => [x.key, x.value]));
  return sheetNumbers(after).filter((x) => was.has(x.key) && was.get(x.key) !== x.value).map((x) => ({ key: x.key, label: x.label, from: was.get(x.key), to: x.value }));
}

/** As cartas do nível novo. */
export function levelGains({ before, after, features = [] }) {
  const out = [];
  const hp = (after?.maxHp ?? 0) - (before?.maxHp ?? 0);
  if (hp) out.push({ key: 'hp', kind: 'hp', title: 'Hit Points', big: `+${hp}`, lines: [`${before.maxHp} to ${after.maxHp}`] });
  for (const f of features) {
    if (/ Subclass$/.test(f.name)) continue;
    out.push({ key: f.key, kind: 'feature', title: f.name, big: null, lines: [], entries: f.entries, from: f.from });
  }
  for (const c of sheetChanges(before, after).filter((x) => SCORES[x.key])) out.push({ key: c.key, kind: 'score', title: c.label, big: String(c.to), lines: [`${c.from} to ${c.to}`] });
  const pb = (after?.proficiencyBonus ?? 0) - (before?.proficiencyBonus ?? 0);
  if (pb) out.push({ key: 'pb', kind: 'pb', title: 'Proficiency Bonus', big: `+${after.proficiencyBonus}`, lines: ['Better at everything you are trained in'] });
  const spells = [];
  const [a, b] = [before?.spellcasting ?? {}, after?.spellcasting ?? {}];
  for (const [lv, n] of Object.entries(b.slots ?? {})) {
    const more = n - (a.slots?.[lv] ?? 0);
    if (more > 0) spells.push(`+${more} ${ordinal(Number(lv))}-level slot${more > 1 ? 's' : ''}`);
  }
  if (b.pactSlots && (b.pactSlots.count !== a.pactSlots?.count || b.pactSlots.level !== a.pactSlots?.level)) spells.push(`${b.pactSlots.count} Pact slots, ${ordinal(b.pactSlots.level)} level`);
  const sum = (s, key) => (s.origins ?? []).filter((o) => o.kind === 'class').reduce((n, o) => n + (o[key] ?? 0), 0);
  const cantrips = sum(b, 'cantripLimit') - sum(a, 'cantripLimit');
  const prepared = sum(b, 'prepareLimit') - sum(a, 'prepareLimit');
  if (cantrips > 0) spells.push(`+${cantrips} cantrip${cantrips > 1 ? 's' : ''}`);
  if (prepared > 0) spells.push(`+${prepared} prepared spell${prepared > 1 ? 's' : ''}`);
  if (spells.length) out.push({ key: 'spells', kind: 'spells', title: 'Magic', big: null, lines: spells });
  return out;
}
