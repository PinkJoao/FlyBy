// =============================================================================
// NotesBlock: as notas do jogador
// =============================================================================
// O QUE FAZ
//   Um campo e Add em cima, e as notas embaixo, da mais nova para a mais velha, cada uma com o dia e a campanha. Tocar numa a edita no lugar
//   (TextLine). É o mesmo bloco na Biography, em Build, e na aba Story, em Play (DDL-0491).
//
// FUNÇÕES
//   NotesBlock({ characterId, identity, where, onChange }): `onChange` recebe um patch de `identity`; `where` é a campanha da sessão ligada.
//
// DECISÕES E ARMADILHAS
//   - O rascunho mora fora do componente (DRAFTS): trocar de aba no meio de uma frase, em pleno jogo, não a apaga.
//   - Remover pergunta antes: não há volta.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { addNote, editNote, noteDay, notesOf, removeNote } from '../../engine/notes';
import Button from './Button';
import { confirm } from './dialog';
import TextLine, { AutoTextarea } from './TextLine';
import styles from './NotesBlock.module.css';

const DRAFTS = new Map();

/** As notas de um personagem. */
export default function NotesBlock({ characterId, identity, where = null, onChange }) {
  const [draft, setDraft] = useState(DRAFTS.get(characterId) ?? '');
  const [edit, setEdit] = useState(null);
  const notes = notesOf(identity);
  const write = (text) => {
    DRAFTS.set(characterId, text);
    setDraft(text);
  };
  const add = () => {
    if (!draft.trim()) return;
    onChange({ notes: addNote(identity, draft, { where }) });
    write('');
  };
  const remove = async (id) => {
    if (!(await confirm({ title: 'Remove this note?', message: 'It cannot be brought back.', confirmLabel: 'Remove', danger: true }))) return;
    setEdit(null);
    onChange({ notes: removeNote(identity, id) });
  };
  const done = () => {
    if (!edit.text.trim()) onChange({ notes: removeNote(identity, edit.id) });
    setEdit(null);
  };
  const type = (note, text) => {
    setEdit({ id: note.id, text });
    if (text.trim()) onChange({ notes: editNote(identity, note.id, text) });
  };

  return (
    <div className={styles.notes}>
      <div className={styles.write}>
        <AutoTextarea className={styles.field} rows={2} value={draft} placeholder="A name, a promise, a clue…" aria-label="New note" onChange={(e) => write(e.target.value)} />
        <Button variant="primary" onPage onClick={add} disabled={!draft.trim()}>Add</Button>
      </div>
      {notes.map((n) => (
        <TextLine
          key={n.id}
          text={edit?.id === n.id ? edit.text : n.text}
          note={noteDay(n)}
          editing={edit?.id === n.id}
          multiline
          label="Note"
          onOpen={() => setEdit({ id: n.id, text: n.text })}
          onText={(text) => type(n, text)}
          onRemove={() => remove(n.id)}
          onDone={done}
        />
      ))}
    </div>
  );
}
