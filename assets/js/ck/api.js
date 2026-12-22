// Constant K — data layer for the live Supabase backend.
// Every rule (approval, locking, scoring, partners) is enforced by the database itself;
// this file only sends requests and turns errors into plain sentences.
(function () {
  'use strict';
  function friendly(err) {
    var m = (err && (err.message || err.error_description)) || String(err || 'Something went wrong.');
    if (/Invalid login credentials/i.test(m)) return 'That email and password don’t match. Try again, or reset your password.';
    if (/User already registered/i.test(m)) return 'There’s already an account with that email. Log in instead.';
    if (/Password should be at least/i.test(m)) return 'Choose a password with at least 8 characters.';
    if (/Email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Can’t reach Constant K right now. Check your connection and try again.';
    if (/row-level security/i.test(m)) return 'You don’t have permission to do that.';
    if (/duplicate key.*weekly_plans/i.test(m)) return 'You already have a plan for that week.';
    return m;
  }
  function chk(res) { if (res.error) throw new Error(friendly(res.error)); return res.data; }

  window.CKReal = function (cfg) {
    var baseUrl = String(cfg.url || '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
    // Remember whether this page was opened from a password-reset email (Supabase tidies the address bar right after).
    var here = location.hash + '&' + location.search;
    var fromReset = /type=recovery/.test(here) || sessionStorage.getItem('ck-recovery') === '1';
    if (/type=recovery/.test(here)) { try { sessionStorage.setItem('ck-recovery', '1'); } catch (e) {} }
    var linkError = /error_code=otp_expired|error=access_denied/.test(here) ? 'That reset link has expired or was already used. Request a new one below.' : '';
    var sb = window.supabase.createClient(baseUrl, String(cfg.anonKey || '').trim(), { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    var uid = null;
    var api = {
      isDemo: false,
      friendly: friendly,
      session: async function () { var d = chk(await sb.auth.getSession()); uid = d.session ? d.session.user.id : null; return d.session ? { user: d.session.user } : null; },
      onAuth: function (cb) { sb.auth.onAuthStateChange(function (ev, s) { uid = s ? s.user.id : null; cb(ev, s); }); },
      signUp: async function (o) {
        var d = chk(await sb.auth.signUp({ email: o.email, password: o.password,
          options: { data: { full_name: o.full_name, phone: o.phone || '' }, emailRedirectTo: location.origin + location.pathname } }));
        return { needsConfirm: !d.session };
      },
      signIn: async function (email, password) { chk(await sb.auth.signInWithPassword({ email: email, password: password })); },
      signOut: async function () { await sb.auth.signOut(); uid = null; },
      requestReset: async function (email) { chk(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      fromReset: function () { return fromReset; },
      linkError: linkError,
      doneReset: function () { fromReset = false; try { sessionStorage.removeItem('ck-recovery'); } catch (e) {} },
      setPassword: async function (pw) { chk(await sb.auth.updateUser({ password: pw })); this.doneReset(); },

      me: async function () { return chk(await sb.from('profiles').select('*').eq('id', uid).single()); },
      updateMe: async function (p) { return chk(await sb.from('profiles').update({ full_name: p.full_name, phone: p.phone }).eq('id', uid).select().single()); },

      listTargets: async function (month) { return chk(await sb.from('monthly_targets').select('*').eq('user_id', uid).eq('month', month).order('created_at')); },
      addTarget: async function (month, title) { return chk(await sb.from('monthly_targets').insert({ month: month, title: title }).select().single()); },
      removeTarget: async function (id) { chk(await sb.from('monthly_targets').delete().eq('id', id)); },

      myPlans: async function () { return chk(await sb.from('weekly_plans').select('*').eq('user_id', uid).order('week_start', { ascending: false }).limit(104)); },
      createPlan: async function (ws, tasks, lock) {
        var row = { week_start: ws, tasks: tasks }; if (lock) row.locked_at = new Date().toISOString();
        return chk(await sb.from('weekly_plans').insert(row).select().single());
      },
      updatePlan: async function (id, p) {
        var row = {};
        if (p.tasks) row.tasks = p.tasks;
        if (p.lock) row.locked_at = new Date().toISOString();
        if (p.submit) row.submitted_at = new Date().toISOString();
        if ('proof_note' in p) row.proof_note = p.proof_note || null;
        if ('proof_link' in p) row.proof_link = p.proof_link || null;
        return chk(await sb.from('weekly_plans').update(row).eq('id', id).select().single());
      },
      deletePlan: async function (id) { chk(await sb.from('weekly_plans').delete().eq('id', id)); },

      partner: async function (me) {
        if (!me.partner_id) return { profile: null, progress: [] };
        var prof = chk(await sb.from('profiles').select('id, full_name').eq('id', me.partner_id).maybeSingle());
        var prog = chk(await sb.rpc('partner_progress', { weeks: 12 }));
        return { profile: prof, progress: prog || [] };
      },
      nudges: async function () {
        return chk(await sb.from('nudges').select('*').or('to_id.eq.' + uid + ',from_id.eq.' + uid).order('created_at', { ascending: false }).limit(30));
      },
      sendNudge: async function (to, message) { return chk(await sb.from('nudges').insert({ to_id: to, message: message }).select().single()); },
      markSeen: async function (ids) { if (ids.length) chk(await sb.from('nudges').update({ seen_at: new Date().toISOString() }).in('id', ids)); },

      // ── admin ──
      profiles: async function () { return chk(await sb.from('profiles').select('*').order('created_at')); },
      setStatus: async function (id, status) { return chk(await sb.from('profiles').update({ status: status }).eq('id', id).select().single()); },
      pair: async function (a, b) { chk(await sb.rpc('admin_pair', { a: a, b: b })); },
      unpair: async function (a) { chk(await sb.rpc('admin_unpair', { a: a })); },
      plansSince: async function (ws) { return chk(await sb.from('weekly_plans').select('*').gte('week_start', ws).order('week_start', { ascending: false })); },
      score: async function (id, score, feedback) { return chk(await sb.from('weekly_plans').update({ score: score, feedback: feedback || null }).eq('id', id).select().single()); }
    };
    return api;
  };
})();
