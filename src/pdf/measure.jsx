// =============================================================================
// measure: as alturas de verdade dos blocos da ficha PDF
// =============================================================================
// O QUE FAZ
//   Diagrama uma vez, fora da ficha, o que precisa ser encaixado (o alto e a coluna direita da página de combate, as tabelas de magia, cada
//   cartão) e devolve o modelo com as alturas em `fit`, medidas com a fonte da ficha.
//
// FUNÇÕES
//   layoutOf(element): as páginas diagramadas de um documento, com a caixa de cada nó.
//   probe(id, width, el): um bloco a medir.
//   measureSheet(model): o modelo com `fit`; se a medição falhar, volta sem ele e a ficha usa as estimativas.
//
// DECISÕES E ARMADILHAS
//   - `_INTERNAL__LAYOUT__DATA_` é interno do @react-pdf: ao atualizar a biblioteca, rode measure.test.jsx. Sem ele a ficha ainda sai, com folga.
//   - O elemento passado a layoutOf tem de levar `onRender` até o Document.
//   - A folha da medição é bem alta e sem quebra, senão a altura de um bloco grande viria partida.
// -----------------------------------------------------------------------------

import { Document, Page, View, pdf } from '@react-pdf/renderer';
import { cloneElement } from 'react';
import { themeFor, FONTS } from './theme';
import { pageSize } from './page';
import { CombatTop, CombatRight, SpellTop, SpellCard, CreatureCard } from './sections';

const TALL = 100000;

/** As páginas diagramadas de um documento. */
export async function layoutOf(element) {
  let pages = [];
  await pdf(cloneElement(element, { onRender: (r) => { pages = r?._INTERNAL__LAYOUT__DATA_?.children ?? []; } })).toBlob();
  return pages;
}

/** Um bloco a medir. */
const probe = (id, width, el) => <View key={id} id={id} style={{ width, flexShrink: 0 }}>{el}</View>;

/** O modelo com as alturas medidas. */
export async function measureSheet(model) {
  const t = themeFor(model.options.theme);
  const { fields: f, pageSize: size } = model.options;
  const { w } = pageSize(size);
  const spells = model.spellcasting.cards ?? [];
  const creatures = model.creatures ?? [];
  try {
    const [page] = await layoutOf(
      <Document>
        <Page size={[w, TALL]} wrap={false} style={{ fontFamily: FONTS.body }}>
          {probe('top', w, <CombatTop m={model} t={t} f={f} />)}
          {probe('right', w * 0.64 - 6, <CombatRight m={model} t={t} f={f} />)}
          {probe('spells', w, <SpellTop sc={model.spellcasting} t={t} />)}
          {spells.map((c) => probe(`s:${c.key}`, w * 0.49, <SpellCard card={c} t={t} />))}
          {creatures.map((c) => probe(`c:${c.key}`, w * 0.49, <CreatureCard card={c} t={t} />))}
        </Page>
      </Document>,
    );
    const height = Object.fromEntries(page.children.map((n) => [n.props.id, n.box.height]));
    if (!(height.top > 0)) return model;
    const of = (kind, list) => Object.fromEntries(list.map((c) => [c.key, height[`${kind}:${c.key}`]]));
    return { ...model, fit: { top: height.top, right: height.right, spells: height.spells, spellCards: of('s', spells), creatureCards: of('c', creatures) } };
  } catch (e) {
    console.warn('Could not measure the sheet, using estimates', e);
    return model;
  }
}
