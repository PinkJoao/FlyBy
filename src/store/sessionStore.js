// =============================================================================
// sessionStore: a sessão conectada deste aparelho, acima das páginas
// =============================================================================
// O QUE FAZ
//   Guarda a sessão que este aparelho abriu (mestre) ou em que entrou (jogador), para ela seguir de uma página a outra, e o que
//   é preciso para retomá-la depois de recarregar. As telas leem daqui; o protocolo está em session/host e session/guest.
//
// FUNÇÕES
//   useSessionStore: { host: { adventureId, link, asks, seats, net }|null, guest: { characterId, adventure, status, unheard, fresh }|null, inviting },
//     com `inviting` enquanto a janela do convite está aberta. useSeats(): os jogadores ligados, por personagem.
//   Mestre: startHost(adventureId), endHost(), acceptAsk(id), refuseAsk(id), hostCode(), readAnswer(code).
//   Jogador: joinSession(character, secret), joinByCode(character, code), askAgain(), leaveSession(), publishVitals(characterId, vitals).
//   resumeSession({ asHost }): retoma o que estava aberto antes de a página recarregar. rejoin(secret): volta à sessão deste convite,
//     se este aparelho já foi aceito nela; devolve o personagem, ou null.
//   linkNearby(): um endereço da rede desta sessão, para o pedido da permissão.
//   Por dentro: read(), write(part, value): o que fica no aparelho. holdTab(steal), standDown(), freeTab(): uma aba só conduz a sessão.
//     openHost(saved), openGuest(character, saved): abrem um lado. resumeGuest(saved): o do jogador, de novo.
//     seatPlayer(adventureId, hello): o jogador aceito no grupo.
//
// DECISÕES E ARMADILHAS
//   - Os sinais dos jogadores ficam só na memória: do jogador a aventura guarda o nome, o nível e qual personagem é (DDL-0364).
//   - A sessão guardada vale 12 h: depois disso o convite antigo não abre mais nada.
//   - Duas abas com a mesma sessão responderiam ao mesmo pedido: a trava do navegador (Web Locks) deixa uma só. Ao recarregar, a
//     página velha pode soltar a trava um instante depois de a nova pedir: por isso a espera curta. O que a pessoa pede com
//     um toque toma a trava, e a outra aba para calada: ler o QR de novo abre outra aba, com a antiga parada no fundo.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import { helloOf, matchPlayer } from '../engine/session';
import { createPlayer } from '../schema/adventure';
import { createGuest } from '../session/guest';
import { createHost } from '../session/host';
import { mailboxBase } from '../session/mailbox';
import { joinLink, newSecret } from '../session/room';
import useAdventureStore from './adventureStore';
import useCharacterStore from './characterStore';

const KEY = 'flyby-session';
const LIFE_MS = 12 * 60 * 60 * 1000;
const LOCK_MS = 3000;

const useSessionStore = create(() => ({ host: null, guest: null, inviting: false }));
export default useSessionStore;

const NO_SEATS = {};

/** Os jogadores ligados nesta sessão, por personagem. */
export const useSeats = () => useSessionStore((s) => s.host?.seats ?? NO_SEATS);

let host = null;
let guest = null;
let letGo = null;

/** O que ficou guardado e ainda vale. */
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    const live = (s) => (s && Date.now() - s.at < LIFE_MS ? s : null);
    return { host: live(saved.host), guest: live(saved.guest) };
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

/** Põe o jogador aceito no grupo da aventura, ou reconhece o que já está lá. */
async function seatPlayer(adventureId, hello) {
  const store = useAdventureStore.getState();
  if (!store.loaded) await store.load();
  const adventure = useAdventureStore.getState().getById(adventureId);
  if (!adventure) return;
  const known = matchPlayer(adventure.party, hello);
  if (known && known.characterId === hello.id && known.level === hello.level) return;
  const party = known
    ? adventure.party.map((p) => (p === known ? { ...p, level: hello.level, characterId: hello.id } : p))
    : [...adventure.party, createPlayer({ name: hello.name, level: hello.level, characterId: hello.id })];
  await store.save({ ...adventure, party });
}

/** Abre a sessão do mestre com um segredo. */
async function openHost({ adventureId, secret, passes }) {
  const base = mailboxBase();
  const h = createHost({
    secret,
    base,
    passes,
    adventure: () => useAdventureStore.getState().getById(adventureId)?.name || 'Untitled adventure',
    onChange: () => host === h && useSessionStore.setState((s) => ({ host: { ...s.host, ...h.view() } })),
    onSeat: (hello) => { seatPlayer(adventureId, hello); },
    onPasses: (next) => write('host', { adventureId, secret, passes: next }),
  });
  host = h;
  write('host', { adventureId, secret, passes });
  useSessionStore.setState({ host: { adventureId, link: base ? joinLink(window.location.origin, secret) : null, ...h.view() } });
  await h.open();
}

/** Começa uma sessão nesta aventura, ou assume a que outra aba conduz nela. */
export async function startHost(adventureId) {
  if (host) return;
  const { host: saved } = read();
  await holdTab(true);
  await openHost(saved?.adventureId === adventureId ? saved : { adventureId, secret: newSecret(), passes: {} });
}

/** Encerra a sessão do mestre para todos. */
export function endHost() {
  const h = host;
  host = null;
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
function openGuest(character, { secret, pass, adventure = '' }) {
  guest?.leave();
  const hello = helloOf(character);
  const g = createGuest({
    secret,
    base: mailboxBase(),
    pass,
    hello,
    onChange: () => {
      if (guest !== g) return;
      const view = g.view();
      useSessionStore.setState((s) => ({ guest: { ...s.guest, ...view } }));
      if (view.status === 'ended' || view.status === 'refused') write('guest', null);
    },
    onWelcome: (w) => {
      if (guest !== g) return;
      useSessionStore.setState((s) => ({ guest: { ...s.guest, adventure: w.adventure } }));
      write('guest', { characterId: hello.id, secret: w.secret, pass: w.pass, adventure: w.adventure });
    },
  });
  guest = g;
  useSessionStore.setState({ guest: { characterId: hello.id, adventure, ...g.view() } });
  return g;
}

/** Pede para entrar com um personagem. */
export async function joinSession(character, secret) {
  await holdTab(true);
  openGuest(character, { secret, pass: null }).ask();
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
  const g = guest;
  guest = null;
  write('guest', null);
  useSessionStore.setState({ guest: null });
  g?.leave();
  freeTab();
}

/** Os sinais do personagem em jogo, se é ele que está na sessão. */
export function publishVitals(characterId, vitals) {
  if (guest && useSessionStore.getState().guest?.characterId === characterId) guest.publish(vitals);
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
    if (!useAdventureStore.getState().loaded) await useAdventureStore.getState().load();
    if (useAdventureStore.getState().getById(saved.host.adventureId)) await openHost(saved.host);
    else write('host', null);
  }
  if (saved.guest?.secret && !guest) await resumeGuest(saved.guest);
  freeTab();
}
