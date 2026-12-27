// =============================================================================
// IdentityStep: o nome e o rosto
// =============================================================================
// O QUE FAZ
//   O cartão do personagem É o formulário: o rosto grande, o nome escrito nele, quem ele é numa linha, e uma fileira de rostos. O que se
//   conta dele é a parada seguinte (PersonalityStep).
//
// FUNÇÕES
//   nameOf(character): o nome, vazio enquanto é o padrão.
//   Faces(props): o emblema da classe, o retrato de agora, as sugestões e o "+" que abre a janela.
//   IdentityStep(props): o passo.
//
// DECISÕES E ARMADILHAS
//   - Tocar num rosto troca o retrato na hora; tocar no retrato abre a mesma janela da ficha (PortraitPicker).
//   - O dado no canto do campo troca o nome por outro da espécie (NameDice); aqui ele está sempre à vista.
//   - O emblema fica por trás do retrato: enquanto a imagem não chega, o cartão não fica vazio.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { speciesText } from '../../../engine/names';
import Icon from '../../common/Icon';
import NameDice from '../../common/NameDice';
import { useImagePaste } from '../../common/imagePaste';
import { portraitIcon } from '../../common/portraitIcon';
import { usePortraitPicker } from '../../common/usePortraitPicker';
import { usePortraitFaces } from '../../common/usePortraitFaces';
import { classHue } from '../../home/classHue';
import Landscape from '../../home/Landscape';
import { useGuideHelp } from '../guidePages';
import { heroLine } from '../heroLine';
import { openStopHelp } from '../openStopHelp';
import styles from './IdentityStep.module.css';

const FACES = 6;

const HELP = { title: 'Who are you?', what: 'A name and a face, so the table knows who is talking. None of it changes a rule, and both can change later. The emblem of your class works fine until you find a picture.' };

const nameOf = (character) => (character.meta?.name && character.meta.name !== 'New Character' ? character.meta.name : '');

/** Os rostos à mão. */
function Faces({ character, picker }) {
  const meta = character.meta ?? {};
  const { items } = usePortraitFaces(character, FACES);
  const [last, setLast] = useState(null);
  const link = meta.portraitCredit?.link;
  const current = meta.portrait ? items.find((it) => it.url === meta.portrait || (link && it.credit?.link === link))?.hash ?? last : null;
  const mine = !!meta.portrait && !items.some((it) => it.hash === current);
  return (
    <div className={styles.faces} role="group" aria-label="Faces">
      <button type="button" className={styles.pick} aria-pressed={!meta.portrait} aria-label="Your class emblem" onClick={picker.clear}>
        <Landscape name={character.id} hue={classHue(character)} className={styles.scene} />
        <Icon name={portraitIcon(character)} />
      </button>
      {mine && <button type="button" className={styles.pick} aria-pressed aria-label="Your picture" onClick={picker.open}><img src={meta.portrait} alt="" /></button>}
      {items.slice(0, mine ? FACES - 1 : FACES).map((it, i) => (
        <button
          key={it.hash}
          type="button"
          className={styles.pick}
          aria-pressed={!mine && current === it.hash}
          aria-label={`Suggested portrait ${i + 1}`}
          onClick={() => {
            setLast(it.hash);
            picker.apply(it);
          }}
        >
          <img src={it.thumb} alt="" referrerPolicy="no-referrer" />
        </button>
      ))}
      <button type="button" className={`${styles.pick} ${styles.other}`} aria-label="Another picture" title="Another picture" onClick={picker.open}><Icon name="plus" /></button>
    </div>
  );
}

export default function IdentityStep({ character, derived, db, onChange }) {
  const meta = character.meta ?? {};
  const picker = usePortraitPicker(character, onChange);
  const rename = (name) => onChange({ ...character, meta: { ...meta, name } });
  useImagePaste(picker.paste);
  useGuideHelp('Help with this choice', () => openStopHelp(HELP));
  return (
    <div className={styles.name}>
      <div className={styles.card} style={{ '--hue': classHue(character) }}>
        <button type="button" className={styles.face} onClick={picker.open} aria-label="Change the picture">
          <Landscape name={character.id} hue={classHue(character)} className={styles.scene} />
          <Icon name={portraitIcon(character)} />
          {meta.portrait && <img key={meta.portrait.slice(-40)} className="motion-page" src={meta.portrait} alt="" />}
        </button>
        <div className={styles.field}>
          <NameDice species={speciesText(character)} db={db} name={nameOf(character)} onName={rename} centered size={26}>
            <input
              type="text"
              value={nameOf(character)}
              placeholder="Write a name"
              aria-label="Name"
              autoComplete="off"
              enterKeyHint="done"
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              onChange={(e) => rename(e.target.value)}
            />
          </NameDice>
        </div>
        <small>{heroLine(character, derived, db)}</small>
      </div>
      <Faces character={character} picker={picker} />
      {picker.extra}
    </div>
  );
}
