// =============================================================================
// bootScreen.test: a tela de abertura sai na hora certa, e com as cores do tema
// =============================================================================
// O QUE FAZ
//   A regra de segurar e soltar (src/bootScreen.js) e as cores do index.html contra as do src/index.css (DDL-0428).
//
// FUNÇÕES
//   read(rel): um arquivo do projeto, em texto.
//   fakeDoc(): um documento com só o `#boot` e a lista de classes dele.
//   token(css, theme, name): o valor de um token num bloco de tema.
//
// DECISÕES E ARMADILHAS
//   - As cores existem duas vezes de propósito: a tela aparece antes de o CSS do app chegar.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootShowing, holdBoot } from './bootScreen';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

/** Um documento com só a tela de abertura. */
function fakeDoc() {
  const names = new Set();
  const classList = { add: (n) => names.add(n), remove: (n) => names.delete(n), contains: (n) => names.has(n) };
  return { getElementById: () => ({ classList }), gone: () => names.has('gone') };
}

/** O valor de um token num bloco de tema do index.css. */
function token(css, theme, name) {
  const block = css.split(theme ? `:root[data-theme='${theme}'] {` : '\n:root {')[1].split('\n}')[0];
  return block.match(new RegExp(`\\s--${name}: ([^;]+);`))[1];
}

describe('o ponto do logo (DDL-0479)', () => {
  it('é o mesmo na abertura e no WaitFace', () => {
    const html = read('../index.html');
    const css = read('./components/common/WaitFace.module.css');
    expect(html).toMatch(/#boot svg \{[^}]*top: 44%[^}]*width: 84px/);
    expect(css).toMatch(/grid-template-rows: minmax\(76px, 44fr\) minmax\(max-content, 56fr\)/);
    expect(css).toMatch(/width: 84px;\n?\r?\s*height: 84px;/);
  });
});

describe('a tela de abertura', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('bootShowing diz se ela está à frente, e é falso numa página sem ela', () => {
    const doc = fakeDoc();
    const free = holdBoot({ reopen: true }, doc);
    expect(bootShowing(doc)).toBe(true);
    free();
    vi.runAllTimers();
    expect(bootShowing(doc)).toBe(false);
    expect(bootShowing({ getElementById: () => null })).toBe(false);
  });

  it('fica enquanto alguém segura, mesmo na passagem do portão para a página', () => {
    const doc = fakeDoc();
    const gate = holdBoot({ reopen: true }, doc);
    gate();
    const page = holdBoot({}, doc);
    vi.runAllTimers();
    expect(doc.gone()).toBe(false);
    page();
    page();
    vi.runAllTimers();
    expect(doc.gone()).toBe(true);
  });

  it('uma espera no meio do uso não a traz de volta; o portão traz', () => {
    const doc = fakeDoc();
    holdBoot({}, doc)();
    vi.runAllTimers();
    const page = holdBoot({}, doc);
    expect(doc.gone()).toBe(true);
    page();
    const gate = holdBoot({ reopen: true }, doc);
    expect(doc.gone()).toBe(false);
    gate();
    vi.runAllTimers();
    expect(doc.gone()).toBe(true);
  });

  it('usa o fundo e o texto de cada tema', () => {
    const css = read('./index.css');
    const html = read('../index.html');
    expect(html).toContain(`html { background: ${token(css, '', 'bg')}; }`);
    expect(html).toContain(`--boot-text: ${token(css, '', 'text')};`);
    for (const theme of ['dark', 'paper']) {
      expect(html).toContain(`html[data-theme='${theme}'] #boot { background: ${token(css, theme, 'bg')}; }`);
      expect(html).toContain(`html[data-theme='${theme}'] #boot { --boot-text: ${token(css, theme, 'text')}; }`);
    }
  });
});
