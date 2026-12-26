// =============================================================================
// OriginParts: as peças da origem, comuns à aba Background e ao guia (DDL-0328)
// =============================================================================
// O QUE FAZ
//   O alto com o background (Custom ou um pronto), os bônus de atributo, o talento de
//   origem com as sub-escolhas, o que o background já concede e as escolhas de
//   proficiência que sobram. Cada peça recebe a ficha e devolve a origem nova por
//   `onChangeOrigin`; a aba e os passos do guia só as arrumam. As contas ficam em
//   originSetup.js.
//
// FUNÇÕES
//   BackgroundHero(props): o alto da aba (Hero), com a troca, o X e o texto do livro no nome.
//   BoostPicker(props): os bônus (+2/+1 ou +1/+1/+1) nos atributos aceitos. BoostResult(props): o que eles fazem com a nota e o modificador.
//   OriginFeatPicker(props): o talento num cartão, com as escolhas dele dentro (PickSet).
//   OriginGranted(props): o que o background pronto concede (as perícias e a ferramenta).
//   OriginChoices(props): as escolhas de proficiência que sobram.
//
// DECISÕES E ARMADILHAS
//   - O seletor de background nunca fica vazio (resposta B4 do dono); escolher e limpar
//     passam por chooseBackground e clearBackground (originSetup.js), os mesmos do guia.
//   - O texto do background pronto abre pelo nome, no alto da aba. O campo de texto da aba é sempre a história do jogador (resposta B6).
//   - O talento de um background pronto vem travado, com o cadeado e a dica (DDL-0330; o
//     detalhe abre); os do Ravenloft dão
//     uma escolha entre o nomeado e os Dark Gifts (`only` na entity). A lista que o
//     background fixa (o Magic Initiate) sai das sub-escolhas.
//   - Na aba, o talento completo abre dobrado num resumo; no guia (`guided`) nunca, porque o passo é só ele.
//   - +1/+1/+1 num background pronto não tem escolha: vira uma linha de texto.
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';
import { recommendedBoosts, boostsEmpty } from '../../engine/abilityMethods';
import { allowedBoostAbilities, backgroundFixedTool, backgroundOf, backgroundSkills, originChoicesFor } from '../../engine/backgrounds';
import { formatBonus } from '../../engine/math';
import { ownedFromDb, resolveFeat } from '../../engine/resolve';
import { totalLevel } from '../../schema/character';
import { artOf } from '../../selector/speciesParts';
import SelectorPanel from '../../selector/SelectorPanel';
import backgroundEntity, { backgroundIdOf } from '../../selector/entities/background';
import skillEntity from '../../selector/entities/skill';
import toolEntity from '../../selector/entities/tool';
import { choicesComplete } from '../wizard/createGuideContext';
import { boostMode, chooseBackground, classIdOf, clearBackground, isBoostFixed, originFeatChoices, originFeatSetup, originWith, pickedLine } from './originSetup';
import SegmentedControl from '../common/SegmentedControl';
import ChoiceChips from '../common/ChoiceChips';
import { showDetailPopup } from '../common/detailPopup';
import ChoiceList from './ChoiceList';
import Hero from './Hero';
import PickSet, { PickToken } from './PickSet';
import { changeLines, derivedOf } from './derivedOf';
import { prereqStatus } from '../../engine/prereq';
import { pickFace } from './pickFace';
import { ABILITY_FULL, SKILL_LABEL } from './labels';
import styles from './OriginParts.module.css';

/** O alto da aba: a arte do background e a troca; o nome abre o texto dele. */
export function BackgroundHero({ character, db, onChangeOrigin }) {
  const [open, setOpen] = useState(false);
  const origin = character.origin ?? {};
  const bg = backgroundOf(character, db);
  const gone = !bg && origin.background?.id ? origin.background.id : null;
  const pick = async (raw) => {
    const next = await chooseBackground(character, db, raw);
    if (!next) return;
    onChangeOrigin(next);
    setOpen(false);
  };
  const clear = async () => {
    const next = await clearBackground(character);
    if (next) onChangeOrigin(next);
  };
  return (
    <>
      <Hero
        name={bg?.name ?? gone ?? 'Custom Background'}
        sub={bg || gone ? null : 'Built piece by piece'}
        icon="stepStory"
        wide
        art={bg ? artOf(bg, backgroundEntity, db) : []}
        onOpen={bg ? () => showDetailPopup({ entity: backgroundEntity, raw: bg, db }) : null}
        onChange={() => setOpen(true)}
        onClear={clear}
        clearTitle="Back to an empty Custom Background"
      />
      {gone && <p className={styles.grantedLabel}>{gone} is not in your content source, so what it gives cannot be shown.</p>}
      {open && (
        <SelectorPanel entity={backgroundEntity} db={db} currentId={backgroundIdOf(origin)} onSelect={pick} onClose={() => setOpen(false)} change={(raw) => changeLines(character, { ...character, origin: originWith(character, db, raw) }, db)} />
      )}
    </>
  );
}

/** O que os bônus fazem com cada atributo: a nota e o modificador, antes e depois. */
export function BoostResult({ character, db }) {
  const now = derivedOf(character, db);
  const before = useMemo(() => derivedOf({ ...character, origin: { ...character.origin, abilityBoosts: [] } }, db), [character, db]);
  const raised = [...new Set((character.origin?.abilityBoosts ?? []).map((b) => b.ability).filter(Boolean))];
  if (!now || !before || !raised.length) return null;
  return (
    <ul className={styles.results}>
      {raised.map((a) => {
        const [from, to] = [before.modifiers[a], now.modifiers[a]];
        return (
          <li key={a}>
            <b>{ABILITY_FULL[a]}</b> {before.scores[a]} to {now.scores[a]}, {from === to ? `modifier stays ${formatBonus(to)}` : `modifier ${formatBonus(from)} to ${formatBonus(to)}`}
          </li>
        );
      })}
    </ul>
  );
}

/** Os bônus de atributo nos atributos que a origem aceita. */
export function BoostPicker({ character, db, onChangeOrigin, modeClassName }) {
  const origin = character.origin ?? {};
  const boosts = origin.abilityBoosts ?? [];
  const mode = boostMode(boosts) ?? '2-1';
  const allowed = allowedBoostAbilities(origin, db);
  const ready = !!origin.background;
  const classId = classIdOf(character);

  const setMode = (m) => {
    let next = recommendedBoosts(classId, m, ready ? allowed : null) ?? [];
    if (!next.length && m === '2-1') next = [{ ability: '', amount: 2 }, { ability: '', amount: 1 }];
    else if (!next.length) next = [{ ability: '', amount: 1 }, { ability: '', amount: 1 }, { ability: '', amount: 1 }];
    onChangeOrigin({ ...origin, abilityBoosts: next });
  };
  useEffect(() => {
    if (boosts.length === 0 || (classId && boostsEmpty(boosts))) setMode(boosts.length ? mode : '2-1');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const setBoostAbility = (index, ability) =>
    onChangeOrigin({ ...origin, abilityBoosts: boosts.map((b, i) => (i === index ? { ...b, ability } : b)) });
  const used = new Set(boosts.map((b) => b.ability).filter(Boolean));

  return (
    <>
      <SegmentedControl
        block
        className={modeClassName}
        ariaLabel="How the boosts split"
        value={mode}
        options={[
          ['2-1', '+2 | +1'],
          ['1-1-1', '+1 | +1 | +1'],
        ]}
        onChange={setMode}
      />
      {isBoostFixed(origin, db) ? (
        <p className={styles.fixedBoosts}>{allowed.map((a) => `+1 ${ABILITY_FULL[a]}`).join(', ')}</p>
      ) : (
        <div className={styles.boostRows}>
          {boosts.map((b, i) => (
            <div className={styles.boostRow} key={i}>
              <span className={styles.boostAmount}>+{b.amount}</span>
              <ChoiceChips
                clearable={false}
                ariaLabel={`Ability for +${b.amount}`}
                value={b.ability}
                onChange={(v) => setBoostAbility(i, v)}
                options={allowed.map((x) => ({ value: x, label: ABILITY_FULL[x], disabled: used.has(x) && x !== b.ability }))}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** O talento de origem num cartão, com as escolhas dele dentro. */
export function OriginFeatPicker({ character, db, onChangeOrigin, guided = false, preview = null }) {
  const origin = character.origin ?? {};
  const originFeat = origin.originFeat ?? null;
  const owned = ownedFromDb(character, db);
  const setup = originFeatSetup(character, db);
  const choices = originFeatChoices(character, db);
  const id = originFeat ? `${originFeat.id}|${originFeat.source}` : null;
  const done = choices.length > 0 && choicesComplete(choices, originFeat.choices, db, totalLevel(character));

  const setFeat = (raw) => {
    if (`${raw.name}|${raw.source}` !== id) onChangeOrigin({ ...origin, originFeat: { id: raw.name, source: raw.source, subtype: 'origin', choices: {} } });
    return true;
  };
  const setChoices = (bag) => onChangeOrigin({ ...origin, originFeat: { ...originFeat, choices: bag } });
  const item = originFeat && {
    key: id,
    label: originFeat.id,
    kind: 'feat',
    entity: setup.entity,
    raw: resolveFeat(db, id) ?? null,
    locked: setup.locked ? `The ${backgroundOf(character, db)?.name ?? 'chosen'} background gives this feat. To pick another, switch to the Custom Background.` : null,
    inner: choices.length ? <ChoiceList choices={choices} bag={originFeat.choices} onChange={setChoices} db={db} owned={owned} character={character} /> : null,
    summary: guided || !done ? null : pickedLine(choices, originFeat.choices),
    done,
  };

  return (
    <>
      <PickSet
        choiceId="origin-feat"
        db={db}
        character={character}
        count={1}
        items={item ? [item] : []}
        adders={[{
          key: 'feat',
          label: 'Choose an origin feat',
          entity: setup.entity,
          initialFilterState: setup.filters,
          locked: (raw) => prereqStatus(raw, setup.ctx) === 'bad',
          exclude: (raw) => {
            const rid = `${raw.name}|${raw.source}`;
            return !raw.repeatable && rid !== id && owned.feats.has(rid);
          },
        }]}
        onPick={setFeat}
        change={(raw) => changeLines(character, { ...character, origin: { ...origin, originFeat: { id: raw.name, source: raw.source, subtype: 'origin', choices: {} } } }, db)}
        onRemove={() => onChangeOrigin({ ...origin, originFeat: null })}
      />
      {preview}
    </>
  );
}

/** O que o background pronto concede: as perícias e a ferramenta fixa. */
export function OriginGranted({ character, db }) {
  const bg = backgroundOf(character, db);
  if (!bg) return null;
  const tool = backgroundFixedTool(db, bg);
  const derived = derivedOf(character, db);
  const given = [
    ...backgroundSkills(bg).map((s) => ({ kind: 'skill', entity: skillEntity, name: SKILL_LABEL[s] ?? s })),
    ...(tool ? [{ kind: 'tool', entity: toolEntity, name: tool }] : []),
  ].map((g) => ({ ...g, raw: g.entity.list(db).find((r) => r.name === g.name) ?? null }));
  return (
    <div className={styles.granted}>
      <span className={styles.grantedLabel}>From {bg.name}</span>
      <div className={styles.grantedChips}>
        {given.map((g) => (
          <PickToken key={g.name} label={g.name} face={pickFace(g.kind, g.raw, { db, derived })} onOpen={g.raw ? () => showDetailPopup({ entity: g.entity, raw: g.raw, db }) : undefined} />
        ))}
      </div>
    </div>
  );
}

/** As escolhas de proficiência que sobram (todas, na origem custom). */
export function OriginChoices({ character, db, onChangeOrigin }) {
  const origin = character.origin ?? {};
  return (
    <ChoiceList
      choices={originChoicesFor(origin, db)}
      bag={origin.choices ?? {}}
      onChange={(choices) => onChangeOrigin({ ...origin, choices })}
      db={db}
      owned={ownedFromDb(character, db)}
      character={character}
    />
  );
}
