// =============================================================================
// qr: desenhar e ler um QR, com as bibliotecas carregadas só na hora
// =============================================================================
// O QUE FAZ
//   O QR de um convite como um caminho de SVG (uqr) e a leitura de um quadro da câmera (jsQR). As duas bibliotecas
//   vêm sob demanda: quem nunca abre uma sessão não as carrega.
//
// FUNÇÕES
//   qrPath(text): { size, path } dos módulos escuros, com a margem que o leitor precisa.
//   loadNative(): o leitor do sistema, ou null; recebe o vídeo ou a foto inteira e devolve uma promessa do texto, ou null.
//   within(promise): o resultado de uma promessa, ou null se ela falhar ou passar de `WAIT_MS`.
//   pictureOf(image): { bright, sharp } de um quadro: quanto dele estourou, em %, e a nitidez, para o relatório.
//   loadReader(): a função que lê um ImageData e devolve o texto, ou null, sem nunca lançar; `inversion`: 'dontInvert', 'onlyInvert' ou 'attemptBoth'.
//
// DECISÕES E ARMADILHAS
//   - O leitor do sistema (BarcodeDetector) existe no Chromium do Android; os outros navegadores ficam só com o jsQR. Os dois
//     rodam juntos, porque o nativo pode existir e falhar, ou nunca responder (sem os serviços do Google, por
//     exemplo): por isso a espera tem limite.
//   - O jsQR não perdoa desfoque: medido com um convite de cinco endereços, nítido ele lê com 4 pixels por módulo
//     (6 em 6), e com um borrão de 0,5 módulo não lê em tamanho nenhum. Distância que deixa focar vale mais que tamanho.
//   - O QR é sempre escuro sobre claro, mas um navegador que força o tema escuro pode invertê-lo: a câmera alterna a
//     passada normal e a invertida de um quadro para o outro, em vez de pagar as duas em cada um.
//   - ATENÇÃO: o 'onlyInvert' do jsQR 1.4 lança em TODA imagem (ele não calcula a invertida). A câmera morria no segundo quadro e só lia um
//     código que já estivesse no primeiro. A inversão é feita aqui, e um erro da biblioteca vale por "nada neste quadro".
//   - Correção de erro baixa (L) e um tamanho mínimo: numa tela limpa a correção só deixa o desenho mais denso, e o
//     mínimo faz o convite e a resposta saírem com o mesmo desenho, mesmo com mais ou menos endereços. O link do
//     convite, bem mais curto, sai no menor desenho que o leva (33 módulos com a margem deles, contra 53).
// -----------------------------------------------------------------------------

/** O QR de um texto: o lado em módulos e o caminho dos módulos escuros. */
export async function qrPath(text) {
  const { encode } = await import('uqr');
  const { size, data } = encode(text, { ecc: 'L', border: 4, minVersion: text.startsWith('FB') ? 7 : 1 });
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return { size, path };
}

const WAIT_MS = 1500;

/** O resultado de uma promessa, ou null se ela falhar ou demorar demais. */
function within(promise) {
  return Promise.race([promise.catch(() => null), new Promise((resolve) => { setTimeout(resolve, WAIT_MS, null); })]);
}

/** O leitor de QR do sistema, ou null onde ele não existe. */
export async function loadNative() {
  try {
    const formats = await within(window.BarcodeDetector.getSupportedFormats());
    if (!formats?.includes('qr_code')) return null;
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    return (source) => within(detector.detect(source)).then((found) => found?.[0]?.rawValue || null);
  } catch {
    return null;
  }
}

/** Quanto do quadro estourou, em %, e a nitidez (a diferença média entre pixels vizinhos). */
export function pictureOf({ data, width }) {
  let bright = 0;
  let edges = 0;
  const count = data.length / 4;
  for (let i = 0; i < count; i += 1) {
    if (data[i * 4 + 1] >= 250) bright += 1;
    if (i % width) edges += Math.abs(data[i * 4 + 1] - data[i * 4 - 3]);
  }
  return { bright: Math.round((bright / count) * 100), sharp: Math.round((edges / count) * 10) / 10 };
}

/** A função que lê um quadro da câmera. */
export async function loadReader() {
  const mod = await import('jsqr');
  const read = mod.default?.default ?? mod.default;
  return ({ data, width, height }, inversion = 'dontInvert') => {
    const flip = inversion === 'onlyInvert';
    try {
      return read(flip ? data.map((v) => 255 - v) : data, width, height, { inversionAttempts: flip ? 'dontInvert' : inversion })?.data || null;
    } catch {
      return null;
    }
  };
}
