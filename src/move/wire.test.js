// =============================================================================
// wire.test: a cifra, os pedaços e o endereço de volta da mudança
// =============================================================================
// O QUE FAZ
//   Confere que os dois lados abrem o que o outro fechou, que um pacote mexido não abre, e que `here` só devolve páginas deste site.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { fromText, here, newKeys, publicOf, seal, sharedKey, split, toText, unseal } from './wire';
import { mergeKept } from './takeIn';

describe('a conversa entre os dois endereços', () => {
  it('abre do outro lado o que foi fechado deste, e não abre o que mudou', async () => {
    const [a, b] = [await newKeys(), await newKeys()];
    const value = { name: 'Drøgan 🐉', list: Array.from({ length: 5000 }, (_, i) => i) };
    const { iv, text } = await seal(value, await sharedKey(a.privateKey, await publicOf(b)));
    const key = await sharedKey(b.privateKey, await publicOf(a));
    expect(text).toMatch(/^[\w-]+$/);
    expect(await unseal(iv, split(text).join(''), key)).toEqual(value);
    const bent = text.slice(0, 40) + (text[40] === 'A' ? 'B' : 'A') + text.slice(41);
    await expect(unseal(iv, bent, key)).rejects.toThrow();
  });

  it('divide em pedaços do tamanho pedido, e um texto vazio ainda é um pedaço', () => {
    expect(split('x'.repeat(1_100_000), 512_000).map((p) => p.length)).toEqual([512_000, 512_000, 76_000]);
    expect(split('')).toEqual(['']);
  });

  it('leva bytes em letras e de volta', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect([...fromText(toText(bytes))]).toEqual([...bytes]);
  });

  it('só volta a uma página deste site', () => {
    const site = 'https://new.test';
    expect(here('/play/a?x=1#b', site)).toBe('/play/a?x=1#b');
    for (const bad of ['javascript:alert(1)', 'https://evil.test/x', '//evil.test/x', 'data:text/html,x']) expect(here(bad, site)).toBe('/');
  });

  it('junta as chaves dos dois endereços, e a daqui vale', () => {
    const old = JSON.stringify({ doors: { a: 1, b: 1 }, cards: { c: 1 } });
    expect(JSON.parse(mergeKept(old, JSON.stringify({ doors: { b: 2 } })))).toEqual({ doors: { a: 1, b: 2 }, cards: { c: 1 } });
    expect(JSON.parse(mergeKept(old, null))).toEqual(JSON.parse(old));
  });
});
