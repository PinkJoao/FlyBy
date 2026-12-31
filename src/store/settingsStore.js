// =============================================================================
// settingsStore: as preferências do app (Zustand e localStorage)
// =============================================================================
// O QUE FAZ
//   Preferências que NÃO são de um personagem: a Character Guidance (o assistente
//   de criação e level-up), o tema e o aviso do Samsung Internet. Ficam no
//   localStorage (síncrono, e não é dado de jogo), não no IndexedDB.
//
//   guidance: 'ask' pergunta a cada criação (o padrão); 'on' guia sempre;
//   'ready' abre os heróis prontos; 'off' vai direto à ficha.
//   samsungHintDismissed: o aviso de instalação do Samsung Internet (installHint) foi dispensado.
//   theme: 'system' (o padrão, segue o aparelho), 'dark', 'light' ou 'paper'
//   (src/theme.js). ATENÇÃO à chave KEY: o script inline do index.html a lê.
//   pdf: as opções da ficha PDF (src/pdf/pdfOptions.js), a última
//   escolha do jogador; normalizadas na leitura, então um valor antigo não quebra.
//   playHistory: a janela do histórico do play mode ({ maxEvents, maxAgeDays },
//   engine/playState); o que passa dela é dobrado no estado-base.
//   experimental: os recursos ainda em desenvolvimento ligados; o play mode saiu dele no lançamento,
//  e hoje mostra os personagens de teste e o lado Campaigns da Home. Desligado por padrão.
//   rosterSort: a ordem escolhida em cada lado da tela inicial ({ characters, campaigns }, cada um { value, dir }); null é o padrão.
//   homeMode: o lado da tela inicial, 'characters' (o padrão) ou 'adventures' (o FlyBy do mestre: hoje as campanhas; o valor guardado ficou).
//   dmMode: o último modo do mestre numa cena ou criatura, 'build' (o padrão) ou 'play': a página
//   da aventura não tem mais alternador e abre cenas e criaturas nesse modo.
//   classTexts: os textos de toda feature abertos na aba Class.
//   featuresView: a vista da aba Features do jogo: 'ready' (o padrão, o que dá para usar agora), 'rest', 'always' ou 'source'.
//   diceAnimation: a animação dos dados do play mode (src/dice3d): 'all'
//   (o padrão: o d20 em destaque e a bandeja com os outros dados),
//   'd20' ou 'off'. `diceChosen` marca a escolha feita à mão: sem ela, a leitura
//   usa o padrão atual (o 'd20' salvo antes era só o padrão antigo gravado junto).
//   physicalDice: os dados rolados na mesa: 'off' (o padrão), 'd20' (o
//   diálogo pede o d20 digitado) ou 'all' (pede todos os dados).
//   rollAtOnce: rolar no toque, sem a janela, quando não há nada a decidir; desligado por padrão.
//   trackAmmo: o ataque do play mode gasta a munição do inventário;
//   ligado por padrão.
//   keepAwake: a tela acesa enquanto uma sessão conectada está aberta; ligada por padrão.
//   askFirst: o que o mestre manda espera o jogador aceitar; desligado por padrão.
//   shareRolls, dmRolls: a mesa vê o que a ficha rola (ligado) e o que o mestre rola (desligado). secretDeath: no mestre, os testes contra a
//     morte não vão aos outros jogadores (desligado).
//   callHits: no mestre, todo golpe de um jogador espera ele dizer se acertou; desligado, a CA decide sozinha.
//   relay: o intermediário da mesa ({ url, username, credential, hide }, session/net) ou null, o padrão; não sai do aparelho.
//   lastExport: quando a pessoa baixou o último arquivo do FlyBy, '' se nunca.
//   countMe: este aparelho entra na conta de uso (src/usage.js); ligado por padrão, e não sai do aparelho.
//   motion: o movimento das fichas (src/motion.js): 'full' (o padrão) ou 'calm' (só as cores e os números).
//   haptics: vibrar no dano, no 20 e no cartão da sessão (src/haptics.js); ligado por padrão.
//   diceSound: os sons dos dados e dos críticos (src/dice3d/sounds.js);
//   ligado por padrão.
//   selectorFolds: as prateleiras fechadas à mão, por tipo de lista; glossaryRecent: os últimos cinco textos lidos no glossário.
//   selectorView: o modo de exibição escolhido por tipo de seletor ({ class: 'cards',
//   race: 'list' }), o último que a pessoa escolheu; sem escolha, vale o
//   padrão de quem abre o seletor (carrossel no guia, lista no builder).
//
// FUNÇÕES
//   load(), persist(state): leitura e escrita no localStorage. Sem localStorage
//     (modo privado), as preferências ficam só em memória.
//   travelSettings(): as preferências que vão no arquivo do FlyBy: tudo menos STAYS. adopt(raw): por dentro do store, usa as de um arquivo;
//     valor de outro tipo ou fora da lista não entra. noteExport(): marca o lastExport de agora.
//   useSettingsStore: o store. setGuidance(value) muda a preferência;
//     dismissSamsungHint() esconde o aviso de instalação do Samsung Internet;
//     setTheme(value) grava o tema e o aplica no documento; setPdfOptions(opts)
//     grava as opções da ficha PDF; setPlayHistory(patch) muda a janela do
//     histórico do play mode; setExperimental(on) liga ou desliga os recursos em
//     desenvolvimento; setDiceAnimation(value) muda a animação dos dados;
//     setDiceSound(on) liga ou desliga os sons deles; setPhysicalDice(value) os
//     dados da mesa; setTrackAmmo(on) a contagem de munição; setKeepAwake(on) a tela acesa na sessão; setRelay(relay) o intermediário da mesa; setSelectorView(type,
//     view) lembra o modo de um tipo de seletor; setRosterSort(side, sort) a ordem da tela inicial; setHomeMode(mode) o lado da Home; setMotion(value) o
//     movimento das fichas; setHaptics(on) a vibração; setCountMe(on) a conta de uso;
//     setSelectorFold(type, key, folded), addGlossaryRecent(id): as prateleiras e as últimas leituras;
//     setDmMode(mode) o último modo do mestre; setFeaturesView(view) a vista das features; setClassTexts(on) os textos da classe.
// -----------------------------------------------------------------------------

import { create } from 'zustand';
import { applyMotion } from '../motion';
import { applyTheme, THEME_CHOICES } from '../theme';
import { normalizePdfOptions } from '../pdf/pdfOptions';
import { normalizeLimits } from '../engine/playState';

const KEY = 'builder5e:settings';

const DEFAULTS = { guidance: 'ask', samsungHintDismissed: false, theme: 'system', experimental: false, diceAnimation: 'all', diceChosen: false, diceSound: true, motion: 'full', haptics: true, physicalDice: 'off', rollAtOnce: false, trackAmmo: true, keepAwake: true, askFirst: false, shareRolls: true, dmRolls: false, secretDeath: false, callHits: false, relay: null, selectorView: {}, selectorFolds: {}, glossaryRecent: [], rosterSort: { characters: null, campaigns: null }, homeMode: 'characters', dmMode: 'build', featuresView: 'ready', classTexts: false, lastExport: '', countMe: true };

const STAYS = ['countMe', 'relay', 'samsungHintDismissed', 'lastExport'];
const TRAVEL = [...Object.keys(DEFAULTS).filter((k) => !STAYS.includes(k)), 'pdf', 'playHistory'];
const ONE_OF = { theme: THEME_CHOICES.map((t) => t.value), guidance: ['ask', 'on', 'ready', 'off'], diceAnimation: ['all', 'd20', 'off'] };

function load() {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    // ATENÇÃO: sem escolha feita à mão, vale o padrão atual (o 'd20' antigo era só o padrão salvo).
    if (!saved.diceChosen) saved.diceAnimation = DEFAULTS.diceAnimation;
    if (!['off', 'd20', 'all'].includes(saved.physicalDice)) saved.physicalDice = 'off';
    if (!saved.selectorView || typeof saved.selectorView !== 'object') saved.selectorView = {};
    if (!saved.selectorFolds || typeof saved.selectorFolds !== 'object') saved.selectorFolds = {};
    if (!Array.isArray(saved.glossaryRecent)) saved.glossaryRecent = [];
    saved.rosterSort = { ...DEFAULTS.rosterSort, ...saved.rosterSort };
    if (!['characters', 'adventures'].includes(saved.homeMode)) saved.homeMode = 'characters';
    if (!['ready', 'rest', 'always', 'source'].includes(saved.featuresView)) saved.featuresView = 'ready';
    if (!['build', 'play'].includes(saved.dmMode)) saved.dmMode = 'build';
    return { ...saved, pdf: normalizePdfOptions(saved.pdf), playHistory: normalizeLimits(saved.playHistory) };
  } catch {
    return { ...DEFAULTS, pdf: normalizePdfOptions(), playHistory: normalizeLimits() };
  }
}

function persist(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ guidance: state.guidance, samsungHintDismissed: state.samsungHintDismissed, theme: state.theme, pdf: state.pdf, playHistory: state.playHistory, experimental: !!state.experimental, diceAnimation: state.diceAnimation, diceChosen: !!state.diceChosen, diceSound: state.diceSound !== false, motion: state.motion === 'calm' ? 'calm' : 'full', haptics: state.haptics !== false, physicalDice: state.physicalDice, rollAtOnce: !!state.rollAtOnce, trackAmmo: state.trackAmmo !== false, keepAwake: state.keepAwake !== false, askFirst: !!state.askFirst, shareRolls: state.shareRolls !== false, dmRolls: !!state.dmRolls, secretDeath: !!state.secretDeath, callHits: !!state.callHits, relay: state.relay ?? null, selectorView: state.selectorView ?? {}, selectorFolds: state.selectorFolds ?? {}, glossaryRecent: state.glossaryRecent ?? [], rosterSort: state.rosterSort, homeMode: state.homeMode, dmMode: state.dmMode, featuresView: state.featuresView, classTexts: state.classTexts, lastExport: state.lastExport, countMe: state.countMe !== false }));
  } catch {
    // localStorage indisponível (modo privado): as preferências ficam só em memória.
  }
}

const useSettingsStore = create((set, get) => ({
  ...load(),

  /** Define a preferência de Character Guidance ('ask', 'on' ou 'off'). */
  setGuidance: (guidance) => {
    set({ guidance });
    persist(get());
  },

  /** Aprender jogando no guia: true, false, ou null enquanto ninguém escolheu. */

  /** Grava o tema ('system', 'dark', 'light' ou 'paper') e o aplica. */
  setTheme: (theme) => {
    set({ theme });
    persist(get());
    applyTheme(theme);
  },

  /** Usa as preferências de um arquivo. */
  adopt: (raw) => {
    const fits = (k) => raw?.[k] != null && typeof raw[k] === typeof (DEFAULTS[k] ?? {}) && (ONE_OF[k]?.includes(raw[k]) ?? true);
    persist({ ...get(), ...Object.fromEntries(TRAVEL.filter(fits).map((k) => [k, raw[k]])) });
    set(load());
    applyTheme(get().theme);
    applyMotion(get().motion);
  },

  /** Marca que a pessoa acabou de baixar um arquivo. */
  noteExport: () => {
    set({ lastExport: new Date().toISOString() });
    persist(get());
  },

  /** O movimento das fichas: 'full' ou 'calm'. */
  setMotion: (motion) => {
    set({ motion });
    persist(get());
    applyMotion(motion);
  },

  /** Conta ou não este aparelho entre os que usam o app. */
  setCountMe: (on) => {
    set({ countMe: !!on });
    persist(get());
  },

  /** Liga ou desliga a vibração. */
  setHaptics: (on) => {
    set({ haptics: !!on });
    persist(get());
  },

  /** Grava as opções da ficha PDF (normalizadas). */
  setPdfOptions: (opts) => {
    set({ pdf: normalizePdfOptions(opts) });
    persist(get());
  },

  /** Muda a janela do histórico do play mode (normalizada). */
  setPlayHistory: (patch) => {
    set({ playHistory: normalizeLimits({ ...get().playHistory, ...patch }) });
    persist(get());
  },

  /** Liga ou desliga os recursos em desenvolvimento. */
  setExperimental: (on) => {
    set({ experimental: !!on });
    persist(get());
  },

  /** Os dados da mesa: 'off', 'd20' (só os testes de d20) ou 'all'. */
  setPhysicalDice: (physicalDice) => {
    set({ physicalDice });
    persist(get());
  },

  /** Liga ou desliga rolar no toque, sem a janela, quando não há nada a decidir. */
  setRollAtOnce: (on) => {
    set({ rollAtOnce: !!on });
    persist(get());
  },

  /** Liga ou desliga a contagem de munição do play mode. */
  setTrackAmmo: (on) => {
    set({ trackAmmo: !!on });
    persist(get());
  },

  /** Liga ou desliga a tela acesa durante uma sessão conectada. */
  setKeepAwake: (on) => {
    set({ keepAwake: !!on });
    persist(get());
  },

  /** Liga ou desliga a pergunta antes de o mestre mudar a ficha. */
  setAskFirst: (on) => {
    set({ askFirst: !!on });
    persist(get());
  },

  /** Liga ou desliga mostrar à mesa o que a ficha rola. */
  setShareRolls: (on) => {
    set({ shareRolls: !!on });
    persist(get());
  },

  /** Liga ou desliga mostrar aos jogadores o que o mestre rola. */
  setDmRolls: (on) => {
    set({ dmRolls: !!on });
    persist(get());
  },

  /** Liga ou desliga os testes contra a morte só entre o mestre e quem rola. */
  setSecretDeath: (on) => {
    set({ secretDeath: !!on });
    persist(get());
  },

  /** Liga ou desliga o mestre dizer se cada golpe dos jogadores acerta. */
  setCallHits: (on) => {
    set({ callHits: !!on });
    persist(get());
  },

  /** O intermediário da mesa, ou null. */
  setRelay: (relay) => {
    set({ relay });
    persist(get());
  },

  /** O lado da tela inicial: 'characters' ou 'adventures'. */
  setHomeMode: (homeMode) => {
    set({ homeMode: homeMode === 'adventures' ? 'adventures' : 'characters' });
    persist(get());
  },

  /** Lembra o último modo do mestre numa cena ou criatura ('build' ou 'play'). */
  setDmMode: (dmMode) => {
    const next = dmMode === 'play' ? 'play' : 'build';
    if (get().dmMode === next) return;
    set({ dmMode: next });
    persist(get());
  },

  /** A vista da aba Features do jogo: 'ready', 'rest', 'always' ou 'source'. */
  setFeaturesView: (featuresView) => {
    set({ featuresView });
    persist(get());
  },

  /** Abre ou recolhe o texto de toda feature na aba Class. */
  setClassTexts: (on) => {
    set({ classTexts: !!on });
    persist(get());
  },

  /** A ordem de um lado da tela inicial. */
  setRosterSort: (side, sort) => {
    set({ rosterSort: { ...get().rosterSort, [side]: sort } });
    persist(get());
  },

  setSelectorView: (type, view) => {
    set({ selectorView: { ...(get().selectorView ?? {}), [type]: view } });
    persist(get());
  },

  setSelectorFold(type, key, folded) {
    const folds = get().selectorFolds ?? {};
    set({ selectorFolds: { ...folds, [type]: { ...folds[type], [key]: folded } } });
    persist(get());
  },

  addGlossaryRecent(id) {
    const now = get().glossaryRecent ?? [];
    if (now[0] === id) return;
    set({ glossaryRecent: [id, ...now.filter((x) => x !== id)].slice(0, 5) });
    persist(get());
  },

  /** Liga ou desliga os sons dos dados (src/dice3d/sounds.js). */
  setDiceSound: (on) => {
    set({ diceSound: !!on });
    persist(get());
  },

  /** A animação dos dados do play mode ('d20', 'all' ou 'off'). */
  setDiceAnimation: (diceAnimation) => {
    set({ diceAnimation, diceChosen: true });
    persist(get());
  },

  /** Esconde o aviso de instalação do Samsung Internet, de vez. */
  dismissSamsungHint: () => {
    set({ samsungHintDismissed: true });
    persist(get());
  },
}));

export default useSettingsStore;

/** As preferências que vão no arquivo. */
export const travelSettings = () => Object.fromEntries(TRAVEL.map((k) => [k, useSettingsStore.getState()[k]]));
