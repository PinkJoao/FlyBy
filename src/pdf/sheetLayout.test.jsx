// =============================================================================
// sheetLayout.test: a ficha PDF inteira, sem texto cortado nem perdido
// =============================================================================
// O QUE FAZ
//   Diagrama fichas de verdade com as fontes do app e confere as páginas: nada passa do pé, todo parágrafo do modelo está em alguma folha,
//   nos dois papéis, com e sem a medição.
//
// FUNÇÕES
//   sheet(id, preset, extra): o modelo de uma ficha. laid(model): as páginas dela.
// -----------------------------------------------------------------------------

import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import bundle from '../data/srdBundle.json';
import models from '../dev/playModels.json';
import { prepareDb } from '../engine/prepareDb';
import { deriveFromDb } from '../engine/resolve';
import CharacterSheet from './CharacterSheetDoc';
import { registerPdfFonts } from './fonts';
import { checkLayout } from './layoutCheck';
import { layoutOf, measureSheet } from './measure';
import { applyPreset } from './pdfOptions';
import { buildSheetModel } from './sheetModel';

const db = prepareDb(bundle);
const sheet = (id, preset = 'standard', extra = {}) => {
  const c = models.find((m) => m.id === id);
  return buildSheetModel(c, deriveFromDb(c, db), db, { ...applyPreset({}, preset), ...extra });
};
const laid = (model) => layoutOf(<CharacterSheet model={model} />);

beforeAll(() => registerPdfFonts((url) => join(import.meta.dirname, '../..', url)));

describe('a ficha diagramada', () => {
  it.each([
    ['model-m24-wizard-11', 'standard', 'A4'],
    ['model-m24-wizard-11', 'complete', 'LETTER'],
    ['model-m24-ranger-20', 'standard', 'A4'],
    ['model-m24-paladin-11', 'complete', 'A4'],
    ['model-m24-fighter-3', 'compact', 'LETTER'],
  ])('%s, %s, %s: nada cortado, nada perdido', async (id, preset, pageSize) => {
    const model = await measureSheet(sheet(id, preset, { pageSize }));
    expect(model.fit.top).toBeGreaterThan(100);
    expect(checkLayout(await laid(model), model).problems).toEqual([]);
  }, 30_000);

  it.each(['model-m24-druid-20', 'model-lc-elf-high-5'])('%s com os summons e as formas: nada cortado', async (id) => {
    const base = applyPreset({}, 'compact');
    const c = models.find((m) => m.id === id);
    const model = await measureSheet(buildSheetModel(c, deriveFromDb(c, db), db, { ...base, sections: { ...base.sections, creatures: true } }, { bestiary: db.bestiary.monster }));
    expect(model.creatures.length).toBeGreaterThan(0);
    expect(checkLayout(await laid(model), model).problems).toEqual([]);
  }, 30_000);

  it('sem a medição a ficha sai inteira, com mais folga', async () => {
    const model = sheet('model-m24-wizard-11');
    expect(checkLayout(await laid(model), model).problems).toEqual([]);
  }, 30_000);

  it('a conferência acusa o cartão que não cabe', async () => {
    const model = await measureSheet(sheet('model-m24-wizard-11'));
    const tiny = Object.fromEntries(Object.keys(model.fit.spellCards).map((k) => [k, 10]));
    const { problems } = checkLayout(await laid({ ...model, fit: { ...model.fit, spellCards: tiny } }), model);
    expect(problems.length).toBeGreaterThan(0);
  }, 30_000);
});
