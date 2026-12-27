// =============================================================================
// PersonalityStep: o que se conta do personagem, uma pergunta por página
// =============================================================================
// O QUE FAZ
//   Seis páginas à mostra: o jeito, o ideal, o laço, o defeito, a história e, por último, a tendência. As quatro primeiras são três cartas
//   viradas para baixo, ou o texto da pessoa. Tudo é opcional.
//
// FUNÇÕES
//   setIdentity(id, patch): grava na ficha mais nova.
//   Trait(props): as cartas de um traço, ou o texto da pessoa.
//   Alignment(props): a grade das nove, com o que cada eixo quer dizer, e a frase da escolhida.
//   PersonalityStep(props): o passo.
//
// DECISÕES E ARMADILHAS
//   - Nada atrás de um "Tell more": cada traço tem a própria página, e Next passa adiante sem escolher.
//   - A carta escolhida só troca a da mesma mão: o que já estava escrito fica (`kept`), como nas sugestões da aba Biography.
//   - A frase de cada tendência é do guia, não do livro. A grade diz os eixos por extenso: "Lawful" e "Evil" sozinhos enganam o novato.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { collectSuggestions, drawSuggestions } from '../../../engine/suggestedCharacteristics';
import useCharacterStore from '../../../store/characterStore';
import AlignmentGrid from '../../builder/AlignmentGrid';
import { ALIGNMENT_LABEL } from '../../builder/labels';
import { questionsFor } from '../../builder/originStory';
import Button from '../../common/Button';
import Icon from '../../common/Icon';
import StoryField from '../../common/StoryField';
import SuggestCards from '../../common/SuggestCards';
import { AutoTextarea } from '../../common/TextLine';
import { TRAITS, linesOf } from '../../common/traits';
import { useGuidePage } from '../guidePages';
import Question from '../Question';
import styles from './PersonalityStep.module.css';

const CARDS = 'Turn a card, or write your own.';

const PAGES = [
  { key: 'personality', name: 'Personality', title: (who) => `What do people remember about ${who}?`, lead: CARDS, help: 'One habit is enough to play someone who is not you. Say it out loud once in a while, and the others will remember it. Leave it empty if nothing comes to mind.' },
  { key: 'ideals', name: 'Ideals', title: () => 'What do you believe in?', lead: CARDS, help: 'The idea you would stand up for, even when it costs you. When you do not know what your character would do, look here.' },
  { key: 'bonds', name: 'Bonds', title: () => 'Who or what do you care about?', lead: CARDS, help: 'A person, a place or a thing you would never walk away from. The Dungeon Master can build a whole adventure around it.' },
  { key: 'flaws', name: 'Flaws', title: () => 'What gets you into trouble?', lead: CARDS, help: 'A fear, a vice or a bad habit. It costs you nothing on the sheet, and the best stories at the table start with one.' },
  { key: 'backstory', name: 'Story', title: () => 'Where do you come from?', lead: 'Two lines are plenty.', help: 'Where they lived, and why they left. Short is good: the rest of the story is what happens at the table.' },
  { key: 'alignment', name: 'Alignment', title: () => 'How do you see right and wrong?', lead: 'A compass, not a cage: you can always act against it.', help: 'Two questions in one. Do you help others, or yourself? Do you follow rules, or your own way? It changes no roll, and it helps you decide what your character would do.' },
];

const CREED = {
  LG: 'I believe doing the right thing means helping others while remaining true to my principles, even when it is difficult.',
  NG: 'Helping others matters most to me. Rules and traditions are valuable only when they serve that purpose.',
  CG: 'I trust my conscience over any code. If a rule stands in the way of doing good, then the rule should be broken.',
  LN: 'A life guided by consistent principles is better than one guided by convenience. I strive to remain true to my code.',
  N: 'I judge each situation on its own merits rather than committing myself to rigid ideals or absolute freedoms.',
  CN: 'I believe every person should decide for themselves what is right. No set of rules should define how I live.',
  LE: 'Discipline and order are the surest path to achieving my goals. I keep my word when it serves my ambitions.',
  NE: 'My own interests come first. I use whatever methods are most effective, whether orderly or unpredictable.',
  CE: 'No one has the right to tell me how to live. I follow my desires and let nothing stand in my way.',
};

/** Grava na ficha mais nova. */
function setIdentity(id, patch) {
  const { getById, save } = useCharacterStore.getState();
  const c = getById(id);
  if (c) save({ ...c, identity: { ...c.identity, ...patch } });
}

/** As cartas de um traço, ou o texto da pessoa. */
function Trait({ trait, value, db, onChange }) {
  const pool = !!collectSuggestions(db)[trait.key]?.length;
  const [kept, setKept] = useState(() => linesOf(value));
  const [own, setOwn] = useState(!pool || !!linesOf(value).length);
  if (own) {
    return (
      <div className={styles.own}>
        <AutoTextarea className={styles.text} rows={3} value={value ?? ''} placeholder={trait.placeholder} aria-label={trait.label} onChange={(e) => onChange(e.target.value)} />
        {pool && (
          <Button onClick={() => {
            setKept(linesOf(value));
            setOwn(false);
          }}>
            <Icon name="drawCards" /> Draw three cards
          </Button>
        )}
      </div>
    );
  }
  return (
    <div data-optional="">
      <SuggestCards
        icon={trait.icon}
        draw={(seen) => drawSuggestions(db, trait.key, { written: kept, seen })}
        onPick={(text) => onChange([...kept, text].filter(Boolean).join('\n'))}
        own={<Button onClick={() => setOwn(true)}>Write my own</Button>}
      />
    </div>
  );
}

/** As nove tendências, com os eixos por extenso e a frase da escolhida. */
function Alignment({ value, onChange }) {
  return (
    <div className={styles.alignment} data-optional="">
      <AlignmentGrid axes current={value} onSelect={onChange} />
      <div className={styles.creed} aria-live="polite">
        {value ? <><b>{ALIGNMENT_LABEL[value]}</b><q>{CREED[value]}</q></> : <span>Tap one to hear how they would put it.</span>}
      </div>
    </div>
  );
}

export default function PersonalityStep({ character, db }) {
  const page = useGuidePage(PAGES.length, PAGES.map((p) => p.name));
  const { key, title, lead, help } = PAGES[page];
  const identity = character.identity ?? {};
  const name = character.meta?.name;
  const set = (value) => setIdentity(character.id, { [key]: value });
  const trait = TRAITS.find((t) => t.key === key);
  return (
    <Question key={key} title={title(name && name !== 'New Character' ? name : 'you')} lead={lead} help={help}>
      {trait && <Trait trait={trait} value={identity[key]} db={db} onChange={set} />}
      {key === 'backstory' && <StoryField value={identity.backstory ?? ''} questions={questionsFor(character, db)} placeholder="Where did they come from, and how did they end up an adventurer?" onChange={set} />}
      {key === 'alignment' && <Alignment value={identity.alignment} onChange={set} />}
    </Question>
  );
}
