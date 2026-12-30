// =============================================================================
// arrive: a página que recebe quem vem do endereço antigo (move.html)
// =============================================================================
// O QUE FAZ
//   O lado novo da mudança (wire.js): manda uma chave, junta os pedaços, grava (takeIn.js) e leva a pessoa à página que ela queria.
//
// FUNÇÕES
//   answer(word, rest): o passo que o `#` pede. trouble(e): algo não deu certo, com o caminho de volta.
//
// DECISÕES E ARMADILHAS
//   - É uma página à parte, e não uma rota: são várias idas e voltas, e cada uma abriria o app inteiro.
//   - Só entra o que responde a uma chave mandada daqui, e a chave só vai para OLD: um site estranho não põe fichas no FlyBy de ninguém.
//   - ATENÇÃO: OLD é fixo no código; vindo do endereço, qualquer site poderia dizer que é o antigo.
// -----------------------------------------------------------------------------

import { forget, go, here, keep, kept, newKeys, publicOf, sharedKey, toText, unseal } from './wire';

const OLD = globalThis.__flybyOld ?? 'https://flyby-hub.web.app';
const say = document.querySelector('#boot p');

/** Algo não deu certo. */
function trouble(e) {
  console.error('Failed to move', e);
  document.body.classList.add('stuck');
  say.textContent = 'Your characters could not be moved yet. They are safe at the old address.';
  document.getElementById('again').onclick = () => go(`${OLD}/`);
  document.getElementById('file').onclick = () => go(`${OLD}/#file`);
}

/** O passo que o `#` pede. */
async function answer(word, rest) {
  if (word === 'hi') {
    const [nonce, theme] = rest.split('.');
    if (['dark', 'light', 'paper'].includes(theme)) sessionStorage.setItem('flyby:theme', theme);
    const keys = await newKeys();
    const id = toText(crypto.getRandomValues(new Uint8Array(12)));
    await forget();
    await keep('move', { id, key: keys.privateKey });
    return go(`${OLD}/#key=${await publicOf(keys)}.${id}.${nonce}`);
  }
  if (word === 'home') return go(here(decodeURIComponent(rest)));
  if (word !== 'part') return go('/');
  const [at, id, pub, iv, total, text] = rest.split('.');
  const move = await kept('move');
  if (!move || move.id !== id) return go('/');
  const [i, n] = [Number(at), Number(total)];
  if (n > 1) say.textContent = `Moving your characters: ${i + 1} of ${n}`;
  await keep(`part ${i}`, text);
  if (i + 1 < n) return go(`${OLD}/#next=${i + 1}.${id}`);
  const parts = [];
  for (let k = 0; k < n; k += 1) parts.push(await kept(`part ${k}`));
  const raw = await unseal(iv, parts.join(''), await sharedKey(move.key, pub));
  const { takeIn } = await import('./takeIn');
  await takeIn(raw);
  await forget();
  return go(`${OLD}/#done=${id}`);
}

const [, word, rest = ''] = /^#(\w+)=?(.*)$/s.exec(location.hash) ?? [];
history.replaceState(null, '', location.pathname);
answer(word, rest).catch(trouble);
