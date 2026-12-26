// =============================================================================
// Hero: o alto das abas Species e Background: a arte, o nome e a troca
// =============================================================================
// O QUE FAZ
//   A arte do livro (que abre em tela cheia) ou, sem ela, uma paisagem tirada do nome com o ícone do assunto; por cima, o nome, uma linha
//   de apoio, Change e o X (DDL-0486; as duas abas desde o DDL-0491).
//
// FUNÇÕES
//   Hero(props): `name`, `sub`, `art` (de artOf), `icon`, `wide` (a arte é um cenário deitado), `onOpen` (o nome abre o texto),
//     `onChange`, `onClear` e `clearTitle`.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { showImageViewer } from '../../store/imageViewerStore';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Landscape from '../home/Landscape';
import styles from './Hero.module.css';

/** O alto de uma aba. */
export default function Hero({ name, sub = null, art = [], icon, wide = false, onOpen = null, onChange, onClear, clearTitle }) {
  const [failed, setFailed] = useState(null);
  const src = art[0]?.src && failed !== art[0].src ? art[0].src : null;
  return (
    <div className={[styles.hero, src && styles.withArt, wide && styles.wide].filter(Boolean).join(' ')}>
      {src ? (
        <button type="button" className={styles.art} onClick={() => showImageViewer(art, 0)} aria-label={`View the picture of ${name}`}>
          <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
        </button>
      ) : (
        <>
          <Landscape name={name} className={styles.land} />
          <span className={styles.emblem} aria-hidden="true"><Icon name={icon} /></span>
        </>
      )}
      <div className={styles.title}>
        <h3>{onOpen ? <button type="button" className={styles.open} onClick={onOpen}>{name}</button> : name}</h3>
        {sub && <span>{sub}</span>}
      </div>
      <div className={styles.heroActs}>
        <Button className={styles.onArt} onClick={onChange}>Change</Button>
        <Button icon className={styles.onArt} onClick={onClear} aria-label="Clear" title={clearTitle}><Icon name="close" /></Button>
      </div>
    </div>
  );
}
