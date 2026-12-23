// =============================================================================
// creatures.test: o bestiário é lido uma vez por fonte
// =============================================================================
// O QUE FAZ
//   Prova a guarda na memória com o loadBestiary simulado: chamadas juntas dividem a leitura, a lista fica pronta para a
//   próxima tela, trocar a fonte ou os dados lê de novo e uma falha não fica guardada (DDL-0429).
// -----------------------------------------------------------------------------

import { beforeEach, describe, expect, it, vi } from 'vitest';

const loadBestiary = vi.hoisted(() => vi.fn());
vi.mock('./bestiary', () => ({ loadBestiary }));

import { creaturesFor, creaturesNow } from './creatures';

const A = { kind: 'url', base: 'https://a.test/data/' };
const B = { kind: 'url', base: 'https://b.test/data/' };

describe('creatures', () => {
  beforeEach(() => {
    loadBestiary.mockReset();
    loadBestiary.mockImplementation(async ({ source }) => [{ name: 'Wolf', source: source.base }]);
  });

  it('reads once for calls made together and keeps the list', async () => {
    const db = {};
    expect(creaturesNow(db, A)).toBe(null);
    const [one, two] = await Promise.all([creaturesFor(db, A), creaturesFor(db, { ...A })]);
    expect(one).toBe(two);
    expect(creaturesNow(db, A)).toBe(one);
    expect(loadBestiary).toHaveBeenCalledTimes(1);
  });

  it('reads again for another source or refreshed data', async () => {
    const db = {};
    await creaturesFor(db, A);
    expect(creaturesNow(db, B)).toBe(null);
    expect((await creaturesFor(db, B))[0].source).toBe(B.base);
    expect(creaturesNow({}, B)).toBe(null);
    await creaturesFor({}, B);
    expect(loadBestiary).toHaveBeenCalledTimes(3);
  });

  it('does not keep a failure', async () => {
    const db = {};
    loadBestiary.mockRejectedValueOnce(new Error('offline'));
    await expect(creaturesFor(db, A)).rejects.toThrow('offline');
    expect(await creaturesFor(db, A)).toHaveLength(1);
  });
});
