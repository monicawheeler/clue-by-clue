const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pair = t => `<div class="pair"><p lang="es">${esc(t?.es)}</p><p>${esc(t?.en)}</p></div>`;
const START_WITH = ['Key details: who did what', 'Tracking feelings', 'Word meaning in context'];
let story;

async function call(path, data) {
  const response = await fetch(path, data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
function preview(problems = []) {
  $('rTitle').textContent = `${story.title?.es ?? ''} / ${story.title?.en ?? ''}`;
  $('problems').innerHTML = problems.map(p => `<li>${esc(p)}</li>`).join('');
  $('story').innerHTML = [story.intro, ...(story.paragraphs || [])].map(pair).join('');
  $('questions').innerHTML = (story.questions || []).map(q => `<li><span>${esc(q.skill)}, paragraph ${esc(q.paragraph)}</span>
    ${pair(q.prompt)}${q.quote ? pair(q.quote) : ''}
    <ul>${(q.options || []).map((o, i) => `<li${q.answers?.includes(i) ? ' class="right"' : ''}><span lang="es">${esc(o?.es)}</span> (${esc(o?.en)})${q.answers?.includes(i) ? ' ✓ Answer' : ''}</li>`).join('')}</ul>
    <strong>Hint</strong>${pair(q.hint)}<strong>Why</strong>${pair(q.why)}</li>`).join('');
  $('raw').value = JSON.stringify(story, null, 2);
  $('saved').textContent = '';
  $('save').disabled = false;
  $('review').hidden = false;
}
$('ask').onsubmit = async event => {
  event.preventDefault();
  $('make').disabled = true;
  $('status').textContent = 'Writing the story. This can take a minute.';
  try {
    const result = await call('/api/generate', { idea: $('idea').value, length: $('length').value, mood: $('mood').value,
      skills: [...document.querySelectorAll('#skills input:checked')].map(i => i.value) });
    story = result.story;
    preview(result.problems);
    $('status').textContent = result.problems.length ? 'The story needs fixes before you can save it.' : 'Ready to review. Read it all before you approve it.';
    $('rTitle').focus();
  } catch (error) { $('status').textContent = error.message; }
  $('make').disabled = false;
};
$('apply').onclick = () => {
  try { const edited = JSON.parse($('raw').value); story = edited; preview(); $('saved').textContent = 'Preview updated.'; }
  catch (error) { $('saved').textContent = `That is not valid JSON: ${error.message}`; }
};
$('save').onclick = async () => {
  $('save').disabled = true;
  try {
    const { id } = await call('/api/save', { story });
    $('saved').innerHTML = `Saved. <a href="/#${esc(id)}">Try it</a>, then commit and push to put it on the live site.`;
  } catch (error) { $('saved').textContent = error.message; $('save').disabled = false; }
};
call('/api/options').then(({ skills, model, hasKey }) => {
  $('skills').innerHTML = skills.map(s => `<label><input type="checkbox" value="${esc(s)}"${START_WITH.includes(s) ? ' checked' : ''}>${esc(s)}</label>`).join('');
  $('status').textContent = hasKey ? `Using ${model}.` : 'No Gemini key yet. Copy .env.example to .env, add your key, then restart.';
}).catch(error => { $('status').textContent = error.message; });
