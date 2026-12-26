// =============================================================================
// restLearn.test: o que se aprende num descanso longo
// =============================================================================
// O QUE FAZ
//   Quais textos dão a escolha, e a ficha com ela dentro: o ataque, a perícia e a ferramenta.
//
// FUNÇÕES
//   fl(name, text): um catálogo com esta feature.
//
// DECISÕES E ARMADILHAS
//   - Os textos são os dos livros (MPMM, AAG, EFA, FRHoF), encurtados.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { learnedNow, restProficiencies, restProficiencyModifier, withLearned } from './restLearn';
import { weaponAttacks } from './playCatalog';

const fl = (name, text) => ({ featureList: [{ name, entries: [text] }] });
const derived = {
  proficiencyBonus: 3,
  modifiers: { str: 2, dex: 1, int: 1 },
  skills: { arc: { ability: 'int', proficiency: 0, bonus: 2 }, ath: { ability: 'str', proficiency: 1, bonus: 5 } },
  weapons: ['Simple Weapons'],
  tools: ["Thieves' Tools"],
  inventory: [{ uid: 'a', group: 'weapon', kind: 'melee', category: 'Martial', equipped: true, raw: { name: 'Longsword', dmg1: '1d8', dmgType: 'S', weaponCategory: 'martial' } }],
};

describe('restProficiencies', () => {
  it('lê do texto, nunca do nome', () => {
    expect(restProficiencies(fl('Trance', "Whenever you finish this trance, you can gain two proficiencies that you don't have, each one with a weapon or a tool of your choice"))[0]).toMatchObject({ tools: 2, skills: 0 });
    expect(restProficiencies(fl('Astral Knowledge', 'Whenever you finish a long rest, you gain proficiency in one skill of your choice and with one weapon or tool of your choice'))[0]).toMatchObject({ skills: 1, tools: 1 });
    expect(restProficiencies(fl('Severed from Dreams', 'In addition, when you finish a Long Rest, you gain proficiency in one skill of your choice.'))[0]).toMatchObject({ skills: 1, tools: 0 });
    expect(restProficiencies(fl('Zhentarim Tactics', 'When you finish a Long Rest, choose a skill in which you have proficiency. You have Expertise in that skill until you finish your next Long Rest.'))[0]).toMatchObject({ expertise: 1 });
    expect(restProficiencies(fl('Trance', "You don't need to sleep. You can finish a Long Rest in 4 hours."))).toEqual([]);
  });
});

describe('withLearned', () => {
  const learn = (args) => [{ id: 'm1', ...restProficiencyModifier({ feature: 'Trance', ...args }) }];

  it('a arma escolhida entra na conta do ataque', () => {
    const before = weaponAttacks({}, derived)[0];
    const after = weaponAttacks({}, withLearned(derived, learn({ weapons: ['Longsword'] })))[0];
    expect([before.proficient, before.toHit.total]).toEqual([false, 2]);
    expect([after.proficient, after.toHit.total]).toEqual([true, 5]);
  });

  it('a perícia troca a meia proficiência pela inteira, e a Expertise dobra', () => {
    const d = withLearned(derived, learn({ skills: ['arc'], expertise: ['ath'] }));
    expect(d.skills.arc).toMatchObject({ proficiency: 1, bonus: 4 });
    expect(d.skills.ath).toMatchObject({ proficiency: 2, bonus: 8 });
  });

  it('a ferramenta entra uma vez só, e sem escolha a ficha é a mesma', () => {
    expect(withLearned(derived, learn({ tools: ["Thieves' Tools", "Smith's Tools"] })).tools).toEqual(["Thieves' Tools", "Smith's Tools"]);
    expect(withLearned(derived, [{ id: 'x', effects: [] }])).toBe(derived);
  });

  it('dura até o próximo descanso longo e se acha pela feature', () => {
    const list = learn({ weapons: ['Longsword'], tools: ['Lute'] });
    expect(list[0]).toMatchObject({ duration: 'longRest', label: 'Trance: Longsword, Lute' });
    expect(learnedNow(list, 'Trance')).toMatchObject({ id: 'm1', weapons: ['Longsword'], tools: ['Lute'] });
    expect(learnedNow(list, 'Astral Trance')).toBeNull();
  });
});
