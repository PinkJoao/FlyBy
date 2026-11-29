// =============================================================================
// release-bar: a régua do lançamento do play mode, numa porcentagem só
// =============================================================================
// O QUE FAZ
//   Uso: npx vite-node scripts/release-bar.js [--sample=<n>] [--mc-sample=<n>] [--multiclass-only] [--no-write] [--list]
//   A pergunta do dono (DDL-0249, DDL-0250): que parte dos personagens possíveis é buildável
//   E jogável? O universo é o produto classe x subclasse x espécie (com a linhagem) que os
//   seletores oferecem (scripts/lib/matrix.js), cada combinação com o mesmo peso. Uma
//   combinação passa quando as duas metades passam:
//   - a linha de CLASSE: o autoBuild termina sem pendência do guia nos níveis LEVELS, e
//     toda feature de classe e de subclasse até o 20 tem veredito `ok` ou `explained` no
//     registro de features (testing/feature-audit/verdicts.json, DDL-0228) e nenhuma pista
//     de mecânica sem conta (scripts/lib/playCoverage.js);
//   - a linha de ESPÉCIE: o autoBuild termina sem pendência num guerreiro Champion (`HOST`,
//     com a subclasse: sem ela todo nível 3 ficava pendente pela subclasse) nos níveis LEVELS, e nenhum traço tem pista sem conta.
//   Depois sorteia `--sample` combinações de verdade (classe, subclasse, espécie e nível
//   ao acaso) e confere que o build termina e o catálogo do jogo deriva: o produto só vale
//   se a mistura não quebra o que as metades provam sozinhas.
//   O MULTICLASSE é um universo à parte: todo par ordenado de classes (a primeira é a inicial)
//   nas divisões MC_SPLITS, com as subclasses em rodízio (toda linha da matriz aparece como
//   multiclasse), mais `--mc-sample` trios ao acaso. Cada ficha passa pelo oráculo do texto
//   (scripts/lib/multiclassOracle.js): espaços, pacto, preparadas por classe, dados de vida,
//   proficiências da classe nova, saves, Extra Attack.
//   Escreve testing/RELEASE-BAR.md (privado): as porcentagens no SRD e no 5e.tools, por
//   camada, o multiclasse, e cada linha que não passa com o motivo.
//
// FUNÇÕES
//   tierOfSubclass(sub), tierOfClass(classObj): a camada do registro (a mesma do feature-audit).
//   featureVerdict(id): 'ok', 'gap' ou 'unreviewed' pelo verdicts.json.
//   classRow(row): o estado de uma linha de classe { status, reasons, tier, srd }.
//   uiCell(cs): a coluna UI de um recorte (as classes que passaram na tela, as linhas cuja subclasse tem ficha que
//     passou), lida de testing/ui-coverage.json (DDL-0351).
//   speciesRow(row): o estado de uma linha de espécie.
//   cueReasons(catalog, kinds): as features do catálogo com pista sem conta.
//   pct(n, d): a porcentagem com uma casa.
//   mcBuild(classes, sp, id): uma ficha multiclasse montada e conferida pelo oráculo.
//   multiclassRows(): o estado de cada par ordenado de classes.
//
// DECISÕES E ARMADILHAS
//   - A coluna UI só LÊ o histórico dos testes de interface (`scripts/ui-coverage.js`): a régua não roda o
//     navegador. Sem o histórico, "-". A tela cobre as fichas de teste (modelos, legados, arquétipos), não as
//     25 mil combinações: a coluna diz quantas classes e quantas linhas de subclasse têm ficha que passou (DDL-0351).
//   - Três estados por linha: `playable`, `gap` (pendência no builder, veredito `gap`, pista
//     sem conta, erro) e `unreviewed` (alguma feature sem veredito: a camada legado). A
//     porcentagem CERTIFICADA conta só `playable`; o teto conta `unreviewed` também. A
//     diferença é o trabalho de revisão que falta, nunca é chute.
//   - A espécie tem registro de vereditos desde o DDL-0270 (`feature-audit.js --tier=species`, um por
//     traço): a linha de espécie só passa com todo traço `ok` ou `explained`, como a de classe.
//   - As MAGIAS (DDL-0271) entram como recorte à parte pelo caminho no jogo (scripts/lib/spellPaths.js), e os
//     ITENS mágicos pelo oráculo dos campos do dado (scripts/lib/itemOracle.js).
//   - Os TALENTOS (o registro `--tier=feats`) entram como um recorte à parte: a parte dos talentos do
//     seletor com veredito `ok` ou `explained`. Um talento não multiplica as combinações (é escolha de nível).
//   - O veredito é lido pela chave, sem conferir a assinatura das facetas: "mudou" é trabalho
//     do feature-audit, que reconstrói as facetas. Rode o feature-audit antes se o app mudou.
//   - O peso é uniforme por combinação, como o dono disse ("personagens possíveis"); uma
//     classe com 20 subclasses pesa mais que uma com 4. O relatório mostra também por classe.
//   - O SRD é a combinação da camada `srd` (classe do XPHB com subclasse do SRD 5.2) com a
//     espécie de flag `srd52` ou `srd`.
//   - Nada de texto de livro no relatório: só nomes e motivos.
//   - O par do multiclasse passa quando toda divisão monta sem pendência, o catálogo do jogo
//     deriva, o oráculo não acha nada e a ficha volta igual pelo Foundry (export e import, as
//     decisões pelo decisionSummary, como o sweep). As features de cada classe já têm veredito
//     pelas linhas de classe; o que o par prova é a MISTURA, que só a regra de multiclasse governa.
// -----------------------------------------------------------------------------
import fs from 'node:fs';
import process from 'node:process';
import { loadDb, checkSnapshot } from './lib/loadDb.js';
import { classMatrix, speciesMatrix, defaultSpecies, featMatrix } from './lib/matrix.js';
import { autoBuild } from './lib/autoBuild.js';
import { hashSeed, mulberry32 } from './lib/rng.js';
import { classify, cuesOf, unexplainedCues } from './lib/playCoverage.js';
import { derivePlayCatalog } from '../src/engine/playCatalog.js';
import { plainText } from '../src/engine/playFeatures.js';
import { resolveClassObj, resolveSubclassObj, resolveRaceObj } from '../src/engine/resolve.js';
import { resolveClassFeatures, resolveSubclassFeatures } from '../src/engine/foundryItems.js';
import { multiclassProblems } from './lib/multiclassOracle.js';
import { spellRows } from './lib/spellPaths.js';
import { itemRows } from './lib/itemOracle.js';
import { deriveGrantedProficiencies } from '../src/engine/autoProficiencies.js';
import { buildClassChoices } from '../src/components/builder/classChoices.js';
import { attacksPerAction } from '../src/engine/playBasicActions.js';
import { deriveFromDb } from '../src/engine/resolve.js';
import { assembleFoundryActor } from '../src/engine/foundryActor.js';
import { foundryToCharacter } from '../src/engine/foundryImport.js';
import { loadFoundryMechanics } from '../src/engine/foundryMechanicsData.js';
import { decisionSummary, diffSummaries, classifyDiffs } from './lib/roundtrip.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const LEVELS = [1, 3, 5, 11, 20];
const SAMPLE = Number(args.sample ?? 300);
const MC_SAMPLE = Number(args['mc-sample'] ?? 200);
const MC_SPLITS = [[1, 1], [3, 3], [5, 5], [12, 8]];
const OUT = 'testing/RELEASE-BAR.md';
const SNAPSHOT = checkSnapshot('testing/RELEASE-BAR.md');
const db = loadDb();
await loadFoundryMechanics();
const species = defaultSpecies(db);
const verdicts = JSON.parse(fs.readFileSync('testing/feature-audit/verdicts.json', 'utf8'));
const HOST = classMatrix(db).find((r) => r.classId === 'fighter' && r.classSource === 'XPHB' && r.subclassSource === 'XPHB' && /champion/i.test(r.subclassId ?? ''));
if (!HOST) throw new Error('o hospedeiro das espécies (Fighter / Champion do XPHB) não está na matriz');

/** A camada de uma subclasse. */
function tierOfSubclass(sub) {
  if (sub.edition === 'classic') return 'legacy';
  if (sub.source === 'XPHB') return sub.srd52 ? 'srd' : 'xphb';
  return 'post';
}

/** A camada das features de uma classe. */
function tierOfClass(classObj) {
  return classObj.source === 'XPHB' ? 'srd' : 'post';
}

/** 'ok', 'gap' ou 'unreviewed'. */
function featureVerdict(id) {
  const v = verdicts[id]?.v;
  if (v === 'ok' || v === 'explained') return 'ok';
  return v ? 'gap' : 'unreviewed';
}

/** As features do catálogo com pista de mecânica sem conta e sem motivo. */
function cueReasons(catalog, kinds) {
  const actions = new Map((catalog.actions ?? []).map((a) => [a.key, a]));
  const pools = (catalog.resources ?? []).filter((r) => r.kind === 'pool');
  const bridged = new Set([...(catalog.actorEffects ?? []), ...(catalog.proseEffects ?? [])].map((e) => e.name));
  const out = [];
  for (const f of catalog.featureList ?? []) {
    if (!kinds.includes(f.kind)) continue;
    const cat = classify(f, actions.get(f.actionKey), pools.filter((p) => p.item === f.name), bridged.has(f.name));
    const left = unexplainedCues(f, cat, cuesOf(plainText(f.entries)));
    if (left.length) out.push(`${f.name}: pista sem conta (${left.join(', ')})`);
  }
  return out;
}

/** O estado de uma linha de classe. */
function classRow(row) {
  const classObj = resolveClassObj(db, row.classId, row.classSource);
  const sub = row.subclassId ? resolveSubclassObj(db, row.classId, row.subclassId, row.subclassSource) : null;
  const tier = sub ? tierOfSubclass(sub) : tierOfClass(classObj);
  const reasons = [];
  let unreviewed = 0;
  for (const level of LEVELS) {
    try {
      const built = autoBuild(db, { ...row, level, ...species, seed: hashSeed(row.id, level) });
      if (!built.ok) reasons.push(`builder com pendência no nível ${level} (${built.pendencies.total})`);
      if (level === 20) reasons.push(...cueReasons(derivePlayCatalog(built.character, db), ['class', 'subclass']));
    } catch (e) {
      reasons.push(`erro no nível ${level}: ${String(e?.message ?? e).slice(0, 120)}`);
    }
  }
  const classTier = tierOfClass(classObj);
  for (const f of resolveClassFeatures(db, row.classId, classObj, 20)) {
    const state = featureVerdict(`${classTier}|${row.classId}|-|${f.level}|${f.name}`);
    if (state === 'gap') reasons.push(`${f.name}: veredito de lacuna`);
    if (state === 'unreviewed') unreviewed++;
  }
  if (sub) {
    for (const f of resolveSubclassFeatures(sub, row.classId, db, { max: 20 })) {
      const state = featureVerdict(`${tier}|${row.classId}|${sub.shortName}|${f.level}|${f.name}`);
      if (state === 'gap') reasons.push(`${f.name}: veredito de lacuna`);
      if (state === 'unreviewed') unreviewed++;
    }
  }
  const status = reasons.length ? 'gap' : unreviewed ? 'unreviewed' : 'playable';
  if (unreviewed) reasons.push(`${unreviewed} feature(s) sem veredito no registro`);
  return { id: row.id, label: `${classObj.name}${sub ? ` / ${sub.name} (${sub.source})` : ''}`, className: classObj.name, status, reasons, tier, srd: tier === 'srd', classId: row.classId, subclass: row.subclassId ? `${row.subclassId}|${row.subclassSource ?? ''}` : null };
}

/** O estado de uma linha de espécie. */
function speciesRow(row) {
  const race = (db.races?.race ?? []).find((r) => r.name === row.speciesName && r.source === row.speciesSource);
  const reasons = [];
  for (const level of LEVELS) {
    try {
      const built = autoBuild(db, { ...HOST, level, speciesId: row.speciesId, speciesSource: row.speciesSource, lineage: row.lineage, seed: hashSeed(row.id, level) });
      if (!built.ok) reasons.push(`builder com pendência no nível ${level} (${built.pendencies.total})`);
      if (level === 5) reasons.push(...cueReasons(derivePlayCatalog(built.character, db), ['species']));
    } catch (e) {
      reasons.push(`erro no nível ${level}: ${String(e?.message ?? e).slice(0, 120)}`);
    }
  }
  let unreviewed = 0;
  const raceObj = resolveRaceObj(db, row.speciesId, row.speciesSource, row.lineage);
  for (const trait of (raceObj?.entries ?? []).filter((e) => e?.name)) {
    const state = featureVerdict(`species|${row.id}|${trait.name}`);
    if (state === 'gap') reasons.push(`${trait.name}: veredito de lacuna (${verdicts[`species|${row.id}|${trait.name}`]?.note?.split(':')[0] ?? ''})`);
    if (state === 'unreviewed') unreviewed++;
  }
  if (unreviewed) reasons.push(`${unreviewed} traço(s) sem veredito no registro`);
  const status = reasons.some((x) => !/sem veredito/.test(x)) ? 'gap' : unreviewed ? 'unreviewed' : 'playable';
  return { id: row.id, label: `${row.speciesName}${row.lineage ? ` (${row.lineage})` : ''} [${row.speciesSource}]`, status, reasons, srd: !!(race?.srd52 || race?.srd) };
}

/** A porcentagem com uma casa. */
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : 'n/a');

/** Uma ficha multiclasse montada e conferida: a lista de problemas (vazia passa). */
function mcBuild(classes, sp, id) {
  try {
    const built = autoBuild(db, { id, ...sp, seed: hashSeed(id, 1), classes });
    const problems = [];
    if (!built.ok) problems.push(`builder com pendência (${built.pendencies.total})`);
    const catalog = derivePlayCatalog(built.character, db);
    problems.push(...multiclassProblems(db, built, { deriveGranted: deriveGrantedProficiencies, buildClassChoices, catalog, attacksPerAction, derive: deriveFromDb }));
    const back = foundryToCharacter(assembleFoundryActor(built.character, db), db);
    const { real } = classifyDiffs(diffSummaries(decisionSummary(built.character), decisionSummary(back)), { known: [] });
    for (const x of real.slice(0, 3)) problems.push(`volta pelo Foundry: ${x.path ?? JSON.stringify(x).slice(0, 120)}`);
    return problems;
  } catch (e) {
    return [`erro: ${String(e?.message ?? e).slice(0, 160)}`];
  }
}

/** O estado de cada par ordenado de classes, nas divisões MC_SPLITS, com as subclasses em rodízio. */
function multiclassRows() {
  const byClass = new Map();
  for (const r of classMatrix(db)) {
    const k = `${r.classId}|${r.classSource}`;
    if (!byClass.has(k)) byClass.set(k, []);
    byClass.get(k).push(r);
  }
  const keys = [...byClass.keys()];
  const turn = new Map(keys.map((k) => [k, 0]));
  const next = (k) => {
    const list = byClass.get(k);
    const r = list[turn.get(k) % list.length];
    turn.set(k, turn.get(k) + 1);
    return r;
  };
  const rows = [];
  for (const a of keys) {
    for (const b of keys) {
      if (a === b) continue;
      const reasons = [];
      for (const [la, lb] of MC_SPLITS) {
        const ra = next(a);
        const rb = next(b);
        const id = `${ra.id} ${la} / ${rb.id} ${lb}`;
        const spec = [ra, rb].map((r, i) => ({ classId: r.classId, classSource: r.classSource, subclassId: r.subclassId, subclassSource: r.subclassSource, level: i ? lb : la }));
        for (const p of mcBuild(spec, species, id)) reasons.push(`${id}: ${p}`);
      }
      const [ca, cb] = [a, b].map((k) => resolveClassObj(db, ...k.split('|')).name);
      rows.push({ id: `${a} > ${b}`, label: `${ca} > ${cb}`, status: reasons.length ? 'gap' : 'playable', reasons });
    }
  }
  return { rows, keys, byClass };
}

const mc = multiclassRows();
const mcRng = mulberry32(20261119);
const mcSampleFails = [];
const speciesAll = speciesMatrix(db);
for (let i = 0; i < MC_SAMPLE; i++) {
  const picks = [];
  const pool = [...mc.keys];
  while (picks.length < 3) picks.push(pool.splice(Math.floor(mcRng() * pool.length), 1)[0]);
  const levels = [1 + Math.floor(mcRng() * 10), 1 + Math.floor(mcRng() * 6), 1 + Math.floor(mcRng() * 4)];
  const spec = picks.map((k, j) => {
    const list = mc.byClass.get(k);
    const r = list[Math.floor(mcRng() * list.length)];
    return { classId: r.classId, classSource: r.classSource, subclassId: r.subclassId, subclassSource: r.subclassSource, level: levels[j] };
  });
  const s = speciesAll[Math.floor(mcRng() * speciesAll.length)];
  const id = `${spec.map((x) => `${x.classId}${x.subclassId ? `(${x.subclassId})` : ''} ${x.level}`).join(' / ')} + ${s.id}`;
  for (const p of mcBuild(spec, { speciesId: s.speciesId, speciesSource: s.speciesSource, lineage: s.lineage }, id)) mcSampleFails.push(`${id}: ${p}`);
}
const mcOk = mc.rows.filter((r) => r.status === 'playable').length;
const mcTrioOk = MC_SAMPLE - new Set(mcSampleFails.map((x) => x.split(': ')[0])).size;
console.log(`multiclasse: ${mcOk} de ${mc.rows.length} pares (${pct(mcOk, mc.rows.length)}); trios: ${mcTrioOk} de ${MC_SAMPLE} sem problema`);
if (args['multiclass-only']) {
  const all = [...mc.rows.flatMap((x) => x.reasons), ...mcSampleFails];
  const fam = new Map();
  for (const r of all) {
    const k = r.split(': ').slice(1).join(': ').replace(/[0-9]+/g, 'N').slice(0, 100);
    fam.set(k, (fam.get(k) ?? 0) + 1);
  }
  for (const [k, n] of [...fam].sort((x, y) => y[1] - x[1])) console.log(String(n).padStart(5), k);
  if (args.list) for (const r of all) console.log(r);
  process.exit(0);
}

const classes = classMatrix(db).map(classRow);
const speciesRows = speciesMatrix(db).map(speciesRow);

const rng = mulberry32(20261118);
const classList = classMatrix(db);
const speciesList = speciesMatrix(db);
const sampleFails = [];
for (let i = 0; i < SAMPLE; i++) {
  const c = classList[Math.floor(rng() * classList.length)];
  const s = speciesList[Math.floor(rng() * speciesList.length)];
  const level = 1 + Math.floor(rng() * 20);
  const id = `${c.id} + ${s.id} @${level}`;
  try {
    const built = autoBuild(db, { ...c, level, speciesId: s.speciesId, speciesSource: s.speciesSource, lineage: s.lineage, seed: hashSeed(id, 1) });
    if (!built.ok) sampleFails.push(`${id}: builder com pendência (${built.pendencies.total})`);
    else derivePlayCatalog(built.character, db);
  } catch (e) {
    sampleFails.push(`${id}: erro ${String(e?.message ?? e).slice(0, 120)}`);
  }
}

/** O que os testes de interface disseram (testing/ui-coverage.json, DDL-0351), ou null. */
const UI = fs.existsSync('testing/ui-coverage.json') ? JSON.parse(fs.readFileSync('testing/ui-coverage.json', 'utf8')) : null;

/** A coluna UI de um recorte: as classes que passaram na tela e as linhas cuja subclasse tem ficha que passou. */
function uiCell(cs) {
  if (!UI) return '-';
  const ids = [...new Set(cs.map((r) => r.classId))];
  const okClass = ids.filter((id) => {
    const c = UI.classes?.[id];
    return c && c.sheets > 0 && !c.failed && c.guide !== 'failed';
  }).length;
  const okRows = cs.filter((r) => r.subclass && UI.subclasses?.[`${r.classId}|${r.subclass}`] === true).length;
  return `${okClass} / ${ids.length} classes, ${okRows} / ${cs.length} linhas`;
}

/** As contas de um recorte. */
function bar(cs, ss) {
  const total = cs.length * ss.length;
  const okC = cs.filter((r) => r.status === 'playable').length;
  const upC = cs.filter((r) => r.status !== 'gap').length;
  const okS = ss.filter((r) => r.status === 'playable').length;
  const upS = ss.filter((r) => r.status !== 'gap').length;
  return { total, certified: okC * okS, ceiling: upC * upS, classes: cs.length, okC, upC, species: ss.length, okS };
}
const all = bar(classes, speciesRows);
const srd = bar(classes.filter((r) => r.srd), speciesRows.filter((r) => r.srd));
const tiers = ['srd', 'xphb', 'post', 'legacy'].map((t) => [t, bar(classes.filter((r) => r.tier === t), speciesRows)]);
const featRows = featMatrix(db).map((r) => ({ ...r, state: featureVerdict(`feats|${r.name}|${r.source}`) }));
const featOk = featRows.filter((r) => r.state === 'ok').length;
const spells = spellRows(db);
const spellOk = spells.filter((r) => r.state !== 'gap').length;
const items = itemRows(db);
const itemsChecked = items.filter((r) => !r.skip);
const itemOk = itemsChecked.filter((r) => !r.problems.length).length;

const lines = [
  '# A régua do lançamento do play mode',
  '',
  'Gerado por `npx vite-node scripts/release-bar.js` (DDL-0250). Universo: classe x subclasse x espécie (com a',
  'linhagem) que os seletores oferecem, cada combinação com o mesmo peso. Certificado: as duas metades passam',
  `(o builder termina sem pendência nos níveis ${LEVELS.join(', ')}, toda feature de classe e subclasse com veredito`,
  '`ok` ou `explained` no registro, nenhuma pista sem conta). Teto: conta também as linhas com features ainda sem',
  'veredito (a revisão que falta). A espécie passa com o builder, as pistas e o veredito de cada traço (DDL-0270).',
  '',
  `Espelho do 5etools: ${SNAPSHOT ?? 'desconhecido'}`,
  '',
  '| Recorte | Combinações | Certificado | Teto (com as sem veredito) | Linhas de classe ok / sem veredito / total | Espécies ok / total | UI (na tela) |',
  '|---|---|---|---|---|---|---|',
  ...[['SRD', srd, classes.filter((r) => r.srd)], ['5e.tools inteiro', all, classes], ...tiers.map(([t, b]) => [`camada ${t}`, b, classes.filter((r) => r.tier === t)])]
    .map(([name, b, cs]) => `| ${name} | ${b.total} | ${pct(b.certified, b.total)} | ${pct(b.ceiling, b.total)} | ${b.okC} / ${b.upC - b.okC} / ${b.classes} | ${b.okS} / ${b.species} | ${uiCell(cs)} |`),
  '',
  `Amostra de ${SAMPLE} combinações reais (classe, subclasse, espécie e nível ao acaso): ${SAMPLE - sampleFails.length} sem problema.`,
  ...sampleFails.map((x) => `- ${x}`),
  '',
  '## Talentos',
  '',
  `Os ${featRows.length} talentos do seletor no registro (\`feature-audit.js --tier=feats\`): ${featOk} com veredito \`ok\` ou \`explained\` (${pct(featOk, featRows.length)}), ${featRows.filter((r) => r.state === 'gap').length} com lacuna, ${featRows.filter((r) => r.state === 'unreviewed').length} sem veredito.`,
  ...featRows.filter((r) => r.state !== 'ok').map((r) => `- ${r.name} (${r.source}): ${r.state}`),
  '',
  '## Magias',
  '',
  `As ${spells.length} magias do seletor pelo caminho no jogo (\`scripts/lib/spellPaths.js\`): ${spells.filter((r) => r.state === 'ok').length} rolam ou têm caminho (efeito, zona, instância leve, arma, forma, temporários), ${spells.filter((r) => r.state === 'log-ok').length} sem dado no texto (o lançamento registra), ${spells.filter((r) => r.state === 'explained').length} com dado de outra criatura ou de mesa (explicadas), ${spells.filter((r) => r.state === 'gap').length} com lacuna: ${pct(spellOk, spells.length)}.`,
  ...spells.filter((r) => r.state === 'gap').map((r) => `- ${r.name} (${r.source}): dado no texto e nenhum caminho no jogo`),
  '',
  '## Itens mágicos',
  '',
  `Os ${items.length} itens mágicos do seletor (genéricos e uma amostra por modelo de variante) no mago do XPHB de nível 9, equipados e sintonizados, conferidos campo por campo do dado (CA, salvaguarda, atributo, ataque e CD de magia, cargas, magias do item, resistência, imunidade, deslocamento, ataque da arma; \`scripts/lib/itemOracle.js\`): ${itemOk} de ${itemsChecked.length} sem problema (${pct(itemOk, itemsChecked.length)}); ${items.length - itemsChecked.length} pedem sintonia de outra classe e ficam fora do hospedeiro.`,
  ...itemsChecked.filter((r) => r.problems.length).map((r) => `- ${r.name} (${r.source}): ${r.problems.join('; ')}`),
  '',
  '## Multiclasse',
  '',
  `Todo par ordenado de classes (a primeira é a inicial), nas divisões ${MC_SPLITS.map((x) => x.join('/')).join(', ')}, com as subclasses em rodízio, conferido pela regra de multiclasse do XPHB: espaços, pacto, preparadas por classe, dados de vida, proficiências da classe nova, saves e Extra Attack (scripts/lib/multiclassOracle.js).`,
  '',
  '| Recorte | Pares | Certificado |',
  '|---|---|---|',
  `| Pares de classes | ${mc.rows.length} | ${pct(mcOk, mc.rows.length)} |`,
  '',
  `Amostra de ${MC_SAMPLE} trios ao acaso (classes, subclasses, espécie e níveis): ${mcTrioOk} sem problema.`,
  ...mcSampleFails.map((x) => `- ${x}`),
  '',
  '## Por classe',
  '',
  '| Classe | Linhas | Certificadas | Sem veredito | Com lacuna |',
  '|---|---|---|---|---|',
  ...[...new Set(classes.map((r) => r.className))].sort().map((name) => {
    const rs = classes.filter((r) => r.className === name);
    return `| ${name} | ${rs.length} | ${rs.filter((r) => r.status === 'playable').length} | ${rs.filter((r) => r.status === 'unreviewed').length} | ${rs.filter((r) => r.status === 'gap').length} |`;
  }),
  '',
  '## Linhas que não passam',
  '',
  ...[...classes, ...speciesRows, ...mc.rows].filter((r) => r.status !== 'playable').map((r) => `- **${r.label}** (${r.status}): ${r.reasons.join('; ')}`),
  '',
];
if (!args['no-write']) fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
console.log(lines.slice(8, 16 + sampleFails.length).join('\n'));
if (args.list) for (const r of [...classes, ...speciesRows].filter((x) => x.status !== 'playable')) console.log(`${r.status.padEnd(10)} ${r.label}: ${r.reasons.join('; ')}`);
