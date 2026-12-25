// =============================================================================
// CoverIdentity: a capa e o nome no topo da campanha e da aventura
// =============================================================================
// O QUE FAZ
//   O IdentityBlock da ficha com a capa no lugar do retrato (DDL-0372): tocar com capa abre o visualizador, com Change e Remove; sem
//   capa, o escolhedor de imagem.
//
// FUNÇÕES
//   CoverIdentity({ cover, setCover, name, onName, noun, sub }): `noun` é "campaign" ou "adventure".
//     fromFile(file): lê a imagem escolhida. open(), view(): o escolhedor e o visualizador.
// -----------------------------------------------------------------------------

import { useRef } from 'react';
import { showImageViewer } from '../../store/imageViewerStore';
import IdentityBlock from '../builder/IdentityBlock';
import { fileToPortrait } from '../common/imageFile';
import { showImageSource } from '../common/imageSourceDialog';
import { portraitFromText } from '../common/portraitChoice';

export default function CoverIdentity({ cover, setCover, name, onName, noun, sub }) {
  const input = useRef(null);
  const fromFile = async (file) => {
    const image = await fileToPortrait(file).catch(() => null);
    if (image) setCover(image);
  };
  const open = () =>
    showImageSource({
      title: cover ? 'Change cover' : 'Add cover',
      onUpload: () => input.current?.click(),
      onUseUrl: async (text) => setCover((await portraitFromText(text)).portrait ?? null),
      onImage: fromFile,
      ...(cover ? { onRemove: () => setCover(null) } : {}),
    });
  const view = () =>
    showImageViewer([{ src: cover, alt: 'Cover' }], 0, [
      { label: 'Change', onClick: open },
      { label: 'Remove', tone: 'danger', onClick: () => setCover(null) },
    ]);

  return (
    <>
      <IdentityBlock
        image={cover}
        imageAlt="Cover"
        imageTitle={cover ? 'View cover' : 'Add a cover'}
        icon="addImage"
        onImage={cover ? view : open}
        name={name}
        onName={onName}
        placeholder={`Untitled ${noun}`}
        nameLabel={`${noun[0].toUpperCase()}${noun.slice(1)} name`}
        sub={sub}
      />
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) fromFile(file);
        }}
      />
    </>
  );
}
