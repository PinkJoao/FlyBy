// =============================================================================
// ContinueCard: a última cena jogada, a um toque
// =============================================================================
// O QUE FAZ
//   "Continue" com o nome da cena, o lugar dela na aventura, o dia e, se um combate ficou aberto, a rodada. Abre onde a mesa parou.
//
// FUNÇÕES
//   ContinueCard({ adventures, named }): entre estas aventuras; `named` diz também qual delas é. Nada se nenhuma cena foi jogada.
//
// DECISÕES E ARMADILHAS
//   - Sai do histórico, que tem a data de cada coisa (engine/sceneState, playedOf): ninguém marca nada, e abrir para ler não conta.
//   - O id das aventuras é o gatilho, não a lista: ela muda a cada letra digitada numa delas.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { lastPlayed } from '../../data/adventureRepo';
import Icon from '../common/Icon';
import { shortDay } from './shortDay';
import styles from './ContinueCard.module.css';

export default function ContinueCard({ adventures, named = false }) {
  const navigate = useNavigate();
  const [last, setLast] = useState(null);
  const list = useRef(adventures);
  useEffect(() => {
    list.current = adventures;
  });
  const ids = adventures.map((a) => a.id).sort().join('|');
  useEffect(() => {
    let live = true;
    lastPlayed(list.current).then((found) => live && setLast(found));
    return () => {
      live = false;
    };
  }, [ids]);
  if (!last) return null;
  const { adventure, scene, index, total, at, round } = last;
  const where = [named && (adventure.name || 'Untitled adventure'), `Scene ${index + 1} of ${total}`].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      className={`${styles.card} motion-rise`}
      onClick={() => navigate(`/adventure/${adventure.id}/play/scene/${scene.id}${round ? '/combat' : ''}`)}
    >
      <span className={styles.text}>
        <span className={styles.label}>Continue</span>
        <span className={styles.name}>{scene.name || 'Untitled scene'}</span>
        <span className={styles.sub}>{where}</span>
        <span className={styles.sub}>{`Played ${shortDay(at)}${round ? ` · Combat, round ${round}` : ''}`}</span>
      </span>
      <Icon name="play" className={styles.icon} />
    </button>
  );
}
