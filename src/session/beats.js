// =============================================================================
// beats: o tempo do que a mesa mostra a mais de uma pessoa
// =============================================================================
// O QUE FAZ
//   Os tempos dos avisos da sessão num lugar só, iguais nos dois aparelhos, e a lista dos avisos abertos no aparelho dos outros.
//
// FUNÇÕES
//   READ_MS: o que só se lê (errou). REACT_MS: o que ainda se pode reagir ou desfazer. readTime(lines): o tempo de um aviso, maior se o texto é longo.
//   RENEW_MS, STALE_MS: de quanto em quanto um aviso sem prazo diz que segue aberto, e quando se deixa de acreditar nele.
//   seeWatch(list, w): a lista com um aviso que abriu, mudou ou acabou. { id, who, ms, end }: `ms` null é sem prazo; `end` é 'passed' (some), ou
//     'reacted' (com `what`, a reação) e 'undone', que ficam à vista por READ_MS. `choosing`: escolhe uma reação, e o prazo para.
//   watchLife(w): por quanto tempo ele fica na lista sem notícia.
//   Por dentro: `n`, um número novo a cada notícia, que recomeça a barra e o prazo.
//
// DECISÕES E ARMADILHAS
//   - Só o que apenas informa some sozinho; o que pede uma rolagem ou uma decisão espera a pessoa.
//   - Vai a duração, nunca a hora: os relógios dos aparelhos não batem.
//   - A notícia não é numerada (session/tray): atrasada ela mentiria. Por isso o aviso sem prazo se repete, e caduca sem repetição.
// -----------------------------------------------------------------------------

export const READ_MS = 4000;
export const REACT_MS = 8000;
export const RENEW_MS = 5000;
export const STALE_MS = 12_000;
const LONGEST_MS = 20_000;
const LETTER_MS = 60;
const GRACE_MS = 1500;

let n = 0;

/** O tempo de um aviso com estas linhas. */
export const readTime = (lines = []) => Math.min(LONGEST_MS, Math.max(REACT_MS, lines.filter(Boolean).join(' ').length * LETTER_MS));

/** Os avisos abertos nos outros aparelhos, com mais uma notícia. */
export function seeWatch(list, w) {
  const old = list.find((x) => x.id === w.id);
  const rest = list.filter((x) => x.id !== w.id);
  if (w.end && (!old || old.end)) return list;
  if (w.end === 'passed') return rest;
  n += 1;
  return [...rest, { ...old, ...w, choosing: !!w.choosing, end: w.end ?? null, n }];
}

/** Por quanto tempo um aviso fica na lista sem notícia. */
export const watchLife = (w) => (w.end ? READ_MS : w.ms == null ? STALE_MS : w.ms + GRACE_MS);
