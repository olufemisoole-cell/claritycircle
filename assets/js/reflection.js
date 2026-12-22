// The Reflection Lab — autosave, live wheel, step tracker, submit to Google Sheet.
(function () {
  'use strict';
  var form = document.getElementById('labForm');
  if (!form) return;
  var KEY = 'clarity-reflection-lab-2026';
  var AREAS = window.CLARITY_AREAS || [];
  var SHORT = ['Work', 'Business', 'Money', 'Health', 'Relationships', 'Learning', 'Visibility', 'Inner life'];
  var saveNote = document.getElementById('saveNote');
  var msg = document.getElementById('formMsg');
  var btn = document.getElementById('submitBtn');

  // ---------- storage (may be unavailable: private mode, blocked storage) ----------
  function store(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }

  function pairs() {
    var out = [];
    new FormData(form).forEach(function (v, k) { if (k !== 'hp_ccx') out.push([k, String(v)]); });
    return out;
  }
  function restore() {
    var saved = load();
    if (!saved || !saved.length) return;
    saved.forEach(function (p) {
      var els = form.elements.namedItem(p[0]);
      if (!els) return;
      var list = (els.length !== undefined && !els.tagName) ? Array.prototype.slice.call(els) : [els];
      list.forEach(function (el) {
        if (el.type === 'radio' || el.type === 'checkbox') { if (el.value === p[1]) el.checked = true; }
        else el.value = p[1];
      });
    });
    if (saveNote) saveNote.textContent = 'Draft restored on this device';
  }
  var t, submitted = false;
  function scheduleSave() {
    if (submitted) return;
    clearTimeout(t);
    t = setTimeout(function () {
      var ok = store(pairs());
      if (saveNote) {
        var d = new Date();
        saveNote.textContent = ok ? 'Saved on this device · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
                                  : 'Autosave unavailable in this browser';
      }
    }, 400);
  }

  // ---------- wheel ----------
  var svg = document.getElementById('wheel');
  var NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, text) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function scores() {
    return AREAS.map(function (a) {
      var c = form.querySelector('input[name="Score: ' + a + '"]:checked');
      return c ? Number(c.value) : 0;
    });
  }
  function drawWheel() {
    if (!svg) return;
    var s = scores(), cx = 180, cy = 180, R = 118, n = AREAS.length;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    function pt(i, r) { var ang = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)]; }
    [2, 4, 6, 8, 10].forEach(function (v) {
      svg.appendChild(el('circle', { cx: cx, cy: cy, r: R * v / 10, fill: 'none', stroke: '#111', 'stroke-opacity': v === 10 ? .25 : .08 }));
    });
    for (var i = 0; i < n; i++) {
      var e = pt(i, R);
      svg.appendChild(el('line', { x1: cx, y1: cy, x2: e[0], y2: e[1], stroke: '#111', 'stroke-opacity': .08 }));
      var l = pt(i, R + 26);
      svg.appendChild(el('text', { x: l[0], y: l[1] + 4, 'text-anchor': Math.abs(l[0] - cx) < 4 ? 'middle' : (l[0] > cx ? 'start' : 'end'),
        'font-size': 11.5, 'font-family': 'Poppins, sans-serif', 'font-weight': 500, fill: '#111' }, SHORT[i] || AREAS[i]));
    }
    var any = s.some(function (v) { return v > 0; });
    if (any) {
      var d = s.map(function (v, i) { var p = pt(i, R * v / 10); return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + 'Z';
      svg.appendChild(el('path', { d: d, fill: '#FF6801', 'fill-opacity': .22, stroke: '#FF6801', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
      s.forEach(function (v, i) { if (v) { var p = pt(i, R * v / 10); svg.appendChild(el('circle', { cx: p[0], cy: p[1], r: 4, fill: '#FF6801', stroke: '#fff', 'stroke-width': 2 })); } });
    }
    svg.appendChild(el('circle', { cx: cx, cy: cy, r: 3.5, fill: '#111' }));
    // outputs + lowest
    s.forEach(function (v, i) { var o = form.querySelector('[data-out="' + i + '"]'); if (o) o.textContent = v ? v : '–'; });
    var low = document.getElementById('lowest');
    var answered = s.map(function (v, i) { return { v: v, i: i }; }).filter(function (x) { return x.v > 0; });
    if (low) {
      if (answered.length >= 2) {
        answered.sort(function (a, b) { return a.v - b.v; });
        low.textContent = 'Your two lowest: ' + AREAS[answered[0].i] + ' (' + answered[0].v + ') and ' + AREAS[answered[1].i] + ' (' + answered[1].v + '). Bring them to Part 5.';
      } else low.textContent = 'Your two lowest areas will show here. You’ll come back to them in Part 5.';
    }
  }

  // ---------- step tracker ----------
  var links = document.querySelectorAll('.steps a');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('.part').forEach(function (p) { io.observe(p); });
  }

  // ---------- submit ----------
  function say(text, err) { msg.textContent = text; msg.className = 'form-msg' + (err ? ' err' : ''); }
  function firstInvalid() {
    var req = ['Name', 'Email'];
    for (var i = 0; i < req.length; i++) { var f = form.elements.namedItem(req[i]); if (f && !f.checkValidity()) return f; }
    if (!form.querySelector('input[name="Member"]:checked')) return form.querySelector('input[name="Member"]');
    var c = form.elements.namedItem('Consent'); if (c && !c.checked) return c;
    return null;
  }
  function buildSummary(list) {
    var box = document.getElementById('summary');
    while (box.firstChild) box.removeChild(box.firstChild);
    var groups = [
      ['Your details', function (k) { return ['Name', 'Email', 'Phone / WhatsApp', 'Member'].indexOf(k) > -1; }],
      ['Part 1 · The Snapshot', function (k) { return /^Score: |^Why: |^Execution/.test(k); }],
      ['Part 2 · Peaks & Valleys', function (k) { return /^(Gave me|Drained my) energy$/.test(k); }],
      ['Part 3 · The Four Honest Questions', function (k) { return /\?$/.test(k); }],
      ['Part 4 · Lessons', function (k) { return /^Lesson |^2026 word/.test(k); }],
      ['Part 5 · The 2027 Commitment', function (k) { return /^(Keep|Stop|Start) doing|^My |^Why it matters|^Check-in|^First action/.test(k); }]
    ];
    groups.forEach(function (g) {
      var rows = list.filter(function (p) { return g[1](p[0]) && p[1].trim(); });
      if (!rows.length) return;
      var h = document.createElement('h3'); h.textContent = g[0]; box.appendChild(h);
      var dl = document.createElement('dl');
      rows.forEach(function (p) {
        var dt = document.createElement('dt'); dt.textContent = p[0];
        var dd = document.createElement('dd'); dd.textContent = p[1];
        dl.appendChild(dt); dl.appendChild(dd);
      });
      box.appendChild(dl);
    });
  }
  function finish(list) {
    var get = function (k) { var p = list.filter(function (x) { return x[0] === k; })[0]; return p ? p[1] : ''; };
    document.getElementById('doneName').textContent = (get('Name').split(' ')[0] || 'builder');
    document.getElementById('doneWord').textContent = get('My word for 2027') || '—';
    buildSummary(list);
    document.querySelector('.lab').style.display = 'none';
    document.querySelector('.steps').style.display = 'none';
    document.querySelector('.lab-hero').style.display = 'none';
    var done = document.getElementById('done');
    done.classList.add('show');
    window.scrollTo(0, 0);
    done.focus({ preventScroll: true });
    submitted = true; clearTimeout(t);
    clear();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = firstInvalid();
    if (bad) {
      say('Please fill in your name, a valid email, whether you’re a member, and tick the consent box.', true);
      if (bad.reportValidity) bad.reportValidity();
      bad.focus();
      return;
    }
    var list = pairs();
    if (form.elements.namedItem('hp_ccx').value) { finish(list); return; } // bot trap (hidden from people and autofill)
    var url = window.REFLECTION_LAB_ENDPOINT || '';
    if (!/^https:\/\/script\.google\.com\//.test(url)) {
      say('This form isn’t connected to the Google Sheet yet. Your answers are saved on this device.', true);
      return;
    }
    var body = new URLSearchParams();
    body.append('Submitted at', new Date().toISOString());
    list.forEach(function (p) { body.append(p[0], p[1]); });
    btn.disabled = true; say('Sending…');
    var failed = function () { say('Your answers didn’t reach our Sheet. Please try again in a minute. They’re still saved on this device.', true); };
    // Read the Sheet's reply so we only say "sent" when the row was really saved.
    fetch(url, { method: 'POST', body: body })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.ok) finish(list); else failed(); })
      .catch(function () {
        // Some browsers block reading the reply; send once more without reading it.
        return fetch(url, { method: 'POST', mode: 'no-cors', body: body }).then(function () { finish(list); })
          .catch(function () { say('Couldn’t send just now. Check your connection and try again. Your answers are still saved on this device.', true); });
      })
      .then(function () { btn.disabled = false; });
  });

  document.getElementById('printBtn').addEventListener('click', function () { window.print(); });
  form.addEventListener('input', scheduleSave);
  form.addEventListener('change', function (e) { scheduleSave(); if (/^Score: /.test(e.target.name)) drawWheel(); });

  restore();
  drawWheel();
})();
