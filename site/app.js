// Reader and quiz. No AI and no network calls beyond this site's own story files.
import { $, count, es, esc, get, load, save as saveState, score, scoresFor as scoreAll } from './shared.js';

let story, stories, state;
const save = () => saveState(story.id, state);
const scoresFor = answers => scoreAll(story, answers);

/* ---------- Views ---------- */
function show(view) {
  for (const id of ['home', 'play', 'end']) $(id).hidden = id !== view;
  document.title = `${story.title.es} | Clue by Clue`;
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

/* ---------- Loading ---------- */
async function openStory(id) {
  const entry = stories.find(s => s.id === id) || stories[0];
  story = await get(`stories/${entry.id}.json`);
  state = load(story.id);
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
  for (const id of ['home', 'play', 'end']) $(id).hidden = true;
  $('error').hidden = false;
  $('error').textContent = 'No se pudo abrir el cuento. Revisa la conexión y vuelve a cargar la página.';
}

$('start').onclick = () => { Object.assign(state, { cur: 0, ans: [], on: true }); save(); read(); };
$('resume').onclick = () => state.ans.length ? quiz() : read();
$('go').onclick = quiz;
$('exit').onclick = $('again').onclick = () => show('home');
$('tabS').onclick = () => { setTab('s'); scrollTo(0, 0); };
$('tabQ').onclick = () => { setTab('q'); scrollTo(0, 0); };

// Hidden door for grown-ups: press and hold the app name for three seconds.
// Needed on the iPad, where a Home Screen app has no address bar. See README.
let holding;
const release = () => clearTimeout(holding);
$('brand').onpointerdown = () => { release(); holding = setTimeout(() => { location.href = `grownups#${story.id}`; }, 3000); };
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('brand').addEventListener(type, release);
$('brand').oncontextmenu = event => event.preventDefault();

addEventListener('hashchange', () => openStory(location.hash.slice(1)).catch(fail));

get('stories/index.json').then(list => { stories = list; return openStory(location.hash.slice(1)); }).catch(fail);
