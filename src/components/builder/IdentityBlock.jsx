// =============================================================================
// IdentityBlock: o bloco de identidade (imagem, nome, linha de resumo) do app
// =============================================================================
// O QUE FAZ
//   O desenho único do topo de uma página de "coisa com nome": a imagem à esquerda (88 px, ou a imagem
//   inteira quando há), o nome como campo que parece título, o filete sob o nome no celular e a linha de
//   resumo. Usado pela ficha do personagem (CharacterIdentity) e pelo FlyBy do mestre (a aventura, a cena,
//   o NPC e o monstro), para todos serem o MESMO bloco (DDL-0372, pedido do dono).
//
// FUNÇÕES
//   IdentityBlock(props): o bloco. `image` e `onImage` desenham a imagem (sem `onImage`, nada à esquerda);
//     `onName` torna o nome editável (sem ele, o nome só se lê); `children` vai depois do nome (o lugar do
//     nível ou dos descansos na ficha); `imageExtra` vai junto da imagem (o input de arquivo escondido).
//
// DECISÕES E ARMADILHAS
//   - O CSS é o da ficha (Builder.module.css): .identity, .portrait, .name, .nameRule, .sub (§6.4: a tela que
//     parece a ficha usa o CSS da ficha, uma cópia se afasta nos cortes).
//   - `data-travel`: a imagem e o nome são o destino da viagem do card à ficha (hooks/usePageTravel.js, DDL-0433).
//   - O nome só de leitura é o mesmo input com `readOnly`, para o tamanho, a fonte e o alinhamento serem iguais.
// -----------------------------------------------------------------------------

import Icon from '../common/Icon';
import styles from '../../pages/Builder.module.css';

/**
 * O bloco de identidade.
 * @param {{ image?: string|null, imageTitle?: string, imageAlt?: string, icon?: string, onImage?: Function, imageExtra?: any,
 *   name: string, onName?: (name: string) => void, placeholder?: string, nameLabel?: string, sub?: any, tour?: string, children?: any }} props
 */
export default function IdentityBlock({
  image = null, imageTitle, imageAlt = 'Image', icon = 'portrait', onImage, imageExtra = null,
  name, onName, placeholder = '', nameLabel, sub = null, tour, children = null,
}) {
  return (
    <div className={styles.identity} data-tour={tour}>
      {onImage && (
        <div className={styles.portraitWrap}>
          <button
            type="button"
            className={image ? `${styles.portrait} ${styles.portraitFilled}` : styles.portrait}
            title={imageTitle}
            onClick={onImage}
            data-travel="portrait"
          >
            {image ? <img src={image} alt={imageAlt} /> : <Icon name={icon} />}
          </button>
          {imageExtra}
        </div>
      )}
      <div className={styles.nameWrap}>
        <input
          className={styles.name}
          data-travel="name"
          value={name}
          readOnly={!onName}
          onChange={onName ? (e) => onName(e.target.value) : undefined}
          placeholder={placeholder}
          aria-label={nameLabel ?? placeholder}
        />
        <span className={`${styles.nameRule} ornate-rule ornate-rule-center`} aria-hidden="true" />
        {sub != null && <p className={styles.sub}>{sub}</p>}
      </div>
      {children}
    </div>
  );
}
