/* Login, sign-up and logout */
const Auth = (() => {
  const KEY = 'recard:session', cfg = window.RECARD || {};
  const read = k => { try { return localStorage.getItem(k) } catch { return null } };
  let ses; try { ses = JSON.parse(read(KEY)) } catch {}
  const h = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const q = id => document.getElementById(id);
  const call = async body => (await fetch(cfg.api, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) })).json();

  /* each school has its own data on the phone; data from before accounts goes to the first school that logs in */
  function key() {
    if (!ses) return 'recard:v1';
    const k = 'recard:v1:' + ses.code;
    try {
      if (!localStorage.getItem(k) && !localStorage.getItem('recard:claimed')) {
        const old = localStorage.getItem('recard:v1');
        if (old) localStorage.setItem(k, old);
        localStorage.setItem('recard:claimed', ses.code);
      }
    } catch {}
    return k;
  }
  const keep = r => { ses = { code: r.code, name: r.name, head: r.head, token: r.token }; localStorage.setItem(KEY, JSON.stringify(ses)) };
  const out = msg => { localStorage.removeItem(KEY); if (msg) sessionStorage.setItem('recard:msg', msg); location.reload() };

  const field = (id, label, extra = '') => `<label for="${id}">${label}</label><input id="${id}" ${extra}>`;
  const pin = (id, label) => field(id, label, 'type="password" inputmode="numeric" maxlength="6" autocomplete="off"');
  function screen(title, body) {
    let a = q('auth');
    if (!a) {
      a = document.createElement('div'); a.id = 'auth'; document.body.appendChild(a);
      document.head.insertAdjacentHTML('beforeend', '<style>#auth{position:fixed;inset:0;z-index:50;background:#fff;overflow:auto;padding:28px 22px}#auth>div{max-width:400px;margin:0 auto}#auth h1{margin:18px 0 6px}#auth button,#auth .wa{display:block;width:100%;margin-top:14px;min-height:50px}#auth .wa{background:#15803d;color:#fff;border-radius:12px;text-align:center;line-height:50px;font-weight:700;text-decoration:none}#auth .err{color:#c2410c;font-weight:600;min-height:22px;margin:10px 0 0}#auth .bigcode{font-size:52px;font-weight:800;color:var(--blue);text-align:center;margin:22px 0;letter-spacing:.04em}</style>');
    }
    a.innerHTML = `<div><div class="brand"><span class="mk">R</span>Recard</div><h1>${title}</h1>${body}</div>`;
    a.scrollTop = 0;
  }
  async function send(btn, data, done) {
    const e = q('err'); e.textContent = ''; btn.disabled = true; const t = btn.textContent; btn.textContent = 'Please wait…';
    try { const r = await call(data); r.ok ? done(r) : e.textContent = r.error }
    catch { e.textContent = 'No connection. Check your internet and try again' }
    btn.disabled = false; btn.textContent = t;
  }
  function login() {
    const msg = sessionStorage.getItem('recard:msg') || ''; sessionStorage.removeItem('recard:msg');
    screen('Log in', field('code', 'School Code', 'autocapitalize="characters" autocomplete="username" placeholder="e.g. GA001"') + pin('pin', '6-digit PIN') +
      `<p class="err" id="err" role="alert">${h(msg)}</p><button id="go">Log in</button><button class="s" id="new">Create School Account</button><button class="q" id="forgot">Forgot PIN?</button>`);
    q('go').onclick = e => send(e.target, { action: 'login', code: q('code').value, pin: q('pin').value }, r => { keep(r); location.reload() });
    q('new').onclick = signup; q('forgot').onclick = forgot;
  }
  function signup() {
    screen('Create School Account', field('sn', 'School Name') + field('hn', 'Headmaster Name') + field('ph', 'Phone Number', 'type="tel"') + pin('p1', 'Create 6-digit PIN') + pin('p2', 'Confirm PIN') +
      '<p class="err" id="err" role="alert"></p><button id="go">Create account</button><button class="q" id="back">Back to log in</button>');
    q('back').onclick = login;
    q('go').onclick = e => {
      const d = { action: 'signup', name: q('sn').value.trim(), head: q('hn').value.trim(), phone: q('ph').value.trim(), pin: q('p1').value };
      const bad = !d.name || !d.head || !d.phone ? 'Fill in every field' : !/^\d{6}$/.test(d.pin) ? 'PIN must be exactly 6 numbers' : d.pin !== q('p2').value ? 'The two PINs do not match' : '';
      if (bad) return q('err').textContent = bad;
      send(e.target, d, r => {
        keep(r);
        screen('Account created', `<p>Your School Code is</p><div class="bigcode">${h(r.code)}</div><p><b>Take a screenshot and keep it safe.</b> You need this code and your PIN to log in. Share them only with your teachers.</p><button id="ok">I have saved it, continue</button>`);
        q('ok').onclick = () => location.reload();
      });
    };
  }
  function forgot() {
    screen('Forgot PIN', field('code', 'School Code') + field('ph', 'Phone Number', 'type="tel"') + '<p class="err" id="err" role="alert"></p><button id="go">Continue</button><button class="q" id="back">Back to log in</button>');
    q('back').onclick = login;
    q('go').onclick = () => {
      const code = q('code').value.trim().toUpperCase(), phone = q('ph').value.trim();
      if (!code || !phone) return q('err').textContent = 'Enter your School Code and phone number';
      const text = encodeURIComponent(`Please reset my Recard PIN. School Code: ${code}. Phone: ${phone}`);
      screen('Reset your PIN', `<p>Contact Recard admin on WhatsApp to reset PIN</p><a class="wa" target="_blank" rel="noopener" href="https://wa.me/${h(cfg.whatsapp)}?text=${text}">Message admin on WhatsApp</a><button class="q" id="back">Back to log in</button>`);
      q('back').onclick = login;
    };
  }
  return {
    key, show: login, call, out,
    locked: () => !!cfg.api && !ses,
    session: () => ses,
    /* when online, log out a blocked school or one whose PIN was reset. Offline use carries on. */
    check: () => { if (cfg.api && ses) call({ action: 'check', code: ses.code, token: ses.token }).then(r => { if (r.logout) out(r.error) }).catch(() => {}) },
    logout: () => out(''),
    panel: () => ses ? `<h2>Account</h2><div class="box pad"><div class="mu">School Code</div><div style="font-size:24px;font-weight:800">${h(ses.code)}</div><p class="mu" id="syncst">${typeof Sync==='undefined'?'':Sync.status()}</p><button class="s" style="margin-top:12px" onclick="Auth.logout()">Log out</button></div>` : ''
  };
})();
