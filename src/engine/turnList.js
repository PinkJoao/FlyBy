// =============================================================================
// turnList: o que uma parte do turno paga, a começar pelo que é do personagem
// =============================================================================
// O QUE FAZ
//   Junta, para a ação, a ação bônus ou a reação, os ataques com a arma pronta, as magias e as features com os usos que restam, e por último as
//   ações básicas (o SlotPanel desenha). As básicas por último: no começo, enchiam a tela.
//
// FUNÇÕES
//   usesText(state, catalog, key): "2/4" de um recurso, ou null.
//   attackRows(basics, ctx, catalog): uma linha por arma de cada ação de atacar, com a ação que a paga.
//   spellRows(slot, ctx, catalog, state): as magias que cabem nesse gasto, com o que resta.
//   turnList(slot, choices, ctx, catalog, state): { attacks, spells, moreSpells, features, basics }.
//
// DECISÕES E ARMADILHAS
//   - A ação de atacar cujas armas aparecem sai das básicas: seria a mesma coisa duas vezes. A de mágica fica, porque também tem itens e pergaminhos.
//   - Uma conjuradora tem vinte magias de ação: passando de SPELLS_SHOWN, a lista traz só os truques, e `moreSpells` diz quantas são ao todo; quem
//     abre todas é a ação Magic, que já as separa por nível.
//   - O que resta de uma magia é o uso próprio dela, quando tem, ou os espaços do nível dela. Sem espaço do nível a linha continua tocável: dá para
//     lançar com um maior.
// -----------------------------------------------------------------------------

import { ACTION_MEANS, offhandAttack, spellCosts } from './playBasicActions';
import { slotPoolsFor } from './playCast';
import { remainingOf } from './playState';

const SPELLS_SHOWN = 8;

const usesText = (state, catalog, key) => {
  const r = key ? (catalog?.resources ?? []).find((x) => x.key === key) : null;
  return r ? `${remainingOf(state, r.key, r.max)}/${r.max}` : null;
};

function attackRows(basics, ctx, catalog) {
  return basics
    .filter((b) => ACTION_MEANS[b.name] === 'attack')
    .flatMap((b) => {
      const list = b.name === 'Opportunity Attack' ? ctx.melee : b.name === 'Two-Weapon Fighting' ? ctx.light : ctx.attacks;
      return list.map((attack) => ({ key: `${b.key}|${attack.key}`, from: b, attack, shown: b.name === 'Two-Weapon Fighting' ? offhandAttack(attack, catalog) : attack }));
    });
}

function spellRows(slot, ctx, catalog, state) {
  return ctx.spells
    .filter(({ spell }) => spellCosts(spell, catalog).some((c) => c.cost === slot))
    .map(({ origin, spell }) => {
      const pools = origin.kind === 'item' ? [] : slotPoolsFor(catalog, state, spell.level);
      const own = usesText(state, catalog, spell.uses ?? spell.chargeKey);
      return { key: `${origin.key}|${spell.key}`, origin, spell, left: own ?? (pools.length ? pools.map((p) => `${p.left}/${p.max}`).join(' + ') : null) };
    })
    .sort((a, b) => a.spell.level - b.spell.level);
}

export function turnList(slot, choices, ctx, catalog, state) {
  const attacks = attackRows(choices.basics, ctx, catalog);
  const spells = spellRows(slot, ctx, catalog, state);
  const many = spells.length > SPELLS_SHOWN;
  const covered = new Set(attacks.map((a) => a.from.key));
  return {
    attacks,
    spells: many ? spells.filter((s) => s.spell.level === 0) : spells,
    moreSpells: many ? spells.length : 0,
    features: choices.features.map((f) => ({ ...f, left: usesText(state, catalog, f.activity.consumes?.[0]?.key ?? f.action.pool) })),
    basics: choices.basics.filter((b) => !covered.has(b.key)),
    readied: slot === 'reaction' ? state.combat?.used?.readied ?? null : null,
  };
}
