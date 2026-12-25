// =============================================================================
// PasteCode: o campo de um código colado
// =============================================================================
// O QUE FAZ
//   Recebe o link do convite ou um dos códigos da sessão por texto, para quando a câmera não ajuda.
//
// FUNÇÕES
//   PasteCode({ onCode, placeholder }): `onCode(text, 'paste')` com o texto sem os espaços das pontas.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Button from '../common/Button';
import styles from './Session.module.css';

export default function PasteCode({ onCode, placeholder = 'Or paste the code' }) {
  const [text, setText] = useState('');
  return (
    <form
      className={styles.paste}
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onCode(text.trim(), 'paste');
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="Session code" autoComplete="off" spellCheck={false} />
      <Button type="submit">Use code</Button>
    </form>
  );
}
