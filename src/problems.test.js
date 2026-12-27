// =============================================================================
// problems.test: as mensagens de problema dizem a causa certa e o que fazer
// =============================================================================
// O QUE FAZ
//   Os casos de src/problems.js contra os erros que o motor dá de verdade.
//
// FUNÇÕES
//   thrown(fn): o erro que `fn` lança.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { rollFormula, sequenceRng } from './engine/dice';
import { ADVENTURE_FILE } from './schema/dmFiles';
import { createCharacter } from './schema/character';
import { dieRange, fileKindOf, foundryProblem, importProblem, isLoadProblem, missingCreature, pdfProblem, rollProblem } from './problems';

/** O erro que `fn` lança. */
function thrown(fn) {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return null;
}

describe('os problemas de uma rolagem', () => {
  it('um valor que não cabe no dado diz a faixa, sem texto técnico', () => {
    const e = thrown(() => rollFormula('1d20', { rng: sequenceRng([25]) }));
    expect(dieRange(e)).toBe('A d20 goes from 1 to 20. Enter the number your die shows.');
    expect(rollProblem(e)).toEqual({ title: 'Nothing was rolled', message: 'A d20 goes from 1 to 20. Enter the number your die shows. Nothing was spent.' });
  });

  it('uma fórmula que o app não lê guarda o texto técnico à parte', () => {
    const e = thrown(() => rollFormula('1d6 + @nada'));
    const said = rollProblem(e, 'Nothing was used');
    expect(dieRange(e)).toBeNull();
    expect(said.title).toBe('Nothing was used');
    expect(said.message).not.toContain('@nada');
    expect(said.detail).toContain('@nada');
  });
});

describe('os exports', () => {
  it('um pedaço que não chegou pede a conexão, nos três motores', () => {
    for (const text of ['Failed to fetch dynamically imported module: x.js', 'error loading dynamically imported module: x.js', 'Importing a module script failed.']) {
      expect(isLoadProblem(new TypeError(text))).toBe(true);
      expect(pdfProblem(new TypeError(text)).message).toContain('Check your connection');
      expect(foundryProblem(new TypeError(text)).message).toContain('Check your connection');
    }
  });

  it('uma causa desconhecida é dita como desconhecida', () => {
    const e = new TypeError("Cannot read properties of undefined (reading 'x')");
    expect(isLoadProblem(e)).toBe(false);
    expect(pdfProblem(e).message).toContain('could not tell why');
    expect(pdfProblem(e).detail).toContain('Cannot read');
  });
});

describe('o que um arquivo é', () => {
  const actor = { type: 'character', system: {}, items: [] };

  it('reconhece o personagem do FlyBy, o do Foundry, o backup antigo, a aventura e o monstro', () => {
    expect(fileKindOf(createCharacter())).toBe('character');
    expect(fileKindOf(actor)).toBe('character');
    expect(fileKindOf({ id: 'a', classes: [] })).toBe('character');
    expect(fileKindOf({ kind: ADVENTURE_FILE, adventure: {} })).toBe('adventure');
    expect(fileKindOf({ type: 'npc', system: {}, items: [] })).toBe('creature');
    expect(fileKindOf({ kind: 'flyby-backup' })).toBe('backup');
    for (const raw of [null, 3, 'x', [], [1], {}, { foo: 1 }]) expect(fileKindOf(raw)).toBeNull();
  });

  it('diz onde importar o arquivo certo no lugar errado', () => {
    expect(importProblem({ kind: ADVENTURE_FILE }, 'character').message).toContain('This file is an adventure');
    expect(importProblem(actor, 'adventure').message).toContain('This file is a character');
    expect(importProblem(null, 'character').message).toContain('exported from Foundry VTT or from FlyBy');
    expect(importProblem(actor, 'character', new Error('x')).detail).toBe('x');
  });
});

describe('a criatura que não abriu', () => {
  it('separa a lista que não carregou da criatura que a fonte não tem', () => {
    expect(missingCreature([])).toContain('Check your connection');
    expect(missingCreature([{ name: 'Wolf' }])).toContain('Game data source');
  });
});
