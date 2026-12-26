// =============================================================================
// whatIf.test: o que mudaria na ficha, sobre o SRD embutido
// =============================================================================
// O QUE FAZ
//   Prova as linhas de "On your sheet" (DDL-0495): vestir uma armadura troca a que se usa, empunhar uma arma diz o ataque, uma escolha diz o que dá, e a
//   troca por identidade acha o saco de escolhas onde ele estiver sem mexer no personagem.
//
// FUNÇÕES
//   model(cls), item(name): um personagem modelo e um item do SRD. line(lines, label): a linha com este rótulo.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import models from '../dev/playModels.json';
import { deriveFromDb } from './resolve';
import { choiceChanges, isTrained, itemChanges, withReplaced } from './whatIf';

const model = (cls) => structuredClone(Object.values(models.characters ?? models).find((c) => c.classes?.[0]?.classId === cls && c.classes.length === 1));
const item = (name) => [...bundle['items-base'].baseitem, ...bundle.items.item].find((i) => i.name === name && i.source === 'XPHB');
const line = (lines, label) => lines.find((l) => l.label === label);

describe('itemChanges', () => {
  it('a armadura vestida troca a que se usa: a CA vai da de agora à dela', () => {
    const c = { ...model('fighter'), inventory: [] };
    const now = deriveFromDb(c, bundle);
    const plate = line(itemChanges(c, bundle, item('Plate Armor'), now), 'Armor Class');
    expect(plate).toEqual({ label: 'Armor Class', from: now.armorClass.total, to: 18 + (now.armorClass.total > 10 + now.modifiers.dex ? 1 : 0) });
    const worn = { ...c, inventory: [{ uid: 'a', itemId: 'Leather Armor', source: 'XPHB', quantity: 1, equipped: true, attuned: false }] };
    const after = line(itemChanges(worn, bundle, item('Plate Armor'), deriveFromDb(worn, bundle)), 'Armor Class');
    expect(after.to).toBe(plate.to);
    expect(line(itemChanges(worn, bundle, item('Shield'), deriveFromDb(worn, bundle)), 'Armor Class').to).toBe(after.from + 2);
  });

  it('a arma diz o ataque, e que não se sabe usá-la', () => {
    const c = model('wizard');
    const now = deriveFromDb(c, bundle);
    expect(line(itemChanges(c, bundle, item('Greataxe'), now), 'Your attack').value).toMatch(/not trained$/);
    expect(line(itemChanges(c, bundle, item('Quarterstaff'), now), 'Your attack').value).toMatch(/^[+-]\d+ to hit$/);
    expect(line(itemChanges(c, bundle, item('Quarterstaff'), now), 'Load').value).toMatch(/ lb, of \d+$/);
    expect([isTrained(now, item('Greataxe')), isTrained(now, item('Quarterstaff')), isTrained(now, item('Plate Armor')), isTrained(now, item('Rope'))]).toEqual([false, true, false, true]);
  });
});

describe('choiceChanges', () => {
  it('uma perícia a mais aparece com o bônus, de e para', () => {
    const c = model('fighter');
    const bag = c.classes[0].choices;
    const picks = bag.skill.picks;
    const now = deriveFromDb(c, bundle);
    const free = ['acr', 'ani', 'ath', 'his', 'ins', 'itm', 'prc', 'sur'].find((s) => now.skills[s].proficiency === 0);
    const next = withReplaced(c, bag, { ...bag, skill: { ...bag.skill, picks: [picks[0], free] } });
    expect(next.classes[0].choices.skill.picks).toEqual([picks[0], free]);
    expect(c.classes[0].choices.skill.picks).toEqual(picks);
    const lines = choiceChanges(now, deriveFromDb(next, bundle));
    expect(lines).toHaveLength(2);
    expect(lines.map((l) => [l.from, l.to]).flat().every((v) => /^[+-]\d+$/.test(v))).toBe(true);
  });

  it('o saco que não está na ficha não muda nada', () => {
    const c = model('fighter');
    expect(withReplaced(c, {}, { skill: {} })).toBeNull();
    expect(withReplaced(c, undefined, {})).toBeNull();
    expect(choiceChanges(null, null)).toEqual([]);
  });

  it('trocar de espécie diz o que se ganha e o que se perde', () => {
    const c = model('fighter');
    const now = deriveFromDb({ ...c, species: null }, bundle);
    const dwarf = deriveFromDb({ ...c, species: { id: 'dwarf', source: 'XPHB', choices: {}, lineage: null } }, bundle);
    const lines = choiceChanges(now, dwarf);
    expect(line(lines, 'Darkvision')).toEqual({ label: 'Darkvision', from: null, to: '120 ft' });
    expect(line(lines, 'New resistances').value).toMatch(/poison/i);
    expect(line(choiceChanges(dwarf, now), 'Darkvision').to).toBe('none');
  });
});
