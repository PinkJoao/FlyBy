// =============================================================================
// appUpdate.test: o aviso de versão nova, a checagem e a recarga por pedaço
// =============================================================================
// O QUE FAZ
//   Garante que o aviso aparece só quando o worker novo assume, que a checagem
//   ao voltar ao app respeita o intervalo, e que a recarga por pedaço perdido
//   acontece uma vez e não entra em laço.
//
// FUNÇÕES
//   memoryStorage(): um sessionStorage em memória.
//   fakeWindow(): a janela falsa, que guarda os ouvintes para o teste chamar.
// -----------------------------------------------------------------------------

import { describe, it, expect, vi } from 'vitest';
import {
  LEAVING_GAP,
  installAppUpdates,
  getUpdateState,
  postponeUpdate,
  nextStep,
  usage,
  applyUpdate,
  holdUpdate,
  isHeld,
  FRESH_MS,
  CALM_MS,
  AWAY_MS,
  LATER_MS,
  AUTO_GAP,
  shouldCheck,
  chunkReloadAllowed,
  CHECK_GAP,
  CHUNK_RELOAD_GAP,
} from './appUpdate';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

function fakeWindow() {
  const handlers = {};
  const docHandlers = {};
  return {
    handlers,
    docHandlers,
    addEventListener: (t, fn) => (handlers[t] = fn),
    document: {
      visibilityState: 'visible',
      getElementById: () => null,
      querySelectorAll: () => [],
      addEventListener: (t, fn) => {
        const before = docHandlers[t];
        docHandlers[t] = () => { before?.(); fn(); };
      },
    },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    navigator: { onLine: true },
    location: { reload: vi.fn(), pathname: '/' },
    sessionStorage: memoryStorage(),
    setInterval: vi.fn(),
  };
}

describe('shouldCheck', () => {
  it('waits the minimum gap between two checks', () => {
    expect(shouldCheck(1000, 1000 + CHECK_GAP - 1)).toBe(false);
    expect(shouldCheck(1000, 1000 + CHECK_GAP)).toBe(true);
  });
});

describe('chunkReloadAllowed', () => {
  it('allows one reload, then blocks inside the window', () => {
    const s = memoryStorage();
    expect(chunkReloadAllowed(s, 50_000)).toBe(true);
    expect(chunkReloadAllowed(s, 50_000 + CHUNK_RELOAD_GAP - 1)).toBe(false);
    expect(chunkReloadAllowed(s, 50_000 + CHUNK_RELOAD_GAP)).toBe(true);
  });

  it('still allows the reload without storage', () => {
    expect(chunkReloadAllowed(null, 50_000)).toBe(true);
  });
});

describe('nextStep', () => {
  const base = { ready: true, later: false, busy: false, spent: false, openedAt: 1000, touchedAt: 0 };

  it('enters at once while nobody has touched the app', () => {
    expect(nextStep(base, 1000 + FRESH_MS - 1)).toBe('enter');
    expect(nextStep(base, 1000 + FRESH_MS)).toBe('count');
  });

  it('waits for a calm moment after a touch, then counts', () => {
    const used = { ...base, touchedAt: 9000 };
    expect(nextStep(used, 9000 + 1000)).toBe(CALM_MS - 1000);
    expect(nextStep(used, 9000 + CALM_MS)).toBe('count');
  });

  it('never enters by itself while busy, postponed, or right after another entry', () => {
    for (const patch of [{ ready: false }, { later: true }, { busy: true }, { spent: true }]) expect(nextStep({ ...base, ...patch }, 1500)).toBe(null);
  });
});

describe('the use of the app', () => {
  it('coming back after a while counts as opening it again; a quick look away does not', () => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000);
    const win = fakeWindow();
    installAppUpdates(() => {}, win);
    vi.setSystemTime(110_000);
    win.handlers.pointerdown();
    expect(usage(win)).toEqual({ openedAt: 100_000, touchedAt: 110_000, spent: false });
    const leave = (ms) => {
      win.document.visibilityState = 'hidden';
      win.docHandlers.visibilitychange();
      vi.setSystemTime(Date.now() + ms);
      win.document.visibilityState = 'visible';
      win.docHandlers.visibilitychange();
    };
    leave(AWAY_MS - 1);
    expect(usage(win).openedAt).toBe(100_000);
    leave(AWAY_MS);
    expect(usage(win).openedAt).toBe(Date.now());
    postponeUpdate();
    leave(AWAY_MS);
    expect(getUpdateState().later).toBe(true);
    leave(LATER_MS);
    expect(getUpdateState().later).toBe(false);
    vi.useRealTimers();
  });

  it('a version enters alone once per window, and by hand any time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(500_000);
    const win = fakeWindow();
    applyUpdate({}, win);
    vi.runAllTimers();
    expect(win.location.reload).toHaveBeenCalledTimes(1);
    expect(usage(win).spent).toBe(false);
    applyUpdate({ alone: true }, win);
    expect(usage(win).spent).toBe(true);
    vi.setSystemTime(Date.now() + AUTO_GAP);
    expect(usage(win).spent).toBe(false);
    vi.useRealTimers();
  });

  it('a combat holds it until the last one lets go', () => {
    const a = holdUpdate();
    const b = holdUpdate();
    a();
    a();
    expect(isHeld()).toBe(true);
    b();
    expect(isHeld()).toBe(false);
  });
});

describe('installAppUpdates', () => {
  it('shows the notice when the new worker takes over, and checks on return', () => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000);
    const win = fakeWindow();
    const update = vi.fn(() => Promise.resolve());
    let opts;
    installAppUpdates((o) => (opts = o), win);
    expect(opts.immediate).toBe(true);
    expect(getUpdateState().ready).toBe(false);

    opts.onRegisteredSW('/sw.js', { update });
    expect(win.setInterval).toHaveBeenCalledTimes(1);
    win.docHandlers.visibilitychange();
    expect(update).not.toHaveBeenCalled();
    vi.setSystemTime(100_000 + CHECK_GAP);
    win.docHandlers.visibilitychange();
    expect(update).toHaveBeenCalledTimes(1);

    opts.onNeedReload();
    expect(getUpdateState()).toEqual({ ready: true, later: false });
    postponeUpdate();
    expect(getUpdateState().later).toBe(true);
    opts.onNeedReload();
    expect(getUpdateState().later).toBe(false);
    vi.useRealTimers();
  });

  it('reloads once when a lazy chunk is gone', () => {
    const win = fakeWindow();
    installAppUpdates(() => {}, win);
    const first = { preventDefault: vi.fn() };
    win.handlers['vite:preloadError'](first);
    expect(first.preventDefault).toHaveBeenCalled();
    expect(win.location.reload).toHaveBeenCalledTimes(1);
    const again = { preventDefault: vi.fn() };
    win.handlers['vite:preloadError'](again);
    expect(again.preventDefault).not.toHaveBeenCalled();
    expect(win.location.reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload over someone leaving the page', () => {
    vi.useFakeTimers();
    const win = fakeWindow();
    installAppUpdates(() => {}, win);
    win.handlers.beforeunload();
    win.handlers['vite:preloadError']({ preventDefault: vi.fn() });
    expect(win.location.reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(LEAVING_GAP);
    win.handlers['vite:preloadError']({ preventDefault: vi.fn() });
    expect(win.location.reload).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
