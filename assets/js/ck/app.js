// Constant K — the members' app (login, weekly rhythm, partners, admin scoring).
(function () {
  'use strict';
  var T = window.CKTime;
  var cfg = window.CONSTANT_K_CONFIG || {};
  var live = !!(cfg.url && cfg.anonKey && !/PASTE_/.test(cfg.url + cfg.anonKey) && window.supabase && window.CKReal);
  var api = live ? window.CKReal(cfg) : window.CKDemo();
  var root = document.getElementById('app');
  var S = fresh();
  function fresh() { return { session: null, me: null, plans: [], partner: null, nudges: [], targets: {}, month: T.monthStart(), admin: null, reviewWs: null, flash: null }; }

  // ───────── helpers ─────────
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeLink(u) { return /^https:\/\//i.test(u || '') ? u : (/^http:\/\//i.test(u || '') ? u : null); }
  function stars(n) { var s = ''; for (var i = 1; i <= 5; i++) s += '<span class="' + (n && i <= n ? 'on' : '') + '">★</span>'; return '<span class="stars" aria-label="' + (n ? n + ' out of 5 stars' : 'Not scored yet') + '">' + s + '</span>'; }
  function chip(text, kind) { return '<span class="chip ' + (kind || '') + '">' + esc(text) + '</span>'; }
  function first(name) { return esc(String(name || '').split(' ')[0] || 'builder'); }
  function plan(ws) { return S.plans.filter(function (p) { return p.week_start === ws; })[0] || null; }
  function doneCount(p) { return p.tasks.filter(function (t) { return t.done; }).length; }
  function flash(msg, kind) { S.flash = { msg: msg, kind: kind || 'ok' }; }
  function route() { var h = (location.hash || '').replace('#', ''); return /access_token=|error=|type=recovery/.test(h) ? '' : h; }
  function go(r) { if (route() === r) render(); else location.hash = r; }
  async function run(fn, okMsg) {
    try { await fn(); if (okMsg) flash(okMsg); }
    catch (e) { flash(api.friendly(e), 'err'); }
    render();
  }
  function confirm2(btn) { // two-step confirm on buttons with data-confirm
    if (btn.dataset.armed) return true;
    btn.dataset.armed = '1'; var was = btn.innerHTML; btn.innerHTML = esc(btn.dataset.confirm); btn.classList.add('armed');
    setTimeout(function () { if (btn.isConnected) { delete btn.dataset.armed; btn.innerHTML = was; btn.classList.remove('armed'); } }, 4000);
    return false;
  }

  // ───────── data ─────────
  async function load() {
    S.me = await api.me();
    if (S.me.status !== 'approved') return;
    var r = await Promise.all([api.myPlans(), api.partner(S.me), api.nudges()]);
    S.plans = r[0] || []; S.partner = r[1]; S.nudges = r[2] || [];
  }
  async function loadTargets(m) { S.targets[m] = await api.listTargets(m); }
  async function loadAdmin() {
    var since = T.addWeeks(T.weekStart(), -26);
    var r = await Promise.all([api.profiles(), api.plansSince(since)]);
    S.admin = { profiles: r[0], plans: r[1] };
  }
  async function boot() {
    try {
      S.session = await api.session();
      if (S.session && api.fromReset && api.fromReset()) { location.hash = 'reset'; }
      else if (S.session) await load();
      if (!S.session && api.linkError) { S.flash = { msg: api.linkError, kind: 'err' }; location.hash = 'forgot'; }
    } catch (e) { S.flash = { msg: api.friendly(e), kind: 'err' }; }
    render();
  }

  // ───────── frame ─────────
  function demoBar() {
    if (!api.isDemo) return '';
    return '<div class="demo-bar"><div class="wrap"><span><b>Demo mode</b> · sample people and data, nothing is saved. Connect Supabase to go live.</span>' +
      '<span class="demo-as">View as: <button data-act="demo-as" data-id="u-ada">Member</button><button data-act="demo-as" data-id="u-admin">Admin</button>' +
      '<button data-act="demo-as" data-id="u-chidi">Pending</button></span></div></div>';
  }
  function flashHtml() {
    if (!S.flash) return ''; var f = S.flash; S.flash = null;
    return '<p class="flash ' + f.kind + '" role="status">' + esc(f.msg) + '</p>';
  }
  function render() {
    var r = route(), html;
    if (!S.session) html = authView(r);
    else if (r === 'reset') html = resetView();
    else if (!S.me) html = '<div class="wrap ck-pad">' + flashHtml() + '</div>';
    else if (S.me.status !== 'approved') html = pendingView();
    else html = appView(r);
    root.innerHTML = demoBar() + html;
    afterRender(r);
  }

  // ───────── auth screens ─────────
  var EYE = '<svg class="on" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' +
    '<svg class="off" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  function req(t) { return '<span>' + t + ' <b class="req" aria-hidden="true">*</b></span>'; }
  function pwField(name, attrs) {
    return '<span class="pw"><input name="' + name + '" type="password" ' + attrs + '>' +
      '<button type="button" class="eye" data-act="toggle-pw" aria-label="Show password" aria-pressed="false">' + EYE + '</button></span>';
  }
  var PHONE_ATTRS = 'name="phone" type="tel" required autocomplete="tel" inputmode="tel" title="Include your country code, e.g. +234 803 000 0000"';
  function phoneOk(x) { return (x.replace(/\D/g, '').length >= 7); }
  function authShell(title, sub, body) {
    return '<section class="auth"><img class="rings" src="assets/img/rings-orange.svg" alt=""><div class="wrap"><div class="auth-card">' +
      '<p class="eyebrow">Constant K · The Clarity Circle</p><h1>' + title + '</h1><p class="sub">' + sub + '</p>' + flashHtml() + body +
      '</div></div></section>';
  }
  function authView(r) {
    if (r === 'signup') return authShell('Create your account', 'Join Constant K and start planning your weeks straight away.',
      '<form data-form="signup" class="stack" novalidate>' +
      '<p class="req-note"><b class="req">*</b> Required</p>' +
      '<label>' + req('Full name') + '<input name="full_name" required autocomplete="name" placeholder="First and last name"></label>' +
      '<label>' + req('Email') + '<input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></label>' +
      '<label>' + req('Phone / WhatsApp') + '<input ' + PHONE_ATTRS + ' placeholder="+234 803 000 0000"></label>' +
      '<label>' + req('Password') + pwField('password', 'minlength="8" required autocomplete="new-password" placeholder="At least 8 characters"') + '</label>' +
      '<button class="btn" type="submit">Create account</button></form>' +
      '<p class="alt">Already a member? <a href="#login">Log in</a></p>');
    if (r === 'forgot') return authShell('Reset your password', 'Enter your email and we’ll send you a reset link.',
      '<form data-form="forgot" class="stack"><label>Email<input name="email" type="email" required autocomplete="email"></label>' +
      '<button class="btn" type="submit">Send reset link</button></form><p class="alt"><a href="#login">Back to log in</a></p>');
    return authShell('Log in', 'Plan your week, tick it off by Friday, keep the streak alive.',
      '<form data-form="login" class="stack">' +
      '<label>Email<input name="email" type="email" required autocomplete="email"' + (api.isDemo ? ' value="ada@example.com"' : '') + '></label>' +
      '<label><span>Password</span>' + pwField('password', 'required autocomplete="current-password"' + (api.isDemo ? ' value="demo-password"' : '')) + '</label>' +
      '<button class="btn" type="submit">Log in</button></form>' +
      '<p class="alt"><a href="#forgot">Forgot password?</a> · New here? <a href="#signup">Create an account</a></p>' +
      (api.isDemo ? '<p class="hint">Demo: any password works. Try ada@example.com (member) or olufemi@example.com (admin).</p>' : ''));
  }
  function resetView() {
    return authShell('Choose a new password', 'Set a new password for your Constant K account.',
      '<form data-form="reset" class="stack"><label>New password' + pwField('password', 'minlength="8" required autocomplete="new-password" placeholder="At least 8 characters"') + '</label>' +
      '<button class="btn" type="submit">Save new password</button></form>');
  }
  function pendingView() {
    var rej = S.me.status === 'rejected';
    return authShell(rej ? 'Access paused' : 'Thanks, ' + first(S.me.full_name) + '.',
      rej ? 'Your Constant K access is paused. If you think this is a mistake, message The Clarity Circle team.'
          : 'Your request is with The Clarity Circle team. Once you’re approved, log in again to start planning your weeks.',
      '<div class="pending-meta">' + chip(rej ? 'Paused' : 'Waiting for approval', rej ? 'bad' : 'wait') + '<span>' + esc(S.me.email) + '</span></div>' +
      '<button class="btn ghost" data-act="signout">Log out</button>');
  }

  // ───────── app frame ─────────
  function appView(r) {
    var isAdmin = S.me.role === 'admin', mode = 'member';
    if (isAdmin) { try { mode = localStorage.getItem('ck-mode') || 'admin'; } catch (e) { mode = 'admin'; } }
    var admin = isAdmin && mode === 'admin';
    var unseen = S.nudges.filter(function (n) { return n.to_id === S.me.id && !n.seen_at; }).length;
    var tabs = [['week', 'This week'], ['plan', 'Plan next week'], ['targets', 'Monthly targets'], ['partner', 'Partner' + (unseen ? ' <i class="badge">' + unseen + '</i>' : '')], ['history', 'History']];
    if (admin) tabs.push(['admin-score', 'Scoring'], ['admin-members', 'Members']);
    tabs.push(['account', 'Account']);
    var ids = tabs.map(function (t) { return t[0]; });
    if (ids.indexOf(r) < 0) r = 'week';
    var st = T.streaks(S.plans), dots = T.lastWeeks(S.plans, 12);
    var dotHtml = dots.map(function (d) {
      var lbl = { pass: 'Passed', fail: 'Below 3 stars', missed: 'Missed', pending: 'Awaiting score', open: 'This week, in progress' }[d.result];
      return '<i class="dot ' + d.result + '" title="' + esc(T.weekLabel(d.week_start) + ': ' + lbl) + '"></i>';
    }).join('');
    var body = { week: weekView, plan: planView, targets: targetsView, partner: partnerView, history: historyView,
      'admin-score': adminScoreView, 'admin-members': adminMembersView, account: accountView }[r]();
    return '<section class="ck-top"><div class="wrap">' +
      '<div class="hello"><div><p class="eyebrow">Constant K' + (isAdmin ? (admin ? ' · Admin view' : ' · Member view') : '') + '</p><h1>Hi, ' + first(S.me.full_name) + '.</h1>' +
      (isAdmin ? '<div class="modesw" role="group" aria-label="Switch view"><button data-act="mode" data-m="member"' + (admin ? '' : ' aria-pressed="true"') + '>Member view</button><button data-act="mode" data-m="admin"' + (admin ? ' aria-pressed="true"' : '') + '>Admin view</button></div>' : '') + '</div>' +
      '<div class="streak" aria-label="Current streak ' + st.current + ' weeks, best ' + st.best + '">' +
      '<div class="sn"><span class="num">' + st.current + '</span><span class="lbl">week streak<br><b>Best ' + st.best + '</b></span></div>' +
      '<div class="dots" aria-hidden="true">' + dotHtml + '</div>' +
      '<p class="key"><span><i class="dot pass"></i>Passed</span><span><i class="dot pending"></i>Awaiting score</span><span><i class="dot open"></i>In progress</span><span><i class="dot missed"></i>Missed</span></p></div></div>' +
      '<nav class="tabs" aria-label="Constant K sections">' + tabs.map(function (t) {
        return '<a href="#' + t[0] + '"' + (t[0] === r ? ' aria-current="page"' : '') + '>' + t[1] + '</a>'; }).join('') + '</nav>' +
      '</div></section><section class="ck-body"><div class="wrap">' + flashHtml() + body + '</div></section>';
  }

  // ───────── task editor (unlocked plans) ─────────
  function editor(ws, p, late) {
    var tasks = p ? p.tasks : [];
    if (!tasks.length) tasks = [{ text: '' }, { text: '' }, { text: '' }];
    return '<form data-form="plan" data-ws="' + ws + '" data-id="' + (p ? p.id : '') + '" class="editor">' +
      '<ol class="task-edit">' + tasks.map(function (t) {
        return '<li><input name="task" maxlength="200" value="' + esc(t.text) + '" placeholder="A task you’ll finish this week" aria-label="Task">' +
          '<button type="button" class="x" data-act="rm-task" aria-label="Remove task">×</button></li>'; }).join('') + '</ol>' +
      '<button type="button" class="link" data-act="add-task">+ Add a task</button>' +
      '<div class="row-btns"><button class="btn ghost" type="submit">Save draft</button>' +
      '<button class="btn" type="button" data-act="lock" data-confirm="Tap again to lock. Tasks can’t change after.">Lock my plan</button></div>' +
      '<p class="hint">' + (late ? 'The planning deadline has passed, so this week won’t count toward your streak — but finishing it still matters.'
        : 'Lock by Sunday 11:59pm (WAT) for it to count. Once locked, tasks can be ticked but not changed.') + '</p></form>';
  }
  function deadlineChip(ms, label) {
    var l = T.left(ms); return l ? chip(label + ' · ' + l, 'time') : chip(label + ' · passed', 'bad');
  }
  function statusChips(p) {
    var c = '';
    if (p.locked_at) c += p.planned_on_time ? chip('Planned on time', 'good') : chip('Planned late', 'warn');
    if (p.submitted_at) c += p.submitted_on_time ? chip('Submitted on time', 'good') : chip('Submitted late', 'warn');
    return c;
  }
  function taskList(p, interactive) {
    return '<ul class="checks">' + p.tasks.map(function (t, i) {
      return '<li><label class="' + (t.done ? 'done' : '') + '"><input type="checkbox"' + (t.done ? ' checked' : '') + (interactive ? ' data-chg="tick" data-id="' + p.id + '" data-i="' + i + '"' : ' disabled') +
        '><span>' + esc(t.text) + '</span></label></li>'; }).join('') + '</ul>';
  }
  function progress(p) {
    var d = doneCount(p), n = p.tasks.length, pc = n ? Math.round(d / n * 100) : 0;
    return '<div class="prog"><div class="bar"><span style="width:' + pc + '%"></span></div><p><b>' + d + ' of ' + n + '</b> done · ' + pc + '%</p></div>';
  }
  function scoreBlock(p) {
    if (!p.submitted_at) return '';
    return '<div class="scorebox">' + (p.score ? stars(p.score) + (p.feedback ? '<p class="fb">“' + esc(p.feedback) + '”</p>' : '') : '<p class="muted">Your score appears the moment you submit.</p>') + '</div>';
  }

  // ───────── member views ─────────
  function weekView() {
    var ws = T.weekStart(), p = plan(ws);
    var head = '<div class="vhead"><div><p class="eyebrow">This week</p><h2>' + T.weekLabel(ws) + '</h2></div>' + deadlineChip(T.submitDeadline(ws), 'Submit by Fri 11:59pm') + '</div>';
    if (!p) return head + '<div class="callout"><p><b>You didn’t lock a plan for this week.</b> You can still add one now — it won’t count toward your streak, but the work still counts.</p></div>' + editor(ws, null, true);
    if (!p.locked_at) return head + '<div class="callout"><p><b>Your plan isn’t locked yet.</b> Lock it to start ticking things off.</p></div>' + editor(ws, p, Date.now() > T.planDeadline(ws));
    if (!p.submitted_at) {
      return head + '<div class="grid-2"><div class="card">' + '<div class="chips">' + statusChips(p) + '</div>' + progress(p) + taskList(p, true) + '</div>' +
        '<form class="card" data-form="proof" data-id="' + p.id + '"><h3>Proof &amp; notes</h3><p class="hint">What did you finish? Add a link to the work if you have one.</p>' +
        '<label>Notes<textarea name="proof_note" maxlength="2000" placeholder="e.g. Sent 3 proposals; 1 signed.">' + esc(p.proof_note) + '</textarea></label>' +
        '<label><span>Link <span class="opt">(optional)</span></span><input name="proof_link" type="url" placeholder="https://…" value="' + esc(p.proof_link) + '"></label>' +
        '<div class="row-btns"><button class="btn ghost" type="submit">Save notes</button>' +
        '<button class="btn" type="button" data-act="submit-week" data-id="' + p.id + '" data-confirm="Tap again to submit. You can’t edit after.">Submit my week</button></div></form></div>';
    }
    return head + '<div class="grid-2"><div class="card"><div class="chips">' + statusChips(p) + '</div>' + progress(p) + taskList(p, false) + '</div>' +
      '<div class="card"><h3>Submitted</h3><p class="muted">' + esc(T.stamp(p.submitted_at)) + '</p>' +
      (p.proof_note ? '<p class="note">' + esc(p.proof_note) + '</p>' : '') +
      (safeLink(p.proof_link) ? '<p><a href="' + esc(p.proof_link) + '" target="_blank" rel="noopener noreferrer">Open proof link</a></p>' : '') + scoreBlock(p) + '</div></div>';
  }
  function planView() {
    var ws = T.addWeeks(T.weekStart(), 1), p = plan(ws), m = T.monthStart(Date.parse(ws + 'T12:00:00Z'));
    var tg = S.targets[m];
    var side = '<aside class="card side"><p class="eyebrow">' + T.monthLabel(m) + ' targets</p>' +
      (tg == null ? '<p class="muted">Loading…</p>' : tg.length ? '<ul class="tlist">' + tg.map(function (t) { return '<li>' + esc(t.title) + '</li>'; }).join('') + '</ul>' :
        '<p class="muted">No targets yet. <a href="#targets">Add your monthly targets</a> so your weeks build toward them.</p>') + '</aside>';
    var head = '<div class="vhead"><div><p class="eyebrow">Plan next week</p><h2>' + T.weekLabel(ws) + '</h2></div>' + deadlineChip(T.planDeadline(ws), 'Lock by Sun 11:59pm') + '</div>';
    if (p && p.locked_at) return head + '<div class="grid-2"><div class="card"><div class="chips">' + statusChips(p) + chip('Locked ' + T.stamp(p.locked_at), '') + '</div>' + taskList(p, false) +
      '<p class="hint">You’ll tick these off from Monday in “This week”.</p></div>' + side + '</div>';
    return head + '<div class="grid-2"><div class="card">' + editor(ws, p, false) + '</div>' + side + '</div>';
  }
  function targetsView() {
    var months = [T.monthStart(), T.monthStart(null, 1)], m = S.month, tg = S.targets[m];
    return '<div class="vhead"><div><p class="eyebrow">Monthly targets</p><h2>' + T.monthLabel(m) + '</h2></div><div class="seg">' +
      months.map(function (x) { return '<button data-act="month" data-m="' + x + '"' + (x === m ? ' aria-pressed="true"' : '') + '>' + T.monthLabel(x).split(' ')[0] + '</button>'; }).join('') + '</div></div>' +
      '<div class="card narrow"><p class="hint">Big goals for the month. Break them into weekly tasks when you plan each week.</p>' +
      (tg == null ? '<p class="muted">Loading…</p>' : '<ul class="tlist big">' + tg.map(function (t) {
        return '<li><span>' + esc(t.title) + '</span><button class="x" data-act="rm-target" data-id="' + t.id + '" aria-label="Remove target">×</button></li>'; }).join('') + '</ul>') +
      '<form data-form="target" class="inline"><input name="title" maxlength="200" required placeholder="e.g. Sign 3 new clients" aria-label="New target">' +
      '<button class="btn" type="submit">Add</button></form></div>';
  }
  function partnerView() {
    var P = S.partner || { profile: null, progress: [] };
    var mine = S.nudges.filter(function (n) { return n.to_id === S.me.id; });
    var inbox = '<div class="card"><h3>Nudges for you</h3>' + (mine.length ? '<ul class="nudges">' + mine.map(function (n) {
      return '<li class="' + (n.seen_at ? '' : 'new') + '"><p>' + esc(n.message) + '</p><span>' + esc(T.stamp(n.created_at)) + '</span></li>'; }).join('') + '</ul>' : '<p class="muted">No nudges yet.</p>') + '</div>';
    if (!P.profile) return '<div class="vhead"><div><p class="eyebrow">Accountability partner</p><h2>Not paired yet</h2></div></div>' +
      '<div class="grid-2"><div class="card"><p>You’ll be paired automatically as soon as another member is free, usually when the next person joins. Once you’re paired, you’ll see each other’s weekly progress here and can send a quick nudge before the deadline.</p></div>' + inbox + '</div>';
    var rows = P.progress.map(function (x) { return { week_start: x.week_start, planned_on_time: x.planned_on_time, submitted_on_time: x.submitted_on_time, score: x.score }; });
    var ps = T.streaks(rows), cw = P.progress.filter(function (x) { return x.week_start === T.weekStart(); })[0];
    var now = cw ? (cw.locked ? '<div class="prog"><div class="bar"><span style="width:' + (cw.total ? Math.round(cw.done / cw.total * 100) : 0) + '%"></span></div><p><b>' + cw.done + ' of ' + cw.total + '</b> tasks done this week' + (cw.submitted ? ' · submitted' : '') + '</p></div>'
      : '<p class="muted">Their plan for this week isn’t locked yet.</p>') : '<p class="muted">No plan for this week yet.</p>';
    var presets = ['Friday is close. Submit your week!', 'Have you locked next week’s plan?', 'Proud of your progress this week.', 'What’s one task you can finish today?'];
    return '<div class="vhead"><div><p class="eyebrow">Accountability partner</p><h2>' + esc(P.profile.full_name) + '</h2></div>' + chip(ps.current + '-week streak · best ' + ps.best, 'good') + '</div>' +
      '<div class="grid-2"><div class="card"><h3>This week</h3>' + now +
      '<h3 style="margin-top:26px">Send a nudge</h3><div class="presets">' + presets.map(function (m) { return '<button class="pillbtn" data-act="nudge" data-msg="' + esc(m) + '">' + esc(m) + '</button>'; }).join('') + '</div>' +
      '<form data-form="nudge" class="inline"><input name="message" maxlength="140" required placeholder="Or write your own (140 characters)" aria-label="Nudge message"><button class="btn" type="submit">Send</button></form>' +
      '<p class="hint">Up to 5 nudges a day. Your partner sees them in Constant K.</p></div>' + inbox + '</div>';
  }
  function historyView() {
    var cur = T.weekStart(), next = T.addWeeks(cur, 1);
    var rows = S.plans.filter(function (p) { return p.week_start < cur; });
    if (!rows.length) return '<div class="vhead"><div><p class="eyebrow">History</p><h2>Your past weeks</h2></div></div><div class="card"><p class="muted">Your finished weeks will appear here.</p></div>';
    return '<div class="vhead"><div><p class="eyebrow">History</p><h2>Your past weeks</h2></div></div><div class="hist">' + rows.map(function (p) {
      var res = T.weekResult(p);
      return '<details class="card hrow"><summary><span class="dot ' + res + '"></span><b>' + T.weekLabel(p.week_start) + '</b>' +
        '<span class="hc">' + doneCount(p) + '/' + p.tasks.length + ' done</span>' + stars(p.score) + '<span class="chips">' + statusChips(p) + '</span></summary>' +
        taskList(p, false) + (p.proof_note ? '<p class="note">' + esc(p.proof_note) + '</p>' : '') + (p.feedback ? '<p class="fb">“' + esc(p.feedback) + '”</p>' : '') + '</details>';
    }).join('') + '</div>';
  }
  function accountView() {
    return '<div class="vhead"><div><p class="eyebrow">Account</p><h2>Your details</h2></div></div>' +
      '<form class="card narrow stack" data-form="me"><label>Full name<input name="full_name" required value="' + esc(S.me.full_name) + '"></label>' +
      '<label>' + req('Phone / WhatsApp') + '<input ' + PHONE_ATTRS + ' value="' + esc(S.me.phone) + '"></label>' +
      '<p class="muted">Email: ' + esc(S.me.email) + '</p><div class="row-btns"><button class="btn" type="submit">Save</button>' +
      '<button class="btn ghost" type="button" data-act="signout">Log out</button></div></form>';
  }

  // ───────── admin views ─────────
  function nameOf(id) { var p = (S.admin ? S.admin.profiles : []).filter(function (x) { return x.id === id; })[0]; return p ? p.full_name : '—'; }
  function adminScoreView() {
    if (!S.admin) return '<p class="muted">Loading members…</p>';
    var cur = T.weekStart();
    if (!S.reviewWs) S.reviewWs = Date.now() > T.submitDeadline(cur) ? cur : T.addWeeks(cur, -1);
    var ws = S.reviewWs;
    var members = S.admin.profiles.filter(function (p) { return p.status === 'approved'; });
    var byUser = {}; S.admin.plans.filter(function (p) { return p.week_start === ws; }).forEach(function (p) { byUser[p.user_id] = p; });
    var rank = function (m) { var p = byUser[m.id]; return !p ? 3 : (p.submitted_at && p.score == null) ? 0 : p.submitted_at ? 1 : 2; };
    members.sort(function (a, b) { return rank(a) - rank(b) || a.full_name.localeCompare(b.full_name); });
    var sub = members.filter(function (m) { return byUser[m.id] && byUser[m.id].submitted_at; }).length;
    var scored = members.filter(function (m) { return byUser[m.id] && byUser[m.id].score != null; }).length;
    var cards = members.map(function (m) {
      var p = byUser[m.id];
      if (!p) return '<div class="card acard muted-card"><div class="ahead"><b>' + esc(m.full_name) + '</b>' + chip('No plan', 'bad') + '</div></div>';
      var body = '<div class="ahead"><b>' + esc(m.full_name) + '</b><span class="chips">' + statusChips(p) + (p.locked_at ? '' : chip('Not locked', 'warn')) + (p.submitted_at ? '' : chip('Not submitted', 'warn')) + '</span>' +
        '<span class="hc">' + doneCount(p) + '/' + p.tasks.length + ' done</span></div>' + taskList(p, false) +
        (p.proof_note ? '<p class="note">' + esc(p.proof_note) + '</p>' : '') +
        (safeLink(p.proof_link) ? '<p><a href="' + esc(p.proof_link) + '" target="_blank" rel="noopener noreferrer">Open proof link</a></p>' : '');
      if (!p.submitted_at) return '<div class="card acard">' + body + '</div>';
      var starBtns = ''; for (var i = 1; i <= 5; i++) starBtns += '<label class="sbtn"><input type="radio" name="score" value="' + i + '"' + (p.score === i ? ' checked' : '') + ' required><span>★</span><em>' + i + '</em></label>';
      return '<form class="card acard" data-form="score" data-id="' + p.id + '">' + body +
        '<fieldset class="starpick"><legend>' + (p.scored_by ? 'Your score' : 'Automatic score: change it if you like') + ' (3+ keeps the streak)</legend>' + starBtns + '</fieldset>' +
        '<label>Feedback<textarea name="feedback" maxlength="1000" placeholder="One or two sentences">' + esc(p.feedback) + '</textarea></label>' +
        '<div class="row-btns"><button class="btn" type="submit">' + (p.score ? 'Update score' : 'Save score') + '</button>' + (p.score ? stars(p.score) : '') + '</div></form>';
    }).join('');
    return '<div class="vhead"><div><p class="eyebrow">Scoring · week of</p><h2>' + T.weekLabel(ws) + '</h2></div><div class="seg">' +
      '<button data-act="rev" data-d="-1" aria-label="Previous week">← Prev</button><button data-act="rev" data-d="0">Latest</button>' +
      '<button data-act="rev" data-d="1" aria-label="Next week"' + (ws >= cur ? ' disabled' : '') + '>Next →</button></div></div>' +
      '<div class="kpis"><div><span class="num">' + members.length + '</span>Members</div><div><span class="num">' + sub + '</span>Submitted</div>' +
      '<div><span class="num">' + scored + '</span>Scored</div><div><span class="num">' + (members.length - sub) + '</span>Not submitted</div></div>' +
      '<p class="hint">Weeks are scored automatically when members submit: all tasks done = 5 stars, 80% = 4, 60% = 3 (keeps the streak). You can change any score below if you want to.</p>' + cards;
  }
  function adminMembersView() {
    if (!S.admin) return '<p class="muted">Loading members…</p>';
    var all = S.admin.profiles, pend = all.filter(function (p) { return p.status === 'pending'; });
    var appr = all.filter(function (p) { return p.status === 'approved'; }), rej = all.filter(function (p) { return p.status === 'rejected'; });
    function streakOf(id) { return T.streaks(S.admin.plans.filter(function (p) { return p.user_id === id; })); }
    function lastScore(id) { var r = S.admin.plans.filter(function (p) { return p.user_id === id && p.score != null; }).sort(function (a, b) { return a.week_start < b.week_start ? 1 : -1; })[0]; return r ? r.score : null; }
    var pendHtml = !pend.length ? '' : '<div class="card"><h3>Waiting for approval <i class="badge">' + pend.length + '</i></h3>' + ('<ul class="people">' + pend.map(function (p) {
      return '<li><div><b>' + esc(p.full_name) + '</b><span>' + esc(p.email) + (p.phone ? ' · ' + esc(p.phone) : '') + '</span></div><div class="row-btns">' +
        '<button class="btn sm" data-act="status" data-id="' + p.id + '" data-s="approved">Approve</button><button class="btn ghost sm" data-act="status" data-id="' + p.id + '" data-s="rejected">Decline</button></div></li>'; }).join('') + '</ul>') + '</div>';
    var rowsHtml = appr.map(function (p) {
      var st = streakOf(p.id), ls = lastScore(p.id);
      var opts = '<option value="">No partner</option>' + appr.filter(function (o) { return o.id !== p.id; }).map(function (o) {
        return '<option value="' + o.id + '"' + (p.partner_id === o.id ? ' selected' : '') + '>' + esc(o.full_name) + '</option>'; }).join('');
      return '<tr><td data-l="Member"><b>' + esc(p.full_name) + '</b>' + (p.role === 'admin' ? ' ' + chip('Admin', '') : '') + '<br><span class="muted">' + esc(p.email) + '</span></td>' +
        '<td data-l="Streak"><b class="num sm">' + st.current + '</b> <span class="muted">best ' + st.best + '</span></td><td data-l="Last score">' + stars(ls) + '</td>' +
        '<td data-l="Partner"><select data-chg="pair" data-id="' + p.id + '" aria-label="Partner for ' + esc(p.full_name) + '">' + opts + '</select></td>' +
        '<td data-l="Access">' + (p.role === 'admin' ? '' : '<button class="btn ghost sm" data-act="status" data-id="' + p.id + '" data-s="rejected">Block</button>') + '</td></tr>';
    }).join('');
    return '<div class="vhead"><div><p class="eyebrow">Members</p><h2>' + appr.length + ' active members</h2></div></div>' + pendHtml +
      '<div class="card"><h3>Active members &amp; partners</h3><p class="hint">New members get in straight away and are paired automatically. Change a partner here only if you want a different pair. Anyone left without a partner is re-paired by itself. Block removes someone’s access; you can restore them later.</p>' +
      '<div class="scroll"><table class="tbl rtable"><thead><tr><th>Member</th><th>Streak</th><th>Last score</th><th>Partner</th><th>Access</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>' +
      (rej.length ? '<div class="card"><h3>Blocked</h3><ul class="people">' + rej.map(function (p) {
        return '<li><div><b>' + esc(p.full_name) + '</b><span>' + esc(p.email) + '</span></div><button class="btn ghost sm" data-act="status" data-id="' + p.id + '" data-s="approved">Restore access</button></li>'; }).join('') + '</ul></div>' : '');
  }

  // ───────── after render: lazy loads ─────────
  function afterRender(r) {
    if (!S.session || !S.me || S.me.status !== 'approved') return;
    if (r === 'plan') { var ws = T.addWeeks(T.weekStart(), 1), m = T.monthStart(Date.parse(ws + 'T12:00:00Z')); if (S.targets[m] == null) loadTargets(m).then(render).catch(function () {}); }
    if (r === 'targets' && S.targets[S.month] == null) loadTargets(S.month).then(render).catch(function () {});
    if ((r === 'admin-score' || r === 'admin-members') && !S.admin && S.me.role === 'admin') loadAdmin().then(render).catch(function (e) { flash(api.friendly(e), 'err'); render(); });
    if (r === 'partner') {
      var ids = S.nudges.filter(function (n) { return n.to_id === S.me.id && !n.seen_at; }).map(function (n) { return n.id; });
      if (ids.length) api.markSeen(ids).then(function () { S.nudges.forEach(function (n) { if (ids.indexOf(n.id) > -1) n.seen_at = new Date().toISOString(); }); }).catch(function () {});
    }
  }
  function upsertPlan(row) { S.plans = S.plans.filter(function (p) { return p.id !== row.id; }).concat([row]).sort(function (a, b) { return a.week_start < b.week_start ? 1 : -1; }); }
  function readTasks(form) {
    return Array.prototype.map.call(form.querySelectorAll('input[name=task]'), function (i) { return i.value.trim(); })
      .filter(Boolean).slice(0, 15).map(function (t) { return { text: t, done: false }; });
  }
  async function savePlan(form, lock) {
    var tasks = readTasks(form), id = form.dataset.id, ws = form.dataset.ws;
    if (lock && !tasks.length) throw new Error('Add at least one task before locking.');
    var row = id ? await api.updatePlan(+id || id, { tasks: tasks, lock: lock }) : await api.createPlan(ws, tasks, lock);
    upsertPlan(row);
  }

  function formError(f, msg) {
    var el = f.querySelector('.form-err'); if (!el) { el = document.createElement('p'); el.className = 'form-err'; el.setAttribute('role', 'alert'); var ref = f.querySelector('[type=submit]'); while (ref && ref.parentNode !== f) ref = ref.parentNode; f.insertBefore(el, ref || null); }
    el.textContent = msg;
    [].forEach.call(f.querySelectorAll('input[required]'), function (i) { i.classList.toggle('bad', !i.value.trim() || (i.name === 'phone' && !phoneOk(i.value)) || (i.name === 'password' && i.minLength > 0 && i.value.length < i.minLength) || (i.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.value.trim()))); });
    var first = f.querySelector('input.bad'); if (first) first.focus();
  }

  // ───────── events ─────────
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act;
    if (a === 'mode') { try { localStorage.setItem('ck-mode', b.dataset.m); } catch (e) {} if (b.dataset.m === 'admin' && !S.admin) loadAdmin().then(render).catch(function () {}); location.hash = b.dataset.m === 'admin' ? 'admin-score' : 'week'; render(); return; }
    if (a === 'toggle-pw') { var inp = b.parentNode.querySelector('input'); var show = inp.type === 'password'; inp.type = show ? 'text' : 'password';
      b.setAttribute('aria-pressed', show ? 'true' : 'false'); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.classList.toggle('shown', show); inp.focus(); return; }
    if (a === 'demo-as') { api.demoAs(b.dataset.id); S = fresh(); location.hash = b.dataset.id === 'u-admin' ? 'admin-score' : 'week'; boot(); return; }
    if (a === 'signout') { api.signOut().then(function () { S = fresh(); location.hash = 'login'; render(); }); return; }
    if (a === 'add-task') { var ol = b.closest('form').querySelector('.task-edit'); if (ol.children.length >= 15) return;
      var li = document.createElement('li'); li.innerHTML = '<input name="task" maxlength="200" placeholder="A task you’ll finish this week" aria-label="Task"><button type="button" class="x" data-act="rm-task" aria-label="Remove task">×</button>';
      ol.appendChild(li); li.querySelector('input').focus(); return; }
    if (a === 'rm-task') { var l = b.closest('li'); if (l.parentNode.children.length > 1) l.remove(); else l.querySelector('input').value = ''; return; }
    if (a === 'lock') { if (!confirm2(b)) return; var f = b.closest('form'); run(function () { return savePlan(f, true); }, 'Plan locked. Go get it.'); return; }
    if (a === 'submit-week') { if (!confirm2(b)) return; var pf = b.closest('form');
      run(async function () { var row = await api.updatePlan(+b.dataset.id || b.dataset.id, { proof_note: pf.proof_note.value.trim(), proof_link: pf.proof_link.value.trim(), submit: true }); upsertPlan(row); }, 'Week submitted. Your score will appear here.'); return; }
    if (a === 'month') { S.month = b.dataset.m; render(); return; }
    if (a === 'rm-target') { run(async function () { await api.removeTarget(+b.dataset.id || b.dataset.id); await loadTargets(S.month); }); return; }
    if (a === 'nudge') { run(async function () { var n = await api.sendNudge(S.me.partner_id, b.dataset.msg); S.nudges.unshift(n); }, 'Nudge sent.'); return; }
    if (a === 'rev') { var d = +b.dataset.d, cur = T.weekStart();
      S.reviewWs = d === 0 ? null : T.addWeeks(S.reviewWs, d); if (S.reviewWs && S.reviewWs > cur) S.reviewWs = cur; render(); return; }
    if (a === 'status') { run(async function () { await api.setStatus(b.dataset.id, b.dataset.s); await loadAdmin(); }, b.dataset.s === 'approved' ? 'Access restored.' : 'Access blocked.'); return; }
  });
  root.addEventListener('change', function (e) {
    var el = e.target; if (!el.dataset || !el.dataset.chg) return;
    if (el.dataset.chg === 'tick') {
      var id = +el.dataset.id || el.dataset.id, p = S.plans.filter(function (x) { return x.id === id; })[0]; if (!p) return;
      var tasks = p.tasks.map(function (t, i) { return { text: t.text, done: i === +el.dataset.i ? el.checked : t.done }; });
      run(async function () { upsertPlan(await api.updatePlan(id, { tasks: tasks })); });
    }
    if (el.dataset.chg === 'pair') {
      var who = el.dataset.id, to = el.value;
      run(async function () { if (to) await api.pair(who, to); else await api.unpair(who); await loadAdmin(); }, to ? 'Partners paired.' : 'Partner removed.');
    }
  });
  root.addEventListener('input', function (e) { if (!e.target.classList || !e.target.classList.contains('bad')) return; e.target.classList.remove('bad'); var f = e.target.form; if (f && !f.querySelector('.bad')) { var er = f.querySelector('.form-err'); if (er) er.remove(); } });
  root.addEventListener('submit', function (e) {
    var f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault();
    var btn = f.querySelector('[type=submit]'); if (btn) btn.disabled = true;
    var v = function (n) { return f.elements[n] ? f.elements[n].value.trim() : ''; };
    if (k === 'login') { run(async function () { await api.signIn(v('email'), f.elements.password.value); S.session = await api.session(); await load(); if (route() === 'login' || route() === 'signup' || !route()) location.hash = 'week'; }); return; }
    if (k === 'signup') {
      var miss = [];
      if (!v('full_name')) miss.push('your full name');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) miss.push('a valid email');
      if (!phoneOk(v('phone'))) miss.push('your phone / WhatsApp number with country code');
      if (f.elements.password.value.length < 8) miss.push('a password of at least 8 characters');
      if (miss.length) { if (btn) btn.disabled = false; formError(f, 'Please add ' + miss.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.'); return; }
      run(async function () {
        var r = await api.signUp({ email: v('email'), password: f.elements.password.value, full_name: v('full_name'), phone: v('phone') });
        if (r.needsConfirm) { flash('Check your email to confirm your address, then log in.'); location.hash = 'login'; return; }
        S.session = await api.session(); await load(); location.hash = '';
      }); return;
    }
    if (k === 'forgot') { run(async function () { await api.requestReset(v('email')); }, 'If that email has an account, a reset link is on its way. Check your spam folder too.'); return; }
    if (k === 'reset') {
      if (f.elements.password.value.length < 8) { formError(f, 'Choose a password with at least 8 characters.'); if (btn) btn.disabled = false; return; }
      run(async function () { await api.setPassword(f.elements.password.value); await load(); location.hash = 'week'; }, 'Password updated. You’re logged in.'); return;
    }
    if (k === 'plan') { run(function () { return savePlan(f, false); }, 'Draft saved.'); return; }
    if (k === 'proof') { run(async function () { upsertPlan(await api.updatePlan(+f.dataset.id || f.dataset.id, { proof_note: v('proof_note'), proof_link: v('proof_link') })); }, 'Notes saved.'); return; }
    if (k === 'target') { run(async function () { await api.addTarget(S.month, v('title')); await loadTargets(S.month); }); return; }
    if (k === 'nudge') { run(async function () { var n = await api.sendNudge(S.me.partner_id, v('message')); S.nudges.unshift(n); }, 'Nudge sent.'); return; }
    if (k === 'me' && !phoneOk(v('phone'))) { if (btn) btn.disabled = false; formError(f, 'Please add your phone / WhatsApp number with country code.'); return; }
    if (k === 'me') { run(async function () { S.me = await api.updateMe({ full_name: v('full_name'), phone: v('phone') }); }, 'Saved.'); return; }
    if (k === 'score') {
      var sc = f.querySelector('input[name=score]:checked');
      if (!sc) { flash('Pick 1 to 5 stars.', 'err'); render(); return; }
      run(async function () { await api.score(+f.dataset.id || f.dataset.id, +sc.value, v('feedback')); await loadAdmin(); }, 'Score saved.'); return;
    }
  });
  window.addEventListener('hashchange', render);
  api.onAuth(function (ev) {
    if (ev === 'PASSWORD_RECOVERY') { location.hash = 'reset'; boot(); }
    if (ev === 'SIGNED_OUT') { S = fresh(); render(); }
  });
  boot();
})();
