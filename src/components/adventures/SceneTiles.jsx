// =============================================================================
// SceneTiles: os tiles da cena em Play (o FlyBy do mestre, DDL-0405)
// =============================================================================
// O QUE FAZ
//   Os tiles do topo da cena em Play, no desenho dos tiles do jogador (ExpandTile e ActButton do PlayTiles):
//   - Focus: o foco da cena, os três pilares do XPHB (Combat, Social, Exploration) numa grade como a do alinhamento da
//     ficha; tocar no marcado limpa. Grava na cena (`onFocus`), não no documento de jogo.
//   - XP: o XP dos hostis (vivos e caídos) com quantos ainda estão de pé; aberto, cada grupo hostil é uma linha que abre a
//     ficha dele, e fora do combate "Roll initiative".
//   - Secrets, Hazards e Treasure, só quando a cena tem: cada linha abre uma janela (a prévia do app) com o texto inteiro e
//     o que se faz com ela (Roll for it, Mark found, Hide again; Spot, Disarm, Trigger, Reset; o detalhe do item).
//   - Light: Bright, Dim ou Dark ali mesmo.
//
// FUNÇÕES
//   SceneTiles(props): os tiles. Por dentro: openSecret(x), openHazard(h), openItem(i): as janelas.
//   FocusGrid(props): a grade do foco. FOCUS_LOOK: o rótulo, o ícone e a tinta de cada foco.
//   TileRow(props): uma linha de lista de um tile (o nome e, embaixo, o número ou o estado).
//   fmt(n): o número com vírgulas. cap(t): a primeira letra maiúscula (o estado da armadilha na linha).
//
// DECISÕES E ARMADILHAS
//   - Saíram os tiles Players, People, Time e o da iniciativa (pedido do dono, DDL-0405): os jogadores e as pessoas estão
//     nas abas, a vez e a rodada no pod do combate, e "Roll initiative" ficou dentro do XP e na aba Combatants. O relógio
//     da cena continua correndo pelos rounds; só o avanço à mão saiu com o tile.
//   - A janela resolve a ação escolhida e só então grava (o `value` da prévia): o card e o histórico mudam como pela seção
//     da aba Scene, com os mesmos handlers.
//   - "Mark found" num segredo de teste grava o achado sem os totais ("Found by the party"), para o que se achou sem rolar.
//   - A grade do foco usa a tinta do alinhamento (StatsHeader.module.css): o combate na tinta do mal, o social na do
//     bem, a exploração na neutra; mas um botão por linha com o nome inteiro (SceneTiles.module.css), que não cabe nos
//     quadradinhos da ficha num tile de celular.
//   - As listas dos tiles são TileRow e não o ActButton do jogador: o valor na mesma linha quebrava o nome de um monstro em
//     três linhas num tile estreito; aqui o número desce para uma segunda linha.
// -----------------------------------------------------------------------------

import Icon from '../common/Icon';
import ChoiceChips from '../common/ChoiceChips';
import { ActButton, ExpandTile } from '../play/PlayTiles';
import useDialogStore from '../../store/dialogStore';
import { showDetailPopup } from '../common/detailPopup';
import itemEntity from '../../selector/entities/item';
import { hazardRuleTags, hazardState, hazardStatus, LIGHTS, memberView, secretFound, secretTally, snippet } from '../../engine/sceneState';
import { noteOf } from '../../selector/entities/environment';
import { SCENE_FOCUS } from '../../schema/adventure';
import sheet from '../builder/StatsHeader.module.css';
import tiles from '../play/PlayTiles.module.css';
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

/**
 * Os tiles da cena em Play.
 * @param {{ scene: object, state: object, db: object, foes: object[], combat: boolean, loading: boolean, groups: object[],
 *   onFocus: (focus: string) => void, onOpen: (group: object) => void, onStartCombat: () => void,
 *   secret: { check: Function, reveal: Function, hide: Function, found: Function },
 *   hazard: { read: Function, spot: Function, disarm: Function, trigger: Function, reset: Function },
 *   onLight: (light: string) => void, light: string, vision: string|null, dataTour?: string }} props
 */
export default function SceneTiles({ scene, state, db, foes, combat, loading, groups, onFocus, onOpen, onStartCombat, secret, hazard, onLight, light, vision, dataTour }) {
  const open = (opts) => useDialogStore.getState().open({ variant: 'preview', dismissable: true, showClose: true, maxWidth: 560, ...opts });
  const members = foes.flatMap((g) => g.members.map((m) => memberView(state, m, g.max)));
  const alive = members.filter((v) => !v.down).length;
  const xp = foes.reduce((s, g) => s + (g.xp ?? 0) * g.members.length, 0);
  const items = scene.items.reduce((s, i) => s + (i.quantity ?? 1), 0);
  const secrets = scene.secrets ?? [];
  const tally = secretTally(state, secrets);
  const hazards = scene.hazards ?? [];
  const armed = hazards.filter((h) => !hazardState(state, h.id)?.disarmed).length;
  const focus = FOCUS_LOOK[scene.focus];
  const lightRule = LIGHTS.find((l) => l.value === light)?.condition;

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

  return (
    <div className={`${sheet.tiles} ${tiles.playTiles}`} data-tour={dataTour}>
      <ExpandTile value={focus ? focus.label : 'Open'} label="Focus" title="What the scene is about">
        <FocusGrid value={scene.focus ?? ''} onChange={onFocus} />
        <p className={sheet.emptyNote}>{focus ? 'Tap it again to clear.' : 'Combat, social interaction or exploration: the three pillars of play.'}</p>
      </ExpandTile>
      {(foes.length > 0 || combat) && (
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
      {secrets.length > 0 && (
        <ExpandTile value={`${tally.found} of ${tally.total}`} label="Secrets" title="The clues found so far">
          <div className={styles.rows}>
            {secrets.map((x) => (
              <TileRow key={x.id} label={snippet(x.text, 60) || 'Nothing written yet'} sub={secretFound(state, x.id) ? 'Found' : x.way === 'person' ? 'Told by someone' : `${x.skill} DC ${x.dc}`} done={!!secretFound(state, x.id)} onClick={() => openSecret(x)} />
            ))}
          </div>
        </ExpandTile>
      )}
      {hazards.length > 0 && (
        <ExpandTile value={`${armed} of ${hazards.length}`} label="Hazards" title="The traps and hazards still there">
          <div className={styles.rows}>
            {hazards.map((h) => (
              <TileRow key={h.id} label={h.name || 'A trap'} sub={cap(hazardStatus(state, h)) || (h.kind === 'trap' ? 'Armed' : 'Active')} done={!!hazardState(state, h.id)?.disarmed} onClick={() => openHazard(h)} />
            ))}
          </div>
        </ExpandTile>
      )}
      {items > 0 && (
        <ExpandTile value={items} label="Treasure" title="What can be found here">
          <div className={styles.rows}>
            {scene.items.map((it, i) => (
              <TileRow key={`${it.name}-${i}`} label={it.name} sub={(it.quantity ?? 1) > 1 ? `x${it.quantity}` : null} onClick={() => openItem(it)} />
            ))}
          </div>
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
