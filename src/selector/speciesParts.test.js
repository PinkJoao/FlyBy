// =============================================================================
// speciesParts.test: os traços e as linhagens de uma espécie (DDL-0486)
// =============================================================================
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { lineageLines, traitsOf } from './speciesParts';

const base = { name: 'Elf', entries: [{ type: 'entries', name: 'Darkvision', entries: ['You see in the dark.'] }] };
const drow = { name: 'Elf; Drow', entries: [...base.entries, { type: 'entries', name: 'Drow Magic', entries: ['You know the {@spell Dancing Lights|XPHB} cantrip.'] }] };

describe('as partes de uma espécie', () => {
  it('marca só o traço que a linhagem mudou', () => {
    expect(traitsOf(drow, base).map((t) => [t.name, t.changed])).toEqual([['Darkvision', false], ['Drow Magic', true]]);
    expect(traitsOf(base, null).every((t) => !t.changed)).toBe(true);
  });

  it('a linha da linhagem diz só o que ela dá', () => {
    const line = lineageLines([drow], base).get('Elf; Drow');
    expect(line).toContain('Dancing Lights');
    expect(line).not.toContain('see in the dark');
  });
});
