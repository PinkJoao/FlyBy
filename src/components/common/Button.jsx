// =============================================================================
// Button: o botão de ação padrão do app
// =============================================================================
// O QUE FAZ
//   Os botões de ação das telas novas, nas variantes que os diálogos (DialogHost)
//   já usavam: `default` (neutro), `primary` (a ação principal: BORDA accent,
//   fundo neutro, nunca preenchido), `danger` e `link` (texto accent sublinhado,
//   para ações secundárias leves como "See all" e "Reset"). Tamanhos `md` (40 px),
//   `sm` (34, as barras densas), `xs` (30, dentro de uma linha de lista) e `lg` (46, o
//   rodapé do guia); `block` ocupa a linha; `icon` é o botão só de ícone, um QUADRADO
//   da altura do tamanho; `onPage` é o botão solto na página, com o fundo da busca e do
//   alternador ao lado (--bg-soft; num card ou numa janela, o padrão é --bg). `busy`
//   é o botão que trabalha (DDL-0429): o rótulo vira `busyLabel` com um anel, na mesma
//   largura, e o toque não faz nada até acabar.
//
// FUNÇÕES
//   Button(props): o botão; repassa o resto das props ao <button>.
//   refuse(e): o toque num botão que trabalha.
//
// DECISÕES E ARMADILHAS
//   - Accent PREENCHIDO é de indicador (pontinho, barra de progresso, marca de
//     toggle), não de botão: o "Done" do seletor de tags e o "Export" do PDF eram as
//     exceções e foram trazidos ao padrão (DDL-0129).
//   - `icon` (DDL-0313, P10 do docs/UI-STUDY.md) substitui nove cópias à mão do mesmo
//     quadrado (menu, voltar, ordenar, guia, sair do guia, desfazer, refazer, limpar, o
//     do campo de roleplay): borda, fundo --bg-soft, raio 10 e o glifo de 18 px. As
//     classes saem de buttonClass.js, que quem desenha o próprio <button> também usa.
//   - Os dois rótulos moram na mesma célula, o de fora escondido: a largura é a do maior desde o
//     começo, e a troca não mexe na linha. Quem não passa `busyLabel` continua um botão simples.
//   - Trabalhando, ele é `aria-disabled`, nunca `disabled`: o foco do teclado fica nele e ele não
//     esmaece, porque não está indisponível.
//   - O tamanho é sempre `size`, nunca uma classe com width e height: o min-height da
//     base vence, e o ordenar do seletor ficou 34 x 40 (DDL-0317).
// -----------------------------------------------------------------------------

import { buttonClass } from './buttonClass';
import Spinner from './Spinner';
import styles from './Button.module.css';

/** O toque num botão que trabalha: nada acontece, nem o envio do formulário. */
function refuse(e) {
  e.preventDefault();
}

/**
 * O botão padrão.
 * @param {{ variant?: 'default'|'primary'|'danger'|'link', size?: 'xs'|'sm'|'md'|'lg', block?: boolean, icon?: boolean, onPage?: boolean, className?: string, type?: string, busy?: boolean, busyLabel?: string }} props
 */
export default function Button({ variant = 'default', size = 'md', block = false, icon = false, onPage = false, className, type = 'button', busy = false, busyLabel, children, onClick, ...rest }) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, block, icon, onPage, className })}
      onClick={busy ? refuse : onClick}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      {...rest}
    >
      {busyLabel ? (
        <span className={styles.stack}>
          <span className={busy ? styles.away : styles.label}>{children}</span>
          <span className={busy ? styles.label : styles.away}><Spinner on={busy} />{busyLabel}</span>
        </span>
      ) : children}
    </button>
  );
}
