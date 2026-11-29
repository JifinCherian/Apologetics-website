# Faith Answers

A searchable, modern Q&A website built on GitHub Pages. Each Markdown file in `content/` becomes its own searchable question page. Push new files to GitHub and the site rebuilds automatically.

## How it works

1. Add a Markdown file (`.md`) to `content/` with a question and answer
2. Push to GitHub
3. GitHub Actions builds individual question pages + a search index
4. The site is redeployed automatically — no manual HTML editing

## Adding a new question

Create a new file in `content/`, for example `content/01-my-question.md`:

```markdown
---
title: Why do we inherit sin? Is it fair?
category: Theology
order: 1
---

# Why do we inherit sin? Is it fair?

Your answer here...
```

- `title` — the question (shown as page heading and search result)
- `category` — topic grouping (e.g., Theology, Bible, Islam, Lifestyle)
- `order` — controls sorting order on the homepage
- `published` — optional; set to `false` to keep a question out of generated pages and search while retaining its Markdown source. Defaults to `true`.

Then commit and push:

```bash
git add content/01-my-question.md
git commit -m "Add new question"
git push origin main
```

Within a few minutes, the new question page will be live and searchable. The workflow is in `.github/workflows/deploy.yml`; it builds to `docs/` and publishes that folder with GitHub Pages.

## Folder structure

```
content/                 # Add your Markdown Q&A files here
  01-inherit-sin.md
  02-holy-spirit-heaven.md
  ...
src/
  index.html             # Homepage template (search + question cards)
  question.html          # Individual question page template
  build.js               # Node script: generates pages + search index
  styles.css             # Modern elegant design
  script.js              # Client-side search
.github/workflows/deploy.yml   # GitHub Actions: build + deploy on push
docs/                    # Generated output (served by GitHub Pages)
```

## One-time setup on GitHub

1. Create a new repository on GitHub and push this code to the `main` branch.
2. In your repo, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Confirm that the default branch is `main`, then push to trigger the workflow. Your site will be live at `https://<your-username>.github.io/<repo-name>/`.

## Local development

```bash
npm install
npm run build
```

This generates HTML into `docs/`, including a JSON search index. Run a local web server from `docs/` to preview search, since browsers block `fetch()` from a `file://` page.

For example, if Python is installed, run `python -m http.server 8000 --directory docs` and open `http://localhost:8000/`.

