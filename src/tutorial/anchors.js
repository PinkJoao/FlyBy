// =============================================================================
// anchors: as chaves data-tour do tutorial
// =============================================================================
// O QUE FAZ
//   O TutorialOverlay acha o alvo de cada passo por `[data-tour="<chave>"]`. Estas
//   constantes são a FONTE ÚNICA das chaves, usadas pelos componentes (que marcam o
//   elemento) e pelos tours, para não haver string solta. Um elemento novo que
//   vire alvo declara a chave aqui e a põe no `data-tour`.
//
//   Grupos: o SelectorPanel (os filtros: o painel no desktop e o botão da gaveta
//   no mobile; o preview: a coluna no desktop e a tela de detalhe no mobile); a
//   ficha (retrato, nível, tiles, atributos, proficiências, abas, o botão do guia e
//   o menu); e as abas, com os elementos estáveis de cada uma (Class: sub-abas e o
//   card de classe; Inventory: moedas e carga, busca e loja; Spellbook: os cards,
//   as sub-abas de origem, busca e preparar); e o play mode (os números, os cards
//   de condições e efeitos, a faixa de estado, as abas, as rolagens, o histórico e a barra de combate; e, por aba
//   do jogo, os controles e a lista das Features, os espaços e o interruptor das Spells, os grupos do
//   Inventory). O seletor Build | Play é MODE_SWITCH.
//   O FlyBy do mestre: as abas da aventura e da cena, o XP do Cast, os tiles, os combatentes, o log e a
//   faixa de iniciativa da cena em Play, os tiles e as ações da ficha da criatura, e o editor da criatura em Build;
//   o Build | Play delas reusa o MODE_SWITCH.
//   O histórico tem a MESMA chave na coluna (desktop) e no botão da gaveta
//   (celular): o overlay acende o que está visível.
// -----------------------------------------------------------------------------

export const TUT = {
  SELECTOR_SEARCH: 'sel-search',
  SELECTOR_FILTERS: 'sel-filters',
  SELECTOR_FILTERS_TOGGLE: 'sel-filters-toggle',
  SELECTOR_RESULTS: 'sel-results',
  SELECTOR_PREVIEW: 'sel-preview',
  SELECTOR_DETAIL: 'sel-detail',
  SELECTOR_SELECT: 'sel-select',
  SELECTOR_VIEW: 'sel-view',

  SHEET_IDENTITY: 'sheet-identity',
  SHEET_LEVEL: 'sheet-level',
  SHEET_TILES: 'sheet-tiles',
  SHEET_ABILITIES: 'sheet-abilities',
  SHEET_PROFICIENCIES: 'sheet-proficiencies',
  SHEET_TABS: 'sheet-tabs',
  SHEET_GUIDE: 'sheet-guide',
  SHEET_MENU: 'sheet-menu',
  MODE_SWITCH: 'mode-switch',

  TAB_SPECIES_PICKER: 'tab-species-picker',
  TAB_BG_PICK: 'tab-bg-pick',
  TAB_BG_BOOSTS: 'tab-bg-boosts',
  TAB_BG_FEAT: 'tab-bg-feat',
  TAB_BG_PROFS: 'tab-bg-profs',
  TAB_BG_STORY: 'tab-bg-story',
  TAB_CLASS_TABS: 'tab-class-tabs',
  TAB_CLASS_CARD: 'tab-class-card',
  TAB_INV_TOP: 'tab-inv-top',
  TAB_INV_CONTROLS: 'tab-inv-controls',
  TAB_INV_LIST: 'tab-inv-list',
  TAB_SPELL_CARDS: 'tab-spell-cards',
  TAB_SPELL_ORIGINS: 'tab-spell-origins',
  TAB_SPELL_CONTROLS: 'tab-spell-controls',
  TAB_SPELL_LIST: 'tab-spell-list',
  TAB_BIO_TRAITS: 'tab-bio-traits',
  TAB_BIO_DETAILS: 'tab-bio-details',
  TAB_BIO_NOTES: 'tab-bio-notes',

  PLAY_STATS: 'play-stats',
  PLAY_ABILITIES: 'play-abilities',
  PLAY_CONDITIONS: 'play-conditions',
  PLAY_STATUS: 'play-status',
  PLAY_TABS: 'play-tabs',
  PLAY_ROLLS: 'play-rolls',
  PLAY_HISTORY: 'play-history',
  PLAY_COMBAT: 'play-combat',
  PLAY_TURN_POD: 'play-turn-pod',
  PLAY_SUMMONS: 'play-summons',
  PLAY_FORM: 'play-form',
  PLAY_FEATURES_SOURCES: 'play-features-sources',
  PLAY_FEATURES_CONTROLS: 'play-features-controls',
  PLAY_FEATURES_LIST: 'play-features-list',
  PLAY_SPELLS_SLOTS: 'play-spells-slots',
  PLAY_SPELLS_TOGGLE: 'play-spells-toggle',
  PLAY_INV_GROUPS: 'play-inv-groups',
  PLAY_STORY: 'play-story',
  TABLE: 'table',
  SESSION_STRIP: 'session-strip',
  SESSION_ORDER: 'session-order',
  CAMP_TABS: 'camp-tabs',
  ADV_TABS: 'adv-tabs',
  SCENE_TABS: 'scene-tabs',
  SCENE_XP: 'scene-xp',
  SCENE_LINE: 'scene-line',
  SCENE_CAST: 'scene-cast',
  SCENE_NEXT: 'scene-next',
  SCENE_LOG: 'scene-log',
  SCENE_STRIP: 'scene-strip',
  SCENE_TURN_CARDS: 'scene-turn-cards',
  SCENE_TURN_POD: 'scene-turn-pod',
  COMBAT_HISTORY: 'combat-history',
  CREATURE_TILES: 'creature-tiles',
  CREATURE_ACTIONS: 'creature-actions',
  CREATURE_EDIT: 'creature-edit',
};
