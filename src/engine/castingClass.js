// =============================================================================
// castingClass: qual classe conjura as magias de um talento que segue os espaços
// =============================================================================
// O QUE FAZ
//   Um talento como o Evocation Adept dá magias pelo círculo dos espaços e não diz o atributo delas. Com duas classes conjuradoras de atributos
//   diferentes, a ficha usa a de maior número, e o Build deixa escolher outra.
//
// FUNÇÕES
//   casterWays(origins): as classes conjuradoras por atributo, da maior para a menor: [{ label, ability, abilityMod, saveDc, attackBonus }].
//   castingWay(ways, bag): a que vale: a escolhida, se ela ainda está na ficha, ou a maior. castingPick(bag, ability): o saco do talento com ela.
//
// DECISÕES E ARMADILHAS
//   - A CD e o ataque vêm do atributo e do bônus de proficiência do personagem: duas classes do mesmo atributo dão o mesmo número, e viram uma
//     opção só ("Cleric or Druid").
//   - Sem nada guardado vale a maior, e ela acompanha a ficha quando os atributos mudam. Por isso não é uma escolha pendente.
//   - A classe escolhida que saiu da ficha não prende o talento: volta a valer a maior.
// -----------------------------------------------------------------------------

const KEY = 'castingClass';

/** As classes conjuradoras da ficha, juntas por atributo, a de maior modificador na frente. */
export function casterWays(origins) {
  const ways = [];
  for (const c of (origins ?? []).filter((o) => o.kind === 'class' && o.casterCode && o.ability).sort((a, b) => b.abilityMod - a.abilityMod)) {
    const same = ways.find((w) => w.ability === c.ability);
    if (same) same.label += ` or ${c.label}`;
    else ways.push({ label: c.label, ability: c.ability, abilityMod: c.abilityMod, saveDc: c.saveDc, attackBonus: c.attackBonus });
  }
  return ways;
}

/** A classe que vale para as magias do talento. */
export const castingWay = (ways, bag) => ways.find((w) => w.ability === bag?.[KEY]?.picks?.[0]) ?? ways[0] ?? null;

/** O saco do talento com a classe escolhida, ou sem ela (a maior). */
export function castingPick(bag, ability) {
  const rest = { ...(bag ?? {}) };
  delete rest[KEY];
  return ability ? { ...rest, [KEY]: { kind: 'castingClass', picks: [ability] } } : rest;
}
