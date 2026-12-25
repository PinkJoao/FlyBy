// =============================================================================
// WaitFace: o rosto das esperas do app: o logo no lugar da abertura, e o resto embaixo
// =============================================================================
// O QUE FAZ
//   A abertura (`#boot` do index.html), a versão nova, o download dos compêndios, o erro e a primeira visita são a mesma tela: a cor do
//   tema e o logo no mesmo ponto e no mesmo tamanho. Ao passar de uma para outra, só o que está embaixo do logo muda (DDL-0479).
//
// FUNÇÕES
//   WaitFace({ seconds, top, children, ...rest }): `seconds` põe em volta do logo o anel que se apaga nesse tempo; `top`, por cima de tudo;
//     o resto vai para o elemento de fora.
//
// DECISÕES E ARMADILHAS
//   - O ponto do logo (44% da altura, 84 px) está também no index.html: mudar um é mudar o outro (bootScreen.test confere).
// -----------------------------------------------------------------------------

import styles from './WaitFace.module.css';

/** Uma tela de espera, com o logo no lugar da abertura. */
export default function WaitFace({ seconds = 0, top = false, className = '', children, ...rest }) {
  return (
    <div className={[styles.face, top && styles.top, className].filter(Boolean).join(' ')} {...rest}>
      <span className={styles.mark} aria-hidden="true">
        <img className={styles.logo} src="/logo.svg" alt="" draggable={false} />
        {seconds > 0 && (
          <svg className={styles.ring} viewBox="0 0 140 140">
            <circle cx="70" cy="70" r="66" />
            <circle className={styles.left} cx="70" cy="70" r="66" pathLength="1" style={{ animationDuration: `${seconds}s` }} />
          </svg>
        )}
      </span>
      <div className={styles.under}>{children}</div>
    </div>
  );
}
