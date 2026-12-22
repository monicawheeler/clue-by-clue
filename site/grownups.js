// English page for grown-ups: results, answer key and translation. Nothing in the app links here.
import { $, count, en, es, esc, get, load, save, scoresFor } from './shared.js';
const LABELS = ['', 'Right on first try', 'Right after a hint', 'Missed'];
let story, stories, state;

function draw() {
  const last = state.hist[0], scores = last && scoresFor(story, last.ans);
  const names = (q, picks) => picks.map(j => en(q.options[j])).join(' / ');
  if (last) {
    const practice = [...new Set(story.questions.filter((q, i) => scores[i] > 1).map(q => q.skill))];
    $('sum').innerHTML = `<strong>${count(scores, 1)} of ${scores.length} right on the first try</strong>
      <p>${count(scores, 2)} more after a hint, ${count(scores, 3)} missed. ${practice.length ? `Practice next: ${esc(practice.join(', '))}.` : 'No weak spots on this one.'}</p>`;
  } else {
    $('sum').innerHTML = `<strong>No finished quiz yet</strong><p>Preview the story and answer key below. Results appear here after the last question, on this device only.</p>`;
  }
  $('key').innerHTML = story.questions.map((q, i) => `<li>
    <div class="meta"><span>${esc(q.skill)}</span>${scores ? `<strong>${LABELS[scores[i]]}</strong>` : ''}</div>
    <h3>${i + 1}. ${en(q.prompt)}</h3>${q.quote ? `<p>${en(q.quote)}</p>` : ''}
    <p><strong>Answer:</strong> ${names(q, q.answers)}</p>
    ${scores && scores[i] > 1 ? last.ans[i].map((picks, k) => `<p><strong>Try ${k + 1}:</strong> ${names(q, picks)}</p>`).join('') : ''}
    <details><summary>All choices and hint</summary>
      <ul>${q.options.map(o => `<li>${en(o)} <span lang="es">(${es(o)})</span></li>`).join('')}</ul>
      <p><strong>Hint:</strong> ${en(q.hint)}</p></details></li>`).join('');
  $('both').innerHTML = story.paragraphs.map(p => `<div class="pair"><p lang="es">${es(p)}</p><p>${en(p)}</p></div>`).join('');
  $('hist').innerHTML = state.hist.length ? `<ul>${state.hist.map(h => {
    const s = scoresFor(story, h.ans);
    return `<li>${new Date(h.d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}: ${count(s, 1)}/${s.length} first try, ${count(s, 2)} after a hint</li>`;
  }).join('')}</ul>` : '<p>None yet.</p>';
  $('copy').hidden = $('clear').hidden = !last;
  $('clear').textContent = 'Clear all results';
  $('pMsg').textContent = '';
  $('back').href = `./#${story.id}`;
  document.title = `${story.title.en} | Clue by Clue for grown-ups`;
}
$('copy').onclick = async () => {
  const scores = scoresFor(story, state.hist[0].ans);
  const text = [story.title.en, $('sum').innerText, ...story.questions.map((q, i) => `${i + 1}. ${q.skill}: ${LABELS[scores[i]]}`)].join('\n');
  try { await navigator.clipboard.writeText(text); $('pMsg').textContent = 'Copied.'; }
  catch { $('pMsg').textContent = 'Copy was blocked. Select the text above instead.'; }
};
$('clear').onclick = () => {
  if ($('clear').textContent !== 'Tap again to clear') { $('clear').textContent = 'Tap again to clear'; return; }
  state.hist = []; save(story.id, state); draw();
};

async function open(id) {
  const entry = stories.find(s => s.id === id) || stories[0];
  story = await get(`stories/${entry.id}.json`);
  state = load(story.id);
  $('pick').value = story.id;
  draw();
  $('parent').hidden = false;
}
function fail(error) {
  console.error(error);
  $('error').hidden = false;
  $('error').textContent = 'The story could not load. Check your connection and reload the page.';
}
$('pick').onchange = () => { location.hash = $('pick').value; };
addEventListener('hashchange', () => open(location.hash.slice(1)).catch(fail));
get('stories/index.json').then(list => {
  stories = list;
  $('pick').innerHTML = stories.map(s => `<option value="${esc(s.id)}">${en(s.title)}</option>`).join('');
  return open(location.hash.slice(1));
}).catch(fail);
