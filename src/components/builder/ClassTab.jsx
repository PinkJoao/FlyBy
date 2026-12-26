// =============================================================================
// ClassTab: a aba de classe: os brasões, o que falta escolher, as escolhas e as features
// =============================================================================
// O QUE FAZ
//   Um brasão por classe (ClassCrest), com a subclasse e o nível nele; a 1ª entrada é a ORIGINAL (define os saves). Depois, o que falta
//   escolher, as escolhas feitas e as features por nível. As escolhas usam o ChoiceList e gravam em `cls.choices`; os descritores vêm de
//   buildClassChoices, o mesmo builder que o wizard fatia por kind (DDL-0013). A classe com Wild Shape ganha as formas conhecidas
//   (WildShapeForms, DDL-0195).
//
// FUNÇÕES
//   capitalize(s): o rótulo da classe (o id é minúsculo, TC-0016).
//   useSettled(key, done): os ids das escolhas já feitas, que não voltam ao alto enquanto a aba está aberta.
//   ClassTab(props): a aba; o "Remove" da classe original passa por removeOriginal (dentro dela).
//
// DECISÕES E ARMADILHAS
//   - O que falta vem primeiro (DDL-0486). A escolha que se completa desce para "Your choices"; a que o jogador desfaz fica onde está,
//     com o encaixe dela, para não fugir do dedo.
//   - A classe nova só entra na ficha depois de escolhida; a entrada vazia de uma ficha antiga mostra o convite, com Cancel.
//   - A classe que a fonte de conteúdo não tem mostra o nome, o nível e um aviso; nada dela é apagado.
//   - Multiclasse exige os atributos da classe nova e das que já tem: avisa e
//     confirma, como nos talentos. A classe do próprio slot é ignorada (trocar não
//     é multiclasse).
//   - REMOVER a classe original zera tudo dela; só uma TROCA direta
//     mantém o nível. Senão a próxima classe herdaria o que veio da excluída.
//   - Num multiclasse, remover a ORIGINAL pergunta qual das outras vira a original (DDL-0345):
//     a escolhida sobe para o primeiro lugar com `isOriginalClass` e guarda o que já tinha;
//     as escolhas que mudam com isso (a perícia da original pede mais) aparecem como pendência
//     no guia. "Leave empty" faz o de antes (esvazia o lugar); fechar a janela não remove.
//   - A LIMPEZA do level-down é central, no Builder.setClasses, que também avisa o que saiu.
//     Trocar ou remover a subclasse descarta os picks `sub:`.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { createClassEntry, totalLevel } from '../../schema/character';
import { resolveClassObj, resolveSubclassObj, ownedFromDb } from '../../engine/resolve';
import { parseClass } from '../../engine/classData';
import { unmetMulticlassReqs } from '../../engine/multiclass';
import { buildClassChoices } from './classChoices';
import { choiceComplete } from '../wizard/createGuideContext';
import { unfilledClassChoices } from '../wizard/fixupSteps';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Invite from '../common/Invite';
import SelectorPanel from '../../selector/SelectorPanel';
import { showDetailPopup } from '../common/detailPopup';
import { Crest, OpenCrest } from './ClassCrest';
import ChoiceList from './ChoiceList';
import ClassProgression from './ClassProgression';
import WildShapeForms from './WildShapeForms';
import { wildShapeOf } from '../../engine/playForms';
import classEntity from '../../selector/entities/class';
import { makeSubclassEntity } from '../../selector/entities/subclass';
import { ask, confirm } from '../common/dialog';
import { TUT } from '../../tutorial/anchors';
import styles from './ClassTab.module.css';

const MAX_TOTAL = 20;
const EMPTY = createClassEntry(true);
const LOOK = [{ label: 'Remove', value: 'remove' }, { label: 'Change', value: 'change', tone: 'primary' }];

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Os ids já completos desde que a classe, o nível e a subclasse são estes. */
function useSettled(key, done) {
  const [seen, setSeen] = useState({ key, ids: done });
  const ids = seen.key === key ? [...new Set([...seen.ids, ...done])] : done;
  if (seen.key !== key || ids.length !== seen.ids.length) setSeen({ key, ids });
  return new Set(ids);
}

export default function ClassTab({ character, db, onChange, onWildShapeForms }) {
  const classes = character.classes ?? [];
  const [activeIdx, setActiveIdx] = useState(0);
  const [picking, setPicking] = useState(null);
  const idx = Math.min(activeIdx, classes.length - 1);

  const subclassLevel = character.rulesConfig?.subclassLevel ?? 3;
  const total = classes.reduce((sum, c) => sum + (c.level || 0), 0);
  const takenClassIds = new Set(classes.map((c) => c.classId).filter(Boolean));
  const owned = ownedFromDb(character, db);

  const updateClass = (i, patch) => onChange(classes.map((c, x) => (x === i ? { ...c, ...patch } : c)));
  const pickClass = async (raw) => {
    const at = picking === 'new' || idx < 0 ? classes.length : idx;
    const newId = raw.name.toLowerCase();
    const unmet = unmetMulticlassReqs(db, character, newId, at);
    if (unmet.length > 0) {
      const lines = unmet.map((u) => `• ${capitalize(u.classId)}: ${u.text}`).join('\n');
      const ok = await confirm({
        title: 'Multiclass requirements',
        message: `This character does not meet the multiclass requirements:\n${lines}\n\nAdd it anyway?`,
        confirmLabel: 'Add anyway',
      });
      if (!ok) return;
    }
    setPicking(null);
    const patch = { classId: newId, source: raw.source, subclassId: null, subclassSource: null, choices: {} };
    if (at < classes.length) updateClass(at, patch);
    else {
      onChange([...classes, { ...createClassEntry(!classes.length), ...patch }]);
      setActiveIdx(at);
    }
  };
  const luck = () => {
    const free = classEntity.list(db).filter((raw) => !takenClassIds.has(raw.name.toLowerCase()));
    if (free.length) pickClass(free[Math.floor(Math.random() * free.length)]);
  };
  const clearClass = (i) =>
    updateClass(i, {
      classId: '',
      source: '',
      level: 1,
      subclassId: null,
      subclassSource: null,
      hitPoints: {},
      choices: {},
      spells: [],
    });
  const dropSubclassGrants = (bag) =>
    Object.fromEntries(Object.entries(bag ?? {}).filter(([id]) => !id.startsWith('sub:')));
  const pickSubclass = (i, raw) =>
    updateClass(i, { subclassId: raw.shortName, subclassSource: raw.source, choices: dropSubclassGrants(classes[i].choices) });
  const clearSubclass = (i) =>
    updateClass(i, { subclassId: null, subclassSource: null, choices: dropSubclassGrants(classes[i].choices) });

  const removeClass = (i) => {
    onChange(classes.filter((_, x) => x !== i));
    setActiveIdx(Math.max(0, i - 1));
  };
  /** O x da classe original: com outras classes, pergunta qual vira a original; senão esvazia. */
  const removeOriginal = async (i) => {
    const others = classes.filter((x, n) => n !== i && x.classId);
    if (!others.length) {
      clearClass(i);
      return;
    }
    const gone = capitalize(classes[i].classId);
    const pick = await ask({
      title: `Remove ${gone}`,
      message: `${gone} is the original class: it gives the starting proficiencies and saving throws. Make another class the original?`,
      actions: [
        { label: 'Leave empty', value: 'empty' },
        ...others.map((x) => ({ label: capitalize(x.classId), value: x.uid, tone: 'primary' })),
      ],
    });
    if (pick == null) return;
    if (pick === 'empty') {
      clearClass(i);
      return;
    }
    const promoted = classes.find((x) => x.uid === pick);
    const rest = classes.filter((x, n) => n !== i && x.uid !== pick).map((x) => ({ ...x, isOriginalClass: false }));
    onChange([{ ...promoted, isOriginalClass: true }, ...rest]);
    setActiveIdx(0);
  };

  const c = classes[idx] ?? EMPTY;
  const classObj = c.classId ? resolveClassObj(db, c.classId, c.source) : null;
  const subObj = c.subclassId ? resolveSubclassObj(db, c.classId, c.subclassId, c.subclassSource) : null;
  const parsed = classObj ? parseClass(classObj) : null;
  const subTitle = parsed?.subclassTitle || 'Subclass';
  const subEntity = c.classId ? makeSubclassEntity(c.classId, subTitle) : null;
  const canSub = !!classObj && c.level >= subclassLevel;
  const wildShape = wildShapeOf(db, c);

  const choices = buildClassChoices(db, c, character);
  const level = totalLevel(character);
  const settled = useSettled(`${c.uid}|${c.classId}|${c.level}|${c.subclassId}`, choices.filter((ch) => choiceComplete(ch, c.choices, db, level)).map((ch) => ch.id));
  const missing = choices.filter((ch) => !settled.has(ch.id));
  const made = choices.filter((ch) => settled.has(ch.id));
  const listProps = { bag: c.choices ?? {}, onChange: (ch) => updateClass(idx, { choices: ch }), db, owned, character };
  const missingIn = (cl) => unfilledClassChoices(db, character, cl).length + (cl.classId && cl.level >= subclassLevel && !cl.subclassId ? 1 : 0);

  const aboutClass = async () => {
    const action = await showDetailPopup({ entity: classEntity, raw: classObj ?? { name: capitalize(c.classId), source: c.source }, db, actions: LOOK });
    if (action === 'change') setPicking('class');
    else if (action === 'remove') {
      if (c.isOriginalClass || idx === 0) removeOriginal(idx);
      else removeClass(idx);
    }
  };
  const aboutSubclass = async () => {
    if (!subObj) {
      setPicking('subclass');
      return;
    }
    const action = await showDetailPopup({ entity: subEntity, raw: subObj, db, actions: LOOK });
    if (action === 'change') setPicking('subclass');
    else if (action === 'remove') clearSubclass(idx);
  };

  return (
    <div className={styles.tab}>
      <section className={styles.section} data-tour={TUT.TAB_CLASS_TABS}>
        {!c.classId ? (
          <Invite
            icon="originClass"
            text="Your class decides your Hit Points, your training and most of what you can do."
            label="Choose class"
            onChoose={() => setPicking('class')}
            onRandom={luck}
            onCancel={idx > 0 ? () => removeClass(idx) : undefined}
          />
        ) : null}
        <div className={classes.length > 2 ? `${styles.crests} ${styles.many}` : styles.crests}>
          {classes.map((cl, i) => {
            const first = classes.length > 1 && i === 0;
            if (i !== idx) return <Crest key={cl.uid} cls={cl} first={first} missing={missingIn(cl)} label={cl.classId ? `${capitalize(cl.classId)}, level ${cl.level}` : 'New class'} onClick={() => setActiveIdx(i)} />;
            if (!cl.classId) return null;
            return (
              <OpenCrest
                key={cl.uid}
                cls={cl}
                first={first}
                subtitle={cl.subclassId ? subObj?.name ?? cl.subclassId : canSub ? `Choose your ${subTitle}` : `${subTitle} at level ${subclassLevel}`}
                max={MAX_TOTAL - (total - (cl.level || 0))}
                onAbout={aboutClass}
                onChange={() => setPicking('class')}
                onSubclass={canSub || cl.subclassId ? aboutSubclass : null}
                onLevel={(n) => updateClass(idx, { level: n })}
              />
            );
          })}
        </div>
        {c.classId && (
          <div className={styles.total}>
            <span>{total >= MAX_TOTAL ? `Total level ${total}, the maximum` : `Total level ${total} of ${MAX_TOTAL}`}</span>
            {total < MAX_TOTAL && <Button size="sm" onPage onClick={() => setPicking('new')} title="Multiclass: split your levels between classes"><Icon name="plus" /> Add a class</Button>}
          </div>
        )}
        {c.classId && !classObj && (
          <p className={styles.notice}>{capitalize(c.classId)} is not in your content source. Its levels count, but its choices and features do not show.</p>
        )}
      </section>

      {(missing.length > 0 || (canSub && !c.subclassId)) && (
        <section className={`${styles.section} ${styles.left}`} data-tour={TUT.TAB_CLASS_CARD}>
          <h3 className={styles.title}>Left to choose</h3>
          {canSub && !c.subclassId && (
            <Button variant="primary" onPage onClick={() => setPicking('subclass')}><Icon name="plus" /> Choose your {subTitle}</Button>
          )}
          <ChoiceList choices={missing} {...listProps} />
        </section>
      )}

      {(made.length > 0 || (wildShape && onWildShapeForms)) && (
        <section className={styles.section} data-tour={missing.length ? undefined : TUT.TAB_CLASS_CARD}>
          <h3 className={styles.title}>Your choices</h3>
          {wildShape && onWildShapeForms && <WildShapeForms db={db} forms={character.wildShapeForms ?? []} limits={wildShape} onChange={onWildShapeForms} />}
          <ChoiceList choices={made} {...listProps} />
        </section>
      )}

      {classObj && <ClassProgression key={c.uid} db={db} classId={c.classId} classObj={classObj} subclass={subObj} level={c.level} />}

      {picking === 'subclass' && subEntity && (
        <SelectorPanel
          entity={subEntity}
          db={db}
          currentId={c.subclassId ? `${c.subclassId}|${c.subclassSource}` : null}
          onSelect={(raw) => {
            pickSubclass(idx, raw);
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
      {(picking === 'class' || picking === 'new') && (
        <SelectorPanel
          entity={classEntity}
          db={db}
          currentId={picking === 'class' && c.classId ? `${capitalize(c.classId)}|${c.source}` : null}
          exclude={(raw) => {
            const id = raw.name.toLowerCase();
            return takenClassIds.has(id) && !(picking === 'class' && id === c.classId);
          }}
          onSelect={pickClass}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}
