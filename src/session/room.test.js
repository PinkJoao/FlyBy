// =============================================================================
// room.test: a chave da sala e o que ela esconde
// =============================================================================
// O QUE FAZ
//   Confere que o segredo sai do link, que a sala abre só o que é dela e do lugar certo, e a prova do passe.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { joinLink, newSecret, openRoom, proofOf, secretFrom } from './room';

describe('room', () => {
  it('o segredo sai do link, do link colado com espaços e do texto puro', () => {
    const s = newSecret();
    expect(s).toMatch(/^[\w-]{22}$/);
    expect(secretFrom(joinLink('https://app.test', s))).toBe(s);
    expect(secretFrom(`  ${s}\n`)).toBe(s);
  });

  it('o que não é um convite dá null', () => {
    for (const t of ['', null, 'FB1234', 'https://app.test/join#', 'https://app.test/join', 'a b', `${newSecret()}x`]) expect(secretFrom(t)).toBeNull();
  });

  it('os dois lados chegam à mesma sala e se leem', async () => {
    const s = newSecret();
    const [a, b] = [await openRoom(s), await openRoom(s)];
    expect(a.id).toBe(b.id);
    expect(a.id).toMatch(/^[\w-]{22}$/);
    expect(a.id).not.toBe(s);
    const text = await a.seal('ask:1', { name: 'Aria é ação' });
    expect(await b.open('ask:1', text)).toEqual({ name: 'Aria é ação' });
  });

  it('outra sala, outro lugar ou um texto mexido não abrem', async () => {
    const a = await openRoom(newSecret());
    const b = await openRoom(newSecret());
    const text = await a.seal('ask:1', { n: 1 });
    expect(await b.open('ask:1', text)).toBeNull();
    expect(await a.open('ask:2', text)).toBeNull();
    expect(await a.open('ask:1', `${text.slice(0, -2)}AA`)).toBeNull();
    expect(await a.open('ask:1', undefined)).toBeNull();
  });

  it('a prova muda com o passe e com a oferta', async () => {
    const pass = newSecret();
    const p = await proofOf(pass, 'FBAAA');
    expect(await proofOf(pass, 'FBAAA')).toBe(p);
    expect(await proofOf(pass, 'FBAAB')).not.toBe(p);
    expect(await proofOf(newSecret(), 'FBAAA')).not.toBe(p);
  });
});
