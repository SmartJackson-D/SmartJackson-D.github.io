(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const link = (id, cls, text) => {
    const a = make('a', cls, text);
    a.href = '#' + id;
    return a;
  };
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[\s.()_‐‑–-]/g, '');
  const query = byId('lookup');
  const clear = byId('clear');
  const catalog = byId('catalog');
  const groups = byId('groups');
  const filters = make('div', 'filters');
  const categories = new Map();
  const title = document.title;
  const topics = [...document.querySelectorAll('#topics > article')].map(article => {
    const {group, keys} = article.dataset;
    if (!categories.has(group)) {
      const list = make('div', 'group');
      list.append(make('h2', '', group));
      groups.append(list);
      categories.set(group, list);
    }
    const header = article.querySelector('header');
    const name = header.querySelector('h2').textContent;
    const intro = header.querySelector('p').textContent;
    const jumps = make('nav', 'jumps');
    jumps.setAttribute('aria-label', '本页目录');
    const sections = [...article.querySelectorAll('section')].map(el => {
      const heading = el.querySelector('h3').textContent;
      jumps.append(link(el.id, '', heading));
      return {el, heading, text:normalize(el.textContent)};
    });
    header.prepend(link('catalog', 'crumb', '← 全部专题　/　' + group));
    header.append(jumps);
    article.tabIndex = -1;
    const card = link(article.id, 'entry');
    const hint = make('span', 'hint', keys);
    card.append(make('small', '', group), make('strong', '', name), make('span', 'intro', intro), hint);
    categories.get(group).append(card);
    return {article, name, group, keys, card, hint, sections, text:normalize([name, group, keys, intro].join(' '))};
  });
  if (!topics.length) return;

  let category = '';
  let current, firstResult;
  function filter() {
    const term = normalize(query.value);
    let count = 0;
    let best = -1;
    firstResult = null;
    for (const topic of topics) {
      const {card, article, keys, group, hint} = topic;
      const direct = term && topic.sections.find(s =>
        [...s.el.querySelectorAll('dt,summary,h3')].some(el => normalize(el.textContent).includes(term)));
      const section = direct || (term && topic.sections.find(s => s.text.includes(term)));
      card.hidden = !current && ((category && category !== group) || (!topic.text.includes(term) && !section));
      if (!card.hidden) count++;
      const score = !term ? 0 : normalize(topic.name).includes(term) ? 3 : direct ? 2 : topic.text.includes(term) ? 1 : 0;
      card.style.order = -score;
      if (!card.hidden && score > best) {
        best = score;
        firstResult = card;
      }
      const hit = !current && section && !normalize(topic.name).includes(term);
      hint.textContent = hit ? '查看 · ' + section.heading : keys;
      card.href = '#' + (hit ? section.el.id : article.id);
      if (article === current) card.setAttribute('aria-current', 'page');
      else card.removeAttribute('aria-current');
    }
    for (const button of filters.children) {
      button.setAttribute('aria-pressed', String(category === button.value));
    }
    clear.hidden = !query.value;
    byId('none').hidden = count > 0;
    byId('matches').textContent = count + ' 个专题';
  }
  for (const group of ['', ...categories.keys()]) {
    const button = make('button', '', group || '全部');
    button.type = 'button';
    button.value = group;
    button.addEventListener('click', () => {
      category = group;
      filter();
    });
    filters.append(button);
  }
  groups.before(filters);
  query.parentElement.hidden = false;
  document.body.classList.add('ready');

  function show(target, move = true) {
    const active = target?.closest('#topics > article');
    current = active;
    document.body.classList.toggle('reading-topic', !!active);
    for (const {article} of topics) article.hidden = article !== active;
    if (active) {
      document.title = active.querySelector('h2').textContent + ' · ' + title;
      if (target.matches('section')) {
        for (const detail of target.querySelectorAll('details')) {
          if (query.value && normalize(detail.textContent).includes(normalize(query.value))) detail.open = true;
        }
      }
      query.value = category = '';
    } else document.title = title;
    filter();
    if (!move) return;
    if (active && target !== active) {
      target.tabIndex = -1;
      target.focus({preventScroll: true});
      target.scrollIntoView({block: 'start'});
    } else {
      window.scrollTo(0, 0);
      if (active) active.focus({preventScroll: true});
    }
    const selected = catalog.querySelector('[aria-current]');
    if (selected && catalog.clientHeight) {
      const offset = selected.getBoundingClientRect().top - catalog.getBoundingClientRect().top;
      if (offset < 0 || offset + selected.offsetHeight > catalog.clientHeight)
        catalog.scrollTop += offset - catalog.clientHeight / 2;
    }
  }
  function search() {
    if (current) {
      history.pushState(null, '', '#catalog');
      show(catalog, false);
    } else filter();
  }
  query.addEventListener('input', search);
  clear.addEventListener('click', () => {
    query.value = '';
    search();
    query.focus();
  });
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing)
      firstResult?.click();
  });
  document.addEventListener('click', event => {
    const a = event.target.closest('a[href^="#"]');
    if (!a || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (a.hash === '#catalog') query.value = category = '';
    if (a.hash !== location.hash) history.pushState(null, '', a.hash);
    show(byId(a.hash.slice(1)));
  });
  const restore = () => show(byId(location.hash.slice(1)));
  window.addEventListener('hashchange', restore);
  restore();
})();
