// =============================================================================
// qrPicture: o QR da campanha como imagem
// =============================================================================
// O QUE FAZ
//   Desenha o QR com o nome da campanha embaixo e baixa como PNG, para imprimir ou mandar no grupo da mesa.
//
// FUNÇÕES
//   savePicture(text, name): baixa a imagem.
//
// DECISÕES E ARMADILHAS
//   - Imprimir é por uma imagem: funciona no celular e cabe num grupo de mensagens.
// -----------------------------------------------------------------------------

import { qrPath } from '../../session/qr';

const SIDE = 1000;
const FOOT = 160;

/** Baixa o QR como imagem. */
export async function savePicture(text, name) {
  const { size, path } = await qrPath(text);
  const canvas = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE + FOOT });
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, SIDE, SIDE + FOOT);
  g.fillStyle = '#000';
  g.textAlign = 'center';
  g.font = '600 52px sans-serif';
  g.fillText(name, SIDE / 2, SIDE + 20, SIDE - 80);
  g.font = '34px sans-serif';
  g.fillText('Scan to join in FlyBy', SIDE / 2, SIDE + 84, SIDE - 80);
  g.scale(SIDE / size, SIDE / size);
  g.fill(new Path2D(path));
  const url = URL.createObjectURL(await new Promise((resolve) => { canvas.toBlob(resolve); }));
  Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[^\w.-]+/g, '_')}-qr.png` }).click();
  URL.revokeObjectURL(url);
}
