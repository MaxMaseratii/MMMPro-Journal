/* MiniMax OS · authenticator lock.
   After the Google login, the engine also wants a 6-digit code from an authenticator app.
   A correct code gives a pass that lives only while an admin tab is open (sessionStorage, shared
   between open admin tabs). Close every admin tab and the next visit asks for a code again.
   The check itself is done by the engine: this file only shows the lock and carries the pass. */
(function () {
  'use strict';
  var ENG = String(window.MMM_ENGINE_URL || '').replace(/\/+$/, ''), KEY = 'mmm.2fa.pass', pass = '', bc = null, checked = false;
  try { pass = sessionStorage.getItem(KEY) || ''; } catch (e) {}
  try { bc = new BroadcastChannel('mmm-2fa'); } catch (e) {}
  function setPass(p) { pass = p || ''; try { if (pass) sessionStorage.setItem(KEY, pass); else sessionStorage.removeItem(KEY); } catch (e) {} }
  if (bc) {
    bc.onmessage = function (e) {
      var m = e.data || {};
      if (m.ask && pass) bc.postMessage({ pass: pass });
      else if (m.pass && !pass) { setPass(m.pass); if (document.getElementById('mmmLock')) location.reload(); }
      else if (m.lock) { setPass(''); show('lock'); }
    };
    if (!pass) bc.postMessage({ ask: 1 });
  }
  var isApi = function (u) { return ENG && String(u).indexOf(ENG + '/api/') === 0; };

  /* carry the pass on every engine call, and lock the screen when the engine says "locked" */
  var realFetch = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!isApi(url)) return realFetch.call(this, input, init);
    if (pass) { init = Object.assign({}, init || {}); var h = new Headers(init.headers || {}); h.set('X-MMM-2FA', pass); init.headers = h; }
    var p = realFetch.call(this, input, init);
    if (url.indexOf('/api/2fa/') < 0) p.then(function (r) { if (r.status === 401) r.clone().json().then(function (j) { if (j && j.code === 'twofa') { setPass(''); show('lock'); } }).catch(function () {}); }).catch(function () {});
    return p;
  };

  function user() { return window.MMM && window.MMM.user && window.MMM.user(); }
  function call(path, body) {
    var u = user(); if (!u) return Promise.reject(new Error('Log in first.'));
    return u.getIdToken().then(function (tok) { return fetch(ENG + '/api/2fa/' + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined }); })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Something went wrong.'); return j; });
  }

  var CSS = '#mmmLock{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#060b10;font:15px system-ui;color:#c8d3d9}' +
    '#mmmLock .box{width:min(430px,92vw);border:1px solid rgba(62,232,255,.35);border-radius:16px;padding:28px;background:linear-gradient(180deg,#121c24,#0b1218);text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.6)}' +
    '#mmmLock h1{font:700 20px system-ui;color:#eef6f9;margin:10px 0 6px}#mmmLock p{margin:6px 0 14px;color:#9fb0ba;line-height:1.45}' +
    '#mmmLock .ic{font-size:34px}#mmmLock input{width:100%;text-align:center;letter-spacing:.5em;font:700 28px ui-monospace,Menlo,monospace;padding:12px;border-radius:12px;border:1px solid rgba(143,160,170,.4);background:#0a1319;color:#eef6f9;outline:0}' +
    '#mmmLock input:focus{border-color:#3ee8ff}#mmmLock button{margin-top:12px;width:100%;padding:12px;border:0;border-radius:12px;background:#3ee8ff;color:#06222b;font:700 15px system-ui;cursor:pointer}' +
    '#mmmLock button.ghost{background:transparent;color:#9fb0ba;border:1px solid rgba(143,160,170,.3)}#mmmLock .err{color:#f2736a;min-height:20px;margin-top:10px}' +
    '#mmmLock .qr{background:#fff;border-radius:12px;padding:10px;display:inline-block;margin:6px 0}#mmmLock code{display:block;word-break:break-all;font:600 14px ui-monospace,Menlo,monospace;color:#f5c518;margin:6px 0 12px;user-select:all}' +
    '#mmmLock ol{text-align:left;margin:0 0 12px;padding-left:20px;color:#c8d3d9;line-height:1.5}';

  function show(mode, data) {
    var el = document.getElementById('mmmLock');
    if (!el) { var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); el = document.createElement('div'); el.id = 'mmmLock'; document.body.appendChild(el); }
    if (mode === 'lock') {
      el.innerHTML = '<div class="box"><div class="ic">🔒</div><h1>MiniMax OS is locked</h1><p>Open your authenticator app and type the 6-digit code for <b>MiniMax OS</b>.</p>' +
        '<input id="lkCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••"><button type="button" id="lkGo">Unlock</button><div class="err" id="lkErr"></div></div>';
    } else {
      el.innerHTML = '<div class="box"><div class="ic">🛡️</div><h1>Set up the authenticator</h1><ol><li>Open <b>Google Authenticator</b> (or Authy, Microsoft Authenticator) on your phone.</li><li>Press <b>+</b> and scan this square. No camera? Choose "Enter a setup key" and type the key below.</li><li>Type the 6-digit code the app shows.</li></ol>' +
        '<div class="qr" id="lkQr">Loading…</div><code>' + data.secret + '</code><input id="lkCode" inputmode="numeric" maxlength="6" placeholder="••••••"><button type="button" id="lkGo">Turn the lock on</button><button type="button" class="ghost" id="lkCancel">Not now</button><div class="err" id="lkErr"></div></div>';
      var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
      sc.onload = function () { try { var q = window.qrcode(0, 'M'); q.addData(data.uri); q.make(); document.getElementById('lkQr').innerHTML = q.createSvgTag({ cellSize: 5, margin: 2 }); } catch (e) { document.getElementById('lkQr').textContent = 'Type the key below into the app.'; } };
      sc.onerror = function () { document.getElementById('lkQr').textContent = 'Type the key below into the app.'; };
      document.head.appendChild(sc);
    }
    var inp = document.getElementById('lkCode'), go = function () {
      var code = inp.value.replace(/\D/g, ''); if (code.length !== 6) { document.getElementById('lkErr').textContent = 'Type all 6 digits.'; return; }
      document.getElementById('lkGo').disabled = true;
      call('verify', { code: code }).then(function (j) { setPass(j.session); if (bc) bc.postMessage({ pass: j.session }); location.reload(); })
        .catch(function (e) { document.getElementById('lkGo').disabled = false; document.getElementById('lkErr').textContent = e.message; inp.value = ''; inp.focus(); });
    };
    document.getElementById('lkGo').onclick = go;
    inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
    inp.oninput = function () { if (inp.value.replace(/\D/g, '').length === 6) go(); };
    var c = document.getElementById('lkCancel'); if (c) c.onclick = function () { el.remove(); };
    setTimeout(function () { inp.focus(); }, 50);
  }

  /* once the admin is logged in, ask the engine whether the lock is on and open */
  function check() {
    if (checked || !user()) return;
    var tabs = document.getElementById('atabs'); if (!tabs || tabs.hidden) return;
    checked = true;
    call('status').then(function (s) { window.MMMLock.state = s; if (s.enrolled && !s.unlocked) { setPass(''); show('lock'); } }).catch(function () { checked = false; });
  }
  setInterval(check, 800);

  window.MMMLock = {
    state: null,
    status: function () { return call('status').then(function (s) { window.MMMLock.state = s; return s; }); },
    setup: function () { return call('setup', {}).then(function (d) { show('setup', d); }); },
    lockNow: function () { setPass(''); if (bc) bc.postMessage({ lock: 1 }); show('lock'); },
    off: function (code) { return call('off', { code: code }).then(function (r) { setPass(''); return r; }); }
  };
})();
