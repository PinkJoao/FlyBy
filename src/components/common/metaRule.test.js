// =============================================================================
// metaRule.test: a regra por trás de cada dado de uma prévia (DDL-0486)
// =============================================================================
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { metaRuleEntry } from './metaRule';

const db = {
  variantrules: { variantrule: [{ name: 'Size', source: 'XPHB', ruleType: 'C', entries: ['x'] }, { name: 'Creature Type', source: 'XPHB', ruleType: 'C', entries: ['x'] }] },
  'items-base': { itemMastery: [{ name: 'Vex', source: 'XPHB', entries: ['x'] }] },
};

describe('metaRule', () => {
  it('acha a regra pelo rótulo, pela regra da entity ou pela maestria', () => {
    expect(metaRuleEntry(db, { label: 'Size', value: 'Medium' })?.name).toBe('Size');
    expect(metaRuleEntry(db, { label: 'Type', value: 'Fey', rule: 'Creature Type|XPHB' })?.name).toBe('Creature Type');
    expect(metaRuleEntry(db, { label: 'Mastery', value: 'Vex' })?.name).toBe('Vex');
  });
  it('sem a regra na fonte, fica texto', () => {
    expect(metaRuleEntry(db, { label: 'Speed', value: '30 ft' })).toBeNull();
    expect(metaRuleEntry(db, { label: 'Type', value: 'Wondrous' })).toBeNull();
    expect(metaRuleEntry(null, { label: 'Size' })).toBeNull();
  });
});
