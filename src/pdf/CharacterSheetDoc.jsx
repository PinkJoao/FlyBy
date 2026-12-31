// =============================================================================
// CharacterSheetDoc: a ficha PDF do FlyBy, em @react-pdf/renderer
// =============================================================================
// O QUE FAZ
//   A ficha PRÓPRIA do app: sem a organização da ficha oficial, sem
//   arte, logo ou marca. Recebe o `model` do sheetModel e desenha em
//   fluxo, uma seção depois da outra, cada uma começando numa página nova: a de
//   combate, as features, a conjuração, o inventário e a história, conforme as
//   seções ligadas nas opções. Em toda página: o papel do tema, a moldura dupla,
//   o nome no alto (da segunda em diante) e a paginação no pé.
//
// FUNÇÕES
//   CharacterSheet({ model, onRender }): o documento; `model.fit` são as alturas medidas (measure.jsx), e sem elas valem as estimativas.
//
// DECISÕES E ARMADILHAS
//   - As fontes são registradas por quem chama (exportPdf, o preview e os
//     testes), com registerPdfFonts: o caminho do arquivo depende do ambiente.
//   - Uma só <Page>, com as seções em lista plana: uma View em volta de uma seção faz o @react-pdf cortar texto no pé (sections.jsx).
//   - A seção sem conteúdo (sem magia, sem item) não desenha nem abre página.
//   - Depois da página de combate, cada seção abre página nova só quando há
//     texto longo (alguma feature completa ou os cartões de magia); na ficha
//     compacta elas seguem uma depois da outra. O equipamento, a história e as notas nunca forçam página: tomam o que sobra da anterior.
// -----------------------------------------------------------------------------

import { Document, Page } from '@react-pdf/renderer';
import { themeFor, FONTS } from './theme';
import { PageBackground, RunningHeader, Footer } from './parts';
import { emblemCredit } from './classEmblem';
import { PAD, pageSize } from './page';
import { CombatSection, FeaturesSection, SpellsSection, CreaturesSection, InventorySection, BiographySection, NotesSection } from './sections';

/** As seções que continuam na folha da anterior, se couberem. */
const FLOWS = new Set(['inventory', 'bio', 'notes']);

/** A ficha completa. `model.fit` são as alturas medidas (measure.jsx). */
export default function CharacterSheet({ model, onRender }) {
  const opts = model.options;
  const t = themeFor(opts.theme);
  const { width, height, w, contentHeight } = pageSize(opts.pageSize);
  const s = opts.sections;
  const { fit } = model;
  const compact = !model.featureGroups.some((g) => g.detail === 'full') && !model.spellcasting.cards?.length;

  const parts = [
    s.combat && ['combat', CombatSection, { m: model, opts, contentHeight }],
    s.features && model.featureGroups.length > 0 && ['features', FeaturesSection, { groups: model.featureGroups }],
    s.spells && model.spellcasting.origins.length > 0 && ['spells', SpellsSection, { sc: model.spellcasting, fit, contentHeight }],
    s.creatures && model.creatures?.length > 0 && ['creatures', CreaturesSection, { cards: model.creatures, fit, contentHeight }],
    s.inventory && ['inventory', InventorySection, { inv: model.inventory }],
    s.biography && ['bio', BiographySection, { b: model.biography, portrait: opts.fields.portrait ? model.header.portrait : null }],
    model.notes?.length > 0 && ['notes', NotesSection, { notes: model.notes }],
  ].filter(Boolean);

  return (
    <Document title={model.header.name || 'Character Sheet'} author="FlyBy" creator="FlyBy" producer="FlyBy" language="en" onRender={onRender}>
      <Page
        size={[width, height]}
        style={{ paddingTop: PAD.top, paddingBottom: PAD.bottom, paddingHorizontal: PAD.side, fontFamily: FONTS.body, backgroundColor: t.page }}
      >
        <PageBackground t={t} width={width} height={height} />
        <RunningHeader t={t} name={model.header.name} width={width} />
        {parts.map(([key, Section, props], i) => {
          const fresh = i > 0 && (i === 1 && s.combat ? true : !compact && !FLOWS.has(key));
          return <Section key={key} t={t} w={w} {...props} start={fresh ? { break: true } : { gap: i ? 14 : 0 }} />;
        })}
        <Footer t={t} width={width} credit={s.combat ? emblemCredit(model.header.classIds ?? []) : ''} />
      </Page>
    </Document>
  );
}
