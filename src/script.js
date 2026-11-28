(() => {
  'use strict';

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  const input = document.getElementById('search-input');
  const resetBtn = document.getElementById('search-reset');
  const hint = document.getElementById('search-hint');
  const grid = document.getElementById('question-grid');
  const noResults = document.getElementById('no-results');
  const chips = Array.from(document.querySelectorAll('.category-chip'));

  if (!input || !grid) return;

  const indexUrl = new URL('search-index.json', document.baseURI);
  let index = [];
  let activeCategory = '';

  function makeCard(item) {
    const card = document.createElement('a');
    card.className = 'question-card';
    card.href = item.url;
    card.dataset.category = item.category;

    const category = document.createElement('span');
    category.className = 'card-category';
    category.textContent = item.category;
    const title = document.createElement('h3');
    title.textContent = item.title;
    const excerpt = document.createElement('p');
    excerpt.textContent = item.excerpt;
    card.append(category, title, excerpt);
    return card;
  }

  function renderResults(results) {
    grid.innerHTML = '';
    if (!results.length) {
      noResults.hidden = false;
      hint.hidden = Boolean(input.value || activeCategory);
      return;
    }
    noResults.hidden = true;
    hint.hidden = Boolean(input.value || activeCategory);
    results.forEach(item => grid.appendChild(makeCard(item)));
  }

  function updateResults() {
    const query = input.value.toLocaleLowerCase().trim();
    const results = index.filter(item => {
      const matchesCategory = !activeCategory || item.category === activeCategory;
      const haystack = `${item.title} ${item.category} ${item.excerpt} ${item.body}`.toLocaleLowerCase();
      return matchesCategory && (!query || haystack.includes(query));
    });
    renderResults(results);
  }

  function setCategory(category) {
    activeCategory = activeCategory === category ? '' : category;
    chips.forEach(chip => {
      const selected = chip.dataset.category === activeCategory;
      chip.classList.toggle('active', selected);
      chip.setAttribute('aria-pressed', String(selected));
    });
    updateResults();
  }

  input.addEventListener('input', () => {
    resetBtn.hidden = !input.value;
    updateResults();
  });

  resetBtn.addEventListener('click', () => {
    input.value = '';
    resetBtn.hidden = true;
    updateResults();
    input.focus();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      input.value = '';
      resetBtn.hidden = true;
      updateResults();
      input.blur();
    }
  });

  chips.forEach(chip => chip.addEventListener('click', () => setCategory(chip.dataset.category)));

  fetch(indexUrl)
    .then(response => {
      if (!response.ok) throw new Error(`Could not load search index (${response.status})`);
      return response.json();
    })
    .then(data => {
      index = data;
      updateResults();
    })
    .catch(error => {
      console.error(error);
      hint.textContent = 'Search is temporarily unavailable. You can still browse the questions below.';
      hint.hidden = false;
    });
})();

