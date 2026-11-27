// Faith Answers — Search functionality
(() => {
  'use strict';

  const input = document.getElementById('search-input');
  const resetBtn = document.getElementById('search-reset');
  const hint = document.getElementById('search-hint');
  const grid = document.getElementById('question-grid');
  const noResults = document.getElementById('no-results');
  const cards = Array.from(grid ? grid.querySelectorAll('.question-card') : []);

  if (!input || !cards.length) return;

  // Load search index from the inline script tag (set by build)
  let index = [];
  const indexTag = document.getElementById('search-index-data');
  if (indexTag && indexTag.textContent) {
    try { index = JSON.parse(indexTag.textContent); } catch (e) { index = []; }
  }

  function renderResults(results) {
    grid.innerHTML = '';
    if (!results.length) {
      noResults.hidden = false;
      hint.hidden = true;
      return;
    }
    noResults.hidden = true;
    hint.hidden = true;

    results.forEach(item => {
      const card = document.createElement('article');
      card.className = 'question-card';
      card.href = item.url;
      card.innerHTML = `
        <span class="card-category">${escapeHtml(item.category)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.excerpt)}</p>
      `;
      // Make card clickable
      card.addEventListener('click', (e) => {
        if (e.target.tagName === 'A') return;
        window.location.href = item.url;
      });
      grid.appendChild(card);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function search(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
      renderAll();
      return;
    }
    const results = index.filter(item => {
      const haystack = `${item.title} ${item.category} ${item.excerpt} ${item.body}`.toLowerCase();
      return haystack.includes(q);
    });
    renderResults(results);
  }

  function renderAll() {
    grid.innerHTML = '';
    cards.forEach(card => grid.appendChild(card));
    noResults.hidden = true;
    hint.hidden = false;
  }

  input.addEventListener('input', (e) => {
    resetBtn.hidden = !e.target.value;
    search(e.target.value);
  });

  resetBtn.addEventListener('click', () => {
    input.value = '';
    resetBtn.hidden = true;
    renderAll();
    hint.hidden = false;
    input.focus();
  });

  // Keyboard nav: close search on Escape
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      input.value = '';
      resetBtn.hidden = true;
      renderAll();
      hint.hidden = false;
      input.blur();
    }
  });

  // Initial render
  renderAll();
})();
