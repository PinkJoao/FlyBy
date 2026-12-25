// =============================================================================
// keepPlace: voltar ao mesmo lugar depois de a versão nova entrar
// =============================================================================
// O QUE FAZ
//   Antes de recarregar, guarda no sessionStorage o endereço, a aba de cada tela e a altura da rolagem; depois, devolve cada
//   coisa uma vez só, se a página é a mesma (DDL-0479).
//
// FUNÇÕES
//   keepPlace(win): guarda o lugar.
//   takePlace(win): lê e apaga o que ficou guardado, na abertura; null se não houve recarga, se a página é outra ou se passou de PLACE_MS.
//   cameBack(): o app abriu agora por causa de uma versão nova?
//   placed(key), notePlace(key, value), dropPlace(key): a aba guardada, a de agora, e uma já devolvida (hooks/usePlaced).
//   restoreScroll(win): devolve a altura a cada área com `data-keep-scroll`, quando o conteúdo já tem tamanho para isso.
//
// DECISÕES E ARMADILHAS
//   - A área que rola só ganha a altura depois de os dados chegarem: a devolução tenta a cada quadro por SCROLL_MS e desiste no primeiro
//     toque, para não puxar a página de quem já está rolando.
//   - Só abas e rolagem: uma janela aberta impede a recarga, então não há janela a devolver.
// -----------------------------------------------------------------------------

const KEY = 'flyby:place';
const PLACE_MS = 60 * 1000;
const SCROLL_MS = 4000;

const now = new Map();

/** Guarda o endereço, as abas e a rolagem. */
export function keepPlace(win = window) {
  const scroll = {};
  for (const el of win.document.querySelectorAll?.('[data-keep-scroll]') ?? []) scroll[el.dataset.keepScroll] = [el.scrollTop, el.scrollLeft];
  try {
    win.sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), path: win.location.pathname, tabs: Object.fromEntries(now), scroll }));
  } catch {
    // Sem armazenamento a página volta do começo.
  }
}

/** O lugar guardado antes da recarga, ou null. */
export function takePlace(win = window) {
  try {
    const place = JSON.parse(win.sessionStorage.getItem(KEY));
    win.sessionStorage.removeItem(KEY);
    if (!place || Date.now() - place.at > PLACE_MS || place.path !== win.location.pathname) return null;
    return { tabs: place.tabs ?? {}, scroll: place.scroll ?? {} };
  } catch {
    return null;
  }
}

const back = typeof window === 'undefined' ? null : takePlace();

/** O app abriu agora por causa de uma versão nova? */
export const cameBack = () => !!back;

/** A aba guardada de uma tela. */
export const placed = (key) => back?.tabs[key];

/** A aba de agora de uma tela. */
export function notePlace(key, value) {
  now.set(key, value);
}

/** A tela saiu, ou a aba guardada já foi devolvida. */
export function dropPlace(key, { given = false } = {}) {
  if (given) delete back?.tabs[key];
  else now.delete(key);
}

/** Devolve a rolagem de cada área, quando ela já tem altura. */
export function restoreScroll(win = window) {
  const left = { ...back?.scroll };
  const until = Date.now() + SCROLL_MS;
  let touched = false;
  const stop = () => {
    touched = true;
  };
  for (const type of ['pointerdown', 'wheel', 'keydown']) win.addEventListener(type, stop, { once: true, capture: true, passive: true });
  const step = () => {
    if (touched) return;
    for (const [key, [top, side]] of Object.entries(left)) {
      const el = win.document.querySelector(`[data-keep-scroll="${key}"]`);
      if (top || side) {
        if (!el || el.scrollHeight - el.clientHeight < top || el.scrollWidth - el.clientWidth < side) continue;
        el.scrollTop = top;
        el.scrollLeft = side;
      }
      delete left[key];
    }
    if (Object.keys(left).length && Date.now() < until) win.requestAnimationFrame(step);
  };
  step();
}
