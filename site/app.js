// Reader and quiz. No AI and no network calls beyond this site's own story files.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const es = t => esc(t.es);
const en = t => esc(t.en);
const LABELS = ['', 'Right on first try', 'Right after a hint', 'Missed'];

let story, stories, state;
let cameFrom = 'home';

/* ---------- Scoring ---------- */
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

// 0 unanswered, 1 right first try, 2 right after a hint, 3 missed
function score(question, tries = []) {
  if (!tries.length) return 0;
  if (sameSet(tries[0], question.answers)) return 1;
  if (!tries[1]) return 0;
  return sameSet(tries[1], question.answers) ? 2 : 3;
}
const scoresFor = answers => story.questions.map((q, i) => score(q, answers[i]));
const count = (scores, value) => scores.filter(s => s === value).length;

/* ---------- Saved progress (this browser only) ---------- */
const storageKey = () => `clue-by-clue.v1.${story.id}`;
function load() {
  state = { cur: 0, ans: [], hist: [], on: false };
  try { Object.assign(state, JSON.parse(localStorage.getItem(storageKey()) || '{}')); } catch { /* start fresh */ }
}
function save() {
  try { localStorage.setItem(storageKey(), JSON.stringify(state)); } catch { /* storage is blocked or full */ }
}

/* ---------- Views ---------- */
function show(view) {
  for (const id of ['home', 'play', 'end', 'parent']) $(id).hidden = id !== view;
  const parentView = view === 'parent';
  document.documentElement.lang = parentView ? 'en' : 'es';
  document.title = `${parentView ? `For grown-ups: ${story.title.en}` : story.title.es} | Clue by Clue`;
  $('resume').hidden = !state.on;
  $('start').textContent = state.on ? 'Empezar de nuevo' : 'Leer el cuento';
  scrollTo(0, 0);
}
function setMode(mode) {
  const reading = mode === 'read';
  $('play').dataset.mode = mode;
  $('goWrap').hidden = !reading;
  $('tabs').hidden = reading;
  $('quiz').hidden = reading;
  $('steps').textContent = reading ? 'Lectura' : '';
  highlight(0);
}
function setTab(tab) {
  $('play').dataset.tab = tab;
  $('tabS').setAttribute('aria-pressed', tab === 's');
  $('tabQ').setAttribute('aria-pressed', tab === 'q');
}
const scrollStyle = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
function highlight(n) {
  [...$('paras').children].forEach((li, i) => li.classList.toggle('hit', i === n - 1));
}
function goToParagraph(n) {
  setTab('s');
  highlight(n);
  const li = $('paras').children[n - 1];
  li.tabIndex = -1;
  li.focus({ preventScroll: true });
  li.scrollIntoView({ block: 'center', behavior: scrollStyle() });
}
function read() {
  show('play'); setMode('read'); setTab('q');
  $('sTitle').focus({ preventScroll: true });
}
function quiz() {
  show('play'); setMode('quiz'); setTab('q');
  drawQuestion(true);
}

/* ---------- Quiz ---------- */
function drawQuestion(moveFocus) {
  const i = state.cur, total = story.questions.length;
  const q = story.questions[i], tries = state.ans[i] || [];
  const result = score(q, tries), done = result > 0, multi = q.answers.length > 1;
  const wrong = tries.flat().filter(x => !q.answers.includes(x));
  const kept = (tries.at(-1) || []).filter(x => q.answers.includes(x));

  const options = q.options.map((option, j) => {
    const right = done && q.answers.includes(j), no = wrong.includes(j);
    return `<label class="opt${right ? ' yes' : no ? ' no' : ''}">
      <input type="${multi ? 'checkbox' : 'radio'}" name="o" id="o${j}" value="${j}"${kept.includes(j) ? ' checked' : ''}${done || no ? ' disabled' : ''}>
      <span>${es(option)}</span>${right ? '<b>✓ Correcta</b>' : no ? '<b>✗ No es</b>' : ''}</label>`;
  }).join('');

  $('steps').textContent = `Pregunta ${i + 1} de ${total}`;
  $('form').innerHTML = `<fieldset>
    <legend tabindex="-1">${es(q.prompt)}${multi ? ' Elige dos.' : ''}</legend>
    ${q.quote ? `<blockquote>${es(q.quote)}</blockquote>` : ''}${options}
    ${done ? '' : '<div><button id="check">Comprobar</button></div>'}</fieldset>`;

  if (done) {
    const heading = ['', 'Correcto.', 'Correcto. La pista te ayudó.', 'Esta era difícil. Mira por qué:'][result];
    $('fb').innerHTML = `<div><p><strong>${heading}</strong></p><p>${es(q.why)}</p></div>`;
  } else if (tries.length) {
    $('fb').innerHTML = `<div><p><strong>${kept.length ? 'Tienes una correcta. Busca la otra.' : 'Todavía no. Aquí tienes una pista:'}</strong></p>
      <p>${es(q.hint)}</p><button type="button" class="alt" id="jump">Ir al párrafo ${q.paragraph}</button></div>`;
    $('jump').onclick = () => goToParagraph(q.paragraph);
  } else {
    $('fb').innerHTML = '';
  }
  $('next').hidden = !done;
  $('next').textContent = i === total - 1 ? 'Terminar' : 'Siguiente pregunta';

  if (moveFocus) {
    highlight(0);
    $('form').querySelector('legend').focus({ preventScroll: true });
    $('quiz').scrollTop = 0;
    scrollTo(0, 0);
  }
}
$('form').onsubmit = event => {
  event.preventDefault();
  const q = story.questions[state.cur];
  const picks = [...$('form').querySelectorAll('input:checked')].map(input => Number(input.value));
  if (picks.length !== q.answers.length) {
    $('fb').innerHTML = `<div><p>${q.answers.length > 1 ? 'Elige dos respuestas.' : 'Elige una respuesta.'}</p></div>`;
    return;
  }
  (state.ans[state.cur] ||= []).push(picks);
  save();
  drawQuestion();
  const target = $('next').hidden ? $('jump') : $('next');
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest', behavior: scrollStyle() });
};
$('next').onclick = () => {
  if (state.cur < story.questions.length - 1) { state.cur++; save(); quiz(); return; }
  state.hist = [{ d: Date.now(), ans: state.ans }, ...state.hist].slice(0, 20);
  state.on = false;
  save();
  const scores = scoresFor(state.ans), first = count(scores, 1), hinted = count(scores, 2);
  $('endP').textContent = `Acertaste ${first} de ${scores.length} al primer intento${hinted ? ` y ${hinted} más con una pista` : ''}.`;
  show('end');
  $('endT').focus();
};

/* ---------- English view for grown-ups ---------- */
function parentView() {
  const last = state.hist[0], scores = last && scoresFor(last.ans);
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
    const s = scoresFor(h.ans);
    return `<li>${new Date(h.d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}: ${count(s, 1)}/${s.length} first try, ${count(s, 2)} after a hint</li>`;
  }).join('')}</ul>` : '<p>None yet.</p>';
  $('copy').hidden = $('clear').hidden = !last;
  $('clear').textContent = 'Clear all results';
  $('pMsg').textContent = '';
  show('parent');
  $('pT').focus();
}
$('copy').onclick = async () => {
  const scores = scoresFor(state.hist[0].ans);
  const text = [story.title.en, $('sum').innerText, ...story.questions.map((q, i) => `${i + 1}. ${q.skill}: ${LABELS[scores[i]]}`)].join('\n');
  try { await navigator.clipboard.writeText(text); $('pMsg').textContent = 'Copied.'; }
  catch { $('pMsg').textContent = 'Copy was blocked. Select the text above instead.'; }
};
$('clear').onclick = () => {
  if ($('clear').textContent !== 'Tap again to clear') { $('clear').textContent = 'Tap again to clear'; return; }
  state.hist = []; save(); parentView();
};

/* ---------- Loading ---------- */
async function get(path, type = 'json') {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response[type]();
}
async function openStory(id) {
  const entry = stories.find(s => s.id === id) || stories[0];
  story = await get(`stories/${entry.id}.json`);
  load();
  // Covers are files committed to this repo, so they are safe to inline.
  const cover = /^[a-z0-9-]+\.svg$/.test(story.cover || '') ? story.cover : 'default.svg';
  $('cover').innerHTML = await get(`stories/${cover}`, 'text');
  $('hTitle').textContent = $('sTitle').textContent = story.title.es;
  $('hIntro').textContent = story.intro.es;
  $('paras').innerHTML = story.paragraphs.map((p, i) => `<li><span aria-hidden="true">${i + 1}</span><div>${es(p)}</div></li>`).join('');
  $('more').hidden = stories.length < 2;
  $('list').innerHTML = stories.map(s => `<li><a href="#${esc(s.id)}"${s.id === story.id ? ' aria-current="true"' : ''}><strong>${es(s.title)}</strong>${es(s.intro)}</a></li>`).join('');
  show('home');
}
function fail(error) {
  console.error(error);
  for (const id of ['home', 'play', 'end', 'parent']) $(id).hidden = true;
  $('error').hidden = false;
  $('error').textContent = 'No se pudo abrir el cuento. Revisa la conexión y vuelve a cargar la página.';
}

$('start').onclick = () => { Object.assign(state, { cur: 0, ans: [], on: true }); save(); read(); };
$('resume').onclick = () => state.ans.length ? quiz() : read();
$('go').onclick = quiz;
$('exit').onclick = $('again').onclick = () => show('home');
$('tabS').onclick = () => { setTab('s'); scrollTo(0, 0); };
$('tabQ').onclick = () => { setTab('q'); scrollTo(0, 0); };
$('toParent').onclick = () => { cameFrom = 'home'; parentView(); };
$('endParent').onclick = () => { cameFrom = 'end'; parentView(); };
$('back').onclick = () => show(cameFrom === 'end' && state.hist.length ? 'end' : 'home');
addEventListener('hashchange', () => openStory(location.hash.slice(1)).catch(fail));

get('stories/index.json').then(list => { stories = list; return openStory(location.hash.slice(1)); }).catch(fail);
