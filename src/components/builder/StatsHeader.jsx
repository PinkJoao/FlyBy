// =============================================================================
// StatsHeader: os tiles do topo e os atributos editáveis
// =============================================================================
// O QUE FAZ
//   Hit Points, Armor Class e Speed são tiles EXPANSÍVEIS, nos mesmos lugares do modo jogo (DDL-0461; o nível por classe abre
//   na linha das classes, ClassLine); Alignment
//   expande com as 9 opções; cada atributo mostra o nome por extenso, o TOTAL e o
//   modificador, e expandido traz Base (com stepper), Bonus e Modifier.
//
// FUNÇÕES
//   StatsHeader(props): o cabeçalho.
//   clamp(n, lo, hi), cap(s): utilitários.
//   ExpandableTile(props), SpeedTile(props), HpTile(props), AcTile(props),
//     AlignmentTile(props): os tiles.
//   AbilityCard(props): um atributo.
//
// DECISÕES E ARMADILHAS
//   - O deslocamento é o do catálogo do jogo (as features e os itens que somam), com o valor adiado: a conta não segura a digitação.
//   - HP: o stepper edita o HP BASE (dados de vida mais ajuste manual), que vira o
//     offset `hpBonus`; o "Bonus" mostra o que vem da CON.
//   - O Stepper do HP preenche a largura do bloco (3 dígitos cabem, a borda não
//     vaza); o dos atributos (6-up no desktop, 3-up no mobile) tem botões e fonte
//     menores, senão o número era espremido a zero.
//   - Cor do alinhamento pelo eixo moral; em tela estreita, só o código (LG).
//   - `data-flip` marca cada tile e cada atributo pela IDENTIDADE (tile-hp,
//     ability-str): na troca para o modo jogo (pages/Character, DDL-0118) o que
//     existe nos dois modos desliza para o lugar novo, e o resto aparece.
// -----------------------------------------------------------------------------

import Button from '../common/Button';
import { useDeferredValue, useMemo, useState } from 'react';
import { ABILITIES } from '../../schema/character';
import { formatBonus } from '../../engine/math';
import { derivePlayCatalog } from '../../engine/playCatalog';
import { SPEED_LABEL } from './labels';
import Stepper from '../common/Stepper';
import { TUT } from '../../tutorial/anchors';
import { ABILITY_FULL } from './labels';
import styles from './StatsHeader.module.css';
import Icon from '../common/Icon';
import Collapse from '../common/Collapse';
import AnimatedNumber from '../common/AnimatedNumber';

const TILE_STEPPER = {
  bg: 'var(--bg-soft)',
  buttonSize: 30,
  fontSize: 17,
  numberColor: 'var(--text-h)',
  style: { width: '100%' },
};

const ABILITY_STEPPER = {
  bg: 'var(--bg-soft)',
  buttonSize: 22,
  gap: 1,
  fontSize: 15,
  numberColor: 'var(--text-h)',
  style: { width: '100%' },
};

const MIN_SCORE = 1;
const MAX_SCORE = 30;

const ALIGNMENT_LABEL = {
  LG: 'Lawful Good', NG: 'Neutral Good', CG: 'Chaotic Good',
  LN: 'Lawful Neutral', N: 'True Neutral', CN: 'Chaotic Neutral',
  LE: 'Lawful Evil', NE: 'Neutral Evil', CE: 'Chaotic Evil',
};
const ALIGNMENT_ORDER = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
const ALIGNMENT_GROUP = {
  LG: 'alignGood', NG: 'alignGood', CG: 'alignGood',
  LN: 'alignNeutral', N: 'alignNeutral', CN: 'alignNeutral',
  LE: 'alignEvil', NE: 'alignEvil', CE: 'alignEvil',
};

export default function StatsHeader({
  derived,
  character,
  db,
  onChangeBaseScore,
  onChangeAlignment,
  onRollHp,
  onAverageHp,
  onChangeHpBonus,
  hpRolled,
}) {
  return (
    <div className={styles.header}>
      <div className={styles.tiles} data-tour={TUT.SHEET_TILES}>
        <HpTile
          maxHp={derived.maxHp}
          classBreakdown={derived.classBreakdown}
          hpBonus={character.hpBonus ?? 0}
          rolled={hpRolled}
          onRoll={onRollHp}
          onAverage={onAverageHp}
          onChangeHpBonus={onChangeHpBonus}
        />
        <AcTile ac={derived.armorClass} />
        <SpeedTile character={character} db={db} derived={derived} />
        <AlignmentTile current={character.identity.alignment} onSelect={onChangeAlignment} />
      </div>

      <div className={styles.abilities} data-tour={TUT.SHEET_ABILITIES}>
        {ABILITIES.map((a) => (
          <AbilityCard
            key={a}
            ability={a}
            total={derived.scores[a]}
            base={character.scores[a]}
            mod={derived.modifiers[a]}
            onStep={(delta) =>
              onChangeBaseScore(a, clamp(character.scores[a] + delta, MIN_SCORE, MAX_SCORE))
            }
          />
        ))}
      </div>
    </div>
  );
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function ExpandableTile({ label, value, children, flip }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? `${styles.tile} ${styles.open}` : styles.tile} data-flip={flip} data-flip-scale="">
      <button type="button" className={styles.tileHead} data-press onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.tileChevron}><Icon name="chevron" /></span>
        <AnimatedNumber value={value} className={styles.value} />
        <span className={styles.label}>{label}</span>
      </button>
      <Collapse open={open}>
        <div className={styles.tileBody}>{children}</div>
      </Collapse>
    </div>
  );
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function SpeedTile({ character, db, derived }) {
  const shown = useDeferredValue(useMemo(() => ({ character, derived }), [character, derived]));
  const { speed, speeds } = useMemo(() => derivePlayCatalog(shown.character, db, { derived: shown.derived }).stats, [shown, db]);
  const modes = Object.keys(SPEED_LABEL).filter((m) => speeds?.[m]);
  return (
    <ExpandableTile label="Speed" value={speed == null ? '-' : `${speed} ft`} flip="tile-move">
      {modes.length === 0 && <p className={styles.emptyNote}>The species sets your speed.</p>}
      {modes.map((m) => (
        <div className={styles.breakRow} key={m}>
          <span className={styles.bName}>
            {SPEED_LABEL[m]}
            {speeds[m].note && <em className={styles.bSub}>{speeds[m].note}</em>}
          </span>
          <span className={styles.bVal}>{speeds[m].feet} ft</span>
        </div>
      ))}
    </ExpandableTile>
  );
}

function HpTile({ maxHp, classBreakdown, hpBonus, rolled, onRoll, onAverage, onChangeHpBonus }) {
  const named = classBreakdown.filter((c) => c.classId && c.hitDie);
  const hitDiceBase = named.reduce((s, c) => s + (c.base ?? 0), 0);
  const conBonus = named.reduce((s, c) => s + (c.con ?? 0), 0);
  const baseValue = hitDiceBase + (hpBonus ?? 0);
  return (
    <ExpandableTile label="Hit Points" value={maxHp ?? '0'} flip="tile-hp">
      {named.length === 0 ? (
        <p className={styles.emptyNote}>Add a class to track hit points.</p>
      ) : (
        <>
          <div className={styles.stepperBlock}>
            <span className={styles.stepLabel}>Base</span>
            <Stepper
              value={baseValue}
              min={0}
              maxDigits={3}
              onChange={(n) => onChangeHpBonus(n - baseValue)}
              ariaLabel="Base hit points"
              {...TILE_STEPPER}
            />
          </div>
          <div className={styles.detailRow}>
            <span className={styles.rowLabel}>Constitution</span>
            <span className={styles.rowValue}>{formatBonus(conBonus)}</span>
          </div>
          {named.map((c, i) => (
            <div className={styles.breakRow} key={`${c.classId}-${i}`}>
              <span className={styles.bName}>{cap(c.classId)}</span>
              <span className={styles.die}>
                {c.level}d{c.hitDie}
              </span>
            </div>
          ))}
          <div className={styles.hpButtons}>
            <Button size="xs" className={styles.hpBtn} disabled={!rolled && !hpBonus} onClick={onAverage}>Reset</Button>
            <Button size="xs" className={styles.hpBtn} variant={rolled ? 'primary' : 'default'} onClick={onRoll}>Roll</Button>
          </div>
        </>
      )}
    </ExpandableTile>
  );
}

function AcTile({ ac }) {
  const breakdown = ac?.breakdown ?? [];
  return (
    <ExpandableTile label="Armor Class" value={ac ? ac.total : '-'} flip="tile-ac">
      {breakdown.length === 0 ? (
        <p className={styles.emptyNote}>Equip armor or a shield to change AC.</p>
      ) : (
        breakdown.map((b, i) => {
          const signed = b.note === 'dex' || b.note === 'item';
          return (
            <div className={styles.breakRow} key={`${b.label}-${i}`}>
              <span className={styles.bName}>{b.label}</span>
              <span className={styles.bVal}>{signed ? formatBonus(b.value) : b.value}</span>
            </div>
          );
        })
      )}
    </ExpandableTile>
  );
}

function AlignmentTile({ current, onSelect }) {
  const [open, setOpen] = useState(false);
  const value = ALIGNMENT_LABEL[current] || 'Unaligned';
  return (
    <div className={open ? `${styles.tile} ${styles.open}` : styles.tile} data-flip="tile-align" data-flip-scale="">
      <button type="button" className={styles.tileHead} data-press onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.tileChevron}><Icon name="chevron" /></span>
        <span className={`${styles.value} ${styles.small}`}>{value}</span>
        <span className={styles.label}>Alignment</span>
      </button>
      <Collapse open={open}>
        <div className={styles.tileBody}>
          <div className={styles.alignGrid}>
            {ALIGNMENT_ORDER.map((code) => {
              const group = styles[ALIGNMENT_GROUP[code]];
              const cls = `${styles.alignBtn} ${group}${current === code ? ` ${styles.alignSel}` : ''}`;
              const [word1, word2] = ALIGNMENT_LABEL[code].split(' ');
              return (
                <button
                  key={code}
                  type="button"
                  title={ALIGNMENT_LABEL[code]}
                  className={cls}
                  onClick={() => onSelect(current === code ? '' : code)}
                >
                  <span className={styles.alignCode}>{code}</span>
                  <span className={styles.alignFull}>
                    <span>{word1}</span>
                    <span>{word2}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Collapse>
    </div>
  );
}

function AbilityCard({ ability, total, base, mod, onStep }) {
  const [open, setOpen] = useState(false);
  const bonus = total - base;

  return (
    <div className={open ? `${styles.ability} ${styles.open}` : styles.ability} data-flip={`ability-${ability}`}>
      <button type="button" className={styles.abilityHead} data-press onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.chevron}><Icon name="chevron" /></span>
        <span className={styles.name}>{ABILITY_FULL[ability]}</span>
        <AnimatedNumber value={total} className={styles.total} />
        <AnimatedNumber value={mod} className={styles.mod}>
          {formatBonus(mod)}
        </AnimatedNumber>
      </button>

      <Collapse open={open}>
        <div className={styles.detail}>
          <div className={styles.stepperBlock}>
            <span className={styles.stepLabel}>Base</span>
            <Stepper
              value={base}
              min={MIN_SCORE}
              max={MAX_SCORE}
              maxDigits={2}
              onChange={(n) => onStep(n - base)}
              ariaLabel={`Base ${ABILITY_FULL[ability]}`}
              {...ABILITY_STEPPER}
            />
          </div>
          <div className={styles.detailRow}>
            <span className={styles.rowLabel}>Bonus</span>
            <span className={styles.rowValue}>{formatBonus(bonus)}</span>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.rowLabel}>Modifier</span>
            <span className={styles.rowValue}>{formatBonus(mod)}</span>
          </div>
        </div>
      </Collapse>
    </div>
  );
}
