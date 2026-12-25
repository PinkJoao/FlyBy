// =============================================================================
// appUpdate: a versão nova do app (service worker) chegando sem limpar dados
// =============================================================================
// O QUE FAZ
//   Registra o service worker da PWA pelo `virtual:pwa-register`, guarda o estado
//   da versão nova (`ready`, `later`) e decide QUANDO ela entra (`nextStep`): na
//   hora, com a contagem, ou esperando. O UpdateOverlay mostra e executa. Procura
//   versão nova ao voltar ao app e a cada 30 minutos, e recarrega UMA vez quando
//   um pedaço carregado sob demanda sumiu no deploy.
//
// FUNÇÕES
//   installAppUpdates(registerSW, win?): liga o registro, as checagens, os sinais
//     de uso e a recuperação de pedaço perdido; chamada uma vez pelo main.
//   subscribeUpdate(fn) / getUpdateState(): a loja do aviso, para o
//     `useSyncExternalStore`.
//   nextStep({ ready, later, busy, spent, openedAt, touchedAt }, now): o que fazer
//     agora: 'enter' (na hora), 'count' (a contagem), null (nada) ou em quantos ms
//     perguntar de novo.
//   usage(): { openedAt, touchedAt, spent }: quando o app abriu ou voltou, o último
//     toque, e se uma versão já entrou sozinha há pouco.
//   holdUpdate(): alguém está em combate; devolve a função que solta. isHeld().
//   applyUpdate({ alone }, win?): guarda o lugar (keepPlace), traz a tela de
//     abertura e recarrega; `alone` marca a que entrou sem ninguém pedir.
//   postponeUpdate(): "Later": fica para a próxima vez que o app abrir.
//   shouldCheck(last, now): a checagem respeita um intervalo mínimo.
//   chunkReloadAllowed(storage, now): a recarga por pedaço perdido não entra em
//     laço (uma por janela de CHUNK_RELOAD_GAP).
//   setState(patch): troca o estado e avisa quem assina.
//   sessionStore(win): o sessionStorage, ou null quando o navegador o bloqueia.
//   watchForUpdates(registration, win): o `update()` ao voltar ao app e no
//     intervalo. watchUse(win): o último toque e a volta ao app.
//
// DECISÕES E ARMADILHAS
//   - Por que existe (2026-11-12, DDL-0208): o worker velho responde na hora com
//     o app do cache, a versão nova baixa em segundo plano (22 arquivos, 1,45 MB
//     comprimido) e nada recarregava a página quando ela assumia; o app instalado
//     retomado da memória nem procurava. O dono precisava limpar os dados do site.
//   - O modo continua `autoUpdate` (skipWaiting), com `onNeedReload` mostrando o
//     aviso em vez de recarregar sozinho. No modo `prompt` o worker novo ESPERA:
//     um reload comum não o ativa (a página velha segura o cliente) e só o botão
//     atualizaria. Assim, baixada a versão, o aviso OU um reload qualquer bastam.
//   - Recarregar sozinho só num momento calmo (DDL-0479; o DDL-0208 não recarregava
//     nunca): no meio de um combate, de uma sessão ou de uma janela aberta, o reload
//     jogaria fora o que está na tela. Sem toque desde que o app abriu ou voltou,
//     não há nada a perder, e a versão entra sem contagem.
//   - No celular o app instalado quase nunca fecha: voltar depois de AWAY_MS vale como abrir de novo, e um "Later"
//     vale até ficar LATER_MS fora.
//   - Uma versão só entra sozinha uma vez por AUTO_GAP: se ela não abrisse direito,
//     o app recarregaria sem parar. Depois disso, só pelo menu.
//   - O navegador só confere o `sw.js` numa NAVEGAÇÃO; a troca de rota do SPA e
//     o app que volta do segundo plano não são uma. Por isso `update()` no
//     `visibilitychange` e no intervalo, com no mínimo CHECK_GAP entre duas.
//   - Pedaço perdido: depois que a versão nova assume, o precache velho é limpo;
//     a página velha que importa o PDF pede um arquivo que não existe mais, e o
//     rewrite do Firebase devolve o index.html (200, text/html, medido). O Vite
//     avisa por `vite:preloadError`; recarregar traz a versão nova inteira. A
//     marca no sessionStorage impede o laço se o arquivo faltar também nela.
//   - Saindo da página, o motor do Safari cancela o pedaço que ainda carregava e o Vite avisa como se ele tivesse sumido: a
//     recarga cancelava a saída da pessoa (medido no WebKit, 7 em 169 aberturas; DDL-0428). Por LEAVING_GAP depois do
//     `beforeunload` o aviso é ignorado; o prazo existe porque um link de download também dispara o `beforeunload` e a página fica.
//   - No dev o `virtual:pwa-register` é um registro vazio (sem service worker):
//     nada daqui roda ali.
// -----------------------------------------------------------------------------

import { holdBoot } from './bootScreen';
import { keepPlace } from './keepPlace';

export const CHECK_GAP = 60 * 1000;
export const CHECK_EVERY = 30 * 60 * 1000;
export const CHUNK_RELOAD_GAP = 10 * 1000;
export const LEAVING_GAP = 5 * 1000;
export const FRESH_MS = 30 * 1000;
export const CALM_MS = 5 * 1000;
export const AWAY_MS = 60 * 1000;
export const LATER_MS = 10 * 60 * 1000;
export const AUTO_GAP = 3 * 60 * 1000;
export const COUNT_S = 10;
const REOPEN_MS = 280;
const CHUNK_KEY = 'flyby:chunkReloadAt';
const AUTO_KEY = 'flyby:autoUpdateAt';

let state = { ready: false, later: false };
let holds = 0;
let openedAt = 0;
let touchedAt = 0;
let hiddenAt = null;
const listeners = new Set();
let lastCheck = 0;

function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

/** Assina as mudanças do estado do aviso. */
export function subscribeUpdate(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** O estado atual: `ready` (versão nova assumiu) e `later` (foi adiada). */
export function getUpdateState() {
  return state;
}

/** O que fazer com a versão nova: 'enter', 'count', null, ou os ms até perguntar de novo. */
export function nextStep({ ready, later, busy, spent, openedAt: opened, touchedAt: touched }, now) {
  if (!ready || later || busy || spent) return null;
  if (touched <= opened && now - opened < FRESH_MS) return 'enter';
  const calm = now - Math.max(touched, opened);
  return calm >= CALM_MS ? 'count' : CALM_MS - calm;
}

/** Quando o app abriu, o último toque, e se uma versão já entrou sozinha há pouco. */
export function usage(win = window) {
  let last;
  try {
    last = Number(win.sessionStorage.getItem(AUTO_KEY)) || 0;
  } catch {
    last = 0;
  }
  return { openedAt, touchedAt, spent: last > 0 && Date.now() - last < AUTO_GAP };
}

/** Alguém está em combate: a versão espera. Devolve a função que solta. */
export function holdUpdate() {
  holds += 1;
  setState({});
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    holds -= 1;
    setState({});
  };
}

/** Há combate na tela? */
export const isHeld = () => holds > 0;

/** Já passou o intervalo mínimo desde a última checagem. */
export function shouldCheck(last, now) {
  return now - last >= CHECK_GAP;
}

/** Pode recarregar por pedaço perdido (e marca a tentativa); falso dentro da janela. */
export function chunkReloadAllowed(storage, now) {
  let last;
  try {
    last = Number(storage?.getItem(CHUNK_KEY)) || 0;
  } catch {
    last = 0;
  }
  if (now - last < CHUNK_RELOAD_GAP) return false;
  try {
    storage?.setItem(CHUNK_KEY, String(now));
  } catch {
    return true;
  }
  return true;
}

function sessionStore(win) {
  try {
    return win.sessionStorage;
  } catch {
    return null;
  }
}

function watchForUpdates(registration, win) {
  const check = () => {
    const now = Date.now();
    if (!shouldCheck(lastCheck, now)) return;
    if (win.navigator.onLine === false) return;
    lastCheck = now;
    registration.update().catch(() => {});
  };
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.visibilityState === 'visible') check();
  });
  win.setInterval(check, CHECK_EVERY);
}

function watchUse(win) {
  openedAt = Date.now();
  touchedAt = 0;
  const touch = () => {
    touchedAt = Date.now();
  };
  for (const type of ['pointerdown', 'keydown', 'wheel']) win.addEventListener(type, touch, { capture: true, passive: true });
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.visibilityState !== 'visible') {
      hiddenAt = Date.now();
      return;
    }
    const gone = hiddenAt ? Date.now() - hiddenAt : 0;
    hiddenAt = null;
    if (gone >= AWAY_MS) openedAt = Date.now();
    if (gone >= LATER_MS) setState({ later: false });
  });
}

/** Liga o service worker, o aviso de versão nova, as checagens e a recuperação de pedaço perdido. */
export function installAppUpdates(registerSW, win = window) {
  let leftAt = -Infinity;
  win.addEventListener('beforeunload', () => {
    leftAt = Date.now();
  });
  win.addEventListener('vite:preloadError', (event) => {
    if (Date.now() - leftAt < LEAVING_GAP) return;
    if (!chunkReloadAllowed(sessionStore(win), Date.now())) return;
    event.preventDefault();
    win.location.reload();
  });
  watchUse(win);
  lastCheck = Date.now();
  registerSW({
    immediate: true,
    onNeedReload: () => setState({ ready: true, later: false }),
    onRegisteredSW: (_url, registration) => {
      if (registration) watchForUpdates(registration, win);
    },
  });
}

/** Recarrega, com a tela de abertura à frente; a versão nova já controla, então o reload a traz. */
export function applyUpdate({ alone = false } = {}, win = window) {
  if (alone) {
    try {
      win.sessionStorage.setItem(AUTO_KEY, String(Date.now()));
    } catch {
      // Sem armazenamento não há como contar as entradas: vale a recarga.
    }
  }
  keepPlace(win);
  holdBoot({ reopen: true }, win.document);
  win.setTimeout(() => win.location.reload(), REOPEN_MS);
}

/** "Later": fica para a próxima vez que o app abrir. */
export function postponeUpdate() {
  setState({ later: true });
}
