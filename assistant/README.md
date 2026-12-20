# The little assistant

A small liquid-chrome creature in the bottom-right corner ([companion.js](companion.js), drawn in code with three.js, no model file). Visitors click it and ask questions about Aya. Before the 3D is ready, or without WebGL, a drawn version of it stands in.

Answers come from two places. Both are free.

1. **Built-in answers** in [answers.js](answers.js)
   - These are written from the site's own text and are instant.
   - They need no account and work offline.
   - They cover studies, projects (what, how, stack, results, dates, team, code, limitations), achievements, technologies, contact, résumé and internships, in English and partly in French.
2. **Free AI** for anything else: the Worker in [worker/](worker/)
   - It runs on Cloudflare Workers AI (Llama 3.3) using the free daily allowance. There's no API key and no card.
   - It only reads the parts of the site related to the question, and it's told never to invent anything.
   - If it isn't connected, or the daily allowance runs out, the visitor gets Aya's email instead.

## Changing an answer

Open `answers.js`:

- **A project:** edit `PROJECTS`. Each project has `what`, `problem`, `how`, `stack`, `results`, `when`, `team`, `code`, `limits` and `demo`.
- **An event:** edit `EVENTS`.
- **A general topic:** edit `TOPICS`.
  - `keys` lists the words that trigger the topic. In `['open', 'internship']`, both words must appear.
  - `fr` is an optional French version of the answer.
- **Technologies:** these are read from `toolkit/data.js`, so the toolkit is the only place to edit them.

Answers may only say what the site says.

## Connecting the free AI (one time, about 10 minutes)

Run these commands in PowerShell, from this folder:

```powershell
cd C:\PORTFOLIO\ayadriouche.dev\assistant\worker
npm install
npx wrangler login        # opens the browser: sign in or create a free Cloudflare account
npx wrangler deploy       # prints a URL like https://aya-portfolio-assistant.<name>.workers.dev
```

Then put that URL, with `/chat` added at the end, in `index.html`:

```html
<meta name="assistant-endpoint" content="https://aya-portfolio-assistant.<name>.workers.dev/chat">
```

### Testing the AI on your computer

Run `npx wrangler dev` in the worker folder, then open
`http://localhost:8765/?assistant=http://127.0.0.1:8787/chat`.

### When the site text changes

Rebuild the AI's copy of the site, then redeploy:

```powershell
python tools/build_assistant_knowledge.py
cd assistant\worker; npx wrangler deploy
```

## Limits

- **Free allowance:** 10,000 "neurons" a day, which is roughly 70 AI answers. Built-in answers don't count. It resets every day at 01:00 Morocco time (00:00 UTC). Nothing is ever charged on the free plan.
- **Rate limit:** each visitor can ask at most 8 questions a minute (set in `wrangler.toml`).
- **Allowed websites:** only `ayadriouche.dev`, `www.ayadriouche.dev`, `aya119119.github.io` and localhost can use the Worker (`ALLOWED_ORIGINS` in `wrangler.toml`).
