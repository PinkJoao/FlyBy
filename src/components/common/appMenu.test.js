// =============================================================================
// appMenu.test: o menu do app é o mesmo em toda página (DDL-0464)
// =============================================================================
// O QUE FAZ
//   Recusa uma página sem o AppMenu e um atalho fixo (glossário, configurações, ajuda, sessão) aberto por outro caminho.
//
// FUNÇÕES
//   walk(dir): os arquivos JSX de uma pasta.
//
// DECISÕES E ARMADILHAS
//   - INSIDE são as páginas cujo menu vem de um componente delas: a do personagem (CharacterMenu) e o Builder e o Play, que
//     moram dentro dela.
// -----------------------------------------------------------------------------

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '../..');
const INSIDE = { 'Character.jsx': '<CharacterMenu', 'Builder.jsx': null, 'Play.jsx': null };

/** Os arquivos JSX de uma pasta. */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : full.endsWith('.jsx') ? [full] : [];
  });
}

describe('o menu do app', () => {
  it('toda página tem o AppMenu', () => {
    const pages = readdirSync(path.join(SRC, 'pages')).filter((f) => f.endsWith('.jsx'));
    expect(pages.length).toBeGreaterThan(10);
    for (const f of pages) {
      const mark = f in INSIDE ? INSIDE[f] : '<AppMenu';
      if (mark) expect(readFileSync(path.join(SRC, 'pages', f), 'utf8'), f).toContain(mark);
    }
  });

  it('os atalhos fixos só moram no AppMenu', () => {
    for (const file of walk(SRC)) {
      if (/(AppMenu|SettingsPanel|HelpMenu|SessionPanel)\.jsx$/.test(file)) continue;
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/<(SettingsPanel|HelpMenu|SessionPanel)\b|onClick: openGlossary|label: '(Glossary|Settings|Help|Session)'/);
    }
  });
});
