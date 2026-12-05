/* Admin · TradingView hub (Dec 3 2026).
   One row per script: TradingView numbers, Whop status, test verdict, how to use it, Pine code status,
   comments with a reply ready to copy, bug reports and the fixed code ready to paste.
   Data lives ENCRYPTED in /admin/tv/vault.enc (this repo is public). The key is wrapped with the admin master code,
   which only the admin login can read from Firebase. What you tick (posted / published) is saved in Firebase (propEarn/tvhub). */
(function () {
  'use strict';
  var box, D = null, ST = { posted: {}, published: {}, alt: {} }, F = 'All', Q = '', OPEN = null, TOK = null;
  var FS = 'https://firestore.googleapis.com/v1/projects/mmm-pro-journal/databases/(default)/documents/propEarn/tvhub';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (n) { return n == null ? '—' : Number(n).toLocaleString('en-US'); };
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function gcmOpen(keyBytes, buf) {
    return crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']).then(function (k) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, k, buf.slice(12)); });
  }
  function say(h) { box.innerHTML = '<div class="tvh"><p class="tvnote">' + h + '</p></div>'; }

  /* ---------- unlock: Firebase copy of the key first, then the master-code wrap ---------- */
  function fsGet() { return fetch(FS, { headers: { Authorization: 'Bearer ' + TOK } }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function fsSave(extraKey) {
    var f = { state: { stringValue: JSON.stringify(ST) } };
    if (extraKey) f.key = { stringValue: extraKey };
    var mask = Object.keys(f).map(function (k) { return 'updateMask.fieldPaths=' + k; }).join('&');
    return fetch(FS + '?' + mask, { method: 'PATCH', headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: f }) }).catch(function () {});
  }
  function unwrap() {
    return Promise.all([fetch('/admin/tv/key.wrap', { cache: 'no-store' }).then(function (r) { return r.json(); }), window.MMMVip.admin.masters(TOK)]).then(function (r) {
      var w = r[0], list = (r[1] || []).filter(function (m) { return m.status === 'active'; });
      var tryOne = function (i) {
        if (i >= list.length) return Promise.reject(new Error('master'));
        var code = String(list[i].code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        return crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']).then(function (km) {
          return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(w.salt), iterations: w.iter }, km, 256);
        }).then(function (bits) { return gcmOpen(new Uint8Array(bits), b64(w.k)); }).then(function (k) { return new Uint8Array(k); }).catch(function () { return tryOne(i + 1); });
      };
      return tryOne(0);
    });
  }
  var READY = null;
  /* Opens the vault once. Used by the hub page and by the Backtest Terminal (to read saved Pine code). */
  function ensure() {
    if (D) return Promise.resolve(D);
    if (READY) return READY;
    var u = window.MMM && window.MMM.user && window.MMM.user();
    if (!u) return Promise.reject(new Error('login'));
    READY = u.getIdToken().then(function (t) { TOK = t; return fsGet(); }).then(function (doc) {
      var f = doc && doc.fields || {};
      if (f.state && f.state.stringValue) { try { var s = JSON.parse(f.state.stringValue); ST.posted = s.posted || {}; ST.published = s.published || {}; ST.alt = s.alt || {}; } catch (e) {} }
      var saved = f.key && f.key.stringValue;
      var open = function (k) { return fetch('/admin/tv/vault.enc', { cache: 'no-store' }).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return gcmOpen(k, new Uint8Array(b)); }); };
      if (saved) return open(b64(saved)).catch(function () { return unwrap().then(function (k) { fsSave(btoa(String.fromCharCode.apply(null, k))); return open(k); }); });
      return unwrap().then(function (k) { fsSave(btoa(String.fromCharCode.apply(null, k))); return open(k); });
    }).then(function (buf) { D = JSON.parse(new TextDecoder().decode(buf)); return updates(); }).then(function () { return D; });
    READY.catch(function () { READY = null; });
    return READY;
  }
  function load() {
    say('Opening the TradingView hub…');
    ensure().then(function () { draw(); }).catch(function (e) {
      say(e && e.message === 'login' ? 'Log in with your admin email to open the TradingView hub.' : e && e.message === 'notadmin' ? 'This hub opens only for the admin login.' : e && e.message === 'master'
        ? 'The hub key was locked with an older master code. Tell Claude: "re-lock the TradingView hub".' : 'Could not open the hub. Reload the page. If it stays, tell Claude: "the TradingView hub does not open".');
    });
  }

  /* ---------- Pine code archive: every saved version of every script, one encrypted file each (admin/tv/code/) ---------- */
  var CIX = null, CTXT = {}, FSP = 'https://firestore.googleapis.com/v1/projects/mmm-pro-journal/databases/(default)/documents/propEarn/';
  function tokNow() { var u = window.MMM && window.MMM.user && window.MMM.user(); return u ? u.getIdToken() : Promise.reject(new Error('login')); }
  /* Two places hold versions: files in /admin/tv/code/ (added by hand with tools/tv-code-add.mjs) and the private admin storage
     (Firestore propEarn/tvc_…, filled from TradingView by tools/tv-code-collector.js). Both are locked with the same key. */
  function codeIndex() {
    if (CIX) return Promise.resolve(CIX);
    var files = fetch('/admin/tv/code/index.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : { scripts: [] }; }).catch(function () { return { scripts: [] }; });
    var store = tokNow().then(function (t) { return fetch(FSP + 'tvcode_index', { headers: { Authorization: 'Bearer ' + t } }); }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.fields && j.fields.json ? JSON.parse(j.fields.json.stringValue) : { scripts: [] }; }).catch(function () { return { scripts: [] }; });
    return Promise.all([store, files]).then(function (r) {
      var out = { updated: [r[0].updated || '', r[1].updated || ''].sort().pop(), scripts: [] };
      r.forEach(function (ix) { (ix.scripts || []).forEach(function (x) {
        var s = out.scripts.filter(function (q) { return q.key === x.key || (q.pub && q.pub === x.pub) || (q.id && q.id === x.id); })[0];
        if (!s) { s = { key: x.key, id: x.id || '', pub: x.pub || '', name: x.name, access: x.access || '', versions: [] }; out.scripts.push(s); }
        if (!s.id && x.id) s.id = x.id; if (!s.pub && x.pub) s.pub = x.pub;
        (x.versions || []).forEach(function (v) { if (!s.versions.some(function (q) { return q.sha && q.sha === v.sha; })) s.versions.push({ v: v.v, d: v.d, ref: v.f ? v.f : 'fs:' + v.doc, chars: v.chars, lines: v.lines, sha: v.sha, from: v.from }); });
        s.versions.sort(function (p, q) { return (parseFloat(p.v) || 0) - (parseFloat(q.v) || 0) || String(p.d).localeCompare(String(q.d)); });
      }); });
      out.scripts.sort(function (p, q) { return p.name.localeCompare(q.name); });
      CIX = out; return out;
    });
  }
  function norm(n) { return String(n || '').toLowerCase().replace(/@maxmaserati/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function codeFor(ix, s) {
    var L = ix.scripts || [];
    return L.filter(function (x) { return (x.id && x.id === s.id) || (x.pub && s.pub && x.pub === s.pub) || (x.pub && s.sid && x.pub === s.sid); })[0] ||
      (s.name ? L.filter(function (x) { return norm(x.name) === norm(s.name); })[0] : null) || null;
  }
  function gunzip(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
  function codeRead(ref) {
    if (CTXT[ref]) return Promise.resolve(CTXT[ref]);
    var fs = /^fs:/.test(ref);
    var blob = fs ? tokNow().then(function (t) { return fetch(FSP + encodeURIComponent(ref.slice(3)), { headers: { Authorization: 'Bearer ' + t } }); }).then(function (r) { if (!r.ok) throw new Error('read'); return r.json(); })
        .then(function (j) { return { k: j.fields.k.stringValue, d: j.fields.d.stringValue, z: !!(j.fields.z && j.fields.z.stringValue === '1') }; })
      : fetch('/admin/tv/code/' + ref, { cache: 'no-store' }).then(function (r) { return r.json(); });
    return ensure().then(function () {
      if (!D.updKey) throw new Error('nokey');
      return Promise.all([crypto.subtle.importKey('jwk', D.updKey, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']), blob]);
    }).then(function (r) { return crypto.subtle.decrypt({ name: 'RSA-OAEP' }, r[0], b64(r[1].k)).then(function (k) { return gcmOpen(new Uint8Array(k), b64(r[1].d)); }).then(function (buf) { return r[1].z ? gunzip(buf) : buf; });
    }).then(function (buf) { var o = JSON.parse(new TextDecoder().decode(buf)); CTXT[ref] = o; return o; });
  }
  window.MMMTvCode = { index: codeIndex, read: codeRead, find: codeFor };
  function codeCard(s) {
    var el = document.getElementById('tvcode'); if (!el) return;
    codeIndex().then(function (ix) {
      if (!document.getElementById('tvcode')) return;
      var c = codeFor(ix, s), V = c ? c.versions.slice().reverse() : [];
      el.innerHTML = '<h3>Pine code · every saved version' + (V.length ? ' · ' + V.length : '') + '</h3>' + (V.length
        ? '<div class="tw"><table><thead><tr><th>Version</th><th>Saved</th><th class="n">Lines</th><th>From</th><th></th></tr></thead><tbody>' + V.map(function (v, i) {
          return '<tr><td><b>v' + esc(v.v) + '</b>' + (i === 0 ? ' ' + chip('newest', 'ok') : '') + '</td><td>' + esc(v.d) + '</td><td class="n">' + num(v.lines) + '</td><td>' + esc(v.from === 'tradingview' ? 'TradingView' : 'project file') + '</td>' +
            '<td><button type="button" class="btn" data-cv="' + esc(v.ref) + '">Show</button> <button type="button" class="btn gold" data-cc="' + esc(v.ref) + '">Copy code</button></td></tr>'; }).join('') + '</tbody></table></div><div id="tvcv"></div>'
        : '<p class="tvnote">No code saved for this script yet. The daily brain saves every published script and adds a new version each time you publish an update.</p>');
    });
  }

  /* ---------- daily updates written by the scheduled brain (locked with the public key, opened with the key inside the vault) ---------- */
  function updates() {
    if (!D.updKey) return Promise.resolve();
    return fetch('/admin/tv/updates/index.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : { files: [] }; }).then(function (ix) {
      var files = (ix.files || []).slice(-90); if (!files.length) return;
      return crypto.subtle.importKey('jwk', D.updKey, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']).then(function (pk) {
        return files.reduce(function (p, f) {
          return p.then(function () { return fetch('/admin/tv/updates/' + f, { cache: 'no-store' }).then(function (r) { return r.json(); }); }).then(function (j) {
            return crypto.subtle.decrypt({ name: 'RSA-OAEP' }, pk, b64(j.k)).then(function (k) { return gcmOpen(new Uint8Array(k), b64(j.d)); });
          }).then(function (buf) { merge(JSON.parse(new TextDecoder().decode(buf))); }).catch(function () {});
        }, Promise.resolve());
      });
    }).catch(function () {});
  }
  function merge(u) {
    var by = {}; D.scripts.forEach(function (s) { by[s.id] = s; });
    (u.add || []).forEach(function (s) { if (s && s.id && !by[s.id]) { s.inbox = s.inbox || []; s.bugs = s.bugs || []; s.fix = s.fix || null; D.scripts.push(s); by[s.id] = s; } });
    Object.keys(u.scripts || {}).forEach(function (id) { var s = by[id], n = u.scripts[id]; if (s && n) Object.keys(n).forEach(function (k) { s[k] = n[k]; }); });
    if (u.totals) Object.keys(u.totals).forEach(function (k) { D.totals[k] = u.totals[k]; });
    if (u.updated) D.updated = u.updated;
  }

  /* ---------- helpers ---------- */
  var KN = { bug: 'Bug report', request: 'Feature ask', question: 'Question', access: 'Access ask', thanks: 'Thanks' };
  var OPENERS = ['', 'Thank you for the message. ', 'Appreciate you taking the time. ', 'Thanks for using it. '];
  function replyText(c) { var a = ST.alt[c.id] || 0, r = c.r || ''; if (!a) return r; return OPENERS[a % OPENERS.length] + r.replace(/^(Thank you[^.]*\.|Thanks[^.]*\.|Good idea\.|Good point\.|Good catch\.|Yes\.)\s*/, ''); }
  function toAnswer(s) { return s.inbox.filter(function (c) { return c.k !== 'thanks' && !ST.posted[c.id]; }).length; }
  function openBugs(s) { return s.bugs.length; }
  function fixWaiting(s) { return s.fix && !ST.published[s.id + ':' + s.fix.ver]; }
  var FILTERS = [
    ['All', function () { return true; }],
    ['Needs a reply', function (s) { return toAnswer(s) > 0; }],
    ['Bug reported', function (s) { return openBugs(s) > 0; }],
    ['Fix ready to paste', function (s) { return fixWaiting(s); }],
    ['On Whop', function (s) { return s.whop !== 'Not on Whop (free script)'; }],
    ['Not tested', function (s) { return /NOT TESTED|NOT PROVEN/.test(s.verdict); }],
    ['Code not read', function (s) { return /Not read|Not reviewed/.test(s.code); }],
    ['Delete', function (s) { return /^DELETE/.test(s.call); }]
  ];
  function chip(t, tone) { return '<span class="tvc ' + (tone || '') + '">' + esc(t) + '</span>'; }
  function callChip(s) { return !s.call ? '' : chip(s.call.split(' ·')[0], /^DELETE/.test(s.call) ? 'bad' : /^(KEEP|ADD)/.test(s.call) ? 'ok' : ''); }
  function codeChip(s) { return chip(s.code, /^FIX/.test(s.code) ? 'gold' : /Not read|Not reviewed/.test(s.code) ? '' : /clean|Reviewed|Fixed|FIXED/.test(s.code) ? 'ok' : ''); }
  function testChip(s) { var v = s.verdict || 'NOT TESTED'; return chip(v.length > 44 ? v.slice(0, 42) + '…' : v, /^(EDGE|TESTED|LEAD|WATCH)/.test(v) ? 'ok' : /^NO EDGE/.test(v) ? 'bad' : ''); }

  /* ---------- views ---------- */
  function draw() {
    if (OPEN) return detail(D.scripts.filter(function (s) { return s.id === OPEN; })[0]);
    var L = D.scripts, f = FILTERS.filter(function (x) { return x[0] === F; })[0][1];
    var R = L.filter(function (s) { return f(s) && (!Q || (s.name + ' ' + s.verdict + ' ' + s.call).toLowerCase().indexOf(Q) >= 0); });
    var need = L.reduce(function (a, s) { return a + toAnswer(s); }, 0), fixes = L.filter(fixWaiting).length, bugs = L.reduce(function (a, s) { return a + openBugs(s); }, 0);
    var h = '<div class="tvh"><div class="tvk">' +
      '<div><b>' + L.length + '</b><span>scripts · ' + D.totals.listed + ' on your public profile</span></div>' +
      '<div><b>' + num(D.totals.boosts) + '</b><span>boosts · ' + num(D.totals.views) + ' views</span></div>' +
      '<div><b class="bad">' + need + '</b><span>comments to answer (2026) · ' + D.totals.older + ' older not listed</span></div>' +
      '<div><b class="bad">' + bugs + '</b><span>bug reports from users</span></div>' +
      '<div><b class="gold">' + fixes + '</b><span>fixed scripts ready to paste</span></div></div>' +
      '<p class="tvnote">Snapshot of ' + esc(D.updated) + '. Click a script to open its page: numbers, Whop, test, how to use, code, comments, bugs, fix. ' +
      'This page does not talk to TradingView by itself. Tell Claude "refresh the TradingView hub" to pull new comments and boosts.</p>' +
      '<div class="tvf">' + FILTERS.map(function (x) { return '<button type="button" data-f="' + esc(x[0]) + '" class="' + (F === x[0] ? 'on' : '') + '">' + esc(x[0]) + ' <i>' + L.filter(x[1]).length + '</i></button>'; }).join('') +
      '<input id="tvq" type="search" placeholder="Search a script…" value="' + esc(Q) + '"></div>' +
      '<div class="tw"><table><thead><tr><th>Script</th><th>Access</th><th class="n">Boosts</th><th class="n">Views</th><th class="n">To answer</th><th class="n">Bugs</th><th>Whop</th><th>Test</th><th>Pine code</th><th>Call</th></tr></thead><tbody>' +
      R.map(function (s) {
        return '<tr data-o="' + esc(s.id) + '"><td><b>' + esc(s.name) + '</b>' + (s.listed ? '' : ' ' + chip('not on public profile')) + '</td><td>' + esc(s.access) + '</td><td class="n">' + num(s.boosts) + '</td><td class="n">' + num(s.views) + '</td>' +
          '<td class="n">' + (toAnswer(s) ? '<b class="bad">' + toAnswer(s) + '</b>' : '0') + '</td><td class="n">' + (openBugs(s) ? '<b class="bad">' + openBugs(s) + '</b>' : '0') + '</td>' +
          '<td>' + esc(s.whop) + '</td><td>' + testChip(s) + '</td><td>' + codeChip(s) + '</td><td>' + callChip(s) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    box.innerHTML = h;
  }
  function row(k, v) { return v ? '<div class="tvr"><span>' + k + '</span><div>' + v + '</div></div>' : ''; }
  function detail(s) {
    if (!s) { OPEN = null; return draw(); }
    var h = '<div class="tvh"><p><button type="button" class="btn" data-back>← All scripts</button> ' +
      (s.url ? '<a class="btn" href="' + esc(s.url) + '" target="_blank" rel="noopener">Open on TradingView</a> ' : '') +
      '<button type="button" class="btn" data-whop>Open the Whop tab</button></p>' +
      '<h2 class="tvt">' + esc(s.name) + '</h2><div class="tvchips">' + chip(s.access) + chip(s.listed ? 'on your public profile' : 'not on your public profile') + callChip(s) + codeChip(s) + '</div>' +
      '<div class="tvk">' + '<div><b>' + num(s.boosts) + '</b><span>boosts</span></div><div><b>' + num(s.views) + '</b><span>views</span></div><div><b>' + num(s.comments) + '</b><span>comments · ' + s.open + ' never answered</span></div>' +
      '<div><b>' + (s.published || '—') + '</b><span>published</span></div><div><b>' + (s.descLen == null ? '—' : num(s.descLen)) + '</b><span>letters in the description' + (s.descLen != null && s.descLen < 1500 ? ' · THIN' : '') + '</span></div></div>' +
      '<div class="tvcard tvuse"><h3>How to use it · what it is good for</h3>' + row('Made for', esc(s.job)) + row('Good for', esc(s.does)) + row('How to use it', esc(s.how) || 'Not written yet. It needs a test with the real script rule first.') + '</div>' +
      '<div class="tvgrid"><div class="tvcard"><h3>Status</h3>' +
      row('Whop', esc(s.whop) + (s.call ? ' · <b>' + esc(s.call) + '</b>' : '')) +
      row('Script ID', s.pub ? '<code>' + esc(s.pub) + '</code>' : 'not saved yet') +
      row('Backtest', esc(s.verdict || 'NOT TESTED') + (s.test ? ' · test file: ' + esc(s.test) + ' (Backtest Terminal → Tests archive)' : '')) +
      row('Pine code', esc(s.code)) + '</div>';
    h += '<div class="tvcard" id="tvcode"><h3>Pine code · every saved version</h3><p class="tvnote">Looking…</p></div>';
    /* fix */
    h += '<div class="tvcard"><h3>Fix ready to paste</h3>';
    if (s.fix) {
      var key = s.id + ':' + s.fix.ver, done = !!ST.published[key];
      h += '<p><b>' + esc(s.fix.file) + '</b> · ' + esc(s.fix.ver) + ' · ' + num(s.fix.code.length) + ' letters' + (done ? ' ' + chip('you published it', 'ok') : '') + '</p><ul>' + s.fix.what.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' +
        '<p class="tvnote">' + esc(s.fix.status) + '</p>' +
        '<p><button type="button" class="btn gold" data-copy="code">1. Copy the code</button> <button type="button" class="btn" data-copy="note">2. Copy the update note</button> ' +
        '<button type="button" class="btn" data-pub="' + esc(key) + '">' + (done ? 'Mark as NOT published' : '3. I published it') + '</button></p>' +
        '<p class="tvnote">TradingView: open the script in the Pine Editor → select all → paste → Save → Publish script → Update existing. Paste the update note in the box. The first description cannot be edited, the update note is where new text goes.</p>' +
        '<details><summary>Update note text</summary><p>' + esc(s.fix.note) + '</p></details><details><summary>Show the code</summary><pre class="tvpre">' + esc(s.fix.code) + '</pre></details>';
    } else h += '<p class="tvnote">No fix waiting. ' + (/Not read|Not reviewed/.test(s.code) ? 'The real code of this script has not been read yet.' : '') + '</p>';
    h += '</div></div>';
    /* bugs */
    h += '<div class="tvcard"><h3>Bug reports from users · ' + s.bugs.length + '</h3>' + (s.bugs.length ? '<div class="tw"><table><thead><tr><th>Date</th><th>Who</th><th>What they reported</th><th>Status</th></tr></thead><tbody>' +
      s.bugs.map(function (b) { return '<tr><td>' + esc(b.d) + '</td><td>' + esc(b.by) + '</td><td>' + esc(b.t) + '</td><td>' + chip(b.status, /ready/.test(b.status) ? 'gold' : 'bad') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="tvnote">None in the 2026 comments.</p>') + '</div>';
    /* comments */
    h += '<div class="tvcard"><h3>Comments with no reply from you · 2026 · ' + s.inbox.length + '</h3>' + (s.inbox.length ? s.inbox.map(function (c) {
      var posted = !!ST.posted[c.id];
      return '<div class="tvmsg' + (posted ? ' done' : '') + '"><div class="tvmh">' + chip(KN[c.k], c.k === 'bug' ? 'bad' : c.k === 'thanks' ? '' : 'gold') + ' <b>' + esc(c.by) + '</b> · ' + esc(c.d) + (posted ? ' ' + chip('answered', 'ok') : '') + '</div>' +
        '<p class="tvq">' + esc(c.t) + '</p>' + (c.r ? '<p class="tva">' + (c.chk ? chip('check the facts first', 'bad') + ' ' : '') + esc(replyText(c)) + '</p>' +
        '<p><button type="button" class="btn gold" data-reply="' + esc(c.id) + '">Copy reply</button> <button type="button" class="btn" data-alt="' + esc(c.id) + '">Another wording</button> ' : '<p class="tvnote">No reply needed. A boost on the comment is enough.</p><p>') +
        '<button type="button" class="btn" data-post="' + esc(c.id) + '">' + (posted ? 'Mark as NOT answered' : 'I answered it') + '</button></p></div>';
    }).join('') : '<p class="tvnote">Nothing waiting' + (s.open ? '. ' + s.open + ' older comments (2025 and before) were never answered and are not listed here.' : '.') + '</p>') + '</div></div>';
    box.innerHTML = h; window.scrollTo(0, 0); codeCard(s);
  }
  function copy(text, btn) {
    var ok = function () { var t = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(function () { btn.textContent = t; }, 1400); };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(ok, function () { fallback(text); ok(); });
    fallback(text); ok();
  }
  function fallback(text) { var a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); }

  function wire() {
    box.addEventListener('click', function (e) {
      var t = e.target.closest('[data-f],[data-o],[data-back],[data-whop],[data-copy],[data-pub],[data-reply],[data-alt],[data-post],[data-cv],[data-cc]'); if (!t || !D) return;
      if (t.dataset.cc) { t.textContent = 'Opening…'; return codeRead(t.dataset.cc).then(function (o) { t.textContent = 'Copy code'; copy(o.code, t); }, function () { t.textContent = 'Could not open'; }); }
      if (t.dataset.cv) { var pv = document.getElementById('tvcv'); if (pv) { pv.innerHTML = '<p class="tvnote">Opening…</p>'; codeRead(t.dataset.cv).then(function (o) { pv.innerHTML = '<p class="tvnote"><b>' + esc(o.name) + '</b> · v' + esc(o.ver) + ' · saved ' + esc(o.date) + ' · ' + num(o.code.length) + ' letters</p><pre class="tvpre">' + esc(o.code) + '</pre>'; }, function () { pv.innerHTML = '<p class="tvnote">Could not open this version.</p>'; }); } return; }
      var s = OPEN && D.scripts.filter(function (x) { return x.id === OPEN; })[0];
      if (t.dataset.f) { F = t.dataset.f; return draw(); }
      if (t.hasAttribute('data-back')) { OPEN = null; return draw(); }
      if (t.hasAttribute('data-whop')) { if (window.MMMPick) window.MMMPick('whop'); return; }
      if (t.dataset.copy && s && s.fix) return copy(t.dataset.copy === 'code' ? s.fix.code : s.fix.note, t);
      if (t.dataset.pub) { if (ST.published[t.dataset.pub]) delete ST.published[t.dataset.pub]; else ST.published[t.dataset.pub] = 1; fsSave(); return draw(); }
      var c = s && (t.dataset.reply || t.dataset.alt || t.dataset.post) && s.inbox.filter(function (x) { return x.id === (t.dataset.reply || t.dataset.alt || t.dataset.post); })[0];
      if (t.dataset.reply && c) return copy(replyText(c), t);
      if (t.dataset.alt && c) { ST.alt[c.id] = ((ST.alt[c.id] || 0) + 1) % OPENERS.length; fsSave(); return draw(); }
      if (t.dataset.post && c) { if (ST.posted[c.id]) delete ST.posted[c.id]; else ST.posted[c.id] = 1; fsSave(); return draw(); }
      if (t.dataset.o) { OPEN = t.dataset.o; return draw(); }
    });
    box.addEventListener('change', function (e) { if (e.target.id === 'tvq') { Q = e.target.value.toLowerCase().trim(); draw(); } });
  }
  var CSS = '.tvh{display:grid;gap:14px}.tvk{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.tvk>div{border:1px solid var(--rule2);border-radius:8px;padding:12px 14px}' +
    '.tvk b{display:block;font:700 24px/1.1 var(--mono,monospace)}.tvk span{font-size:12.5px;color:var(--mute)}.tvh .bad{color:var(--loss,#f2736a)}.tvh .gold{color:var(--gold,#f5c518)}' +
    '.tvnote{color:var(--mute);font-size:13.5px;line-height:1.5;margin:0}.tvf{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.tvf button{font:600 12.5px var(--sans);background:transparent;color:var(--ink);border:1px solid var(--rule2);border-radius:999px;padding:7px 11px;cursor:pointer}' +
    '.tvf button.on{background:var(--gold,#f5c518);color:var(--pri-fg,#111);border-color:transparent}.tvf button i{font-style:normal;opacity:.7}.tvf input{margin-left:auto;min-width:220px;padding:8px 10px;background:transparent;color:var(--ink);border:1px solid var(--rule2);border-radius:6px}' +
    '.tvh table{width:100%;border-collapse:collapse;font-size:13.5px}.tvh th,.tvh td{padding:8px 10px;border-bottom:1px solid var(--rule);text-align:left;vertical-align:top}.tvh th.n,.tvh td.n{text-align:right;font-family:var(--mono,monospace)}' +
    '.tvh tr[data-o]{cursor:pointer}.tvh tr[data-o]:hover td{background:rgba(245,197,24,.06)}.tvc{display:inline-block;font-size:11.5px;font-weight:600;padding:2px 7px;border-radius:999px;border:1px solid var(--rule2);margin:1px 2px 1px 0;white-space:nowrap}' +
    '.tvc.ok{color:var(--win,#4fd39a);border-color:currentColor}.tvc.bad{color:var(--loss,#f2736a);border-color:currentColor}.tvc.gold{color:var(--gold,#f5c518);border-color:currentColor}' +
    '.tvt{font-size:24px;margin:4px 0}.tvgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:14px}.tvcard{border:1px solid var(--rule2);border-radius:10px;padding:16px;display:grid;gap:10px;align-content:start}.tvcard h3{margin:0;font-size:16px}' +
    '.tvr{display:grid;grid-template-columns:150px 1fr;gap:10px;font-size:13.5px;line-height:1.5}.tvr>span{color:var(--mute)}.tvcard ul{margin:0;padding-left:18px;font-size:13.5px;line-height:1.6;list-style:disc}' +
    '.tvpre{max-height:420px;overflow:auto;font:12px/1.45 var(--mono,monospace);background:rgba(0,0,0,.25);padding:12px;border-radius:6px;white-space:pre}' +
    '.tvmsg{border-top:1px solid var(--rule);padding-top:10px;display:grid;gap:6px}.tvmsg.done{opacity:.55}.tvq{margin:0;font-size:14px;line-height:1.5}.tva{margin:0;font-size:14px;line-height:1.5;border-left:3px solid var(--gold,#f5c518);padding-left:10px}.tvmh{font-size:13px;color:var(--mute)}';

  window.MMMTv = function () {
    box = document.getElementById('tvx'); if (!box) return;
    if (!document.getElementById('tvcss')) { var st = document.createElement('style'); st.id = 'tvcss'; st.textContent = CSS; document.head.appendChild(st); wire(); }
    if (!D) load(); else draw();
  };
})();
