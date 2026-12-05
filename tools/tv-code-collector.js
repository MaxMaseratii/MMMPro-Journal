/* Pine code collector (Dec 2026). Runs in Max's own Chrome, in a tab on https://www.tradingview.com (he is logged in).
   HOW TO RUN (Claude in Chrome):
     1. Open a NEW tab at https://www.tradingview.com/u/MaxMaserati/
     2. javascript_tool: paste this whole file. It puts one big gold button in the middle of the page.
     3. computer left_click on that button (a real click is needed so Chrome allows the new tab). It opens
        https://www.maxmaserati.com/admin/tv/sink.html, which stores what this script sends.
     4. javascript_tool: `JSON.stringify(window.__mmmSync)` every ~20 s until state is DONE (or STOP / ERROR).
   WHAT IT DOES: lists every script Max has published, and for each version not saved yet reads the source from TradingView,
   locks it in the browser with the hub's public key, and hands the locked blob to the sink. The code never leaves his browser unlocked,
   and never passes through the chat. Published versions never change, so a version already saved is skipped.
   Options: window.__mmmOnly = ['PUB;…', …] before running = only those scripts. */
(function () {
  var SINK = 'https://www.maxmaserati.com', PF = 'https://pine-facade.tradingview.com/pine-facade/';
  var S = window.__mmmSync = { state: 'click the gold button', total: 0, done: 0, skipped: 0, failed: 0, fails: [], err: '' };
  var w = null, pk = null, have = {}, acks = {};
  var ACC = { open_no_auth: 'open source', closed_no_auth: 'protected', closed_needs_auth: 'invite-only' };
  var old = document.getElementById('mmmSyncBtn'); if (old) old.remove();
  var b = document.createElement('button'); b.id = 'mmmSyncBtn'; b.textContent = 'MMM · save my Pine code';
  b.style.cssText = 'position:fixed;z-index:2147483647;left:50%;top:45%;transform:translate(-50%,-50%);padding:30px 48px;font:700 22px system-ui;background:#e8c48f;color:#140d03;border:0;border-radius:14px;cursor:pointer;box-shadow:0 20px 60px rgba(0,0,0,.7)';
  b.onclick = function () { w = window.open(SINK + '/admin/tv/sink.html', 'mmmsink'); b.remove(); S.state = w ? 'sink opened, waiting for the admin login' : 'STOP: Chrome blocked the new tab'; };
  document.body.appendChild(b);

  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function gzip(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer().then(function (a) { return new Uint8Array(a); }); }
  function post(m) { w.postMessage(m, SINK); }
  function sendBlob(doc, k, d, meta) {
    return new Promise(function (ok) { var t = setTimeout(function () { delete acks[doc]; ok({ ok: false, why: 'no answer' }); }, 45000); acks[doc] = function (m) { clearTimeout(t); ok(m); }; post({ t: 'mmm-blob', doc: doc, k: k, d: d, meta: meta }); });
  }
  function getJson(u) { return fetch(u, { credentials: 'include' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }); }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  async function ids() {   /* short page ids (tradingview.com/script/<id>/) for the public scripts, so the hub can match them */
    var map = {}, u = 'https://www.tradingview.com/api/v1/scripts/?username=MaxMaserati', n = 0;
    while (u && n++ < 15) { var j = await getJson(u); (j.results || []).forEach(function (x) { var m = /\/([A-Za-z0-9]{8})(?:_|\.|$)/.exec(String(x.image_url || '')); var id = m ? m[1] : (/^[A-Za-z0-9]{8}$/.test(String(x.image_url || '')) ? x.image_url : ''); if (x.script_id_part && id) map[x.script_id_part] = id; }); u = j.next || null; await sleep(120); }
    return map;
  }
  async function run() {
    S.state = 'reading your list of published scripts';
    var L = await getJson(PF + 'list/?filter=published');
    if (Array.isArray(window.__mmmOnly)) L = L.filter(function (x) { return window.__mmmOnly.indexOf(x.scriptIdPart) >= 0; });
    S.total = L.length;
    var map = {}; try { map = await ids(); } catch (e) {}
    post({ t: 'mmm-ids', ids: map });
    var today = new Date().toISOString().slice(0, 10), enc = new TextEncoder();
    for (var i = 0; i < L.length; i++) {
      var x = L[i], key = String(x.scriptIdPart).replace(/^PUB;/, ''), v = String(x.version), name = String(x.scriptName || '').trim();
      S.state = 'saving ' + (i + 1) + ' of ' + L.length;
      if ((have[key] || []).indexOf(v) >= 0) { S.skipped++; continue; }
      try {
        var j = await getJson(PF + 'get/' + encodeURIComponent(x.scriptIdPart) + '/' + encodeURIComponent(v));
        var code = String(j.source || '').replace(/\r\n/g, '\n');
        if (code.length < 40) throw new Error('no source');
        var sha = hex(await crypto.subtle.digest('SHA-256', enc.encode(code)));
        var body = await gzip(enc.encode(JSON.stringify({ key: key, id: map[x.scriptIdPart] || '', pub: x.scriptIdPart, name: name, ver: v, date: today, from: 'tradingview', code: code })));
        var raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
        var ak = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
        var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, ak, body));
        var d = new Uint8Array(12 + ct.length); d.set(iv); d.set(ct, 12);
        var wk = new Uint8Array(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pk, raw));
        var doc = 'tvc_' + key + '_' + v.replace(/[^A-Za-z0-9.]/g, '-') + '_' + sha.slice(0, 8);
        var a = await sendBlob(doc, b64(wk), b64(d), { key: key, pub: x.scriptIdPart, id: map[x.scriptIdPart] || '', name: name, access: ACC[x.scriptAccess] || '', v: v, date: today, chars: code.length, lines: code.split('\n').length, sha: sha.slice(0, 16) });
        if (a && a.ok) S.done++; else { S.failed++; if (S.fails.length < 12) S.fails.push(name.slice(0, 40) + ' v' + v + ': ' + (a && a.why || '?')); }
      } catch (e) { S.failed++; if (S.fails.length < 12) S.fails.push(name.slice(0, 40) + ' v' + v + ': ' + String(e && e.message || e).slice(0, 40)); }
      await sleep(150);
    }
    S.state = 'writing the list'; post({ t: 'mmm-done' });
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== SINK || !e.data) return; var m = e.data;
    if (m.t === 'mmm-nologin') S.state = 'STOP: not logged in on maxmaserati.com/admin (or not the admin login)' + (m.why ? ' · ' + m.why : '');
    if (m.t === 'mmm-ack' && acks[m.doc]) { var f = acks[m.doc]; delete acks[m.doc]; f(m); }
    if (m.t === 'mmm-saved') { S.state = 'DONE'; S.archive = { scripts: m.scripts, versions: m.versions, err: m.err || '' }; }
    if (m.t === 'mmm-ready' && !pk) {
      have = m.have || {};
      crypto.subtle.importKey('jwk', m.pub, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']).then(function (k) { pk = k; return run(); }).catch(function (er) { S.state = 'ERROR'; S.err = String(er && er.message || er).slice(0, 160); });
    }
  });
})();
