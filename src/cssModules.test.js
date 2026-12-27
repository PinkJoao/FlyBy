// =============================================================================
// cssModules.test: nenhuma classe de CSS que não existe
// =============================================================================
// O QUE FAZ
//   Lê todo .module.css e todo componente: um `composes` aponta para uma classe que existe, e todo `styles.x` tem a classe `.x`.
//
// FUNÇÕES
//   walk(dir): os arquivos de uma pasta. bare(path): o CSS sem os comentários.
//
// DECISÕES E ARMADILHAS
//   - O empacotador não reclama de um `composes` para uma classe que sumiu: o elemento só fica sem estilo. Foi assim que os campos do
//     mestre (nome do jogador, The world, Read aloud, DM notes) viraram caixas cruas quando a Biography mudou de classes.
// -----------------------------------------------------------------------------

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = import.meta.dirname;
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk(SRC);
const bare = (path) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const classes = new Map(files.filter((f) => f.endsWith('.module.css')).map((f) => [f, new Set([...bare(f).matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]))]));

describe('classes de CSS', () => {
  it('todo composes aponta para uma classe que existe', () => {
    const missing = [];
    for (const [file, own] of classes) {
      for (const [, names, from] of bare(file).matchAll(/composes:\s*([^;]+?)(?:\s+from\s+'([^']+)')?;/g)) {
        const target = from ? classes.get(resolve(dirname(file), from)) : own;
        for (const n of names.trim().split(/\s+/)) if (!target?.has(n)) missing.push(`${relative(SRC, file)}: ${n} de ${from ?? 'si mesmo'}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('todo styles.x tem a sua classe', () => {
    const missing = [];
    for (const file of files.filter((f) => /\.jsx?$/.test(f) && !f.endsWith('.test.js'))) {
      const code = readFileSync(file, 'utf8');
      for (const [, name, path] of code.matchAll(/import (\w+) from '([^']+\.module\.css)'/g)) {
        const have = classes.get(resolve(dirname(file), path));
        for (const [, x] of code.matchAll(new RegExp(`(?<![\\w.])${name}\\.(\\w+)`, 'g'))) if (x !== 'module' && !have?.has(x)) missing.push(`${relative(SRC, file)}: ${name}.${x}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
