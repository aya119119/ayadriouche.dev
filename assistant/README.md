# The little assistant

A tiny 3D Aya in the bottom-right corner. Click her: she waves, asks
"What's your question?", and answers from the portfolio's own text using Claude.

- `assistant.js`, `assistant.css`: the widget (loaded by index.html).
- `worker/`: a Cloudflare Worker that holds the API key and talks to Claude.
- `worker/src/knowledge.js`: what the assistant knows, generated from the site.

## 1. Try it on your computer

You need an Anthropic API key (console.anthropic.com → API keys).

```
cd C:\PORTFOLIO\ayadriouche.dev\assistant\worker
echo ANTHROPIC_API_KEY=sk-ant-...your key... > .dev.vars
npx wrangler dev --port 8787
```

In a second terminal, run the site as usual (`python -m http.server 8765`) and
open http://localhost:8765. On localhost the widget talks to port 8787 by itself.
`.dev.vars` is ignored by git; never commit it.

## 2. Put it online

```
cd C:\PORTFOLIO\ayadriouche.dev\assistant\worker
npx wrangler login                          # free Cloudflare account
npx wrangler secret put ANTHROPIC_API_KEY   # paste the key when asked
npx wrangler deploy
```

Deploy prints a URL like `https://aya-portfolio-assistant.<name>.workers.dev`.
Put it, with `/chat` at the end, in index.html:

```html
<meta name="assistant-endpoint" content="https://aya-portfolio-assistant.<name>.workers.dev/chat">
```

If the site lives on another address, add it to `ALLOWED_ORIGINS` in
`worker/wrangler.toml` and deploy again.

Set a monthly spend limit in the Anthropic Console (Settings → Limits).
Each visitor can ask at most 8 questions a minute.

## 3. When the site's content changes

```
python tools/build_assistant_knowledge.py
cd assistant/worker && npx wrangler deploy
```

The assistant only knows what the site says. "[To add: …]" placeholders are
left out, so it never repeats them.
