// =============================================================================
// usePortraitPicker: trocar o retrato de um personagem
// =============================================================================
// O QUE FAZ
//   Abre a janela do retrato (PortraitPicker) e grava o que se escolheu, de onde quer que venha.
//
// FUNÇÕES
//   usePortraitPicker(character, save): { open(), apply(item), paste(file), clear(), extra }. `extra` são o campo de arquivo e a
//     galeria, que o dono da tela põe na página.
//
// DECISÕES E ARMADILHAS
//   - Tudo parte da ficha MAIS NOVA da store: a janela guarda o `character` de quando abriu.
// -----------------------------------------------------------------------------

import { useRef, useState } from 'react';
import useCharacterStore from '../../store/characterStore';
import { menu } from './dialog';
import { fileToPortrait } from './imageFile';
import { applySuggestion, portraitFromText } from './portraitChoice';
import PortraitPicker from './PortraitPicker';
import PortraitSuggestionsModal from './PortraitSuggestionsModal';

/** A janela do retrato de um personagem. */
export function usePortraitPicker(character, save) {
  const file = useRef(null);
  const [gallery, setGallery] = useState(false);
  const write = (c, fields) => save({ ...c, meta: { ...c.meta, ...fields } });
  const now = () => useCharacterStore.getState().getById(character.id) ?? character;
  const paste = async (image) => {
    try {
      write(now(), { portrait: await fileToPortrait(image), portraitCredit: null });
    } catch {
      /* arquivo ilegível: mantém o retrato atual */
    }
  };
  const apply = (item) => applySuggestion(item, character.id, write, now());
  const open = () => menu({
    title: 'Choose a picture',
    maxWidth: 440,
    content: (
      <PortraitPicker
        character={character}
        onItem={apply}
        onFile={paste}
        onUpload={() => file.current?.click()}
        onText={async (text) => {
          const fields = await portraitFromText(text);
          write(now(), fields);
        }}
        onAll={() => setGallery(true)}
      />
    ),
  });
  const extra = (
    <>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const image = e.target.files?.[0];
          e.target.value = '';
          if (image) paste(image);
        }}
      />
      {gallery && (
        <PortraitSuggestionsModal
          character={character}
          onSelect={(item) => {
            apply(item);
            setGallery(false);
          }}
          onClose={() => setGallery(false)}
        />
      )}
    </>
  );
  return { open, apply, paste, clear: () => write(now(), { portrait: null, portraitCredit: null }), extra };
}
