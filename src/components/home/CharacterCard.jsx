// =============================================================================
// CharacterCard: o cartão de um personagem na tela inicial
// =============================================================================
// O QUE FAZ
//   O retrato, o nome, a classe e o nível, quem está ferido (com os PV da última vez que se jogou) e a campanha dele. O toque abre a ficha
//   em Build; o botão de jogar e o ⋯ ficam ao lado, e o "Join" quando a sessão da campanha dele está aberta.
//
// FUNÇÕES
//   CharacterCard({ character, view, seen, cards, live, items, onPlay, onBuild, onJoin }): `seen` é a foto do rosterStore, `cards` as campanhas,
//     `live` a que está com a sessão aberta.
//
// DECISÕES E ARMADILHAS
//   - O toque abre BUILD, e o botão ao lado, o jogo (no lugar da TQ4). Enquanto a criação não termina, o toque abre o
//     guia, e não há botão de jogar.
//   - A cor é da classe (classHue) e só decora. Sem retrato, o emblema da classe é a arte.
//   - No Carousel a arte também abre a ficha, mas só para o toque: o botão "Build" embaixo é o que o teclado e o leitor de tela encontram.
//   - Em Grid o nome vai sobre a arte e o nível num dado; em List e Carousel o nível é escrito. Nunca os dois.
//   - `data-travel` marca o retrato e o nome que viajam até a ficha (usePageTravel).
// -----------------------------------------------------------------------------

import { classNames, totalLevel } from '../../schema/character';
import { shapeOf } from '../../pages/roster';
import Button from '../common/Button';
import HpBar from '../common/HpBar';
import Icon from '../common/Icon';
import MenuButton from '../common/MenuButton';
import { buttonClass } from '../common/buttonClass';
import { portraitIcon } from '../common/portraitIcon';
import { classHue } from './classHue';
import styles from './Roster.module.css';

/** O cartão de um personagem. */
export default function CharacterCard({ character: c, view, seen, cards, live, items, onPlay, onBuild, onJoin }) {
  const name = c.meta.name || 'Unnamed';
  const creating = !!c.meta.creating;
  const level = totalLevel(c);
  const kind = classNames(c);
  const hurt = creating ? null : shapeOf(c, seen);
  const grid = view === 'grid';
  const reel = view === 'carousel';
  const icon = portraitIcon(c);

  const art = c.meta.portrait ? (
    <img className={styles.art} src={c.meta.portrait} alt="" draggable={false} data-travel="portrait" />
  ) : (
    <span className={`${styles.art} ${styles.blank}`} data-travel="portrait"><Icon name={icon} /></span>
  );
  const about = (
    <span className={styles.about}>
      <span className={styles.name} data-travel="name">{name}</span>
      <span className={styles.sub}>
        {grid ? <span className={styles.srOnly}>{`Level ${level} `}</span> : `Level ${level}${kind ? ' · ' : ''}`}
        {kind}
      </span>
      {creating && <span className={styles.meta}>Still being created</span>}
      {hurt && (
        <span className={styles.hurt} data-shape={hurt.word}>
          <HpBar v={{ current: hurt.hp, max: hurt.max }} className={styles.hp} />
          <span>{`${hurt.hp}/${hurt.max} HP`}</span>
          <strong>{hurt.word}</strong>
        </span>
      )}
      {cards && !grid && <span className={styles.meta}>{`In ${cards.map((x) => x.name).join(', ')}`}</span>}
    </span>
  );
  const join = live && <Button size={reel ? 'lg' : grid ? 'sm' : undefined} variant="primary" block={grid || reel} className="motion-pop" title={`The session of ${live.name} is on`} onClick={onJoin}>Join</Button>;
  const more = <MenuButton buttonClassName={buttonClass({ icon: true, className: styles.square })} buttonTitle="Character options" items={items}><span aria-hidden="true"><Icon name="more" /></span></MenuButton>;
  const play = !creating && <Button icon className={styles.square} title="Play" aria-label={`Play ${name}`} onClick={onPlay}><Icon name="play" /></Button>;

  return (
    <li data-motion-key={c.id} data-tilt={view === 'list' ? undefined : ''} className={styles.card} style={{ '--hue': classHue(c) }}>
      <div className={styles.face} data-tilt-face="">
        <Icon name={icon} className={styles.emblem} />
        <button type="button" className={styles.open} data-press onClick={onBuild} aria-hidden={reel || undefined} tabIndex={reel ? -1 : undefined}>
          <span className={styles.srOnly}>{creating ? 'Continue creating ' : 'Open '}</span>
          {art}
          {!reel && about}
        </button>
        {grid && <span className={styles.die} title={`Level ${level}`} aria-hidden="true">{level}</span>}
        <span className={styles.shine} aria-hidden="true" />
        <div className={styles.side}>
          {view === 'list' && join}
          {!reel && play}
          {more}
        </div>
      </div>
      {grid && join}
      {reel && (
        <>
          <span className={styles.stage} aria-hidden="true" />
          {about}
          <div className={styles.pair}>
            {join}
            <Button variant={join ? undefined : 'primary'} size="lg" onPage onClick={onPlay} aria-label={creating ? `Continue creating ${name}` : `Play ${name}`}>
              <Icon name="play" />
              {creating ? 'Continue' : 'Play'}
            </Button>
            <Button size="lg" onPage onClick={onBuild} aria-label={`Build ${name}`}>
              <Icon name="build" />
              Build
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
