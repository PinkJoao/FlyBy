// =============================================================================
// ExportPanel: baixar tudo, um grupo ou uma coisa só
// =============================================================================
// O QUE FAZ
//   A janela Export: o que vai (tudo já marcado), num arquivo só, um por grupo ou um para cada coisa, e se o histórico de jogo vai junto.
//
// FUNÇÕES
//   ExportPanel(): a janela. Por dentro: create() junta e baixa.
//   settingsOf(ids, source): as preferências e a fonte, na forma do arquivo.
//
// DECISÕES E ARMADILHAS
//   - Vários arquivos saem com uma pausa entre eles: o navegador junta os cliques seguidos e perde os últimos. Na primeira vez ele
//     pergunta se o site pode baixar vários.
//   - O que tem senha (o QR das sessões, o intermediário da mesa) não vai, e a janela diz isso.
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';
import { collect } from '../../data/backupRepo';
import { useData } from '../../data/dataContext';
import { backupFile, fileName, splitParts } from '../../schema/backup';
import { saveJson } from '../../saveFile';
import useAdventureStore from '../../store/adventureStore';
import useCharacterStore from '../../store/characterStore';
import useCreatureStore from '../../store/creatureStore';
import useSettingsStore, { travelSettings } from '../../store/settingsStore';
import useTutorialStore from '../../store/tutorialStore';
import Button from '../common/Button';
import PanelFoot from '../common/PanelFoot';
import SegmentedControl from '../common/SegmentedControl';
import Toggle from '../common/Toggle';
import { problem } from '../common/dialog';
import { useDialogClose } from '../common/dialogContext';
import { notify } from '../common/notify';
import { runShown } from '../common/waiting';
import PickGroups from './PickGroups';
import { exportGroups, splitKeys, tell } from './groupsOf';
import styles from './Backup.module.css';

const HOW = [['one', 'One file'], ['group', 'One per group'], ['each', 'One each']];
const PAUSE = 400;

/** As preferências e a fonte, na forma do arquivo. */
function settingsOf(ids, source) {
  const { enabled, seen } = useTutorialStore.getState();
  const values = { preferences: { settings: travelSettings(), tutorials: { enabled, seen } }, source };
  return ids.map((id) => ({ id, value: values[id] }));
}

/** A janela Export. */
export default function ExportPanel() {
  const close = useDialogClose();
  const { source } = useData();
  const characters = useCharacterStore((s) => s.characters);
  const campaigns = useAdventureStore((s) => s.campaigns);
  const adventures = useAdventureStore((s) => s.adventures);
  const creatures = useCreatureStore((s) => s.items);
  const [off, setOff] = useState(() => new Set());
  const [how, setHow] = useState('one');
  const [history, setHistory] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    for (const store of [useCharacterStore, useAdventureStore, useCreatureStore]) if (!store.getState().loaded) store.getState().load();
  }, []);

  const groups = useMemo(() => exportGroups({ characters, campaigns, adventures, creatures, source }), [characters, campaigns, adventures, creatures, source]);
  const keys = groups.flatMap((g) => g.items.map((x) => x.key));
  const picked = new Set(keys.filter((k) => !off.has(k)));
  const ids = splitKeys(picked);

  /** Junta o que está marcado e baixa. */
  const create = async () => {
    setBusy(true);
    try {
      await runShown(async () => {
        const parts = { ...await collect(ids, { history }), settings: settingsOf(ids.settings, source) };
        for (const [i, file] of splitParts(parts, how).entries()) {
          if (i) await new Promise((r) => setTimeout(r, PAUSE));
          saveJson(backupFile(file.parts), fileName(file.name), { compact: true });
        }
      });
    } catch (e) {
      setBusy(false);
      console.error('Failed to export', e);
      await problem({ title: 'Nothing was exported', message: 'FlyBy could not write the file. If a character or campaign has many pictures, export fewer things at a time.', detail: String(e?.message ?? e) });
      return;
    }
    useSettingsStore.getState().noteExport();
    close();
    notify(`Exported ${tell(Object.fromEntries(Object.entries(ids).map(([g, list]) => [g, list.length])))}`);
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panel} inert={busy}>
        <PickGroups groups={groups} picked={picked} onPick={(next) => setOff(new Set(keys.filter((k) => !next.has(k))))} />
        {picked.size > 1 && (
          <div className={styles.choice}>
            <span className={styles.label}>Save as</span>
            <SegmentedControl spread role="radiogroup" ariaLabel="Save as" value={how} onChange={setHow} options={HOW} />
          </div>
        )}
        {ids.characters.length + ids.campaigns.length > 0 && (
          <Toggle label="With the play history" hint="Hit points, spent slots, combats: everything as it is now" checked={history} onChange={setHistory} />
        )}
        <p className={styles.note}>Session invites and the relay password stay on this device.</p>
      </div>
      <PanelFoot>
        <Button variant="primary" disabled={!picked.size} busy={busy} busyLabel="Creating the file…" onClick={create}>Export</Button>
      </PanelFoot>
    </div>
  );
}
