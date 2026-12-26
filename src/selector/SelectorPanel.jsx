// =============================================================================
// SelectorPanel: o painel que escolhe, compra e consulta: busca, filtros, lista e detalhe
// =============================================================================
// O QUE FAZ
//   Recebe uma ENTITY (entities/*.js) e o compêndio, e monta o painel que o app inteiro usa: o seletor, a loja e o glossário são o mesmo
//   componente com encaixes diferentes (DDL-0495). É um dos dois choke-points do app (§6.3): o que entra aqui chega a toda aba e passo do guia.
//   As peças moram ao lado: SelectorFilters (coluna, gaveta e filtros à mão), SelectorList e SelectorRow (prateleiras e linhas), SelectorDetail (o
//   texto, o que muda, a comparação, a leitura com volta), SelectorTray (a bandeja) e SelectorCarousel (as cartas); os dados são do usePanelItems.
//
//   Encaixes, todos opcionais:
//   - `renderRowEnd(raw, { open })`: o fim da linha (a quantidade da loja); `multi` põe ali o "+".
//   - `renderFooter(raw)`: o pé do detalhe, no lugar do Select; `renderBottomBar({ setPreview })`: a barra fixa embaixo (a bolsa).
//   - `multi = { total, chosen: [{ key, label, id? }], onRemove }`: a escolha de várias, com a bandeja.
//   - `step = { title, hint, content, missing, onLeave }`: a escolha de dentro da que acabou de ser feita, no lugar do detalhe.
//   - `change(raw)`: o que muda na ficha, em linhas { label, from, to }; `renderExtra(raw)`: o que vem depois disso no detalhe.
//   - `entity.reading`: é para ler, não para escolher: sem Select, com os termos abertos no lugar; `onRead(raw)` e `recent` são as últimas leituras.
//   - `initialFilterState`, `heading`, `hint`, `loading`, `defaultView` e `choiceId`.
//
// FUNÇÕES
//   isMobile(): a tela é de celular agora?
//   SelectorPanel(props): o painel. Dentro dele:
//     choose(raw): escolhe; aguarda o onSelect e, se o painel seguir aberto, limpa a busca e o detalhe.
//     footerFor(raw), toolsFor(raw): o pé do detalhe e o Compare no alto dele.
//     switchView(next): a troca entre a lista e as cartas, animada.
//
// DECISÕES E ARMADILHAS
//   - `choiceId` vai para `data-choice` nos resultados, com `data-total` (quantos ainda dá para escolher, antes das levas): a U3 lê a lista inteira e
//     a confere com os candidatos do motor (testing/ui/guideDriver.js, scripts/ui-check-lists.js, DDL-0349).
//   - A linha de cima é a mesma em todo uso: busca, filtros e "View" (jeito de ver e ordem numa janela só, como na tela inicial). No celular o
//     título fica só para leitor de tela, e um título próprio, a dica e o "1 of 3" vão numa legenda fina logo abaixo.
//   - No desktop o topo é uma GRADE com as colunas do corpo (filtros | lista | detalhe), que fica PARADA ao trocar de vista ou esconder os filtros;
//     a borda direita desconta a barra de rolagem da lista (`--results-sb`), que varia por sistema (DDL-0298, DDL-0299).
//   - O botão do filtro mostra e esconde a coluna no desktop e abre a gaveta no celular. Os filtros à mão só aparecem quando a coluna não está à vista.
//   - CARTAS (`entity.carousel`: classe, espécie, subclasse, background): percorrem os mesmos resultados, com a faixa de quadradinhos embaixo. O jeito
//     fica lembrado por tipo (settingsStore.selectorView); sem escolha, vale `defaultView`. Refinar volta ao já escolhido, ou ao primeiro.
//   - A troca é animada pela View Transitions API (DDL-0294): o card em foco cresce até o cartão ou encolhe até a linha. Os nomes de transição são
//     postos só durante a troca (o guia tem outro carrossel na página, e nome repetido cancela a transição). Ao ir para as cartas ela espera a arte
//     (`imagesReady`, até 350 ms): elas são `lazy` e "piscavam" chegando depois (DDL-0300).
//   - Renderização em levas (RENDER_CHUNK) com um sentinel: a loja (~4500 itens) e o glossário (~8400) travavam o painel. O reset só acontece ao REFINAR
//     (busca, filtros, entity), nunca a cada mudança de resultados: o carrinho muda a lista a cada ajuste e o scroll pularia ao topo.
//   - Detalhe: o hover vence, depois o item fixado, depois o JÁ SELECIONADO na ficha (que trava o detalhe ao substituir algo; DDL-0048), depois o
//     último hover, depois o primeiro da lista. No glossário o hover não troca nada: apagaria a trilha de quem está lendo.
//   - O voltar do celular fecha, nesta ordem, o detalhe, a gaveta de filtros e o painel (useBackLayer, src/backStack.js).
//   - Desktop: duplo clique numa linha escolhe. Fora no celular (o toque duplo é zoom), na loja e no glossário (não há um Select para imitar).
//   - O tour do seletor (DDL-0069) dispara na 1a abertura de um seletor (glossário e loja ficam fora) e, no celular, DIRIGE a gaveta e o detalhe por
//     `mobileAction`; o micro-tour `selector-view` vem depois, onde há cartas (DDL-0288).
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { PHONE_QUERY } from '../breakpoints';
import Button from '../components/common/Button';
import CloseButton from '../components/common/CloseButton';
import Icon from '../components/common/Icon';
import { imagesReady } from '../components/common/imagesReady';
import PageLoading from '../components/common/PageLoading';
import SearchField from '../components/common/SearchField';
import ViewButton from '../components/common/ViewButton';
import { useBackLayer } from '../hooks/useBack';
import useMediaQuery from '../hooks/useMediaQuery';
import useWaiting from '../hooks/useWaiting';
import { DUR, reducedMotion } from '../motion';
import useSettingsStore from '../store/settingsStore';
import useTutorialStore, { maybeStartTutorial } from '../store/tutorialStore';
import { TUT } from '../tutorial/anchors';
import { isFolded, rowOf } from './rowModel';
import SelectorCarousel from './SelectorCarousel';
import SelectorDetail, { SelectorStep } from './SelectorDetail';
import SelectorFilters, { QuickFilters } from './SelectorFilters';
import SelectorList from './SelectorList';
import { AddButton } from './SelectorRow';
import SelectorTray from './SelectorTray';
import usePanelItems from './usePanelItems';
import { walkRows } from './walkRows';
import styles from './SelectorPanel.module.css';

const RENDER_CHUNK = 120;
const SHAPES = [{ id: 'list', label: 'With text', shape: 'list' }, { id: 'compact', label: 'Compact', shape: 'compact' }];
const CARDS = { id: 'cards', label: 'Cards', shape: 'carousel' };

const isMobile = () => typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches;

/** O painel. */
export default function SelectorPanel({
  entity,
  db,
  currentId,
  onSelect,
  onClose,
  exclude,
  locked = null,
  renderFooter,
  renderRowEnd,
  renderBottomBar,
  renderExtra,
  change,
  initialFilterState,
  heading,
  hint,
  loading = false,
  multi,
  step = null,
  recent,
  onRead,
  defaultView = 'list',
  choiceId,
}) {
  const wait = useWaiting(loading);
  const phone = useMediaQuery(PHONE_QUERY);
  const reading = !!entity.reading;
  const picks = !reading && !renderFooter;
  const many = !!multi && multi.total > 1;

  const taken = many ? multi.chosen : null;
  const trayIds = useMemo(() => {
    if (!taken) return null;
    const all = taken.length ? entity.list(db) : [];
    return new Map(taken.map((c) => [c.id ?? entity.idOf(all.find((r) => r.name === c.label) ?? {}), c.key]));
  }, [taken, entity, db]);
  const data = usePanelItems({ entity, db, exclude, initialFilterState, chosen: trayIds, locked, recent });
  const { items, query, setQuery, filterState, sort, setSort, shelves, results, activeCount } = data;

  const [hovered, setHovered] = useState(null);
  const [lastHovered, setLastHovered] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filtersHidden, setFiltersHidden] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const [against, setAgainst] = useState(null);
  const panelRef = useRef(null);
  const resultsRef = useRef(null);
  const sentinelRef = useRef(null);

  useBackLayer(true, onClose);
  useBackLayer(showFilters, () => setShowFilters(false));
  useBackLayer(!!detailItem, () => setDetailItem(null));

  useEffect(() => {
    if (!picks) return undefined;
    const t = setTimeout(() => maybeStartTutorial('selector'), 250);
    return () => clearTimeout(t);
  }, [picks]);

  const savedView = useSettingsStore((s) => s.selectorView?.[entity.type]);
  const setSelectorView = useSettingsStore((s) => s.setSelectorView);
  const folds = useSettingsStore((s) => s.selectorFolds?.[entity.type]);
  const setFold = useSettingsStore((s) => s.setSelectorFold);
  const hasCards = !!entity.carousel && !reading;
  const wanted = savedView ?? defaultView;
  const view = wanted === 'cards' && !hasCards ? 'list' : wanted;
  const cards = view === 'cards';
  const chosenIndex = () => Math.max(0, results.findIndex((it) => it.id === currentId));
  const [carouselIndex, setCarouselIndex] = useState(chosenIndex);

  const tourId = useTutorialStore((s) => s.tourId);
  useEffect(() => {
    if (!hasCards || tourId) return undefined;
    const t = setTimeout(() => maybeStartTutorial('selector-view'), 400);
    return () => clearTimeout(t);
  }, [hasCards, tourId]);
  const tourSteps = useTutorialStore((s) => s.steps);
  const tourIndex = useTutorialStore((s) => s.index);
  const tourKey = `${tourId}:${tourIndex}`;
  const [prevTourKey, setPrevTourKey] = useState(tourKey);
  if (prevTourKey !== tourKey) {
    setPrevTourKey(tourKey);
    if (tourId === 'selector' && isMobile()) {
      const action = tourSteps[tourIndex]?.mobileAction ?? null;
      setShowFilters(action === 'filters');
      setDetailItem(action === 'detail' ? results[0]?.raw ?? null : null);
    }
  }
  useEffect(() => {
    if (tourId !== 'selector') return undefined;
    return () => {
      if (!isMobile()) return;
      setShowFilters(false);
      setDetailItem(null);
    };
  }, [tourId]);

  const [visibleCount, setVisibleCount] = useState(RENDER_CHUNK);
  const refine = useMemo(() => ({ search: data.search, filterState, entity, db, sort: `${sort.value}|${sort.dir}` }), [data.search, filterState, entity, db, sort.value, sort.dir]);
  const [prevRefine, setPrevRefine] = useState(refine);
  if (prevRefine !== refine) {
    setPrevRefine(refine);
    setVisibleCount(RENDER_CHUNK);
    setCarouselIndex(chosenIndex());
  }
  useEffect(() => {
    resultsRef.current?.scrollTo?.({ top: 0 });
  }, [refine]);
  useEffect(() => {
    const el = resultsRef.current;
    if (el && !cards) panelRef.current?.style.setProperty('--results-sb', `${el.offsetWidth - el.clientWidth}px`);
  }, [cards, results.length, phone]);

  const searching = data.search.trim() !== '';
  const openRows = shelves.reduce((n, s) => n + (!searching && isFolded(s, folds) ? 0 : s.items.length), 0);
  const hasMore = openRows > visibleCount;
  useEffect(() => {
    if (!hasMore || !sentinelRef.current) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisibleCount((c) => c + RENDER_CHUNK);
      },
      { root: resultsRef.current, rootMargin: '800px' },
    );
    io.observe(sentinelRef.current);
    return () => io.disconnect();
  }, [hasMore, results, visibleCount]);

  const selectedRaw = useMemo(() => (currentId != null ? items.find((it) => it.id === currentId)?.raw ?? null : null), [items, currentId]);
  const preview = hovered ?? detailItem ?? selectedRaw ?? lastHovered ?? results[0]?.raw ?? null;

  const remaining = multi ? Math.max(0, multi.total - multi.chosen.length) : 0;
  const selectLabel = multi && remaining > 1 ? 'Next' : 'Select';
  const title = heading ?? `Choose ${entity.title}`;
  const shownTitle = many && remaining > 0 ? `${title} (${multi.chosen.length + 1} of ${multi.total})` : title;
  const trayKeyOf = (raw) => trayIds?.get(entity.idOf(raw));
  const pickable = results.filter((it) => !data.inTray(it)).length;

  /** Escolhe; num painel que segue aberto, volta à lista limpa para a próxima. */
  const choose = async (raw) => {
    if (reading) return;
    await onSelect(raw);
    if (!multi) return;
    setDetailItem(null);
    setHovered(null);
    setLastHovered(null);
    setQuery('');
    setCarouselIndex(0);
  };
  const open = (raw) => {
    setHovered(null);
    setDetailItem(raw);
    onRead?.(raw);
  };

  const comparing = against ? entity.idOf(against) : null;
  const versus = (raw) => (against && entity.idOf(raw) !== comparing ? against : null);
  const startCompare = (raw) => {
    setAgainst(raw);
    setDetailItem(null);
    setHovered(null);
    setLastHovered(null);
  };

  const footerFor = (raw) => {
    if (reading) return null;
    if (renderFooter) return renderFooter(raw);
    const key = many ? trayKeyOf(raw) : undefined;
    if (key !== undefined && exclude?.(raw)) return <Button onClick={() => multi.onRemove(key)}>Remove {raw.name}</Button>;
    return <Button variant="primary" data-tour={TUT.SELECTOR_SELECT} onClick={() => choose(raw)}>{selectLabel}</Button>;
  };
  const toolsFor = (raw) => {
    if (reading || items.length < 2 || raw === null) return null;
    return versus(raw) || entity.idOf(raw) === comparing
      ? <Button size="sm" onClick={() => setAgainst(null)}>Stop comparing</Button>
      : <Button size="sm" onClick={() => startCompare(raw)}>Compare</Button>;
  };

  const closeDetail = () => {
    if (reducedMotion()) {
      setDetailItem(null);
      return;
    }
    setDetailClosing(true);
    setTimeout(() => {
      setDetailItem(null);
      setDetailClosing(false);
    }, DUR.exit);
  };

  /** Troca o jeito de ver; entre a lista e as cartas, o que está em foco cresce (ou encolhe) até o outro modo. */
  const switchView = (next) => {
    if (next === view) return;
    const root = panelRef.current;
    const listRows = () => [...(root?.querySelectorAll('[data-item-id]') ?? [])];
    if (!root || !document.startViewTransition || reducedMotion() || (next !== 'cards' && !cards)) {
      setDetailItem(null);
      setSelectorView(entity.type, next);
      return;
    }
    let heroId = results[Math.min(carouselIndex, results.length - 1)]?.id ?? null;
    let oldHero = null;
    if (next === 'cards') {
      const top = resultsRef.current?.getBoundingClientRect().top ?? 0;
      const seen = listRows().find((li) => li.getBoundingClientRect().bottom > top + 60);
      if (seen) {
        heroId = seen.dataset.itemId;
        oldHero = seen;
      }
    } else {
      oldHero = root.querySelector('[data-carousel-active]');
    }
    const heroAt = Math.max(0, results.findIndex((it) => it.id === heroId));
    const named = [];
    const tag = (el, name) => {
      if (!el) return;
      el.style.viewTransitionName = name;
      named.push(el);
    };
    tag(root.querySelector('header'), 'sel-head');
    tag(oldHero, 'sel-hero');
    tag(root.querySelector('[data-carousel-strip]'), 'sel-strip');
    const vt = document.startViewTransition(async () => {
      flushSync(() => {
        if (next === 'cards') setCarouselIndex(heroAt);
        else setVisibleCount((c) => Math.max(c, heroAt + 1));
        setDetailItem(null);
        setSelectorView(entity.type, next);
      });
      if (next === 'cards') {
        const card = root.querySelector('[data-carousel-active]');
        const strip = root.querySelector('[data-carousel-strip]');
        tag(card, 'sel-hero');
        tag(strip, 'sel-strip');
        await imagesReady([card, strip]);
      } else {
        const li = listRows().find((el) => el.dataset.itemId === heroId);
        const box = resultsRef.current;
        if (li && box) {
          const a = li.getBoundingClientRect();
          const b = box.getBoundingClientRect();
          // ATENÇÃO: scrollIntoView rolaria também o painel e a página; só a lista rola.
          box.scrollTop += a.top - b.top - (b.height - a.height) / 2;
        }
        tag(li, 'sel-hero');
      }
    });
    vt.finished.finally(() => named.forEach((el) => (el.style.viewTransitionName = '')));
  };

  const stateOf = (item) => ({
    selected: item.id === currentId,
    pinned: !!detailItem && entity.idOf(detailItem) === item.id,
    chosen: data.inTray(item),
  });
  const handlersOf = (item) => ({
    onClick: () => open(item.raw),
    onDoubleClick: !picks || phone || data.inTray(item) ? undefined : () => choose(item.raw),
    ...(reading || phone ? {} : {
      onMouseEnter: () => {
        setHovered(item.raw);
        setLastHovered(item.raw);
      },
      onMouseLeave: () => setHovered(null),
    }),
    onFocus: phone ? undefined : (e) => {
      if (e.currentTarget.matches(':focus-visible')) {
        setHovered(null);
        setDetailItem(item.raw);
      }
    },
  });
  const endOf = renderRowEnd
    ? (item) => renderRowEnd(item.raw, { open })
    : many
      ? (item) => {
          const key = data.inTray(item) ? trayKeyOf(item.raw) : undefined;
          return <AddButton on={key !== undefined} label={item.raw.name} onClick={() => (key !== undefined ? multi.onRemove(key) : choose(item.raw))} />;
        }
      : undefined;

  const quick = !cards && (phone || filtersHidden) && !wait.on && (
    <QuickFilters list={entity.quick} options={data.options} counts={data.counts} state={filterState} onToggle={data.toggle} />
  );
  const trayItems = many
    ? multi.chosen.map((c) => {
        const id = [...trayIds].find(([, key]) => key === c.key)?.[0];
        const item = items.find((it) => it.id === id);
        return { ...c, thumb: item ? rowOf(item, entity, db).thumb : null };
      })
    : [];
  const overlay = (phone || cards) && (step || detailItem);

  // ATENÇÃO: o portal para document.body é necessário; um ancestral com transform prenderia o painel.
  return createPortal(
    <div className={`${styles.overlay} motion-page`} onClick={onClose}>
      <div className={`${styles.panel} motion-pop`} ref={panelRef} onClick={(e) => e.stopPropagation()}>
        <header className={styles.header}>
          <div className={phone ? styles.srOnly : styles.headerText}>
            <h2>{shownTitle}</h2>
            {hint && <p className={styles.hint}>{hint}</p>}
          </div>
          <div className={styles.tools}>
            <SearchField
              size="sm"
              className={styles.search}
              data-tour={TUT.SELECTOR_SEARCH}
              placeholder={`Search ${entity.title.toLowerCase()}…`}
              value={query}
              onChange={setQuery}
              autoFocus={!isMobile()}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowDown') return;
                e.preventDefault();
                resultsRef.current?.querySelector('li[data-item-id] > button')?.focus();
              }}
              count={cards && results.length ? `${Math.min(carouselIndex, results.length - 1) + 1}/${results.length}` : pickable}
            />
            <Button
              icon
              size="sm"
              data-tour={TUT.SELECTOR_FILTERS_TOGGLE}
              className={activeCount ? `${styles.filterBtn} ${styles.filterBtnOn}` : styles.filterBtn}
              aria-label={`Filters${activeCount ? ` (${activeCount})` : ''}`}
              aria-pressed={phone ? showFilters : !filtersHidden}
              onClick={() => (phone ? setShowFilters((v) => !v) : setFiltersHidden((v) => !v))}
            >
              <Icon name="filter" />
              {activeCount > 0 && <span className={styles.iconBadge}>{activeCount}</span>}
            </Button>
            <ViewButton
              size="sm"
              tour={TUT.SELECTOR_VIEW}
              closing
              shapes={hasCards ? [...SHAPES, CARDS] : SHAPES}
              view={view}
              onView={switchView}
              sorts={data.sortOptions}
              sort={sort}
              onSort={setSort}
            />
          </div>
          <CloseButton onClick={onClose} />
        </header>
        {phone && ((heading && picks) || hint || many) && (
          <div className={styles.caption} aria-hidden="true">
            {((heading && picks) || many) && <span className={styles.captionTitle}>{shownTitle}</span>}
            {hint && <span className={styles.captionHint}>{hint}</span>}
          </div>
        )}
        {quick}
        {against && (
          <div className={styles.versus} role="status">
            <span>Comparing with <b>{entity.card(against, db).title}</b>. Open another one.</span>
            <Button size="sm" onClick={() => setAgainst(null)}>Stop</Button>
          </div>
        )}

        <div className={[styles.body, cards ? styles.bodyCards : null, filtersHidden && !phone ? styles.bodyNoFilters : null].filter(Boolean).join(' ')}>
          <SelectorFilters
            entity={entity}
            options={data.options}
            counts={data.counts}
            state={filterState}
            onToggle={data.toggle}
            onClear={data.clear}
            open={showFilters}
            onClose={() => setShowFilters(false)}
          />

          <main
            className={cards ? `${styles.results} ${styles.resultsCards} fade-scroll` : `${styles.results} fade-scroll-bottom`}
            ref={resultsRef}
            data-tour={TUT.SELECTOR_RESULTS}
            data-choice={choiceId}
            data-total={pickable}
            onKeyDown={cards ? undefined : walkRows}
          >
            {wait.on && <PageLoading wait={wait} shape="picker" label="Loading the list…" />}
            {!wait.on && cards && (
              <SelectorCarousel
                entity={entity}
                db={db}
                items={results}
                currentId={currentId}
                index={carouselIndex}
                onIndex={setCarouselIndex}
                onChoose={choose}
                footer={(raw) => (
                  <>
                    <Button onPage onClick={() => (versus(raw) ? setDetailItem(raw) : entity.idOf(raw) === comparing ? setAgainst(null) : startCompare(raw))}>
                      {entity.idOf(raw) === comparing ? 'Stop comparing' : 'Compare'}
                    </Button>
                    <Button variant="primary" onPage data-tour={TUT.SELECTOR_SELECT} onClick={() => choose(raw)}>
                      {selectLabel === 'Next' ? 'Next' : `Select ${raw.name}`}
                    </Button>
                  </>
                )}
              />
            )}
            {!wait.on && !cards && (results.length ? (
              <SelectorList
                entity={entity}
                db={db}
                shelves={shelves}
                limit={visibleCount}
                compact={view === 'compact'}
                searching={searching}
                folds={folds}
                onFold={(key, folded) => setFold(entity.type, key, folded)}
                stateOf={stateOf}
                handlersOf={handlersOf}
                endOf={endOf}
                hasMore={hasMore}
                sentinelRef={sentinelRef}
              />
            ) : (
              <div className={styles.nothing}>
                <p>{query ? `Nothing matches “${query}”${activeCount ? ' with these filters' : ''}.` : 'Nothing to show.'}</p>
                {activeCount > 0 && <Button size="sm" onClick={data.clear}>Clear the filters</Button>}
              </div>
            ))}
          </main>

          {!cards && !phone && (
            <aside className={styles.preview} data-tour={TUT.SELECTOR_PREVIEW}>
              {step ? (
                <SelectorStep key={step.title} step={step} />
              ) : preview && !wait.on ? (
                <SelectorDetail
                  key={entity.idOf(preview)}
                  entity={entity}
                  db={db}
                  raw={preview}
                  footer={footerFor(preview)}
                  tools={toolsFor(preview)}
                  against={versus(preview)}
                  change={change}
                  extra={renderExtra}
                  onRead={onRead}
                />
              ) : null}
            </aside>
          )}
        </div>

        {many && <SelectorTray total={multi.total} chosen={trayItems} onRemove={multi.onRemove} onDone={onClose} />}
        {renderBottomBar?.({ setPreview: open })}

        {overlay && (
          <div className={detailClosing ? `${styles.detailScrim} ${styles.detailClosing}` : styles.detailScrim} onClick={step ? undefined : closeDetail}>
            <div className={styles.detailSheet} data-tour={TUT.SELECTOR_DETAIL} onClick={(e) => e.stopPropagation()}>
              {step ? (
                <SelectorStep key={step.title} step={step} sheet />
              ) : (
                <SelectorDetail
                  key={entity.idOf(detailItem)}
                  sheet
                  entity={entity}
                  db={db}
                  raw={detailItem}
                  onClose={closeDetail}
                  footer={footerFor(detailItem)}
                  tools={toolsFor(detailItem)}
                  against={versus(detailItem)}
                  change={change}
                  extra={renderExtra}
                  onRead={onRead}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
