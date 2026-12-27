// =============================================================================
// TryOut: o teste opcional do personagem, no fim da criação
// =============================================================================
// O QUE FAZ
//   Uma janela com quatro desafios curtos, ligados por uma história: levar um golpe, responder com um ataque ou uma magia da própria
//   ficha, usar uma perícia treinada e uma sem treino. Cada um diz a situação, o que se rola e por quê, e mostra a regra usada. No fim,
//   o que aconteceu e a porta para mudar algo na ficha.
//
// FUNÇÕES
//   says(r): "14 + 5 = 19". ogreRoll(label, bonus): o d20 do ogro.
//   Suffer(props), Answer(props), Skill(props): os desafios. Options(props): os golpes e as magias entre os quais escolher; howOf(o): a conta de cada um.
//   Closing({ log, sheet, onChange, stops }): o fim. TryOut(props): a janela.
//
// DECISÕES E ARMADILHAS
//   - As provas dentro da criação saíram: sem contexto, no meio de uma escolha, elas confundiam.
//   - Nada daqui é gravado: os PV e o espaço de magia são só do teste, e a janela diz isso na entrada.
//   - O botão principal do rodapé é sempre o próximo passo: rolar e, depois do dado, seguir. "Again" repete o mesmo desafio.
//   - A conta e a chance ficam ACIMA da lista de golpes: mudam a cada toque, e embaixo de oito linhas ninguém as via. A cena só
//     volta com o dado.
//   - Um desafio pode ser pulado, e a janela fecha a qualquer hora: volta à Revisão.
//   - Quem mudou algo volta a uma parada do guia; o convite não aparece de novo, mas a Revisão tem o botão.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { d20Test, rollFormula } from '../../../engine/dice';
import { RIVAL, hits, odds, strike, trialOptions, trialSheet, trialSkills } from '../../../engine/guideTrial';
import { formatBonus } from '../../../engine/math';
import { rollAttackEvent, rollDamageEvent, rollTestEvent } from '../../../engine/playActions';
import { makeEvent } from '../../../engine/playState';
import { SKILL_NAME } from '../../../engine/proficiency';
import { useBackLayer } from '../../../hooks/useBack';
import { slideClass } from '../../../motion';
import { derivedOf } from '../../builder/derivedOf';
import { ABILITY_FULL } from '../../builder/labels';
import AnimatedNumber from '../../common/AnimatedNumber';
import Button from '../../common/Button';
import CloseButton from '../../common/CloseButton';
import Icon from '../../common/Icon';
import LargePanel from '../../common/LargePanel';
import Pips from '../../common/Pips';
import { sceneOf } from './scenes';
import { Duel, Lesson, Odds, Result } from './TrialParts';
import { useTrialRoll } from './useTrialRoll';
import styles from './Trial.module.css';

const DC = 12;

/** A conta do dado. */
const says = (r) => `${r.natural} ${r.total < r.natural ? '-' : '+'} ${Math.abs(r.total - r.natural)} = ${r.total}`;

/** Um d20 do ogro. */
const ogreRoll = (label, bonus) => makeEvent('attack', { label, rolls: d20Test({ parts: [{ label, formula: bonus }] }) });

/** Levar um golpe. */
function Suffer({ character, ac, hp, last, children }) {
  return (
    <>
      <p>Dusk. An ogre steps onto the road, tired and angry, and swings its club at you.</p>
      <p className={styles.how}>The ogre rolls a d20 and adds {RIVAL.attack}. If the total reaches your <b>Armor Class, {ac}</b>, it hits. At the table, the DM makes this roll.</p>
      <Duel character={character} hurt={last?.hit ? last : null}>{children}</Duel>
      {!last && <Odds label="The ogre hits you" value={odds(RIVAL.attack, ac)} />}
      {last && (
        <Result key={says(last.rolls)} value={last.rolls.natural} good={!last.hit} title={`${says(last.rolls)}. ${last.hit ? 'It hits you.' : 'It misses!'}`}>
          {last.hit ? `You take ${last.damage} damage: ${hp + last.damage} hit points become ${hp}.` : `It needed ${ac}. Your armor and your reflexes held.`}
        </Result>
      )}
      {last && <Lesson ids={last.hit ? ['ac', 'hp'] : ['ac']} />}
    </>
  );
}

/** Os golpes e as magias, um por linha. */
function Options({ options, at, onPick }) {
  const detail = (o) => {
    if (o.kind === 'attack') return `${formatBonus(o.bonus)} to hit`;
    return o.kind === 'save' ? `${ABILITY_FULL[o.save.ability]} save, DC ${o.save.dc}` : 'Heals you';
  };
  const cost = (o) => (o.spell ? (o.level ? 'Spends a spell slot' : 'Cantrip, free') : 'Weapon');
  return (
    <div className={styles.options} role="radiogroup" aria-label="Your attacks and spells">
      {options.map((o, i) => (
        <button key={o.key} type="button" role="radio" aria-checked={i === at} className={styles.option} onClick={() => onPick(i)}>
          <Icon name={o.kind === 'heal' ? 'heal' : o.spell ? 'stepSpells' : 'featAttack'} />
          <span><b>{o.name}</b><small>{detail(o)}</small></span>
          <small>{o.kind === 'attack' && !o.spell && /unarmed/i.test(o.name) ? 'Your fists' : cost(o)}</small>
        </button>
      ))}
    </div>
  );
}

/** O que se explica de cada tipo de resposta. */
function howOf(o) {
  if (o.kind === 'heal') return <>No roll to hit: {o.name} gives you back <b>{o.heal}</b> hit points.</>;
  if (o.kind === 'save') return <>This time the ogre rolls. It needs <b>{o.save.dc}</b> on a {ABILITY_FULL[o.save.ability]} saving throw to resist {o.name}.</>;
  return <>Roll a d20 and add {formatBonus(o.bonus)}. Reach the ogre&apos;s <b>Armor Class, {RIVAL.ac}</b>, and you hit.</>;
}

/** Responder ao ogro. */
function Answer({ character, options, slot, at, onPick, last, children }) {
  const o = options[at];
  const chance = o.kind === 'attack' ? odds(o.bonus, RIVAL.ac) : 100 - odds(RIVAL.saves[o.save?.ability] ?? 0, o.save?.dc ?? 10);
  return (
    <>
      <p>Your turn. You can move, and you have one action. What do you do?</p>
      <p className={styles.how}>{howOf(o)}</p>
      {!last && o.kind !== 'heal' && <Odds label={o.kind === 'attack' ? 'You hit' : 'The ogre fails'} value={chance} />}
      {!last && options.length > 1 && <Options options={options} at={at} onPick={onPick} />}
      {(last || options.length === 1) && <Duel character={character} hurt={last?.who === 'foe' && last.hit ? last : null} down={!!last?.hit && last.who === 'foe'}>{children}</Duel>}
      {last && <Result key={last.key} value={last.value} good={last.good} title={last.title}>{last.text}</Result>}
      {last && o.level > 0 && slot && <div className={styles.slots}><Pips left={slot.max - 1} max={slot.max} shape="gem" /><span>One spell slot spent. {slot.max - 1} of {slot.max} left.</span></div>}
      {last && <Lesson ids={[o.kind === 'attack' ? 'd20' : o.kind === 'save' ? 'save' : 'hp', ...(o.level > 0 ? ['slot'] : [])]} />}
    </>
  );
}

/** Usar uma perícia. */
function Skill({ skill, trained, last }) {
  const scene = sceneOf(skill);
  const mod = formatBonus(skill.without);
  return (
    <>
      <p>{trained ? 'The ogre is behind you. Further on:' : 'One more, and this one is not your thing.'}</p>
      <p className={styles.scene}>{scene.setup}</p>
      <p className={styles.how}>
        {trained
          ? <>This is <b>{skill.name}</b>, and you trained for it: {mod} from {ABILITY_FULL[skill.ability]}, and {formatBonus(skill.bonus - skill.without)} for your training.</>
          : <>This is <b>{skill.name}</b>, and you never trained for it: you only add {formatBonus(skill.bonus)}, from {ABILITY_FULL[skill.ability]}.</>}
        {' '}The DM sets the number to reach. Here it is <b>{DC}</b>.
      </p>
      <Odds label="Your chance" value={odds(skill.bonus, DC)} />
      {trained && <Odds label="Without the training" value={odds(skill.without, DC)} faint />}
      {last && <Result key={says(last.rolls)} value={last.rolls.natural} good={last.ok} title={`${says(last.rolls)}. ${last.ok ? 'You did it!' : 'Not this time.'}`}>{last.ok ? scene.yes : scene.no}</Result>}
      {last && <Lesson ids={[trained ? 'prof' : 'mods']} />}
    </>
  );
}

/** O fim: o que aconteceu e o que dá para mudar. */
function Closing({ rows, stops, onChange }) {
  return (
    <>
      <p className={styles.scene}>That is most of the game: someone describes, you choose, and a d20 decides.</p>
      <h3 className={styles.title}>Want to change anything?</h3>
      <div className={styles.options}>
        {rows.filter((r) => stops.has(r.stop)).map((r) => (
          <button key={r.stop} type="button" className={styles.option} onClick={() => onChange(r.stop)}>
            <Icon name={r.icon} />
            <span><b>{r.name}</b><small>{r.text}</small></span>
            <small className={styles.change}>Change</small>
          </button>
        ))}
      </div>
    </>
  );
}

/**
 * A janela do teste.
 * @param {{ character: object, db: object, stops: Set<string>, onClose: () => void, onChange: (stop: string) => void, onSheet: () => void, onPlay: () => void }} props
 */
export default function TryOut({ character, db, stops, onClose, onChange, onSheet, onPlay }) {
  const { roll, busy, dice } = useTrialRoll();
  const sheet = useMemo(() => derivedOf(trialSheet(character, db), db), [character, db]);
  const plan = useMemo(() => trialOptions(character, db), [character, db]);
  const skills = useMemo(() => trialSkills(character, sheet, SKILL_NAME), [character, sheet]);
  const list = [{ id: 'suffer', name: 'Take a hit' }, plan && { id: 'answer', name: 'Strike back' }, skills.trained && { id: 'trained', name: 'Use what you know' }, skills.untrained && { id: 'untrained', name: 'Try your luck' }].filter(Boolean);
  const [at, setAt] = useState(0);
  const [log, setLog] = useState({});
  const [pick, setPick] = useState(0);
  const [hp, setHp] = useState(sheet.maxHp);
  useBackLayer(true, onClose);
  const ac = sheet.armorClass?.total ?? 10;
  const stage = list[at] ?? null;
  const last = stage ? log[stage.id] ?? null : null;
  const option = plan?.options[pick];
  const note = (entry) => setLog((l) => ({ ...l, [stage.id]: entry }));

  const suffer = () => {
    setHp(sheet.maxHp);
    roll(ogreRoll('Ogre', RIVAL.attack), ({ rolls }) => {
      const hit = hits(rolls, ac);
      const damage = hit ? Math.min(sheet.maxHp - 1, rollFormula(RIVAL.damage).total) : 0;
      setHp(sheet.maxHp - damage);
      note({ who: 'hero', hit, rolls, damage });
    });
  };
  const answer = () => {
    const o = option;
    if (o.kind === 'heal') {
      const healed = Math.min(sheet.maxHp - hp, Math.max(1, rollFormula(o.heal).total));
      setHp(hp + healed);
      return note({ who: 'hero', key: `heal-${healed}`, value: healed, good: true, title: healed ? `You regain ${healed} hit points.` : 'You are already at your best.', text: 'Healing never goes past your maximum.' });
    }
    const damageOf = (critical) => rollDamageEvent({ catalog: plan.catalog, attack: o.attack, options: { critical } }).rolls.total;
    const own = o.kind === 'attack';
    const event = own ? rollAttackEvent({ catalog: plan.catalog, attack: o.attack }) : ogreRoll('Ogre', RIVAL.saves[o.save.ability] ?? 0);
    return roll(event, ({ rolls }) => {
      const r = strike(o, rolls, damageOf(own && rolls.isCritical));
      const title = own ? (r.hit ? 'You hit!' : 'You miss.') : r.hit ? 'The ogre fails.' : 'The ogre resists.';
      const text = r.damage ? `${o.name} deals ${r.damage} damage${r.hit ? '. The ogre has had enough, and leaves.' : ', half of the full amount.'}` : own ? 'It happens to everyone. Next turn you try again.' : 'The spell does nothing this time.';
      note({ who: 'foe', hit: r.hit, key: `${says(rolls)}-${r.damage}`, value: rolls.natural, good: r.hit, title: `${says(rolls)}. ${title}`, text });
    });
  };
  const check = (skill) => roll(
    rollTestEvent({ catalog: plan.catalog, test: { type: 'skill', id: skill.skill }, name: skill.name }),
    ({ rolls }) => note({ rolls, ok: rolls.total >= DC }),
  );
  const act = {
    suffer: { label: 'Let it swing', run: suffer },
    answer: { label: option?.verb, run: answer },
    trained: { label: `Roll ${skills.trained?.name}`, run: () => check(skills.trained) },
    untrained: { label: `Roll ${skills.untrained?.name}`, run: () => check(skills.untrained) },
  }[stage?.id];
  const again = () => setLog((l) => ({ ...l, [stage.id]: null }));
  const name = character.meta?.name && character.meta.name !== 'New Character' ? character.meta.name : 'You';
  const bars = <span className={styles.bar}>{name}, <AnimatedNumber value={hp} /> of {sheet.maxHp} HP</span>;
  const best = plan?.options[pick];
  const rows = [
    { stop: 'equipment', icon: 'stepGear', name: 'Gear', text: `Your Armor Class is ${ac}` },
    { stop: 'spells', icon: 'stepSpells', name: 'Spells', text: 'Pick other cantrips or spells' },
    { stop: 'abilities', icon: 'stepAbilities', name: 'Abilities', text: best?.kind === 'attack' ? `You hit with ${formatBonus(best.bonus)}` : 'The numbers behind every roll' },
    { stop: 'background', icon: 'stepStory', name: 'Background and skills', text: [skills.trained, skills.untrained].filter(Boolean).map((s) => `${s.name} ${formatBonus(s.bonus)}`).join(', ') },
    { stop: 'class', icon: 'originClass', name: 'Class', text: 'Start again from what you do best' },
  ];

  return (
    <LargePanel fit onDismiss={onClose} backdropCloses={false} maxWidth={620} maxHeight={760} z={120} label="Try out your character">
      <header className={styles.head}>
        <span className={styles.count} aria-label={stage ? `Test ${at + 1} of ${list.length}` : 'Done'}>
          {list.map((s, i) => <i key={s.id} data-on={i <= at ? '' : undefined} />)}
        </span>
        <CloseButton onClick={onClose} />
      </header>
      <div key={stage?.id ?? 'end'} className={`${styles.trial} fade-scroll ${slideClass(at ? 'next' : null)}`} data-trial={stage?.id ?? 'end'}>
        <h2 className={styles.heading}>{stage?.name ?? 'You made it to dawn'}</h2>
        {stage?.id === 'suffer' && <Suffer character={character} ac={ac} hp={hp} last={last}>{bars}</Suffer>}
        {stage?.id === 'answer' && <Answer character={character} options={plan.options} slot={plan.slot} at={pick} onPick={setPick} last={last}>{bars}</Answer>}
        {(stage?.id === 'trained' || stage?.id === 'untrained') && <Skill skill={skills[stage.id]} trained={stage.id === 'trained'} last={last} />}
        {!stage && <Closing rows={rows} stops={stops} onChange={onChange} />}
      </div>
      <footer className={styles.foot}>
        {stage ? (
          <>
            {last ? <Button size="lg" onClick={again} disabled={busy}>Again</Button> : <Button size="lg" onClick={() => setAt(at + 1)} disabled={busy}>Skip</Button>}
            {last
              ? <Button size="lg" variant="primary" onClick={() => setAt(at + 1)}>{list[at + 1] ? `Next: ${list[at + 1].name}` : 'Finish'}</Button>
              : <Button size="lg" variant="primary" onClick={act.run} disabled={busy}>{act.label}</Button>}
          </>
        ) : (
          <>
            <Button size="lg" onClick={onPlay}>Play</Button>
            <Button size="lg" variant="primary" onClick={onSheet}>Open the sheet</Button>
          </>
        )}
      </footer>
      {dice}
    </LargePanel>
  );
}
