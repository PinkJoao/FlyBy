// =============================================================================
// storyQuestions: perguntas para começar a história, tiradas do que o jogador escolheu
// =============================================================================
// O QUE FAZ
//   Cada escolha da origem vira uma pergunta curta ("Who taught you Arcana?"). O jogador toca, e ela entra no texto da história
//   para ele responder (DDL-0491).
//
// FUNÇÕES
//   withArticle(name): "an Elf".
//   storyQuestions({ background, species, classes, skills, feat, tools, languages }): as perguntas, das mais pessoais às demais, sem repetir.
//   askedIn(text, question): a pergunta já está no texto? addQuestion(text, question): o texto com ela no fim, pronta para responder.
//
// DECISÕES E ARMADILHAS
//   - Só usa os NOMES do que foi escolhido, nunca o texto do livro: vale para qualquer fonte, e nada de terceiros entra no código.
//   - Cada perícia tem a própria pergunta: "Who taught you Stealth?" para todas lia como um formulário.
// -----------------------------------------------------------------------------

const SKILL = {
  acr: 'Where did you learn to move like an acrobat?', ani: 'Which animal earned your trust first?', arc: 'Who taught you about magic?',
  ath: 'What made your body strong?', dec: 'What was the first lie that saved you?', his: 'Which old story do you know by heart?',
  ins: 'Who taught you to read people?', itm: 'Who is still afraid of you?', inv: 'Which mystery did you solve, or fail to solve?',
  med: 'Whose life did you save, or lose?', nat: 'Which wild place do you know best?', prc: 'What did you once notice that nobody else did?',
  prf: 'Who was your first audience?', per: 'Who did you once talk out of a bad idea?', rel: 'Which prayer do you still say?',
  slt: 'What was the first thing you stole, or made vanish?', ste: 'Who were you hiding from?', sur: 'How long were you alone in the wild?',
};

/** "an Elf", "a Wizard". */
const withArticle = (name) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;

/** As perguntas das escolhas feitas. */
export function storyQuestions({ background = null, species = null, classes = [], skills = [], feat = null, tools = [], languages = [] } = {}) {
  return [...new Set([
    background && `Why did you leave your life as ${withArticle(background)}?`,
    classes[0] && `When did you know you would be ${withArticle(classes[0])}?`,
    ...skills.map((s) => SKILL[s]),
    ...tools.map((t) => `Who showed you how to use ${t}?`),
    species && `What do people expect when they see ${withArticle(species)}?`,
    ...languages.map((l) => `Who do you speak ${l} with?`),
    feat && `Where did your ${feat} feat come from?`,
    'Who would be glad to see you come home?',
  ].filter(Boolean))];
}

/** A pergunta já está no texto? */
export function askedIn(text, question) {
  return String(text ?? '').includes(question);
}

/** O texto com a pergunta no fim, numa linha própria, e a linha da resposta aberta. */
export function addQuestion(text, question) {
  const before = String(text ?? '').trimEnd();
  return `${before}${before ? '\n\n' : ''}${question}\n`;
}
