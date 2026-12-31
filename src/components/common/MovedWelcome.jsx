// =============================================================================
// MovedWelcome: o recado de quem acabou de chegar do endereço antigo
// =============================================================================
// O QUE FAZ
//   Na primeira vez que o app abre depois da mudança (src/move), diz que ele tem um endereço novo, o que veio junto e, para quem usava o
//   app instalado, que o ícone antigo precisa ser trocado. Não desenha nada: abre a janela comum.
//
// FUNÇÕES
//   MovedWelcome(): o componente. movedText(news, host, samsung): o texto. Por dentro: count(n, one): "1 character", "3 characters".
//
// DECISÕES E ARMADILHAS
//   - O ícone antigo segue levando ao app novo, mesmo com o endereço antigo fora do ar (visto num Android): ninguém precisa trocar com pressa.
//   - No Samsung Internet, o Android pede para o Google verificar o app antes de instalar: sem o aviso, a pessoa desistiria no meio.
//   - Outra janela do app, aberta e vazia enquanto a mudança corria, se recarrega na tela inicial: a lista é lida uma vez só, e ela seguia
//     vazia com as fichas já gravadas.
//   - O recado é apagado ao ser lido: aparece uma vez só, também com o StrictMode montando duas vezes.
// -----------------------------------------------------------------------------

import { useEffect } from 'react';
import { isSamsungInternet } from '../../installHint';
import { WELCOME } from '../../move/welcome';
import { alert } from './dialog';

const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** O texto da janela. */
function movedText({ characters, campaigns, installed, failed = [] }, host, samsung = false) {
  const came = [characters && count(characters, 'character'), campaigns && count(campaigns, 'campaign')].filter(Boolean);
  return [
    `The app now lives at ${host}.${came.length ? ` Your ${came.join(' and ')} came with you, and the old address brings you here.` : ''}`,
    installed && `The FlyBy icon on your device keeps working: it opens the old address, which brings you here. To have the new one, install the app again from your browser menu${samsung ? ' (your phone may ask to check it first)' : ''}, then remove the old icon.`,
    failed.length > 0 && `These could not come, and are still at the old address: ${failed.join(', ')}. Open flyby-hub.web.app/#file to save them in a file, and bring it in with Import.`,
  ].filter(Boolean).join('\n\n');
}

/** O recado, uma vez só. */
export default function MovedWelcome() {
  useEffect(() => {
    try {
      const news = JSON.parse(localStorage.getItem(WELCOME));
      localStorage.removeItem(WELCOME);
      if (news) alert({ title: 'FlyBy has a new address', message: movedText(news, location.host, isSamsungInternet(navigator.userAgent)) });
    } catch { /* sem armazenamento, não há recado */ }
    const arrived = (e) => e.key === WELCOME && e.newValue && location.pathname === '/' && location.reload();
    addEventListener('storage', arrived);
    return () => removeEventListener('storage', arrived);
  }, []);
  return null;
}
