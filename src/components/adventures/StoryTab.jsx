// =============================================================================
// StoryTab: o texto, as imagens e as notas do mestre, da campanha ou da aventura
// =============================================================================
// O QUE FAZ
//   A aba World da campanha e a Notes da aventura (DDL-0454): as imagens em carrossel, um texto e as DM notes.
//
// FUNÇÕES
//   StoryTab({ record, field, label, placeholder, update, saveNow }): `record` é a campanha ou a aventura; `field`, o campo do texto.
//     addImage(src), removeImage(i), pick(): as imagens.
// -----------------------------------------------------------------------------

import Chip from '../common/Chip';
import ImageCarousel from '../common/ImageCarousel';
import { AutoTextarea } from '../common/RoleplayField';
import { fileToPortrait } from '../common/imageFile';
import { showImageSource } from '../common/imageSourceDialog';
import { portraitFromText } from '../common/portraitChoice';
import styles from './AdventureTabs.module.css';

export default function StoryTab({ record, field, label, placeholder, update, saveNow }) {
  const images = record.images;
  const addImage = (src) => src && saveNow({ images: [...images, src] });
  const removeImage = (i) => saveNow({ images: images.filter((_, j) => j !== i) });
  const pick = () =>
    showImageSource({
      title: 'Add image',
      onUpload: () => document.getElementById('story-image')?.click(),
      onUseUrl: async (text) => addImage((await portraitFromText(text)).portrait),
      onImage: async (file) => addImage(await fileToPortrait(file).catch(() => null)),
    });

  return (
    <div className={styles.stack}>
      {images.length > 0 && <ImageCarousel images={images.map((src, i) => ({ src, alt: `Image ${i + 1}` }))} />}
      <div className={styles.chips}>
        {images.map((src, i) => (
          <Chip key={`${i}-${src.slice(-12)}`} onRemove={() => removeImage(i)}>Image {i + 1}</Chip>
        ))}
        <Chip add onClick={pick}>Image</Chip>
        <input
          id="story-image"
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) addImage(await fileToPortrait(file).catch(() => null));
          }}
        />
      </div>
      <label className={styles.field}>
        <span className={styles.label}>{label}</span>
        <AutoTextarea
          className={styles.text}
          value={record[field]}
          placeholder={placeholder}
          onChange={(e) => update({ [field]: e.target.value })}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>DM notes (only you)</span>
        <AutoTextarea
          className={styles.text}
          value={record.notes}
          placeholder="Secrets, hooks, what happens if…"
          onChange={(e) => update({ notes: e.target.value })}
        />
      </label>
    </div>
  );
}
