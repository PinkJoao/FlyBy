// =============================================================================
// picture.test: a imagem em pedaços
// =============================================================================
// O QUE FAZ
//   Prova que a imagem chega igual, que uma metade é largada, e que só um endereço de imagem passa.
// -----------------------------------------------------------------------------

import { describe, expect, it } from 'vitest';
import { readMessage } from '../engine/session';
import { createGather, cutPicture, safeSrc } from './picture';

const src = `data:image/webp;base64,${'abcd'.repeat(30_000)}`;

describe('a imagem do mestre', () => {
  it('vai em pedaços que cabem no canal e chega igual', () => {
    const got = [];
    const g = createGather((p) => got.push(p));
    const list = cutPicture({ id: 'p1', src });
    expect(list.length).toBeGreaterThan(2);
    for (const m of list) {
      expect(JSON.stringify(m).length).toBeLessThan(60_000);
      g.take(readMessage(m));
    }
    expect(got).toMatchObject([{ id: 'p1', src }]);
  });

  it('a que ficou pela metade é largada, e a mandada de novo chega', () => {
    const got = [];
    const g = createGather((p) => got.push(p.id));
    const list = cutPicture({ id: 'p1', src });
    g.take(list[0]);
    g.take(list[2]);
    list.forEach((m) => g.take(m));
    expect(got).toEqual(['p1']);
  });

  it('só um endereço de imagem passa', () => {
    expect([safeSrc('https://x.y/a.png'), safeSrc('/art/a.webp'), safeSrc('javascript:alert(1)'), safeSrc('//x.y/a'), safeSrc('data:text/html;base64,AA'), safeSrc(null)])
      .toEqual([true, true, false, false, false, false]);
    expect(cutPicture({ id: 'p', src: 'javascript:alert(1)' })).toEqual([]);
    expect(cutPicture({ id: 'p', src: `data:image/png;base64,${'a'.repeat(4_000_000)}` })).toEqual([]);
  });
});
