// =============================================================================
// guideMissing: leva o jogador ao que falta numa parada do guia
// =============================================================================
// O QUE FAZ
//   O botão principal do guia nunca fica apagado: com uma escolha por fazer, ele leva até ela. Aqui se acha o primeiro lugar
//   vazio da tela, na ordem em que aparece: um encaixe marcado, um grupo de rádio ou uma fila de opções sem nada escolhido.
//
// FUNÇÕES
//   shown(el), unset(group): à vista; sem nada escolhido.
//   firstMissing(root): o primeiro lugar vazio, ou null.
//   leadTo(root): rola até ele, o faz pulsar e, se ele abre um seletor, já o abre. Devolve se achou.
//
// DECISÕES E ARMADILHAS
//   - `data-missing="open"` marca o que abre um seletor (PickAdd, PickerField, o truque a escolher): um toque basta.
//     `data-missing=""` marca um grupo de cartões ainda sem escolha (o kit).
//   - `data-optional` tira uma área da busca (a grade de atributos, as cartas da personalidade), e `data-trial`, a prova.
//   - Só procura quando a parada está incompleta: um campo opcional vazio não atrapalha.
// -----------------------------------------------------------------------------

import { DUR, calm, play } from '../../motion';

const shown = (el) => el.checkVisibility?.() ?? true;
const unset = (group) => !group.querySelector('[aria-checked="true"], [aria-pressed="true"]');

/** O primeiro lugar vazio da tela, ou null. */
export function firstMissing(root) {
  if (!root) return null;
  const rows = [...new Set([...root.querySelectorAll('[aria-pressed="false"]')].map((b) => b.parentElement))];
  const found = [
    ...root.querySelectorAll('[data-missing]'),
    ...[...root.querySelectorAll('[role="radiogroup"]')].filter(unset),
    ...rows.filter((r) => unset(r) && r.querySelectorAll(':scope > [aria-pressed]').length > 1),
  ].filter((el) => shown(el) && !el.closest('[data-trial]') && (el.dataset.missing != null || !el.closest('[data-optional]')));
  return found.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0] ?? null;
}

/** Leva até o que falta. */
export function leadTo(root) {
  const el = firstMissing(root);
  if (!el) return false;
  el.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
  play(el, [{ scale: 1 }, { scale: 1.03, boxShadow: '0 0 0 3px var(--accent-border)' }, { scale: 1 }], { duration: DUR.big });
  if (el.dataset.missing === 'open') el.click();
  else el.querySelector('button')?.focus({ preventScroll: true });
  return true;
}
