// =============================================================================
// sessionStore: a sessão conectada deste aparelho, acima das páginas
// =============================================================================
// O QUE FAZ
//   Guarda a sessão que este aparelho abriu (mestre) ou em que entrou (jogador), para ela seguir de uma página a outra, e o que
//   é preciso para retomá-la depois de recarregar. As telas leem daqui; o protocolo está em session/host e session/guest.
//
// FUNÇÕES
//   useSessionStore: { host, guest, inviting }, com `inviting` contando os convites à vista (a janela da mesa e a coluna da campanha).
//     host: { campaignId, link, asks, seats, net, scene, stage, calls, inbox, acts, saves, checks } ou null: `scene` é a cena que a mesa acompanha
//       ({ id, at }); `stage`, o combate e a rodada dela, depois de lida; `calls`, a iniciativa de cada personagem ('asked' ou o total que ele rolou); `inbox`, o que os jogadores
//       mandaram e a cena ainda não tratou ({ id, from, msg }); `acts`, o que eles fizeram e o mestre ainda não
//       aplicou ({ from, act, fight, round }, engine/sessionAct), que com o fim do combate fica atrasado; `saves`, as salvaguardas pedidas que ninguém rolou
//       ({ to, ask, fight }); `checks`, o teste pedido a cada personagem pela janela aberta ({ ask, total }), só na memória.
//     guest: { characterId, adventure, status, unheard, reach, fresh, table, seen, answered, ending, todo, asks, aim, said, hits, strucks, talks, feed, faces, queued, back, visit } ou null: `table` é a mesa
//       (engine/sessionTable), a última que se soube; `back`, quando a ligação voltou: o que chega logo depois esperava por ela (`away` no pedido, se o silêncio, `gap`, passou de AWAY_MS: numa piscada ninguém esteve fora); `seen`, o combate e a rodada que a ficha já acompanhou; `answered` e `ending`, a iniciativa e o fim da
//       vez já mandados, até a mesa responder; `said`, o último resultado que o mestre mandou; `hits`, os ataques já
//       julgados que esperam o dano ou o aviso (engine/sessionAct, readHit); `strucks`, os
//       ataques que os monstros fizeram nele (engine/strikes, readStruck); `talks`, se o app do mestre
//       recebe mensagens; `faces`, os retratos da mesa pelo `face` da linha, só na memória;
//       `visit`, o número desta entrada: a ficha manda os sinais de novo a cada uma (hooks/useSessionVitals).
//     Os dois têm `feed`, as linhas da mesa (engine/sessionFeed: rolagens, notícias, mensagens, imagens), guardadas no aparelho depois de `kept`, e `watches`, os avisos abertos na tela de quem deve responder a
//       este aparelho (session/beats), só na memória.
//   isOver(status): a sessão acabou para o jogador? useInSession(): este aparelho está numa, de um dos lados?
//   useSeats(): os jogadores ligados, por personagem.
//   linkOf(secret): o link do convite. renewKey(campaignId, name): outro QR. expelPlayer(campaignId, characterId): tira da campanha.
//   Mestre: startHost(campaignId), endHost(), acceptAsk(id), refuseAsk(id), hostCode(fresh), readAnswer(code).
//     showScene(sceneId, fighting): a cena aberta em jogo. showTable(table): a mesa da cena, para todos. takeInbox(id): a mensagem foi tratada.
//     callInitiative(ids): pede a iniciativa a estes e só a eles; o total de quem já rolou fica. setCall(id, value): o de um só (null esquece). surprise(id, on): com Disadvantage, pedindo de novo a quem já rolou.
//     hearAct(from, act, when), hearUnact(from, id): o que um jogador fez, com o combate e a rodada dele, ou desfez. takeAct(item), keepAct(item): tira ou devolve um cartão.
//     hearSave(id): a salvaguarda foi rolada. rollFor(save, total): o mestre a rolou por quem está fora. unrollFor(save): e desfez: ela é pedida de novo.
//     askChecks(ids, { skill, mode }), hearCheck(from, msg), endChecks(ids): os testes que uma janela do mestre pede às fichas.
//     splitTargets(item): um cartão por alvo, para mudar um só.
//     guardAct(item, guard): a defesa que um monstro usou contra ele. tellCasting(calls, cast), endCasting(calls): a magia de um monstro, a quem pode pará-la.
//     ruleAct(item, ruled, auto): o ataque acertou e espera o dano; `auto`, quando foi a CA que decidiu. sayStruck(to, struck): o ataque de um monstro nele. sayResult(to, said, hit, more): o resultado, para o jogador e para a mesa; `hit`, o de um ataque; `more`, o que só ele lê. spreadNews(line): uma notícia da mesa.
//   A conversa, dos dois lados (`side`: 'host' ou 'guest'): sayChat(side, text): manda uma mensagem. sendPicture(side, { src, name }): mostra uma imagem; false se
//     ela não pode ir. clearNews(side): tira da lista as rolagens e as notícias. turnPassed(next): um jogador passou a vez (`host.passed`).
//     showScenery(list): a imagem da cena e as fixadas, aos jogadores; sceneryKey(characterId): onde o jogador as guarda (`guest.scenery`).
//     Por dentro: setScenery(pics); hear(side, line): uma linha na lista daqui, com a hora daqui; hearTalk(side, line): a de outro, com o aviso (store/chatStore); tellTalk(line,
//     from): repassa às fichas; chatKey(side, now), openFeed(side): de quem é a lista, e as linhas guardadas (data/chatRepo); picsOf(side): as últimas imagens.
//   Jogador: joinSession(character, secret), joinByCode(character, code), askAgain(), leaveSession(), publishVitals(characterId, vitals).
//     sayInitiative(characterId, total, changed), endTurn(), sayAnswer(text, more): o que a ficha manda. markSeen(seen): o que ela já acompanhou.
//     sayGift(event), sayUngift(event), watchGifts(state): o que a ficha deu a outros jogadores (engine/gifts), o que desfez, e o fim do que dependia
//       dela (`guest.gifts`, guardado). Por dentro: setGifts(change).
//     sayAct(act, when), sayUnact(id): o que a ficha rolou, no combate e na rodada de então, ou desfez. dropHits(gone), dropStrucks(gone): tiram resultados de ataque já tratados. setAim(aim): os últimos alvos, por jeito ('harm' ou 'heal').
//     startReacting({ id, by }), endReacting(what): o jogador escolhe uma reação a um golpe (`guest.reacting`), e usou ou desistiu.
//     setTodo(todo): o que um cartão pediu à ficha em jogo ('initiative', { concentration: dc }, 'reaction' ou { damage: evento }), ou null.
//     sayCasting(cast): a magia que ele começou a lançar. setReacts(reacts): as reações que a ficha pode usar agora (`guest.reacts`, engine/reactionsNow).
//     Dos dois: `castings`, as magias que dá para interromper aqui; dropCasting(side, id) tira uma, e setCastings(side, change), por dentro, muda a lista.
//     setAsk(id, patch): um pedido do mestre à ficha (engine/sessionAsk): `go`, `back` e `done` dizem em que pé está; sem `patch`, some.
//     sawPicture(): o jogador já viu a imagem.
//   Do mestre também: showFaces(faces): os retratos da mesa. showPicture(src): uma imagem na tela de todos (session/picture).
//   shareRoll(event, { gone, characterId }): uma rolagem para a mesa, do mestre (sem `characterId`) ou da ficha; spreadRoll(roll, from): por dentro, a todos.
//   Os dois: sendAsks(sent), takeBackAsks(sent): o que o histórico da cena manda à ficha dos jogadores, e o que desfaz.
//   tellWatch({ id, to, by, ms, end }): conta a quem espera que um aviso está aberto aqui, ou como acabou; `to` é o jogador (do mestre), `by`,
//     o nome de quem agiu. noteWatch(side, w): por dentro, a notícia de um aviso do outro lado, com o prazo dela.
//   resumeSession({ asHost }): retoma o que estava aberto antes de a página recarregar. rejoin(secret): volta à sessão deste convite,
//     se este aparelho já foi aceito nela; devolve o personagem, ou null.
//   linkFacts(id): { kind, rtt }, por onde passa a ligação: a do jogador `id`, no lado do mestre, ou a desta ficha sem ele.
//   linkNearby(): um endereço da rede desta sessão, para o pedido da permissão.
//   Por dentro: read(), write(part, value): o que fica no aparelho. keepHost(patch), keepGuest(patch): mudam só uma parte dele.
//     setHost(patch), setGuest(patch): o que as telas veem. tellTable(): manda a mesa. setCalls(calls, more): os pedidos de iniciativa.
//     keepSeats(seats): quem está na mesa, guardado. withFight(msg): a mensagem com o combate de agora. setSaves(change), setHits(change), setStrucks(change).
//     clearOld(): na ficha, o que era de um combate que acabou sai, com uma linha para os dois lados. sheetChanged(): o personagem mudou de nome, de nível
//     ou de retrato, ou foi apagado. welcomeBack(id): avisa o mestre de quem voltou, já com os PV de agora.
//     newsId(id, to): o nome da notícia de um pedido. setActs(change): o que os jogadores fizeram. setAsks(change): os pedidos do mestre. hearAsk(msg): o que ele mandou. holdTab(steal), standDown(), freeTab(): uma aba só conduz a sessão.
//     answerTabs(on), askTabs(), takeTab(asHost), resume(opts): qual das abas é a dela.
//     openHost(saved), openGuest(character, saved): abrem um lado. resumeGuest(saved): o do jogador, de novo.
//     matesNow(), tellMates(): os jogadores ligados, e a notícia de quem são às fichas. relayGift(from, msg): o que um jogador deu a outro. hearSaid(from, msg): na `inbox`.
//     seatPlayer(campaignId, hello): o jogador aceito no grupo. keepFace(campaignId, hello, img): o retrato dele, junto. campaignNow(id): a campanha.
//
// DECISÕES E ARMADILHAS
//   - O que um jogador dá a outro passa pelo aparelho do mestre sem esperar por ele: vira um pedido na ficha de quem recebe, com aviso e Undo.
//   - A iniciativa rolada sem ninguém pedir não responde ao pedido que vem depois (`asked` novo), e a de uma cena não passa para outra.
//   - Quando o aparelho troca de rede (`network`), a ficha confere a ligação já, em vez de esperar o silêncio. O aviso do navegador também
//     vem quando só a velocidade muda: por isso o tipo é comparado.
//   - Tudo o que é jogo sai por afterDice (session/curtain): com um dado na tela, espera ele parar, e ninguém sabe antes de quem rolou.
//    A rolagem de um jogador que o mestre só repassa não espera o dado do mestre.
//   - Os sinais dos jogadores ficam só na memória: do jogador a campanha guarda o nome, o nível, qual personagem é e a miniatura do retrato.
//   - Nada some calado: o que é de um combate leva o id dele. Entregue depois, a ação do jogador vira um cartão atrasado, a iniciativa e o
//     fim da vez não valem (a mesa já andou), e uma salvaguarda que ninguém rolou sai da ficha com um aviso nos dois lados.
//   - Quem entrou hoje e os últimos sinais dele ficam no aparelho do mestre até o End session: depois de recarregar, dá para mandar a quem está fora.
//   - Depois de a ligação voltar, a mesa chega antes do que esperava na caixa; só com ela (`heard`) se sabe o que é velho.
//   - A rolagem para a mesa é do instante: sem ligação ela nem entra na caixa, e quem está fora não a recebe depois.
//   - A sessão é da campanha: trocar de aventura no meio da noite não derruba ninguém. Na mensagem e no lado do jogador, o
//     nome dela segue no campo `adventure`, que os aparelhos com a versão anterior leem.
//   - A sessão guardada vale 12 h depois da última coisa gravada. A chave e os passes não: são da campanha (campaignKeys).
//   - Fechar a página sem encerrar avisa a sala (`pagehide`), para a ficha dos jogadores não oferecer uma sessão que não existe.
//   - A cena que a mesa acompanha é a aberta em jogo; espiar outra durante um combate não a troca.
//   - O que o jogador manda espera em `inbox`, guardado: chega com o mestre em qualquer página, e só a cena sabe tratar.
//   - Duas abas com a mesma sessão responderiam ao mesmo pedido: a trava do navegador (Web Locks) deixa uma só. O que a pessoa pede com
//     um toque toma a trava, e a outra aba para calada: ler o QR de novo abre outra aba, com a antiga parada no fundo.
//   - A sessão é da aba à vista. Uma aba esquecida no fundo recarrega sozinha quando sai versão nova, e ficava com a trava:
//     a ficha que a pessoa abria seguia fora da mesa, sem aviso. Aba escondida não retoma nada, e a que aparece pergunta às outras.
//     A do mestre não muda por isso: a mesa inteira cairia por instantes só porque ele consultou algo em outra aba.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import { helloOf, matchPlayer } from '../engine/session';
import { askText, newAsk } from '../engine/sessionAsk';
import { addRoll, askNews, joinFeeds, rollOf, strikeNews, tableNews } from '../engine/sessionFeed';
import { isTalk, readSay } from '../engine/chat';
import { getChat, saveChat } from '../data/chatRepo';
import { talkCame } from './chatStore';
import { hashOf, lightPicture } from '../session/picture';
import { showImageViewer } from './imageViewerStore';
import { notify } from '../components/common/notify';
import useSettingsStore from './settingsStore';
import { mergeAct, splitAct, unact } from '../engine/sessionAct';
import { endAsk, endId, giftSent, liveGift } from '../engine/gifts';
import { matesOf, tableFor, yourMove } from '../engine/sessionTable';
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
const LOCK_MS = 1000;
const TABS = 'flyby-tabs';
const ANSWER_MS = 600;
const NO_TABLE = { fight: null, round: 1, turn: null, rows: [], init: {} };

const useSessionStore = create(() => ({ host: null, guest: null, inviting: 0 }));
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
let doorbell = null;
let lastOpts = null;
let resuming = Promise.resolve();
let table = NO_TABLE;
let hostKept = null;
let guestKept = null;
let heard = false;
let matesSaid = '';
let visits = 0;
const BACK_MS = 2500;
const NEWS_MS = 60_000;
const LAST_PICS = 8;
const loose = new Map();
let dressed = 0;
const AWAY_MS = 10_000;
const SETTLE_MS = 1500;
const ROLLED = ['save', 'check'];

/** Muda o que as telas veem de um lado, se ele ainda está aberto. */
const setHost = (patch) => useSessionStore.setState((s) => (s.host ? { host: { ...s.host, ...patch } } : s));
const setGuest = (patch) => useSessionStore.setState((s) => (s.guest ? { guest: { ...s.guest, ...patch } } : s));

/** Uma linha na lista da mesa deste aparelho, com a hora daqui. */
function hear(side, line) {
  const now = useSessionStore.getState()[side];
  if (now) (side === 'host' ? setHost : setGuest)({ feed: addRoll(now.feed, { at: Date.now(), ...line }) });
}

/** Uma mensagem ou imagem de outro: a linha e, se o chat está fechado, o aviso. */
function hearTalk(side, line) {
  const now = useSessionStore.getState()[side];
  if (!now || now.feed.some((r) => r.id === line.id)) return;
  hear(side, line);
  if (line.at && Date.now() - line.at > NEWS_MS) return;
  talkCame({ key: chatKey(side, now), host: side === 'host', line });
}

/** De quem é a lista: a campanha, para o mestre; o personagem, para quem joga. */
const chatKey = (side, now) => (side === 'host' ? now?.campaignId : now?.characterId);

/** Junta as linhas guardadas às que já chegaram; só então a lista passa a ser gravada. */
async function openFeed(side) {
  const key = chatKey(side, useSessionStore.getState()[side]);
  const old = await getChat(key).catch(() => []);
  const now = useSessionStore.getState()[side];
  if (side === 'guest') {
    const scenery = await getChat(sceneryKey(key)).catch(() => []);
    if (useSessionStore.getState().guest?.characterId === key && !useSessionStore.getState().guest.scenery) setGuest({ scenery });
  }
  if (chatKey(side, now) === key) (side === 'host' ? setHost : setGuest)({ feed: joinFeeds(now.feed, old), kept: true });
}

useSessionStore.subscribe((s, before) => {
  for (const side of ['host', 'guest']) if (s[side]?.kept && s[side].feed !== before[side]?.feed) saveChat(chatKey(side, s[side]), s[side].feed).catch(() => {});
});

/** As imagens da conversa que este aparelho tem. */
const picsOf = (side) => (useSessionStore.getState()[side]?.feed ?? []).filter((r) => r.pic).slice(0, LAST_PICS).map(({ id, pic, who, name, from, mine, at }) => ({ id, src: pic, who, name, from, mine, at }));

export const sceneryKey = (characterId) => `${characterId}|scenery`;

/** O cenário que o mestre deixou à mão, com o que já se tinha das imagens dele. */
function setScenery(pics) {
  const { characterId, scenery } = useSessionStore.getState().guest;
  const src = new Map([...(scenery ?? []).map((p) => [p.id, p.pic]), ...loose]);
  const next = pics.map((p) => ({ ...p, pic: src.get(p.id) })).filter((p) => p.pic);
  const now = next.find((p) => p.now);
  loose.clear();
  setGuest({ scenery: next });
  saveChat(sceneryKey(characterId), next).catch(() => {});
  if (now && now.id !== (scenery ?? []).find((p) => p.now)?.id) notify('The scene has a new picture', { icon: 'scenery', onTap: () => showImageViewer([{ src: now.pic, alt: 'The scene' }]) });
}

/** Leva aos jogadores a imagem da cena e as fixadas ({ src, now, pinned }). */
export async function showScenery(list) {
  const turn = (dressed += 1);
  const pics = await Promise.all(list.map(async (p) => ({ ...p, id: `s${hashOf(p.src)}`, src: await lightPicture(p.src) })));
  if (turn === dressed) host?.dress(pics.filter((p) => p.src));
}

/** Manda uma mensagem à mesa. */
export function sayChat(side, text) {
  const line = readSay({ id: newSecret(), who: side === 'host' ? 'The DM' : '', say: text });
  if (!line) return;
  hear(side, { ...line, mine: true });
  if (side === 'host') tellTalk(line);
  else guest?.say({ t: 'say', line });
}

/** Um jogador passou a vez: a tela do mestre mostra de quem ela é agora. */
export const turnPassed = (next) => setHost({ passed: { id: newSecret(), next } });

/** Tira da lista as rolagens e as notícias; a conversa fica. */
export const clearNews = (side) => (side === 'host' ? setHost : setGuest)({ feed: (useSessionStore.getState()[side]?.feed ?? []).filter(isTalk) });

/** Repassa uma mensagem às fichas, menos à de quem escreveu. */
function tellTalk(line, from = null) {
  for (const id of Object.keys(useSessionStore.getState().host?.seats ?? {})) if (id !== from) host.say(id, { t: 'say', line });
}

/** Mostra uma imagem à mesa inteira; false se ela não pode ir. */
export async function sendPicture(side, { src, name = '' }) {
  const light = await lightPicture(src);
  const pic = { id: newSecret(), src: light, name };
  const now = useSessionStore.getState()[side];
  if (!light || !now) return false;
  if (side === 'host' && !host.show({ ...pic, who: 'The DM' })) return false;
  if (side === 'guest') guest.show(pic);
  hear(side, { id: pic.id, pic: light, name, who: side === 'host' ? 'The DM' : '', mine: true });
  return true;
}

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

/** Enquanto conduz a sessão, esta aba responde às outras se está à vista. */
function answerTabs(on) {
  doorbell?.close();
  doorbell = null;
  if (!on || !globalThis.document || !globalThis.BroadcastChannel) return;
  const bell = new BroadcastChannel(TABS);
  bell.onmessage = ({ data }) => { if (data === 'who') bell.postMessage(document.visibilityState); };
  doorbell = bell;
}

/** A aba que conduz a sessão está 'visible' ou 'hidden'? null: parada, ela nem responde. */
function askTabs() {
  if (!globalThis.BroadcastChannel) return Promise.resolve('visible');
  return new Promise((resolve) => {
    const bell = new BroadcastChannel(TABS);
    const done = (answer) => {
      bell.close();
      resolve(answer);
    };
    bell.onmessage = ({ data }) => { if (data !== 'who') done(data); };
    setTimeout(done, ANSWER_MS, null);
    bell.postMessage('who');
  });
}

/** Outra aba assumiu: esta larga a sessão calada, e a pede de volta se é a que a pessoa está vendo. */
function standDown() {
  answerTabs(false);
  letGo = null;
  host?.stop();
  guest?.stop();
  host = null;
  guest = null;
  useSessionStore.setState({ host: null, guest: null });
  if (lastOpts && globalThis.document?.visibilityState === 'visible') resumeSession(lastOpts);
}

/** Uma aba só conduz a sessão: true se é esta. Com `steal`, toma-a da outra. */
async function holdTab(steal = false) {
  if (letGo || !navigator.locks) return true;
  return new Promise((resolve) => {
    let mine = false;
    navigator.locks.request('flyby-session', steal ? { steal } : { signal: AbortSignal.timeout(LOCK_MS) }, () => {
      mine = true;
      answerTabs(true);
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
  answerTabs(false);
  letGo?.();
  letGo = null;
}

/** O jogador aceito entra no grupo da campanha, ou é reconhecido nele. */
async function seatPlayer(campaignId, hello, before = null) {
  const campaign = await campaignNow(campaignId);
  if (!campaign) return;
  const known = matchPlayer(campaign.party, hello);
  const name = known && known.name === before?.name ? hello.name : known?.name;
  if (known && known.characterId === hello.id && known.level === hello.level && known.name === name) return;
  const party = known
    ? campaign.party.map((p) => (p === known ? { ...p, name, level: hello.level, characterId: hello.id } : p))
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

/** Os jogadores ligados agora, com quem uma ficha pode agir. */
function matesNow() {
  const now = useSessionStore.getState().host;
  return now ? matesOf(useAdventureStore.getState().getCampaign(now.campaignId)?.party, now.seats) : [];
}

/** Manda a mesa a todos os jogadores. */
const tellTable = () => afterDice(() => {
  const mates = matesNow();
  host?.table((id) => {
    const { calls = {}, called, surprised } = useSessionStore.getState().host ?? {};
    return tableFor(table, id, calls[id] === 'asked' ? called ?? 'now' : null, mates, !!surprised?.includes(id), Number.isFinite(calls[id]) ? calls[id] : null);
  });
});

/** Conta às fichas quem está ligado, quando isso muda. ATENÇÃO: antes de a cena ser lida, a mesa vazia encerraria o combate nas fichas. */
function tellMates() {
  const now = useSessionStore.getState().host;
  if (!now || (now.scene && !now.stage)) return;
  const party = useAdventureStore.getState().getCampaign(now.campaignId)?.party ?? [];
  const mates = matesNow();
  const faces = Object.fromEntries(party.filter((p) => p.img && mates.some((m) => m.who === p.characterId)).map((p) => [`p:${p.id}`, p.img]));
  const said = JSON.stringify([mates, Object.values(faces).map((src) => src.length)]);
  if (said === matesSaid) return;
  matesSaid = said;
  showFaces(faces);
  tellTable();
}

/** O que um jogador deu a outros, ou tirou: vai direto às fichas deles, com a cena aberta ou não. */
function relayGift(from, msg) {
  const now = useSessionStore.getState().host;
  const to = matesNow().filter((m) => m.who !== from && msg.to.includes(m.key));
  const who = now.seats[from]?.hello?.name ?? 'Someone';
  const asks = msg.t === 'ungift' ? msg.of.map((id) => ({ id })) : msg.asks;
  const sent = giftSent({ to: to.map((m) => m.who), asks, from: who });
  if (msg.t === 'ungift') takeBackAsks(sent);
  else sendAsks(sent);
  if (!now.scene || !to.length || asks.every((a) => a.what === 'end')) return;
  hearSaid(from, { t: 'answer', text: `${msg.t === 'ungift' ? 'took back' : 'gave'} ${msg.name || 'something'} ${msg.t === 'ungift' ? 'from' : 'to'} ${to.map((m) => m.name).join(', ')}`, ask: null, total: null });
}

/** Uma mensagem que espera a cena. */
function hearSaid(from, msg) {
  const list = [...useSessionStore.getState().host.inbox, { id: newSecret(), from, msg }];
  setHost({ inbox: list });
  keepHost({ inbox: list });
}

/** Uma mensagem com o combate de agora. */
const withFight = (msg) => ({ ...msg, fight: table.fight });

/** Guarda quem está na mesa, para seguir nela depois de recarregar. */
function keepSeats(seats) {
  const sat = Object.fromEntries(Object.entries(seats).filter(([, s]) => s.hello).map(([id, { hello, vitals, seen }]) => [id, { hello, vitals, seen }]));
  if (JSON.stringify(sat) !== JSON.stringify(hostKept?.sat)) keepHost({ sat });
}

/** Avisa que um jogador voltou, depois de a ficha dele tomar o que esperava. */
function welcomeBack(id) {
  setTimeout(() => {
    const seat = useSessionStore.getState().host?.seats[id];
    if (seat?.state === 'connected') notify(`${seat.hello.name} is back${seat.vitals ? `, ${seat.vitals.hp}/${seat.vitals.max} HP` : ''}`);
  }, SETTLE_MS);
}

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

globalThis.addEventListener?.('online', () => guest?.rush());
let network = globalThis.navigator?.connection?.type;
globalThis.navigator?.connection?.addEventListener?.('change', () => {
  const next = navigator.connection.type;
  if (next === network || next === 'none') return;
  network = next;
  guest?.rush();
});

useSessionStore.subscribe((s, before) => { if (s.inviting !== before.inviting) host?.expect(s.inviting > 0); });

globalThis.addEventListener?.('pagehide', () => host?.away());
globalThis.addEventListener?.('pageshow', (e) => { if (e.persisted) host?.here(); });

/** Abre a sessão do mestre. */
async function openHost({ campaignId, trays = {}, came = [], sat = {}, scene = null, calls = {}, called = null, inbox = [], acts = [], saves = [], ...before }) {
  const base = mailboxBase();
  const { secret, passes } = openDoor(campaignId, before);
  let here = came;
  const h = createHost({
    relay: () => useSettingsStore.getState().relay,
    secret,
    base,
    passes,
    trays,
    came,
    sat,
    campaign: campaignId,
    adventure: () => useAdventureStore.getState().getCampaign(campaignId)?.name || 'Untitled campaign',
    onChange: () => {
      if (host !== h) return;
      const view = h.view();
      const gone = Object.values(view.seats).filter((s) => s.state === 'lost').map((s) => s.hello.name);
      useSessionStore.setState((s) => ({ host: { ...s.host, ...view, watches: (s.host.watches ?? []).filter((w) => !gone.includes(w.who)) } }));
      keepSeats(view.seats);
      tellMates();
    },
    onSeat: (hello, was) => { seatPlayer(campaignId, hello, was).then(tellMates); },
    onBack: (id) => host === h && welcomeBack(id),
    onFace: (hello, src) => { keepFace(campaignId, hello, src).then(tellMates); },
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
    pics: () => (host === h ? picsOf('host') : []),
    onPicture: (from, { id, src, name, ago }) => {
      if (host !== h || useSessionStore.getState().host.feed.some((r) => r.id === id)) return;
      const who = h.view().seats[from]?.hello?.name ?? '';
      h.show({ id, src, name, who }, from);
      hearTalk('host', { id, pic: src, name, who, from, ...(ago ? { at: Date.now() - ago } : {}) });
    },
    onPasses: (next) => host === h && keepPasses(campaignId, next),
    onTrays: (next) => host === h && keepHost({ trays: next }),
    onSay: (from, msg) => {
      if (msg.t === 'roll') {
        const { hush = false, ...roll } = msg.roll;
        const who = h.view().seats[from]?.hello?.name ?? '';
        if (hush || (roll.death && useSettingsStore.getState().secretDeath)) hear('host', { scene: useSessionStore.getState().host?.scene?.id ?? null, ...roll, who });
        else spreadRoll({ ...roll, who }, from);
        return;
      }
      if (msg.t === 'say') {
        const line = { ...msg.line, who: h.view().seats[from]?.hello?.name ?? '' };
        tellTalk(line, from);
        hearTalk('host', line);
        return;
      }
      if (msg.t === 'casting') {
        if (msg.fight && msg.fight === table.fight) setCastings('host', (list) => [...list, { ...msg.cast, from }]);
        return;
      }
      if (msg.t === 'gift' || msg.t === 'ungift') relayGift(from, msg);
      else hearSaid(from, msg);
    },
  });
  host = h;
  matesSaid = '';
  table = NO_TABLE;
  hostKept = { campaignId, came, trays, sat, scene, calls, called, inbox, acts, saves };
  write('host', hostKept);
  useSessionStore.setState({ host: { campaignId, link: base ? linkOf(secret) : null, scene, stage: null, calls, called, inbox, acts, saves, checks: {}, feed: [], watches: [], ...h.view() } });
  openFeed('host');
  h.expect(useSessionStore.getState().inviting > 0);
  await h.open();
}

/** A cena aberta em jogo: a mesa passa a acompanhá-la, menos ao espiar outra no meio de um combate. */
export function showScene(sceneId, fighting) {
  const now = useSessionStore.getState().host;
  if (!now || (now.scene && now.scene.id !== sceneId && table.fight && !fighting)) return;
  const scene = { id: sceneId, at: Date.now() };
  const next = now.scene && now.scene.id !== sceneId ? { scene, calls: {} } : { scene };
  setHost(next);
  keepHost(next);
}

/** A mesa da cena, para todos os jogadores. */
export function showTable(next) {
  table = next;
  const now = useSessionStore.getState().host;
  const over = (x) => x.fight != null && x.fight !== next.fight;
  if (now?.acts.some((a) => a.act.ruled && over(a))) setActs((acts) => acts.filter((a) => !a.act.ruled || !over(a)));
  if (now?.saves.some(over)) setSaves((saves) => saves.filter((s) => !over(s)));
  setHost({ stage: { fight: next.fight, round: next.round } });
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

/** Um jogador fez algo, neste combate ou no de quando ele fez. */
export const hearAct = (from, act, { fight = table.fight, round = table.round } = {}) => setActs((acts) => mergeAct(acts, { from, act, fight, round }));

/** Troca a lista das salvaguardas pedidas que ninguém rolou. */
function setSaves(change) {
  const saves = change(useSessionStore.getState().host?.saves ?? []);
  setHost({ saves });
  keepHost({ saves });
}

/** Uma salvaguarda pedida foi rolada. */
export const hearSave = (id) => id && useSessionStore.getState().host?.saves.some((s) => s.ask.id === id) && setSaves((saves) => saves.filter((s) => s.ask.id !== id));

/** O mestre rolou a salvaguarda de quem está fora: a ficha dele toma o resultado na volta. */
export function rollFor({ to, ask }, total) {
  const same = (s) => s.to === to && (s.ask.id === ask.id || (s.ask.ability === ask.ability && s.ask.dc === ask.dc && s.ask.from === ask.from));
  const { id } = (useSessionStore.getState().host?.saves.find(same) ?? { ask }).ask;
  hearSave(id);
  afterDice(() => host?.say(to, { t: 'rolled', id, total }));
}

/** O mestre desfez essa rolagem: o que ela fez sai da ficha, e a salvaguarda é pedida de novo. */
export function unrollFor({ to, ask }) {
  const { id, what, ...fields } = ask;
  takeBackAsks([{ to, ask: { id } }]);
  sendAsks([{ to, ask: newAsk(what, fields) }]);
}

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
export const ruleAct = (item, ruled, auto = false) => setActs((acts) => acts.map((a) => (a.act.id === item.act.id ? { ...a, act: { ...a.act, ruled, auto } } : a)));

/** Um cartão por alvo, para o mestre mudar um só. */
export const splitTargets = (item) => setActs((acts) => acts.flatMap((a) => (a.act.id === item.act.id ? splitAct(a.act).map((act) => ({ ...a, act })) : [a])));

/** A defesa que um monstro usou contra este ataque: { chave: quanto soma à CA }. */
export const guardAct = (item, guard) => setActs((acts) => acts.map((a) => (a.act.id === item.act.id ? { ...a, act: { ...a.act, guard } } : a)));

/** O resultado, para o jogador. */
/** Uma notícia da mesa ({ id, who, text }), para o mestre e todos os jogadores; as escritas pela mesa saem no próprio aparelho (tableNews). */
export const spreadNews = (line) => line?.text && spreadRoll(line);
export const sayStruck = (to, struck) => afterDice(() => host?.say(to, withFight({ t: 'struck', struck })));
export function sayResult(to, said, hit = null, more = '') {
  if (!said) return;
  const who = useSessionStore.getState().host?.seats[to]?.hello?.name ?? '';
  const struck = hit && strikeNews({ name: who, attack: hit.name, targets: hit.targets.map((t) => t.name), outcome: hit.outcome });
  spreadNews({ id: `${hit?.id ?? newSecret()}|result`, ...(struck ?? { who, text: `used ${said}` }) });
  afterDice(() => host?.say(to, withFight({ t: 'result', text: more ? `${said}. ${more}` : said, ...(hit ? { hit } : {}) })));
}

/** Muda os pedidos de iniciativa e avisa quem mudou. */
function setCalls(calls) {
  const first = !Object.keys(useSessionStore.getState().host?.calls ?? {}).length;
  const next = first ? { calls, called: newSecret() } : { calls };
  setHost(next);
  keepHost(next);
  tellTable();
}

/** Pede a iniciativa a estes personagens e só a eles; o total de quem já rolou fica. */
export function callInitiative(ids) {
  const calls = useSessionStore.getState().host?.calls;
  if (!ids.length) setHost({ surprised: [] });
  if (calls) setCalls(Object.fromEntries(ids.map((id) => [id, Number.isFinite(calls[id]) ? calls[id] : 'asked'])));
}

/** A iniciativa de um personagem: 'asked' pede, um número é o que ele rolou, e null esquece. */
export function setCall(id, value) {
  const calls = { ...useSessionStore.getState().host?.calls };
  if (value == null) {
    delete calls[id];
    setHost({ surprised: (useSessionStore.getState().host?.surprised ?? []).filter((x) => x !== id) });
  }
  else calls[id] = value;
  setCalls(calls);
}

/** Este jogador foi pego de surpresa, ou não: ele rola (ou rola de novo) assim. */
export function surprise(id, on) {
  const now = useSessionStore.getState().host;
  if (!now) return;
  setHost({ surprised: [...(now.surprised ?? []).filter((x) => x !== id), ...(on ? [id] : [])] });
  setCall(id, 'asked');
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
export const hostCode = (fresh) => host.showCode(fresh);
export const readAnswer = (code) => host.readAnswer(code);

/** Abre o lado do jogador para um personagem. */
function openGuest(character, { secret, pass, knock = false, adventure = '', tray = null, seen = null, asks = [], hits = [], strucks = [], gifts = [], talks = false, table: last = null }) {
  guest?.leave();
  const hello = helloOf(character);
  const g = createGuest({
    relay: () => useSettingsStore.getState().relay,
    secret,
    base: mailboxBase(),
    pass,
    knock,
    tray,
    hello,
    onTable: (next) => {
      if (guest !== g) return;
      heard = true;
      const now = useSessionStore.getState().guest;
      const feed = tableNews(now?.table, next).reduce((all, line) => addRoll(all, { at: Date.now(), ...line }), now?.feed ?? []);
      setGuest({ table: next, feed, ...(next.call && next.asked === now?.table?.asked ? {} : { answered: false }), ...(yourMove(next) && next.turn === now?.table?.turn ? {} : { ending: false }) });
      keepGuest({ table: next });
      clearOld();
    },
    onSay: (msg) => guest === g && hearAsk(msg),
    onTray: (box) => guest === g && keepGuest({ tray: box }),
    onWatch: (msg) => guest === g && noteWatch('guest', msg),
    onFace: (key, src) => guest === g && useSessionStore.setState((s) => (s.guest ? { guest: { ...s.guest, faces: { ...s.guest.faces, [key]: src } } } : s)),
    pics: () => (guest === g ? [...picsOf('guest'), ...(useSessionStore.getState().guest?.scenery ?? [])] : []),
    onScenery: (pics) => guest === g && setScenery(pics),
    onPicture: ({ id, src, name, who, ago, quiet }) => {
      if (quiet) loose.set(id, src);
      else if (guest === g) hearTalk('guest', { id, pic: src, name, who: who || 'The DM', ...(ago ? { at: Date.now() - ago } : {}) });
    },
    onChange: () => {
      if (guest !== g) return;
      const view = g.view();
      const over = isOver(view.status);
      const was = useSessionStore.getState().guest?.status;
      if (view.status === 'on' && was !== 'on') {
        heard = false;
        setGuest({ back: was === 'lost' ? Date.now() : null });
      }
      if (view.status !== 'on' && was === 'on') setGuest({ watches: [] });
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
      setGuest({ adventure: w.adventure, talks: w.chat });
      if (w.secret && w.pass) saveCard(hello.id, { secret: w.secret, pass: w.pass, name: w.adventure, campaign: w.campaign }, guestKept.secret);
      keepGuest({ secret: w.secret, pass: w.pass, adventure: w.adventure, talks: w.chat, welcomed: true });
    },
  });
  guest = g;
  smallFace(character.meta?.portrait).then((src) => guest === g && src && g.setFace(src));
  heard = false;
  guestKept = { characterId: hello.id, secret, pass, adventure, tray, seen, asks, hits, strucks, gifts, talks, table: last, welcomed: !!pass && !knock };
  useSessionStore.setState({ guest: { characterId: hello.id, adventure, table: last, seen, asks, talks, since: Date.now(), feed: [], watches: [], faces: {}, hits, strucks, gifts, back: null, visit: (visits += 1), ...g.view() } });
  openFeed('guest');
  return g;
}

/** O personagem em jogo mudou de nome, de nível ou de retrato, ou foi apagado. */
function sheetChanged({ characters, loaded }, before) {
  const id = guest && useSessionStore.getState().guest?.characterId;
  if (!id || !loaded || characters === before.characters) return;
  const now = characters.find((c) => c.id === id);
  const was = before.characters.find((c) => c.id === id);
  if (!now) {
    if (was) leaveSession();
    return;
  }
  if (now === was) return;
  const hello = helloOf(now);
  if (!was || JSON.stringify(hello) !== JSON.stringify(helloOf(was))) guest.setHello(hello);
  const face = now.meta?.portrait;
  const g = guest;
  if (face !== was?.meta?.portrait) smallFace(face).then((src) => guest === g && g.setFace(src ?? null));
}
useCharacterStore.subscribe(sheetChanged);

/** Pede para entrar com um personagem; se ele já é da campanha, entra sem novo aceite. */
export async function joinSession(character, secret) {
  await holdTab(true);
  const card = cardOf(character.id, secret);
  openGuest(character, { secret, pass: card?.pass ?? null, adventure: card?.name, knock: true }).ask();
}

/** Entra pelos dois códigos, com o que esperava na caixa se ele já estava na mesa; devolve o código da resposta. */
export async function joinByCode(character, code) {
  await holdTab(true);
  const kept = guestKept ?? read().guest;
  return openGuest(character, { ...(kept?.characterId === character.id ? kept : {}), secret: null, pass: null }).enterByCode(code);
}

export const askAgain = () => guest?.ask();
export const linkNearby = () => guest?.gateway();
export const linkFacts = (id = null) => (id ? host?.facts()[id] : guest?.facts()) ?? null;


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
export function sayInitiative(characterId, total, changed = false) {
  if (!guest || useSessionStore.getState().guest?.characterId !== characterId) return;
  const { table: now } = useSessionStore.getState().guest;
  setGuest({ answered: true });
  afterDice(() => guest?.say({ t: 'initiative', total, ...(changed ? { changed } : {}), fight: now?.fight ?? null, ...(now?.asked ? { asked: now.asked } : {}) }));
}

/** O jogador terminou a vez dele. */
export function endTurn() {
  const now = useSessionStore.getState().guest?.table;
  if (!guest || !yourMove(now)) return;
  setGuest({ ending: true });
  guest.say({ t: 'endTurn', fight: now.fight, round: now.round, turn: now.turn });
}

/** O que um cartão da sessão pediu à ficha em jogo, ou null. */
export const setTodo = (todo) => setGuest({ todo });

/** O jogador abriu as reações por causa de um golpe ({ id, by }): o prazo dele para, dos dois lados. */
export const startReacting = (reacting) => setGuest({ reacting });

/** Ele usou uma (`what`), e o aviso acaba; ou desistiu, e o cartão volta com o tempo inteiro. */
export function endReacting(what = null) {
  const now = useSessionStore.getState().guest?.reacting;
  if (!now) return;
  if (what) {
    tellWatch({ ...now, end: 'reacted', what });
    dropStrucks((s) => s.id === now.id);
    dropCasting('guest', now.id);
  }
  setGuest({ reacting: null });
}

/** Troca a lista de pedidos do mestre a esta ficha. */
function setAsks(change) {
  const asks = change(useSessionStore.getState().guest?.asks ?? []);
  setGuest({ asks });
  keepGuest({ asks });
}

/** Muda um pedido do mestre: `go` (o jogador deixou), `back` (tirar da ficha), `done` (o que ele fez). Sem `patch`, some. */
export function setAsk(id, patch = null) {
  setAsks((asks) => asks.flatMap((a) => (a.id === id ? (patch ? [{ ...a, ...patch }] : []) : patch?.done && a.done && !a.away && !a.back ? [] : [a])));
}

/** O que o jogador fez, ou desfez, para o mestre. */
export function sayAct(act, when = {}) {
  if (act.kind === 'damage') dropHits((h) => (act.after ? h.id === act.after : h.key === act.key));
  afterDice(() => guest?.say({ t: 'act', act, ...when }));
}
export function sayUnact(id) {
  dropHits((h) => h.id === id);
  afterDice(() => guest?.say({ t: 'unact', id }));
}

/** O que esta ficha deu e ainda pode acabar: { id, to, asks, label, conc, round, n, ended }. */
function setGifts(change) {
  const gifts = change(useSessionStore.getState().guest?.gifts ?? []).slice(-30);
  setGuest({ gifts });
  keepGuest({ gifts });
}

/** O que o evento deu a outros jogadores vai às fichas deles. */
export function sayGift({ id, payload: { gift } }) {
  const { to, asks, label, conc = false, round = null, by = id } = gift;
  if (!guest) return;
  afterDice(() => guest?.say({ t: 'gift', to, asks, name: label }));
  if (conc || round != null) setGifts((gifts) => [...gifts.filter((g) => g.id !== id), { id, by, to, asks: asks.length, label, conc, round, n: 0, ended: false }]);
}

/** O evento foi desfeito: o que ele deu sai das fichas. */
export function sayUngift({ id, payload: { gift } }) {
  afterDice(() => guest?.say({ t: 'ungift', to: gift.to, of: gift.asks.map((a) => a.id), name: gift.label }));
  setGifts((gifts) => gifts.filter((g) => g.id !== id));
}

/** A concentração acabou, ou a vez de quem deu voltou: o que foi dado acaba também; e volta, se isso foi desfeito. */
export function watchGifts(state) {
  for (const g of useSessionStore.getState().guest?.gifts ?? []) {
    const live = liveGift(g, state);
    if (live !== g.ended) continue;
    const n = live ? g.n : g.n + 1;
    setGifts((gifts) => gifts.map((x) => (x.id === g.id ? { ...x, n, ended: !live } : x)));
    afterDice(() => guest?.say(live ? { t: 'ungift', to: g.to, of: [endId(g.id, n)], name: g.label } : { t: 'gift', to: g.to, asks: [endAsk(g, n)], name: g.label }));
  }
}

/** Muda os resultados de ataque à espera, e os ataques que ele sofreu. */
function setHits(change) {
  const hits = change(useSessionStore.getState().guest?.hits ?? []);
  setGuest({ hits });
  keepGuest({ hits });
}
function setStrucks(change) {
  const strucks = change(useSessionStore.getState().guest?.strucks ?? []);
  setGuest({ strucks });
  keepGuest({ strucks });
}

/** Tira os resultados de ataque que `gone` aponta: o dano já saiu, ou não vai sair. */
export function dropHits(gone) {
  if (useSessionStore.getState().guest?.hits.some(gone)) setHits((hits) => hits.filter((h) => !gone(h)));
}

/** Tira os avisos de ataque que `gone` aponta: vistos, ou o dano deles já chegou. */
export function dropStrucks(gone) {
  if (useSessionStore.getState().guest?.strucks.some(gone)) setStrucks((strucks) => strucks.filter((s) => !gone(s)));
}

/** As magias que alguém está lançando e que dá para interromper aqui: na mesa do mestre, as dos jogadores; na ficha, as dos monstros. */
function setCastings(side, change) {
  (side === 'host' ? setHost : setGuest)({ castings: change(useSessionStore.getState()[side]?.castings ?? []) });
}
export const dropCasting = (side, id) => setCastings(side, (list) => list.filter((c) => c.id !== id));

/** O jogador começou a lançar uma magia: o mestre pode ter quem a interrompa. */
export const sayCasting = (cast) => afterDice(() => guest?.say({ t: 'casting', cast, fight: useSessionStore.getState().guest?.table?.fight ?? null }));

/** Um monstro começou a lançar uma: a estes jogadores, que podem interromper. */
export const tellCasting = (ids, cast) => ids.forEach(({ to, id }) => host?.say(to, withFight({ t: 'casting', cast: { ...cast, id } })));

/** O mestre seguiu em frente: o cartão deles sai. */
export const endCasting = (ids) => ids.forEach(({ to, id }) => host?.say(to, withFight({ t: 'casting', cast: { id }, over: true })));

/** As reações que a ficha pode usar agora (engine/reactionsNow). */
export const setReacts = (reacts) => setGuest({ reacts });

/** O que é de um combate que acabou sai da ficha, com a mesa de agora já conhecida. */
function clearOld() {
  const now = useSessionStore.getState().guest;
  if (!now || !heard) return;
  const old = (x) => x.fight != null && x.fight !== (now.table?.fight ?? null);
  for (const h of now.hits.filter(old)) if (now.back) setGuest({ said: { text: `Your ${h.name} ${h.outcome === 'miss' ? 'missed' : 'hit'}. That fight is over` } });
  dropHits(old);
  dropStrucks(old);
  for (const a of now.asks.filter((x) => x.ask && !x.done && !x.back && ROLLED.includes(x.ask.what) && old(x))) {
    setAsks((asks) => asks.filter((x) => x.id !== a.id));
    notify(`${askText(a.ask)}: no need to roll, that fight is over`);
    sayAnswer(`${askText(a.ask)}, not rolled: the fight was over`, { ask: a.id });
  }
}

/** Os últimos alvos escolhidos, por jeito ('harm' ou 'heal'). */
export const setAim = (aim) => useSessionStore.setState((s) => (s.guest ? { guest: { ...s.guest, aim: { ...s.guest.aim, ...aim } } } : s));

/** Uma linha do jogador para o histórico da cena do mestre. */
export const sayAnswer = (text, more = {}) => afterDice(() => guest?.say({ t: 'answer', text, ...more }));

/** O que o mestre mandou: um pedido novo, ou tirar um. */
function hearAsk(msg) {
  const { fight = null } = msg;
  if (msg.t === 'struck') setStrucks((strucks) => [...strucks.filter((s) => s.id !== msg.struck.id), { ...msg.struck, fight }]);
  if (msg.t === 'casting' && msg.fight === (useSessionStore.getState().guest.table?.fight ?? null)) setCastings('guest', (list) => [...list.filter((c) => c.id !== msg.cast.id), ...(msg.over ? [] : [msg.cast])]);
  if (msg.t === 'ask') dropStrucks((s) => s.name === msg.ask.from);
  const { back, gap } = useSessionStore.getState().guest;
  const waited = back && gap >= AWAY_MS && Date.now() - back < BACK_MS ? { away: back } : {};
  if (msg.t === 'ask') setAsks((asks) => [...asks.filter((a) => a.id !== msg.ask.id), { id: msg.ask.id, ask: msg.ask, fight, ...waited }]);
  if (msg.t === 'rolled') setAsks((asks) => asks.map((a) => (a.id === msg.id && !a.done ? { ...a, total: msg.total, ...waited } : a)));
  if (msg.t === 'roll') hear('guest', msg.roll);
  if (msg.t === 'say') hearTalk('guest', msg.line);
  if (msg.t === 'result' && msg.hit) setHits((hits) => [...hits.filter((h) => h.id !== msg.hit.id), { ...msg.hit, fight }]);
  if (msg.t === 'result' && !msg.hit) setGuest({ said: { text: msg.text } });
  if (msg.t === 'takeBack') setAsks((asks) => [...asks.filter((a) => a.id !== msg.id), { ...asks.find((a) => a.id === msg.id), id: msg.id, back: 'dm' }]);
  clearOld();
}

/** O nome da notícia de um pedido: o mesmo pedido a dois jogadores são duas notícias. */
const newsId = (id, to) => `${id}|${to.slice(0, 6)}`.slice(0, 64);

/** Manda pedidos às fichas dos jogadores desta sessão. */
export function sendAsks(sent = []) {
  const { host: now } = useSessionStore.getState();
  const saves = sent.filter(({ to, ask }) => ask.what === 'save' && now?.seats[to]);
  if (saves.length) setSaves((list) => [...list.filter((s) => !saves.some((x) => x.ask.id === s.ask.id)), ...saves.map(({ to, ask }) => ({ to, ask, fight: table.fight }))]);
  for (const { to, ask } of sent) {
    afterDice(() => useSessionStore.getState().host?.seats[to] && host.say(to, withFight({ t: 'ask', ask })));
    if (now?.seats[to]) spreadNews({ id: newsId(ask.id, to), who: now.seats[to].hello?.name ?? '', text: askNews(ask), own: true });
  }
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
  hear('host', { scene: now.scene?.id ?? null, ...roll });
  const send = () => {
    for (const [id, seat] of Object.entries(useSessionStore.getState().host?.seats ?? {})) if (id !== from && seat.state === 'connected') host.say(id, { t: 'roll', roll });
  };
  if (from) send();
  else afterDice(send);
}

/** O que este aparelho rolou, ou desfez (`gone`), para a mesa ver, se quem rolou deixa; o teste contra a morte o mestre sempre vê. */
export function shareRoll(event, { gone = false, characterId = null } = {}) {
  const line = rollOf(event);
  const { shareRolls, dmRolls } = useSettingsStore.getState();
  const now = useSessionStore.getState();
  if (!line) return;
  const roll = gone ? { id: line.id, gone } : line;
  if (characterId == null) {
    if (dmRolls || gone) spreadRoll({ ...roll, who: 'The DM', own: true });
  } else if (guest && now.guest?.characterId === characterId && (shareRolls || gone || line.death)) {
    const sent = shareRolls || gone ? roll : { ...roll, hush: true };
    hear('guest', { ...roll, who: 'You', mine: true });
    afterDice(() => guest?.view().status === 'on' && guest.say({ t: 'roll', roll: sent }));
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
export function tellWatch({ id, to = null, by = null, ms = null, end = null, choosing = false, what = null }) {
  const msg = { t: 'watch', id, ms, end, ...(choosing ? { choosing } : {}), ...(what ? { what } : {}) };
  if (to) host?.nudge(to, { ...msg, who: 'the DM' });
  else guest?.nudge({ ...msg, by });
}

/** Volta atrás em pedidos já mandados. */
export function takeBackAsks(sent = []) {
  for (const { to, ask } of sent) {
    hearSave(ask.id);
    const id = newsId(ask.id, to);
    if (useSessionStore.getState().host?.feed.some((r) => r.id === id)) spreadRoll({ id, gone: true });
  }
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

/** A sessão é desta aba? A do mestre só sai de uma aba que não responde; a do jogador, de qualquer uma que não esteja à vista. */
async function takeTab(asHost) {
  if (await holdTab()) return true;
  const other = await askTabs();
  return other === 'visible' || (asHost && other) ? false : holdTab(true);
}

/** Abre os lados que ficaram guardados, se esta é a aba da sessão. */
async function resume({ asHost }) {
  const saved = read();
  if (!(saved.host && asHost) && !saved.guest) return;
  if (host || guest || globalThis.document?.visibilityState === 'hidden' || !(await takeTab(!!saved.host && asHost))) return;
  if (saved.host && asHost && !host) {
    if (await campaignNow(saved.host.campaignId)) await openHost(saved.host);
    else write('host', null);
  }
  if (saved.guest && !guest) await resumeGuest(saved.guest);
  freeTab();
}

/** Retoma a sessão que estava aberta antes de a página recarregar, ou que outra aba tem; um pedido de cada vez. */
export function resumeSession(opts) {
  lastOpts = opts;
  resuming = resuming.catch(() => {}).then(() => resume(opts));
  return resuming;
}
