// =============================================================================
// Wizard: o shell dos guias, o da criação e o de nível (refeito)
// =============================================================================
// O QUE FAZ
//   Percorre uma LISTA de paradas: o alto (a estrada, na criação; a barra "Step N of M", no guia de nível), o corpo
//   (`renderStep`, que recebe character, derived, db e onChange) e o rodapé com Back, Skip, a ajuda da parada e o botão principal. Na criação, uma REVISÃO no fim, com o que falta primeiro.
//
// FUNÇÕES
//   nameOf(s): o nome curto de uma parada.
//   Wizard(props): o shell.
//   Review(props): a revisão; a LINHA inteira é o botão de voltar à parada, e as informativas ficam fora da lista (o
//     índice original é preservado).
//
// DECISÕES E ARMADILHAS
//   - Na criação a saída fica à esquerda, longe do menu, e nada mostra o herói até a parada do nome: quase tudo dele estava vazio.
//    No guia de nível, que é uma janela, o X segue à direita.
//   - `data-guide` na raiz é o gancho dos testes de interface: o guia leve abre numa janela, e o
//     teste precisa distinguir a janela do guia das que ele fecha. `data-need` no botão principal diz que falta algo.
//   - O botão principal NUNCA apaga: com uma escolha por fazer, ele diz o que falta e leva até lá (guideMissing).
//   - Toda parada e toda página abrem no alto: o corpo é o mesmo elemento, e guardava a rolagem da anterior.
//   - Skip só em paradas OPCIONAIS, ANTES do botão principal. Só o "?" vem depois dele, na ponta direita, onde o novato o vê;
//    `data-primary` marca o principal para os testes. Sem paradas, nada a guiar.
//   - Cada parada além da primeira é uma entrada no histórico (useBackDepth): o voltar do celular volta uma; na primeira, sai.
//   - A estrada só marca como feita uma parada a que já se chegou: os atributos já nascem com o valor da classe, e apareciam prontos antes
//     da primeira escolha.
//   - Páginas (guidePages.js): a parada diz quantas tem (o carrossel e o que a escolha abre); Next anda uma página antes de ir à
//     próxima parada, Back volta uma, e voltar de uma parada abre a anterior na última página. O título e a frase só aparecem
//     na primeira.
//   - Trocar de parada volta a contagem de páginas a 1: a paginada a registra de novo ao montar.
//   - Um botão principal só: a parada pode trocar o rótulo e a ação dele ("Choose Fighter" escolhe e avança).
//   - `onPlace(id)` avisa a parada atual depois do render: gravar no mesmo gesto da escolha apagaria a escolha.
//   - No celular, arrastar o passo para o lado anda como o Back e o Next (useSwipeNav); o carrossel tem gesto
//     próprio (data-own-swipe) e ganha, e uma parada com algo a fazer não deixa arrastar para a frente.
//   - O passo é remontado por `key` e entra deslizando na direção da navegação (motion.js). A key também zera o estado local.
// -----------------------------------------------------------------------------

import { useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { GuideContext } from './guidePages';
import GuideRoad from './GuideRoad';
import { leadTo } from './guideMissing';
import { useBackDepth } from '../../hooks/useBack';
import { useSwipeNav } from '../../hooks/useSwipeNav';
import { directionOf, slideClass } from '../../motion';
import styles from './Wizard.module.css';
import EntryContent from '../common/EntryContent';
import Icon from '../common/Icon';
import Tag from '../common/Tag';
import Button from '../common/Button';

const STATUS_LABEL = { complete: 'Done', incomplete: 'Needs a choice', optional: 'Optional', info: 'Info' };
const STATUS_TONE = { complete: 'success', incomplete: 'warning', optional: 'neutral', info: 'info' };
const nameOf = (s) => s.name ?? s.subtitle;

/**
 * O shell do guia.
 * @param {object} props
 * @param {Array<{id,title,name?,subtitle?,icon?,lead?,need?,status:Function}>} props.steps
 * @param {object} props.character
 * @param {object} props.derived
 * @param {string} [props.title]
 * @param {() => void} props.onFinish
 * @param {() => void} [props.onPlay] concluir direto no jogo
 * @param {() => void} [props.onExit]
 * @param {import('react').ReactNode} [props.menu]
 * @param {boolean} [props.road] o guia de criação: a estrada no alto e a saída à esquerda, longe do menu
 * @param {object} [props.faces] por id da parada, { icon, label } do que foi escolhido
 * @param {object} [props.suggested] { fits, setFits }, as classes sugeridas
 * @param {() => void} [props.onTry] abre o teste do personagem, na revisão
 * @param {{ current: object }} [props.controls] recebe `goto(id)`, para quem está de fora levar a uma parada
 * @param {(id: string) => void} [props.onPlace]
 * @param {object} [props.db]
 * @param {(next) => void} [props.onChange]
 * @param {(step, ctx) => import('react').ReactNode} [props.renderStep]
 */
export default function Wizard({
  steps,
  character,
  derived,
  db,
  onChange,
  title,
  onFinish,
  onPlay = null,
  onExit,
  menu = null,
  road = false,
  faces = {},
  suggested = null,
  onTry = null,
  controls = null,
  onPlace,
  renderStep,
  initialIndex = 0,
  showReview = true,
}) {
  const [index, setIndex] = useState(initialIndex);
  const [reached, setReached] = useState(initialIndex);
  const [dir, setDir] = useState(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [names, setNames] = useState(null);
  const [primary, setPrimary] = useState(null);
  const [help, setHelp] = useState(null);
  const [need, setNeed] = useState(null);
  const navRef = useRef(null);
  const swipeRef = useRef(null);
  const guide = useMemo(
    () => ({
      page,
      setPages,
      setNames,
      setPrimary,
      setHelp,
      setNeed,
      suggested,
      nav: { next: (opts) => navRef.current?.next(opts), page: (n) => navRef.current?.page(n) },
    }),
    [page, suggested],
  );
  const lastIndex = steps?.length ? (showReview ? steps.length : steps.length - 1) : 0;
  useBackDepth(Math.min(index, lastIndex), () => {
    setDir('prev');
    setPage(Number.MAX_SAFE_INTEGER);
    setPages(1);
    setIndex((i) => Math.max(0, Math.min(i, lastIndex) - 1));
  });
  const list = steps ?? [];
  const total = list.length;
  const maxIndex = showReview ? total : total - 1;
  const clamped = Math.min(index, maxIndex);
  if (clamped > reached) setReached(clamped);
  const onReview = showReview && clamped >= total;
  const step = onReview ? null : list[clamped] ?? null;
  const isLast = clamped === total - 1;
  const progress = Math.min(clamped, total) / total;

  const curPage = Math.max(0, Math.min(page, pages - 1));
  const lastPage = curPage >= pages - 1;

  const place = useEffectEvent((id) => onPlace?.(id));
  const placeId = onReview ? 'review' : step?.id;
  useEffect(() => {
    if (placeId) place(placeId);
  }, [placeId]);
  useEffect(() => {
    if (swipeRef.current) swipeRef.current.scrollTop = 0;
  }, [placeId, curPage]);

  const goto = (i) => {
    const next = Math.max(0, Math.min(maxIndex, i));
    setDir(directionOf(clamped, next));
    setPage(next === clamped - 1 ? Number.MAX_SAFE_INTEGER : 0);
    setPages(1);
    setIndex(next);
  };
  const toPage = (n) => {
    setDir(n < curPage ? 'prev' : 'next');
    setPage(n);
  };
  const back = () => {
    if (!onReview && curPage > 0) return toPage(curPage - 1);
    return clamped === 0 ? onExit?.() : goto(clamped - 1);
  };
  const jump = (i) => {
    if (i === clamped) return toPage(0);
    setDir(directionOf(clamped, i));
    setPage(0);
    setPages(1);
    return setIndex(i);
  };

  useImperativeHandle(controls, () => ({ goto: (id) => jump(Math.max(0, list.findIndex((s) => s.id === id))) }));

  const statusOf = (s) => s.status?.(character, derived) ?? 'optional';
  const pending = list.filter((s) => statusOf(s) === 'incomplete');
  const stepStatus = step ? statusOf(step) : null;
  const canSkip = !onReview && stepStatus === 'optional' && step.skip !== false;
  const blocked = !onReview && stepStatus === 'incomplete';

  const advance = () => (!showReview && isLast ? onFinish?.() : goto(clamped + 1));
  const next = ({ force = false } = {}) => {
    if (!force && (need || (blocked && lastPage))) return leadTo(swipeRef.current);
    return lastPage ? advance() : toPage(curPage + 1);
  };
  useEffect(() => {
    navRef.current = { next, page: toPage };
  });
  const following = list[clamped + 1];
  const nextPage = names?.[curPage + 1];
  const primaryLabel = !lastPage ? (nextPage ? `Next: ${nextPage}` : 'Next') : isLast ? (showReview ? 'Review' : 'Done') : road && following ? `Next: ${nameOf(following)}` : 'Next';
  const exit = onExit && (
    <Button icon onClick={onExit} aria-label="Exit guide">
      <Icon name="close" />
    </Button>
  );
  const stepAction = !onReview && primary ? primary : null;
  const needs = !stepAction && !onReview && (!!need || (blocked && lastPage));

  useSwipeNav(swipeRef, {
    onPrev: () => back(),
    onNext: () => next(),
    canPrev: !onReview || total > 0,
    canNext: !onReview && !needs && !stepAction,
  });

  if (total === 0) return null;

  return (
    <GuideContext.Provider value={guide}>
    <div className={road ? `${styles.wizard} ${styles.onRoad}` : styles.wizard} data-guide="">
      <header className={styles.head}>
        {road && exit}
        {road ? (
          <GuideRoad
            stops={list.map((s, i) => ({ id: s.id, name: nameOf(s), icon: faces[s.id]?.icon ?? s.icon, label: faces[s.id]?.label, done: i <= reached && statusOf(s) === 'complete' }))}
            at={clamped}
            onGo={jump}
          />
        ) : (
          <div className={styles.progressWrap}>
            <span className={styles.title} title={title || undefined}>{step ? nameOf(step) : title}</span>
            <div className={styles.progressBar} role="presentation">
              <div className={styles.progressFill} style={{ width: `${progress * 100}%` }} />
            </div>
            <span className={styles.progressText}>{`Step ${clamped + 1} of ${total}`}</span>
          </div>
        )}
        {!road && exit}
        {menu}
      </header>

      <main ref={swipeRef} className={`${styles.body} fade-scroll`}>
        {onReview ? (
          <div key="review" className={slideClass(dir)}>
            <Review steps={steps} faces={faces} statusOf={statusOf} onGoto={jump} onTry={onTry} />
          </div>
        ) : (
          <section key={clamped} className={`${styles.step} ${curPage > 0 || step.asks ? styles.stepBare : ''} ${slideClass(dir)}`}>
            {curPage === 0 && !step.asks && !road && step.icon && (
              <span className={styles.stepIcon} aria-hidden="true">
                <Icon name={step.icon} />
              </span>
            )}
            {curPage === 0 && !step.asks && <h2 className={`${styles.stepTitle} ornate-rule ornate-rule-center`}>{step.title}</h2>}
            {curPage === 0 && !step.asks && step.lead && <div className={styles.stepLead}><EntryContent entries={[step.lead]} /></div>}

            <div key={curPage} className={`${styles.stepBody} ${curPage || dir === 'prev' ? slideClass(dir) : ''}`}>
              {renderStep?.(step, { character, derived, db, onChange })}
            </div>
          </section>
        )}
      </main>

      <footer className={styles.foot}>
        <Button size="lg" onClick={back}>Back</Button>
        {onReview ? (
          <>
            {onPlay && <Button size="lg" onClick={onPlay}>Play</Button>}
            <Button size="lg" variant="primary" onPage className={styles.primaryBtn} data-primary="" onClick={onFinish}>Finish</Button>
          </>
        ) : (
          <>
            {canSkip && (
              <Button size="lg" onClick={advance}>Skip</Button>
            )}
            <Button
              size="lg"
              variant="primary"
              onPage
              className={styles.primaryBtn}
              onClick={stepAction ? stepAction.run : () => next()}
              data-primary=""
              data-need={needs ? '' : undefined}
            >
              {stepAction ? stepAction.label : needs ? need ?? step.need ?? 'Make this choice first' : primaryLabel}
            </Button>
            {help && (
              <Button size="lg" icon onPage onClick={help.run} aria-label={help.label} title={help.label}><Icon name="help" /></Button>
            )}
          </>
        )}
      </footer>

      {onReview && pending.length > 0 && (
        <p className={styles.footNote}>
          {pending.length} stop{pending.length > 1 ? 's' : ''} still {pending.length > 1 ? 'need' : 'needs'} a choice.
          You can finish anyway and fill them in on the sheet.
        </p>
      )}
    </div>
    </GuideContext.Provider>
  );
}

/** A revisão: cada parada com o que se escolheu e o pulo de volta, o que falta primeiro. */
function Review({ steps, faces, statusOf, onGoto, onTry }) {
  const rows = steps.map((s, i) => ({ s, i, st: statusOf(s) })).filter((r) => r.st !== 'info');
  const missing = rows.some((r) => r.st === 'incomplete');
  return (
    <section className={styles.step}>
      <h2 className={`${styles.stepTitle} ornate-rule ornate-rule-center`}>{missing ? 'Almost there' : 'Ready for the road'}</h2>
      <p className={styles.stepLead}>{missing ? 'A few things still wait for you. Tap one to go back to it.' : 'All of this is on your sheet now. Tap a line to change it.'}</p>
      <ul className={styles.reviewList}>
        {[...rows].sort((a, b) => (b.st === 'incomplete') - (a.st === 'incomplete')).map(({ s, i, st }) => (
          <li key={s.id} className={styles.reviewRow}>
            <button type="button" className={styles.reviewJump} onClick={() => onGoto(i)}>
              <span className={styles.reviewIcon} aria-hidden="true"><Icon name={faces[s.id]?.icon ?? s.icon} /></span>
              <span className={styles.reviewText}>
                <span className={styles.reviewName}>{faces[s.id]?.label ?? nameOf(s)}</span>
                {faces[s.id]?.label && <span className={styles.reviewSub}>{nameOf(s)}</span>}
              </span>
              <Tag tone={STATUS_TONE[st]}>{STATUS_LABEL[st]}</Tag>
            </button>
          </li>
        ))}
      </ul>
      {onTry && <Button block onClick={onTry}><Icon name="dice" /> Try them out with a few rolls</Button>}
    </section>
  );
}
