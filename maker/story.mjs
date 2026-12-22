// Story rules shared by the story maker and the tests: prompt, response schema, checks.
export const SKILLS = ['Key details: who did what', 'Tracking feelings', 'Word meaning in context', 'Figurative language',
  'Understanding a character', 'Cause and effect', 'Theme', 'Best evidence'];
export const LENGTHS = { short: '9 or 10 paragraphs, about 250 Spanish words', medium: '12 paragraphs, about 380 Spanish words', long: '14 or 15 paragraphs, about 500 Spanish words' };
export const MOODS = {
  light: 'curious and playful, with a small mystery',
  suspense: 'suspenseful and atmospheric, with a mystery the reader can solve from clues',
  eerie: 'eerie and unsettling but never frightening; one small question may stay open at the end',
};

const text = { type: 'OBJECT', properties: { es: { type: 'STRING' }, en: { type: 'STRING' } }, required: ['es', 'en'] };
export const SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: text, intro: text, paragraphs: { type: 'ARRAY', items: text },
    questions: { type: 'ARRAY', items: {
      type: 'OBJECT',
      properties: {
        skill: { type: 'STRING', enum: SKILLS }, prompt: text, quote: text,
        options: { type: 'ARRAY', items: text }, answers: { type: 'ARRAY', items: { type: 'INTEGER' } },
        paragraph: { type: 'INTEGER' }, hint: text, why: text,
      },
      required: ['skill', 'prompt', 'options', 'answers', 'paragraph', 'hint', 'why'],
    } },
  },
  required: ['title', 'intro', 'paragraphs', 'questions'],
};

export function buildPrompt({ idea, length, mood, skills }) {
  return `Write an original mystery story and reading quiz in Spanish for a fourth grader in a Spanish immersion school whose first language is English, with a faithful English version of every string.

STORY
- Idea: ${idea}
- Length: ${LENGTHS[length]}. One "paragraphs" item per paragraph, without numbers.
- Mood: ${MOODS[mood]}.
- Respect the reader: a capable hero aged 11 to 13, real stakes, precise verbs, no cute mascots, no baby talk, no stated moral.
- Plant at least two clues that let an attentive reader work out the twist.
- Never include gore, death, weapons, chases, jump scares, being trapped, threats to children or parents, or real games, brands or characters.
- Keep the ideas at his age level but the Spanish within reach of a learner: mostly common words, clear sentences under about 18 words, and context that explains any harder word. Use at most two idioms.
- Use natural, correct Latin American Spanish, dialogue with a raya (—) and quotations with « ».
- The adult reviewing this does not read Spanish, so the English must match the Spanish closely, sentence by sentence.
- "intro" is one or two teasing sentences that do not spoil the twist.

QUIZ
- Exactly 8 questions. Give extra weight to these skills: ${skills.join(', ')}.
- Use "Word meaning in context" once, for a Spanish word in the story with several real meanings. In English, leave that word in Spanish.
- Each question has 4 options and 1 correct answer. Exactly one question may instead have 5 options and 2 correct answers.
- "answers" holds zero-based option indexes. "paragraph" is the one-based paragraph that best helps.
- Only the marked answers may be defensible. Wrong options must be plausible, clearly wrong from the text, and similar in length.
- "quote" is optional: an exact quotation from the story when the question depends on it.
- "hint" points to a paragraph and a way to think, without giving the answer. "why" explains the answer from the text.`;
}

const filled = t => t && typeof t.es === 'string' && t.es.trim() && typeof t.en === 'string' && t.en.trim();

/** Returns a list of problems in plain English. An empty list means the story can be saved. */
export function check(story) {
  const problems = [];
  if (!story || typeof story !== 'object') return ['The story is not a JSON object.'];
  if (!filled(story.title)) problems.push('The title needs Spanish and English.');
  if (!filled(story.intro)) problems.push('The intro needs Spanish and English.');
  const paragraphs = Array.isArray(story.paragraphs) ? story.paragraphs : [];
  if (paragraphs.length < 6 || paragraphs.length > 18) problems.push(`The story has ${paragraphs.length} paragraphs; it needs 6 to 18.`);
  paragraphs.forEach((p, i) => { if (!filled(p)) problems.push(`Paragraph ${i + 1} needs Spanish and English.`); });
  const questions = Array.isArray(story.questions) ? story.questions : [];
  if (questions.length !== 8) problems.push(`The quiz has ${questions.length} questions; it needs 8.`);
  questions.forEach((q, i) => {
    const bad = message => problems.push(`Question ${i + 1}: ${message}`);
    if (!q || typeof q !== 'object') return bad('is empty.');
    if (!SKILLS.includes(q.skill)) bad('has an unknown skill.');
    for (const key of ['prompt', 'hint', 'why']) if (!filled(q[key])) bad(`"${key}" needs Spanish and English.`);
    if (q.quote && !filled(q.quote)) bad('"quote" needs Spanish and English.');
    const options = Array.isArray(q.options) ? q.options : [], answers = Array.isArray(q.answers) ? q.answers : [];
    if (options.length < 4 || options.length > 5 || !options.every(filled)) bad('needs 4 or 5 complete options.');
    else if (new Set(options.map(o => o.es.trim().toLowerCase())).size !== options.length) bad('has two identical options.');
    if (answers.length < 1 || answers.length > 2 || new Set(answers).size !== answers.length || !answers.every(a => Number.isInteger(a) && a >= 0 && a < options.length)) bad('needs 1 or 2 valid answers.');
    if (!Number.isInteger(q.paragraph) || q.paragraph < 1 || q.paragraph > paragraphs.length) bad('points to a paragraph that does not exist.');
  });
  return problems;
}

export const slug = title => title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^(el|la|los|las|un|una)\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');

/** Shuffles options so the right answer does not settle into one position. */
export function shuffle(story, random = Math.random) {
  for (const q of story.questions || []) {
    if (!Array.isArray(q.options) || !Array.isArray(q.answers)) continue;
    const order = q.options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    q.options = order.map(i => q.options[i]);
    q.answers = q.answers.map(a => order.indexOf(a)).sort((a, b) => a - b);
  }
  return story;
}
