// =============================================================================
// MenuButton: o gatilho com dropdown genérico
// =============================================================================
// O QUE FAZ
//   O menu é um PORTAL no body: os cards do roster têm `overflow:hidden` e
//   cortariam um dropdown dentro deles. A posição é medida a cada abertura e
//   ancorada ao gatilho. Itens: [{ label, sub?, onClick?, href?, disabled?,
//   danger?, title?, checked? }]; `href` vira link real (mais confiável para
//   mailto:), e um http(s) abre em aba nova. `checked` (true ou false) faz do
//   item uma opção de escolha única, com o check à esquerda (o SortButton); com `toggle`, um liga e desliga
//   com o interruptor à direita, que não fecha o menu.
//
// FUNÇÕES
//   MenuButton(props): o gatilho e o menu.
//
// DECISÕES E ARMADILHAS
//   - Abre para BAIXO, mas INVERTE para cima quando falta espaço abaixo e sobra
//     acima, limitando a altura ao disponível. Mede o scrollHeight (a altura total,
//     mesmo com um maxHeight residual da abertura anterior), com uma folga do
//     gatilho e da borda.
//   - Na horizontal fica preso à janela: o filtro do jogo mora à direita da busca e o
//     menu alinhado ao começo dele saía pela borda (DDL-0317).
//   - O menu renderiza assim que abre, escondido, para medir antes de decidir.
//   - `buttonLabel` é o nome acessível do gatilho quando o texto dele não basta (o ChoiceMenuButton: "Damage type: Fire",
//     não só "Fire", DDL-0395).
//   - `top(close)` é o que vem antes dos itens, e `wide` o menu do app (AppMenu, DDL-0464): largura fixa, uma linha por
//     item com o detalhe à direita, e uma linha separando o que apaga.
// -----------------------------------------------------------------------------

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackLayer } from '../../hooks/useBack';
import Icon from './Icon';
import { ToggleMark } from './Toggle';
import styles from './MenuButton.module.css';

const GAP = 6;
const MARGIN = 8;

/**
 * O gatilho e o dropdown.
 * @param {object} props
 * @param {Array<{label: string, sub?: string, onClick?: () => void, href?: string, disabled?: boolean, danger?: boolean, title?: string, checked?: boolean, toggle?: boolean}>} props.items
 * @param {string} [props.buttonClassName]
 * @param {string} [props.buttonTitle]
 * @param {string} [props.buttonLabel]
 * @param {'left'|'right'} [props.align]
 * @param {string} [props.dataTour]
 * @param {(close: () => void) => import('react').ReactNode} [props.top]
 * @param {boolean} [props.wide]
 * @param {import('react').ReactNode} props.children
 */
export default function MenuButton({ items, buttonClassName, buttonTitle, buttonLabel, align = 'right', dataTour, top = null, wide = false, children }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  useBackLayer(open, () => setOpen(false));

  useLayoutEffect(() => {
    if (!open || !btnRef.current || !menuRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const menuH = menuRef.current.scrollHeight;
    const spaceBelow = window.innerHeight - r.bottom - GAP;
    const spaceAbove = r.top - GAP;
    const openUp = spaceBelow < menuH && spaceAbove > spaceBelow;
    const vertical = openUp
      ? { bottom: window.innerHeight - r.top + GAP, maxHeight: Math.max(0, spaceAbove - MARGIN) }
      : { top: r.bottom + GAP, maxHeight: Math.max(0, spaceBelow - MARGIN) };
    const menuW = menuRef.current.offsetWidth;
    const room = document.documentElement.clientWidth;
    const left = align === 'left' ? r.left : r.right - menuW;
    const horizontal = { left: Math.max(MARGIN, Math.min(left, room - MARGIN - menuW)) };
    setPos({ ...vertical, ...horizontal, overflowY: 'auto' });
  }, [open, align]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (btnRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={buttonClassName}
        title={buttonTitle}
        aria-label={buttonLabel}
        data-tour={dataTour}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className={[styles.menu, wide && styles.wide, pos && 'motion-pop'].filter(Boolean).join(' ')}
            style={pos ?? { top: 0, left: 0, visibility: 'hidden' }}
            role="menu"
          >
            {top?.(() => setOpen(false))}
            {items.map((item) => {
              const choice = typeof item.checked === 'boolean' && !item.toggle;
              const className = [styles.item, item.danger && styles.itemDanger, choice && styles.itemChoice, item.toggle && styles.itemToggle]
                .filter(Boolean)
                .join(' ');
              const text = (
                <>
                  <span className={styles.itemTitle}>{item.label}</span>
                  {item.sub && <span className={styles.itemSub}>{item.sub}</span>}
                </>
              );
              const body = choice ? (
                <>
                  <span className={styles.itemCheck}>{item.checked && <Icon name="check" />}</span>
                  <span className={styles.itemText}>{text}</span>
                </>
              ) : item.toggle ? (
                <>
                  <span className={styles.itemText}>{text}</span>
                  <ToggleMark checked={item.checked} />
                </>
              ) : (
                text
              );
              if (item.href) {
                const isExternal = /^https?:/.test(item.href);
                return (
                  <a
                    key={item.label}
                    role="menuitem"
                    className={className}
                    title={item.title}
                    href={item.href}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {body}
                  </a>
                );
              }
              return (
                <button
                  key={item.label}
                  type="button"
                  role={choice ? 'menuitemradio' : item.toggle ? 'menuitemcheckbox' : 'menuitem'}
                  aria-checked={choice || item.toggle ? item.checked : undefined}
                  className={className}
                  disabled={item.disabled}
                  title={item.title}
                  onClick={() => {
                    if (!item.toggle) setOpen(false);
                    item.onClick?.();
                  }}
                >
                  {body}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
