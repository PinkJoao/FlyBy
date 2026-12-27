// =============================================================================
// notes.test: testes das notas do jogador
// =============================================================================
// O QUE FAZ
//   A lista, a data em palavras e a tolerância a um dado antigo ou estragado.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { addNote, editNote, noteDay, notesOf, removeNote } from './notes';

const now = new Date(2026, 11, 26, 21, 30);

describe('notes', () => {
  it('a mais nova primeiro, com a campanha', () => {
    const first = { notes: addNote({}, '  The key is in the well. ', { now, where: 'Storm Coast' }) };
    const both = { notes: addNote(first, 'Ask Mira.', { now }) };
    expect(notesOf(both).map((n) => n.text)).toEqual(['Ask Mira.', 'The key is in the well.']);
    expect(notesOf(both)[1].where).toBe('Storm Coast');
    expect(addNote(both, '   ')).toEqual(both.notes);
  });

  it('edita, e tira a que ficou vazia', () => {
    const identity = { notes: addNote({}, 'One', { now }) };
    const { id } = identity.notes[0];
    expect(editNote(identity, id, 'Two')[0]).toMatchObject({ id, text: 'Two' });
    expect(editNote(identity, id, ' ')).toEqual([]);
    expect(removeNote(identity, id)).toEqual([]);
  });

  it('a data em palavras', () => {
    const on = (d, where) => noteDay({ at: d.toISOString(), where }, now);
    expect(on(new Date(2026, 11, 26, 0, 5))).toBe('Today');
    expect(on(new Date(2026, 11, 25, 23, 50), 'Storm Coast')).toBe('Yesterday, Storm Coast');
    expect(on(new Date(2026, 10, 2))).toBe('Nov 2, 2026');
  });

  it('um dado estranho não quebra a tela', () => {
    expect(notesOf(null)).toEqual([]);
    expect(notesOf({ notes: 'texto' })).toEqual([]);
    expect(notesOf({ notes: [null, { id: 'a' }, { id: 'b', text: 'ok', at: 'x' }] })).toHaveLength(1);
    expect(noteDay({ at: 'x' })).toBe('');
  });
});
