// =============================================================================
// Adventure: a página de uma aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rota `/adventure/:id`, aberta pelo lado Adventures da Home. Hoje o começo da M1
//   do docs/FUTURE-DM-AND-MULTIPLAYER.md: o nome e as notas da aventura, gravados
//   enquanto se escreve. Os personagens de jogador, os NPCs e as cenas entram nas
//   próximas fases (§7 e §8 do plano).
//
// FUNÇÕES
//   Adventure(): a página. Por dentro: update (muda um campo e agenda a gravação).
//
// DECISÕES E ARMADILHAS
//   - A gravação espera 400 ms parada (e grava ao sair): gravar a cada tecla subiria a
//     aventura ao topo da lista e refaria o carimbo a cada letra.
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0358),
//     como o play mode fazia antes do lançamento.
//   - O voltar leva à Home, que lembra o lado Adventures (settingsStore.homeMode).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import { AutoTextarea } from '../components/common/RoleplayField';
import useAdventureStore from '../store/adventureStore';
import useSettingsStore from '../store/settingsStore';
import styles from './Adventure.module.css';

const SAVE_DELAY = 400;

export default function Adventure() {
  const { id } = useParams();
  const experimental = useSettingsStore((s) => s.experimental);
  const loaded = useAdventureStore((s) => s.loaded);
  const load = useAdventureStore((s) => s.load);
  const stored = useAdventureStore((s) => s.adventures.find((a) => a.id === id) ?? null);
  const save = useAdventureStore((s) => s.save);

  const [draft, setDraft] = useState(null);
  const timer = useRef(null);
  const pending = useRef(null);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => () => {
    clearTimeout(timer.current);
    if (pending.current) save(pending.current);
  }, [save]);

  if (!experimental) return <Navigate to="/" replace />;
  if (!loaded) return <div className={styles.page}><p className={styles.muted}>Loading…</p></div>;
  if (!stored) return <Navigate to="/" replace />;

  const adventure = draft?.id === id ? draft : stored;

  const update = (patch) => {
    const next = { ...adventure, ...patch };
    setDraft(next);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pending.current = null;
      save(next);
    }, SAVE_DELAY);
  };

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton to="/" label="adventures" />
        <span className={styles.kicker}>Adventure</span>
      </header>

      <input
        className={styles.title}
        value={adventure.name}
        placeholder="Untitled adventure"
        aria-label="Adventure name"
        onChange={(e) => update({ name: e.target.value })}
      />

      <label className={styles.field}>
        <span className={styles.label}>Notes</span>
        <AutoTextarea
          className={styles.notes}
          value={adventure.notes}
          placeholder="The premise, the hooks, what the party knows…"
          onChange={(e) => update({ notes: e.target.value })}
        />
      </label>

      <p className={styles.muted}>Player characters, NPCs and scenes come next.</p>
    </div>
  );
}
