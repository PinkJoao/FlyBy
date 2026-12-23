// =============================================================================
// cssClasses.test: toda classe usada no código existe no CSS Module, e o CSS serve a todo navegador
// =============================================================================
// O QUE FAZ
//   Uma classe de CSS Module que não existe não dá erro: vira `undefined` e o
//   elemento sai sem estilo. Foi assim que a faixa de círculos das magias do jogo e o
//   "Buy" do carrinho da loja ficaram botões nativos quando o CSS deles saiu numa
//   limpeza (DDL-0317). Aqui cada `styles.x` de cada arquivo é procurado no
//   `.module.css` importado. Confere também o que some num navegador: o prefixo escrito à mão e a animação de rolagem
//   sem `@supports` (DDL-0425).
//
// FUNÇÕES
//   walk(dir, ends): os arquivos de uma pasta com uma das terminações.
//   missingClasses(file): as classes usadas no arquivo que o CSS não tem.
//   withoutSupports(css): o CSS sem os blocos `@supports`.
//
// DECISÕES E ARMADILHAS
//   - Só o acesso direto (`styles.nome`) é conferido; o dinâmico (`styles[x]`) não dá
//     para ler do texto.
//   - O `-webkit-backdrop-filter` escrito depois do padrão fazia o build guardar só o prefixado, que o Chrome e o
//     Firefox não aceitam (o desfoque da barra de abas sumiu); o build põe o prefixo sozinho.
//   - O nome do import no próprio caminho ('./econ.module.css') não é uso.
// -----------------------------------------------------------------------------

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = import.meta.dirname;

/** Os arquivos de uma pasta com uma das terminações. */
function walk(dir, ends) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walk(full, ends);
    return ends.some((end) => e.name.endsWith(end)) ? [full] : [];
  });
}

/** As classes usadas no arquivo que o CSS importado não tem. */
function missingClasses(file) {
  const src = readFileSync(file, 'utf8');
  const code = src.replace(/^import .*$/gm, '').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
  const out = [];
  for (const [, name, rel] of src.matchAll(/^import (\w+) from '(\.[^']+\.module\.css)'/gm)) {
    const css = readFileSync(path.join(path.dirname(file), rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const have = new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
    for (const [, cls] of code.matchAll(new RegExp(`(?<![\\w.])${name}\\.(\\w+)`, 'g'))) {
      if (!have.has(cls)) out.push(`${name}.${cls} (${rel})`);
    }
  }
  return [...new Set(out)];
}

/** O CSS sem os blocos `@supports`. */
function withoutSupports(css) {
  let out = css;
  for (let at = out.indexOf('@supports'); at >= 0; at = out.indexOf('@supports')) {
    let end = out.indexOf('{', at) + 1;
    for (let depth = 1; depth > 0 && end < out.length; end += 1) depth += { '{': 1, '}': -1 }[out[end]] ?? 0;
    out = out.slice(0, at) + out.slice(end);
  }
  return out;
}

describe('classes de CSS Module', () => {
  it('toda classe usada existe no CSS', () => {
    const problems = walk(ROOT, ['.jsx', '.js'])
      .filter((f) => !f.endsWith('.test.js'))
      .map((f) => [path.relative(ROOT, f), missingClasses(f)])
      .filter(([, list]) => list.length);
    expect(problems).toEqual([]);
  });
});

describe('CSS em todo navegador', () => {
  const sheets = walk(ROOT, ['.css']).map((f) => [path.relative(ROOT, f), readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]);

  it('ninguém escreve o prefixo do backdrop-filter à mão', () => {
    expect(sheets.filter(([, css]) => css.includes('-webkit-backdrop-filter')).map(([f]) => f)).toEqual([]);
  });

  it('a animação ligada à rolagem fica dentro de um @supports', () => {
    expect(sheets.filter(([, css]) => withoutSupports(css).includes('animation-timeline:')).map(([f]) => f)).toEqual([]);
  });
});
