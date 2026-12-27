// =============================================================================
// SpellPicker: os truques ou as magias de uma classe, na página do guia
// =============================================================================
// O QUE FAZ
//   Os cartões do guia (PickCards) sobre a lista da classe, escrevendo em `ClassEntry.spells`, o mesmo do Spellbook. O seletor inteiro
//   abre com Class e Level PRÉ-MARCADOS, filtros comuns e desmarcáveis; sair do padrão pede confirmação, como ao preparar.
//
// FUNÇÕES
//   SpellPicker(props): `level` e `maxLevel` dão a faixa, `limit` quantas cabem.
//
// DECISÕES E ARMADILHAS
//   - A magia que outra origem já concede de graça sai da lista e, se alguém a preparou mesmo assim, a linha dela o diz: é só aviso.
//   - A lista inclui o que a feature ALARGA. O que vem de outra origem ganha badge, filtro pré-marcado e aviso.
//   - Esconde o que a origem SEMPRE concede: preparar a cópia desperdiça um espaço e vira linha órfã se a subclasse mudar.
// -----------------------------------------------------------------------------

import { useMemo } from 'react';
import { derivedOf } from '../../builder/derivedOf';
import { spellWho } from '../../../engine/spellReading';
import { preparedElsewhere, redundantPreparations } from '../../../engine/spellcasting';
import { classSpellList, spellLevelLabel } from '../../../engine/spells';
import { makeSpellEntity } from '../../../selector/entities/spell';
import { confirm } from '../../common/dialog';
import PickCards from '../../builder/PickCards';

/** Os truques (level 0) ou as magias de uma origem. */
export default function SpellPicker({ origin, origins, db, character, level, maxLevel, limit, current, classEntry, onChangeSpells }) {
  const elsewhere = useMemo(() => preparedElsewhere(origins, origin.key), [origins, origin.key]);
  const who = useMemo(() => {
    const derived = derivedOf(character, db);
    return derived ? spellWho(origin, derived.spellcasting, { level: derived.level, prof: derived.proficiencyBonus }) : null;
  }, [character, db, origin]);
  const entity = useMemo(
    () => makeSpellEntity(db, { preparedElsewhere: elsewhere, addedToList: origin.expandedFrom ?? null, addedListClass: origin.spellListClass ?? null, who }),
    [db, elsewhere, origin.expandedFrom, origin.spellListClass, who],
  );
  const listNames = useMemo(() => {
    const base = origin.spellListClass ? classSpellList(db, origin.spellListClass) : new Set();
    return origin.expandedSpells?.size ? new Set([...base, ...origin.expandedSpells]) : base;
  }, [db, origin.spellListClass, origin.expandedSpells]);

  const top = maxLevel ?? level;
  const picks = current ?? [];
  const lower = (raw) => raw.name.toLowerCase();
  const without = (name) => (classEntry.spells ?? []).filter((s) => String(s.id ?? s.name).toLowerCase() !== name.toLowerCase());

  const add = async (raw, { swap }) => {
    const warnings = [];
    if (!listNames.has(lower(raw))) warnings.push(`${raw.name} is not on the ${origin.spellListClass} spell list.`);
    if (raw.level < level || raw.level > top) {
      const range = level === top
        ? level === 0 ? 'cantrips' : `${spellLevelLabel(level).toLowerCase()} spells`
        : `spells of the ${spellLevelLabel(level).toLowerCase()} to ${spellLevelLabel(top).toLowerCase()}`;
      warnings.push(`This step picks ${range}; ${raw.name} is ${raw.level === 0 ? 'a cantrip' : `a ${spellLevelLabel(raw.level).toLowerCase()} spell`}.`);
    }
    const from = elsewhere.get(lower(raw));
    if (from) warnings.push(`You already have ${raw.name} from ${from}.`);
    if (warnings.length > 0) {
      const ok = await confirm({ title: 'Add this spell?', message: `${warnings.join(' ')} Add it anyway?`, confirmLabel: 'Add anyway' });
      if (!ok) return false;
    }
    onChangeSpells(origin.uid, [...(swap ? without(swap) : classEntry.spells ?? []), { id: raw.name, source: raw.source }]);
    return true;
  };

  const overlaps = new Map(redundantPreparations(origins).filter((r) => r.alsoFrom.includes(origin.label)).map((r) => [r.name.toLowerCase(), r.grantedFrom.join(', ')]));
  const have = new Set([...picks.map((s) => lower(s.raw)), ...(origin.alwaysPrepared ?? []).map((s) => s.raw?.name?.toLowerCase()).filter(Boolean)]);
  const values = Array.from({ length: top - level + 1 }, (_, i) => (level + i === 0 ? 'Cantrip' : String(level + i)));

  return (
    <PickCards
      db={db}
      character={character}
      count={limit}
      items={picks.map((e) => ({ key: e.raw.name, label: e.raw.name, raw: e.raw, kind: 'spell', entity }))}
      adders={[{
        key: 'spell',
        label: level === 0 ? 'Choose a cantrip' : 'Choose a spell',
        entity,
        classId: String(origin.spellListClass ?? '').toLowerCase() || null,
        initialFilterState: {
          level: Object.fromEntries(values.map((v) => [v, 'include'])),
          class: { [origin.spellListClass]: 'include' },
          ...(elsewhere.size > 0 ? { owned: { yes: 'exclude' } } : {}),
        },
        exclude: (raw) => have.has(lower(raw)),
        lineFor: (raw) => (overlaps.has(lower(raw)) ? `Already granted for free by ${overlaps.get(lower(raw))}.` : null),
      }]}
      onPick={add}
      onRemove={(name) => onChangeSpells(origin.uid, without(name))}
    />
  );
}
