// =============================================================================
// TopIdentity: a imagem, o nome e o caminho no topo da campanha, da aventura e da cena
// =============================================================================
// O QUE FAZ
//   A capa como miniatura ao lado do nome, que quebra em mais linhas em vez de ser cortado, e embaixo dele o caminho: tocar no nome da
//   aventura volta para ela. Tocar na miniatura abre a imagem, ou o escolhedor quando não há.
//
// FUNÇÕES
//   TopIdentity({ image, count, imageTitle, onImage, name, onName, placeholder, nameLabel, path, sub, headRef }): o bloco; `headRef` o recebe, para ele se dobrar na
//     linha do topo (TopRow). `count`: quantas imagens
//     há, no canto da miniatura. `path`: [{ label, to }], do mais alto ao mais perto. `sub`: o texto no lugar do caminho.
//
// DECISÕES E ARMADILHAS
//   - A ficha do jogador continua com o IdentityBlock, de retrato grande: lá o retrato é o personagem.
//   - O nome é um campo que cresce (AutoTextarea): Enter termina a edição, em vez de quebrar a linha.
// -----------------------------------------------------------------------------

import { Fragment } from 'react';
import { useLeaveTo } from '../../hooks/useBack';
import Icon from '../common/Icon';
import { AutoTextarea } from '../common/TextLine';
import styles from './TopIdentity.module.css';

export default function TopIdentity({ headRef = null, image = null, count = 0, imageTitle, onImage, name, onName, placeholder, nameLabel, path = [], sub = null }) {
  const leaveTo = useLeaveTo();
  return (
    <div ref={headRef} className={styles.identity} data-fold-from="" data-scene-part="who">
      <button type="button" className={styles.thumb} title={imageTitle} aria-label={imageTitle} onClick={onImage} data-press>
        {image ? <img src={image} alt="" /> : <Icon name="addImage" />}
        {count > 1 && <span className={styles.count} aria-hidden="true">{count}</span>}
      </button>
      <div className={styles.text}>
        <AutoTextarea
          className={styles.name}
          data-scene-name=""
          rows={1}
          value={name}
          onChange={(e) => onName(e.target.value.replace(/\s*\n\s*/g, ' '))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
          placeholder={placeholder}
          aria-label={nameLabel}
        />
        {sub != null && <p className={styles.sub}>{sub}</p>}
        {path.length > 0 && (
          <nav className={styles.path} aria-label="Where this is">
            {path.map((p, i) => (
              <Fragment key={p.to}>
                {i > 0 && <Icon name="chevronRight" className={styles.arrow} />}
                <a
                  href={p.to}
                  className={styles.step}
                  onClick={(e) => {
                    e.preventDefault();
                    leaveTo(p.to);
                  }}
                >
                  {p.label}
                </a>
              </Fragment>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
