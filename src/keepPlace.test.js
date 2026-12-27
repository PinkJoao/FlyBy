// =============================================================================
// keepPlace.test: o lugar guardado antes da recarga volta uma vez, e só na mesma página
// =============================================================================
// FUNÇÕES
//   fakeWin(pathname, areas): uma janela com sessionStorage e as áreas que rolam.
// -----------------------------------------------------------------------------

import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepPlace, notePlace, takePlace } from './keepPlace';

/** Uma janela com sessionStorage e as áreas que rolam. */
function fakeWin(pathname, areas = []) {
  const kept = new Map();
  return {
    location: { pathname },
    document: { querySelectorAll: () => areas },
    sessionStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) },
  };
}

describe('keepPlace', () => {
  afterEach(() => vi.useRealTimers());

  it('gives back the tabs and the scroll, once', () => {
    const win = fakeWin('/play/a', [{ dataset: { keepScroll: 'page' }, scrollTop: 320, scrollLeft: 0 }]);
    notePlace('play', 'Spells');
    keepPlace(win);
    expect(takePlace(win)).toEqual({ tabs: { play: 'Spells' }, scroll: { page: [320, 0] } });
    expect(takePlace(win)).toBe(null);
  });

  it('says nothing on another page or after too long', () => {
    vi.useFakeTimers();
    const win = fakeWin('/play/a');
    keepPlace(win);
    win.location.pathname = '/';
    expect(takePlace(win)).toBe(null);
    win.location.pathname = '/play/a';
    keepPlace(win);
    vi.setSystemTime(Date.now() + 61_000);
    expect(takePlace(win)).toBe(null);
  });
});
