// =============================================================================
// useModePrefix: o começo do endereço de uma cena ou criatura
// =============================================================================
// O QUE FAZ
//   '/play' ou '': a cena e a criatura abrem no último modo que o mestre usou numa delas (`dmMode`, DDL-0393). Na mesa, a seguinte já
//   abre em Play.
//
// FUNÇÕES
//   useModePrefix(): o prefixo.
// -----------------------------------------------------------------------------

import useSettingsStore from '../store/settingsStore';

export default function useModePrefix() {
  return useSettingsStore((s) => s.dmMode) === 'play' ? '/play' : '';
}
