// =============================================================================
// ui-run: a rotina dos testes de interface, rápida ou completa, com o relatório (U6)
// =============================================================================
// O QUE FAZ
//   Uso: node scripts/ui-run.js quick|night|engines   (ou `npm run test:ui:quick`, `:night`, `:engines`)
//   quick: U0 (com a aventura modelo do mestre, DDL-0371, e a ligação entre dois aparelhos, DDL-0423), o lint das telas do mestre (u1-dm, DDL-0419), U2 e a
//     comparação por imagem (U6):
//     minutos, para antes de um push
//          que muda a tela.
//   night: o build e todas as fases (U0 a U6) nos dois tamanhos, e o fuzz de sessão no motor
//          (`scripts/fuzz-session.js`): horas, para a rodada noturna.
//   engines: a U0 e as telas do mestre no Firefox e no WebKit (o motor do Safari); o night
//          termina com ela (DDL-0426).
//   Depois do quick e do night, `scripts/ui-coverage.js` junta o resultado ao histórico e reescreve `testing/UI-COVERAGE.md`,
//   mesmo quando um teste falhou. Sai com o código do Playwright (e do fuzz, no night).
//
// FUNÇÕES
//   run(cmd, args, env): roda um comando com a saída na tela; devolve o código.
//   engines(): a rodada de cada um dos outros motores; devolve o pior código.
//   fresh(): faz o build se o que existe é mais velho que o código; sai se ele falhar.
//   newest(path): a data do arquivo mais novo de um caminho.
//
// DECISÕES E ARMADILHAS
//   - Local, não no GitHub Actions (T2 do plano, DDL-0330): os minutos de Actions de um repositório privado não cabem
//     a matriz, e a cópia local do 5e.tools só existe no PC.
//   - O quick e o engines só fazem o build quando o `dist` é mais velho que o código. Antes confiavam em quem chamava, e uma
//     rodada inteira passou sobre o build anterior, sem a mudança que ia ser publicada (2026-12-24, DDL-0444).
//   - O Firefox e o WebKit não entram no histórico de cobertura (as chaves são as mesmas do Chromium) nem na comparação
//     por imagem (cada motor desenha a letra do seu jeito). Instalar: `npx playwright install firefox webkit`.
//   - Nada de commit nem push aqui: o relatório fica no disco para a próxima sessão levar junto (todo push publica).
//   - Pare o servidor de desenvolvimento antes do night: o build e o `npm ci` disputam arquivos com ele (§6.1).
//   - O número de workers é o da configuração (os núcleos lógicos menos 2, DDL-0412), não mais 6 fixos aqui.
// -----------------------------------------------------------------------------

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import process from 'node:process';

const MODE = process.argv[2];
const SETS = {
  quick: { files: ['u0.spec.js', 'u0-adventure.spec.js', 'u0-session.spec.js', 'u0-join.spec.js', 'u0-portraits.spec.js', 'u0-table.spec.js', 'u0-asks.spec.js', 'u0-acts.spec.js', 'u0-strikes.spec.js', 'u0-timing.spec.js', 'u0-turn.spec.js', 'u0-campaign.spec.js', 'u0-code.spec.js', 'u0-checks.spec.js', 'u0-party.spec.js', 'u0-motion.spec.js', 'u0-result.spec.js', 'u0-living.spec.js', 'u1-dm.spec.js', 'u2.spec.js', 'u2-riders.spec.js', 'u6-visual.spec.js'], build: false, fuzz: false },
  night: { files: [], build: true, fuzz: true },
};

/** Roda um comando com a saída na tela; devolve o código. */
function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  return r.status ?? 1;
}

/** A data do arquivo mais novo de um caminho. */
function newest(path) {
  const st = statSync(path);
  return st.isDirectory() ? Math.max(0, ...readdirSync(path).map((f) => newest(`${path}/${f}`))) : st.mtimeMs;
}

/** O build em dia com o código. */
function fresh() {
  const code = Math.max(...['src', 'public', 'index.html', 'vite.config.js', 'package-lock.json'].map(newest));
  if (existsSync('dist/index.html') && newest('dist/index.html') > code) return;
  console.log('ui-run: o build é mais velho que o código; refazendo');
  if (run('npm', ['run', 'build']) !== 0) process.exit(1);
}

/** A U0 e as telas do mestre em cada um dos outros motores. */
function engines() {
  const files = ['u0.spec.js', 'u0-adventure.spec.js', 'u0-session.spec.js', 'u0-join.spec.js', 'u0-portraits.spec.js', 'u0-table.spec.js', 'u0-asks.spec.js', 'u0-acts.spec.js', 'u0-strikes.spec.js', 'u0-timing.spec.js', 'u0-turn.spec.js', 'u0-campaign.spec.js', 'u0-code.spec.js', 'u0-checks.spec.js', 'u0-party.spec.js', 'u0-motion.spec.js', 'u0-result.spec.js', 'u0-living.spec.js', 'u1-dm.spec.js'];
  const codes = ['firefox', 'webkit'].map((name) => {
    const code = run('npx', ['playwright', 'test', '-c', 'testing/ui/playwright.config.js', ...files], { UI_SKIP_BUILD: '1', UI_ENGINE: name });
    console.log(`ui-run engines: ${name} ${code === 0 ? 'ok' : 'com falha'}`);
    return code;
  });
  return Math.max(...codes);
}

if (MODE === 'engines') {
  fresh();
  process.exit(engines());
}
const set = SETS[MODE];
if (!set) {
  console.error('uso: node scripts/ui-run.js quick|night|engines');
  process.exit(2);
}
const started = Date.now();
if (!set.build) fresh();
const env = set.build ? {} : { UI_SKIP_BUILD: '1' };
const ui = run('npx', ['playwright', 'test', '-c', 'testing/ui/playwright.config.js', ...set.files], env);
const cov = run('npx', ['vite-node', 'scripts/ui-coverage.js', ...(set.files.length ? [] : ['--prune'])]);
const others = MODE === 'night' ? engines() : 0;
const fuzz = set.fuzz ? run('npx', ['vite-node', 'scripts/fuzz-session.js']) : 0;
console.log(`ui-run ${MODE}: interface ${ui === 0 ? 'ok' : 'com falha'}, relatório ${cov === 0 ? 'escrito' : 'com erro'}${set.fuzz ? `, fuzz ${fuzz === 0 ? 'ok' : 'com falha'}, outros motores ${others === 0 ? 'ok' : 'com falha'}` : ''}, ${Math.round((Date.now() - started) / 60000)} min`);
process.exit(ui || cov || others || fuzz);
