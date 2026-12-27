// =============================================================================
// ImportPanel: escolher o que entra de um ou mais arquivos
// =============================================================================
// O QUE FAZ
//   A janela Import: o que os arquivos trazem, o que disso já está neste aparelho, e o que fazer com esses: guardar os dois ou trocar.
//
// FUNÇÕES
//   ImportPanel({ items, bad }): `items` com o `clash` de cada um (backupRepo.clashOf); `bad`, os arquivos que não eram do FlyBy.
//     Por dentro: bring() grava.
//   rowOf(item): a linha de um item. lineOf(item): a frase curta dele. usedNow(items): quem não pode ser trocado agora, numa sessão.
//   takePreferences(item): usa as preferências do arquivo.
//
// DECISÕES E ARMADILHAS
//   - O que já está igual aqui vem desmarcado: importar de novo o mesmo arquivo não faz nada.
//   - Com poucas coisas (FEW), ou com algo que já está aqui, o grupo nasce aberto: é o que a pessoa precisa ler.
//   - "Keep both" é o padrão: nada se perde sem a pessoa pedir.
//   - Antes de gravar o app volta para a tela inicial: uma ficha ou campanha aberta tem um rascunho que se grava ao sair, e ele passaria
//     por cima do que chegou.
//   - Um item que falha não impede os outros, e o nome dele aparece no fim. A fonte de dados é a última: ela recarrega o app.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../../data/dataContext';
import { restore } from '../../data/backupRepo';
import { characterLine, GROUPS } from '../../schema/backup';
import { describeSource, sameSource } from '../../data/dataSource';
import useAdventureStore from '../../store/adventureStore';
import useCharacterStore from '../../store/characterStore';
import useCreatureStore from '../../store/creatureStore';
import useSessionStore from '../../store/sessionStore';
import useSettingsStore from '../../store/settingsStore';
import useTutorialStore from '../../store/tutorialStore';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import { alert, closeAll, problem } from '../common/dialog';
import { notify } from '../common/notify';
import { withWaiting } from '../common/waiting';
import PickGroups from './PickGroups';
import { LABELS, tell } from './groupsOf';
import styles from './Backup.module.css';

const SETTLE = 300;
const FEW = 6;
const HERE = {
  same: 'Already here, nothing changed',
  newer: 'Already here. The file is newer',
  older: 'Already here. The one here is newer',
  here: 'Already here',
};
const MODES = [['both', 'Keep both'], ['replace', 'Replace']];
const MODE_HINT = { both: 'What is here stays, and the file comes in beside it', replace: 'The file takes the place of what is here. This cannot be undone' };

/** A frase curta de um item. */
function lineOf({ group, form, id, data }) {
  if (form === 'actor') return 'Foundry character';
  if (form === 'adventure') return 'An adventure, in a campaign of its own';
  if (group === 'characters') return characterLine(data.character);
  if (group === 'campaigns') return `${data.adventures?.length ?? 0} ${data.adventures?.length === 1 ? 'adventure' : 'adventures'}`;
  if (group === 'creatures') return data.base ? `Based on ${data.base.name}` : '';
  return id === 'source' ? describeSource(data.value) : 'They take the place of the ones here';
}

/** A linha de um item, com o aviso de quem já está aqui. */
const rowOf = (item) => ({ key: item.key, name: item.name, sub: [lineOf(item), HERE[item.clash]].filter(Boolean).join(' · '), tone: item.clash ? 'notice' : null });

/** Quem está numa sessão agora e não pode ser trocado. */
function usedNow(items) {
  const { host, guest } = useSessionStore.getState();
  return items.find((x) => x.id && (x.id === host?.campaignId || x.id === guest?.characterId));
}

/** As preferências de um arquivo. */
function takePreferences({ data: { value } }) {
  useSettingsStore.getState().adopt(value.settings);
  useTutorialStore.getState().adopt(value.tutorials);
}

/** A janela Import. */
export default function ImportPanel({ items, bad = [] }) {
  const navigate = useNavigate();
  const { db, source, changeSource } = useData();
  const [picked, setPicked] = useState(() => new Set(items.filter((x) => x.clash !== 'same').map((x) => x.key)));
  const [mode, setMode] = useState('both');
  const groups = GROUPS.map((g) => ({ id: g, label: LABELS[g], items: items.filter((x) => x.group === g).map(rowOf) }))
    .filter((g) => g.items.length)
    .map((g) => ({ ...g, open: items.length <= FEW || g.items.some((x) => x.tone) }));
  const chosen = items.filter((x) => picked.has(x.key));
  const clashes = chosen.filter((x) => x.clash && x.group !== 'settings');

  /** Grava o que está marcado. */
  const bring = async () => {
    const replace = mode === 'replace';
    const busy = replace && usedNow(clashes);
    if (busy) {
      await problem({ title: 'A session is on', message: `${busy.name} is in a session now. End it first, or keep both.` });
      return;
    }
    closeAll();
    navigate('/');
    const failed = [];
    const counts = {};
    const out = { warnings: [] };
    await withWaiting('Importing', async () => {
      await new Promise((r) => setTimeout(r, SETTLE));
      const order = [...chosen].sort((a, b) => (b.group === 'creatures') - (a.group === 'creatures'));
      for (const item of order.filter((x) => x.group !== 'settings')) {
        try {
          const own = {};
          await restore(item, { replace, compendium: db, out: own });
          out.warnings.push(...(own.warnings ?? []).map((w) => `${item.name}: ${w}`));
          counts[item.group] = (counts[item.group] ?? 0) + 1;
        } catch (e) {
          console.error('Failed to import', item.name, e);
          failed.push(item.name);
        }
      }
      const prefs = chosen.find((x) => x.key === 'settings:preferences');
      if (prefs) takePreferences(prefs);
      if (chosen.some((x) => x.group === 'settings')) counts.settings = 1;
      await Promise.all([useCharacterStore, useAdventureStore, useCreatureStore].map((s) => s.getState().load()));
    });
    if (counts.characters || counts.campaigns) useSettingsStore.getState().setHomeMode(counts.characters ? 'characters' : 'adventures');
    if (failed.length) await problem({ title: `${failed.length} of ${chosen.length} did not come in`, message: `FlyBy could not read: ${failed.join(', ')}. Everything else is here.` });
    else notify(`Imported ${tell(counts)}`);
    if (out.warnings.length) await alert({ title: 'Imported with notes', message: out.warnings.join('\n\n') });
    const next = chosen.find((x) => x.key === 'settings:source')?.data.value;
    if (next && !sameSource(source, next)) await changeSource(next);
  };

  return (
    <div className={styles.panel}>
      {clashes.length > 0 && (
        <div className={styles.choice}>
          <span className={styles.label}>For what is already here</span>
          <SegmentedControl spread role="radiogroup" ariaLabel="For what is already here" value={mode} onChange={setMode} options={MODES} />
          <span className={styles.note}>{MODE_HINT[mode]}</span>
        </div>
      )}
      <PickGroups groups={groups} picked={picked} onPick={setPicked} />
      {bad.length > 0 && <p className={styles.note}>{`Not a FlyBy file, so left out: ${bad.join(', ')}`}</p>}
      <PanelFoot>
        <Button variant="primary" disabled={!chosen.length} onClick={bring}>Import</Button>
      </PanelFoot>
    </div>
  );
}
