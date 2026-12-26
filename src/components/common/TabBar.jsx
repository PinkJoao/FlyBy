// =============================================================================
// TabBar: a barra de abas única do app
// =============================================================================
// O QUE FAZ
//   Uma faixa de abas que rola de lado, com a aba ativa sempre à vista
//   (useActiveInView) e um realce que DESLIZA até a aba escolhida, como o do
//   SegmentedControl. Duas aparências: `main` (a das páginas: a ficha e o jogo,
//   sublinhado sob a aba) e `sub` (as sub-abas dentro de uma aba: classes,
//   grupos do inventário, origens das magias, tipos de feature; pílula em volta).
//   Substitui as oito barras feitas à mão (DDL-0303, fase U1 do docs/UI-STUDY.md).
//
// FUNÇÕES
//   TabBar(props): `items` ([{ id, label, icon?, tour? }]), `active` (o id),
//     `onChange(id)`, `variant` ('main' | 'sub'), `fill` (as abas crescem para
//     ocupar a linha quando cabem), `stick` (a barra gruda no alto ao rolar, na
//     altura de --tabbar-top; DDL-0304, no desktop também desde o DDL-0306), `dock` (com `stick`: a
//     mesma barra também gruda no PÉ da tela enquanto o lugar dela está abaixo, DDL-0311), `trailing` (um
//     nó depois das abas: o "+" da classe), `ariaLabel`, `className`, `scrollSignal` (um valor que, ao mudar para um
//     valor verdadeiro, rola até o topo da aba aberta, como o toque na aba ativa; nasceu para a aba Turn, DDL-0388,
//     que saiu no DDL-0407); o resto vai para o <nav> (data-tour e os data-flip da troca de modo).
//   useIndicator(navRef, active, deps): a posição e a largura do realce.
//   useDocked(markRef, navRef, on): se a barra está presa ao pé da tela; publica a altura em --dock-h e onde ela está em data-dock e
//     data-dock-tall, no <html>, para o que flutua no pé (DockRide.module.css).
//   useStickBelow(navRef, on): com `stick`, publica no pai da barra --stick-below, onde a barra presa no alto termina (o
//     top dela mais a altura): o que gruda logo abaixo dela no conteúdo da aba (o topo do histórico, DDL-0414) lê dali.
//   scrollToTabTop(nav): rola até a barra (com `stick`) ficar no ponto em que gruda, o topo da aba aberta.
//
// DECISÕES E ARMADILHAS
//   - O realce é UM elemento posicionado pela aba ativa (offsetLeft e
//     offsetWidth, relativos ao próprio <nav>, que é position: relative), dentro
//     da faixa que rola: ele acompanha a rolagem sem conta nenhuma. Remede quando
//     a faixa muda de tamanho (ResizeObserver), porque a fonte do tema papel
//     chega depois e muda a largura das abas.
//   - Na primeira medida o realce aparece no lugar, sem deslizar (`ready`): senão
//     ele viria da esquerda toda vez que a aba monta.
//   - O texto de cada aba fica em cima do realce (z-index): a pílula da `sub` tem
//     fundo.
//   - `dock` é a MESMA barra com `position: sticky` em cima (top) e embaixo (bottom: 0), não uma cópia
//     (DDL-0311): a cópia no rodapé (o TabDock do DDL-0306) aparecia de repente, junto com a de verdade
//     subindo da borda. Com o sticky dos dois lados, a barra fica no pé enquanto o lugar dela está abaixo,
//     entra no lugar só com a rolagem, e gruda no alto depois, sem animação nem troca.
//   - Um marcador de altura zero DEPOIS da barra fica no fundo do lugar dela no fluxo: fora da tela e
//     abaixo, a barra está presa ao pé. O IntersectionObserver só liga `data-docked` (a borda de cima)
//     e --dock-h no <html> (o que o jogo prende ao pé da tela sobe junto); nada se mede na rolagem. A área
//     observada se estende muito para CIMA (rootMargin): acima conta como visto, então "fora" é só abaixo,
//     e um salto direto do fim para o topo (que nunca cruza a tela) ainda troca o estado. A raiz é o
//     ANCESTRAL QUE ROLA (scrollParent): com a janela como raiz, o recorte do .main escondia o marcador
//     acima e abaixo igualmente, e a margem não valia.
//   - A primeira medida é antes da pintura: o observador só responde um quadro depois, e até lá os botões do jogo ficavam em cima das
//     abas (o toque dado nesse instante ia para o histórico, DDL-0480).
//   - Logo depois de soltar do pé, a barra passa pela faixa dos botões flutuantes. Eles vão grudados nela, presos à mesma rolagem (a linha do
//     tempo --flyby-dock do marcador), e só voltam ao canto, esmaecendo, quando ela já passou deles: LOW px para a barra do pé, TALL px para a
//     coluna alta da esquerda (DDL-0488). Antes subiam 72 px de uma vez e desciam 117 voando. Sem a linha do tempo (Firefox), dão um passo
//     só, esmaecendo, para cima da faixa.
//   - O fundo só existe com a barra PRESA, no alto ou no pé (`data-anchored`, DDL-0488): no lugar dela, uma faixa sólida riscava o pergaminho.
//   - Só a barra com `dock` mexe em --dock-h. Antes toda TabBar apagava a medida ao nascer: uma sub-barra (as
//     origens das magias) deixava o botão do histórico e o HUD do turno em cima das abas do rodapé.
//   - Tocar na aba JÁ ATIVA de uma barra com `stick` rola até o topo da aba (scrollToTabTop): para cima
//     quando a página está abaixo, para baixo quando está acima, até a barra ficar no ponto em que gruda
//     e o conteúdo começar logo abaixo dela. O lugar da barra no fluxo se mede com ela `static` por um
//     instante (sem pintar): presa no alto ou no pé, o retângulo dela é o da tela, não o do fluxo. As
//     barras sem `stick` (as sub-abas) não rolam: o ponto delas dependeria do que gruda em cima.
//   - Presa ao PÉ, tocar em qualquer aba também leva ao conteúdo dela (DDL-0458): ali embaixo o conteúdo está fora da tela, e o
//     primeiro toque não mudava nada à vista. Rola depois da troca, com a aba nova já montada (`goTo`).
// -----------------------------------------------------------------------------

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import useActiveInView from '../../hooks/useActiveInView';
import useStuck, { scrollParent } from '../../hooks/useStuck';
import { reducedMotion } from '../../motion';
import Icon from './Icon';
import styles from './TabBar.module.css';

/** A posição do realce sob a aba ativa; remede com a faixa. */
function useIndicator(navRef, active, deps) {
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const measure = () => {
      const tab = nav.querySelector('[data-active="true"]');
      setBox((prev) => {
        if (!tab) return null;
        const next = { left: tab.offsetLeft, width: tab.offsetWidth, ready: prev != null };
        return prev && prev.left === next.left && prev.width === next.width ? prev : next;
      });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(nav);
    for (const el of nav.children) ro?.observe(el);
    return () => ro?.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navRef, active, ...deps]);
  return box;
}

/** Rola até a barra (com `stick`) ficar no ponto em que gruda: o topo da aba aberta. */
function scrollToTabTop(nav) {
  const stickTop = parseFloat(getComputedStyle(nav).top) || 0;
  const was = nav.style.position;
  nav.style.position = 'static';
  const flowTop = nav.getBoundingClientRect().top;
  nav.style.position = was;
  const root = scrollParent(nav);
  const delta = flowTop - (root ? root.getBoundingClientRect().top : 0) - stickTop;
  if (Math.abs(delta) < 1) return;
  (root ?? window).scrollBy({ top: delta, behavior: reducedMotion() ? 'auto' : 'smooth' });
}

const LOW = 116;
const TALL = 270;
const RIDES = typeof CSS !== 'undefined' && !!CSS.supports?.('animation-timeline: view()');

/** Se a barra (com `dock`) está presa ao pé da tela: o lugar dela, marcado por `markRef`, está abaixo. */
function useDocked(markRef, navRef, on) {
  const [docked, setDocked] = useState(false);
  const [low, setLow] = useState(false);
  const [tall, setTall] = useState(false);
  useLayoutEffect(() => {
    const mark = markRef.current;
    if (!on || !mark) return;
    const over = mark.getBoundingClientRect().top - (scrollParent(mark)?.getBoundingClientRect().bottom ?? window.innerHeight);
    setDocked(over > 0);
    setLow(over > -LOW);
    setTall(over > -TALL);
  }, [markRef, on]);
  useEffect(() => {
    const mark = markRef.current;
    if (!on || !mark || typeof IntersectionObserver === 'undefined') return undefined;
    const root = scrollParent(mark);
    const seen = [[0, setDocked], [LOW, setLow], [TALL, setTall]].map(([px, set]) => {
      const io = new IntersectionObserver(([e]) => set(!e.isIntersecting), { root, rootMargin: `100000px 0px -${px}px 0px` });
      io.observe(mark);
      return io;
    });
    return () => seen.forEach((io) => io.disconnect());
  }, [markRef, on]);
  useLayoutEffect(() => {
    if (!on) return undefined;
    const root = document.documentElement;
    const near = low || docked;
    root.dataset.dock = docked ? 'docked' : low ? 'low' : 'clear';
    root.dataset.dockTall = docked || (RIDES ? tall : low) ? 'low' : 'clear';
    const h = navRef.current?.offsetHeight ?? 0;
    if (near) root.style.setProperty('--dock-h', `${h + (docked || RIDES ? 0 : LOW)}px`);
    if (docked || (RIDES ? tall : low)) root.style.setProperty('--dock-tall', `${h + (docked || RIDES ? 0 : LOW)}px`);
    return () => {
      delete root.dataset.dock;
      delete root.dataset.dockTall;
      root.style.removeProperty('--dock-h');
      root.style.removeProperty('--dock-tall');
    };
  }, [on, docked, low, tall, navRef]);
  return docked;
}

/** Com `stick`, publica no pai da barra onde ela termina quando presa no alto (--stick-below). */
function useStickBelow(navRef, on) {
  useLayoutEffect(() => {
    const nav = navRef.current;
    const host = nav?.parentElement;
    if (!on || !nav || !host) return undefined;
    const set = () => host.style.setProperty('--stick-below', `${(Number.parseFloat(getComputedStyle(nav).top) || 0) + nav.offsetHeight}px`);
    set();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set);
    ro?.observe(nav);
    return () => {
      ro?.disconnect();
      host.style.removeProperty('--stick-below');
    };
  }, [navRef, on]);
}

/** A barra de abas: `main` (página) ou `sub` (dentro de uma aba). */
export default function TabBar({ items, active, onChange, variant = 'main', fill = false, stick = false, dock = false, trailing, ariaLabel, className, scrollSignal, ...rest }) {
  const navRef = useRef(null);
  useEffect(() => {
    if (!scrollSignal || !stick || !navRef.current) return undefined;
    const nav = navRef.current;
    const id = requestAnimationFrame(() => scrollToTabTop(nav));
    return () => cancelAnimationFrame(id);
  }, [scrollSignal, stick]);
  const markRef = useRef(null);
  const docked = useDocked(markRef, navRef, stick && dock);
  const stuck = useStuck(markRef, navRef, stick);
  useStickBelow(navRef, stick);
  useActiveInView(navRef, active);
  const box = useIndicator(navRef, active, [items.length, items.map((i) => `${i.label}${i.count ?? ''}`).join('|')]);
  const goTo = useRef(false);
  useEffect(() => {
    if (goTo.current) scrollToTabTop(navRef.current);
    goTo.current = false;
  }, [active]);
  const pick = (id) => {
    if (id === active) {
      if (stick) scrollToTabTop(navRef.current);
      return;
    }
    goTo.current = docked;
    onChange(id);
  };
  const cls = [styles.bar, variant === 'sub' ? styles.sub : styles.main, fill ? styles.fill : null, stick ? styles.stick : null, stick && dock ? styles.dock : null, className]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      <nav ref={navRef} className={cls} role="tablist" aria-label={ariaLabel} data-wheel-x="" data-docked={docked ? 'true' : undefined} data-anchored={docked || stuck ? 'true' : undefined} {...rest}>
        {box && (
          <span
            className={box.ready ? styles.indicator : `${styles.indicator} ${styles.still}`}
            style={{ transform: `translateX(${box.left}px)`, width: box.width }}
            aria-hidden="true"
          />
        )}
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={it.id === active}
            className={it.id === active ? `${styles.tab} ${styles.on}` : styles.tab}
            data-active={it.id === active ? 'true' : undefined}
            data-tour={it.tour}
            onClick={() => pick(it.id)}
          >
            {it.icon && <Icon name={it.icon} className={styles.icon} />}
            {it.label}
            {it.count > 0 && <span className={styles.count} aria-hidden="true">{it.count}</span>}
          </button>
        ))}
        {trailing}
      </nav>
      {stick && <div ref={markRef} className={styles.mark} aria-hidden="true" />}
    </>
  );
}
