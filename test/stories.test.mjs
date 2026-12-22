import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { check, shuffle, slug } from '../maker/story.mjs';

const dir = new URL('../site/stories/', import.meta.url);
const read = async name => JSON.parse(await readFile(new URL(name, dir), 'utf8'));

test('every story file is valid and listed in index.json', async () => {
  const index = await read('index.json');
  const files = (await readdir(dir)).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5));
  assert.deepEqual(index.map(s => s.id).sort(), files.sort());
  for (const entry of index) {
    const story = await read(`${entry.id}.json`);
    assert.equal(story.id, entry.id);
    assert.deepEqual(story.title, entry.title);
    assert.deepEqual(check(story), []);
    if (story.cover) await access(new URL(story.cover, dir));
  }
});
test('check reports broken questions', async () => {
  const story = await read('jugador-sin-nombre.json');
  story.questions[0].answers = [9];
  story.questions[1].paragraph = 99;
  assert.equal(check(story).length, 2);
});
test('shuffle keeps the right answers right', async () => {
  const before = await read('jugador-sin-nombre.json'), after = shuffle(structuredClone(before));
  before.questions.forEach((q, i) => {
    const texts = x => x.answers.map(a => x.options[a].es).sort();
    assert.deepEqual(texts(after.questions[i]), texts(q));
  });
});
test('slug handles accents and articles', () => assert.equal(slug('El último ¿pasajero?'), 'ultimo-pasajero'));
