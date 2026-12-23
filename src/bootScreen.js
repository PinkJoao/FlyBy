// =============================================================================
// bootScreen: a tela de abertura (o logo do index.html) e quem a segura
// =============================================================================
// O QUE FAZ
//   O `#boot` do index.html aparece antes de o código chegar, e fica até a primeira página estar pronta: uma tela só no
//   lugar das três de antes (em branco, "Updating Compendiums…" e "Loading…"; DDL-0428). Quem ainda espera a SEGURA, e
//   ela sai quando ninguém mais segura. O portão de dados (App, em `checking`) e a espera das páginas (PageLoading) a
//   seguram pelo BootHold.
//
// FUNÇÕES
//   holdBoot({ reopen }, doc?): segura a tela; devolve a função que solta. Com `reopen`, traz de volta a tela que já saiu
//     (a troca da fonte de dados); sem, uma espera no meio do uso não a mostra.
//   bootShowing(doc?): a tela está à frente agora (o useWaiting não conta o que ela cobre).
//   release(doc): solta e agenda a conferência.
//   settle(doc): esconde a tela se ninguém a segura.
//
// DECISÕES E ARMADILHAS
//   - A conferência espera um temporizador: o portão solta e a página nova segura no mesmo commit do React, e entre os
//     dois a tela não pode piscar.
//   - O elemento nunca é removido, só escondido (`.gone`: esmaece e sai do alcance do toque na hora).
//   - A tela parada ("Loading FlyBy…" embaixo do logo) aparece sozinha depois de 2,5 s, pelo CSS do index.html: vale também
//     antes de o código chegar, numa rede lenta.
// -----------------------------------------------------------------------------

let holds = 0;

/** Esconde a tela se ninguém a segura. */
function settle(doc) {
  if (holds === 0) doc.getElementById('boot')?.classList.add('gone');
}

/** A tela de abertura está à frente agora? */
export function bootShowing(doc = document) {
  const el = doc.getElementById('boot');
  return !!el && !el.classList.contains('gone');
}

/** Solta e agenda a conferência. */
function release(doc) {
  holds -= 1;
  setTimeout(() => settle(doc), 0);
}

/** Segura a tela de abertura; devolve a função que solta. */
export function holdBoot({ reopen = false } = {}, doc = document) {
  holds += 1;
  if (reopen) doc.getElementById('boot')?.classList.remove('gone');
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    release(doc);
  };
}
