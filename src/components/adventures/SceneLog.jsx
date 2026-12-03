// =============================================================================
// SceneLog: o log da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O histórico do play mode do jogador (PlayHistory) sobre o documento de jogo da cena, com o título,
//   a rodada e desfazer e refazer, no CSS do histórico da ficha (Play.module.css). Os cards de dano de
//   um monstro ganham o "Apply to" e os de ataque o "Roll damage" (DM-DESIGN-PROPOSAL §4.5).
//
// FUNÇÕES
//   SceneLog({ play, actions, title }): o log; `title` null tira o título (a gaveta do histórico da página de combate
//     no celular já tem o dela, DDL-0408), e ficam a rodada, desfazer e refazer.
//
// DECISÕES E ARMADILHAS
//   - Sem "limpar o histórico": o log fica com a cena, para a próxima sessão lembrar (§4.5).
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import PlayHistory from '../play/PlayHistory';
import { RoundBadge } from '../play/CombatControls';
import styles from '../../pages/Play.module.css';
import scene from './ScenePlay.module.css';

/**
 * O log da cena, com desfazer e refazer.
 * @param {{ play: object, actions: object, title?: string|null }} props
 */
export default function SceneLog({ play, actions, title = 'History' }) {
  const { doc, state } = play;
  if (!doc) return null;
  const last = doc.events[doc.cursor - 1];
  const next = doc.events[doc.cursor];
  return (
    <section className={scene.log}>
      <div className={styles.historyHead}>
        <span className={styles.historyTitle}>
          {title && <h2 className={styles.heading}>{title}</h2>}
          {state?.combat.on && <RoundBadge round={state.combat.round} />}
        </span>
        <span className={styles.historyActions}>
          <Button icon onClick={play.undo} disabled={!play.canUndo} title={last ? `Undo: ${last.label}` : 'Nothing to undo'} aria-label="Undo">
            <Icon name="undo" />
          </Button>
          <Button icon onClick={play.redo} disabled={!play.canRedo} title={next ? `Redo: ${next.label}` : 'Nothing to redo'} aria-label="Redo">
            <Icon name="redo" />
          </Button>
        </span>
      </div>
      {doc.events.length ? (
        <PlayHistory doc={doc} onDamage={actions.onDamage} live={{ actionsOf: actions.actionsOf }} />
      ) : (
        <p className={scene.muted}>Nothing happened yet. The rolls of the creatures and what you log of the players show here, and you can undo them.</p>
      )}
    </section>
  );
}
