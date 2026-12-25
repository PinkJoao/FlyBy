// =============================================================================
// SceneTiles: os tiles e os cards da cena em Play (o FlyBy do mestre, DDL-0405, DDL-0414)
// =============================================================================
// O QUE FAZ
//   O topo da cena em Play, no desenho da ficha do jogador: os tiles dos números rápidos e, embaixo, os cards das listas,
//   como Conditions e Effects (DDL-0414).
//   - Tiles (SceneTiles), no desenho dos tiles do jogador (ExpandTile, RollTile e ActButton do PlayTiles):
//     - Focus: o foco da cena, os três pilares do XPHB (Combat, Social, Exploration) numa grade como a do alinhamento da
//       ficha; tocar no marcado limpa. Grava na cena (`onFocus`), não no documento de jogo.
//     - Com o foco Combat (DDL-0411): o tile Roll initiative (o d20, que rola e abre a página de combate; durante o
//       combate, a rodada e quem age, que volta a ela).
//     - XP: o XP dos hostis (vivos e caídos) com quantos ainda estão de pé; aberto, cada grupo hostil é uma linha que abre
//       a ficha dele, e fora do combate "Roll initiative". Só no foco Combat (DDL-0416), mesmo com um combate em curso
//       numa cena de outro foco (DDL-0420: a cena que não é de combate não mostra o XP; a volta ao combate é o pod).
//     - Light: Bright, Dim ou Dark ali mesmo.
//   - Cards (SceneCards), no desenho dos cards Conditions e Effects (o cabeçalho com o ícone, o número e o resumo fechado):
//     Secrets e Treasure, só quando a cena tem; Hazards sempre, em qualquer foco, com "Add hazard" (o seletor de armadilhas
//     e perigos gravado na cena como na aba Hazards do Build; DDL-0411, DDL-0416). Cada linha abre uma janela (a prévia
//     do app) com o texto inteiro e o que se faz com ela (Roll for it, Mark found, Hide again; Spot, Disarm, Trigger,
//     Reset; o detalhe do item). A página (ScenePlayView) põe os cards na mesma grade de Scene conditions e Scene effects.
//
// FUNÇÕES
//   SceneTiles(props): os tiles. SceneCards(props): os cards Secrets, Hazards e Treasure.
//   openersOf({ state, db, groups, secret, hazard }): as janelas de um segredo, de uma armadilha e de um item
//     (openSecret(x), openHazard(h), openItem(i)), as mesmas para os cards.
//   ListCard(props): um card de lista (o cabeçalho do ProficienciesCard, o resumo fechado e o corpo que dobra).
//   CardRow(props): uma linha de um card (o nome e, embaixo, o número ou o estado; o toque abre a janela).
//   TurnTile(props): no combate do foco Combat, a rodada e quem age, que abre a página de combate.
//   FocusGrid(props): a grade do foco. FOCUS_LOOK: o rótulo, o ícone e a tinta de cada foco.
//   TileRow(props): uma linha de lista de um tile (o nome e, embaixo, o número ou o estado).
//   fmt(n): o número com vírgulas. cap(t): a primeira letra maiúscula (o estado da armadilha na linha).
//
// DECISÕES E ARMADILHAS
//   - Tiles para os números que se leem de relance, cards para as listas (o pedido do dono, DDL-0414): com Secrets,
//     Hazards e Treasure como tiles, a cena com foco Combat tinha sete tiles numa grade de quatro e um buraco na segunda
//     linha do desktop. Os tiles agora são no máximo quatro (Focus, a iniciativa, XP, Light) e a grade deles estica os que
//     houver pela linha toda (`.tiles`); no celular são dois por linha, e o último de um número ímpar ocupa a linha.
//   - Saíram os tiles Players, People, Time e o da iniciativa (pedido do dono, DDL-0405): os jogadores e as pessoas estão
//     nas abas, a vez e a rodada no pod do combate, e "Roll initiative" ficou dentro do XP e na aba Combatants. O relógio
//     da cena continua correndo pelos rounds; só o avanço à mão saiu com o tile. O da iniciativa voltou só no foco Combat
//     (DDL-0411), onde rolar é o que a cena pede; nos outros focos ele segue dentro do XP.
//   - O card Hazards do foco Combat aparece vazio ("None") para o mestre pôr um perigo do ambiente na luta sem ir ao Build;
//     a armadilha posta aqui é a mesma do Build (createHazard com os números do hazardRules).
//   - A janela resolve a ação escolhida e só então grava (o `value` da prévia): o card e o histórico mudam como pela seção
//     da aba Scene, com os mesmos handlers.
//   - "Mark found" num segredo de teste grava o achado sem os totais ("Found by the party"), para o que se achou sem rolar.
//   - A grade do foco usa a tinta do alinhamento (StatsHeader.module.css): o combate na tinta do mal, o social na do
//     bem, a exploração na neutra; mas um botão por linha com o nome inteiro (SceneTiles.module.css), que não cabe nos
//     quadradinhos da ficha num tile de celular.
//   - As listas dos tiles são TileRow e não o ActButton do jogador: o valor na mesma linha quebrava o nome de um monstro em
//     três linhas num tile estreito; aqui o número desce para uma segunda linha. As linhas dos cards são as do card de
//     efeitos (PlayCards.module.css), um botão inteiro.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import Icon from '../common/Icon';
import Chip from '../common/Chip';
import Collapse from '../common/Collapse';
import ChoiceChips from '../common/ChoiceChips';
import { ActButton, ExpandTile, RollTile } from '../play/PlayTiles';
import useDialogStore from '../../store/dialogStore';
import { showDetailPopup } from '../common/detailPopup';
import itemEntity from '../../selector/entities/item';
import { hazardRuleTags, hazardState, hazardStatus, LIGHTS, memberView, secretFound, secretTally, snippet } from '../../engine/sceneState';
import { noteOf } from '../../selector/entities/environment';
import { SCENE_FOCUS } from '../../schema/adventure';
import sheet from '../builder/StatsHeader.module.css';
import tiles from '../play/PlayTiles.module.css';
import card from '../builder/ProficienciesCard.module.css';
import pc from '../play/PlayCards.module.css';
import styles from './SceneTiles.module.css';

const FOCUS_LOOK = {
  combat: { label: 'Combat', icon: 'hurt', tint: 'alignEvil' },
  social: { label: 'Social', icon: 'group', tint: 'alignGood' },
  exploration: { label: 'Exploration', icon: 'search', tint: 'alignNeutral' },
};

const fmt = (n) => Number(n).toLocaleString('en-US');
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');

/** Uma linha de lista de um tile: o nome e, embaixo, o número ou o estado. */
function TileRow({ label, sub, done, onClick, title }) {
  return (
    <button type="button" className={`${styles.row}${done ? ` ${styles.rowDone}` : ''}`} onClick={onClick} title={title}>
      <span className={styles.rowName}>{label}</span>
      {sub && <span className={styles.rowSub}>{sub}</span>}
    </button>
  );
}

/** No combate, a rodada e quem age: o toque volta à página de combate. */
function TurnTile({ round, name, onClick }) {
  return (
    <div className={sheet.tile}>
      <button type="button" className={sheet.tileHead} data-press onClick={onClick} title="Back to the combat">
        <span className={sheet.tileChevron}><Icon name="hurt" /></span>
        <span className={sheet.value}>{`Round ${round}`}</span>
        <span className={sheet.label}>{name ? `${name}'s turn` : 'Combat'}</span>
      </button>
    </div>
  );
}

/** A grade do foco, no desenho do seletor de alinhamento. */
function FocusGrid({ value, onChange }) {
  return (
    <div className={styles.focusGrid} role="group" aria-label="Scene focus">
      {SCENE_FOCUS.map((f) => {
        const look = FOCUS_LOOK[f];
        const cls = `${styles.focusBtn} ${sheet[look.tint]}${value === f ? ` ${sheet.alignSel}` : ''}`;
        return (
          <button key={f} type="button" aria-pressed={value === f} className={cls} onClick={() => onChange(value === f ? '' : f)}>
            <span className={styles.focusIcon} aria-hidden="true"><Icon name={look.icon} /></span>
            <span>{look.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** As janelas de um segredo, de uma armadilha e de um item, as mesmas nos cards. */
function openersOf({ state, db, groups, secret, hazard }) {
  const open = (opts) => useDialogStore.getState().open({ variant: 'preview', dismissable: true, showClose: true, maxWidth: 560, ...opts });
  /** O segredo inteiro, com o jeito de achar e o que se faz com ele. */
  const openSecret = async (x) => {
    const found = secretFound(state, x.id);
    const from = x.way === 'person' ? (groups.find((g) => g.id === x.from)?.name ?? 'someone not in the cast') : null;
    const how = from ? `From ${from}` : `${x.skill} DC ${x.dc}${x.passive ? ' (passive is enough)' : ''}`;
    const actions = found
      ? [{ label: 'Hide again', value: 'hide' }]
      : from
        ? [{ label: 'Revealed', value: 'reveal', tone: 'primary' }]
        : [{ label: 'Mark found', value: 'found' }, { label: 'Roll for it', value: 'check', tone: 'primary' }];
    const r = await open({
      kicker: 'Secret',
      title: found ? 'Found' : 'Not found yet',
      note: found?.by?.length ? `Found by ${found.by.join(', ')}` : how,
      message: <p>{x.text || 'Nothing written yet.'}</p>,
      actions,
    });
    if (r === 'hide') secret.hide(x);
    else if (r === 'reveal') secret.reveal(x, from);
    else if (r === 'found') secret.found(x);
    else if (r === 'check') secret.check(x);
  };

  /** A armadilha inteira, com o estado e os comandos. */
  const openHazard = async (h) => {
    const s = hazardState(state, h.id);
    const read = hazard.read(h);
    const actions = [
      ...(read ? [{ label: 'Rules', value: 'read' }] : []),
      ...(s ? [{ label: 'Reset', value: 'reset' }] : []),
      ...(!s?.disarmed && h.spot && !s?.spotted ? [{ label: 'Spot', value: 'spot' }] : []),
      ...(!s?.disarmed && h.kind === 'trap' ? [{ label: 'Disarm', value: 'disarm' }] : []),
      ...(!s?.disarmed ? [{ label: h.kind === 'trap' ? 'Trigger' : 'It hits', value: 'trigger', tone: 'primary' }] : []),
    ];
    const status = hazardStatus(state, h);
    const r = await open({
      kicker: h.kind === 'trap' ? 'Trap' : 'Hazard',
      title: h.name || 'A trap',
      note: [hazardRuleTags(h).join(' · '), status && `Now: ${status}`].filter(Boolean).join(' · '),
      message: <p>{h.text || 'No description.'}</p>,
      actions,
    });
    if (r === 'read') read();
    else if (r === 'reset') hazard.reset(h);
    else if (r === 'spot') hazard.spot(h);
    else if (r === 'disarm') hazard.disarm(h);
    else if (r === 'trigger') hazard.trigger(h, false);
  };

  /** O detalhe de um item do tesouro, como na loja. */
  const openItem = (i) => {
    const raw = itemEntity.list(db).find((x) => x.name === i.name && (!i.source || x.source === i.source));
    if (raw) showDetailPopup({ entity: itemEntity, raw, db });
  };

  return { openSecret, openHazard, openItem };
}

/** Um card de lista, no desenho dos cards Conditions e Effects. */
function ListCard({ icon, title, hint, label, count, summary, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? `${card.card} ${card.open}` : card.card} data-empty={(!open && count == null) || undefined}>
      <button type="button" className={card.head} onClick={() => setOpen((v) => !v)} aria-expanded={open} title={hint}>
        <span className={card.icon}><Icon name={icon} /></span>
        <span className={card.title}>{title}</span>
        <span className={card.bonusWrap}>
          <span className={card.bonusLabel}>{label}</span>
          {count != null && <span className={card.bonus}>{count}</span>}
        </span>
        <span className={card.chevron}><Icon name="chevron" /></span>
      </button>
      {!open && summary && <p className={pc.summary}>{summary}</p>}
      <Collapse open={open}>
        <div className={card.body}>{children}</div>
      </Collapse>
    </div>
  );
}

/** Uma linha de um card: o nome e, embaixo, o número ou o estado; o toque abre a janela. */
function CardRow({ label, sub, done, onClick }) {
  return (
    <li>
      <button type="button" className={`${pc.row} ${styles.cardRow}`} onClick={onClick}>
        <span className={pc.rowMain}>
          <span className={pc.rowName}>{label}</span>
          {sub && <span className={done ? `${pc.rowNote} ${styles.cardDone}` : pc.rowNote}>{sub}</span>}
        </span>
        <Icon name="chevronRight" className={styles.cardGo} />
      </button>
    </li>
  );
}

/**
 * Os cards Secrets, Hazards e Treasure da cena em Play (a página os põe na grade de Scene conditions e Scene effects).
 * @param {{ scene: object, state: object, db: object, groups: object[], secret: object, hazard: object, onAddHazard?: () => void }} props
 */
export function SceneCards({ scene, state, db, groups, secret, hazard, onAddHazard }) {
  const { openSecret, openHazard, openItem } = openersOf({ state, db, groups, secret, hazard });
  const secrets = scene.secrets ?? [];
  const tally = secretTally(state, secrets);
  const hazards = scene.hazards ?? [];
  const armed = hazards.filter((h) => !hazardState(state, h.id)?.disarmed).length;
  const items = scene.items.reduce((s, i) => s + (i.quantity ?? 1), 0);
  return (
    <>
      {secrets.length > 0 && (
        <ListCard icon="idea" title="Secrets" hint="The clues found so far" label="Found" count={`${tally.found} of ${tally.total}`} summary={null}>
          <ul className={pc.list}>
            {secrets.map((x) => (
              <CardRow key={x.id} label={snippet(x.text, 80) || 'Nothing written yet'} sub={secretFound(state, x.id) ? 'Found' : x.way === 'person' ? 'Told by someone' : `${x.skill} DC ${x.dc}`} done={!!secretFound(state, x.id)} onClick={() => openSecret(x)} />
            ))}
          </ul>
        </ListCard>
      )}
      <ListCard icon="hurt" title="Hazards" hint="The traps and hazards still there" label={hazards.length ? 'Still there' : 'None'} count={hazards.length ? `${armed} of ${hazards.length}` : null} summary={hazards.filter((h) => !hazardState(state, h.id)?.disarmed).map((h) => h.name || 'A trap').join(', ') || null}>
        {hazards.length > 0 ? (
          <ul className={pc.list}>
            {hazards.map((h) => (
              <CardRow key={h.id} label={h.name || 'A trap'} sub={cap(hazardStatus(state, h)) || (h.kind === 'trap' ? 'Armed' : 'Active')} done={!!hazardState(state, h.id)?.disarmed} onClick={() => openHazard(h)} />
            ))}
          </ul>
        ) : <p className={card.empty}>No traps or hazards here: a collapsing floor, a pit, rising water.</p>}
        {onAddHazard && (
          <div className={pc.adds}>
            <Chip add onCard onClick={onAddHazard} title="Add a trap or a hazard to this scene">Add hazard</Chip>
          </div>
        )}
      </ListCard>
      {items > 0 && (
        <ListCard icon="itemTreasure" title="Treasure" hint="The treasure the scene holds" label="Items" count={items} summary={scene.items.map((i) => i.name).join(', ')}>
          <ul className={pc.list}>
            {scene.items.map((it, i) => (
              <CardRow key={`${it.name}-${i}`} label={it.name} sub={(it.quantity ?? 1) > 1 ? `x${it.quantity}` : null} onClick={() => openItem(it)} />
            ))}
          </ul>
        </ListCard>
      )}
    </>
  );
}

/**
 * Os tiles da cena em Play.
 * @param {{ scene: object, state: object, foes: object[], combat: boolean, loading: boolean,
 *   onFocus: (focus: string) => void, onOpen: (group: object) => void, onStartCombat: () => void,
 *   onLight: (light: string) => void, light: string, vision: string|null, turnName?: string|null, onCombat?: () => void,
 *   dataTour?: string }} props
 */
export default function SceneTiles({ scene, state, foes, combat, loading, onFocus, onOpen, onStartCombat, onLight, light, vision, turnName = null, onCombat, dataTour }) {
  const members = foes.flatMap((g) => g.members.map((m) => memberView(state, m, g.max)));
  const alive = members.filter((v) => !v.down).length;
  const xp = foes.reduce((s, g) => s + (g.xp ?? 0) * g.members.length, 0);
  const focus = FOCUS_LOOK[scene.focus];
  const fight = scene.focus === 'combat';
  const lightRule = LIGHTS.find((l) => l.value === light)?.condition;

  return (
    <div className={`${sheet.tiles} ${tiles.playTiles} ${styles.tiles}`} data-tour={dataTour}>
      <ExpandTile value={focus ? focus.label : 'Open'} label="Focus" title="What the scene is about">
        <FocusGrid value={scene.focus ?? ''} onChange={onFocus} />
        <p className={sheet.emptyNote}>{fight ? 'Tap it again to clear.' : focus ? 'A fight breaks out? Pick Combat for the initiative and the XP.' : 'Combat, social interaction or exploration: the three pillars of play. Combat brings the initiative and the XP.'}</p>
      </ExpandTile>
      {fight && (combat
        ? <TurnTile round={state.combat.round} name={turnName} onClick={onCombat} />
        : <RollTile value="d20" label="Roll initiative" title="Roll initiative and start combat" onRoll={onStartCombat} />)}
      {fight && (
        <ExpandTile value={loading ? '…' : fmt(xp)} label="XP" note={members.length ? `${alive} of ${members.length} standing` : null} title="The hostile creatures and their XP">
          <div className={styles.rows}>
            {foes.map((g) => {
              const down = g.members.filter((m) => memberView(state, m, g.max).down).length;
              const sub = [g.xp ? `${fmt(g.xp * g.members.length)} XP` : null, down ? `${down} down` : null].filter(Boolean).join(' · ');
              return (
                <TileRow
                  key={g.id}
                  label={`${g.name}${g.members.length > 1 ? ` x${g.members.length}` : ''}`}
                  sub={sub}
                  done={down === g.members.length}
                  onClick={() => onOpen(g)}
                  title={`Open ${g.name}`}
                />
              );
            })}
          </div>
          {!foes.length && <p className={sheet.emptyNote}>Nobody hostile right now.</p>}
          {!combat && foes.length > 0 && (
            <div className={styles.rowsFoot}>
              <ActButton icon="dice" tone="hurt" label="Roll initiative" onClick={onStartCombat} title="Roll initiative and start combat" />
            </div>
          )}
        </ExpandTile>
      )}
      <ExpandTile value={LIGHTS.find((l) => l.value === light)?.label} label="Light" note={vision} title="The light in the scene">
        <div className={tiles.acts}>
          <ChoiceChips
            options={LIGHTS.map((l) => ({ value: l.value, label: l.label }))}
            value={light}
            onChange={(v) => v !== light && onLight(v)}
            clearable={false}
            ariaLabel="Light in the scene"
          />
          <p className={sheet.emptyNote}>{lightRule ? noteOf(lightRule) : 'Everyone sees normally.'}{vision ? ` ${vision}: ${noteOf(vision)}.` : ''}</p>
        </div>
      </ExpandTile>
    </div>
  );
}
