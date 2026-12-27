// =============================================================================
// LevelCards: o que o nível novo trouxe, em cartas viradas para baixo
// =============================================================================
// O QUE FAZ
//   No fim do guia de um nível, uma carta para cada coisa que ele deu (os PV, cada feature, o bônus de proficiência, a magia). A primeira vira
//   sozinha, as outras no toque; "Turn all" vira o resto. Uma feature já virada abre o texto dela.
//
// FUNÇÕES
//   sheetsOf(character, classUid, toLevel): a ficha de antes e a de depois.
//   LevelCards({ character, db, classUid, toLevel, onClose }): a janela. gainsOf(...): por dentro, as cartas deste nível; o talento escolhido toma o lugar do
//     texto genérico do nível, e "antes" é a ficha sem as escolhas dele.
//
// DECISÕES E ARMADILHAS
//   - Só depois de um guia que tinha escolhas: subir vários níveis seguidos no contador não pode abrir uma janela por toque.
//   - Com a ficha quieta (calm) elas já nascem viradas para cima.
// -----------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';
import { DUR, calm } from '../../motion';
import { useBackLayer } from '../../hooks/useBack';
import { classFeatureLevels } from '../../engine/classProgression';
import { resolveClassObj, resolveFeat, resolveSubclassObj, deriveFromDb } from '../../engine/resolve';
import { levelGains } from '../../engine/sheetChanges';
import { plainText } from '../../engine/playFeatures';
import { classHue } from '../home/classHue';
import { showFeatureText } from '../play/featureText';
import Button from '../common/Button';
import CloseButton from '../common/CloseButton';
import Icon from '../common/Icon';
import LargePanel from '../common/LargePanel';
import { classIcon } from '../../selector/entities/class';
import styles from './LevelCards.module.css';

const MARK = { hp: 'heal', pb: 'proficiency', spells: 'stepSpells', score: 'sparkles', feature: 'stepFeatures' };

/** A ficha de antes do nível, sem as escolhas dele, e a de depois. */
function sheetsOf(character, classUid, toLevel) {
  const cls = character.classes.find((c) => c.uid === classUid);
  const at = (level, choices) => ({ ...character, classes: character.classes.map((c) => (c.uid === classUid ? { ...c, level, choices } : c)) });
  const old = Object.fromEntries(Object.entries(cls.choices ?? {}).filter(([id]) => !id.endsWith(`@${toLevel}`)));
  return { before: at(toLevel - 1, old), after: at(toLevel, cls.choices) };
}

/** As cartas deste nível. */
function gainsOf(character, db, classUid, toLevel) {
  const cls = character.classes.find((c) => c.uid === classUid);
  const { before, after } = sheetsOf(character, classUid, toLevel);
  const feat = resolveFeat(db, cls.choices?.[`feat@${toLevel}`]?.picks?.[0]);
  const classObj = resolveClassObj(db, cls.classId, cls.source);
  const sub = cls.subclassId ? resolveSubclassObj(db, cls.classId, cls.subclassId, cls.subclassSource) : null;
  const features = classFeatureLevels(db, cls.classId, classObj, sub).find((x) => x.level === toLevel)?.features ?? [];
  const named = features.map((f) => (feat && f.name === 'Ability Score Improvement' ? { ...f, name: feat.name, entries: feat.entries } : f));
  return levelGains({ before: deriveFromDb(before, db), after: deriveFromDb(after, db), features: named });
}

/** A janela das cartas. */
export default function LevelCards({ character, db, classUid, toLevel, onClose }) {
  const cls = character.classes.find((c) => c.uid === classUid);
  const cards = useMemo(() => gainsOf(character, db, classUid, toLevel), [character, db, classUid, toLevel]);
  const [up, setUp] = useState(() => new Set(calm() ? cards.map((c) => c.key) : []));
  useBackLayer(true, onClose);
  useEffect(() => {
    const t = setTimeout(() => setUp((prev) => (prev.size ? prev : new Set([cards[0]?.key]))), DUR.big * 2);
    return () => clearTimeout(t);
  }, [cards]);
  const name = String(cls.classId).replace(/^./, (c) => c.toUpperCase());
  const icon = classIcon(cls.classId);
  const tap = (card) => {
    if (!up.has(card.key)) setUp(new Set([...up, card.key]));
    else if (card.entries?.length) showFeatureText({ name: card.title, section: `${name} ${toLevel}`, source: cls.source, entries: card.entries });
  };
  return (
    <LargePanel onDismiss={onClose} maxWidth={620} maxHeight={cards.length > 4 ? 700 : 470} z={120} label={`What level ${toLevel} brought`}>
      <div className={styles.box} style={{ '--hue': classHue(character) }}>
        <CloseButton onClick={onClose} className={styles.close} />
        <h2 className={styles.title}>{name} {toLevel}</h2>
        <p className={styles.sub}>{character.meta.name || 'Your character'} grows. Turn the cards.</p>
        <ul className={styles.cards}>
          {cards.map((card, i) => {
            const on = up.has(card.key);
            const text = card.entries?.length ? plainText(card.entries) : '';
            return (
              <li key={card.key} className={on ? `${styles.card} ${styles.up}` : styles.card} style={{ '--i': i }}>
                <button type="button" className={styles.inner} onClick={() => tap(card)} aria-label={on ? `${card.title}${card.big ? ` ${card.big}` : ''}. ${card.lines.join(', ')}${card.entries?.length ? 'Read it' : ''}` : `Card ${i + 1} of ${cards.length}, face down`}>
                  <span className={`${styles.side} ${styles.back}`}><Icon name={icon} /></span>
                  <span className={`${styles.side} ${styles.face}`}>
                    <span className={styles.mark}><Icon name={MARK[card.kind]} /></span>
                    {card.big && <strong className={styles.big}>{card.big}</strong>}
                    <span className={styles.name}>{card.title}</span>
                    {card.lines.map((l) => <span key={l} className={styles.line}>{l}</span>)}
                    {text && <span className={styles.text}>{text}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className={styles.foot}>
          {up.size < cards.length && <Button size="lg" onClick={() => setUp(new Set(cards.map((c) => c.key)))}>Turn all</Button>}
          <Button size="lg" variant="primary" onClick={onClose}>Done</Button>
        </div>
      </div>
    </LargePanel>
  );
}
