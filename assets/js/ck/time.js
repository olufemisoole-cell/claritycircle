// Constant K — week maths in West Africa Time (Africa/Lagos, UTC+1, no daylight saving).
(function () {
  'use strict';
  var HOUR = 3600e3, DAY = 864e5, WAT = HOUR;
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function utcMidnight(ws) { var p = ws.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  var T = {
    now: function () { return Date.now(); },
    // Monday (YYYY-MM-DD) of the WAT week containing `ms`
    weekStart: function (ms) {
      var t = new Date((ms == null ? Date.now() : ms) + WAT);
      var dow = (t.getUTCDay() + 6) % 7; // Mon=0
      return iso(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - dow));
    },
    addWeeks: function (ws, n) { return iso(utcMidnight(ws) + n * 7 * DAY); },
    // Sunday 23:59:59 WAT before the week, and Friday 23:59:59 WAT of the week
    planDeadline: function (ws) { return utcMidnight(ws) - WAT - 1000; },
    submitDeadline: function (ws) { return utcMidnight(ws) + 5 * DAY - WAT - 1000; },
    monthStart: function (ms, add) {
      var t = new Date((ms == null ? Date.now() : ms) + WAT);
      return iso(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + (add || 0), 1));
    },
    monthLabel: function (m) {
      return new Date(utcMidnight(m)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    },
    weekLabel: function (ws) {
      var a = new Date(utcMidnight(ws)), b = new Date(utcMidnight(ws) + 4 * DAY);
      var o = { day: 'numeric', month: 'short', timeZone: 'UTC' };
      return a.toLocaleDateString('en-GB', o) + ' – ' + b.toLocaleDateString('en-GB', o);
    },
    left: function (deadline) {
      var ms = deadline - Date.now();
      if (ms <= 0) return null;
      var d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / HOUR), m = Math.floor((ms % HOUR) / 60000);
      return d > 0 ? d + 'd ' + h + 'h left' : h > 0 ? h + 'h ' + m + 'm left' : m + 'm left';
    },
    stamp: function (isoStr) {
      if (!isoStr) return '';
      return new Date(isoStr).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) + ' WAT';
    }
  };

  // Streaks: a week counts when planned on time + submitted on time + 3 stars or more.
  // Recent weeks that are still open or awaiting a score don't break the chain.
  T.weekResult = function (r) {
    if (!r) return 'missed';
    var planned = r.planned_on_time === true, onTime = r.submitted_on_time === true;
    if (planned && onTime && r.score != null) return r.score >= 3 ? 'pass' : 'fail';
    if (planned && onTime && r.score == null) return 'pending';
    return 'missed';
  };
  T.streaks = function (rows) {
    var by = {}; (rows || []).forEach(function (r) { by[r.week_start] = r; });
    var cur = T.weekStart(), current = 0, head = true, w = cur;
    for (var i = 0; i < 104; i++, w = T.addWeeks(w, -1)) {
      var r = by[w], res = T.weekResult(r);
      var open = (w === cur && Date.now() <= T.submitDeadline(w));
      if (res === 'pass') { current++; head = false; }
      else if (head && (res === 'pending' || open)) { continue; }
      else break;
    }
    var keys = Object.keys(by).sort(), best = 0, run = 0, prev = null;
    keys.forEach(function (k) {
      var pass = T.weekResult(by[k]) === 'pass';
      if (pass && prev && T.addWeeks(prev, 1) === k) run++; else run = pass ? 1 : 0;
      if (!pass) run = 0;
      prev = pass ? k : null;
      if (run > best) best = run;
    });
    return { current: current, best: Math.max(best, current) };
  };
  T.lastWeeks = function (rows, n) {
    var by = {}; (rows || []).forEach(function (r) { by[r.week_start] = r; });
    var cur = T.weekStart(), out = [];
    for (var i = n - 1; i >= 0; i--) {
      var w = T.addWeeks(cur, -i), r = by[w], res = T.weekResult(r);
      if (w === cur && res !== 'pass' && Date.now() <= T.submitDeadline(w)) res = 'open';
      out.push({ week_start: w, result: res, row: r || null });
    }
    return out;
  };
  window.CKTime = T;
})();
