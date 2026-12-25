// =============================================================================
// useGameData: as ações da fonte de dados (escolher, atualizar, o link da mesa)
// =============================================================================
// O QUE FAZ
//   As três ações da fonte de dados (DDL-0091), que moravam na Home e agora vivem dentro de
//   Settings, em todas as telas (DDL-0367): escolher a fonte (o SRD embutido ou um endereço),
//   re-baixar os dados e copiar o link de configuração para mandar à mesa.
//
// FUNÇÕES
//   useGameData(): { source, chooseSource, updateData, copySetupLink }.
//
// DECISÕES E ARMADILHAS
//   - Trocar de fonte não toca nos personagens nem nas aventuras; a fonte nova vale a partir do
//     recarregamento do compêndio. "Update game data" e o link só existem com fonte por URL (o SRD
//     embutido não tem o que re-baixar nem endereço a passar).
//   - O campo aceita o endereço, um link do GitHub ou um link de configuração colado, e o testa
//     antes de gravar (resolveSourceInput); a falha pergunta, não bloqueia.
//   - O link copiado avisa no pé da tela; o que ele faz está escrito no item do menu (SettingsPanel). Só a cópia que falha abre a
//     janela, com o link para copiar à mão (DDL-0430).
//   - Funciona dentro de uma janela do DialogHost (o SettingsPanel), que fica dentro do DataProvider. Trocar ou baixar a
//     fonte refaz a tela inteira, e por isso fecha as janelas antes.
// -----------------------------------------------------------------------------

import { useData } from '../data/dataContext';
import { describeSource, sameSource, SRD_SOURCE, SOURCE_PLACEHOLDER } from '../data/dataSource';
import { buildSetupLink, resolveSourceInput } from '../data/setupLink';
import { describeProblem } from '../data/sourceAddress';
import { alert, ask, closeAll, confirm } from '../components/common/dialog';
import { copyText, notify } from '../components/common/notify';
import { withWaiting } from '../components/common/waiting';

/** As ações da fonte de dados. */
export default function useGameData() {
  const { forceCacheUpdate, source, missing, changeSource } = useData();

  /** Força re-baixar da fonte configurada; os personagens não são tocados. */
  const updateData = async () => {
    const ok = await confirm({
      title: 'Update game data',
      message: `Re-download the game data from ${describeSource(source)} now? The app will refresh while it downloads. Your characters are not affected.`,
      confirmLabel: 'Update',
    });
    if (!ok) return;
    closeAll();
    forceCacheUpdate();
  };

  /** Copia o link de configuração da fonte atual, para mandar à mesa. */
  const copySetupLink = async () => {
    const link = buildSetupLink(window.location.origin, source.base);
    if (await copyText(link)) {
      notify('Setup link copied');
      return;
    }
    await alert({ title: 'The link was not copied', message: `Select it here and copy it:\n\n${link}` });
  };

  /** Escolhe a fonte de dados: o SRD embutido ou um endereço do usuário. */
  const chooseSource = async () => {
    const current = describeSource(source);
    const gaps = missing?.length
      ? `\n\nThis source is missing ${missing.length} of the files the app reads; that content is unavailable.`
      : '';
    const res = await ask({
      title: 'Game data source',
      message:
        `Currently using: ${current}.${gaps}\n\n` +
        'The built-in SRD 5.2 content works offline and needs no download. To use other content, paste a GitHub repository or release link, or the address of a folder of game data in the 5etools format. Your characters are not affected.',
      fields: [{
        type: 'text',
        name: 'url',
        label: 'Data address',
        placeholder: SOURCE_PLACEHOLDER,
        default: source?.kind === 'url' ? source.base : '',
      }],
      actions: [
        { label: 'Cancel', value: null },
        { label: 'Use SRD 5.2', value: 'srd' },
        { label: 'Use this address', value: 'url', tone: 'primary' },
      ],
    });
    if (!res || res.action == null) return;
    if (res.action === 'srd') {
      if (source?.kind === 'srd') return;
      closeAll();
      changeSource(SRD_SOURCE);
      return;
    }
    const result = await withWaiting('Checking the address', () => resolveSourceInput(res.values.url));
    if (!result.ok && !result.base) {
      const title = result.reason === 'no-repo' ? 'Repository not found' : 'Invalid address';
      await alert({ title, message: describeProblem(result) });
      return;
    }
    if (!result.ok) {
      const anyway = await confirm({ title: 'No game data found', message: describeProblem(result), confirmLabel: 'Use anyway' });
      if (!anyway) return;
    }
    if (sameSource(source, { kind: 'url', base: result.base })) return;
    closeAll();
    changeSource({ kind: 'url', base: result.base });
  };

  return { source, chooseSource, updateData, copySetupLink };
}
