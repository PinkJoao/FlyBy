// =============================================================================
// ChatPanel: o que se fez, o que se disse e o que se mostrou, numa lista só
// =============================================================================
// O QUE FAZ
//   O painel do jogador e do mestre, com ou sem uma mesa: o topo com o cenário, desfazer e refazer, o filtro, a lista (engine/chat) com os botões do
//   próximo passo nos cartões, e, com a mesa, o campo de escrever.
//
// FUNÇÕES
//   ChatPanel(props): `side` e `owner` como no useChat; `doc`, o documento de jogo deste aparelho, ou null; `undo` ({ onUndo, onRedo, canUndo, canRedo, last,
//     next }); `scene`, a cena aberta; `focus` ({ name, event, line }), de quem é o terceiro filtro; `me` ({ name, key, id }); `look(name)`, os rostos;
//     `cards`, o que os cartões fazem (PlayHistory); `empty`, a frase da lista vazia; `onClear`, só do jogador; `tools`, o botão do cenário.
//   ChatDrawer({ onClose, ...props }): o painel na gaveta, onde ele não cabe ao lado.
//   ChatButton({ side, owner, onClick, tour }): o botão que a abre, com quantas não lidas.
//   Por dentro: ChatTools(props): os símbolos do topo; toolsOf(chat, props): o que eles fazem; useStickToEnd(): a lista presa à última linha; Unread({ n }): o número; nobody(): sem rosto.
//
// DECISÕES E ARMADILHAS
//   - Quem lê mais acima não é levado para o fim quando algo chega: aparece "Latest". O que a própria pessoa escreve leva ao fim.
//   - A lista fica no fim por um ResizeObserver, e não por evento: uma imagem que carrega e o teclado do celular também mudam a altura.
//   - O filtro mora no chatStore: a gaveta remonta o painel a cada abertura.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { chatItems, isTalk } from '../../engine/chat';
import useChat from '../../hooks/useChat';
import { filePicture } from '../../session/picture';
import useChatStore, { setFilter, useReading, useUnread } from '../../store/chatStore';
import { showImageViewer } from '../../store/imageViewerStore';
import { sayChat, sendPicture } from '../../store/sessionStore';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { notify } from '../common/notify';
import PreviewLayer from '../common/PreviewLayer';
import SegmentedControl from '../common/SegmentedControl';
import PlayHistory from '../play/PlayHistory';
import ChatComposer from './ChatComposer';
import styles from './Chat.module.css';

const NEAR = 48;
const nobody = () => null;

/** O cenário, desfazer, refazer e, para o jogador, limpar. */
function ChatTools({ undo, onClear, canClear, tools }) {
  return (
    <span className={styles.actions}>
      {tools}
      {undo && (
        <>
          <Button icon onClick={undo.onUndo} disabled={!undo.canUndo} title={undo.last ? `Undo: ${undo.last}` : 'Nothing to undo'} aria-label="Undo"><Icon name="undo" /></Button>
          <Button icon onClick={undo.onRedo} disabled={!undo.canRedo} title={undo.next ? `Redo: ${undo.next}` : 'Nothing to redo'} aria-label="Redo"><Icon name="redo" /></Button>
        </>
      )}
      {onClear && <Button icon onClick={onClear} disabled={!canClear} title="Clear the history" aria-label="Clear the history"><Icon name="trash" /></Button>}
    </span>
  );
}

/** O que o topo faz, com a lista de agora. */
const toolsOf = (chat, { doc, undo, onClear, tools }) => ({ undo, tools, onClear: onClear && (() => onClear(chat.clear)), canClear: !!doc?.events.length || chat.feed.some((l) => !isTalk(l)) });

/** A caixa que rola fica na última linha, até alguém subir. */
function useStickToEnd() {
  const box = useRef(null);
  const stuck = useRef(true);
  const [away, setAway] = useState(false);
  const toEnd = () => {
    const el = box.current;
    if (!el) return;
    stuck.current = true;
    el.scrollTop = el.scrollHeight;
  };
  useEffect(() => {
    const el = box.current;
    const seen = new ResizeObserver(() => stuck.current && toEnd());
    seen.observe(el);
    seen.observe(el.firstElementChild);
    return () => seen.disconnect();
  }, []);
  const onScroll = () => {
    const el = box.current;
    stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR;
    setAway(!stuck.current);
  };
  return { box, onScroll, away, toEnd };
}

export default function ChatPanel({ side, owner, doc = null, undo = null, scene = null, focus = null, me = null, look = nobody, cards = {}, empty, onClear = null, tools = null, heading = true }) {
  const chat = useChat(side, owner);
  const { feed, linked, talks, title } = chat;
  const picked = useChatStore((s) => s.filters[owner]);
  const { box, onScroll, away, toEnd } = useStickToEnd();
  useReading(owner);
  const words = linked || feed.some(isTalk);
  const options = [['all', 'All'], words && ['talk', 'Talk'], focus && (words || focus.name !== 'You') && ['focus', <span key="n" className={styles.filterName}>{focus.name}</span>]].filter(Boolean);
  const filter = options.some(([v]) => v === picked) ? picked : 'all';
  const items = chatItems({ doc, feed, host: side === 'host', scene, me, filter, focus });
  const pictures = feed.filter((l) => l.pic).reverse();
  const view = (line) => showImageViewer(pictures.map((l) => ({ src: l.pic, alt: l.name || `From ${l.mine ? 'you' : l.who}` })), pictures.indexOf(line));
  const none = { all: empty, talk: 'Nothing said yet. Messages and pictures show up here.', focus: `Nothing about ${focus?.name} yet.` }[filter];
  const say = (text) => {
    toEnd();
    sayChat(side, text);
  };
  const show = async (file) => {
    const src = await filePicture(file);
    toEnd();
    if (!src || !(await sendPicture(side, { src }))) notify('This picture cannot be sent');
  };
  return (
    <section className={styles.panel} aria-label={title}>
      {heading && (
        <div className={styles.head}>
          <h2 className={styles.title}>{title}</h2>
          <ChatTools {...toolsOf(chat, { doc, undo, onClear, tools })} />
        </div>
      )}
      {options.length > 1 && <SegmentedControl block size="row" className={styles.filter} ariaLabel={`Show in the ${title.toLowerCase()}`} value={filter} onChange={(v) => setFilter(owner, v)} options={options} />}
      <div className={styles.body}>
        <div ref={box} className={`${styles.scroll} fade-scroll`} onScroll={onScroll}>
          <PlayHistory items={items} empty={none} filterKey={filter} look={look} onPicture={view} {...cards} />
        </div>
        {away && items.length > 0 && <Button size="sm" className={`${styles.latest} motion-pop`} onClick={toEnd}>Latest</Button>}
      </div>
      {talks && <ChatComposer onSay={say} onPicture={show} />}
    </section>
  );
}

export function ChatDrawer({ onClose, ...props }) {
  const chat = useChat(props.side, props.owner);
  return (
    <PreviewLayer quiet drawer side fill maxWidth={400} title={chat.title} tools={<ChatTools {...toolsOf(chat, props)} />} onClose={onClose}>
      <ChatPanel {...props} heading={false} />
    </PreviewLayer>
  );
}

/** Quantas não lidas, por cima de um botão. */
export function Unread({ n }) {
  return n > 0 ? <span key={n} className={`${styles.unread} motion-pop`} aria-hidden="true">{n > 9 ? '9+' : n}</span> : null;
}

export function ChatButton({ side, owner, onClick, tour }) {
  const { title, icon } = useChat(side, owner);
  const unread = useUnread(owner);
  return (
    <Button icon className={styles.opener} onClick={onClick} title={title} aria-label={unread ? `${title}, ${unread} new` : title} data-tour={tour}>
      <Icon name={icon} />
      <Unread n={unread} />
    </Button>
  );
}
