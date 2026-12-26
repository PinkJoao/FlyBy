// =============================================================================
// spellMarks: as marcas de uma magia (concentração, ritual, sempre pronta) e o que elas dizem
// =============================================================================
// O QUE FAZ
//   Diz quais marcas a linha de uma magia mostra e abre a explicação delas, com as regras tocáveis (DDL-0486).
//
// FUNÇÕES
//   spellMarks(entry, { origin }): as marcas: { key, letter, name, text }.
//   showSpellMarks(entry, { origin, costs }): a janela com as marcas e os gastos desta magia.
//
// DECISÕES E ARMADILHAS
//   - Só o que muda a decisão de preparar ou de lançar vira marca; escola, tempo e componentes estão na janela da magia.
//   - As letras C e R são as que os livros e o 5e.tools usam.
// -----------------------------------------------------------------------------

import { isConcentration, isRitual } from '../../engine/spells';
import { showRulePopup } from '../common/RulePopup';

const COST_RULE = { action: 'Action', bonus: 'Bonus Action', reaction: 'Reaction' };

/** As marcas da linha de uma magia. */
export function spellMarks(entry, { origin = null } = {}) {
  const raw = entry.raw;
  const out = [];
  if (isConcentration(raw)) out.push({ key: 'concentration', letter: 'C', name: 'Concentration', text: 'You hold this spell with {@status Concentration|XPHB}. You can hold one at a time, and taking damage may end it.' });
  if (isRitual(raw)) out.push({ key: 'ritual', letter: 'R', name: 'Ritual', text: 'You can cast it as a {@variantrule Ritual|XPHB}. It takes 10 minutes longer and spends no spell slot.' });
  if (entry.granted) out.push({ key: 'always', letter: null, name: 'Always Prepared', text: `${origin?.label ? `${origin.label} gives you this spell` : 'You were given this spell'}. It is always ready and does not count against your prepared spells.` });
  return out;
}

/** A janela que explica as marcas de uma magia. */
export function showSpellMarks(entry, { origin = null, costs = [] } = {}) {
  const lines = [
    ...spellMarks(entry, { origin }),
    ...costs.map((c) => ({ name: c.source ? `${c.label} (${c.source})` : c.label, text: COST_RULE[c.tone] ? `Casting it takes your {@variantrule ${COST_RULE[c.tone]}|XPHB}.` : `Casting it takes: ${c.label}.` })),
  ];
  showRulePopup({ type: 'spell', name: entry.raw.name, source: entry.raw.source, entries: lines.map((l) => ({ type: 'entries', name: l.name, entries: [l.text] })) });
}
