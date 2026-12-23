// =============================================================================
// qr: desenhar e ler um QR, com as bibliotecas carregadas só na hora
// =============================================================================
// O QUE FAZ
//   O QR de um convite como um caminho de SVG (uqr) e a leitura de um quadro da câmera (jsQR). As duas bibliotecas
//   vêm sob demanda: quem nunca abre uma sessão não as carrega.
//
// FUNÇÕES
//   qrPath(text): { size, path } dos módulos escuros, com a margem que o leitor precisa.
//   loadReader(): a função que lê um ImageData e devolve o texto, ou null.
//
// DECISÕES E ARMADILHAS
//   - O leitor nativo (BarcodeDetector) não existe em todo navegador; um caminho só é o que dá para testar.
//   - Só o QR escuro sobre claro (`dontInvert`): o nosso é sempre assim, e a outra passada dobra o custo por quadro.
// -----------------------------------------------------------------------------

/** O QR de um texto: o lado em módulos e o caminho dos módulos escuros. */
export async function qrPath(text) {
  const { encode } = await import('uqr');
  const { size, data } = encode(text, { ecc: 'M', border: 4 });
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return { size, path };
}

/** A função que lê um quadro da câmera. */
export async function loadReader() {
  const mod = await import('jsqr');
  const read = mod.default?.default ?? mod.default;
  return (image) => read(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data || null;
}
