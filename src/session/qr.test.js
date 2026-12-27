// =============================================================================
// qr.test: o leitor de QR lê o código normal e o invertido, e aguenta quadro sem código
// =============================================================================
// O QUE FAZ
//   Prova as três passadas do leitor sobre imagens feitas aqui, sem câmera.
//
// FUNÇÕES
//   picture(text, dark, light): o ImageData de um QR desenhado com as duas cores; sem texto, uma cor só.
// -----------------------------------------------------------------------------

import { encode } from 'uqr';
import { describe, expect, it } from 'vitest';
import { loadReader } from './qr';

function picture(text, dark, light) {
  const rows = text ? encode(text, { ecc: 'L', border: 4 }).data : [[true]];
  const step = text ? 5 : 200;
  const side = rows.length * step;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let i = 0; i < side * side; i += 1) {
    const on = rows[Math.floor(i / side / step)][Math.floor((i % side) / step)];
    data.fill(on ? dark : light, i * 4, i * 4 + 3);
  }
  return { data, width: side, height: side };
}

describe('loadReader', () => {
  it('lê o código escuro sobre claro, e o invertido só na passada dele', async () => {
    const read = await loadReader();
    const [normal, flipped] = [picture('FB test', 20, 235), picture('FB test', 235, 20)];
    expect(read(normal)).toBe('FB test');
    expect(read(flipped)).toBeNull();
    expect(read(flipped, 'onlyInvert')).toBe('FB test');
    expect(read(normal, 'attemptBoth')).toBe('FB test');
  });

  it('um quadro sem código devolve null em toda passada, sem lançar', async () => {
    const read = await loadReader();
    for (const inversion of ['dontInvert', 'onlyInvert', 'attemptBoth']) expect(read(picture(null, 119), inversion)).toBeNull();
  });
});
