# How Prompts Work

A visual, interactive guide to the core ideas of prompt engineering.

Eleven short chapters with hand-built interactive examples. No setup, no API keys, no dependencies — just open `index.html` in your browser.

## Chapters

1. **How LLMs think** — Next-token prediction with live probability bars
2. **Temperature** — Slider that shows how creativity and consistency trade off
3. **Context windows** — Simulation of silent token eviction as conversations grow
4. **Zero / one / few-shot** — Side-by-side comparison on the same task
5. **Chain-of-Thought** — Why "let's think step by step" took accuracy from 17% to 78%
6. **Lost in the Middle** — Heatmap of attention across prompt positions
7. **Personas** — Same code, reviewed by three different roles
8. **Emotional prompts** — Attention visualization with and without emotional stimulus
9. **Structured output** — Why JSON saves you from silent parser failures
10. **Delimiters & XML** — Same prompt, two structures, very different reliability
11. **Model selection** — Cost calculator across small / mid / large tiers

Plus a **7-question quiz** at the end with a shareable certificate (rendered via Canvas, downloadable as PNG).

## Local preview

Open `index.html` directly in your browser, or run a static server from the project root:

```bash
python -m http.server 8000
# then visit http://localhost:8000
```

## Deploy on GitHub Pages

1. Push this repository to GitHub
2. Settings → Pages → Source: `main` branch, root folder
3. The site will be live at `https://<your-username>.github.io/<repo-name>/`

## Tech

- HTML, CSS, vanilla JavaScript — no framework, no build step
- Google Fonts (Fraunces, Inter, JetBrains Mono)
- ~1,500 lines of code total

## Credits

A visual companion to *Practical Prompt Engineering*.
