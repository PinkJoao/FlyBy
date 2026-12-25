// =============================================================================
// useWaiting.test: a regra de quando o desenho de uma espera aparece e some
// =============================================================================
// O QUE FAZ
//   Confere o nextSwitch: a espera curta não mostra nada, a longa mostra depois de SHOW_AFTER, e o que apareceu fica ao
//   menos MIN_SHOWN (DDL-0429). A ligação com a tela é conferida no navegador (testing/ui/u0.spec.js).
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { MIN_SHOWN, SHOW_AFTER, nextSwitch } from './useWaiting';

describe('nextSwitch', () => {
  it('leaves things alone when the drawing matches the wait', () => {
    expect(nextSwitch({ waiting: false, shown: false, since: 0 }, 1000)).toBe(null);
    expect(nextSwitch({ waiting: true, shown: true, since: 900 }, 1000)).toBe(null);
  });

  it('waits before drawing', () => {
    expect(nextSwitch({ waiting: true, shown: false, since: 0 }, 1000)).toBe(SHOW_AFTER);
  });

  it('keeps what was drawn for the minimum, and no longer', () => {
    expect(nextSwitch({ waiting: false, shown: true, since: 1000 }, 1050)).toBe(MIN_SHOWN - 50);
    expect(nextSwitch({ waiting: false, shown: true, since: 1000 }, 5000)).toBe(0);
  });
});
