# Clue by Clue

Suspenseful, age-appropriate mystery stories in Spanish for a fourth-grade immersion student, with reading quizzes, hints and second tries. An unlinked page for grown-ups shows results, the answer key and a side-by-side translation in English.

Plain HTML, CSS and JavaScript. No build step and no dependencies.

## Run it

Requires Node 20.12 or later.

```sh
npm start
```

- Reading site: http://localhost:5173/
- Story maker: http://localhost:5173/maker/

Run `npm test` to check every story file.

## Grown-ups page

Results, the answer key and the English translation are at `/grownups`. Nothing in the app links to it. On a Home Screen app with no address bar, press and hold the "Clue by Clue" name on the start screen for three seconds.

The page is hidden, not locked. Results show only in the browser or Home Screen app where the quiz was taken.

## Make a new story

1. Copy `.env.example` to `.env` and add a Gemini API key.
2. Run `npm start` and open the story maker.
3. Describe an idea. A second Gemini request then checks the Spanish, the translation and the quiz, and explains any problems in English.
4. Use the suggested fixes you agree with, then read the whole story and answer key.
5. Approve it. The story is saved to `site/stories/`.
6. Commit and push. The live site updates.

The check can miss mistakes. Ask a Spanish reader to look at a story now and then.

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
| `maker/review.mjs` | Spanish check: prompt and quotation check |
| `maker/public/` | Story maker page |

To give a story its own cover, add an SVG to `site/stories/` and set `"cover": "file-name.svg"` in the story file. Without one it uses `default.svg`.
