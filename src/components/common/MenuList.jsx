// =============================================================================
// MenuList: a lista de itens de um submenu, dentro de um diálogo
// =============================================================================
// O QUE FAZ
//   Os itens no mesmo visual do dropdown do MenuButton, para os submenus que
//   abrem numa janelinha (dialog.js, `menu()`). Itens:
//     { heading }: um título de grupo;
//     { label, sub?, onClick?, href?, disabled?, danger?, checked?, keepOpen?, busyLabel?, onProblem? }:
//       uma ação. `checked` (true ou false) faz dela uma opção de escolha única,
//       com a marca redonda; com `toggle`, um liga/desliga de marca quadrada;
//       `keepOpen` não fecha o diálogo ao tocar; com `busyLabel` a ação demora: o item
//       fica com o anel e esse rótulo, e a janela fecha quando ela termina (DDL-0429); se falhar, fecha e chama `onProblem(erro)`.
//
// FUNÇÕES
//   MenuList({ items }): a lista.
//     work(i, item): roda uma ação que demora, uma de cada vez.
//
// DECISÕES E ARMADILHAS
//   - Escolhas (tema, guia, ligar tutoriais) usam keepOpen: o efeito aparece na
//     hora e a marca anda, então o submenu é também a pré-visualização. Uma ação
//     que leva a outro lugar (outro diálogo, o seletor de arquivo) fecha ANTES de
//     rodar, para a janela nova não nascer por baixo desta.
//   - A chave de cada item leva a posição: dois grupos podem ter um item com o mesmo
//     rótulo ("Off" em Dice animation e em Physical dice, DDL-0218).
//   - A lista não guarda estado: quem a monta lê os stores com hooks, e a marca
//     acompanha porque o conteúdo é um componente vivo dentro do DialogHost.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useDialogClose } from './dialogContext';
import Spinner from './Spinner';
import { runShown } from './waiting';
import styles from './MenuList.module.css';

/**
 * A lista de itens de um submenu.
 * @param {{ items: Array<object> }} props
 */
export default function MenuList({ items }) {
  const close = useDialogClose();
  const [busy, setBusy] = useState(null);
  /** Roda uma ação que demora, com o anel no item, e fecha no fim. */
  const work = async (i, item) => {
    setBusy(i);
    try {
      await runShown(item.onClick);
    } catch (e) {
      close();
      if (!item.onProblem) throw e;
      item.onProblem(e);
      return;
    }
    close();
  };
  return (
    <div className={styles.list} role="menu">
      {items.map((item, i) => {
        if (item.heading) {
          return (
            <div key={`h-${i}`} className={styles.heading} role="presentation">
              {item.heading}
            </div>
          );
        }
        const choice = typeof item.checked === 'boolean';
        const className = [styles.item, item.danger && styles.danger, item.checked && styles.checked, item.toggle && styles.toggle]
          .filter(Boolean)
          .join(' ');
        const body = (
          <>
            {choice && <span className={styles.mark} aria-hidden="true" />}
            <span className={styles.text}>
              <span className={styles.title}>{busy === i ? item.busyLabel : item.label}</span>
              {item.sub && <span className={styles.sub}>{item.sub}</span>}
            </span>
            {item.busyLabel && <Spinner on={busy === i} />}
          </>
        );
        if (item.href) {
          const external = /^https?:/.test(item.href);
          return (
            <a
              key={`${i}-${item.label}`}
              role="menuitem"
              className={className}
              href={item.href}
              target={external ? '_blank' : undefined}
              rel={external ? 'noopener noreferrer' : undefined}
              onClick={() => close()}
            >
              {body}
            </a>
          );
        }
        return (
          <button
            key={`${i}-${item.label}`}
            type="button"
            role={!choice ? 'menuitem' : item.toggle ? 'menuitemcheckbox' : 'menuitemradio'}
            aria-checked={choice ? item.checked : undefined}
            className={className}
            aria-busy={busy === i || undefined}
            aria-disabled={busy != null || undefined}
            disabled={item.disabled}
            onClick={() => {
              if (busy != null) return;
              if (item.busyLabel) {
                work(i, item);
                return;
              }
              if (!item.keepOpen) close();
              item.onClick?.();
            }}
          >
            {body}
          </button>
        );
      })}
    </div>
  );
}
