// The Clarity Circle — fills each page from the content files in /content (edited in the /admin dashboard).
// Pages already ship with the latest built content; this re-reads the files so dashboard edits appear
// within a minute, without anyone rebuilding the site. All values are inserted as plain text.
(function () {
  'use strict';
  var root = document.documentElement;
  function done() { root.classList.remove('cms-pending'); }
  var page = document.body && document.body.getAttribute('data-page');
  var FILES = { home: 'home', about: 'about', programs: 'programs', year: 'year', team: 'team', reflection: 'reflection', 'constant-k': 'constant-k', book: 'book', join: 'join' };

  function get(o, path) { return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function img(u) { if (typeof u === 'string') u = u.replace(/^\/(?=assets\/)/, ''); return typeof u === 'string' && (/^assets\/[^"'<>]+$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u)) ? u : null; }
  function link(u) { return typeof u === 'string' && (/^https:\/\/[^\s"']+$/.test(u) || /^[\w\-]+\.html(#[\w\-]*)?$/.test(u)) ? u : null; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function load(name) {
    return fetch('content/' + name + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); });
  }

  // List renderers — kept identical to build_site.py so the page never jumps.
  var R = {
    anchors: function (d, s) { return arr(get(s, 'join_band.anchors')).map(function (a) { return '<span>' + esc(a) + '</span>'; }).join(''); },
    cards: function (d) {
      return arr(d.cards).map(function (c) {
        var to = /^[\w\-]+$/.test(c.link || '') ? c.link + '.html' : (link(c.link) || 'index.html');
        return '<a class="xcard" href="' + esc(to) + '"><span class="eyebrow">' + esc(c.eyebrow) + '</span><span class="xt">' + esc(c.title) +
          '</span><span class="xd">' + esc(c.description) + '</span><span class="xgo" aria-hidden="true">→</span></a>';
      }).join('');
    },
    books: function (d) { return arr(d.books).map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join(''); },
    programs: function (d) {
      return arr(d.programs).map(function (p, i) {
        return '<article class="program"><span class="idx">' + String(i + 1).padStart(2, '0') + '</span><span class="tag">' + esc(p.tag) + '</span><h3>' +
          esc(p.name) + '</h3><p>' + esc(p.description) + '</p></article>';
      }).join('');
    },
    stats: function (d) { return R._stats(d.stats); },
    stats_more: function (d) { return R._stats(d.stats_more); },
    _stats: function (st) { return arr(st).map(function (s) { return '<div class="stat"><div class="num">' + esc(s.value) + '</div><p>' + esc(s.label) + '</p></div>'; }).join(''); },
    team: function (d) {
      var out = arr(d.members).map(function (m) {
        var src = img(m.photo) || 'assets/img/logo-mark-white.svg';
        return '<article class="member"><div class="portrait"><img src="' + esc(src) + '" alt="' + esc(m.name) + '" loading="lazy"></div><div class="who"><h3>' +
          esc(m.name) + '</h3><p class="role">' + esc(m.role) + '</p><p>' + esc(m.bio) + '</p></div></article>';
      }).join('');
      if (d.show_coming_soon) out += '<article class="member member-soon"><div class="portrait soon"><img src="assets/img/logo-mark-white.svg" alt=""></div><div class="who"><h3>' +
        esc(d.coming_soon_title) + '</h3><p class="role">' + esc(d.coming_soon_role) + '</p><p>' + esc(d.coming_soon_text) + '</p></div></article>';
      return out;
    },
    problem_paragraphs: function (d) { return arr(d.problem_paragraphs).map(function (p) { return '<p class="lead">' + esc(p) + '</p>'; }).join(''); },
    features: function (d) {
      return arr(d.features).map(function (f, i) {
        return '<article class="program"><span class="idx">' + String(i + 1).padStart(2, '0') + '</span><h3>' + esc(f.title) + '</h3><p>' + esc(f.description) + '</p></article>';
      }).join('');
    },
    rhythm: function (d) {
      return arr(d.rhythm).map(function (r) {
        return '<li><span class="when">' + esc(r.when) + '</span><span class="what">' + esc(r.what) + '</span><span class="how">' + esc(r.how) + '</span></li>';
      }).join('');
    },
    steps: function (d) {
      return arr(d.steps).map(function (x, i) {
        return '<li><span class="n">' + (i + 1) + '</span><div><h3>' + esc(x.title) + '</h3><p>' + esc(x.description) + '</p></div></li>';
      }).join('');
    },
    meter: function (d, s, el) {
      var lo = Math.max(0, Math.min(100, +d.exec_low || 0)), hi = Math.max(lo, Math.min(100, +d.exec_high || lo));
      var l = el.querySelector('.lo'), h = el.querySelector('.hi'), bar = el.querySelector('.bar span');
      if (l) l.textContent = lo; if (h) h.textContent = hi;
      if (bar) { bar.style.left = lo + '%'; bar.style.width = Math.max(1, hi - lo) + '%'; }
      return null; // updated in place
    }
  };

  function apply(site, data) {
    if (site) {
      document.querySelectorAll('[data-cs]').forEach(function (el) { var v = get(site, el.getAttribute('data-cs')); if (v != null) el.textContent = v; });
      var j = link(site.join_url);
      if (j) document.querySelectorAll('[data-join]').forEach(function (a) { a.setAttribute('href', j); if (/^https?:/i.test(j)) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); } });
    }
    if (data) {
      document.querySelectorAll('[data-c]').forEach(function (el) { var v = get(data, el.getAttribute('data-c')); if (v != null) el.textContent = v; });
      document.querySelectorAll('[data-src]').forEach(function (el) {
        var u = img(get(data, el.getAttribute('data-src'))); if (u) el.setAttribute('src', u);
        var a = el.getAttribute('data-alt'); if (a && get(data, a) != null) el.setAttribute('alt', get(data, a));
      });
    }
    document.querySelectorAll('[data-list]').forEach(function (el) {
      var name = el.getAttribute('data-list'), fn = R[name];
      if (!fn) return;
      var src = name === 'anchors' ? site : data;
      if (!src) return;
      var html = fn(data || {}, site || {}, el);
      if (html != null) el.innerHTML = html;
    });
  }

  var wanted = [load('site').catch(function () { return null; })];
  if (FILES[page]) wanted.push(load(FILES[page]).catch(function () { return null; }));
  Promise.all(wanted).then(function (r) { try { apply(r[0], r[1] || null); } catch (e) { /* keep built content */ } done(); }, done);
})();
