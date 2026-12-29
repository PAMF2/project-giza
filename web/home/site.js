// The complete register is in the HTML. These controls narrow it to one question at a time.
(() => {
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const get = (selector, root = document) => root.querySelector(selector);
  const mobileMap = matchMedia('(max-width:980px)');
  const menu = get('.menu');
  const nav = get('#nav');

  function setMenu(expanded) {
    menu.setAttribute('aria-expanded', expanded);
    nav.classList.toggle('active', expanded);
  }
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('active')));
  nav.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('active')) {
      setMenu(false);
      menu.focus();
    }
  });

  const model = get('#model');
  for (const button of all('[data-view]')) {
    button.addEventListener('click', () => {
      const sliced = button.dataset.view === 'section';
      model.classList.toggle('sliced', sliced);
      for (const view of all('[data-view]')) view.setAttribute('aria-pressed', view === button);
      get('.outside', model).setAttribute('aria-hidden', sliced);
      get('.inside', model).setAttribute('aria-hidden', !sliced);
    });
  }

  function go(hash, destination) {
    if (location.hash !== hash) history.pushState(null, '', hash);
    if (destination) destination.scrollIntoView({block:'start'});
  }

  const rows = all('.row[data-id]');
  const fields = all('.cell', rows[0]).map(cell => cell.dataset.field);
  const panels = all('.reading');
  const reading = get('#reading');
  const returnLink = document.createElement('a');
  returnLink.className = 'back-map';
  returnLink.href = '#map';
  returnLink.textContent = '↑ Back to the map';
  reading.after(returnLink);
  // A short label on small screens leaves a full-size target for each column.
  all('.labels span').forEach((span, i) => {
    const short = ['Step', 'Record', 'Math', 'Model', 'Check'][i];
    if (!short) return;
    const abbr = document.createElement('span');
    abbr.textContent = short;
    abbr.className = 'short';
    span.className = 'long';
    span.after(abbr);
  });
  const point = (row, field) => all('.cell', row).find(cell => cell.dataset.field === field);

  function choose(row, field, move = false) {
    const current = point(row, field);
    if (!current) return;
    for (const r of rows) {
      r.classList.toggle('current', row === r);
      for (const cell of all('.cell', r)) {
        if (cell === current) cell.setAttribute('aria-current', 'true');
        else cell.removeAttribute('aria-current');
      }
    }
    for (const panel of panels) {
      panel.hidden = panel.id !== 'area-' + row.dataset.id;
      if (!panel.hidden) {
        for (const fact of all('[data-field]', panel)) fact.hidden = fact.dataset.field !== field;
      }
    }
    if (move) go(current.hash, mobileMap.matches ? reading : null);
  }

  for (const [i, row] of rows.entries()) {
    for (const cell of all('a', row)) {
      cell.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        choose(row, cell.dataset.field || 'record', true);
      });
      cell.addEventListener('keydown', event => {
        const col = fields.indexOf(cell.dataset.field);
        const delta = {ArrowUp: [-1,0], ArrowDown: [1,0], ArrowRight: [0,1], ArrowLeft: [0,-1]}[event.key];
        if (!delta) return;
        event.preventDefault();
        const target = rows[i + delta[0]];
        const field = fields[Math.max(0, col + delta[1])];
        if (!target || !field) return;
        point(target, field).focus();
        choose(target, field);
        history.replaceState(null, '', point(target, field).hash);
      });
    }
  }

  for (const related of all('[data-related]')) {
    related.href = '#theories/questions/' + related.dataset.related;
  }
  const search = get('.find input');
  const tabs = all('.tabs button');
  const queries = all('#questions .entry');
  const proposals = all('#proposals .entry');
  const reason = get('.reason');
  const more = get('#more');
  const notices = {
    project: 'These specific designs or variations originated within Project Giza. Earlier parallels may exist.',
    untested: 'The proposed mechanism still needs a direct test. A diagram or a neighboring experiment cannot settle it.',
    challenged: 'These proposals have a negative result or a specific objection. Other configurations may still work.',
    questions: 'Each question links to the study behind it. Choose one to investigate or challenge.',
    falsified: 'Only proposals with a reproducible contradiction and independent review qualify here.'
  };
  let mode = 'all';
  let area = '';
  let expanded = false;
  function filter() {
    const query = search.value.toLowerCase().trim();
    const isQuestion = mode === 'questions';
    get('#questions').hidden = !isQuestion;
    get('#proposals').hidden = isQuestion;
    let count = 0;
    for (const entry of isQuestion ? queries : proposals) {
      const keep = (isQuestion || mode === 'all' || [entry.dataset.origin,entry.dataset.status].includes(mode))
        && (!area || entry.dataset.area === area) && entry.textContent.toLowerCase().includes(query);
      if (keep) count++;
      entry.hidden = !keep || (!expanded && !query && count > 6);
    }
    for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.filter === mode);
    more.hidden = count <= 6 || Boolean(query);
    more.textContent = expanded ? 'Show fewer' : 'Show all ' + count;
    reason.textContent = query ? (count ? count + (count === 1 ? ' match' : ' matches') : 'No matches in this view. Try a different term or filter.')
      : (notices[mode] || '');
    if (mode === 'falsified' && !count && !query) {
      reason.textContent = 'No proposal has cleared the threshold for falsification. ' + notices.falsified + ' ';
      const method = document.createElement('a');
      method.href = '#criteria';
      method.textContent = 'See the review standard.';
      reason.append(method);
    }
    if (area) {
      const row = rows.find(r => r.dataset.id === area);
      const reset = document.createElement('a');
      reset.href = '#theories/questions';
      reset.textContent = 'Show all questions';
      reason.prepend(get('.row-title', row).textContent + ' · ');
      reason.append(' ', reset);
    }
    reason.hidden = !reason.textContent;
  }
  function select(key, showAll = false, focusArea = '') {
    if (!tabs.some(t => t.dataset.filter === key)) return;
    mode = key;
    area = rows.some(r => r.dataset.id === focusArea) ? focusArea : '';
    search.value = '';
    expanded = showAll;
    filter();
  }
  for (const el of all('[data-filter]')) {
    el.addEventListener('click', event => {
      event.preventDefault();
      select(el.dataset.filter);
      go('#theories/' + mode, el.closest('.numbers') ? get('#theories') : null);
    });
    if (el.tagName === 'A') el.href = '#theories/' + el.dataset.filter;
  }
  search.addEventListener('input', filter);
  more.addEventListener('click', () => {
    expanded = !expanded;
    filter();
    if (!expanded) get('#theories').scrollIntoView();
    else all('.entry', get(mode === 'questions' ? '#questions' : '#proposals'))
      .filter(el => !el.hidden)[6]?.querySelector('summary').focus();
  });

  function navigate() {
    const key = location.hash.slice(1);
    const target = document.getElementById(key);
    if (key === 'criteria') {
      target.open = true;
      target.scrollIntoView();
    } else if (key.startsWith('map/')) {
      const [, area, field] = key.split('/');
      const row = rows.find(r => r.dataset.id === area);
      if (row && fields.includes(field)) {
        choose(row, field);
        get(mobileMap.matches ? '#reading' : '#map').scrollIntoView();
      }
    } else if (key.startsWith('theories/')) {
      const [,tab,group] = key.split('/');
      select(tab, Boolean(group), group);
      get('#theories').scrollIntoView();
    } else if (key === 'theories' || key === 'questions') {
      select(key === 'questions' ? 'questions' : 'all');
      get('#theories').scrollIntoView();
    } else if (target?.classList.contains('entry')) {
      select(key.startsWith('idea-') ? 'all' : 'questions', true);
      target.open = true;
      target.scrollIntoView();
    } else if (target?.closest('.reading')) {
      const panel = target.closest('.reading');
      choose(rows[panels.indexOf(panel)], target.dataset.field || 'record');
      get(mobileMap.matches ? '#reading' : '#map').scrollIntoView();
    }
  }
  document.documentElement.classList.add('enhanced');
  for (const node of all('.switch,.menu,.tabs,.find')) node.hidden = false;
  choose(rows.find(row => row.dataset.id === 'river') || rows[0], 'record');
  select('all');
  window.addEventListener('hashchange', navigate);
  get('[href="#criteria"]').addEventListener('click', () => {get('#criteria').open = true;});
  navigate();
})();
