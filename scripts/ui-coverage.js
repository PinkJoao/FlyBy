// =============================================================================
// ui-coverage: o relatório dos testes de interface, por fase e por ficha (U6)
// =============================================================================
// O QUE FAZ
//   Uso: npx vite-node scripts/ui-coverage.js [--results=<arquivo>] [--prune] [--no-write]
//   Lê o relatório JSON da última rodada do Playwright (`test-results/ui-data/results.json`), junta ao histórico
//   `testing/ui-coverage.json` (a última situação de cada teste, com a data) e escreve `testing/UI-COVERAGE.md`: cada
//   fase com quantos testes passaram, falharam ou foram pulados e quando rodaram por último; cada ficha de teste
//   (modelos do SRD, legados, arquétipos) com o que cada fase disse dela; e o resumo por classe que a régua do
//   lançamento lê (`scripts/release-bar.js`, a coluna "UI").
//
// FUNÇÕES
//   sheets(): as fichas de teste por id, com a classe e a subclasse.
//   phaseOf(file): a fase de um arquivo de spec (U0 a U6).
//   collect(results): os testes de uma rodada, como { chave, fase, título, projeto, situação, duração, data }.
//   sheetOf(title, ids): a ficha que um título de teste cita, ou null.
//   summary(store): o resumo por fase, por ficha e por classe.
//   render(sum, store): o markdown.
//
// DECISÕES E ARMADILHAS
//   - O histórico guarda a ÚLTIMA situação de cada teste (arquivo, título e projeto): uma rodada rápida atualiza só o
//     que rodou, e o relatório diz a data de cada fase. Com `--prune` (a rodada completa, o night), o teste de um
//     arquivo que rodou e não está mais nele sai do histórico; sem ele, uma rodada parcial (`U4_ONLY`) não apaga nada.
//   - Um teste pulado (o `test.skip` do projeto que não se aplica) não conta para a ficha.
//   - A classe passa na tela quando toda ficha dela que tem teste passou em tudo; o guia de criação da U3 (um teste
//     por classe, pelo nome) conta para a classe também.
//   - `fullRunAt` é a data da última rodada COMPLETA (a que passa `--prune`, o night): o manual pede uma por semana, à
//     mão, e a sessão que começa confere essa linha do relatório (DDL-0353).
//   - O histórico e o relatório entram no repositório (privado: os legados e os arquétipos são de fora do SRD).
// -----------------------------------------------------------------------------

import fs from 'node:fs';
import process from 'node:process';
import { snapshotVersion } from './lib/loadDb.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const RESULTS = args.results ?? 'test-results/ui-data/results.json';
const STORE = 'testing/ui-coverage.json';
const OUT = 'testing/UI-COVERAGE.md';
const PHASES = {
  U0: 'infraestrutura (a ficha e o jogo abrem, sem erro)',
  U1: 'formatação de cada tela, três temas, desktop e celular',
  U2: 'o que o motor deriva aparece com o mesmo número',
  U3: 'o guia de criação e o de nível, a lista de cada seletor',
  U4: 'cada ação do jogo usada, o gasto e o desfazer',
  U5: 'sessões longas pelos invariantes',
  U6: 'comparação por imagem de 10 telas fixas',
};

/** As fichas de teste por id, com a classe e a subclasse. */
function sheets() {
  const read = (p, kind) => {
    if (!fs.existsSync(p)) return [];
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    return (Array.isArray(raw) ? raw : Object.values(raw)).map((c) => ({ id: c.id, kind, classId: c.classes?.[0]?.classId, subclass: c.classes?.[0]?.subclassId ? `${c.classes[0].subclassId}|${c.classes[0].subclassSource ?? ''}` : null }));
  };
  const list = [...read('src/dev/playModels.json', 'modelo'), ...read('testing/play-models/legacy-characters.json', 'legado'), ...read('testing/feature-audit/check-archetypes.json', 'arquétipo'), ...read('testing/ui-sheets.json', 'cobertura')]
    .map((s) => (s.id.startsWith('model-bs-') ? { ...s, kind: 'beyond SRD' } : s));
  return new Map(list.map((s) => [s.id, s]));
}

/** A fase de um arquivo de spec (U0 a U6). */
const phaseOf = (file) => {
  const m = /u(\d)/.exec(String(file).split(/[\\/]/).pop() ?? '');
  return m ? `U${m[1]}` : null;
};

/** Os testes de uma rodada. */
function collect(results) {
  const out = [];
  const walk = (suite, file) => {
    const f = suite.file ?? file;
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const last = (t.results ?? []).at(-1);
        out.push({
          key: `${f}|${spec.title}|${t.projectName}`,
          file: f,
          phase: phaseOf(f),
          title: spec.title,
          project: t.projectName,
          status: t.status === 'skipped' ? 'skipped' : t.status === 'expected' || t.status === 'flaky' ? 'passed' : 'failed',
          duration: last?.duration ?? 0,
          at: last?.startTime ?? results.stats?.startTime ?? new Date().toISOString(),
        });
      }
    }
    for (const s of suite.suites ?? []) walk(s, f);
  };
  for (const s of results.suites ?? []) walk(s, s.file);
  return out;
}

/** A ficha que um título de teste cita, ou null. */
function sheetOf(title, ids) {
  const first = String(title).split(' ')[0];
  if (ids.has(first)) return first;
  const m = /model-[\w-]+|arch2?-[\w-]+|sub-[\w-]+/.exec(title);
  return m && ids.has(m[0]) ? m[0] : null;
}

/** O resumo por fase, por ficha e por classe. */
function summary(store, ids) {
  const phases = {};
  const bySheet = new Map();
  const byClass = new Map();
  for (const t of Object.values(store.tests)) {
    const p = (phases[t.phase] ??= { passed: 0, failed: 0, skipped: 0, ms: 0, last: null });
    p[t.status] += 1;
    p.ms += t.duration;
    if (!p.last || t.at > p.last) p.last = t.at;
    if (t.status === 'skipped') continue;
    const id = sheetOf(t.title, ids);
    if (id) {
      const row = bySheet.get(id) ?? {};
      const cell = (row[t.phase] ??= { passed: 0, failed: 0 });
      cell[t.status] += 1;
      bySheet.set(id, row);
    } else if (t.phase === 'U3') {
      const cls = /^([A-Z][a-z]+) \(/.exec(t.title)?.[1]?.toLowerCase();
      if (cls) {
        const c = byClass.get(cls) ?? { sheets: 0, ok: 0, failed: 0, guide: null };
        c.guide = t.status;
        byClass.set(cls, c);
      }
    }
  }
  for (const [id, row] of bySheet) {
    const s = ids.get(id);
    if (!s?.classId) continue;
    const c = byClass.get(s.classId) ?? { sheets: 0, ok: 0, failed: 0, guide: null };
    c.sheets += 1;
    if (Object.values(row).every((cell) => !cell.failed)) c.ok += 1;
    else c.failed += 1;
    byClass.set(s.classId, c);
  }
  const subclasses = {};
  for (const [id, row] of bySheet) {
    const s = ids.get(id);
    if (!s?.subclass) continue;
    const ok = Object.values(row).every((cell) => !cell.failed);
    subclasses[`${s.classId}|${s.subclass}`] = subclasses[`${s.classId}|${s.subclass}`] === false ? false : ok;
  }
  return { phases, bySheet, byClass, subclasses };
}

/** O markdown. */
function render(sum, ids, store) {
  const day = (iso) => (iso ? String(iso).slice(0, 10) : '-');
  const lines = [
    '# Cobertura dos testes de interface',
    '',
    'Gerado por `npx vite-node scripts/ui-coverage.js` depois de uma rodada de `npm run test:ui` (DDL-0351). Cada teste',
    'guarda a última situação dele (`testing/ui-coverage.json`): uma rodada rápida atualiza só a parte dela, e a data',
    'de cada fase diz quando ela rodou por último. O plano e o que cada fase prova estão em `docs/UI-TEST-PLAN.md`.',
    '',
    `Espelho do 5etools: ${store.version ?? '?'}`,
    '',
    `Última rodada completa (\`npm run test:ui:night\`): ${store.fullRunAt ? day(store.fullRunAt) : 'nunca'}. O manual pede uma por semana (AGENTS.md, Regras deste projeto).`,
    '',
    '## Por fase',
    '',
    '| Fase | O que prova | Passaram | Falharam | Pulados | Tempo somado | Última rodada |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const [ph, what] of Object.entries(PHASES)) {
    const p = sum.phases[ph];
    if (!p) {
      lines.push(`| ${ph} | ${what} | - | - | - | - | nunca |`);
      continue;
    }
    lines.push(`| ${ph} | ${what} | ${p.passed} | ${p.failed} | ${p.skipped} | ${Math.round(p.ms / 60000)} min | ${day(p.last)} |`);
  }
  lines.push('', '## Por classe', '', 'A classe passa na tela quando toda ficha dela com teste passou em tudo; a coluna Guia é o guia de criação da U3.', '');
  lines.push('| Classe | Fichas | Passaram | Falharam | Guia (U3) |', '|---|---|---|---|---|');
  for (const [cls, c] of [...sum.byClass].sort()) lines.push(`| ${cls} | ${c.sheets} | ${c.ok} | ${c.failed} | ${c.guide === 'passed' ? 'ok' : c.guide ?? '-'} |`);
  const failing = [...sum.bySheet].filter(([, row]) => Object.values(row).some((cell) => cell.failed));
  lines.push('', '## Fichas com falha', '');
  if (!failing.length) lines.push('Nenhuma.');
  for (const [id, row] of failing) lines.push(`- ${id}: ${Object.entries(row).filter(([, c]) => c.failed).map(([ph, c]) => `${ph} ${c.failed} de ${c.passed + c.failed}`).join(', ')}`);
  const phasesShown = ['U0', 'U1', 'U2', 'U4', 'U5'];
  lines.push('', '## Por ficha', '', `| Ficha | Tipo | ${phasesShown.join(' | ')} |`, `|---|---|${phasesShown.map(() => '---').join('|')}|`);
  const cell = (c) => (!c ? '-' : c.failed ? `**${c.failed} falha**` : `${c.passed}`);
  for (const [id, s] of [...ids].sort((a, b) => a[0].localeCompare(b[0]))) {
    const row = sum.bySheet.get(id);
    if (!row) continue;
    lines.push(`| ${id} | ${s.kind} | ${phasesShown.map((ph) => cell(row[ph])).join(' | ')} |`);
  }
  lines.push('');
  return lines.join('\n');
}

const ids = sheets();
const store = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : { tests: {} };
if (fs.existsSync(RESULTS)) {
  const run = collect(JSON.parse(fs.readFileSync(RESULTS, 'utf8')));
  const files = new Set(run.map((t) => t.file));
  if (args.prune) for (const [key, t] of Object.entries(store.tests)) if (files.has(t.file) && !run.some((r) => r.key === key)) delete store.tests[key];
  for (const t of run) store.tests[t.key] = t;
  store.version = snapshotVersion();
  store.updatedAt = new Date().toISOString();
  if (args.prune) store.fullRunAt = store.updatedAt;
}
const sum = summary(store, ids);
store.classes = Object.fromEntries([...sum.byClass].map(([k, c]) => [k, c]));
store.subclasses = sum.subclasses;
if (!args['no-write']) {
  fs.writeFileSync(STORE, `${JSON.stringify(store, null, 1)}\n`);
  fs.writeFileSync(OUT, render(sum, ids, store));
}
const total = Object.values(sum.phases).reduce((a, p) => ({ passed: a.passed + p.passed, failed: a.failed + p.failed }), { passed: 0, failed: 0 });
console.log(`ui-coverage: ${Object.keys(store.tests).length} testes no histórico, ${total.passed} passaram, ${total.failed} falharam${args['no-write'] ? '' : `; escrevi ${OUT}`}`);
