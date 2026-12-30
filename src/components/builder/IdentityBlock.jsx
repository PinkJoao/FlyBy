// =============================================================================
// IdentityBlock: o bloco de identidade (imagem, nome, linha de resumo) do app
// =============================================================================
// O QUE FAZ
//   O desenho único do topo de uma página de "coisa com nome": a imagem à esquerda (88 px, ou a imagem
//   inteira quando há), o nome como campo que parece título, o filete sob o nome no celular e a linha de
//   resumo. Usado pela ficha do personagem (CharacterIdentity) e pelo FlyBy do mestre (a aventura, a cena,
//   o NPC e o monstro), para todos serem o MESMO bloco.
//
// FUNÇÕES
//   IdentityBlock(props): o bloco. `image` e `onImage` desenham a imagem (sem `onImage`, nada à esquerda);
//     `onName` torna o nome editável (sem ele, o nome só se lê), e `dice` ({ species, db, quiet }) põe nele o dado (NameDice); `children` vai depois do nome (o lugar do
//     nível ou dos descansos na ficha); `imageExtra` vai junto da imagem (o input de arquivo escondido); `hue` e `seed` são a
//     paisagem atrás dela, e `life` o que o jogo desenha por cima (LivePortrait).
//
// DECISÕES E ARMADILHAS
//   - O CSS é o da ficha (Builder.module.css): .identity, .name, .nameRule, .sub (a tela que
//     parece a ficha usa o CSS da ficha, uma cópia se afasta nos cortes).
//   - `data-travel`: a imagem e o nome são o destino da viagem do card à ficha (hooks/usePageTravel.js).
//   - O nome é um textarea de uma linha que cresce: comprido, ele quebra em vez de sair cortado. O Enter termina, e nunca entra uma quebra no nome.
//   - O nome só de leitura é o mesmo campo com `readOnly`, para o tamanho, a fonte e o alinhamento serem iguais.
// -----------------------------------------------------------------------------

import LivePortrait from '../common/LivePortrait';
import { AutoTextarea } from '../common/TextLine';
import NameDice from '../common/NameDice';
import styles from '../../pages/Builder.module.css';

/**
 * O bloco de identidade.
 * @param {{ image?: string|null, imageTitle?: string, imageAlt?: string, icon?: string, onImage?: Function, imageExtra?: any,
 *   name: string, onName?: (name: string) => void, placeholder?: string, nameLabel?: string, dice?: object|null, sub?: any, tour?: string, hue?: number, seed?: string, life?: any, children?: any }} props
 */
export default function IdentityBlock({
  image = null, imageTitle, imageAlt = 'Image', icon = 'portrait', onImage, imageExtra = null,
  name, onName, placeholder = '', nameLabel, dice = null, sub = null, tour, hue = 270, seed = '', life = null, children = null,
}) {
  const field = (
    <AutoTextarea
      className={styles.name}
      data-travel="name"
      rows={1}
      value={name}
      readOnly={!onName}
      onChange={onName ? (e) => onName(e.target.value.replace(/\s*\n\s*/g, ' ')) : undefined}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        e.currentTarget.blur();
      }}
      placeholder={placeholder}
      aria-label={nameLabel ?? placeholder}
    />
  );
  return (
    <div className={styles.identity} data-tour={tour} data-who="">
      {onImage && (
        <div className={styles.portraitWrap} data-flip="who-face" data-flip-size="">
          <LivePortrait src={image} icon={icon} alt={imageAlt} title={imageTitle} hue={hue} seed={seed} onClick={onImage} travel>{life}</LivePortrait>
          {imageExtra}
        </div>
      )}
      <div className={styles.nameWrap} data-flip="who-name" data-flip-fade="move" data-flip-swap="">
        {dice ? <NameDice {...dice} name={name} onName={onName}>{field}</NameDice> : field}
        <span className={`${styles.nameRule} ornate-rule ornate-rule-center`} aria-hidden="true" />
        {sub != null && <p className={styles.sub}>{sub}</p>}
      </div>
      {children}
    </div>
  );
}
