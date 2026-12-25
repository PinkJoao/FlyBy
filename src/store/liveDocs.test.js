// =============================================================================
// liveDocs.test: o dono único dos documentos de jogo
// =============================================================================
// O QUE FAZ
//   Confere, com uma carga e uma gravação de mentira, que duas telas veem o mesmo documento, que as gravações saem em
//   ordem, que o documento solto é relido e que uma ação atrasada parte do que está gravado.
//
// FUNÇÕES
//   bank(rows): um banco de mentira, com as gravações anotadas. settle(): deixa as promessas pendentes terminarem.
//   add(n): a mudança que acrescenta um número à lista do documento.
// -----------------------------------------------------------------------------

import { describe, expect, it, vi } from 'vitest';
import { createLiveDocs } from './liveDocs';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const add = (n) => (doc) => ({ doc: { ...doc, list: [...doc.list, n] }, added: n });

function bank(rows = {}) {
  const saves = [];
  const load = vi.fn(async (id) => rows[id] ?? { id, list: [] });
  const save = vi.fn(async (doc) => {
    rows[doc.id] = doc;
    saves.push(doc.list.join());
    return { doc, folded: 0 };
  });
  return { rows, saves, load, save };
}

describe('liveDocs', () => {
  it('duas telas leem e mudam o mesmo documento, com uma carga só', async () => {
    const io = bank();
    const docs = createLiveDocs(io);
    const a = vi.fn();
    const b = vi.fn();
    docs.subscribe('x', a);
    docs.subscribe('x', b);
    expect(docs.read('x')).toBeNull();
    await settle();
    expect(io.load).toHaveBeenCalledTimes(1);
    expect(docs.change('x', add(1)).added).toBe(1);
    docs.change('x', add(2));
    expect(docs.read('x').list).toEqual([1, 2]);
    expect(a).toHaveBeenCalledTimes(3);
    expect(b).toHaveBeenCalledTimes(3);
    await settle();
    expect(io.saves).toEqual(['1', '1,2']);
  });

  it('a troca de página com o documento em uso não relê o banco', async () => {
    const io = bank();
    const docs = createLiveDocs(io);
    const leave = docs.subscribe('x', () => {});
    await settle();
    leave();
    docs.subscribe('x', () => {});
    expect(docs.read('x')).not.toBeNull();
    await settle();
    expect(io.load).toHaveBeenCalledTimes(1);
  });

  it('solto por todos, espera a gravação, sai da memória e a próxima abertura relê o banco', async () => {
    const io = bank();
    let release;
    io.save.mockImplementationOnce((doc) => new Promise((resolve) => {
      release = () => {
        io.rows[doc.id] = doc;
        resolve({ doc, folded: 0 });
      };
    }));
    const docs = createLiveDocs(io);
    const leave = docs.subscribe('x', () => {});
    await settle();
    docs.change('x', add(1));
    leave();
    await settle();
    expect(docs.read('x').list).toEqual([1]);
    release();
    await settle();
    expect(docs.read('x')).toBeNull();
    io.rows.x = { id: 'x', list: [7] };
    docs.subscribe('x', () => {});
    await settle();
    expect(docs.read('x').list).toEqual([7]);
  });

  it('soltar duas vezes não solta a outra tela', async () => {
    const docs = createLiveDocs(bank());
    const leave = docs.subscribe('x', () => {});
    docs.subscribe('x', () => {});
    await settle();
    leave();
    leave();
    await settle();
    expect(docs.read('x')).not.toBeNull();
  });

  it('uma ação atrasada parte do que está gravado; sem `wait` ela não faz nada', async () => {
    const io = bank({ x: { id: 'x', list: [5] } });
    const docs = createLiveDocs(io);
    expect(docs.change('x', add(6))).toBeNull();
    docs.change('x', add(6), { wait: true });
    docs.change('x', add(7), { wait: true });
    await settle();
    expect(io.rows.x.list).toEqual([5, 6, 7]);
    expect(docs.read('x')).toBeNull();
  });

  it('o documento compactado só entra se nada mudou enquanto gravava', async () => {
    const io = bank();
    io.save.mockImplementation(async (doc) => ({ doc: { ...doc, list: ['dobrado'] }, folded: 1 }));
    const docs = createLiveDocs(io);
    docs.subscribe('x', () => {});
    await settle();
    docs.change('x', add(1));
    await Promise.resolve();
    docs.change('x', add(2));
    expect(docs.read('x').list).toEqual([1, 2]);
    await settle();
    expect(docs.read('x').list).toEqual(['dobrado']);
  });

  it('uma gravação que falha não trava as seguintes', async () => {
    const io = bank();
    io.save.mockRejectedValueOnce(new Error('cheio'));
    const docs = createLiveDocs(io);
    docs.subscribe('x', () => {});
    await settle();
    docs.change('x', add(1));
    docs.change('x', add(2));
    await settle();
    expect(io.saves).toEqual(['1,2']);
  });

  it('o documento só de memória está pronto na hora e não grava', () => {
    const docs = createLiveDocs();
    docs.put('m', { id: 'm', list: [] });
    expect(docs.read('m').list).toEqual([]);
    docs.change('m', add(1));
    expect(docs.read('m').list).toEqual([1]);
  });
});
