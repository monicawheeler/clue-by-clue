// Used by the reading app and the grown-ups page.
export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const es = t => esc(t.es);
export const en = t => esc(t.en);

export async function get(path, type = 'json') {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response[type]();
}

/* ---------- Scoring ---------- */
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

// 0 unanswered, 1 right first try, 2 right after a hint, 3 missed
export function score(question, tries = []) {
  if (!tries?.length) return 0;
  if (sameSet(tries[0], question.answers)) return 1;
  if (!tries[1]) return 0;
  return sameSet(tries[1], question.answers) ? 2 : 3;
}
export const scoresFor = (story, answers) => story.questions.map((q, i) => score(q, answers[i]));
export const count = (scores, value) => scores.filter(s => s === value).length;

/* ---------- Saved progress (this browser only) ---------- */
const key = id => `clue-by-clue.v1.${id}`;
export function load(id) {
  const state = { cur: 0, ans: [], hist: [], on: false };
  try { return Object.assign(state, JSON.parse(localStorage.getItem(key(id)) || '{}')); } catch { return state; }
}
export function save(id, state) {
  try { localStorage.setItem(key(id), JSON.stringify(state)); } catch { /* storage is blocked or full */ }
}
