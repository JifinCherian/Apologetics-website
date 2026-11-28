const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const OUTPUT_DIR = path.join(ROOT, 'docs');
const QUESTIONS_DIR = path.join(OUTPUT_DIR, 'questions');

marked.setOptions({ gfm: true, breaks: false });

function parseFrontMatter(raw, filename) {
  const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  if (!match) throw new Error(`${filename}: missing YAML front matter`);

  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon < 1) throw new Error(`${filename}: invalid front matter line: ${line}`);
    const key = line.slice(0, colon).trim();
    let value = line.slice(colon + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    fields[key] = value;
  }

  const body = raw.slice(match[0].length).trim();
  if (!fields.title) throw new Error(`${filename}: front matter requires a title`);
  if (!fields.category) throw new Error(`${filename}: front matter requires a category`);
  if (!body) throw new Error(`${filename}: answer content is empty`);
  const order = Number(fields.order);
  if (!Number.isInteger(order) || order < 1) throw new Error(`${filename}: order must be a positive integer`);

  return { title: fields.title, category: fields.category, order, published: fields.published !== 'false', body };
}

function slugify(text) {
  const slug = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  if (!slug) throw new Error(`Cannot create a URL slug for title: ${text}`);
  return slug;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtml(value) {
  return String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function readTemplate(name) {
  return fs.readFileSync(path.join(ROOT, 'src', name), 'utf8');
}

function replaceTokens(template, values) {
  return template.replace(/{{([A-Z_]+)}}/g, (token, name) => {
    if (!Object.prototype.hasOwnProperty.call(values, name)) {
      throw new Error(`Template token ${token} has no value`);
    }
    return values[name];
  });
}

const files = fs.readdirSync(CONTENT_DIR)
  .filter(file => file.toLowerCase().endsWith('.md'))
  .sort((a, b) => a.localeCompare(b, 'en'));
if (!files.length) throw new Error('No Markdown files found in content/');

const questions = files.map(file => {
  const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
  const metadata = parseFrontMatter(raw, file);
  const slug = slugify(metadata.title);
  return {
    ...metadata,
    file,
    slug,
    html: marked.parse(metadata.body),
    text: stripHtml(metadata.body),
    url: `questions/${slug}.html`,
  };
}).filter(question => question.published).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'en'));

const slugs = new Set();
for (const question of questions) {
  if (slugs.has(question.slug)) throw new Error(`Duplicate question URL slug: ${question.slug}`);
  slugs.add(question.slug);
}

fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
fs.mkdirSync(QUESTIONS_DIR, { recursive: true });

const questionTemplate = readTemplate('question.html');
questions.forEach((question, index) => {
  const previous = questions[index - 1];
  const next = questions[index + 1];
  const prevLink = previous
    ? `<a href="../${previous.url}" class="nav-item nav-prev">← ${escapeHtml(previous.title)}</a>`
    : '<span class="nav-item nav-prev disabled" aria-hidden="true"></span>';
  const nextLink = next
    ? `<a href="../${next.url}" class="nav-item nav-next">${escapeHtml(next.title)} →</a>`
    : '<span class="nav-item nav-next disabled" aria-hidden="true"></span>';

  const page = replaceTokens(questionTemplate, {
    PAGE_TITLE: escapeHtml(question.title),
    CATEGORY: escapeHtml(question.category),
    QUESTION: escapeHtml(question.title),
    ANSWER_HTML: question.html,
    PREV_LINK: prevLink,
    NEXT_LINK: nextLink,
  });
  fs.writeFileSync(path.join(QUESTIONS_DIR, `${question.slug}.html`), page, 'utf8');
});

const searchIndex = questions.map(question => ({
  title: question.title,
  category: question.category,
  slug: question.slug,
  url: question.url,
  excerpt: question.text.slice(0, 180),
  body: question.text,
}));
fs.writeFileSync(path.join(OUTPUT_DIR, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');

const categories = [...new Set(questions.map(question => question.category))].sort((a, b) => a.localeCompare(b, 'en'));
const categoryLinks = categories.map(category => {
  const count = questions.filter(question => question.category === category).length;
  return `<button type="button" class="category-chip" data-category="${escapeHtml(category)}" aria-pressed="false">${escapeHtml(category)} <span aria-hidden="true">(${count})</span></button>`;
}).join('\n          ');

const questionCards = questions.map(question => `
          <a class="question-card" href="${question.url}" data-category="${escapeHtml(question.category)}">
            <span class="card-category">${escapeHtml(question.category)}</span>
            <h3>${escapeHtml(question.title)}</h3>
            <p>${escapeHtml(question.text.slice(0, 180))}${question.text.length > 180 ? '…' : ''}</p>
          </a>`).join('');

const homepage = replaceTokens(readTemplate('index.html'), {
  CATEGORY_LINKS: categoryLinks,
  QUESTION_CARDS: questionCards,
  QUESTION_COUNT: String(questions.length),
});
fs.writeFileSync(path.join(OUTPUT_DIR, 'index.html'), homepage, 'utf8');
for (const asset of ['styles.css', 'script.js']) {
  fs.copyFileSync(path.join(ROOT, 'src', asset), path.join(OUTPUT_DIR, asset));
}

console.log(`Build complete: ${questions.length} question pages, search index, and homepage`);
console.log(`Output: ${OUTPUT_DIR}`);

