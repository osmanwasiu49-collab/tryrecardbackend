/* Automatic sync: merges this phone's changes with the school's copy, field by field */
const Sync = (() => {
  if (!Auth.locked() && Auth.session() && window.RECARD.api) {
    const ses = Auth.session(), BK = K + ':base', RK = K + ':rev';
    let state = 'Not synced yet', busy = false, timer;
    const obj = v => v && typeof v === 'object' && !Array.isArray(v);
    const eq = (a, b) => a === b || (Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((x, i) => eq(x, b[i]))
      : obj(a) && obj(b) && Object.keys({ ...a, ...b }).every(k => eq(a[k], b[k])));
    // three-way merge: base = last synced copy. A real change beats a delete; if both changed one field, this phone wins.
    function merge(base, mine, theirs) {
      if (eq(mine, base)) return theirs;
      if (eq(theirs, base) || eq(mine, theirs)) return mine;
      if (mine === undefined) return theirs;
      if (theirs === undefined) return mine;
      if (Array.isArray(mine) && Array.isArray(theirs)) {
        const b = base || [];
        if ([...mine, ...theirs, ...b].every(x => typeof x === 'string'))   // subject names
          return [...theirs.filter(x => mine.includes(x) || !b.includes(x)), ...mine.filter(x => !theirs.includes(x) && !b.includes(x))];
        const map = a => new Map(a.map(x => [x.id, x])), B = map(b), M = map(mine), T = map(theirs);
        return [...new Set([...T.keys(), ...M.keys()])].map(id => merge(B.get(id), M.get(id), T.get(id))).filter(x => x !== undefined);
      }
      if (obj(mine) && obj(theirs)) {
        const out = {};
        for (const k of Object.keys({ ...theirs, ...mine })) { const v = merge(base?.[k], mine[k], theirs[k]); if (v !== undefined) out[k] = v }
        return out;
      }
      return mine;
    }
    const fresh = () => { const b = blank(); b.school.name = ses.name; b.school.head = ses.head; return b };
    // if this phone's data was cleared, forget the base so nothing is treated as deleted
    if (!localStorage.getItem(K)) { localStorage.removeItem(BK); localStorage.removeItem(RK) }
    const show = t => { state = t; const e = document.getElementById('syncst'); if (e) e.textContent = t };
    const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.getElementById('modal').style.display === 'block' || V.v === 'cards';

    async function run() {
      if (busy) return; busy = true;
      try {
        for (let tries = 0; tries < 3; tries++) {
          const base = JSON.parse(localStorage.getItem(BK) || 'null'), rev = Number(localStorage.getItem(RK) || 0);
          const req = { action: 'sync', code: ses.code, token: ses.token, tid: ses.tid };
          const got = await Auth.call({ ...req, rev });
          if (got.logout) return Auth.out(got.error, got.removed);
          if (!got.ok) return show(got.error);
          const theirs = got.data ? clean(JSON.parse(got.data)) : base;
          const next = theirs ? merge(base || fresh(), S, theirs) : S;
          const incoming = !eq(next, S);
          if (incoming && typing()) return later(5000);   // do not redraw under someone's fingers
          const snap = JSON.stringify(next);
          if (incoming) {
            S = JSON.parse(snap); save.local();
            if (V.cid && !S.classes.some(c => c.id === V.cid) && V.v !== 'home') go('home'); else render();
          }
          let newRev = got.rev;
          if (!theirs || !eq(next, theirs)) {
            const put = await Auth.call({ ...req, rev: got.rev, data: snap });
            if (put.conflict) continue;                   // another phone saved first: merge again
            if (!put.ok) return put.logout ? Auth.out(put.error) : show(put.error);
            newRev = put.stale ? -1 : put.rev;
          }
          localStorage.setItem(BK, snap); localStorage.setItem(RK, newRev);
          return show('Synced at ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
        later(5000);
      } catch { show('Waiting for internet. Your work is saved on this phone.') }
      finally { busy = false }
    }
    const later = ms => { clearTimeout(timer); timer = setTimeout(run, ms) };
    const local = save;
    save = function () { local(); later(3000) };
    save.local = local;
    addEventListener('online', run);
    document.addEventListener('visibilitychange', run);   // on leaving the app and coming back
    setInterval(() => { if (!document.hidden) run() }, 45000);
    run();
    return { status: () => state, now: run };
  }
  return { status: () => '', now() {} };
})();
