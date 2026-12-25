// =============================================================================
// nearby: a permissão "Dispositivos próximos" do Android 17, sem a qual o navegador não fala com o outro aparelho
// =============================================================================
// O QUE FAZ
//   Diz se este aparelho precisa da permissão e se o navegador sabe pedi-la, e provoca o pedido onde ele existe.
//
// FUNÇÕES
//   needOf(facts): do `userAgentData`: null (não precisa), 'ask' (o navegador pede) ou 'steps' (só pelas configurações).
//   nearbyNeed(): o mesmo para este aparelho; null depois de uma ligação que deu certo nele.
//   nearbyWorks(): guarda que a ligação já funcionou aqui.
//   askNearby(address): faz o navegador mostrar o pedido; resolve quando a tentativa acaba, sem dizer a resposta.
//
// DECISÕES E ARMADILHAS
//   - Página nenhuma pede esta permissão por comando. O Chromium mostra o pedido quando uma busca a um endereço local é
//     barrada pelo Android, a partir do 152 (`RequestPlatformLocalNetworkPermission`, lido no código; DDL-0439). A ligação
//     WebRTC sozinha não o provoca: os pacotes somem calados.
//   - O endereço buscado não precisa existir: o Android barra antes de sair do aparelho. A porta é alta e sem uso, para não
//     falar com nada de verdade na rede.
//   - A busca falha com a permissão ou sem ela, então a resposta não serve de sinal; o que prova é ligar.
//   - Só no Android 17 ou mais novo: nos outros a busca só criaria um pedido à toa.
// -----------------------------------------------------------------------------

const ANDROID = 17;
const ASKS_SINCE = 152;
const OK_KEY = 'flyby-nearby-ok';
const PORT = 50017;

/** O que este aparelho precisa, pelo que o navegador diz dele. */
export function needOf(facts) {
  if (facts?.platform !== 'Android' || !(parseInt(facts.platformVersion, 10) >= ANDROID)) return null;
  const chromium = facts.fullVersionList?.find((b) => b.brand === 'Chromium');
  return parseInt(chromium?.version, 10) >= ASKS_SINCE ? 'ask' : 'steps';
}

/** O que falta neste aparelho: null, 'ask' ou 'steps'. */
export async function nearbyNeed() {
  try {
    if (localStorage.getItem(OK_KEY)) return null;
  } catch { /* sem armazenamento, só repete o aviso */ }
  const facts = await navigator.userAgentData?.getHighEntropyValues(['platformVersion', 'fullVersionList']).catch(() => null);
  return needOf(facts);
}

/** Guarda que a ligação já funcionou neste aparelho. */
export function nearbyWorks() {
  try {
    localStorage.setItem(OK_KEY, '1');
  } catch { /* sem armazenamento, só repete o aviso */ }
}

/** Provoca o pedido do navegador com uma busca a um endereço local. */
export async function askNearby(address = '192.168.0.1') {
  await fetch(`http://${address}:${PORT}/`, { mode: 'no-cors', credentials: 'omit', cache: 'no-store', targetAddressSpace: 'local' }).catch(() => {});
}
