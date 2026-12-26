// =============================================================================
// cardTags: as etiquetas de uma opção numa lista só
// =============================================================================
// O QUE FAZ
//   A raridade, os pré-requisitos e os badges que o `card` da entity declara, na mesma lista e com o tom de cada um. A linha do painel as mostra como
//   fatos (selector/rowModel.js, DDL-0495).
//
// FUNÇÕES
//   cardTags(card): [{ text, tone, color? }].
//
// DECISÕES E ARMADILHAS
//   - A forma fixa dos cards (DDL-0286) saiu com eles: a linha tem a altura que o texto pede.
// -----------------------------------------------------------------------------

const PREREQ_TONE = { ok: 'success', bad: 'danger', unknown: 'warning' };
const BADGE_TONE = { blue: 'info', accent: 'accent', red: 'danger', neutral: 'neutral' };

/** As etiquetas do card numa lista só: raridade, pré-requisitos, badges. */
export function cardTags(card) {
  const out = [];
  if (card?.rarity) out.push({ text: card.rarity.label, color: card.rarity.color ?? null, tone: 'neutral' });
  for (const p of card?.prereqs ?? []) out.push({ text: p.text, tone: PREREQ_TONE[p.status] ?? 'neutral' });
  for (const b of card?.badges ?? []) {
    if (!b) continue;
    if (typeof b === 'string') out.push({ text: b, tone: 'accent' });
    else out.push({ text: b.text, tone: BADGE_TONE[b.tone] ?? 'accent' });
  }
  return out;
}
