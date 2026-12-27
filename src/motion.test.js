// =============================================================================
// motion.test: a escala de movimento é uma só, no CSS e no JS
// =============================================================================
// O QUE FAZ
//   Recusa um tempo ou uma curva escritos à mão fora da escala (--dur-*, --ease do src/index.css), confere que o DUR e o
//   EASE do src/motion.js são os mesmos do CSS, e que a peça que afunda ao toque anima o `scale`.
//
// FUNÇÕES
//   walk(dir, ends): os arquivos de uma pasta com uma das terminações.
//   bare(css): o CSS sem os comentários.
//   motionOf(css): as declarações de transição e de animação.
//   handWritten(value): os tempos e as curvas escritos à mão num valor.
//
// DECISÕES E ARMADILHAS
//   - OWN são as peças com tempo próprio, de propósito: os dados 3D, o tutorial e os laços de espera (Skeleton, Spinner, o
//     brilho dos retratos, a tela de atualização, o fogo do acampamento, o pulso do seu turno no topo). Peça nova entra aqui só com motivo.
//   - A regra de "reduzir movimento" (1ms !important) não é um tempo da escala e fica de fora.
//   - `ease`, `ease-in` e `ease-out` são permitidos: a curva de um esmaecer. O que se move usa --ease.
// -----------------------------------------------------------------------------

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DUR, EASE } from './motion';

const ROOT = import.meta.dirname;
const OWN = [/^dice3d\//, /TutorialOverlay\.module\.css$/, /Skeleton\.module\.css$/, /Spinner\.module\.css$/, /UpdateOverlay\.module\.css$/, /CampScene\.module\.css$/];
const OWN_LOOP = /portrait-shimmer|turn-glow/;

/** Os arquivos de uma pasta com uma das terminações. */
function walk(dir, ends) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walk(full, ends);
    return ends.some((end) => e.name.endsWith(end)) ? [full] : [];
  });
}

/** O CSS sem os comentários. */
function bare(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** As declarações de transição e de animação. */
function motionOf(css) {
  return [...bare(css).matchAll(/(?<![\w-])(?:transition|animation)(?:-duration|-delay|-timing-function)?\s*:\s*([^;{}]+)/g)].map((m) => m[1].replace(/\s+/g, ' ').trim());
}

/** Os tempos e as curvas escritos à mão num valor. */
function handWritten(value) {
  if (value.includes('!important') || OWN_LOOP.test(value)) return [];
  return value.match(/(?<![\w.-])\d*\.?\d+m?s\b|cubic-bezier\([^)]*\)/g) ?? [];
}

const cssFiles = walk(ROOT, ['.css']).map((file) => ({ name: path.relative(ROOT, file).replaceAll('\\', '/'), css: readFileSync(file, 'utf8') }));

describe('a escala de movimento', () => {
  it('nenhum tempo escrito à mão no CSS', () => {
    const bad = cssFiles
      .filter((f) => !OWN.some((re) => re.test(f.name)))
      .flatMap((f) => motionOf(f.css).flatMap((v) => handWritten(v).map((x) => `${f.name}: ${x} em "${v}"`)));
    expect(bad).toEqual([]);
  });

  it('acusa o que é escrito à mão', () => {
    expect(handWritten('color 0.15s ease')).toEqual(['0.15s']);
    expect(handWritten('x 240ms cubic-bezier(0.2, 0.7, 0.2, 1)')).toHaveLength(2);
    expect(handWritten('color var(--dur-tap) ease')).toEqual([]);
  });

  it('nenhum tempo escrito à mão nas animações do JS', () => {
    const bad = walk(ROOT, ['.js', '.jsx'])
      .filter((f) => !f.endsWith('.test.js') && !f.includes('dice3d') && !f.endsWith(`${path.sep}motion.js`))
      .flatMap((f) => (readFileSync(f, 'utf8').match(/duration: \d+|'[^'\n]*cubic-bezier[^'\n]*'|EXIT_MS = \d+|transition = [^;\n]*\d*\.\d+s/g) ?? []).map((x) => `${path.relative(ROOT, f)}: ${x}`));
    expect(bad).toEqual([]);
  });

  it('o JS e o CSS têm os mesmos números', () => {
    const css = bare(cssFiles.find((f) => f.name === 'index.css').css);
    const tokens = Object.fromEntries([...css.matchAll(/--dur-(\w+): (\d+)ms/g)].map((m) => [m[1], Number(m[2])]));
    expect(tokens).toEqual(DUR);
    expect(css).toContain(`--ease: ${EASE};`);
    expect(DUR.exit).toBeLessThan(DUR.enter);
  });
});

describe('o afundar do toque', () => {
  it('quem afunda e tem transição própria anima o scale', () => {
    const bad = cssFiles.flatMap((f) =>
      [...bare(f.css).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, , body]) => /composes: press\b/.test(body) && /(?<![\w-])transition:/.test(body) && !/scale var\(--dur-tap\)/.test(body))
        .map(([, sel]) => `${f.name}: ${sel.trim()}`)
    );
    expect(bad).toEqual([]);
  });

  it('nenhuma peça tem um afundar próprio', () => {
    const bad = cssFiles
      .filter((f) => !f.name.endsWith('Press.module.css'))
      .flatMap((f) => [...bare(f.css).matchAll(/([^{}]*:active[^{}]*)\{([^{}]*)\}/g)].filter(([, , body]) => /scale(?::\s*0|\()/.test(body)).map(([, sel]) => `${f.name}: ${sel.trim()}`));
    expect(bad).toEqual([]);
  });
});
