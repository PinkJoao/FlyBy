// =============================================================================
// notes: as notas que o jogador guarda no personagem
// =============================================================================
// O QUE FAZ
//   Puro. `identity.notes` é uma lista aditiva de { id, at, text, where }: a data em ISO, o texto e a campanha em que a nota foi escrita.
//
// FUNÇÕES
//   listOf(identity): a lista válida, como está guardada. notesOf(identity): as notas, da mais nova para a mais velha. addNote(identity, text, { where, now }): a lista com uma nova.
//   editNote(identity, id, text): a lista com o texto trocado; vazio tira a nota. removeNote(identity, id): sem ela.
//   noteDay(note, now): "Today", "Yesterday" ou "Dec 26, 2026", com a campanha quando há.
//
// DECISÕES E ARMADILHAS
//   - São do jogador (DDL-0491): não vão para o Foundry nem pela sessão ao mestre, e no PDF só saem quando ele pede.
//   - Guardada da mais velha para a mais nova; quem mostra inverte.
// -----------------------------------------------------------------------------

import { makeId } from '../schema/character';

const listOf = (identity) => (Array.isArray(identity?.notes) ? identity.notes.filter((n) => n?.id && String(n.text ?? '').trim()) : []);

/** As notas, da mais nova para a mais velha. */
export function notesOf(identity) {
  return listOf(identity).reverse();
}

/** A lista com uma nota nova no fim; sem texto, a mesma. */
export function addNote(identity, text, { where = null, now = new Date() } = {}) {
  const clean = String(text ?? '').trim();
  if (!clean) return listOf(identity);
  return [...listOf(identity), { id: makeId(), at: now.toISOString(), text: clean, ...(where ? { where } : {}) }];
}

/** A lista com o texto de uma nota trocado. */
export function editNote(identity, id, text) {
  return String(text ?? '').trim() ? listOf(identity).map((n) => (n.id === id ? { ...n, text } : n)) : removeNote(identity, id);
}

/** A lista sem uma nota. */
export function removeNote(identity, id) {
  return listOf(identity).filter((n) => n.id !== id);
}

/** O dia de uma nota, e a campanha. */
export function noteDay(note, now = new Date()) {
  const at = new Date(note.at);
  if (Number.isNaN(at.getTime())) return note.where ?? '';
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(at)) / 86400000);
  const day = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return [day, note.where].filter(Boolean).join(', ');
}
