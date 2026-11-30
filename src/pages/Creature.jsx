// =============================================================================
// Creature: a página de um monstro ou NPC da aventura (o FlyBy do mestre)
// =============================================================================
// O QUE FAZ
//   Rotas `/adventure/:id/creature/:kind/:ref` (Build) e `/adventure/:id/play/creature/:kind/:ref`
//   (Play), abertas pelas abas NPCs e Monsters da aventura. `kind` é `npc` (o `ref` é o id do NPC)
//   ou `monster` (o `ref` é "Nome|Fonte"). Em Play, a ficha de play mode da criatura (CreatureSheet,
//   a M3); em Build, o bloco inteiro para ler e, no NPC, o nome. A edição do bloco é a M5.
//
// FUNÇÕES
//   Creature(): a página. Por dentro: rename (o nome do NPC) e switchMode.
//
// DECISÕES E ARMADILHAS
//   - O bloco vem do bestiário da fonte configurada (useBestiary): com o SRD embutido só as criaturas do
//     SRD existem; uma criatura que a fonte não tem mostra o aviso, nunca uma ficha vazia.
//   - O modo vem do endereço e viaja, como na aventura e na cena (DDL-0361); o voltar leva à aventura.
//   - Sem o recurso em desenvolvimento ligado, a rota volta para a Home (DDL-0359).
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import BackButton from '../components/common/BackButton';
import EntryContent from '../components/common/EntryContent';
import ModeSwitch from '../components/common/ModeSwitch';
import AdventureMenu from '../components/adventures/AdventureMenu';
import CreatureSheet from '../components/adventures/CreatureSheet';
import { pickCreature, statBlockEntries } from '../selector/entities/creature';
import { listNpcs, saveNpc } from '../data/adventureRepo';
import useBestiary from '../hooks/useBestiary';
import useSettingsStore from '../store/settingsStore';
import styles from './Adventure.module.css';

export default function Creature() {
  const { id, kind, ref } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const play = pathname.includes('/play/');
  const experimental = useSettingsStore((s) => s.experimental);
  const bestiary = useBestiary(true);
  const [npc, setNpc] = useState(undefined);

  useEffect(() => {
    let live = true;
    if (kind === 'npc') listNpcs(id).then((list) => live && setNpc(list.find((n) => n.id === ref) ?? null));
    return () => {
      live = false;
    };
  }, [id, kind, ref]);

  if (!experimental) return <Navigate to="/" replace />;
  if (kind === 'npc' && npc === null) return <Navigate to={`/adventure/${id}`} replace />;

  const target = kind === 'npc' ? npc?.creature : (() => {
    const [name, source] = decodeURIComponent(ref ?? '').split('|');
    return { name, source };
  })();
  const raw = target && !bestiary.loading ? pickCreature(bestiary.list, target.name, target.source) : null;
  const waiting = bestiary.loading || (kind === 'npc' && npc === undefined);
  const name = kind === 'npc' ? npc?.name : target?.name;

  const rename = async (value) => {
    const next = { ...npc, name: value };
    setNpc(next);
    await saveNpc(next);
  };

  const switchMode = (next) =>
    navigate(`/adventure/${id}${next === 'play' ? '/play' : ''}/creature/${kind}/${ref}`, { replace: true });

  return (
    <div className={`${styles.page} motion-page`}>
      <header className={styles.top}>
        <BackButton to={`/adventure/${id}${play ? '/play' : ''}`} label="adventure" />
        <div className={styles.mode}>
          <ModeSwitch mode={play ? 'play' : 'sheet'} onChange={switchMode} />
        </div>
        <AdventureMenu />
      </header>

      {waiting && <p className={styles.muted}>Loading the creature…</p>}
      {!waiting && !raw && (
        <p className={styles.muted}>This creature is not in the current game data. Change the source in Settings, or pick another stat block.</p>
      )}

      {!waiting && raw && play && <CreatureSheet raw={raw} name={name} />}

      {!waiting && raw && !play && (
        <>
          <div className={styles.identity}>
            {kind === 'npc' ? (
              <input
                className={styles.title}
                value={npc.name}
                placeholder="Unnamed NPC"
                aria-label="NPC name"
                onChange={(e) => rename(e.target.value)}
              />
            ) : (
              <h1 className={`${styles.name} ornate-rule ornate-rule-center`}>{raw.name}</h1>
            )}
            <span className={styles.summary}>{kind === 'npc' ? `${raw.name} · ${raw.source}` : raw.source}</span>
          </div>
          <EntryContent entries={statBlockEntries(raw)} />
          <p className={styles.muted}>Editing the stat block comes in a later step. Switch to Play to use it.</p>
        </>
      )}
    </div>
  );
}
