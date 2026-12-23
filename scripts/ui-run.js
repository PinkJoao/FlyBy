// =============================================================================
// ui-run: a rotina dos testes de interface, rápida ou completa, com o relatório (U6)
// =============================================================================
// O QUE FAZ
//   Uso: node scripts/ui-run.js quick|night   (ou `npm run test:ui:quick`, `npm run test:ui:night`)
//   quick: U0 (com a aventura modelo do mestre, DDL-0371, e a ligação entre dois aparelhos, DDL-0423), o lint das telas do mestre (u1-dm, DDL-0419), U2 e a
//     comparação por imagem (U6), sobre o build que já existe:
//     minutos, para antes de um push
//          que muda a tela.
//   night: o build e todas as fases (U0 a U6) nos dois tamanhos, e o fuzz de sessão no motor
//          (`scripts/fuzz-session.js`): horas, para a rodada noturna.
//   Depois de cada uma, `scripts/ui-coverage.js` junta o resultado ao histórico e reescreve `testing/UI-COVERAGE.md`,
//   mesmo quando um teste falhou. Sai com o código do Playwright (e do fuzz, no night).
//
// FUNÇÕES
//   run(cmd, args, env): roda um comando com a saída na tela; devolve o código.
//
// DECISÕES E ARMADILHAS
//   - Local, não no GitHub Actions (T2 do plano, DDL-0330): os minutos de Actions de um repositório privado não cabem
//     a matriz, e a cópia local do 5e.tools só existe no PC.
//   - O quick não faz o build (`UI_SKIP_BUILD=1`): quem muda a tela faz o build antes; o night faz.
//   - Nada de commit nem push aqui: o relatório fica no disco para a próxima sessão levar junto (todo push publica).
//   - Pare o servidor de desenvolvimento antes do night: o build e o `npm ci` disputam arquivos com ele (§6.1).
//   - O número de workers é o da configuração (os núcleos lógicos menos 2, DDL-0412), não mais 6 fixos aqui.
// -----------------------------------------------------------------------------

import { spawnSync } from 'node:child_process';
import process from 'node:process';

const MODE = process.argv[2];
const SETS = {
  quick: { files: ['u0.spec.js', 'u0-adventure.spec.js', 'u0-session.spec.js', 'u1-dm.spec.js', 'u2.spec.js', 'u2-riders.spec.js', 'u6-visual.spec.js'], build: false, fuzz: false },
  night: { files: [], build: true, fuzz: true },
};

/** Roda um comando com a saída na tela; devolve o código. */
function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  return r.status ?? 1;
}

const set = SETS[MODE];
if (!set) {
  console.error('uso: node scripts/ui-run.js quick|night');
  process.exit(2);
}
const started = Date.now();
const env = set.build ? {} : { UI_SKIP_BUILD: '1' };
const ui = run('npx', ['playwright', 'test', '-c', 'testing/ui/playwright.config.js', ...set.files], env);
const cov = run('npx', ['vite-node', 'scripts/ui-coverage.js', ...(set.files.length ? [] : ['--prune'])]);
const fuzz = set.fuzz ? run('npx', ['vite-node', 'scripts/fuzz-session.js']) : 0;
console.log(`ui-run ${MODE}: interface ${ui === 0 ? 'ok' : 'com falha'}, relatório ${cov === 0 ? 'escrito' : 'com erro'}${set.fuzz ? `, fuzz ${fuzz === 0 ? 'ok' : 'com falha'}` : ''}, ${Math.round((Date.now() - started) / 60000)} min`);
process.exit(ui || cov || fuzz);
