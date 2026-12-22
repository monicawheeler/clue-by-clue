# Clue by Clue

Suspenseful, age-appropriate mystery stories in Spanish for a fourth-grade immersion student, with reading quizzes, hints and second tries. A "For grown-ups" view shows results, the answer key and a side-by-side translation in English.

Plain HTML, CSS and JavaScript. No build step and no dependencies.

## Run it

Requires Node 20.12 or later.

```sh
npm start
```

- Reading site: http://localhost:5173/
- Story maker: http://localhost:5173/maker/

Run `npm test` to check every story file.

## Make a new story

1. Copy `.env.example` to `.env` and add a Gemini API key.
2. Run `npm start` and open the story maker.
3. Describe an idea, then read the whole story and answer key.
4. Approve it. The story is saved to `site/stories/`.
5. Commit and push. The live site updates.

## Deploy

Connect the repo to Netlify. `netlify.toml` publishes only the `site` folder, so no settings or environment variables are needed.

## Privacy and AI

- The deployed site never calls Gemini. It shows only stories a grown-up approved and committed.
- Gemini's terms do not allow its use in apps aimed at people under 18. Keep the story maker local and do not deploy it.
- Quiz results stay in the browser that was used. Nothing is sent anywhere.
- The answer key is public to anyone who opens the site.
- Keep real names and personal details out of story ideas and story files.

## Files

| Path | What it is |
|---|---|
| `site/` | The deployed reading site |
| `site/stories/index.json` | Story list, newest first |
| `site/stories/*.json` | One file per story |
| `maker/server.mjs` | Local server and Gemini request |
| `maker/story.mjs` | Prompt, tone rules and story checks |
| `maker/public/` | Story maker page |

To give a story its own cover, add an SVG to `site/stories/` and set `"cover": "file-name.svg"` in the story file. Without one it uses `default.svg`.
