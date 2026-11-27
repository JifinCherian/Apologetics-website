const fs = require('fs');
const path = require('path');
const marked = require('marked');

const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const OUTPUT_DIR = path.join(ROOT, 'docs');
const QUESTIONS_DIR = path.join(OUTPUT_DIR, 'questions');

function parseFrontMatter(raw) {
  let body = raw;
  let fm = {};
  if (raw.trimStart().startsWith('---')) {
    const endIndex = raw.indexOf('---', 3);
    if (endIndex !== -1) {
      const fmText = raw.slice(3, endIndex).trim();
      body = raw.slice(endIndex + 3).trimStart();
      for (const line of fmText.split('\n')) {
        const colonIndex = line.indexOf(':');
        if (colonIndex !== -1) {
          fm[line.slice(0, colonIndex).trim()] = line.slice(colonIndex + 1).trim();
        }
      }
    }
  }
  return { frontMatter: fm, body };
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function copyFile(src, dest) {
  if (fs.existsSync(src)) fs.copyFileSync(src, dest);
}

function readTemplate(name) {
  return fs.readFileSync(path.join(ROOT, 'src', name), 'utf8');
}

// ---- collect content ----
const files = fs.readdirSync(CONTENT_DIR)
  .filter(f => f.endsWith('.md'))
  .sort();

const questions = [];
for (const file of files) {
  const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
  const { frontMatter, body } = parseFrontMatter(raw);
  const title = frontMatter.title || path.basename(file, '.md');
  const category = frontMatter.category || 'General';
  const order = parseInt(frontMatter.order, 10) || 999;
  const html = marked.parse(body);
  const slug = slugify(title);

  questions.push({
    file,
    title,
    category,
    order,
    slug,
    html,
    body,
    url: `questions/${slug}.html`,
  });
}

questions.sort((a, b) => a.order - b.order);

// ---- build output ----
ensureDir(OUTPUT_DIR);
ensureDir(QUESTIONS_DIR);

// 1. Individual question pages
const questionTemplate = readTemplate('question.html');

for (const q of questions) {
  const prev = questions[questions.indexOf(q) - 1];
  const next = questions[questions.indexOf(q) + 1];

  const prevLink = prev
    ? `<a href="../${prev.url}" class="nav-item nav-prev">← ${escapeHtml(prev.title)}</a>`
    : `<span class="nav-item nav-prev disabled"></span>`;
  const nextLink = next
    ? `<a href="../${next.url}" class="nav-item nav-next">${escapeHtml(next.title)} →</a>`
    : `<span class="nav-item nav-next disabled"></span>`;

  let page = questionTemplate
    .replace(/{{PAGE_TITLE}}/g, escapeHtml(q.title))
    .replace(/{{CATEGORY}}/g, escapeHtml(q.category))
    .replace(/{{QUESTION}}/g, escapeHtml(q.title))
    .replace(/{{ANSWER_HTML}}/g, q.html)
    .replace(/{{PREV_LINK}}/g, prevLink)
    .replace(/{{NEXT_LINK}}/g, nextLink);

  fs.writeFileSync(path.join(QUESTIONS_DIR, `${q.slug}.html`), page, 'utf8');
}

// 2. Search index JSON
const searchIndex = questions.map(q => ({
  title: q.title,
  category: q.category,
  slug: q.slug,
  url: q.url,
  excerpt: stripHtml(q.body).slice(0, 160),
  body: stripHtml(q.body),
}));

fs.writeFileSync(
  path.join(OUTPUT_DIR, 'search-index.json'),
  JSON.stringify(searchIndex, null, 2),
  'utf8'
);

// 3. Homepage
const indexTemplate = readTemplate('index.html');

const categoryLinks = [...new Set(questions.map(q => q.category))]
  .sort()
  .map(cat => {
    const count = questions.filter(q => q.category === cat).length;
    return `<a href="#" class="category-chip" data-category="${escapeHtml(cat)}">${escapeHtml(cat)} <span style="opacity:0.6">(${count})</span></a>`;
  })
  .join('\n        ');

const questionCards = questions.map(q => `
  <article class="question-card" onclick="window.location.href='${q.url}'">
    <span class="card-category">${escapeHtml(q.category)}</span>
    <h3>${escapeHtml(q.title)}</h3>
    <p>${escapeHtml(stripHtml(q.body).slice(0, 180))}…</p>
  </article>
`).join('\n          ');

let homepage = indexTemplate
  .replace(/{{CATEGORY_LINKS}}/g, categoryLinks)
  .replace(/{{QUESTION_CARDS}}/g, questionCards);

fs.writeFileSync(path.join(OUTPUT_DIR, 'index.html'), homepage, 'utf8');

// 4. Copy assets
copyFile(path.join(ROOT, 'src', 'styles.css'), path.join(OUTPUT_DIR, 'styles.css'));
copyFile(path.join(ROOT, 'src', 'script.js'), path.join(OUTPUT_DIR, 'script.js'));

console.log(`Build complete: ${questions.length} question page(s) + search index + homepage`);
console.log(`Output: ${OUTPUT_DIR}`);

// ---- helpers ----
function escapeHtml(str) {
  const div = document.createElement ? null : null;
  // simple escape for server-side
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function stripHtml(html) {
  return String(html)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
