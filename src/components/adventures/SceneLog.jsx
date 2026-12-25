// =============================================================================
// SceneLog: o log da cena em jogo (o FlyBy do mestre, M4)
// =============================================================================
// O QUE FAZ
//   O histórico do play mode do jogador (PlayHistory) sobre o documento de jogo da cena, com o título e desfazer e
//   refazer, no CSS do histórico da ficha (Play.module.css). Os cards de dano de um monstro ganham o "Apply to" e os de
//   ataque o "Roll damage" (DM-DESIGN-PROPOSAL §4.5).
//
// FUNÇÕES
//   SceneLog({ play, actions, title, focus, boxed }): o log; `title` null tira o título (a gaveta do histórico da página
//     de combate já tem o dela, DDL-0408). `focus` ({ name, show, on, onToggle }) põe o alternador "All | <ator>" na linha
//     do topo, no lugar do título (a página de combate, DDL-0409, DDL-0415): ligado, só os cards do ator. `boxed` é o
//     histórico numa caixa de altura dada (a coluna da página de combate, a gaveta, a coluna da cena e da criatura no
//     desktop): o topo fica parado fora da rolagem e só a lista rola, com o esmaecido do topo do play mode (DDL-0415).
//
// DECISÕES E ARMADILHAS
//   - Sem "limpar o histórico": o log fica com a cena, para a próxima sessão lembrar (§4.5).
//   - Dois jeitos de prender o topo, os mesmos do play mode do jogador (DDL-0415): numa caixa (`boxed`), o topo fica FORA
//     da rolagem e a lista rola com o esmaecido (.sideScroll, o histórico do desktop do jogador, DDL-0331): o topo não se
//     mexe nunca (o sticky dentro da caixa andava os px do padding antes de prender, o pedido do dono); rolando com a
//     página (a aba History da cena no celular), o topo é sticky logo abaixo da barra de abas presa (.historySticky,
//     DDL-0414).
//   - Sem a rodada no topo (DDL-0415): ela já está na coluna da ordem do combate, no tile da vez da cena e no pod de volta
//     ao combate; repetida no histórico era só ruído.
//   - O estado do alternador mora em quem chama (a página de combate): a gaveta do celular remonta o log a cada abertura e
//     o filtro não pode voltar a All sozinho. Desfazer e refazer seguem o documento inteiro, filtrado ou não.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import Icon from '../common/Icon';
import SegmentedControl from '../common/SegmentedControl';
import PlayHistory from '../play/PlayHistory';
import SharedHistory from '../session/SharedHistory';
import styles from '../../pages/Play.module.css';
import scene from './ScenePlay.module.css';

/**
 * O log da cena, com desfazer e refazer.
 * @param {{ play: object, actions: object, title?: string|null, boxed?: boolean,
 *   focus?: { name: string, show: (event: object) => boolean, on: boolean, onToggle: (on: boolean) => void }|null }} props
 */
export default function SceneLog({ play, actions, title = 'History', focus = null, boxed = false }) {
  const { doc } = play;
  if (!doc) return null;
  const last = doc.events[doc.cursor - 1];
  const next = doc.events[doc.cursor];
  const filtered = focus?.on ? focus.show : null;
  const none = filtered && doc.events.length > 0 && !doc.events.some(filtered);
  const head = (
    <div className={styles.historyHead}>
      {focus ? (
        <SegmentedControl
          className={scene.logFilter}
          size="row"
          ariaLabel="Show in the history"
          value={focus.on ? 'focus' : 'all'}
          onChange={(v) => focus.onToggle(v === 'focus')}
          options={[['all', 'All'], ['focus', <span key="n" className={scene.logName}>{focus.name}</span>]]}
        />
      ) : (
        <span className={styles.historyTitle}>{title && <h2 className={styles.heading}>{title}</h2>}</span>
      )}
      <span className={styles.historyActions}>
        <Button icon onClick={play.undo} disabled={!play.canUndo} title={last ? `Undo: ${last.label}` : 'Nothing to undo'} aria-label="Undo">
          <Icon name="undo" />
        </Button>
        <Button icon onClick={play.redo} disabled={!play.canRedo} title={next ? `Redo: ${next.label}` : 'Nothing to redo'} aria-label="Redo">
          <Icon name="redo" />
        </Button>
      </span>
    </div>
  );
  const list = none ? (
    <p className={scene.muted}>{`Nothing about ${focus.name} yet.`}</p>
  ) : doc.events.length ? (
    <PlayHistory doc={doc} onDamage={actions.onDamage} live={{ actionsOf: actions.actionsOf }} show={filtered} filterKey={filtered ? focus.name : 'all'} />
  ) : (
    <p className={scene.muted}>Nothing happened yet. The rolls of the creatures and what you log of the players show here, and you can undo them.</p>
  );
  const body = <SharedHistory mine="Scene" host>{list}</SharedHistory>;
  if (boxed) {
    return (
      <section className={`${scene.log} ${scene.logBox}`}>
        <div className={`${styles.sideHead} ${scene.logHead}`}>{head}</div>
        <div className={`${styles.sideScroll} ${scene.logScroll} fade-scroll-top`}>{body}</div>
      </section>
    );
  }
  return (
    <section className={scene.log}>
      <div className={styles.historySticky}>{head}</div>
      {body}
    </section>
  );
}
