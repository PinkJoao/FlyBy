// =============================================================================
// qr: desenhar e ler um QR, com as bibliotecas carregadas só na hora
// =============================================================================
// O QUE FAZ
//   O QR de um convite como um caminho de SVG (uqr) e a leitura de um quadro da câmera (jsQR). As duas bibliotecas
//   vêm sob demanda: quem nunca abre uma sessão não as carrega.
//
// FUNÇÕES
//   qrPath(text): { size, path } dos módulos escuros, com a margem que o leitor precisa.
//   loadReader(): a função que lê um ImageData e devolve o texto, ou null; `inversion` é a passada do jsQR.
//
// DECISÕES E ARMADILHAS
//   - O leitor nativo (BarcodeDetector) não existe em todo navegador; um caminho só é o que dá para testar.
//   - O QR é sempre escuro sobre claro, mas um navegador que força o tema escuro pode invertê-lo: a câmera alterna a
//     passada normal e a invertida de um quadro para o outro, em vez de pagar as duas em cada um.
//   - Correção de erro baixa (L) e um tamanho mínimo: numa tela limpa a correção só deixa o desenho mais denso, e o
//     mínimo faz o convite e a resposta saírem com o mesmo desenho, mesmo com mais ou menos endereços.
// -----------------------------------------------------------------------------

/** O QR de um texto: o lado em módulos e o caminho dos módulos escuros. */
export async function qrPath(text) {
  const { encode } = await import('uqr');
  const { size, data } = encode(text, { ecc: 'L', border: 4, minVersion: 7 });
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return { size, path };
}

/** A função que lê um quadro da câmera. */
export async function loadReader() {
  const mod = await import('jsqr');
  const read = mod.default?.default ?? mod.default;
  return (image, inversion = 'dontInvert') => read(image.data, image.width, image.height, { inversionAttempts: inversion })?.data || null;
}
