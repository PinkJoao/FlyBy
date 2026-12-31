// =============================================================================
// layoutCheck: a ficha PDF diagramada conferida contra o modelo
// =============================================================================
// O QUE FAZ
//   Olha as páginas de layoutOf (measure.jsx) e diz o que deu errado: texto que passa do pé da folha, texto do modelo que não está em
//   página nenhuma, e folhas quase vazias. Só as conferências o usam.
//
// FUNÇÕES
//   squeeze(text), lineText(node), runText(runs): só letras e números; o texto de um nó; o de uma lista de runs.
//   eachText(node, top, visit): percorre os textos com a posição na folha.
//   wantedText(model): todo parágrafo que o modelo manda escrever.
//   checkLayout(pages, model): `{ problems, sparse }`.
//
// DECISÕES E ARMADILHAS
//   - Compara só letras e números: a quebra de linha tira espaços e pode pôr hífen.
// -----------------------------------------------------------------------------

import { PAD } from './page';

const SPARSE_BELOW = 260;
const squeeze = (text) => String(text).replace(/[^A-Za-z0-9]/g, '');
const lineText = (node) => (node.lines ?? []).map((l) => l.string).join('');
const runText = (runs) => runs.map((r) => r.text).join('');

/** Percorre os textos de um nó. */
function eachText(node, top, visit) {
  const y = top + (node.box?.top ?? 0);
  if (node.type === 'TEXT') visit(node, y + node.box.height);
  else for (const child of node.children ?? []) eachText(child, y, visit);
}

/** Todo parágrafo que a ficha tem de trazer. */
export function wantedText(model) {
  const out = [];
  const grab = (blocks) => (blocks ?? []).forEach((b) => {
    if (b.type === 'p') out.push(runText(b.runs));
    else if (b.type === 'list') b.items.forEach(grab);
    else if (b.type === 'inset') grab(b.blocks);
    else if (b.type === 'table') b.rows.flat().forEach((cell) => out.push(runText(cell)));
  });
  for (const g of model.featureGroups) {
    if (g.detail === 'full') grab(g.flavor);
    for (const item of g.items) {
      out.push(item.name);
      if (g.detail !== 'full') continue;
      grab(item.blocks);
      for (const o of item.options) grab(o.blocks);
    }
  }
  for (const c of model.spellcasting.cards ?? []) [[{ type: 'p', runs: [{ text: c.name }] }], c.blocks, c.higher].forEach(grab);
  for (const c of model.creatures ?? []) [c.traits, c.actions].forEach(grab);
  for (const g of model.inventory.groups) for (const it of g.items) grab(it.blocks);
  return out;
}

/** O que está errado nas páginas. */
export function checkLayout(pages, model) {
  const problems = [];
  let sparse = 0;
  let all = '';
  for (const [i, page] of pages.entries()) {
    const foot = page.box.height - PAD.bottom;
    let last = 0;
    for (const child of page.children) {
      if (child.props?.fixed) continue;
      eachText(child, 0, (node, bottom) => {
        all += lineText(node);
        last = Math.max(last, bottom);
        if (bottom > foot + 1.5) problems.push(`page ${i + 1}, ${Math.round(bottom - foot)} pt past the foot: "${lineText(node).slice(0, 40)}"`);
      });
    }
    if (last < SPARSE_BELOW && i < pages.length - 1) sparse += 1;
  }
  const found = squeeze(all);
  for (const text of wantedText(model)) if (!found.includes(squeeze(text))) problems.push(`missing: "${text.slice(0, 50)}"`);
  return { problems, sparse };
}
