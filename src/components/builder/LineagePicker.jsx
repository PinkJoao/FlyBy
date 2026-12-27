// =============================================================================
// LineagePicker: a escolha da linhagem de uma espécie, na ficha e no guia
// =============================================================================
// O QUE FAZ
//   Até seis linhagens ficam lado a lado, cada uma com o que só ela dá; mais que isso, o campo que abre o seletor. No guia, os cartões
//   das páginas dele.
//
// FUNÇÕES
//   LineagePicker(props): a escolha. Dentro dele, saying(v): a frase de uma linhagem.
//
// DECISÕES E ARMADILHAS
//   - Saiu da SpeciesTab para o guia usar a mesma peça; os estilos seguem no módulo dela.
//   - Tocar na linhagem já escolhida não faz nada: trocar de linhagem limpa as escolhas dela.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { lineageLabel, lineageSelectorLabel } from '../../engine/speciesData';
import { artOf, lineageLines } from '../../selector/speciesParts';
import PickerField from '../common/PickerField';
import SelectorPanel from '../../selector/SelectorPanel';
import Button from '../common/Button';
import Thumb from '../common/Thumb';
import raceEntity from '../../selector/entities/race';
import { makeLineageEntity } from '../../selector/entities/lineage';
import { lineOfPick } from '../../engine/guidePicks';
import { useLean } from '../wizard/leanPicks';
import { changeLines } from './derivedOf';
import PickCards from './PickCards';
import styles from './SpeciesTab.module.css';

const SIDE_BY_SIDE = 6;

/** A escolha da linhagem. */
export default function LineagePicker({ character, base, race, lineages, current, db, onChange }) {
  const [open, setOpen] = useState(false);
  const lines = useMemo(() => lineageLines(lineages, base), [lineages, base]);
  const entity = useMemo(() => makeLineageEntity(base, db), [base, db]);
  const label = lineageSelectorLabel(base);
  const saying = (v) => lines.get(v.name) || entity.meta(v).map((m) => `${m.label} ${m.value}`).join(', ') || 'The same traits, with another look and story.';
  const lean = useLean();
  if (lean) {
    const chosen = lineages.find((v) => v.name === current);
    return (
      <PickCards
        db={db}
        character={character}
        count={1}
        items={chosen ? [{ key: chosen.name, label: lineageLabel(chosen.name), raw: chosen, kind: 'lineage', entity }] : []}
        adders={[{ key: 'lineage', label: 'Choose kind', entity, lineFor: (v) => lineOfPick(lineageLabel(v.name)) ?? saying(v), nameFor: (v) => lineageLabel(v.name), artFor: (v) => artOf(v, raceEntity, db)[0]?.src ?? null, iconFor: () => 'originSpecies' }]}
        onPick={(v) => {
          onChange(v.name);
          return true;
        }}
        onRemove={() => onChange(null)}
        change={(v) => changeLines(character, { ...character, species: { ...character.species, lineage: v.name, choices: {} } }, db)}
      />
    );
  }
  if (lineages.length > SIDE_BY_SIDE) {
    return (
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>{label}</h3>
        <PickerField
          entity={entity}
          db={db}
          current={current ? { label: lineageLabel(current), source: race?.source ?? base.source, id: current, about: lines.get(current) } : null}
          placeholder={`Choose ${label.toLowerCase()}…`}
          onSelect={(v) => onChange(v.name)}
          onClear={() => onChange(null)}
          showInfo={false}
        />
      </section>
    );
  }
  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h3 className={styles.sectionTitle}>{label}</h3>
        <span className={styles.links}>
          {current && <Button variant="link" onClick={() => onChange(null)}>Clear</Button>}
          <Button variant="link" onClick={() => setOpen(true)}>Compare</Button>
        </span>
      </div>
      <div className={styles.lineages} role="radiogroup" aria-label={label}>
        {lineages.map((v) => {
          const on = v.name === current;
          const art = artOf(v, raceEntity, db)[0];
          return (
            <button key={v.name} type="button" role="radio" aria-checked={on} className={on ? `${styles.lineage} ${styles.on}` : styles.lineage} onClick={() => !on && onChange(v.name)}>
              <span className={styles.lineageName}>
                {art && <Thumb src={art.src} icon="originSpecies" width={34} className={styles.lineageArt} />}
                {lineageLabel(v.name)}
              </span>
              <span className={styles.lineageSays} data-entries>{saying(v)}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <SelectorPanel
          entity={entity}
          db={db}
          currentId={current ?? null}
          onSelect={(v) => {
            if (v.name !== current) onChange(v.name);
            setOpen(false);
          }}
          change={(v) => changeLines(character, { ...character, species: { ...character.species, lineage: v.name, choices: {} } }, db)}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
