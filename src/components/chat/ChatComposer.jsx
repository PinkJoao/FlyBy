// =============================================================================
// ChatComposer: o campo que fala com a mesa
// =============================================================================
// O QUE FAZ
//   No pé do chat, com uma sessão aberta: escrever e mandar uma mensagem, ou uma imagem do aparelho (escolhida ou colada).
//
// FUNÇÕES
//   ChatComposer({ onSay, onPicture }): `onPicture(file)` recebe o arquivo e devolve uma promessa.
//
// DECISÕES E ARMADILHAS
//   - Enter manda e Shift+Enter quebra a linha. O campo cresce até quatro linhas e depois rola.
//   - Depois de mandar, o foco fica no campo: no celular o teclado não fecha entre uma mensagem e outra.
// -----------------------------------------------------------------------------

import { useLayoutEffect, useRef, useState } from 'react';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { imageFromTransfer } from '../common/imagePaste';
import styles from './Chat.module.css';

const MAX = 500;

export default function ChatComposer({ onSay, onPicture }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef(null);
  const file = useRef(null);
  useLayoutEffect(() => {
    const el = field.current;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);
  const send = () => {
    if (!text.trim()) return;
    onSay(text);
    setText('');
    field.current.focus();
  };
  const show = async (f) => {
    if (!f) return;
    setBusy(true);
    await onPicture(f);
    setBusy(false);
  };
  return (
    <form className={styles.composer} onSubmit={(e) => { e.preventDefault(); send(); }}>
      <Button icon onClick={() => file.current.click()} busy={busy} title="Send a picture" aria-label="Send a picture"><Icon name="addPicture" /></Button>
      <input ref={file} type="file" accept="image/*" hidden aria-label="Picture for the table" onChange={(e) => { show(e.target.files[0]); e.target.value = ''; }} />
      <textarea
        ref={field}
        rows={1}
        className={styles.field}
        value={text}
        maxLength={MAX}
        placeholder="Message the table"
        aria-label="Message the table"
        enterKeyHint="send"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          send();
        }}
        onPaste={(e) => {
          const f = imageFromTransfer(e.clipboardData);
          if (!f) return;
          e.preventDefault();
          show(f);
        }}
      />
      <Button icon type="submit" variant="primary" disabled={!text.trim()} title="Send" aria-label="Send"><Icon name="send" /></Button>
    </form>
  );
}
