/* ============================================================
   North West Camelid Foundation — Site Search
   ------------------------------------------------------------
   A free search with no outside service and no build step.
   When someone searches, this script loads the site's own
   pages, reads the text inside each page's <main>, and lists
   the sections that contain every word typed.

   Pages are found automatically from the links in the top
   menu and footer. If a new page is not linked from either,
   add its file name to EXTRA_PAGES below.
   ============================================================ */

(function () {
  'use strict';

  var EXTRA_PAGES = ['index.html', 'honorarium.html'];
  var SKIP_PAGES  = ['search.html', 'style-guide.html'];
  var CACHE_KEY   = 'nwcf-search-index-v2';   // change the number to clear old saved copies
  var MAX_RESULTS = 25;

  var form    = document.getElementById('site-search-form');
  var input   = document.getElementById('site-search-input');
  var status  = document.getElementById('site-search-status');
  var list    = document.getElementById('site-search-results');
  if (!form || !input || !status || !list) return;

  var indexPromise = null;

  // ── Which pages to search ────────────────────────────────────────────────
  function pageList() {
    var seen = {};
    var pages = [];
    function add(href) {
      if (!href) return;
      var file = href.split('#')[0].split('?')[0];
      if (!/^[\w-]+\.html$/.test(file)) return;          // same-folder pages only
      if (SKIP_PAGES.indexOf(file) !== -1 || seen[file]) return;
      seen[file] = true;
      pages.push(file);
    }
    EXTRA_PAGES.forEach(add);
    document.querySelectorAll('.main-nav a, .site-footer a').forEach(function (a) {
      add(a.getAttribute('href'));
    });
    return pages;
  }

  // ── Build the index: one entry per page section ──────────────────────────
  function cleanText(s) {
    return (s || '').replace(/\s+/g, ' ').trim();
  }

  function pageTitle(doc, file) {
    var t = cleanText(doc.title).split(/\s+[—|-]\s+/)[0];
    return t || file;
  }

  function sectionsFrom(doc, file) {
    var main = doc.querySelector('main');
    if (!main) return [];
    var title = pageTitle(doc, file);
    var blocks = main.querySelectorAll(':scope > section, :scope > article, :scope > div');
    if (!blocks.length) blocks = [main];

    var out = [];
    blocks.forEach(function (block, i) {
      // Leave out forms and scripts so button labels do not clutter results
      var clone = block.cloneNode(true);
      clone.querySelectorAll('script, style, form, noscript, [aria-hidden="true"]').forEach(function (n) { n.remove(); });
      var heading = block.querySelector('h1, h2, h3');
      var text = cleanText(clone.textContent);
      // The heading is shown as the result title, so drop it from the snippet text
      if (heading && text.indexOf(cleanText(heading.textContent)) === 0) {
        text = text.slice(cleanText(heading.textContent).length).trim();
      }
      if (!text) return;

      var anchor  = block.id || (heading && heading.id) || '';
      out.push({
        page:    file,
        title:   title,
        heading: heading ? cleanText(heading.textContent) : '',
        anchor:  i === 0 ? '' : anchor,                   // first section = top of page
        isFirst: i === 0,
        text:    text
      });
    });
    return out;
  }

  function buildIndex() {
    if (indexPromise) return indexPromise;

    try {
      var cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        indexPromise = Promise.resolve(JSON.parse(cached));
        return indexPromise;
      }
    } catch (e) { /* storage blocked: just rebuild */ }

    var parser = new DOMParser();
    indexPromise = Promise.all(pageList().map(function (file) {
      return fetch(file, { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (html) { return html ? sectionsFrom(parser.parseFromString(html, 'text/html'), file) : []; })
        .catch(function () { return []; });
    })).then(function (groups) {
      var entries = [].concat.apply([], groups);
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(entries)); } catch (e) { /* ignore */ }
      return entries;
    });
    return indexPromise;
  }

  // ── Matching and scoring ─────────────────────────────────────────────────
  function words(q) {
    return q.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1 || /\d/.test(w); });
  }

  function countOf(hay, w) {
    var n = 0, i = hay.indexOf(w);
    while (i !== -1) { n++; i = hay.indexOf(w, i + w.length); }
    return n;
  }

  function search(entries, q) {
    var terms = words(q);
    if (!terms.length) return [];
    var results = [];
    entries.forEach(function (e) {
      var body = e.text.toLowerCase();
      var head = (e.title + ' ' + e.heading).toLowerCase();
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var inBody = countOf(body, terms[i]);
        var inHead = countOf(head, terms[i]);
        if (!inBody && !inHead) return;                   // every word must appear
        score += inBody + inHead * 5;
      }
      results.push({ entry: e, score: score });
    });
    results.sort(function (a, b) { return b.score - a.score; });
    return results.slice(0, MAX_RESULTS);
  }

  // ── Showing results ──────────────────────────────────────────────────────
  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // Adds text to `el`, wrapping each search word in <mark>
  function appendHighlighted(el, text, terms) {
    var re = new RegExp('(' + terms.map(escapeRe).join('|') + ')', 'gi');
    text.split(re).forEach(function (part, i) {
      if (!part) return;
      if (i % 2 === 1) {
        var m = document.createElement('mark');
        m.textContent = part;
        el.appendChild(m);
      } else {
        el.appendChild(document.createTextNode(part));
      }
    });
  }

  // Jump to the matching section: its id if it has one, otherwise a
  // text link to its heading (browsers without support just open the page)
  function hashFor(e) {
    if (e.anchor) return '#' + e.anchor;
    if (e.isFirst || !e.heading) return '';
    return '#:~:text=' + encodeURIComponent(e.heading).replace(/-/g, '%2D').replace(/,/g, '%2C');
  }

  function snippet(text, terms) {
    var lower = text.toLowerCase();
    var at = -1;
    terms.forEach(function (t) {
      var i = lower.indexOf(t);
      if (i !== -1 && (at === -1 || i < at)) at = i;
    });
    var start = Math.max(0, at - 80);
    var end   = Math.min(text.length, start + 220);
    if (start > 0) start = text.indexOf(' ', start) + 1 || start;      // start on a whole word
    if (end < text.length) end = text.lastIndexOf(' ', end) > start ? text.lastIndexOf(' ', end) : end;  // end on one too
    return (start > 0 ? '… ' : '') + text.slice(start, end).trim() + (end < text.length ? ' …' : '');
  }

  function render(results, q) {
    list.innerHTML = '';
    var terms = words(q);

    if (!terms.length) {
      status.textContent = 'Type a word or two to search the site.';
      return;
    }
    if (!results.length) {
      status.textContent = 'No results for “' + q + '”. Try a different or shorter word.';
      return;
    }
    status.textContent = results.length + (results.length === 1 ? ' result' : ' results') + ' for “' + q + '”.';

    results.forEach(function (r) {
      var e  = r.entry;
      var li = document.createElement('li');
      li.className = 'search-result';

      var h = document.createElement('h2');
      h.className = 'search-result__title';
      var a = document.createElement('a');
      a.href = e.page + hashFor(e);
      var label = e.title;
      if (e.heading && e.heading.toLowerCase() !== e.title.toLowerCase()) label += ': ' + e.heading;
      appendHighlighted(a, label, terms);
      h.appendChild(a);

      var p = document.createElement('p');
      p.className = 'search-result__snippet';
      appendHighlighted(p, snippet(e.text, terms), terms);

      li.appendChild(h);
      li.appendChild(p);
      list.appendChild(li);
    });
  }

  function run(q) {
    q = cleanText(q);
    if (!q) { render([], q); return; }
    status.textContent = 'Searching…';
    buildIndex().then(function (entries) {
      if (!entries.length) {
        status.textContent = 'Search could not load the site pages. Please try again, or use the menu above.';
        return;
      }
      render(search(entries, q), q);
    });
  }

  // ── Wire up the form ─────────────────────────────────────────────────────
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value;
    var url = new URL(window.location.href);
    if (cleanText(q)) url.searchParams.set('q', cleanText(q)); else url.searchParams.delete('q');
    history.replaceState(null, '', url);
    run(q);
  });

  // Run a search passed in the address, for example search.html?q=llama
  var initial = new URLSearchParams(window.location.search).get('q');
  if (initial) {
    input.value = initial;
    run(initial);
  } else {
    input.focus();
    buildIndex();                                        // warm up while they type
  }
})();
