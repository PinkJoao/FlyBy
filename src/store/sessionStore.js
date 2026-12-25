// =============================================================================
// sessionStore: a sessão conectada deste aparelho, acima das páginas
// =============================================================================
// O QUE FAZ
//   Guarda a sessão que este aparelho abriu (mestre) ou em que entrou (jogador), para ela seguir de uma página a outra, e o que
//   é preciso para retomá-la depois de recarregar. As telas leem daqui; o protocolo está em session/host e session/guest.
//
// FUNÇÕES
//   useSessionStore: { host, guest, inviting }, com `inviting` enquanto a janela do convite está aberta.
//     host: { campaignId, link, asks, seats, net, scene, calls, inbox, acts, checks } ou null: `scene` é a cena que a mesa acompanha
//       ({ id, at }); `calls`, a iniciativa de cada personagem ('asked' ou o total que ele rolou); `inbox`, o que os jogadores
//       mandaram e a cena ainda não tratou ({ id, from, msg }); `acts`, o que eles fizeram e o mestre ainda não
//       aplicou ({ from, act, fight }, engine/sessionAct), que cai com o fim do combate; `checks`, o teste pedido a cada personagem
//       pela janela aberta ({ ask, total }), só na memória.
//     guest: { characterId, adventure, status, unheard, fresh, table, seen, answered, ending, todo, asks, aim, said, hits, strucks, picture, feed, faces } ou null: `table` é a mesa
//       (engine/sessionTable); `seen`, o combate e a rodada que a ficha já acompanhou; `answered` e `ending`, a iniciativa e o fim da
//       vez já mandados, até a mesa responder; `said`, o último resultado que o mestre mandou; `hits`, os ataques já
//       julgados que esperam o dano ou o aviso (engine/sessionAct, readHit), só na memória; `strucks`, os
//       ataques que os monstros fizeram nele (engine/strikes, readStruck); `picture`, a
//       imagem que ele mostra ({ id, src, seen }), e `faces`, os retratos da mesa pelo `face` da linha, só na memória.
//     Os dois têm `feed`, as últimas rolagens da mesa (engine/sessionFeed), e `watches`, os avisos abertos na tela de quem deve responder a
//       este aparelho (session/beats), só na memória.
//   isOver(status): a sessão acabou para o jogador? useInSession(): este aparelho está numa, de um dos lados?
//   useSeats(): os jogadores ligados, por personagem.
//   linkOf(secret): o link do convite. renewKey(campaignId, name): outro QR. expelPlayer(campaignId, characterId): tira da campanha.
//   Mestre: startHost(campaignId), endHost(), acceptAsk(id), refuseAsk(id), hostCode(), readAnswer(code).
//     showScene(sceneId, fighting): a cena aberta em jogo. showTable(table): a mesa da cena, para todos. takeInbox(id): a mensagem foi tratada.
//     callInitiative(ids): pede a iniciativa a estes e só a eles; o total de quem já rolou fica. setCall(id, value): o de um só (null esquece).
//     hearAct(from, act), hearUnact(from, id): o que um jogador fez ou desfez. takeAct(item), keepAct(item): tira ou devolve um cartão.
//     askChecks(ids, { skill, mode }), hearCheck(from, msg), endChecks(ids): os testes que uma janela do mestre pede às fichas.
//     ruleAct(item, ruled): o ataque acertou e espera o dano. sayStruck(to, struck): o ataque de um monstro nele. sayResult(to, text, hit): o resultado, para o jogador; `hit`, o de um ataque.
//   Jogador: joinSession(character, secret), joinByCode(character, code), askAgain(), leaveSession(), publishVitals(characterId, vitals).
//     sayInitiative(characterId, total), endTurn(), sayAnswer(text): o que a ficha manda. markSeen(seen): o que ela já acompanhou.
//     sayAct(act), sayUnact(id): o que a ficha rolou, ou desfez. dropHits(gone), dropStrucks(gone): tiram resultados de ataque já tratados. setAim(aim): os últimos alvos, por jeito ('harm' ou 'heal').
//     setTodo(todo): o que um cartão pediu à ficha em jogo ('initiative', { concentration: dc }, 'reaction' ou { damage: evento }), ou null.
//     setAsk(id, patch): um pedido do mestre à ficha (engine/sessionAsk): `go`, `back` e `done` dizem em que pé está; sem `patch`, some.
//     sawPicture(): o jogador já viu a imagem.
//   Do mestre também: showFaces(faces): os retratos da mesa. showPicture(src): uma imagem na tela de todos (session/picture).
//   shareRoll(event, { gone, characterId }): uma rolagem para a mesa, do mestre (sem `characterId`) ou da ficha; spreadRoll(roll, from): por dentro, a todos.
//   Os dois: sendAsks(sent), takeBackAsks(sent): o que o histórico da cena manda à ficha dos jogadores, e o que desfaz.
//   tellWatch({ id, to, by, ms, end }): conta a quem espera que um aviso está aberto aqui, ou como acabou; `to` é o jogador (do mestre), `by`,
//     o nome de quem agiu. noteWatch(side, w): por dentro, a notícia de um aviso do outro lado, com o prazo dela.
//   resumeSession({ asHost }): retoma o que estava aberto antes de a página recarregar. rejoin(secret): volta à sessão deste convite,
//     se este aparelho já foi aceito nela; devolve o personagem, ou null.
//   linkNearby(): um endereço da rede desta sessão, para o pedido da permissão.
//   Por dentro: read(), write(part, value): o que fica no aparelho. keepHost(patch), keepGuest(patch): mudam só uma parte dele.
//     setHost(patch), setGuest(patch): o que as telas veem. tellTable(): manda a mesa. setCalls(calls): os pedidos de iniciativa.
//     setActs(change): o que os jogadores fizeram. setAsks(change): os pedidos do mestre. hearAsk(msg): o que ele mandou. holdTab(steal), standDown(), freeTab(): uma aba só conduz a sessão.
//     openHost(saved), openGuest(character, saved): abrem um lado. resumeGuest(saved): o do jogador, de novo.
//     seatPlayer(campaignId, hello): o jogador aceito no grupo. keepFace(campaignId, hello, img): o retrato dele, junto. campaignNow(id): a campanha.
//
// DECISÕES E ARMADILHAS
//   - Tudo o que é jogo sai por afterDice (session/curtain): com um dado na tela, espera ele parar, e ninguém sabe antes de quem rolou
//     (DDL-0456). A rolagem de um jogador que o mestre só repassa não espera o dado do mestre.
//   - Os sinais dos jogadores ficam só na memória: do jogador a campanha guarda o nome, o nível, qual personagem é (DDL-0364) e a miniatura do retrato (DDL-0450).
//   - A sessão é da campanha (DDL-0454): trocar de aventura no meio da noite não derruba ninguém. Na mensagem e no lado do jogador, o
//     nome dela segue no campo `adventure`, que os aparelhos com a versão anterior leem.
//   - A sessão guardada vale 12 h depois da última coisa gravada. A chave e os passes não: são da campanha (campaignKeys, DDL-0455).
//   - Fechar a página sem encerrar avisa a sala (`pagehide`), para a ficha dos jogadores não oferecer uma sessão que não existe.
//   - A cena que a mesa acompanha é a aberta em jogo; espiar outra durante um combate não a troca.
//   - O que o jogador manda espera em `inbox`, guardado: chega com o mestre em qualquer página, e só a cena sabe tratar.
//   - Duas abas com a mesma sessão responderiam ao mesmo pedido: a trava do navegador (Web Locks) deixa uma só. Ao recarregar, a
//     página velha pode soltar a trava um instante depois de a nova pedir: por isso a espera curta. O que a pessoa pede com
//     um toque toma a trava, e a outra aba para calada: ler o QR de novo abre outra aba, com a antiga parada no fundo.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import { helloOf, matchPlayer } from '../engine/session';
import { newAsk } from '../engine/sessionAsk';
import { addRoll, rollOf } from '../engine/sessionFeed';
import { notify } from '../components/common/notify';
import useSettingsStore from './settingsStore';
import { mergeAct, unact } from '../engine/sessionAct';
import { tableFor, yourTurn } from '../engine/sessionTable';
import { createPlayer } from '../schema/adventure';
import { seeWatch, watchLife } from '../session/beats';
import { afterDice, dropCurtain } from '../session/curtain';
import { createGuest } from '../session/guest';
import { smallFace } from '../session/face';
import { createHost } from '../session/host';
import { mailboxBase } from '../session/mailbox';
import { joinLink, newSecret } from '../session/room';
import useAdventureStore from './adventureStore';
import { cardOf, dropCard, dropPass, keepPasses, openDoor, renewDoor, saveCard, setSecret } from './campaignKeys';
import useCharacterStore from './characterStore';

const KEY = 'flyby-session';
const LIFE_MS = 12 * 60 * 60 * 1000;
const LOCK_MS = 3000;
const NO_TABLE = { fight: null, round: 1, turn: null, rows: [], init: {} };

const useSessionStore = create(() => ({ host: null, guest: null, inviting: false }));
export default useSessionStore;

const NO_SEATS = {};

/** A sessão do jogador acabou para ele? */
export const isOver = (status) => ['ended', 'refused', 'expired', 'removed'].includes(status);

/** Este aparelho está numa sessão, como mestre ou dentro da de outro? */
export const useInSession = () => useSessionStore((s) => !!s.host || ['on', 'lost'].includes(s.guest?.status));

/** Os jogadores ligados nesta sessão, por personagem. */
export const useSeats = () => useSessionStore((s) => s.host?.seats ?? NO_SEATS);

let host = null;
let guest = null;
let letGo = null;
let table = NO_TABLE;
let hostKept = null;
let guestKept = null;

/** Muda o que as telas veem de um lado, se ele ainda está aberto. */
const setHost = (patch) => useSessionStore.setState((s) => (s.host ? { host: { ...s.host, ...patch } } : s));
const setGuest = (patch) => useSessionStore.setState((s) => (s.guest ? { guest: { ...s.guest, ...patch } } : s));

/** O que ficou guardado e ainda vale. */
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    const live = (s) => (s && Date.now() - s.at < LIFE_MS ? s : null);
    const kept = live(saved.host);
    return { host: kept && { ...kept, campaignId: kept.campaignId ?? kept.adventureId }, guest: live(saved.guest) };
  } catch {
    return { host: null, guest: null };
  }
}

/** Guarda um dos lados (null apaga). */
function write(part, value) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [part]: value && { ...value, at: Date.now() } }));
  } catch { /* sem armazenamento, só não retoma depois de recarregar */ }
}

/** Muda uma parte da sessão guardada do mestre. */
function keepHost(patch) {
  hostKept = { ...hostKept, ...patch };
  write('host', hostKept);
}

/** Muda uma parte da sessão guardada do jogador; antes do aceite, nada fica no aparelho. */
function keepGuest(patch) {
  guestKept = { ...guestKept, ...patch };
  if (guestKept.welcomed) write('guest', guestKept);
}

/** Outra aba assumiu: esta larga a sessão calada. */
function standDown() {
  letGo = null;
  host?.stop();
  guest?.stop();
  host = null;
  guest = null;
  useSessionStore.setState({ host: null, guest: null });
}

/** Uma aba só conduz a sessão: true se é esta. Com `steal`, toma-a da outra. */
async function holdTab(steal = false) {
  if (letGo || !navigator.locks) return true;
  return new Promise((resolve) => {
    let mine = false;
    navigator.locks.request('flyby-session', steal ? { steal } : { signal: AbortSignal.timeout(LOCK_MS) }, () => {
      mine = true;
      resolve(true);
      return new Promise((release) => { letGo = release; });
    }).catch(() => {
      if (mine) standDown();
      resolve(false);
    });
  });
}

/** Solta a trava quando não há mais sessão nesta aba. */
function freeTab() {
  if (host || guest) return;
  letGo?.();
  letGo = null;
}

/** O jogador aceito entra no grupo da campanha, ou é reconhecido nele. */
async function seatPlayer(campaignId, hello) {
  const campaign = await campaignNow(campaignId);
  if (!campaign) return;
  const known = matchPlayer(campaign.party, hello);
  if (known && known.characterId === hello.id && known.level === hello.level) return;
  const party = known
    ? campaign.party.map((p) => (p === known ? { ...p, level: hello.level, characterId: hello.id } : p))
    : [...campaign.party, createPlayer({ name: hello.name, level: hello.level, characterId: hello.id })];
  await useAdventureStore.getState().saveCampaign({ ...campaign, party });
}

/** Guarda no grupo o retrato que a ficha de um jogador mandou. */
async function keepFace(campaignId, hello, img) {
  const campaign = await campaignNow(campaignId);
  const known = campaign && matchPlayer(campaign.party, hello);
  if (known && (known.img ?? null) !== img) await useAdventureStore.getState().saveCampaign({ ...campaign, party: campaign.party.map((p) => (p === known ? { ...p, img } : p)) });
}

/** Uma campanha do store, carregado antes se preciso. */
async function campaignNow(id) {
  if (!useAdventureStore.getState().loaded) await useAdventureStore.getState().load();
  return useAdventureStore.getState().getCampaign(id);
}

/** Os retratos de quem está na mesa, para os jogadores. */
export const showFaces = (faces) => host?.faces(faces);

/** Manda a mesa a todos os jogadores. */
const tellTable = () => afterDice(() => host?.table((id) => tableFor(table, id, useSessionStore.getState().host?.calls[id] === 'asked')));

/** O link do convite. */
export const linkOf = (secret) => joinLink(window.location.origin, secret);

/** Troca o QR de uma campanha, com a sessão aberta ou não. */
export async function renewKey(campaignId, name) {
  if (useSessionStore.getState().host?.campaignId !== campaignId) {
    await renewDoor(campaignId, name);
    return;
  }
  const secret = newSecret();
  await host.rekey(secret);
  setSecret(campaignId, secret);
  setHost({ link: linkOf(secret) });
}

/** Tira um personagem da campanha: para voltar, ele pede de novo. */
export function expelPlayer(campaignId, characterId) {
  if (useSessionStore.getState().host?.campaignId === campaignId) host.expel(characterId);
  else dropPass(campaignId, characterId);
}

globalThis.addEventListener?.('pagehide', () => host?.away());
globalThis.addEventListener?.('pageshow', (e) => { if (e.persisted) host?.here(); });

/** Abre a sessão do mestre. */
async function openHost({ campaignId, trays = {}, came = [], scene = null, calls = {}, inbox = [], acts = [], ...before }) {
  const base = mailboxBase();
  const { secret, passes } = openDoor(campaignId, before);
  let here = came;
  const h = createHost({
    secret,
    base,
    passes,
    trays,
    came,
    campaign: campaignId,
    adventure: () => useAdventureStore.getState().getCampaign(campaignId)?.name || 'Untitled campaign',
    onChange: () => host === h && useSessionStore.setState((s) => ({ host: { ...s.host, ...h.view() } })),
    onSeat: (hello) => { seatPlayer(campaignId, hello); },
    onFace: (hello, src) => { keepFace(campaignId, hello, src); },
    onCome: (hello, byPass) => {
      if (host !== h) return;
      here = [...new Set([...here, hello.id])];
      keepHost({ came: here });
      if (byPass) notify(`${hello.name} joined the session`);
    },
    onWatch: (from, msg) => {
      if (host !== h) return;
      const who = h.view().seats[from]?.hello?.name ?? 'Someone';
      noteWatch('host', { ...msg, who });
      for (const [id, seat] of Object.entries(h.view().seats)) if (id !== from && msg.by && seat.hello?.name === msg.by) h.nudge(id, { ...msg, who });
    },
    onPasses: (next) => host === h && keepPasses(campaignId, next),
    onTrays: (next) => host === h && keepHost({ trays: next }),
    onSay: (from, msg) => {
      if (msg.t === 'roll') {
        spreadRoll({ ...msg.roll, who: h.view().seats[from]?.hello?.name ?? '' }, from);
        return;
      }
      const list = [...useSessionStore.getState().host.inbox, { id: newSecret(), from, msg }];
      setHost({ inbox: list });
      keepHost({ inbox: list });
    },
  });
  host = h;
  table = NO_TABLE;
  hostKept = { campaignId, came, trays, scene, calls, inbox, acts };
  write('host', hostKept);
  useSessionStore.setState({ host: { campaignId, link: base ? linkOf(secret) : null, scene, calls, inbox, acts, checks: {}, feed: [], watches: [], ...h.view() } });
  await h.open();
}

/** A cena aberta em jogo: a mesa passa a acompanhá-la, menos ao espiar outra no meio de um combate. */
export function showScene(sceneId, fighting) {
  const now = useSessionStore.getState().host;
  if (!now || (now.scene && now.scene.id !== sceneId && table.fight && !fighting)) return;
  const scene = { id: sceneId, at: Date.now() };
  setHost({ scene });
  keepHost({ scene });
}

/** A mesa da cena, para todos os jogadores. */
export function showTable(next) {
  table = next;
  if (useSessionStore.getState().host?.acts.some((a) => a.fight !== next.fight)) setActs((acts) => acts.filter((a) => a.fight === next.fight));
  tellTable();
}

/** Troca a lista do que os jogadores fizeram e o mestre ainda não aplicou. */
function setActs(change) {
  const now = useSessionStore.getState().host;
  if (!now) return;
  const acts = change(now.acts);
  setHost({ acts });
  keepHost({ acts });
}

/** Um jogador fez algo neste combate. */
export const hearAct = (from, act) => table.fight && setActs((acts) => mergeAct(acts, { from, act, fight: table.fight }));

/** O jogador desfez algo: true se ainda esperava o mestre. */
export function hearUnact(from, id) {
  const next = unact(useSessionStore.getState().host?.acts ?? [], from, id);
  if (next) setActs(() => next);
  return !!next;
}

/** Tira um cartão, já aplicado ou dispensado. */
export const takeAct = (item) => setActs((acts) => acts.filter((a) => a.act.id !== item.act.id));

/** Põe um cartão de volta. */
export const keepAct = (item) => setActs((acts) => [...acts.filter((a) => a.act.id !== item.act.id), item]);

/** O mestre disse se o ataque acertou: o cartão espera o dano. */
export const ruleAct = (item, ruled) => setActs((acts) => acts.map((a) => (a.act.id === item.act.id ? { ...a, act: { ...a.act, ruled } } : a)));

/** O resultado, para o jogador. */
export const sayStruck = (to, struck) => afterDice(() => host?.say(to, { t: 'struck', struck }));
export const sayResult = (to, text, hit = null) => text && afterDice(() => host?.say(to, { t: 'result', text, ...(hit ? { hit } : {}) }));

/** Muda os pedidos de iniciativa e avisa quem mudou. */
function setCalls(calls) {
  setHost({ calls });
  keepHost({ calls });
  tellTable();
}

/** Pede a iniciativa a estes personagens e só a eles; o total de quem já rolou fica. */
export function callInitiative(ids) {
  const calls = useSessionStore.getState().host?.calls;
  if (calls) setCalls(Object.fromEntries(ids.map((id) => [id, Number.isFinite(calls[id]) ? calls[id] : 'asked'])));
}

/** A iniciativa de um personagem: 'asked' pede, um número é o que ele rolou, e null esquece. */
export function setCall(id, value) {
  const calls = { ...useSessionStore.getState().host?.calls };
  if (value == null) delete calls[id];
  else calls[id] = value;
  setCalls(calls);
}

/** Uma mensagem dos jogadores foi tratada. */
export function takeInbox(id) {
  const inbox = useSessionStore.getState().host?.inbox.filter((x) => x.id !== id) ?? [];
  setHost({ inbox });
  keepHost({ inbox });
}

/** Começa uma sessão nesta campanha, ou assume a que outra aba conduz nela. */
export async function startHost(campaignId) {
  if (host) return;
  const { host: saved } = read();
  await holdTab(true);
  await openHost(saved?.campaignId === campaignId ? saved : { campaignId });
}

/** Encerra a sessão do mestre para todos. */
export function endHost() {
  dropCurtain();
  const h = host;
  host = null;
  hostKept = null;
  write('host', null);
  useSessionStore.setState({ host: null });
  freeTab();
  return h?.end().catch(() => {});
}

export const acceptAsk = (id) => host?.accept(id);
export const refuseAsk = (id) => host?.refuse(id);
export const hostCode = () => host.showCode();
export const readAnswer = (code) => host.readAnswer(code);

/** Abre o lado do jogador para um personagem. */
function openGuest(character, { secret, pass, knock = false, adventure = '', tray = null, seen = null, asks = [], saw = null }) {
  guest?.leave();
  const hello = helloOf(character);
  const g = createGuest({
    secret,
    base: mailboxBase(),
    pass,
    knock,
    tray,
    hello,
    onTable: (next) => guest === g && setGuest({ table: next, ...(!next.fight && useSessionStore.getState().guest?.table?.fight ? { hits: [], strucks: [] } : {}), ...(next.call ? {} : { answered: false }), ...(yourTurn(next) ? {} : { ending: false }) }),
    onSay: (msg) => guest === g && hearAsk(msg),
    onTray: (box) => guest === g && keepGuest({ tray: box }),
    onWatch: (msg) => guest === g && noteWatch('guest', msg),
    onFace: (key, src) => guest === g && useSessionStore.setState((s) => (s.guest ? { guest: { ...s.guest, faces: { ...s.guest.faces, [key]: src } } } : s)),
    onPicture: (picture) => {
      if (guest !== g || useSessionStore.getState().guest?.picture?.id === picture.id) return;
      setGuest({ picture: { ...picture, seen: guestKept.saw === picture.id } });
    },
    onChange: () => {
      if (guest !== g) return;
      const view = g.view();
      const over = isOver(view.status);
      setGuest(over ? { ...view, table: null } : view.status === 'closed' ? { ...view, adventure: view.name } : view);
      if (view.status === 'closed') saveCard(hello.id, { secret: guestKept.secret, pass: guestKept.pass ?? null, name: view.name });
      if (view.status === 'expired' || view.status === 'removed') dropCard(hello.id, guestKept.secret);
      if (over) {
        guestKept = { characterId: hello.id };
        write('guest', null);
      }
    },
    onWelcome: (w) => {
      if (guest !== g) return;
      setGuest({ adventure: w.adventure });
      if (w.secret && w.pass) saveCard(hello.id, { secret: w.secret, pass: w.pass, name: w.adventure, campaign: w.campaign }, guestKept.secret);
      keepGuest({ secret: w.secret, pass: w.pass, adventure: w.adventure, welcomed: true });
    },
  });
  guest = g;
  smallFace(character.meta?.portrait).then((src) => guest === g && src && g.setFace(src));
  guestKept = { characterId: hello.id, secret, pass, adventure, tray, seen, asks, saw, welcomed: !!pass && !knock };
  useSessionStore.setState({ guest: { characterId: hello.id, adventure, table: null, seen, asks, feed: [], watches: [], faces: {}, hits: [], strucks: [], ...g.view() } });
  return g;
}

/** Pede para entrar com um personagem; se ele já é da campanha, entra sem novo aceite. */
export async function joinSession(character, secret) {
  await holdTab(true);
  const card = cardOf(character.id, secret);
  openGuest(character, { secret, pass: card?.pass ?? null, adventure: card?.name, knock: true }).ask();
}

/** Entra pelos dois códigos; devolve o código da resposta. */
export async function joinByCode(character, code) {
  await holdTab(true);
  return openGuest(character, { secret: null, pass: null }).enterByCode(code);
}

export const askAgain = () => guest?.ask();
export const linkNearby = () => guest?.gateway();

/** Sai da sessão neste aparelho. */
export function leaveSession() {
  dropCurtain();
  const g = guest;
  guest = null;
  guestKept = null;
  write('guest', null);
  useSessionStore.setState({ guest: null });
  g?.leave();
  freeTab();
}

/** Os sinais do personagem em jogo, se é ele que está na sessão. */
export function publishVitals(characterId, vitals) {
  afterDice(() => {
    if (guest && useSessionStore.getState().guest?.characterId === characterId) guest.publish(vitals);
  });
}

/** A iniciativa que o personagem rolou, se é ele que está na sessão. */
export function sayInitiative(characterId, total) {
  if (!guest || useSessionStore.getState().guest?.characterId !== characterId) return;
  setGuest({ answered: true });
  afterDice(() => guest?.say({ t: 'initiative', total }));
}

/** O jogador terminou a vez dele. */
export function endTurn() {
  const now = useSessionStore.getState().guest?.table;
  if (!guest || !yourTurn(now)) return;
  setGuest({ ending: true });
  guest.say({ t: 'endTurn', fight: now.fight, round: now.round });
}

/** O que um cartão da sessão pediu à ficha em jogo, ou null. */
export const setTodo = (todo) => setGuest({ todo });

/** Troca a lista de pedidos do mestre a esta ficha. */
function setAsks(change) {
  const asks = change(useSessionStore.getState().guest?.asks ?? []);
  setGuest({ asks });
  keepGuest({ asks });
}

/** Muda um pedido do mestre: `go` (o jogador deixou), `back` (tirar da ficha), `done` (o que ele fez). Sem `patch`, some. */
export function setAsk(id, patch = null) {
  setAsks((asks) => asks.flatMap((a) => (a.id === id ? (patch ? [{ ...a, ...patch }] : []) : patch?.done && a.done ? [] : [a])));
}

/** O que o jogador fez, ou desfez, para o mestre. */
export function sayAct(act) {
  if (act.kind === 'damage') dropHits((h) => h.key === act.key);
  afterDice(() => guest?.say({ t: 'act', act }));
}
export function sayUnact(id) {
  dropHits((h) => h.id === id);
  afterDice(() => guest?.say({ t: 'unact', id }));
}

/** Tira os resultados de ataque que `gone` aponta: o dano já saiu, ou não vai sair. */
export function dropHits(gone) {
  const hits = useSessionStore.getState().guest?.hits ?? [];
  if (hits.some(gone)) setGuest({ hits: hits.filter((h) => !gone(h)) });
}

/** Tira os avisos de ataque que `gone` aponta: vistos, ou o dano deles já chegou. */
export function dropStrucks(gone) {
  const strucks = useSessionStore.getState().guest?.strucks ?? [];
  if (strucks.some(gone)) setGuest({ strucks: strucks.filter((s) => !gone(s)) });
}

/** Os últimos alvos escolhidos, por jeito ('harm' ou 'heal'). */
export const setAim = (aim) => useSessionStore.setState((s) => (s.guest ? { guest: { ...s.guest, aim: { ...s.guest.aim, ...aim } } } : s));

/** Uma linha do jogador para o histórico da cena do mestre. */
export const sayAnswer = (text, more = {}) => afterDice(() => guest?.say({ t: 'answer', text, ...more }));

/** O que o mestre mandou: um pedido novo, ou tirar um. */
function hearAsk(msg) {
  if (msg.t === 'struck') setGuest({ strucks: [...(useSessionStore.getState().guest?.strucks ?? []).filter((s) => s.id !== msg.struck.id), msg.struck] });
  if (msg.t === 'ask') dropStrucks((s) => s.name === msg.ask.from);
  if (msg.t === 'ask') setAsks((asks) => [...asks.filter((a) => a.id !== msg.ask.id), { id: msg.ask.id, ask: msg.ask }]);
  if (msg.t === 'roll') setGuest({ feed: addRoll(useSessionStore.getState().guest?.feed ?? [], msg.roll) });
  if (msg.t === 'result') setGuest(msg.hit ? { hits: [...(useSessionStore.getState().guest?.hits ?? []).filter((h) => h.id !== msg.hit.id), msg.hit] } : { said: { text: msg.text } });
  if (msg.t === 'takeBack') setAsks((asks) => [...asks.filter((a) => a.id !== msg.id), { ...asks.find((a) => a.id === msg.id), id: msg.id, back: 'dm' }]);
}

/** Manda pedidos às fichas dos jogadores desta sessão. */
export function sendAsks(sent = []) {
  for (const { to, ask } of sent) afterDice(() => useSessionStore.getState().host?.seats[to] && host.say(to, { t: 'ask', ask }));
}

/** Pede um teste a estes personagens; o pedido anterior a cada um deles sai. */
export function askChecks(ids, fields) {
  const checks = useSessionStore.getState().host?.checks;
  if (!checks) return;
  const sent = ids.map((to) => ({ to, ask: newAsk('check', fields) }));
  endChecks(ids);
  setHost({ checks: { ...Object.fromEntries(Object.entries(checks).filter(([to]) => !ids.includes(to))), ...Object.fromEntries(sent.map(({ to, ask }) => [to, { ask, total: null }])) } });
  sendAsks(sent);
}

/** O total de um teste pedido: true se a janela dele ainda está aberta. */
export function hearCheck(from, msg) {
  const checks = useSessionStore.getState().host?.checks;
  if (msg.total == null || checks?.[from]?.ask.id !== msg.ask) return false;
  setHost({ checks: { ...checks, [from]: { ...checks[from], total: msg.total } } });
  return true;
}

/** Esquece os testes pedidos (a estes, ou a todos) e tira da ficha os que ninguém rolou. */
export function endChecks(ids = null) {
  const checks = useSessionStore.getState().host?.checks ?? {};
  const gone = Object.entries(checks).filter(([to]) => !ids || ids.includes(to));
  if (!gone.length) return;
  setHost({ checks: Object.fromEntries(Object.entries(checks).filter(([to]) => ids && !ids.includes(to))) });
  takeBackAsks(gone.filter(([, c]) => c.total == null).map(([to, c]) => ({ to, ask: c.ask })));
}

/** Uma rolagem na lista do mestre, e nos aparelhos dos outros jogadores ligados. */
function spreadRoll(roll, from = null) {
  const now = useSessionStore.getState().host;
  if (!now) return;
  setHost({ feed: addRoll(now.feed, roll) });
  const send = () => {
    for (const [id, seat] of Object.entries(useSessionStore.getState().host?.seats ?? {})) if (id !== from && seat.state === 'connected') host.say(id, { t: 'roll', roll });
  };
  if (from) send();
  else afterDice(send);
}

/** O que este aparelho rolou, ou desfez (`gone`), para a mesa ver, se quem rolou deixa. */
export function shareRoll(event, { gone = false, characterId = null } = {}) {
  const line = rollOf(event);
  const { shareRolls, dmRolls } = useSettingsStore.getState();
  const now = useSessionStore.getState();
  if (!line) return;
  const roll = gone ? { id: line.id, gone } : line;
  if (characterId == null) {
    if (dmRolls || gone) spreadRoll({ ...roll, who: 'The DM' });
  } else if (guest && now.guest?.characterId === characterId && (shareRolls || gone)) {
    setGuest({ feed: addRoll(now.guest.feed, { ...roll, who: 'You' }) });
    afterDice(() => guest?.say({ t: 'roll', roll }));
  }
}

/** A notícia de um aviso do outro lado; sem outra dentro do prazo, ele sai da lista. */
function noteWatch(side, w) {
  const put = (change) => useSessionStore.setState((s) => (s[side] ? { [side]: { ...s[side], watches: change(s[side].watches ?? []) } } : s));
  put((list) => seeWatch(list, w));
  const now = useSessionStore.getState()[side]?.watches?.find((x) => x.id === w.id);
  if (now) setTimeout(() => put((list) => (list.some((x) => x.n === now.n) ? list.filter((x) => x.n !== now.n) : list)), watchLife(now));
}

/** Conta a quem espera que um aviso está aberto aqui, ou como acabou. */
export function tellWatch({ id, to = null, by = null, ms = null, end = null }) {
  const msg = { t: 'watch', id, ms, end };
  if (to) host?.nudge(to, { ...msg, who: 'the DM' });
  else guest?.nudge({ ...msg, by });
}

/** Mostra uma imagem a todos os jogadores; false se ela não pode ir. */
export const showPicture = (src) => host?.show({ id: newSecret(), src }) ?? false;

/** O jogador já viu a imagem do mestre: o cartão some, e o botão da tira continua a abri-la. */
export function sawPicture() {
  const picture = useSessionStore.getState().guest?.picture;
  if (!picture) return;
  setGuest({ picture: { ...picture, seen: true } });
  keepGuest({ saw: picture.id });
}

/** Volta atrás em pedidos já mandados. */
export function takeBackAsks(sent = []) {
  for (const { to, ask } of sent) afterDice(() => useSessionStore.getState().host?.seats[to] && host.say(to, { t: 'takeBack', id: ask.id }));
}

/** O combate e a rodada que a ficha já acompanhou. */
export function markSeen(seen) {
  setGuest({ seen });
  keepGuest({ seen });
}

/** Volta à sessão deste convite, se este aparelho já foi aceito nela. */
export async function rejoin(secret) {
  const { guest: saved } = read();
  if (saved?.secret !== secret || !saved.pass) return null;
  if (!guest) {
    await holdTab(true);
    await resumeGuest(saved);
  }
  return guest && saved.characterId;
}

/** Abre de novo o lado do jogador que ficou guardado. */
async function resumeGuest(saved) {
  if (!useCharacterStore.getState().loaded) await useCharacterStore.getState().load();
  const character = useCharacterStore.getState().getById(saved.characterId);
  if (guest) return;
  if (character) openGuest(character, saved).ask();
  else write('guest', null);
}

/** Retoma a sessão que estava aberta antes de a página recarregar. */
export async function resumeSession({ asHost }) {
  const saved = read();
  if (!(saved.host && asHost) && !saved.guest) return;
  if (host || guest || !(await holdTab())) return;
  if (saved.host && asHost && !host) {
    if (await campaignNow(saved.host.campaignId)) await openHost(saved.host);
    else write('host', null);
  }
  if (saved.guest?.secret && !guest) await resumeGuest(saved.guest);
  freeTab();
}
