// =============================================================================
// waiting.test: o trabalho com a espera à vista
// =============================================================================
// O QUE FAZ
//   Prova que a espera pinta antes de o trabalho começar, fica o tempo mínimo e fecha a janela também quando falha
//   (DDL-0429).
// -----------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useDialogStore from '../../store/dialogStore';
import { MIN_SHOWN } from '../../hooks/useWaiting';
import { runShown, withWaiting } from './waiting';

describe('waiting', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts after a paint and holds the minimum', async () => {
    const run = vi.fn(async () => 'done');
    const out = vi.fn();
    runShown(run).then(out);
    await vi.advanceTimersByTimeAsync(10);
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(MIN_SHOWN - 20);
    expect(run).toHaveBeenCalledTimes(1);
    expect(out).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(20);
    expect(out).toHaveBeenCalledWith('done');
  });

  it('closes its window and passes the failure on', async () => {
    const failed = vi.fn();
    withWaiting('Importing', async () => {
      throw new Error('bad file');
    }).catch((e) => failed(e.message, useDialogStore.getState().dialogs.length));
    expect(useDialogStore.getState().dialogs).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(MIN_SHOWN);
    expect(failed).toHaveBeenCalledWith('bad file', 0);
  });
});
