// =============================================================================
// SceneLog: o log da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O histórico do play mode do jogador (PlayHistory) sobre o documento de jogo da cena, com o título,
//   a rodada e desfazer e refazer, no CSS do histórico da ficha (Play.module.css). Os cards de dano de
//   um monstro ganham o "Apply to" e os de ataque o "Roll damage" (DM-DESIGN-PROPOSAL §4.5).
//
// FUNÇÕES
//   SceneLog({ play, actions, title, focus }): o log; `title` null tira o título (a gaveta do histórico da página de combate
//     no celular já tem o dela, DDL-0408), e ficam a rodada, desfazer e refazer. `focus` ({ name, show, on, onToggle }) põe
//     o alternador "All | <ator>" embaixo do topo (a página de combate, DDL-0409): ligado, só os cards do ator; na altura dos controles (`size="row"`, DDL-0411).
//
// DECISÕES E ARMADILHAS
//   - Sem "limpar o histórico": o log fica com a cena, para a próxima sessão lembrar (§4.5).
//   - O topo (o título, a rodada, desfazer, refazer e o alternador) fica preso ao rolar (.historySticky, DDL-0414): na coluna
//     da cena, na zona da página de combate, na gaveta e na aba History da cena e da criatura.
//   - O estado do alternador mora em quem chama (a página de combate): a gaveta do celular remonta o log a cada abertura e
//     o filtro não pode voltar a All sozinho. Desfazer e refazer seguem o documento inteiro, filtrado ou não.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import SegmentedControl from '../common/SegmentedControl';
import PlayHistory from '../play/PlayHistory';
import { RoundBadge } from '../play/CombatControls';
import styles from '../../pages/Play.module.css';
import scene from './ScenePlay.module.css';

/**
 * O log da cena, com desfazer e refazer.
 * @param {{ play: object, actions: object, title?: string|null, focus?: { name: string, show: (event: object) => boolean, on: boolean, onToggle: (on: boolean) => void }|null }} props
 */
export default function SceneLog({ play, actions, title = 'History', focus = null }) {
  const { doc, state } = play;
  if (!doc) return null;
  const last = doc.events[doc.cursor - 1];
  const next = doc.events[doc.cursor];
  const filtered = focus?.on ? focus.show : null;
  const none = filtered && doc.events.length > 0 && !doc.events.some(filtered);
  return (
    <section className={scene.log}>
      <div className={styles.historySticky}>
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
      {focus && (
        <SegmentedControl
          className={scene.logFilter}
          size="row"
          ariaLabel="Show in the history"
          value={focus.on ? 'focus' : 'all'}
          onChange={(v) => focus.onToggle(v === 'focus')}
          options={[['all', 'All'], ['focus', focus.name]]}
        />
      )}
      </div>
      {none ? (
        <p className={scene.muted}>{`Nothing about ${focus.name} yet.`}</p>
      ) : doc.events.length ? (
        <PlayHistory doc={doc} onDamage={actions.onDamage} live={{ actionsOf: actions.actionsOf }} show={filtered} />
      ) : (
        <p className={scene.muted}>Nothing happened yet. The rolls of the creatures and what you log of the players show here, and you can undo them.</p>
      )}
    </section>
  );
}
