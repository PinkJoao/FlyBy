// =============================================================================
// rollAsk: quando a janela de rolar precisa abrir, e o que vale sem ela
// =============================================================================
// O QUE FAZ
//   Com "Roll at once" ligado em Settings, uma rolagem sem nada a decidir sai no toque. Aqui se diz quando há o que decidir, e quais são as
//   opções de quem não abriu a janela: as mesmas com que ela abriria. E guarda os dados que caíram, para o "Adjust" mudar a rolagem sem
//   rolar de novo o que já estava na mesa.
//
// FUNÇÕES
//   mustAsk({ dialog, effects, aim, physicalDice }): se a janela abre mesmo com "Roll at once": há alvos, dados da mesa, um tipo de dano
//     a escolher, a cura em si mesmo, uma de várias rolagens seguidas (`each`) ou um efeito opcional (que pode gastar um recurso).
//   defaultOptions(dialog, effects): as opções da janela ao abrir.
//   newTape(), replayTape(tape): a fita dos dados de uma rolagem, e a mesma fita para rolar de novo.
//   isTest(event): se é um teste de d20 (ataque, salvaguarda, teste, iniciativa, morte, concentração), o que abre o cartão com tempo.
//   diceOf(event): os dados e a conta de uma rolagem numa linha ("1d20 (17) + 6").
//
// DECISÕES E ARMADILHAS
//   - A fita guarda por FACE, na ordem em que caíram (engine/dice, tapeRng): o normal vira vantagem com o mesmo d20 e mais um; voltar ao
//     normal guarda o segundo, e pedir vantagem de novo não dá outro dado.
//   - Um efeito que vem ligado sem pergunta (Bless, Rage) não abre a janela: "Adjust" o desliga. O lembrete que só dá vantagem numa situação
//     (Dwarven Resilience) também não: "Adjust" o liga, com o mesmo d20. O que soma dados ou gasta um recurso (Sneak Attack) abre.
// -----------------------------------------------------------------------------

/** Se a janela de rolar precisa abrir. */
export function mustAsk({ dialog = {}, effects = [], aim = null, physicalDice = 'off' }) {
  if (aim || dialog.healOption || dialog.each) return true;
  if (physicalDice === 'all' || (physicalDice === 'd20' && dialog.kind === 'd20')) return true;
  if ((dialog.damageTypes?.length ?? 0) > 1) return true;
  return effects.some((e) => !e.defaultOn && (e.part || e.spend || !(e.adv || e.dis)));
}

/** As opções com que a janela abriria. */
export function defaultOptions(dialog = {}, effects = []) {
  const grips = dialog.versatileDice && (dialog.hands ?? 'versatile') === 'versatile';
  return {
    mode: dialog.defaultMode ?? 'normal',
    bonus: '',
    manual: [],
    critical: dialog.canCrit !== false && !!dialog.defaultCritical,
    versatile: !!grips && dialog.defaultGrip === 'two',
    applyHeal: false,
    effectIds: effects.filter((e) => e.defaultOn).map((e) => e.id),
    ...(dialog.damageTypes?.length ? { damageType: dialog.damageTypes[0] } : {}),
  };
}

export const newTape = () => ({ dice: {}, replay: false, fresh: false });

export const replayTape = (tape) => ({ dice: tape.dice, replay: true, fresh: false });

/** Se é um teste de d20. */
export const isTest = (event) => event?.rolls?.natural != null || !!event?.payload?.attack || !!event?.rows;

/** Os dados e a conta de uma rolagem, numa linha. */
export function diceOf(event) {
  const groups = (event?.rolls?.parts ?? []).flatMap((p) => p.groups ?? []);
  const dice = groups.map((g) => `${g.results.length}d${g.faces} (${g.results.map((r) => r.value).join(', ')})`);
  const kept = groups.flatMap((g) => g.results).filter((r) => r.kept).reduce((sum, r) => sum + r.value, 0);
  const flat = (event?.rolls?.total ?? 0) - kept;
  if (!dice.length) return '';
  return `${dice.join(' + ')}${flat ? ` ${flat > 0 ? '+' : '-'} ${Math.abs(flat)}` : ''}`;
}
