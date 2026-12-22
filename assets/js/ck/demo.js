// Constant K — DEMO MODE. Sample people and weeks, kept in memory only (a refresh resets everything).
// Mirrors the live database rules so the demo behaves like the real thing.
(function () {
  'use strict';
  window.CKDemo = function () {
    var T = window.CKTime, now = function () { return new Date().toISOString(); };
    var cur = T.weekStart(), nextId = 1000;
    function W(n) { return T.addWeeks(cur, n); }
    var people = [
      { id: 'u-admin', email: 'olufemi@example.com', full_name: 'Olufemi Soole', phone: '', role: 'admin', status: 'approved', partner_id: null },
      { id: 'u-ada', email: 'ada@example.com', full_name: 'Ada Okafor', phone: '+234 800 000 0001', role: 'member', status: 'approved', partner_id: 'u-bola' },
      { id: 'u-bola', email: 'bola@example.com', full_name: 'Bola Adeyemi', phone: '', role: 'member', status: 'approved', partner_id: 'u-ada' },
      { id: 'u-dami', email: 'dami@example.com', full_name: 'Dami Oke', phone: '', role: 'member', status: 'approved', partner_id: null },
      { id: 'u-chidi', email: 'chidi@example.com', full_name: 'Chidi Nwosu', phone: '+234 800 000 0004', role: 'member', status: 'pending', partner_id: null }
    ];
    function t(list, doneN) { return list.map(function (x, i) { return { text: x, done: i < doneN }; }); }
    function past(user, n, tasks, done, score, opts) {
      opts = opts || {};
      return { id: nextId++, user_id: user, week_start: W(-n), tasks: t(tasks, done), locked_at: now(), planned_on_time: opts.lateplan ? false : true,
        submitted_at: opts.nosub ? null : now(), submitted_on_time: opts.nosub ? null : !opts.latesub,
        proof_note: opts.nosub ? null : (opts.note || 'Done list attached.'), proof_link: null,
        score: score, feedback: score ? (score >= 4 ? 'Strong week. Keep the rhythm.' : score === 3 ? 'Solid. Push the last item next week.' : 'Let’s reset: smaller list, finish it.') : null,
        scored_at: score ? now() : null, scored_by: score ? 'u-admin' : null };
    }
    var A = ['Draft the client offer', 'Call 5 warm leads', 'Publish 2 LinkedIn posts', 'Read 40 pages', 'Update the budget sheet'];
    var plans = [
      past('u-ada', 1, A, 4, null, { note: 'Offer doc shared with 3 leads.' }),
      past('u-ada', 2, A, 5, 5), past('u-ada', 3, A, 4, 4), past('u-ada', 4, A, 3, 3), past('u-ada', 5, A, 2, 2),
      past('u-ada', 6, A, 5, 4), past('u-ada', 7, A, 4, 4, { latesub: true }),
      past('u-bola', 1, ['Ship landing page', 'Run 3 user calls', 'Gym x3'], 3, null),
      past('u-bola', 2, ['Fix checkout bug', 'Write newsletter'], 2, 4), past('u-bola', 3, ['Plan Q1'], 1, 3),
      past('u-dami', 1, ['Apply to 3 programs', 'Mock interview'], 1, null),
      past('u-dami', 2, ['Finish SOP draft'], 0, null, { nosub: true })
    ];
    plans.push({ id: nextId++, user_id: 'u-ada', week_start: cur, tasks: t(['Send 3 proposals', 'Record a Loom walkthrough', 'Post the case study', 'Morning pages x5', 'Review December numbers'], 2),
      locked_at: now(), planned_on_time: true, submitted_at: null, submitted_on_time: null, proof_note: null, proof_link: null, score: null, feedback: null, scored_at: null, scored_by: null });
    plans.push({ id: nextId++, user_id: 'u-bola', week_start: cur, tasks: t(['Onboard first paying user', 'Two blog drafts', 'Gym x3', 'Call mentor'], 1),
      locked_at: now(), planned_on_time: true, submitted_at: null, submitted_on_time: null, proof_note: null, proof_link: null, score: null, feedback: null, scored_at: null, scored_by: null });
    var targets = [
      { id: nextId++, user_id: 'u-ada', month: T.monthStart(), title: 'Sign 3 new consulting clients' },
      { id: nextId++, user_id: 'u-ada', month: T.monthStart(), title: 'Publish 8 posts on LinkedIn' }
    ];
    var nudges = [{ id: nextId++, from_id: 'u-bola', to_id: 'u-ada', message: 'Friday is close. Submit your week!', created_at: now(), seen_at: null }];

    var uid = null, listeners = [];
    function me() { return people.filter(function (p) { return p.id === uid; })[0]; }
    function isAdmin() { var m = me(); return m && m.role === 'admin' && m.status === 'approved'; }
    function clone(x) { return JSON.parse(JSON.stringify(x)); }
    function fail(m) { throw new Error(m); }
    function wait() { return new Promise(function (r) { setTimeout(r, 120); }); }

    return {
      isDemo: true,
      friendly: function (e) { return (e && e.message) || String(e); },
      session: async function () { return uid ? { user: { id: uid, email: me().email } } : null; },
      onAuth: function (cb) { listeners.push(cb); },
      signUp: async function (o) {
        await wait();
        var id = 'u-' + (nextId++);
        people.push({ id: id, email: o.email, full_name: o.full_name || o.email.split('@')[0], phone: o.phone || '', role: 'member', status: 'approved', partner_id: null });
        var free = people.filter(function (x) { return x.id !== id && x.role === 'member' && x.status === 'approved' && !x.partner_id; })[0];
        if (free) { free.partner_id = id; people[people.length - 1].partner_id = free.id; }
        uid = id; listeners.forEach(function (cb) { cb('SIGNED_IN', {}); });
        return { needsConfirm: false };
      },
      signIn: async function (email) {
        await wait();
        var p = people.filter(function (x) { return x.email.toLowerCase() === String(email).toLowerCase(); })[0];
        uid = p ? p.id : 'u-ada';
        listeners.forEach(function (cb) { cb('SIGNED_IN', {}); });
      },
      signOut: async function () { uid = null; listeners.forEach(function (cb) { cb('SIGNED_OUT', null); }); },
      requestReset: async function () { await wait(); },
      setPassword: async function () { await wait(); },
      demoAs: function (id) { uid = id; listeners.forEach(function (cb) { cb('SIGNED_IN', {}); }); },

      me: async function () { return clone(me()); },
      updateMe: async function (p) { var m = me(); m.full_name = p.full_name; m.phone = p.phone; return clone(m); },

      listTargets: async function (month) { return clone(targets.filter(function (x) { return x.user_id === uid && x.month === month; })); },
      addTarget: async function (month, title) {
        if (me().status !== 'approved') fail('Your account is waiting for approval.');
        var r = { id: nextId++, user_id: uid, month: month, title: title }; targets.push(r); return clone(r);
      },
      removeTarget: async function (id) { targets = targets.filter(function (x) { return x.id !== id; }); },

      myPlans: async function () {
        return clone(plans.filter(function (p) { return p.user_id === uid; }).sort(function (a, b) { return a.week_start < b.week_start ? 1 : -1; }));
      },
      createPlan: async function (ws, tasks, lock) {
        await wait();
        if (me().status !== 'approved') fail('Your account is waiting for approval.');
        if (plans.some(function (p) { return p.user_id === uid && p.week_start === ws; })) fail('You already have a plan for that week.');
        if (lock && !tasks.length) fail('Add at least one task before locking.');
        var r = { id: nextId++, user_id: uid, week_start: ws, tasks: clone(tasks), locked_at: lock ? now() : null,
          planned_on_time: lock ? Date.now() <= T.planDeadline(ws) : null, submitted_at: null, submitted_on_time: null,
          proof_note: null, proof_link: null, score: null, feedback: null, scored_at: null, scored_by: null };
        plans.push(r); return clone(r);
      },
      updatePlan: async function (id, p) {
        await wait();
        var r = plans.filter(function (x) { return x.id === id && x.user_id === uid; })[0]; if (!r) fail('Not allowed.');
        if (r.submitted_at) fail('This week is already submitted.');
        if (p.tasks) {
          if (r.locked_at && JSON.stringify(p.tasks.map(function (x) { return x.text; })) !== JSON.stringify(r.tasks.map(function (x) { return x.text; })))
            fail('Your plan is locked: tasks can be ticked, not changed.');
          r.tasks = clone(p.tasks);
        }
        if (p.lock && !r.locked_at) { if (!r.tasks.length) fail('Add at least one task before locking.'); r.locked_at = now(); r.planned_on_time = Date.now() <= T.planDeadline(r.week_start); }
        if ('proof_note' in p) r.proof_note = p.proof_note || null;
        if ('proof_link' in p) { if (p.proof_link && !/^https?:\/\//i.test(p.proof_link)) fail('Proof links must start with https://'); r.proof_link = p.proof_link || null; }
        if (p.submit) { if (!r.locked_at) fail('Lock your plan before you submit.'); r.submitted_at = now(); r.submitted_on_time = Date.now() <= T.submitDeadline(r.week_start);
          var n = r.tasks.length, d = r.tasks.filter(function (t) { return t.done; }).length, q = n ? d / n : 0;
          r.score = q >= 1 ? 5 : q >= .8 ? 4 : q >= .6 ? 3 : q >= .4 ? 2 : 1; r.feedback = 'Scored automatically: ' + d + ' of ' + n + ' tasks done.'; r.scored_at = now(); r.scored_by = null; }
        return clone(r);
      },
      deletePlan: async function (id) { plans = plans.filter(function (x) { return !(x.id === id && x.user_id === uid && !x.locked_at); }); },

      partner: async function (m) {
        if (!m.partner_id) return { profile: null, progress: [] };
        var p = people.filter(function (x) { return x.id === m.partner_id; })[0];
        var prog = plans.filter(function (x) { return x.user_id === m.partner_id; }).sort(function (a, b) { return a.week_start < b.week_start ? 1 : -1; })
          .slice(0, 12).map(function (x) {
            return { week_start: x.week_start, total: x.tasks.length, done: x.tasks.filter(function (k) { return k.done; }).length, locked: !!x.locked_at,
              planned_on_time: x.planned_on_time, submitted: !!x.submitted_at, submitted_on_time: x.submitted_on_time, score: x.score };
          });
        return { profile: { id: p.id, full_name: p.full_name }, progress: prog };
      },
      nudges: async function () { return clone(nudges.filter(function (n) { return n.to_id === uid || n.from_id === uid; }).reverse()); },
      sendNudge: async function (to, message) {
        if (me().partner_id !== to) fail('You can only nudge your partner.');
        var r = { id: nextId++, from_id: uid, to_id: to, message: message, created_at: now(), seen_at: null }; nudges.push(r); return clone(r);
      },
      markSeen: async function (ids) { nudges.forEach(function (n) { if (ids.indexOf(n.id) > -1) n.seen_at = now(); }); },

      profiles: async function () { if (!isAdmin()) fail('Admins only.'); return clone(people); },
      setStatus: async function (id, status) { if (!isAdmin()) fail('Admins only.'); people.forEach(function (p) { if (p.id === id) p.status = status; }); },
      pair: async function (a, b) {
        if (!isAdmin()) fail('Admins only.');
        people.forEach(function (p) { if (p.partner_id === a || p.partner_id === b || p.id === a || p.id === b) p.partner_id = null; });
        people.forEach(function (p) { if (p.id === a) p.partner_id = b; if (p.id === b) p.partner_id = a; });
      },
      unpair: async function (a) { if (!isAdmin()) fail('Admins only.'); people.forEach(function (p) { if (p.id === a || p.partner_id === a) p.partner_id = null; }); },
      plansSince: async function (ws) { if (!isAdmin()) fail('Admins only.'); return clone(plans.filter(function (p) { return p.week_start >= ws; })); },
      score: async function (id, score, feedback) {
        if (!isAdmin()) fail('Admins only.');
        var r = plans.filter(function (x) { return x.id === id; })[0];
        if (!r.submitted_at) fail('You can only score a submitted week.');
        r.score = score; r.feedback = feedback || null; r.scored_at = now(); r.scored_by = uid; return clone(r);
      }
    };
  };
})();
