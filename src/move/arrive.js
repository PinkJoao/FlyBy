// =============================================================================
// arrive: a página que recebe quem vem do endereço antigo (move.html)
// =============================================================================
// O QUE FAZ
//   O lado novo da mudança (wire.js): manda uma chave, junta os pedaços, grava (takeIn.js) e leva a pessoa à página que ela queria.
//
// FUNÇÕES
//   answer(word, rest): o passo que o `#` pede. startOver(): volta ao endereço antigo, que recomeça. trouble(e): algo não deu certo, com o caminho
//   de volta.
//
// DECISÕES E ARMADILHAS
//   - É uma página à parte, e não uma rota: são várias idas e voltas, e cada uma abriria o app inteiro.
//   - Só entra o que responde a uma chave mandada daqui, e a chave só vai para OLD: um site estranho não põe fichas no FlyBy de ninguém.
//   - ATENÇÃO: uma mudança interrompida (a pessoa saiu da janela, e o celular a recarregou sem o `#`) recomeça. Seguir para o app abria a tela
//     vazia sem dizer nada, e parecia que as fichas tinham sumido (visto no Samsung Internet).
//   - Recomeça TRIES vezes por aba; depois mostra o que houve, para nunca ficar indo e vindo.
// -----------------------------------------------------------------------------

import { OLD } from './welcome';
import { forget, go, here, keep, kept, moving, newId, newKeys, publicOf, sharedKey, sweep, unseal } from './wire';

const TRIES = 3;
const COUNT = 'flyby:tries';
const say = document.querySelector('#boot p');

/** Algo não deu certo. */
function trouble(e) {
  console.error('Failed to move', e);
  document.body.classList.add('stuck');
  say.textContent = 'Your characters could not be moved yet. They are safe at the old address.';
  document.getElementById('again').onclick = () => go(`${OLD}/`);
  document.getElementById('file').onclick = () => go(`${OLD}/#file`);
}

/** Volta ao endereço antigo, que recomeça ou, já mudado, traz a pessoa ao app. */
function startOver() {
  const n = Number(sessionStorage.getItem(COUNT)) + 1;
  sessionStorage.setItem(COUNT, n > TRIES ? 0 : n);
  if (n > TRIES) throw new Error('The move keeps starting over');
  return go(`${OLD}/`);
}

/** O passo que o `#` pede. */
async function answer(word, rest) {
  if (word === 'hi') {
    const [nonce, theme] = rest.split('.');
    if (['dark', 'light', 'paper'].includes(theme)) sessionStorage.setItem('flyby:theme', theme);
    const keys = await newKeys();
    const id = newId();
    await sweep();
    await keep(`${id} move`, { key: keys.privateKey });
    return go(`${OLD}/#key=${await publicOf(keys)}.${id}.${nonce}`);
  }
  if (word === 'home') return go(here(decodeURIComponent(rest)));
  if (word !== 'part') return startOver();
  const [at, id, pub, iv, total, text] = rest.split('.');
  const move = await kept(`${id} move`);
  if (!move) return startOver();
  const [i, n] = [Number(at), Number(total)];
  say.textContent = moving(i, n);
  await keep(`${id} ${i}`, text);
  if (i + 1 < n) return go(`${OLD}/#next=${i + 1}.${id}`);
  const parts = [];
  for (let k = 0; k < n; k += 1) parts.push(await kept(`${id} ${k}`));
  if (parts.includes(undefined)) return startOver();
  const raw = await unseal(iv, parts.join(''), await sharedKey(move.key, pub));
  const { takeIn } = await import('./takeIn');
  await takeIn(raw);
  await forget();
  sessionStorage.removeItem(COUNT);
  return go(`${OLD}/#done=${id}`);
}

const [, word, rest = ''] = /^#(\w+)=?(.*)$/s.exec(location.hash) ?? [];
history.replaceState(null, '', location.pathname);
answer(word, rest).catch(trouble);
