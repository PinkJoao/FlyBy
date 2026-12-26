// =============================================================================
// RoleplayField: um traço de personalidade, num cartão com as frases dele
// =============================================================================
// O QUE FAZ
//   O cartão de um traço, ideal, laço ou defeito: cada frase é uma linha que se edita no lugar (TextLine); no pé, Write abre uma linha
//   nova e Suggest tira três cartas (SuggestCards). RoleplayTraits junta os quatro, na aba Biography e no guia de criação. Continua
//   salvo como a MESMA string de `identity[campo]`, uma frase por linha: nada muda no Foundry nem no PDF.
//
// FUNÇÕES
//   RoleplayField(props): o cartão; sem `draw`, sem o Suggest.
//   RoleplayTraits({ identity, db, onChange }): os quatro cartões; `onChange` recebe um patch de `identity`.
//
// DECISÕES E ARMADILHAS
//   - Uma sugestão ENTRA no fim, nunca no lugar do que está escrito (DDL-0491): o dado antigo trocava a frase sem volta.
//   - Em edição, as outras linhas ficam guardadas à parte (`rest`): uma linha apagada no meio não puxa a de baixo para o campo.
//   - Colar várias linhas vira várias frases, ao terminar.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { collectSuggestions, drawSuggestions } from '../../engine/suggestedCharacteristics';
import { DUR, play } from '../../motion';
import Button from './Button';
import Icon from './Icon';
import TextLine from './TextLine';
import { showSuggestCards } from './suggestDialog';
import { TRAITS, linesOf } from './traits';
import styles from './RoleplayField.module.css';

/** O cartão de um traço. */
export default function RoleplayField({ label, icon, value, placeholder, draw = null, onChange }) {
  const [edit, setEdit] = useState(null);
  const box = useRef(null);
  const fresh = useRef(false);
  const lines = linesOf(value);
  const latest = useRef(lines);
  useEffect(() => {
    latest.current = lines;
    if (!fresh.current) return;
    fresh.current = false;
    const el = [...(box.current?.querySelectorAll('[data-line]') ?? [])].at(-1);
    el?.scrollIntoView({ block: 'nearest' });
    play(el, [
      { opacity: 0, transform: 'perspective(700px) translateY(-18px) rotateX(-70deg)' },
      { opacity: 1, transform: 'perspective(700px)', boxShadow: '0 0 0 3px var(--accent-border)' },
      { boxShadow: '0 0 0 0 transparent' },
    ], { duration: DUR.big });
  });

  const write = (next) => onChange(next.join('\n'));
  const open = (at) => setEdit({ at, text: lines[at] ?? '', rest: lines.filter((_, i) => i !== at) });
  const type = (text) => {
    setEdit({ ...edit, text });
    write([...edit.rest.slice(0, edit.at), ...linesOf(text), ...edit.rest.slice(edit.at)]);
  };
  const remove = () => {
    write(edit.rest);
    setEdit(null);
  };
  const suggest = async () => {
    setEdit(null);
    const text = await showSuggestCards({ label, icon, draw: (seen) => draw({ written: latest.current, seen }) });
    if (!text) return;
    fresh.current = true;
    write([...latest.current, text]);
  };

  const field = { label, placeholder, onText: type, onRemove: remove, onDone: () => setEdit(null) };
  const rows = edit ? [...edit.rest.slice(0, edit.at), null, ...edit.rest.slice(edit.at)] : lines;
  return (
    <section ref={box} className={styles.card} aria-label={label}>
      <h4 className={styles.head}><Icon name={icon} />{label}</h4>
      {rows.map((text, i) => (text == null
        ? <TextLine key={`open-${i}`} text={edit.text} editing {...field} />
        : <TextLine key={`${i}-${text}`} text={text} onOpen={() => open(edit ? lines.indexOf(text) : i)} />))}
      {!rows.length && <p className={styles.empty}>{placeholder}</p>}
      <div className={styles.foot}>
        <Button onClick={() => open(lines.length)}><Icon name="plus" /> Write</Button>
        {draw && <Button onClick={suggest}><Icon name="drawCards" /> Suggest</Button>}
      </div>
    </section>
  );
}

/** Os quatro traços. */
export function RoleplayTraits({ identity, db, onChange }) {
  const pools = collectSuggestions(db);
  return (
    <div className={styles.box}>
      <div className={styles.grid}>
        {TRAITS.map((f) => (
          <RoleplayField
            key={f.key}
            {...f}
            value={identity?.[f.key]}
            draw={pools[f.key]?.length ? (opts) => drawSuggestions(db, f.key, opts) : null}
            onChange={(val) => onChange({ [f.key]: val })}
          />
        ))}
      </div>
    </div>
  );
}
