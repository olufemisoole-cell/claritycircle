// Join The Clarity Circle: a 3-section application that saves to the Google Sheet.
(function () {
  var form = document.getElementById('joinForm');
  if (!form) return;
  var URL = window.REFLECTION_LAB_ENDPOINT || '';
  var pages = form.querySelectorAll('[data-jpage]'), cur = 1, N = pages.length;
  var next = document.getElementById('joinNext'), back = document.getElementById('joinBack'), submit = document.getElementById('joinSubmit');
  var err = document.getElementById('joinErr'), bar = form.querySelector('.jbar span'), card = document.getElementById('joinCard');
  var KEY = 'clarity-join-draft';

  function show(n) {
    cur = n;
    [].forEach.call(pages, function (p) { p.hidden = +p.dataset.jpage !== n; });
    back.hidden = n === 1; next.hidden = n === N; submit.hidden = n !== N;
    bar.style.width = Math.round(n / N * 100) + '%';
    document.querySelectorAll('[data-jstep-dot]').forEach(function (d) { var k = +d.dataset.jstepDot; d.classList.toggle('on', k === n); d.classList.toggle('done', k < n); });
    err.hidden = true;
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bad(msg, el) { err.textContent = msg; err.hidden = false; if (el) { el.classList.add('bad'); if (el.focus) el.focus(); } return false; }

  function check(n) {
    var page = form.querySelector('[data-jpage="' + n + '"]');
    [].forEach.call(page.querySelectorAll('.bad'), function (x) { x.classList.remove('bad'); });
    var fields = page.querySelectorAll('input[required], textarea[required]'), seen = {};
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (f.type === 'radio') {
        if (seen[f.name]) continue; seen[f.name] = 1;
        var picked = page.querySelector('input[name="' + CSS.escape(f.name) + '"]:checked');
        if (!picked) return bad('Please choose an answer for: ' + f.name, f.closest('fieldset'));
        if (picked.value === '__other') {
          var o = page.querySelector('[data-other-for="' + CSS.escape(f.name) + '"]');
          if (!o.value.trim()) return bad('Please tell us where you heard about us.', o);
        }
        continue;
      }
      var v = f.value.trim();
      if (!v) return bad('Please fill in: ' + f.name.replace(/\s*\(.*\)$/, ''), f);
      if (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return bad('Please enter a valid email address.', f);
      if (f.type === 'tel' && v.replace(/\D/g, '').length < 7) return bad('Please include your WhatsApp number with country code (e.g., +234 or +212).', f);
    }
    return true;
  }

  function data() {
    var body = new URLSearchParams();
    body.append('action', 'join');
    body.append('Submitted at', new Date().toISOString());
    [].forEach.call(form.elements, function (el) {
      if (!el.name || el.name === 'hp_ccx') return;
      if (el.type === 'radio') {
        if (!el.checked) return;
        var val = el.value === '__other' ? 'Other: ' + (form.querySelector('[data-other-for="' + CSS.escape(el.name) + '"]').value.trim()) : el.value;
        body.append(el.name, val); return;
      }
      body.append(el.name, el.value.trim());
    });
    body.append('company', form.elements.namedItem('hp_ccx').value);
    return body;
  }

  // keep a draft on this device in case the page is closed
  function save() { try { var o = {}; [].forEach.call(form.elements, function (el) { if (!el.name || el.name === 'hp_ccx') return; if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value; });
    form.querySelectorAll('[data-other-for]').forEach(function (t) { o['__other:' + t.dataset.otherFor] = t.value; }); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function restore() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); [].forEach.call(form.elements, function (el) { if (!el.name || !(el.name in o)) return; if (el.type === 'radio') el.checked = el.value === o[el.name]; else el.value = o[el.name]; });
    form.querySelectorAll('[data-other-for]').forEach(function (t) { var v = o['__other:' + t.dataset.otherFor]; if (v) t.value = v; }); toggleOther(); } catch (e) {} }
  function toggleOther() { form.querySelectorAll('[data-other-for]').forEach(function (t) { var p = form.querySelector('input[name="' + CSS.escape(t.dataset.otherFor) + '"]:checked'); t.hidden = !(p && p.value === '__other'); }); }

  form.addEventListener('input', function (e) { if (e.target.classList) e.target.classList.remove('bad'); save(); });
  form.addEventListener('change', function (e) { var fs = e.target.closest && e.target.closest('fieldset'); if (fs) fs.classList.remove('bad'); toggleOther(); save();
    var t = form.querySelector('[data-other-for]'); if (e.target.value === '__other' && t) t.focus(); });
  next.addEventListener('click', function () { if (check(cur)) show(cur + 1); });
  back.addEventListener('click', function () { show(cur - 1); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    for (var n = 1; n <= N; n++) { if (!check(n)) { if (n !== cur) { show(n); check(n); } return; } }
    if (!/^https:\/\/script\.google\.com\//.test(URL)) return bad('Applications aren’t connected yet. Please try again soon.');
    var was = submit.innerHTML; submit.disabled = true; submit.textContent = 'Sending…'; err.hidden = true;
    fetch(URL, { method: 'POST', body: data() }).then(function (r) { return r.json(); }).then(function (d) {
      submit.disabled = false; submit.innerHTML = was;
      if (!d || !d.ok) return bad(((d && d.error) || 'Your application didn’t go through. Please try again.') + (d && d.detail ? ' (Details: ' + d.detail + ')' : ''));
      var first = (form.elements.namedItem('Full Name').value.trim().split(' ')[0]) || 'builder';
      document.getElementById('joinName').textContent = first;
      if (d.whatsapp) { var w = document.getElementById('joinWa'); w.href = d.whatsapp; w.hidden = false; }
      try { localStorage.removeItem(KEY); } catch (x) {}
      form.hidden = true; document.getElementById('joinDone').hidden = false;
      document.querySelectorAll('[data-jstep-dot]').forEach(function (d2) { d2.classList.remove('on'); d2.classList.add('done'); });
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function () {
      submit.disabled = false; submit.innerHTML = was;
      bad('We couldn’t reach our system. Check your connection and try again. Your answers are saved on this device.');
    });
  });

  restore();
})();
