// =============================================================================
// useAdventureImport: o import e o export dos arquivos do mestre (campanha e aventura)
// =============================================================================
// O QUE FAZ
//   Lê um arquivo do FlyBy (A5, DDL-0366; a campanha, DDL-0454), grava a cópia com ids novos (adventureRepo), recarrega as listas e
//   abre o que chegou. No molde do useCharacterImport: o item de menu chama pickFile e a página monta o input.
//
// FUNÇÕES
//   useAdventureImport(campaignId): { inputRef, onFileChange, pickFile }. Com `campaignId`, a aventura entra nela sem perguntar.
//   askWhere(campaigns): em qual campanha a aventura entra; '' é uma nova, null se a pessoa desistiu.
//   downloadAdventure(id), downloadCampaign(id): baixam o arquivo; com histórico nas cenas, perguntam se ele vai junto (DDL-0380).
//     withHistory(ids, noun): a pergunta; null se a pessoa desistiu. saveFile(file, name, kind): o arquivo no aparelho.
//
// DECISÕES E ARMADILHAS
//   - O import sempre cria cópias (ids novos): importar o mesmo arquivo duas vezes dá duas, nunca sobrescreve o que o mestre já tem.
//   - O arquivo leva as imagens dentro (como texto), então pode ser grande; os jogadores vão só
//     com nome e nível (DDL-0364). O histórico das cenas vai se o mestre quiser (sem ele, uma cópia limpa para
//     outra mesa), e o import o traz para as cenas novas.
// -----------------------------------------------------------------------------

import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ask, problem } from '../components/common/dialog';
import { withWaiting } from '../components/common/waiting';
import useCreatureStore from '../store/creatureStore';
import { adventureHasHistory, exportAdventure, exportCampaign, importAdventure, importCampaign } from '../data/adventureRepo';
import { fileKindOf, importProblem } from '../problems';
import useAdventureStore from '../store/adventureStore';

/** Pergunta se o histórico vai no arquivo: true, false ou null (desistiu). */
async function withHistory(ids, noun) {
  const played = await Promise.all(ids.map(adventureHasHistory));
  if (!played.includes(true)) return false;
  const choice = await ask({
    title: `Export ${noun}`,
    message: `Some scenes have a history (what happened in play). Take it in the file too? Leave it out to share a clean copy of the ${noun}.`,
    actions: [{ label: 'Without it', value: 'no' }, { label: 'With the history', value: 'yes', tone: 'primary' }],
  });
  return choice ? choice === 'yes' : null;
}

/** Baixa um arquivo JSON do FlyBy. */
function saveFile(file, name, kind) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(name || kind).replace(/[^\w.-]+/g, '_')}.flyby-${kind}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Baixa o arquivo de uma aventura. */
export async function downloadAdventure(id) {
  const history = await withHistory([id], 'adventure');
  if (history == null) return;
  const file = await withWaiting('Exporting adventure', () => exportAdventure(id, { history }));
  if (file) saveFile(file, file.adventure.name, 'adventure');
}

/** Baixa o arquivo de uma campanha inteira. */
export async function downloadCampaign(id) {
  const history = await withHistory(useAdventureStore.getState().adventures.filter((a) => a.campaignId === id).map((a) => a.id), 'campaign');
  if (history == null) return;
  const file = await withWaiting('Exporting campaign', () => exportCampaign(id, { history }));
  if (file) saveFile(file, file.campaign.name, 'campaign');
}

/** Em qual campanha a aventura do arquivo entra. */
async function askWhere(campaigns) {
  if (!campaigns.length) return '';
  const res = await ask({
    title: 'Where does it go?',
    message: 'This file is an adventure. It can start a campaign of its own, or join one you have.',
    fields: [{ type: 'select', name: 'to', label: 'Campaign', default: '', options: [{ value: '', label: 'A new campaign' }, ...campaigns.map((c) => ({ value: c.id, label: c.name || 'Untitled campaign' }))] }],
    actions: [{ label: 'Cancel', value: null }, { label: 'Import', value: 'ok', tone: 'primary' }],
    dismissValue: null,
  });
  return res?.action === 'ok' ? res.values.to : null;
}

/** O import do arquivo de uma campanha ou aventura. */
export default function useAdventureImport(campaignId = null) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const pickFile = useCallback(() => inputRef.current?.click(), []);

  const onFileChange = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const { load } = useAdventureStore.getState();
      let raw = null;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        raw = null;
      }
      const whole = fileKindOf(raw) === 'campaign';
      try {
        const to = campaignId ?? (fileKindOf(raw) === 'adventure' ? await askWhere(useAdventureStore.getState().campaigns) : '');
        if (to == null) return;
        const made = await withWaiting(`Importing ${whole ? 'campaign' : 'adventure'}`, async () => {
          const copy = whole ? await importCampaign(raw) : await importAdventure(raw, to);
          await Promise.all([load(), useCreatureStore.getState().load()]);
          return copy;
        });
        navigate(`/${whole ? 'campaign' : 'adventure'}/${made.id}`);
      } catch (err) {
        console.error('Failed to import', err);
        await problem(importProblem(raw, 'adventure', err));
      }
    },
    [navigate, campaignId],
  );

  return { inputRef, onFileChange, pickFile };
}
