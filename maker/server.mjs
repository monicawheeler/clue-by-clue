// Local server: the site at /, the story maker at /maker/. Listens on this computer only.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LENGTHS, MOODS, SCHEMA, SKILLS, buildPrompt, check, shuffle, slug } from './story.mjs';
import { REVIEW_SCHEMA, buildReviewPrompt, cleanNotes, quoteNotes } from './review.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
try { process.loadEnvFile(join(root, '.env')); } catch { /* no .env yet: the site still works */ }
const port = Number(process.env.PORT) || 5173;
const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const checkModel = process.env.GEMINI_CHECK_MODEL || 'gemini-3.5-flash';
const api = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta';
const storiesDir = process.env.STORIES_DIR || join(root, 'site', 'stories');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];

class UserError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }

async function askGemini(modelName, prompt, responseSchema) {
  if (!process.env.GEMINI_API_KEY) throw new UserError('No Gemini key found. Copy .env.example to .env, add your key, then restart with npm start.');
  let response;
  try {
    response = await fetch(`${api}/models/${encodeURIComponent(modelName)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema },
      }),
      signal: AbortSignal.timeout(180_000),
    });
  } catch (error) {
    throw new UserError(error.name === 'TimeoutError' ? 'Gemini took more than three minutes. Try again.' : 'Could not reach Gemini. Check your connection.', 502);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new UserError(`Gemini returned ${response.status}: ${data.error?.message || 'no details'}`, 502);
  const candidate = data.candidates?.[0];
  const raw = candidate?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('');
  if (!raw) throw new UserError(`Gemini sent an empty reply (${candidate?.finishReason || data.promptFeedback?.blockReason || 'no reason given'}). Try again.`, 502);
  try { return JSON.parse(raw); } catch { throw new UserError('Gemini sent an incomplete reply. Try again, or choose a shorter length.', 502); }
}

async function generate({ idea, length, mood, skills }) {
  if (typeof idea !== 'string' || !idea.trim() || idea.length > 600) throw new UserError('Describe the story idea in 600 characters or fewer.');
  if (!LENGTHS[length] || !MOODS[mood]) throw new UserError('Choose a length and a mood.');
  const chosen = (Array.isArray(skills) ? skills : []).filter(s => SKILLS.includes(s));
  if (!chosen.length) throw new UserError('Choose at least one skill.');

  const story = await askGemini(model, buildPrompt({ idea: idea.trim(), length, mood, skills: chosen }), SCHEMA);
  shuffle(story);
  return { story, problems: check(story) };
}

async function reviewStory({ story }) {
  const problems = check(story);
  if (problems.length) throw new UserError(`Fix these first. ${problems.join(' ')}`);
  const review = await askGemini(checkModel, buildReviewPrompt(story), REVIEW_SCHEMA);
  return { notes: [...quoteNotes(story), ...cleanNotes(story, review.notes)] };
}

async function saveStory({ story }) {
  const problems = check(story);
  if (problems.length) throw new UserError(`Not saved. ${problems.join(' ')}`);
  const id = slug(story.title.es);
  if (!id || id === 'index') throw new UserError('Not saved. The Spanish title needs letters or numbers.');
  const indexPath = join(storiesDir, 'index.json');
  const index = JSON.parse(await readFile(indexPath, 'utf8'));
  if (index.some(s => s.id === id)) throw new UserError('Not saved. A story with this title already exists. Change the Spanish title.');
  const { title, intro, paragraphs, questions } = story;
  const json = value => JSON.stringify(value, null, 2) + '\n';
  await writeFile(join(storiesDir, `${id}.json`), json({ id, title, intro, paragraphs, questions }), { flag: 'wx' });
  await writeFile(indexPath, json([{ id, title, intro }, ...index])); // newest first
  return { id };
}

async function body(request) {
  let size = 0; const chunks = [];
  for await (const chunk of request) { size += chunk.length; if (size > 500_000) throw new UserError('That is too large.', 413); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks)); } catch { throw new UserError('That was not valid JSON.'); }
}

async function serveFile(pathname, response) {
  const maker = pathname.startsWith('/maker/');
  const base = maker ? join(root, 'maker', 'public') : join(root, 'site');
  let file = maker ? pathname.slice(7) : pathname.slice(1);
  if (!file || file.endsWith('/')) file += 'index.html';
  if (!extname(file)) file += '.html'; // same short addresses as Netlify: /grownups
  const path = !maker && file.startsWith('stories/') ? normalize(join(storiesDir, file.slice(8))) : normalize(join(base, file));
  const allowed = [base, storiesDir].some(dir => path.startsWith(normalize(dir) + sep));
  if (!allowed || !TYPES[extname(path)]) throw new UserError('Not found', 404);
  const content = await readFile(path).catch(() => { throw new UserError('Not found', 404); });
  response.writeHead(200, { 'content-type': `${TYPES[extname(path)]}; charset=utf-8`, 'cache-control': 'no-store' }).end(content);
}

const server = createServer(async (request, response) => {
  const json = (status, value) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
  try {
    // Refuse other sites that try to reach this server through the browser.
    if (!hosts.includes(request.headers.host)) throw new UserError('Forbidden', 403);
    const { pathname } = new URL(request.url, 'http://localhost');
    if (request.method === 'POST') {
      const origin = request.headers.origin;
      if (!origin || !hosts.some(h => origin === `http://${h}`) || !request.headers['content-type']?.startsWith('application/json')) throw new UserError('Forbidden', 403);
      if (pathname === '/api/generate') return json(200, await generate(await body(request)));
      if (pathname === '/api/check') return json(200, await reviewStory(await body(request)));
      if (pathname === '/api/save') return json(200, await saveStory(await body(request)));
      throw new UserError('Not found', 404);
    }
    if (pathname === '/maker') return response.writeHead(302, { location: '/maker/' }).end();
    if (pathname === '/api/options') return json(200, { skills: SKILLS, model, hasKey: Boolean(process.env.GEMINI_API_KEY) });
    await serveFile(decodeURIComponent(pathname), response);
  } catch (error) {
    if (!(error instanceof UserError)) console.error(error);
    json(error.status || 500, { error: error instanceof UserError ? error.message : 'Something went wrong. See the terminal.' });
  }
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Set PORT=5174 in .env, or stop the other program.` : error);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => console.log(`Site:        http://localhost:${port}/\nStory maker: http://localhost:${port}/maker/`));
