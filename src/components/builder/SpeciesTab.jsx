// =============================================================================
// SpeciesTab: a aba de espécie: o rosto dela, a linhagem, as escolhas e os traços
// =============================================================================
// O QUE FAZ
//   A espécie abre com a arte do livro, ou uma paisagem dela, o nome e os números (tamanho, deslocamento, resistência),
//   cada um tocável para a regra. Depois a linhagem (LineagePicker), as escolhas, e os traços em cartões: o texto curto vira no lugar, o longo abre a janela.
//
// FUNÇÕES
//   capitalize(s): o rótulo (o nome real da raça resolvida).
//   Facts(props): os números, com a regra de cada um.
//   SpeciesTab(props): a aba.
//
// DECISÕES E ARMADILHAS
//   - A raça BASE dá as opções de linhagem; a EFETIVA (com a linhagem) dá os traços, os números e as escolhas. Tamanho e
//     sub-escolhas ficam no MESMO choice-bag da espécie; nível e bag alimentam as escolhas de magia.
//   - A fonte exibida é a da LINHAGEM: uma sub-raça pode vir de outro livro (Zariel MTF num Tiefling XPHB).
//   - "Read it all" abre a ficha inteira da espécie, com a história e as imagens: nada do que a aba mostrava saiu.
//   - O que a linhagem trocou acende, e o traço diz o nome dela só por leitor de tela e no título.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { resolveRaceObj, ownedFromDb } from '../../engine/resolve';
import { totalLevel } from '../../schema/character';
import { raceLineages, lineageLabel, speciesChoices } from '../../engine/speciesData';
import { artOf, traitsOf } from '../../selector/speciesParts';
import SelectorPanel from '../../selector/SelectorPanel';
import Invite from '../common/Invite';
import TraitCard from '../common/TraitCard';
import Button from '../common/Button';
import Chip from '../common/Chip';
import { metaChip } from '../common/metaChip';
import { metaRuleEntry } from '../common/metaRule';
import { showRulePopup } from '../common/RulePopup';
import { showDetailPopup } from '../common/detailPopup';
import { TUT } from '../../tutorial/anchors';
import raceEntity from '../../selector/entities/race';
import { makeLineageEntity } from '../../selector/entities/lineage';
import ChoiceList from './ChoiceList';
import { changeLines } from './derivedOf';
import Hero from './Hero';
import LineagePicker from './LineagePicker';
import styles from './SpeciesTab.module.css';

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Os números da espécie, cada um com a regra que o explica. */
function Facts({ race, base, lineages, db }) {
  const extra = lineages.length ? makeLineageEntity(base, db).meta(race).filter((m) => !['Speed', 'Fly', 'Swim', 'Climb'].includes(m.label)) : [];
  const facts = [
    ...raceEntity.meta(race, db),
    ...(race.darkvision && !extra.some((m) => m.label === 'Darkvision') ? [{ label: 'Darkvision', value: `${race.darkvision} ft` }] : []),
    ...extra,
  ];
  return (
    <div className={styles.facts}>
      {facts.map((m) => {
        const rule = metaRuleEntry(db, m);
        return (
          <Chip key={m.label} wrap link={!!rule} onClick={rule ? () => showRulePopup(rule) : undefined} {...metaChip(m)}>
            <b>{m.label}</b> {m.value}
          </Chip>
        );
      })}
    </div>
  );
}

export default function SpeciesTab({ character, db, onPick, onClear, onChangeChoices, onChangeLineage }) {
  const [open, setOpen] = useState(false);
  const species = character.species;
  const base = species ? resolveRaceObj(db, species.id, species.source) : null;
  const race = species ? resolveRaceObj(db, species.id, species.source, species.lineage) : null;
  const lineages = useMemo(() => (base ? raceLineages(db, base) : []), [db, base]);
  const choices = speciesChoices({ db, baseRace: base, raceObj: race, lineage: species?.lineage, level: totalLevel(character), bag: species?.choices });
  const name = base?.name ?? capitalize(species?.id);
  const lineage = species?.lineage ? lineageLabel(species.lineage) : null;
  const shown = race ? { ...race, entries: raceEntity.entries(race, db) } : null;
  const traits = shown ? traitsOf(shown, species.lineage ? base : null) : [];

  const random = () => {
    const all = raceEntity.list(db).filter((r) => r.edition !== 'classic');
    const from = all.filter((r) => r.source === 'XPHB');
    const list = from.length ? from : all;
    if (list.length) onPick(list[Math.floor(Math.random() * list.length)]);
  };

  return (
    <div className={styles.tab}>
      <section className={styles.section} data-tour={TUT.TAB_SPECIES_PICKER}>
        {species ? (
          <>
            <Hero name={name} sub={lineage} icon="originSpecies" clearTitle="Remove the species" art={race ? artOf(race, raceEntity, db) : []} onChange={() => setOpen(true)} onClear={onClear} />
            {race && <Facts race={race} base={base} lineages={species.lineage ? lineages : []} db={db} />}
          </>
        ) : (
          <Invite
            icon="originSpecies"
            text="Your species gives you a size, a speed and a few traits of its own."
            label="Choose species"
            onChoose={() => setOpen(true)}
            onRandom={random}
          />
        )}
      </section>

      {species && !base && <p className={styles.hint}>{name} is not in your content source, so its traits cannot be shown.</p>}

      {lineages.length > 0 && (
        <LineagePicker character={character} base={base} race={race} lineages={lineages} current={species.lineage} db={db} onChange={onChangeLineage} />
      )}

      {choices.length > 0 && (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Species Choices</h3>
          <ChoiceList choices={choices} bag={species.choices} onChange={onChangeChoices} db={db} owned={ownedFromDb(character, db)} character={character} />
        </section>
      )}

      {shown && (
        <section className={styles.section}>
          <div className={styles.head}>
            <h3 className={styles.sectionTitle}>Traits</h3>
            <Button variant="link" onClick={() => showDetailPopup({ entity: raceEntity, raw: race, db })}>Read it all</Button>
          </div>
          {traits.length > 0 ? (
            <div className={styles.traits}>
              {traits.map((t) => (
                <TraitCard
                  key={t.key}
                  name={t.name}
                  entries={t.entries}
                  changed={t.changed}
                  title={t.changed && lineage ? `${t.name}, from ${lineage}` : t.name}
                  onOpen={() => showRulePopup({ type: 'trait', name: t.name, source: race.source, entries: t.entries })}
                />
              ))}
            </div>
          ) : (
            <p className={styles.hint}>This species has no traits of its own.</p>
          )}
        </section>
      )}

      {open && (
        <SelectorPanel
          entity={raceEntity}
          db={db}
          currentId={species ? `${name}|${species.source}` : null}
          onSelect={(raw) => {
            onPick(raw);
            setOpen(false);
          }}
          change={(raw) => changeLines(character, { ...character, species: { id: raw.name.toLowerCase(), source: raw.source, choices: {}, lineage: null } }, db)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
