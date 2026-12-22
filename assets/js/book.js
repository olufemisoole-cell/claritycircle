// Book a Clarity Call — reads open times from the Google script and books one.
(function () {
  var root = document.getElementById('booking');
  if (!root) return;
  var URL = window.REFLECTION_LAB_ENDPOINT || '';
  var $ = function (s) { return root.querySelector(s); };
  var steps = { pick: $('[data-bk="pick"]'), form: $('[data-bk="form"]'), done: $('[data-bk="done"]') };
  var slotsBox = $('[data-bk-slots]'), form = steps.form, err = $('[data-bk-err]'), chosen = null;
  var tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || '';
  var gmtLike = /^(Etc\/)?(GMT|UTC|UCT|Zulu|Greenwich|Universal)$|^Europe\/(London|Dublin|Lisbon)$|^Africa\/(Abidjan|Accra|Dakar|Casablanca)$/.test(tz);

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(iso, opts, zone) { return new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: zone }, opts)).format(new Date(iso)); }
  function gmtTime(iso) { return fmt(iso, { hour: 'numeric', minute: '2-digit', hour12: true }, 'UTC').replace(' ', '').toLowerCase() + ' GMT'; }
  function dayLabel(iso) { return fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' }, 'UTC'); }
  function localTime(iso) { return fmt(iso, { weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?(am|pm)$/i, function (m) { return m.trim().toLowerCase(); }); }
  function localNote(iso) { return gmtLike ? '' : 'That’s ' + localTime(iso) + ' your time.'; }
  function show(k) { Object.keys(steps).forEach(function (s) { steps[s].hidden = s !== k; }); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  var tzEl = $('[data-bk-tz]');
  if (tzEl && !gmtLike) tzEl.textContent = 'Times are shown in GMT, with your local time underneath.';

  function load() {
    if (!/^https:\/\/script\.google\.com\//.test(URL)) { slotsBox.innerHTML = '<p class="muted">Booking isn’t connected yet. Please check back soon.</p>'; return; }
    slotsBox.innerHTML = '<p class="muted">Loading available times…</p>';
    fetch(URL + '?action=slots&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) throw new Error(d.error || 'error');
      render(d.slots || []);
    }).catch(function () {
      slotsBox.innerHTML = '<p class="muted">We couldn’t load the times just now.</p><button class="btn ghost sm" type="button" data-bk-retry>Try again</button>';
    });
  }

  function render(slots) {
    var open = slots.filter(function (s) { return !s.taken; });   // booked times are hidden completely
    if (!open.length) { slotsBox.innerHTML = '<p class="muted">Every upcoming call is booked. New weekends open automatically each week, so please check back soon.</p>'; return; }
    var byDay = {}, order = [];
    open.forEach(function (s) { var k = s.start.slice(0, 10); if (!byDay[k]) { byDay[k] = []; order.push(k); } byDay[k].push(s); });
    slotsBox.innerHTML = order.map(function (k) {
        var list = byDay[k];
        return '<div class="bk-day"><h3>' + esc(dayLabel(list[0].start)) + '</h3><div class="bk-times">' + list.map(function (s) {
          return '<button type="button" class="bk-time" data-slot="' + esc(s.start) + '"><b>' + esc(gmtTime(s.start)) + '</b>' +
            (gmtLike ? '<span>30 min</span>' : '<span>' + esc(localTime(s.start)) + ' your time</span>') + '</button>';
        }).join('') + '</div></div>';
      }).join('') +
      '<p class="bk-rolling">Showing the next four weekends. New dates open automatically every week, all year round.</p>';
  }

  function pick(iso) {
    chosen = iso;
    $('[data-bk-chosen]').textContent = dayLabel(iso) + ', ' + gmtTime(iso);
    $('[data-bk-chosen-local]').textContent = localNote(iso);
    err.hidden = true;
    show('form');
    var n = form.elements.name; if (n && !n.value) setTimeout(function () { n.focus(); }, 300);
  }

  function bad(msg, el) {
    err.textContent = msg; err.hidden = false;
    if (el) { el.classList.add('bad'); el.focus(); }
  }

  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-slot]'); if (t && !t.disabled) { pick(t.dataset.slot); return; }
    if (e.target.closest('[data-bk-back]')) { show('pick'); return; }
    if (e.target.closest('[data-bk-retry]')) { load(); }
  });
  form.addEventListener('input', function (e) { if (e.target.classList) e.target.classList.remove('bad'); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form.elements, v = function (n) { return (f[n] && f[n].value || '').trim(); };
    [].forEach.call(form.querySelectorAll('.bad'), function (x) { x.classList.remove('bad'); });
    if (!v('name')) return bad('Please add your full name.', f.name);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) return bad('Please add a valid email address.', f.email);
    if (v('phone').replace(/\D/g, '').length < 7) return bad('Please add your phone / WhatsApp number with country code.', f.phone);
    if (!v('topic')) return bad('Tell us briefly what you want clarity on.', f.topic);

    var btn = $('[data-bk-submit]'); btn.disabled = true; var was = btn.innerHTML; btn.textContent = 'Booking…'; err.hidden = true;
    var body = new URLSearchParams();
    body.append('action', 'book'); body.append('slot', chosen);
    ['name', 'email', 'phone', 'topic'].forEach(function (k) { body.append(k, v(k)); });
    body.append('company', v('hp_ccx'));   // hidden spam trap
    var m = form.querySelector('input[name=member]:checked'); body.append('member', m ? m.value : '');

    fetch(URL, { method: 'POST', body: body }).then(function (r) { return r.json(); }).then(function (d) {
      btn.disabled = false; btn.innerHTML = was;
      if (!d.ok) {
        if (d.code === 'slot') { show('pick'); load(); setTimeout(function () { alertBox(d.error); }, 400); return; }
        return bad((d.error || 'Something went wrong. Please try again.') + (d.detail ? ' (Details: ' + d.detail + ')' : ''));
      }
      $('[data-bk-done-when]').textContent = dayLabel(chosen) + ', ' + gmtTime(chosen);
      $('[data-bk-done-local]').textContent = localNote(chosen);
      form.reset(); show('done');
    }).catch(function () {
      btn.disabled = false; btn.innerHTML = was;
      bad('We couldn’t reach the booking system. Check your connection and try again.');
    });
  });

  function alertBox(msg) {
    var p = document.createElement('p'); p.className = 'form-err'; p.setAttribute('role', 'alert'); p.textContent = msg;
    slotsBox.parentNode.insertBefore(p, slotsBox); setTimeout(function () { p.remove(); }, 8000);
  }

  load();
})();
