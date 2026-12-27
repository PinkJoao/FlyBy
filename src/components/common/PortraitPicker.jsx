// =============================================================================
// PortraitPicker: a janela única do retrato, na ficha e no guia
// =============================================================================
// O QUE FAZ
//   Os retratos sugeridos para o personagem (um toque escolhe), a galeria inteira, o envio de um arquivo, os quatro sites de busca e
//   o campo de colar uma imagem ou um link.
//
// FUNÇÕES
//   PortraitPicker(props): o corpo da janela; quem a abre é o usePortraitPicker.
//
// DECISÕES E ARMADILHAS
//   - Eram duas telas para a mesma coisa: os controles soltos no guia e a janela da ficha. A janela é uma só; quem chama só a abre.
//   - Um toque escolhe e fecha: trocar de novo é abrir de novo. A prévia em tela cheia continua na galeria (See all).
//   - A busca abre os sites só depois de "Search the web": quatro links sempre à vista eram ruído para quem já achou um rosto.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { characterPortraitTags } from '../../engine/portraitSuggestions';
import Button from './Button';
import Collapse from './Collapse';
import { useDialogClose } from './dialogContext';
import { useImagePaste } from './imagePaste';
import ImageUrlField from './ImageUrlField';
import PortraitSearchLinks from './PortraitSearchLinks';
import { usePortraitFaces } from './usePortraitFaces';
import styles from './PortraitPicker.module.css';

const COUNT = 6;

/** O corpo da janela. */
export default function PortraitPicker({ character, onItem, onFile, onUpload, onText, onAll }) {
  const close = useDialogClose();
  const { items, failed } = usePortraitFaces(character, COUNT);
  const [search, setSearch] = useState(false);
  const [text, setText] = useState('');
  const tags = useMemo(() => characterPortraitTags(character), [character]);
  const run = (fn) => (...args) => {
    close();
    fn(...args);
  };
  useImagePaste(run(onFile));
  const submit = (e) => {
    e?.preventDefault();
    if (text.trim()) run(onText)(text.trim());
  };
  return (
    <div className={styles.panel}>
      {!failed && (
        <div className={styles.grid}>
          {items.length
            ? items.map((it, i) => (
              <button key={it.hash} type="button" className={styles.face} onClick={() => run(onItem)(it)} aria-label={`Suggested portrait ${i + 1}`}>
                <img src={it.thumb} alt="" referrerPolicy="no-referrer" />
              </button>
            ))
            : Array.from({ length: COUNT }, (_, i) => <span key={i} className={styles.face} />)}
        </div>
      )}
      <Button variant="link" onClick={run(onAll)}>See all the suggestions</Button>
      <div className={styles.row}>
        <Button onClick={run(onUpload)}>Upload an image</Button>
        <Button aria-expanded={search} onClick={() => setSearch(!search)}>Search the web</Button>
      </div>
      <Collapse open={search}><PortraitSearchLinks tags={tags} /></Collapse>
      <form className={styles.row} onSubmit={submit}>
        <ImageUrlField className={styles.input} placeholder="Paste an image or a link" value={text} onChange={setText} onImage={run(onFile)} onSubmit={submit} />
        {text.trim() && <Button type="submit" variant="primary">Use it</Button>}
      </form>
    </div>
  );
}
