/* Admin · Money tab (MiniMax OS Money Center).
   One place for every pound: UK banks (open banking), Wise, Mercury (US), PayPal, Whop card + sales,
   CSV statements from any other bank, bills found in the mailboxes, a budget planner, reminders
   and "what to do" insights. Talks to the engine (window.MMM_ENGINE_URL) with your admin login. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var BASE = String(window.MMM_ENGINE_URL || '').replace(/\/+$/, '');
  var D = null, VIEW = 'overview', started = false, busy = false, polls = 0, SHOWN = 200, BANKS = null, CSV = null;
  var F = { month: '', src: '', cat: '', q: '', own: false };
  var OPEN = {};
  var RP = { period: '6m', mode: 'out', pick: '' }; // Reports: period, spending / income / net, picked group // categories opened to show each bill / shop
  var BM = monthKey(new Date());
  try { VIEW = localStorage.getItem('mmm.fin.view') || 'overview'; } catch (e) {}

  var CSS = [
    '#fin{--jc:#3ee8ff;--in:#36f1a1;--out:#ff7a86;display:grid;gap:14px;margin-bottom:24px}',
    '#fin [hidden]{display:none!important}#fin *{box-sizing:border-box}#fin>*,#fin .g2>*,#fin .g3>*{min-width:0}',
    '#fin .wp{position:relative;border:1px solid var(--rule);border-radius:6px;padding:16px 18px;background:var(--hud),var(--sheet)}',
    '#fin .lb{font:600 10.5px/1.2 "JetBrains Mono",monospace;letter-spacing:.18em;text-transform:uppercase;color:var(--mute);margin:0 0 10px}',
    '#fin .lb b{color:var(--jc)}#fin h3{margin:0 0 10px;font:700 14px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:#effcff}',
    '#fin .top{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;justify-content:space-between}',
    '#fin .top h2{margin:4px 0 0;font:700 18px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:#effcff}',
    '#fin .st{font:600 11px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}#fin .st b{color:#effcff}',
    '#fin .ks{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}',
    '#fin .k{border:1px solid var(--rule);border-radius:6px;padding:12px 14px;background:var(--hud),var(--sheet)}',
    '#fin .k b{display:block;font:700 23px/1.1 "JetBrains Mono",monospace;color:#f1fdff;text-shadow:0 0 16px rgba(62,232,255,.25);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#fin .k span{display:block;margin-top:6px;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--mute)}',
    '#fin .k i{display:block;font-style:normal;font-size:12px;color:var(--faint);margin-top:3px}',
    '#fin .k.good b{color:var(--win)}#fin .k.bad b{color:var(--loss)}#fin .k.warn b{color:var(--amber)}',
    '#fin .tabs{display:flex;flex-wrap:wrap;gap:6px}',
    '#fin .tabs button,#fin .btn{font:600 11.5px "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;background:transparent;color:var(--mute);border:1px solid var(--rule2);border-radius:4px;padding:8px 12px;cursor:pointer;white-space:nowrap}',
    '#fin .tabs button[aria-selected=true]{background:var(--jc);border-color:var(--jc);color:#02131a;box-shadow:0 0 18px -6px var(--jc)}',
    '#fin .btn:hover,#fin .tabs button:hover{border-color:var(--jc);color:#effcff}#fin .btn.pri{background:var(--jc);color:#02131a;border-color:var(--jc)}#fin .btn.sm{padding:5px 8px;font-size:10.5px}',
    '#fin .btn.dg{color:var(--loss);border-color:rgba(255,93,108,.45)}#fin .btn:disabled{opacity:.5;cursor:wait}',
    '#fin .g2{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;align-items:start}',
    '#fin .g3{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;align-items:start}',
    '@media (max-width:1050px){#fin .g2{grid-template-columns:1fr}}',
    '#fin .ins{display:grid;gap:8px}',
    '#fin .in1{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;padding:11px 12px;border:1px solid var(--rule);border-left:3px solid var(--jc);border-radius:5px;background:rgba(2,8,12,.55)}',
    '#fin .in1 .dot{grid-row:1/3;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font:700 13px "JetBrains Mono",monospace;color:#02131a;background:var(--jc)}',
    '#fin .in1 b{font-size:14.5px;color:#effcff}#fin .in1 p{margin:0;font-size:13.5px;line-height:1.5;color:#b8d3db}',
    '#fin .in1.bad{border-left-color:var(--loss)}#fin .in1.bad .dot{background:var(--loss)}#fin .in1.warn{border-left-color:var(--amber)}#fin .in1.warn .dot{background:var(--amber)}#fin .in1.good{border-left-color:var(--win)}#fin .in1.good .dot{background:var(--win)}',
    '#fin .pods{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}',
    '#fin .pod{border:1px solid var(--rule);border-radius:6px;padding:10px 12px;background:rgba(2,8,12,.55)}',
    '#fin .pod b{display:block;font:700 17px "JetBrains Mono",monospace;color:#effcff}#fin .pod span{display:block;font-size:12.5px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#fin .pod em{font-style:normal;font-size:11.5px;color:var(--faint)}#fin .pod.err b{color:var(--loss);font-size:13px}',
    '#fin .bars{display:grid;gap:9px}',
    '#fin .bar{display:grid;grid-template-columns:minmax(110px,150px) minmax(0,1fr) 118px;gap:10px;align-items:center;font-size:13px;cursor:pointer}',
    '#fin .bar .tr{position:relative;height:10px;border-radius:5px;background:rgba(62,232,255,.08);overflow:hidden}',
    '#fin .bar .fl{position:absolute;inset:0 auto 0 0;border-radius:5px;background:linear-gradient(90deg,rgba(62,232,255,.55),var(--jc))}',
    '#fin .bar .fl.over{background:linear-gradient(90deg,rgba(255,93,108,.6),var(--loss))}#fin .bar .fl.near{background:linear-gradient(90deg,rgba(255,178,62,.6),var(--amber))}',
    '#fin .bar .mk{position:absolute;top:-2px;bottom:-2px;width:2px;background:#effcff;opacity:.75}',
    '#fin .exp{background:none;border:0;color:var(--ink);font:inherit;cursor:pointer;padding:0;text-align:left}#fin .exp:hover{color:var(--jc)}',
    '#fin tr.kid td{background:rgba(62,232,255,.03);font-size:12.5px}#fin tr.kid .kn{padding-left:18px;display:block}#fin tr.kid .sub{padding-left:18px}',
    '#fin .kids{display:grid;gap:4px;margin:-2px 0 8px 18px;padding:8px 10px;border-left:2px solid var(--rule2);background:rgba(62,232,255,.03)}#fin .kr{display:flex;justify-content:space-between;gap:10px;font-size:13px}#fin .kr b{font:600 12.5px "JetBrains Mono",monospace;white-space:nowrap}#fin .kl{font-size:12px;color:var(--jc)}',
    '#fin .bar .v{font:600 12.5px "JetBrains Mono",monospace;color:#cfe3e9;white-space:nowrap;text-align:right}',
    '#fin table{width:100%;border-collapse:collapse;font-size:13px}',
    '#fin th{text-align:left;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--mute);padding:8px;border-bottom:1px solid var(--rule2);white-space:nowrap}',
    '#fin td{padding:7px 8px;border-bottom:1px solid var(--rule);vertical-align:middle}#fin td.n,#fin th.n{text-align:right;font-family:"JetBrains Mono",monospace;white-space:nowrap}',
    '#fin tr:hover td{background:rgba(62,232,255,.04)}#fin .tw{overflow-x:auto}#fin tr.hid td{opacity:.4}',
    '#fin .pos{color:var(--in)}#fin .neg{color:#f2fbfd}#fin .own{color:var(--faint)}#fin .sub{display:block;color:var(--mute);font-size:11.5px}',
    '#fin .tag{display:inline-block;padding:2px 7px;border-radius:3px;font:700 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;background:rgba(62,232,255,.1);color:var(--jc)}',
    '#fin .tag.failed{background:rgba(255,93,108,.15);color:var(--loss)}#fin .tag.upcoming,#fin .tag.email{background:rgba(255,178,62,.14);color:var(--amber)}#fin .tag.refund,#fin .tag.repeat{background:rgba(54,241,161,.12);color:var(--win)}#fin .tag.mine{background:rgba(178,140,255,.15);color:#c9b5ff}',
    '#fin .fl2{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}',
    '#fin input.in,#fin select.in,#fin textarea.in{background:rgba(2,8,12,.85);color:var(--ink);border:1px solid var(--rule2);border-radius:5px;padding:8px 10px;font:13.5px var(--sans);min-width:0}',
    '#fin select.cat{background:transparent;color:var(--ink);border:1px solid transparent;border-radius:4px;padding:3px 4px;font:13px var(--sans);max-width:150px;cursor:pointer}#fin select.cat:hover{border-color:var(--rule2)}',
    '#fin select option{background:#071218;color:var(--ink)}',
    '#fin .in:focus{outline:0;border-color:var(--jc);box-shadow:0 0 0 3px rgba(62,232,255,.12)}#fin input.num{width:110px;text-align:right;font-family:"JetBrains Mono",monospace}',
    '#fin .chk{display:inline-flex;gap:6px;align-items:center;font-size:13px;color:var(--mute);cursor:pointer}',
    '#fin .form{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;align-items:end}#fin .form label{display:grid;gap:4px;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--mute)}',
    '#fin .steps{margin:8px 0 0;padding-left:20px;line-height:1.65;color:#cfe3e9;font-size:13.5px}#fin code{font:12.5px "JetBrains Mono",monospace;color:var(--jc);word-break:break-all}',
    '#fin .card{border:1px solid var(--rule);border-radius:6px;padding:14px;background:rgba(2,8,12,.55)}#fin .card .hd{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:6px}',
    '#fin .card .hd b{font-size:15px;color:#effcff}#fin .ok{color:var(--win)}#fin .bad{color:var(--loss)}#fin .warn{color:var(--amber)}#fin .dim{color:var(--faint)}#fin .mut{color:var(--mute)}',
    '#fin .chart{width:100%;height:190px;display:block}#fin .chart text{font:10.5px "JetBrains Mono",monospace;fill:var(--mute)}',
    '#fin .legend{display:flex;gap:14px;font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}#fin .legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}',
    '#fin .note{font-size:13px;color:var(--mute);line-height:1.55;margin:6px 0 0}#fin .warnbox{border-color:rgba(255,178,62,.5)}',
    '#fin .sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:12px}#fin .sum div{border:1px dashed var(--rule2);border-radius:5px;padding:9px 11px}#fin .sum b{display:block;font:700 18px "JetBrains Mono",monospace;color:#effcff}#fin .sum span{font:600 10.5px "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--mute)}',
    '#fin .pop{position:fixed;z-index:60;min-width:240px;max-width:320px;padding:12px;border:1px solid var(--jc);border-radius:6px;background:#06131a;box-shadow:0 10px 40px rgba(0,0,0,.6)}#fin .pop p{margin:0 0 10px;font-size:13px;color:#cfe3e9}#fin .pop .row{display:flex;gap:6px;flex-wrap:wrap}',
    '.fin-modal{position:fixed;inset:0;z-index:80;background:rgba(1,5,8,.78);display:grid;place-items:center;padding:16px}',
    '.fin-modal .box{width:min(560px,100%);max-height:86vh;display:flex;flex-direction:column;border:1px solid #3ee8ff;border-radius:8px;background:#06131a;box-shadow:0 0 40px -10px #3ee8ff;padding:16px;gap:10px;color:#dcf5fb;font:14px Inter,system-ui,sans-serif}',
    '.fin-modal .box h3{margin:0;font:700 15px Inter,sans-serif;letter-spacing:.1em;text-transform:uppercase}.fin-modal input{background:#020a0e;color:#dcf5fb;border:1px solid rgba(62,232,255,.35);border-radius:5px;padding:9px 10px;font:14px Inter,sans-serif}',
    '.fin-modal .list{overflow:auto;display:grid;gap:4px}.fin-modal .list button{display:flex;gap:10px;align-items:center;text-align:left;background:rgba(62,232,255,.05);color:#dcf5fb;border:1px solid rgba(62,232,255,.15);border-radius:5px;padding:8px 10px;cursor:pointer;font:14px Inter,sans-serif}',
    '.fin-modal .list button:hover{border-color:#3ee8ff}.fin-modal .list img{width:26px;height:26px;object-fit:contain;background:#fff;border-radius:4px}.fin-modal .x{align-self:flex-end;background:none;border:0;color:#7f9aa5;font-size:13px;cursor:pointer}',
    '.fin-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:90;background:#3ee8ff;color:#02131a;font:600 13.5px Inter,sans-serif;padding:10px 16px;border-radius:6px;box-shadow:0 0 24px -4px #3ee8ff;max-width:92vw}.fin-toast.bad{background:#ff5d6c;color:#fff;box-shadow:0 0 24px -4px #ff5d6c}',
    '@media (max-width:640px){#fin .wp{padding:12px}#fin .ks{grid-template-columns:1fr 1fr}#fin .bar{grid-template-columns:96px minmax(0,1fr) auto}#fin .k b{font-size:18px}}'
  ].join('\n');

  /* ---------- helpers ---------- */
  function monthKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function monthName(k, long) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('en-GB', { month: long ? 'long' : 'short', year: 'numeric' }); }
  function addMonths(k, n) { var p = k.split('-'); return monthKey(new Date(+p[0], +p[1] - 1 + n, 1)); }
  function gbp(n, plus) { if (n == null || isNaN(n)) return '—'; var s = '£' + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return n < 0 ? '−' + s : (plus && n > 0 ? '+' + s : s); }
  function gbp0(n) { if (n == null || isNaN(n)) return '—'; return (n < 0 ? '−' : '') + '£' + Math.round(Math.abs(n)).toLocaleString('en-GB'); }
  var SYM = { GBP: '£', USD: '$', EUR: '€' };
  function money(n, cur) { if (n == null) return '—'; var s = SYM[cur] || (cur + ' '); return (n < 0 ? '−' : '') + s + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function day(d) { return d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : ''; }
  function ago(t) { if (!t) return 'never'; var s = Math.round((Date.now() - t) / 1000); if (s < 90) return 'just now'; if (s < 5400) return Math.round(s / 60) + ' min ago'; if (s < 129600) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' days ago'; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function user() { return window.MMM && window.MMM.user && window.MMM.user(); }
  function api(path, body) {
    var u = user();
    if (!u) return Promise.reject(new Error('Log in first.'));
    return u.getIdToken().then(function (tok) {
      return fetch(BASE + '/api' + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    }).then(function (r) { return r.json().catch(function () { return { ok: false, error: 'The engine answered ' + r.status + '. It may be waking up: try again in 30 seconds.' }; }); })
      .then(function (j) { if (!j.ok) throw new Error(j.code === 'notadmin' ? 'This login is not an admin email.' : (j.error || 'Something went wrong.')); return j; });
  }
  function toast(t, bad) {
    var o = document.querySelector('.fin-toast'); if (o) o.remove();
    var el = document.createElement('div'); el.className = 'fin-toast' + (bad ? ' bad' : ''); el.textContent = t;
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, bad ? 5200 : 2600);
  }
  var SPEND = function (r) { return r.cat !== 'Income' && r.cat !== 'Own transfer' && !r.hidden; };
  function spentIn(month, cat) { var s = 0; D.rows.forEach(function (r) { if (SPEND(r) && r.d.slice(0, 7) === month && (!cat || r.cat === cat)) s -= r.gbp; }); return s; }
  function incomeIn(month) { var s = 0; D.rows.forEach(function (r) { if (r.cat === 'Income' && !r.hidden && r.d.slice(0, 7) === month) s += r.gbp; }); return s; }
  // Every bill / shop inside one category: this month, 3-month average, last payment, repeat or not.
  function merchants(cat, month) {
    var m0 = monthKey(new Date()), from = addMonths(m0, -3), g = {};
    D.rows.forEach(function (r) {
      if (r.hidden || r.cat !== cat) return;
      var mk = r.d.slice(0, 7), k = merchantKey(r.n) || r.n.toLowerCase();
      var x = g[k] || (g[k] = { name: r.n, last: '', lastAmt: 0, now: 0, avg: 0, n: 0, src: r.a });
      if (r.d > x.last) { x.last = r.d; x.lastAmt = -r.gbp; x.name = r.n; x.src = r.a; }
      if (mk === month) x.now -= r.gbp;
      if (mk >= from && mk < m0) { x.avg -= r.gbp / 3; x.n++; }
    });
    var rec = {}; (D.recurring || []).forEach(function (q) { rec[q.key] = q; });
    return Object.keys(g).map(function (k) { var x = g[k]; x.rep = rec[k] && !rec[k].stopped ? rec[k] : null; return x; })
      .filter(function (x) { return Math.abs(x.now) > 0.004 || Math.abs(x.avg) > 0.004; })
      .sort(function (a, b) { return Math.max(b.now, b.avg) - Math.max(a.now, a.avg); });
  }
  function spendCats() { return D.cats.filter(function (c) { return c !== 'Income' && c !== 'Own transfer'; }); }
  function avgSpend(cat, n) { var t = 0, m = monthKey(new Date()); for (var i = 1; i <= n; i++) t += spentIn(addMonths(m, -i), cat); return t / n; }
  function merchantKey(n) {
    return String(n || '').toLowerCase().replace(/paypal ?\*|sq ?\*|sumup ?\*|\bpp\*|\bwww\.|\.com|\.co\.uk|\.io/g, ' ').replace(/[0-9#*_/\\.,:;'"()-]+/g, ' ')
      .replace(/\b(london|gb|uk|gbr|usa|us|ltd|limited|inc|llc|plc|card|payment|purchase|pos|visa|debit|contactless)\b/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
  }
  function srcName(id) { var s = (D.sources || []).find(function (x) { return x.id === id; }); if (s) return s.name; var f = (D.imports || []).find(function (x) { return x.id === id; }); return f ? f.label + ' (CSV)' : id; }

  /* ---------- shell ---------- */
  function shell() {
    if (!$('fin-css')) { var st = document.createElement('style'); st.id = 'fin-css'; st.textContent = CSS; document.head.appendChild(st); }
    $('finance').innerHTML = '<div id="fin">' +
      '<div class="wp top"><div><div class="lb">MiniMax OS · <b>Money Center</b></div><h2>Every pound, one screen</h2></div>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="st" id="finSt">Loading…</span><button class="btn pri" id="finSync" type="button">Sync now</button></div></div>' +
      '<div class="ks" id="finK"></div>' +
      '<div class="tabs" role="tablist" id="finTabs">' + [['overview', 'Overview'], ['reports', 'Reports'], ['tx', 'Transactions'], ['budget', 'Budget planner'], ['bills', 'Bills & reminders'], ['connect', 'Connect accounts']].map(function (t) { return '<button type="button" role="tab" data-v="' + t[0] + '" aria-selected="' + (VIEW === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div id="finBody"><div class="wp"><p class="note">Loading your money…</p></div></div></div>';
    $('finTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) go(b.dataset.v); });
    $('finSync').addEventListener('click', function () { sync(true); });
    $('fin').addEventListener('click', onClick);
    $('fin').addEventListener('change', onChange);
    $('fin').addEventListener('input', onInput);
  }
  function go(v) {
    VIEW = v; SHOWN = 200; try { localStorage.setItem('mmm.fin.view', v); } catch (e) {}
    [].forEach.call($('finTabs').children, function (b) { b.setAttribute('aria-selected', b.dataset.v === v); });
    draw();
  }

  /* ---------- data flow ---------- */
  function boot() {
    return api('/fin/boot').then(function (j) { D = j; draw(); return callback(); }).then(function () { return sync(false); })
      .catch(function (e) { $('finBody').innerHTML = '<div class="wp warnbox"><b>Could not load.</b><p class="note">' + esc(e.message) + '</p></div>'; $('finSt').textContent = 'offline'; });
  }
  function sync(force) {
    if (busy) return Promise.resolve();
    busy = true; $('finSync').disabled = true; $('finSync').textContent = 'Syncing…';
    return api('/fin/sync', { force: !!force }).then(function (j) {
      D = j; draw();
      if (j.syncing && polls < 24) { polls++; setTimeout(function () { busy = false; sync(false); }, 10000); }
      else polls = 0;
    }).catch(function (e) { toast(e.message, true); }).then(function () {
      if (!polls) busy = false;
      $('finSync').disabled = false; $('finSync').textContent = 'Sync now';
    });
  }
  // Back from the bank: the page was opened with ?code=…&state=… (kept in sessionStorage by index.html).
  function callback() {
    var cb = null;
    try { cb = JSON.parse(sessionStorage.getItem('mmm.fin.cb') || 'null'); sessionStorage.removeItem('mmm.fin.cb'); } catch (e) {}
    if (!cb) return Promise.resolve();
    if (cb.error) { toast('The bank said: ' + (cb.error_description || cb.error), true); return Promise.resolve(); }
    go('connect');
    if (/^mz/.test(cb.state || '')) {
      toast('Monzo login done. Now open the Monzo app and tap "Allow access to your data".');
      return api('/fin/monzo/finish', { code: cb.code, state: cb.state }).then(function (j) { D = j; draw(); monzoWait(0); }).catch(function (e) { toast(e.message, true); });
    }
    toast('Bank approved. Fetching your accounts…');
    return api('/fin/bank/finish', { code: cb.code, state: cb.state }).then(function (j) {
      D = j; draw(); toast(j.connected.bank + ' connected: ' + j.connected.accounts + ' account' + (j.connected.accounts === 1 ? '' : 's') + '.');
    }).catch(function (e) { toast(e.message, true); });
  }
  // After the Monzo login, Monzo waits for you to tap "Allow" in its app. Keep asking for 4 minutes.
  function monzoWait(n) {
    var s = (D.sources || []).find(function (x) { return x.id === 'monzo'; });
    if (s && s.at && !s.error) { toast('Monzo connected: ' + s.count + ' payments loaded.'); return; }
    if (n > 20) { toast('Monzo still waiting. Tap Allow in the Monzo app, then press Sync now.', true); return; }
    setTimeout(function () { api('/fin/sync', { only: 'monzo', force: true }).then(function (j) { D = j; draw(); monzoWait(n + 1); }).catch(function () { monzoWait(n + 1); }); }, 12000);
  }
  function plan(patch) {
    return api('/fin/plan', patch).then(function (j) { D.plan = j.plan; return api('/fin/boot'); }).then(function (j) { D = j; draw(); });
  }

  /* ---------- drawing ---------- */
  function draw() {
    if (!D) return;
    var m = monthKey(new Date());
    var cash = 0, cashN = 0, other = 0;
    var owe = 0;
    (D.balances || []).forEach(function (b) { if (b.gbp == null) return; if (b.debt) owe -= b.gbp; else if (/whop|paypal|binance/.test(b.src || '')) other += b.gbp; else { cash += b.gbp; cashN++; } });
    var spent = spentIn(m), inc = incomeIn(m);
    var budget = 0; Object.keys(D.plan.budgets || {}).forEach(function (c) { budget += +D.plan.budgets[c] || 0; });
    (D.plan.planned || []).forEach(function (p) { if (p.month === m) budget += +p.amount || 0; });
    var due = 0, now = Date.now(); (D.upcoming || []).forEach(function (u) { var t = Date.parse(u.date + 'T12:00:00'); if (t - now <= 14 * 864e5 && t >= now - 864e5) due += u.gbp || 0; });
    var left = budget ? budget - spent : null;
    $('finK').innerHTML = [
      k(gbp(cash + other), 'All accounts', (cashN ? 'banks ' + gbp0(cash) + ' · Whop/PayPal/Binance ' + gbp0(other) : 'connect a bank to see it') + (owe > 0 ? ' · cards owed ' + gbp0(owe) : ''), ''),
      k(gbp(spent), 'Spent · ' + monthName(m), 'last month ' + gbp0(spentIn(addMonths(m, -1))), ''),
      k(gbp(inc), 'Money in · ' + monthName(m), D.plan.income_target ? 'goal ' + gbp0(D.plan.income_target) : 'Whop sales + bank income', inc >= spent ? 'good' : ''),
      k(left == null ? 'No plan' : gbp(left), 'Left in budget', left == null ? 'set it in Budget planner' : 'plan ' + gbp0(budget), left == null ? '' : left < 0 ? 'bad' : left < budget * 0.15 ? 'warn' : 'good'),
      k(gbp(due), 'Bills · next 14 days', (D.upcoming || []).length + ' reminders', due > cash && cashN ? 'bad' : '')
    ].join('');
    var errs = (D.sources || []).filter(function (s) { return s.error; }).length;
    var last = Math.max.apply(null, [0].concat((D.sources || []).map(function (s) { return s.at || 0; })));
    $('finSt').innerHTML = '<b>' + (D.sources || []).length + '</b> sources · synced <b>' + ago(last) + '</b>' + (errs ? ' · <span class="bad">' + errs + ' need a look</span>' : '') + (D.syncing ? ' · <span class="warn">syncing…</span>' : '');
    var body = $('finBody');
    if (VIEW === 'tx') body.innerHTML = viewTx();
    else if (VIEW === 'budget') body.innerHTML = viewBudget();
    else if (VIEW === 'bills') body.innerHTML = viewBills();
    else if (VIEW === 'connect') body.innerHTML = viewConnect();
    else if (VIEW === 'reports') body.innerHTML = viewReports();
    else body.innerHTML = viewOverview();
  }
  function k(v, l, sub, cls) { return '<div class="k ' + cls + '"><b>' + v + '</b><span>' + esc(l) + '</span><i>' + esc(sub) + '</i></div>'; }

  function viewOverview() {
    var m = monthKey(new Date());
    var ins = (D.insights || []).map(function (x) {
      var icon = { bad: '!', warn: '▲', good: '✓', info: 'i' }[x.level] || 'i';
      var act = x.ref && x.ref.cat ? ' data-gocat="' + esc(x.ref.cat) + '"' : x.ref && x.ref.bank ? ' data-gov="connect"' : x.ref && x.ref.mail ? ' data-gov="bills"' : '';
      return '<div class="in1 ' + x.level + '"' + act + (act ? ' style="cursor:pointer"' : '') + '><span class="dot">' + icon + '</span><b>' + esc(x.title) + '</b><p>' + esc(x.text) + '</p></div>';
    }).join('') || '<p class="note">Connect an account or import a statement and your to-do list shows up here.</p>';
    var pods = (D.balances || []).map(function (b) {
      if (b.amt == null) return '<div class="pod err"><span>' + esc(b.name) + '</span><b>Error</b><em>' + esc(b.error || '') + '</em></div>';
      if (b.debt) { var dd = b.debt; return '<div class="pod"><span title="' + esc(b.sub || '') + '">' + esc(b.name) + ' · owed</span><b class="bad">' + money(-b.amt, b.cur) + '</b><em>' + (dd.min_pay ? 'min ' + money(dd.min_pay, 'GBP') + (dd.min_date ? ' by ' + day(dd.min_date) : '') : '') + (dd.apr ? ' · ' + dd.apr.to + '% APR' : '') + '</em></div>'; }
      return '<div class="pod"><span title="' + esc(b.sub || '') + '">' + esc(b.name) + '</span><b>' + money(b.amt, b.cur) + '</b><em>' + (b.cur !== 'GBP' ? '≈ ' + gbp(b.gbp) : (b.sub ? esc(b.sub) : '&nbsp;')) + (b.pending ? ' · pending ' + money(b.pending, b.cur) : '') + '</em></div>';
    }).join('') || '<p class="note">No accounts yet. Open <a href="#" data-gov="connect">Connect accounts</a>.</p>';
    var cats = spendCats().map(function (c) { return { c: c, s: spentIn(m, c), b: +(D.plan.budgets || {})[c] || 0 }; }).filter(function (x) { return x.s > 0.005 || x.b; }).sort(function (a, b) { return b.s - a.s; });
    var max = Math.max.apply(null, [1].concat(cats.map(function (x) { return Math.max(x.s, x.b); })));
    var bars = cats.map(function (x) {
      var cls = x.b ? (x.s > x.b ? 'over' : x.s > x.b * 0.85 ? 'near' : '') : '';
      var kids = OPEN[x.c] ? '<div class="kids">' + merchants(x.c, m).map(function (y) { return '<div class="kr"><span>' + esc(y.name) + (y.rep ? ' <span class="tag repeat">' + y.rep.every + '</span>' : '') + '<span class="sub">last ' + day(y.last) + ' · avg ' + gbp0(y.avg) + '/month</span></span><b>' + gbp(y.now) + '</b></div>'; }).join('') + '<a href="#" class="kl" data-gocat="' + esc(x.c) + '">See every payment →</a></div>' : '';
      return '<div class="bar" data-exp="' + esc(x.c) + '" title="Click to see each bill"><span>' + (OPEN[x.c] ? '▾ ' : '▸ ') + esc(x.c) + '</span><span class="tr"><span class="fl ' + cls + '" style="width:' + (x.s / max * 100).toFixed(1) + '%"></span>' + (x.b ? '<span class="mk" style="left:' + (x.b / max * 100).toFixed(1) + '%"></span>' : '') + '</span><span class="v">' + gbp0(x.s) + (x.b ? ' <span class="dim">/ ' + gbp0(x.b) + '</span>' : '') + '</span></div>' + kids;
    }).join('') || '<p class="note">No spending this month yet.</p>';
    var up = (D.upcoming || []).slice(0, 6).map(upRow).join('') || '<tr><td class="dim">Nothing coming up.</td></tr>';
    return '<div class="g2"><div class="wp"><div class="lb"><b>What to do</b> · insights</div><div class="ins">' + ins + '</div></div>' +
      '<div style="display:grid;gap:14px"><div class="wp"><div class="lb"><b>Accounts</b> · live balances</div><div class="pods">' + pods + '</div></div>' +
      '<div class="wp"><div class="lb"><b>Coming up</b> · next payments</div><div class="tw"><table>' + up + '</table></div></div></div></div>' +
      '<div class="g2"><div class="wp"><div class="lb"><b>' + monthName(m, true) + '</b> · spending by category (click one to see each bill · white line = budget)</div><div class="bars">' + bars + '</div></div>' +
      '<div class="wp"><div class="lb"><b>6 months</b> · money in vs money out</div>' + chart() + '</div></div>';
  }
  function upRow(u) {
    var lbl = { mine: 'yours', repeat: 'repeat', email: 'email', failed: 'failed' }[u.kind] || u.kind;
    return '<tr><td style="white-space:nowrap">' + day(u.date) + '</td><td>' + esc(u.title) + '<span class="sub">' + esc(u.note || '') + '</span></td><td><span class="tag ' + u.kind + '">' + lbl + '</span></td><td class="n">' + (u.amt != null ? money(u.amt, u.cur) : '') + '</td></tr>';
  }
  function chart() {
    var m = monthKey(new Date()), ms = [];
    for (var i = 5; i >= 0; i--) ms.push(addMonths(m, -i));
    var data = ms.map(function (x) { return { m: x, i: incomeIn(x), o: spentIn(x) }; });
    var max = Math.max.apply(null, [10].concat(data.map(function (d) { return Math.max(d.i, d.o); })));
    var W = 600, H = 190, pad = 26, bw = (W - pad) / ms.length;
    var g = data.map(function (d, i) {
      var x = pad + i * bw, hi = (d.i / max) * (H - 40), ho = (d.o / max) * (H - 40);
      return '<rect x="' + (x + bw * 0.16) + '" y="' + (H - 22 - hi) + '" width="' + bw * 0.3 + '" height="' + hi + '" rx="2" fill="#36f1a1" opacity=".85"><title>In ' + gbp(d.i) + '</title></rect>' +
        '<rect x="' + (x + bw * 0.5) + '" y="' + (H - 22 - ho) + '" width="' + bw * 0.3 + '" height="' + ho + '" rx="2" fill="#3ee8ff" opacity=".85"><title>Out ' + gbp(d.o) + '</title></rect>' +
        '<text x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + monthName(d.m).split(' ')[0] + '</text>';
    }).join('');
    var grid = [0.25, 0.5, 0.75, 1].map(function (f) { var y = H - 22 - f * (H - 40); return '<line x1="' + pad + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="rgba(62,232,255,.1)"/><text x="0" y="' + (y + 3) + '">' + (max * f >= 1000 ? Math.round(max * f / 100) / 10 + 'k' : Math.round(max * f)) + '</text>'; }).join('');
    return '<div class="legend"><span><i style="background:#36f1a1"></i>Money in</span><span><i style="background:#3ee8ff"></i>Money out</span></div><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' + grid + g + '</svg>';
  }

  function filtered() {
    var q = F.q.toLowerCase();
    return D.rows.filter(function (r) {
      if (!F.own && r.cat === 'Own transfer' && F.cat !== 'Own transfer') return false;
      if (F.month && r.d.slice(0, 7) !== F.month) return false;
      if (F.src && r.s !== F.src) return false;
      if (F.cat && r.cat !== F.cat) return false;
      if (q && (r.n + ' ' + (r.x || '') + ' ' + r.a + ' ' + r.cat).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function viewTx() {
    var months = {}; D.rows.forEach(function (r) { months[r.d.slice(0, 7)] = 1; });
    var srcs = {}; D.rows.forEach(function (r) { srcs[r.s] = 1; });
    var list = filtered();
    var tin = 0, tout = 0; list.forEach(function (r) { if (r.hidden || r.cat === 'Own transfer') return; if (r.gbp > 0) tin += r.gbp; else tout -= r.gbp; });
    var opts = function (arr, val, all) { return '<option value="">' + all + '</option>' + arr.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === val ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); };
    var rows = list.slice(0, SHOWN).map(function (r) {
      var cls = r.cat === 'Own transfer' ? 'own' : r.gbp > 0 ? 'pos' : 'neg';
      var catSel = '<select class="cat" data-catfor="' + r.id + '">' + D.cats.map(function (c) { return '<option' + (c === r.cat ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>';
      return '<tr class="' + (r.hidden ? 'hid' : '') + '"><td style="white-space:nowrap">' + day(r.d) + '<span class="sub">' + r.d.slice(0, 4) + '</span></td><td>' + esc(r.n) + '<span class="sub">' + esc(r.a) + (r.x ? ' · ' + esc(r.x) : '') + '</span></td><td>' + catSel + '</td>' +
        '<td class="n ' + cls + '">' + (r.it ? '<span class="sub">' + esc(r.it) + '</span>' : '') + gbp(r.gbp, true) + (r.c !== 'GBP' ? '<span class="sub">' + money(r.amt, r.c) + '</span>' : '') + '</td><td><button class="btn sm" type="button" data-hide="' + r.id + '" data-on="' + (r.hidden ? 0 : 1) + '" title="' + (r.hidden ? 'Count it again' : 'Leave it out of totals') + '">' + (r.hidden ? 'show' : 'hide') + '</button></td></tr>';
    }).join('');
    return '<div class="wp"><div class="fl2">' +
      '<input class="in" id="fQ" placeholder="Search shop, note, account…" value="' + esc(F.q) + '" style="flex:1 1 200px">' +
      '<select class="in" id="fM">' + opts(Object.keys(months).sort().reverse().map(function (x) { return [x, monthName(x, true)]; }), F.month, 'All months') + '</select>' +
      '<select class="in" id="fS">' + opts(Object.keys(srcs).map(function (x) { return [x, srcName(x)]; }), F.src, 'All accounts') + '</select>' +
      '<select class="in" id="fC">' + opts(D.cats.map(function (c) { return [c, c]; }), F.cat, 'All categories') + '</select>' +
      '<label class="chk"><input type="checkbox" id="fO"' + (F.own ? ' checked' : '') + '> moves between my accounts</label>' +
      '<button class="btn" type="button" id="fX">Export CSV</button></div>' +
      '<p class="st" style="margin:0 0 8px"><b>' + list.length + '</b> payments · in <span class="pos">' + gbp(tin) + '</span> · out <b>' + gbp(tout) + '</b> · net ' + gbp(tin - tout, true) + '</p>' +
      '<div class="tw"><table><thead><tr><th>Date</th><th>Paid to / from</th><th>Category</th><th class="n">£</th><th></th></tr></thead><tbody>' + (rows || '<tr><td colspan="5" class="dim">Nothing matches.</td></tr>') + '</tbody></table></div>' +
      (list.length > SHOWN ? '<p style="text-align:center"><button class="btn" type="button" id="fMore">Show more (' + (list.length - SHOWN) + ' left)</button></p>' : '') +
      (D.plan.rules && D.plan.rules.length ? '<details style="margin-top:12px"><summary class="st" style="cursor:pointer">Your category rules (' + D.plan.rules.length + ')</summary><div class="tw"><table>' + D.plan.rules.map(function (r) { return '<tr><td>"' + esc(r.m) + '" → ' + esc(r.c) + '</td><td class="n"><button class="btn sm dg" type="button" data-unrule="' + esc(r.m) + '">remove</button></td></tr>'; }).join('') + '</table></div></details>' : '') +
      '</div>';
  }

  function viewBudget() {
    var m = monthKey(new Date());
    var months = []; for (var i = -2; i <= 6; i++) months.push(addMonths(m, i));
    var B = D.plan.budgets || {};
    var isPast = BM < m, isNow = BM === m;
    var tb = 0, ts = 0;
    var rows = spendCats().map(function (c) {
      var b = +B[c] || 0, s = spentIn(BM, c), a = avgSpend(c, 3);
      tb += b; ts += s;
      var pct = b ? Math.min(100, s / b * 100) : 0, cls = b && s > b ? 'over' : b && s > b * 0.85 ? 'near' : '';
      var open = OPEN[c], kids = '';
      if (open) kids = merchants(c, BM).map(function (x) {
        return '<tr class="kid"><td><span class="kn">' + esc(x.name) + '</span><span class="sub">' + esc(x.src) + ' · last ' + day(x.last) + ' ' + gbp(x.lastAmt) + (x.rep ? ' · <span class="tag repeat">' + x.rep.every + '</span>' : '') + '</span></td><td class="n dim">' + gbp0(x.avg) + '</td><td></td><td class="n">' + (isPast || isNow ? gbp(x.now) : '—') + '</td><td></td><td></td></tr>';
      }).join('') || '<tr class="kid"><td colspan="6" class="dim">No payments in this category yet.</td></tr>';
      return '<tr><td><button type="button" class="exp" data-exp="' + esc(c) + '" aria-expanded="' + !!open + '">' + (open ? '▾' : '▸') + ' ' + esc(c) + '</button></td><td class="n dim">' + gbp0(a) + '</td><td class="n"><input class="in num" data-bud="' + esc(c) + '" inputmode="decimal" value="' + (b || '') + '" placeholder="0"></td>' +
        '<td class="n">' + (isPast || isNow ? gbp(s) : '—') + '</td><td class="n ' + (b && s > b ? 'bad' : 'ok') + '">' + (b ? gbp(b - s) : '') + '</td>' +
        '<td style="min-width:120px"><div class="bar" style="grid-template-columns:1fr;cursor:default"><span class="tr"><span class="fl ' + cls + '" style="width:' + pct.toFixed(1) + '%"></span></span></div></td></tr>' + kids;
    }).join('');
    var planned = (D.plan.planned || []).filter(function (p) { return p.month === BM; });
    var pt = planned.reduce(function (s, p) { return s + (+p.amount || 0); }, 0);
    var avgIn = 0; for (var j = 1; j <= 3; j++) avgIn += incomeIn(addMonths(m, -j)); avgIn /= 3;
    var expIn = +D.plan.income_target || avgIn;
    var keep = expIn - tb - pt;
    return '<div class="g2"><div class="wp"><div class="top" style="margin-bottom:10px"><div class="lb" style="margin:0"><b>Monthly budget</b> · same plan every month</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><select class="in" id="bM">' + months.map(function (x) { return '<option value="' + x + '"' + (x === BM ? ' selected' : '') + '>' + monthName(x, true) + '</option>'; }).join('') + '</select>' +
      '<button class="btn" type="button" id="bAvg">Fill from my average</button><button class="btn pri" type="button" id="bSave">Save budget</button></div></div>' +
      '<div class="tw"><table><thead><tr><th>Category</th><th class="n">3-month avg</th><th class="n">Budget £</th><th class="n">Spent</th><th class="n">Left</th><th></th></tr></thead><tbody>' + rows +
      '<tr><td><b>Total</b></td><td></td><td class="n"><b>' + gbp0(tb) + '</b></td><td class="n"><b>' + (isPast || isNow ? gbp(ts) : '—') + '</b></td><td class="n ' + (tb - ts < 0 ? 'bad' : 'ok') + '"><b>' + (tb ? gbp(tb - ts) : '') + '</b></td><td></td></tr></tbody></table></div>' +
      '<p class="note">Type a number, then press Save. "Fill from my average" puts in what you really spent per month over the last 3 months, rounded up to the next £5.</p></div>' +
      '<div style="display:grid;gap:14px"><div class="wp"><div class="lb"><b>Goals</b> · ' + monthName(BM, true) + '</div>' +
      '<div class="form"><label>Income goal / month<input class="in num" id="gIn" inputmode="decimal" value="' + (D.plan.income_target || '') + '" placeholder="' + Math.round(avgIn) + '"></label><label>Save each month<input class="in num" id="gSv" inputmode="decimal" value="' + (D.plan.savings_target || '') + '" placeholder="0"></label><button class="btn pri" type="button" id="gSave">Save goals</button></div>' +
      '<div class="sum"><div><span>Expected in</span><b>' + gbp0(expIn) + '</b></div><div><span>Budget + planned</span><b>' + gbp0(tb + pt) + '</b></div><div><span>Left to save</span><b class="' + (keep < (+D.plan.savings_target || 0) ? 'bad' : 'ok') + '">' + gbp0(keep) + '</b></div></div>' +
      (D.plan.savings_target && keep < D.plan.savings_target ? '<p class="note bad">To save ' + gbp0(D.plan.savings_target) + ' you need to cut ' + gbp0(D.plan.savings_target - keep) + ' from the plan, or earn more.</p>' : '') + '</div>' +
      '<div class="wp"><div class="lb"><b>Planned one-off costs</b> · ' + monthName(BM, true) + '</div>' +
      '<div class="tw"><table>' + (planned.map(function (p) { return '<tr><td>' + esc(p.title) + '<span class="sub">' + esc(p.cat) + '</span></td><td class="n">' + gbp(+p.amount) + '</td><td class="n"><button class="btn sm dg" type="button" data-unplan="' + p.id + '">remove</button></td></tr>'; }).join('') || '<tr><td class="dim">Nothing planned. Add a trip, a course, a new laptop, a prop firm reset…</td></tr>') + '</table></div>' +
      '<div class="form" style="margin-top:10px"><label>What<input class="in" id="pT" placeholder="New laptop"></label><label>£<input class="in num" id="pA" inputmode="decimal" placeholder="0"></label><label>Category<select class="in" id="pC">' + spendCats().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label><button class="btn pri" type="button" id="pAdd">Add</button></div></div></div></div>';
  }

  function viewBills() {
    var up = (D.upcoming || []).map(function (u) {
      var tools = u.kind === 'mine' ? '<button class="btn sm" type="button" data-rdone="' + u.id + '">' + (u.repeat && u.repeat !== 'none' ? 'paid → next' : 'done') + '</button> <button class="btn sm dg" type="button" data-rdel="' + u.id + '">×</button>' : '';
      return upRow(u).replace('</tr>', '<td class="n">' + tools + '</td></tr>');
    }).join('') || '<tr><td class="dim">Nothing coming up.</td></tr>';
    var rec = (D.recurring || []).filter(function (r) { return !r.stopped; });
    var recT = rec.reduce(function (s, r) { return s + r.monthly_gbp; }, 0);
    var recRows = rec.map(function (r) { return '<tr><td>' + esc(r.name) + '<span class="sub">' + esc(r.cat) + ' · ' + esc(r.source) + '</span></td><td>' + r.every + '</td><td style="white-space:nowrap">' + day(r.next) + '</td><td class="n">' + gbp(r.avg_gbp) + '</td><td class="n">' + gbp(r.monthly_gbp) + '</td></tr>'; }).join('') || '<tr><td class="dim">No repeat payments found yet. They show after 2 payments to the same place.</td></tr>';
    var stopped = (D.recurring || []).filter(function (r) { return r.stopped; });
    var mails = (D.bills || []).slice(0, 60).map(function (b) { return '<tr><td style="white-space:nowrap">' + day(b.date) + '</td><td>' + esc(b.vendor) + '<span class="sub">' + esc(b.subject) + ' · ' + esc(b.account) + '</span></td><td><span class="tag ' + b.kind + '">' + b.kind + '</span>' + (b.due ? '<span class="sub">due ' + day(b.due) + '</span>' : '') + '</td><td class="n">' + (b.amt != null ? money(b.amt, b.cur) : '') + '</td></tr>'; }).join('') || '<tr><td class="dim">No bill emails found yet. Press Sync now.</td></tr>';
    return '<div class="g2"><div style="display:grid;gap:14px"><div class="wp"><div class="lb"><b>Reminders</b> · yours + repeat payments + bills from email</div><div class="tw"><table>' + up + '</table></div>' +
      '<h3 style="margin-top:14px">Add a reminder</h3><div class="form"><label>What<input class="in" id="rT" placeholder="Council tax"></label><label>Date<input class="in" type="date" id="rD" value="' + today() + '"></label><label>Amount<input class="in num" id="rA" inputmode="decimal" placeholder="0"></label>' +
      '<label>Currency<select class="in" id="rC"><option>GBP</option><option>USD</option><option>EUR</option></select></label><label>Repeat<select class="in" id="rR"><option value="none">Once</option><option value="weekly">Every week</option><option value="monthly" selected>Every month</option><option value="yearly">Every year</option></select></label><button class="btn pri" type="button" id="rAdd">Add</button></div></div>' +
      '<div class="wp"><div class="lb"><b>Repeat payments</b> · ' + rec.length + ' active · ' + gbp(recT) + ' a month</div><div class="tw"><table><thead><tr><th>Who</th><th>How often</th><th>Next</th><th class="n">Each</th><th class="n">Per month</th></tr></thead><tbody>' + recRows + '</tbody></table></div>' +
      (stopped.length ? '<p class="note">Stopped (no payment for a while): ' + stopped.map(function (r) { return esc(r.name); }).join(', ') + '.</p>' : '') + '</div></div>' +
      '<div class="wp"><div class="top" style="margin-bottom:8px"><div class="lb" style="margin:0"><b>Bills in your email</b> · last 60 days · 4 inboxes</div><span class="st">checked ' + ago(D.bills_at) + '</span></div>' +
      '<div class="tw"><table><thead><tr><th>Date</th><th>From</th><th>Type</th><th class="n">Amount</th></tr></thead><tbody>' + mails + '</tbody></table></div>' +
      '<p class="note">Red "failed" emails also show as reminders for today. Sync now re-checks the inboxes (at most every 30 min).</p></div></div>';
  }

  function viewConnect() {
    var S = D.setup || {}, SRC = {}; (D.sources || []).forEach(function (s) { SRC[s.id] = s; });
    function state(id) { var s = SRC[id]; if (!s) return ''; return s.error ? '<span class="bad">' + esc(s.error) + '</span>' : '<span class="ok">● live</span> <span class="dim">· ' + s.count + ' payments · ' + ago(s.at) + '</span>'; }
    function card(title, on, html, bad) { return '<div class="card"><div class="hd"><b>' + title + '</b><span class="tag ' + (bad ? 'failed' : on ? 'repeat' : 'upcoming') + '">' + (bad ? 'check' : on ? 'connected' : 'set up') + '</span></div>' + html + '</div>'; }
    function zableCard() {
      var z = (D.balances || []).find(function (b) { return b.src === 'zable'; });
      if (!z || !z.debt || z.debt.balance == null) return state('zable');
      var d = z.debt;
      return '<p class="note"><span class="ok">● read from email</span> <span class="dim">· statement ' + day(d.statement) + '</span></p>' +
        '<p class="note">Owed <b class="bad">' + money(d.balance, 'GBP') + '</b>' + (d.min_pay ? ' · minimum ' + money(d.min_pay, 'GBP') + (d.min_date ? ' by ' + day(d.min_date) : '') : '') + (d.next_pay ? ' · next payment ' + money(d.next_pay, 'GBP') + (d.next_date ? ' on ' + day(d.next_date) : '') : '') + '</p>' +
        (d.apr ? '<p class="note">Interest: ' + d.apr.from + '% → <b class="bad">' + d.apr.to + '%</b>' + (d.apr.on ? ' from ' + day(d.apr.on) : '') + '</p>' : '') +
        (d.failed ? '<p class="note bad">Payment failed ' + day(d.failed.date) + (d.failed.amt ? ' (' + money(d.failed.amt, 'GBP') + ')' : '') + '</p>' : '') +
        '<p class="note dim">Updates each time Zable emails a new statement.</p>';
    }
    var errOf = function (id) { return !!(SRC[id] && SRC[id].error); };
    var env = function (k) { return '<code>' + k + '</code>'; };
    var render = '<a href="https://dashboard.render.com/web/srv-dbtg4arbc2fs73f3plfg/env" target="_blank" rel="noopener">Render → minimax-engine → Environment</a>';
    var banks = (D.banks || []).map(function (b) {
      var s = SRC[b.id] || {}, left = b.valid_until ? Math.round((Date.parse(b.valid_until) - Date.now()) / 864e5) : null;
      return '<div style="border-top:1px solid var(--rule);padding-top:8px;margin-top:8px"><b>' + esc(b.aspsp) + '</b> <span class="dim">' + b.accounts.map(function (a) { return esc(a.name) + (a.tail ? ' ··' + esc(a.tail) : ''); }).join(', ') + '</span><br>' + state(b.id) +
        (left != null ? ' <span class="' + (left < 10 ? 'warn' : 'dim') + '">· link ends in ' + left + ' days</span>' : '') +
        '<div style="margin-top:6px;display:flex;gap:6px"><button class="btn sm" type="button" data-rebank="' + esc(b.aspsp) + '">Reconnect</button><button class="btn sm dg" type="button" data-unbank="' + b.id + '">Remove</button></div></div>';
    }).join('');
    var ukSteps = '<ol class="steps"><li>Open <a href="https://enablebanking.com/cp" target="_blank" rel="noopener">enablebanking.com/cp</a> and sign up (free for your own accounts).</li>' +
      '<li>API applications → Add: environment <b>Production</b>, redirect URL ' + env(S.redirect || 'https://www.maxmaserati.com/admin/') + ', generate the key in the browser. A <b>.pem</b> file downloads.</li>' +
      '<li>On that app press <b>Link accounts</b> and link each UK bank once (free "restricted" mode only reads accounts you linked).</li>' +
      '<li>In ' + render + ' add ' + env('EB_APP_ID') + ' (the application ID) and ' + env('EB_PRIVATE_KEY') + ' (paste the whole .pem text). Save, wait 2 minutes, reload this page.</li></ol>';
    var imports = (D.imports || []).map(function (f) { return '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;border-top:1px solid var(--rule);padding-top:6px;margin-top:6px"><span><b>' + esc(f.label) + '</b> <span class="dim">' + f.n + ' rows · ' + f.cur + ' · ' + ago(f.at) + '</span></span><button class="btn sm dg" type="button" data-unimp="' + f.id + '">remove</button></div>'; }).join('');
    return (S.storage ? '<div class="wp warnbox"><b class="warn">Saving needs one Firestore rule.</b><p class="note">' + esc(S.storage) + '</p><p class="note">Firebase → Firestore → Rules, inside <code>match /databases/{database}/documents {</code> add:</p><pre style="white-space:pre-wrap"><code>match /users/{uid}/finance/{doc} {\n  allow read, write: if request.auth != null &amp;&amp; request.auth.uid == uid;\n}</code></pre></div>' : '') +
      '<div class="g3">' +
      card('🏦 Monzo', !!D.monzo, S.monzo
        ? (D.monzo ? state('monzo') + '<div style="margin-top:8px;display:flex;gap:6px"><button class="btn sm" type="button" id="cMonzo">Reconnect</button><button class="btn sm dg" type="button" id="cMonzoX">Remove</button></div>' : '<p class="note">Log in with Monzo, then tap <b>Allow access to your data</b> in the Monzo app. Read only.</p><button class="btn pri" type="button" id="cMonzo">+ Connect Monzo</button>')
        : '<p class="note">Free with your own Monzo developer key. Read only.</p><ol class="steps"><li>Open <a href="https://developers.monzo.com" target="_blank" rel="noopener">developers.monzo.com</a>, log in with your Monzo email and approve it in the Monzo app.</li><li>Clients → <b>New OAuth Client</b>: name <code>MiniMax Money</code>, redirect URL ' + env(S.redirect || 'https://www.maxmaserati.com/admin/') + ', Confidentiality <b>Confidential</b>. Submit.</li><li>In ' + render + ' add ' + env('MONZO_CLIENT_ID') + ' and ' + env('MONZO_CLIENT_SECRET') + ' from that client. Save, wait 2 minutes, come back here and press Connect Monzo.</li></ol>', errOf('monzo')) +
      card('⭐ Starling', S.starling, S.starling ? state('starling') : '<p class="note">Free personal key from Starling. Read only.</p><ol class="steps"><li>Open <a href="https://developer.starlingbank.com" target="_blank" rel="noopener">developer.starlingbank.com</a>, sign up and link your Starling account.</li><li><b>Personal access</b> → Create token. Tick only the read scopes: <code>account:read</code>, <code>account-list:read</code>, <code>balance:read</code>, <code>transaction:read</code>, <code>savings-goal:read</code>.</li><li>In ' + render + ' add ' + env('STARLING_TOKEN') + '.</li></ol>', errOf('starling')) +
      ((S.banks_uk || (D.banks || []).length) ? card('🇪🇺 EU banks (Enable Banking)', (D.banks || []).length > 0, '<p class="note">For banks in the EU only (Enable Banking has no UK banks).</p><button class="btn pri" type="button" id="cBank">+ Connect a bank</button>' + banks) : '') +
      card('💸 Wise (GBP, USD, EUR)', S.wise, S.wise ? state('wise') + '<p class="note">All balances and card payments. US-dollar account details from Wise work for US clients and payouts.</p>'
        : '<ol class="steps"><li>Wise website → your name → <b>Integrations and tools → API tokens</b>.</li><li>Add a token: <b>Read only</b>. Copy it.</li><li>In ' + render + ' add ' + env('WISE_API_TOKEN') + '.</li></ol><p class="note">No API tokens menu? Some personal accounts do not have it: use the Wise CSV in the import box.</p>', errOf('wise')) +
      card('🅿️ PayPal', S.paypal, S.paypal ? state('paypal') : '<ol class="steps"><li>Needs a PayPal <b>Business</b> account (free upgrade in PayPal settings).</li><li><a href="https://developer.paypal.com/dashboard/applications/live" target="_blank" rel="noopener">developer.paypal.com</a> → Apps & Credentials → <b>Live</b> → Create App.</li><li>In the app tick <b>Transaction search</b>, save. Copy Client ID and Secret.</li><li>In ' + render + ' add ' + env('PAYPAL_CLIENT_ID') + ' and ' + env('PAYPAL_SECRET') + '. PayPal can take up to 9 hours to turn on Transaction search.</li></ol>', errOf('paypal')) +
      card('🟧 Whop card + sales', S.whop, S.whop ? '<p class="note">Card: ' + state('whopcard') + '</p><p class="note">Sales: ' + state('whopsales') + '</p><p class="note">If the card shows an error, give the Whop API key the card read permission in Whop → Developer.</p>' : '<p class="note">Add ' + env('WHOP_API_KEY') + ' on Render.</p>', errOf('whopcard') || errOf('whopsales')) +
      card('🟡 Binance (UK)', S.binance, S.binance ? state('binance') + '<p class="note">Deposits, Binance Pay and P2P. Coins are shown in dollars. Crypto received counts as indicator sales; you can change any payer in Reports.</p>'
        : '<p class="note">Binance blocks US servers, so it goes through your free relay in Frankfurt. Read only.</p><ol class="steps"><li>Binance app or website → Profile → <b>API Management</b> → Create API → <b>System generated</b>, name <code>MiniMax Money</code>.</li><li>Leave <b>only "Enable Reading"</b> ticked. Never tick trading or withdrawals.</li><li>IP access: <b>Unrestricted</b> (read only), or restrict to the relay later.</li><li>In ' + render + ' add ' + env('BINANCE_API_KEY') + ' and ' + env('BINANCE_API_SECRET') + '. ' + env('BINANCE_RELAY_URL') + ' is already set.</li></ol>', errOf('binance')) +
      card('💳 Zable credit card', !!SRC.zable && !SRC.zable.error, SRC.zable ? zableCard() : '<p class="note">Zable has no API. It is read from the Zable statement and payment emails in your inboxes.</p>', errOf('zable')) +
      (S.mercury ? card('🇺🇸 US bank (Mercury)', S.mercury, S.mercury ? state('mercury') : '<p class="note">US banks that open accounts for UK people from abroad: <b>Mercury</b> (with a US LLC), <b>Wise USD</b> and <b>Revolut</b> USD details, <b>Payoneer</b>. Chase, Bank of America and Wells Fargo want a US address.</p><ol class="steps"><li>Mercury → Settings → <b>API tokens</b> → Read only.</li><li>In ' + render + ' add ' + env('MERCURY_API_TOKEN') + '.</li></ol><p class="note">Any other US bank: download its CSV and import it below.</p>', errOf('mercury')) : '') +
      card('📄 Import a statement (any bank)', (D.imports || []).length > 0, '<p class="note">For banks with no free key. Download a CSV once a month and drop it here. Same rows never count twice.</p><ul class="steps" style="margin-bottom:8px"><li><b>Revolut</b>: app → account → ⋯ → Statement → Excel/CSV.</li><li><b>Amex UK</b>: americanexpress.co.uk → Statements &amp; activity → Download → CSV. Tick "spending shows as plus".</li><li><b>Binance</b> (if you skip the key): Wallet → Transaction History → Export → CSV.</li></ul>' +
        '<div class="form"><label>Account name<input class="in" id="iL" placeholder="Chase US"></label><label>Currency<select class="in" id="iC"><option>GBP</option><option>USD</option><option>EUR</option></select></label><label>CSV file<input class="in" type="file" id="iF" accept=".csv,text/csv"></label></div>' +
        '<label class="chk" style="margin-top:8px"><input type="checkbox" id="iFlip"> spending shows as plus (credit cards)</label><div id="iPrev"></div>' + imports) +
      card('✉️ Bills from email', S.mail > 0, '<p class="note">' + S.mail + ' inboxes are read for receipts, renewals and failed payments. Checked ' + ago(D.bills_at) + '.</p>') +
      '</div><div class="wp"><p class="note">Money in other currencies is shown in pounds at today\'s rate' + (D.fx && D.fx.live ? ' (European Central Bank: £1 = $' + (+D.fx.USD).toFixed(3) + ' = €' + (+D.fx.EUR).toFixed(3) + ')' : '') + '. Moves between your own accounts (bank → Wise, PayPal top-ups, Whop payouts) are tagged "Own transfer" and left out of spending.</p></div>';
  }


  /* ---------- Reports (like Emma): pick a period, see spending / income / net, groups, shops, trading and business ---------- */
  var PERIODS = [['1m', 'This month'], ['last', 'Last month'], ['3m', '3 months'], ['6m', '6 months'], ['12m', '12 months'], ['ytd', 'This year'], ['all', 'All time']];
  function periodRange(p) {
    var m = monthKey(new Date());
    if (p === '1m') return [m, m];
    if (p === 'last') { var l = addMonths(m, -1); return [l, l]; }
    if (p === '3m') return [addMonths(m, -2), m];
    if (p === '6m') return [addMonths(m, -5), m];
    if (p === '12m') return [addMonths(m, -11), m];
    if (p === 'ytd') return [m.slice(0, 4) + '-01', m];
    var first = D.rows.length ? D.rows[D.rows.length - 1].d.slice(0, 7) : m;
    return [first, m];
  }
  function monthsBetween(a, b) { var out = [], x = a; while (x <= b && out.length < 120) { out.push(x); x = addMonths(x, 1); } return out; }
  var PROP_OUT = function (r) { return r.cat === 'Prop firms'; };
  var BIZ_COST = function (r) { return r.cat === 'AI tools' || r.cat === 'Websites & tools' || r.cat === 'Trading tools'; };
  function viewReports() {
    var rg = periodRange(RP.period), ms = monthsBetween(rg[0], rg[1]);
    var rows = D.rows.filter(function (r) { var mk = r.d.slice(0, 7); return !r.hidden && r.gbp && mk >= rg[0] && mk <= rg[1] && r.cat !== 'Own transfer'; });
    var inc = rows.filter(function (r) { return r.cat === 'Income'; }), out = rows.filter(function (r) { return r.cat !== 'Income'; });
    var tIn = inc.reduce(function (s, r) { return s + r.gbp; }, 0), tOut = -out.reduce(function (s, r) { return s + r.gbp; }, 0), net = tIn - tOut;
    var nM = Math.max(1, ms.length);
    var mode = RP.mode;
    var list = mode === 'in' ? inc : out;
    var keyOf = mode === 'in' ? function (r) { return r.it || 'Other income'; } : function (r) { return r.cat; };
    var groups = {}; list.forEach(function (r) { var k = keyOf(r); groups[k] = (groups[k] || 0) + Math.abs(r.gbp); });
    var gl = Object.keys(groups).map(function (k) { return [k, groups[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var gTot = gl.reduce(function (s, x) { return s + x[1]; }, 0) || 1;
    var pick = RP.pick && groups[RP.pick] ? RP.pick : '';
    var shops = {}; list.filter(function (r) { return !pick || keyOf(r) === pick; }).forEach(function (r) { var k = merchantKey(r.n) || r.n.toLowerCase(); var x = shops[k] || (shops[k] = { n: r.n, t: 0, c: 0, last: '', it: r.it }); x.t += Math.abs(r.gbp); x.c++; if (r.d > x.last) { x.last = r.d; x.n = r.n; } });
    var sl = Object.keys(shops).map(function (k) { return shops[k]; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 20);
    // monthly series
    var ser = ms.map(function (mk) {
      var i = 0, o = 0, po = 0, pi = 0, bi = 0, bo = 0;
      rows.forEach(function (r) {
        if (r.d.slice(0, 7) !== mk) return;
        if (r.cat === 'Income') { i += r.gbp; if (r.it === 'Prop firm payouts') pi += r.gbp; if (r.it === 'Indicator & course sales') bi += r.gbp; }
        else { o -= r.gbp; if (PROP_OUT(r)) po -= r.gbp; if (BIZ_COST(r)) bo -= r.gbp; }
      });
      return { m: mk, i: i, o: o, po: po, pi: pi, bi: bi, bo: bo };
    });
    var sum = function (k) { return ser.reduce(function (s, x) { return s + x[k]; }, 0); };
    var propCost = sum('po'), propPay = sum('pi'), bizIn = sum('bi'), bizCost = sum('bo');
    // habits
    var wd = [0, 0, 0, 0, 0, 0, 0], days = {};
    out.forEach(function (r) { var d = new Date(r.d + 'T12:00:00'); wd[d.getDay()] -= r.gbp; days[r.d] = 1; });
    var big = out.slice().sort(function (a, b) { return a.gbp - b.gbp; }).slice(0, 8);
    var subs = (D.recurring || []).filter(function (q) { return !q.stopped; });
    var subT = subs.reduce(function (s, q) { return s + q.monthly_gbp; }, 0);
    var dn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], wmax = Math.max.apply(null, wd.concat([1]));
    var colour = function (i) { return ['#3ee8ff', '#36f1a1', '#ffb23e', '#c9b5ff', '#ff7a86', '#7ff3ff', '#f5c518', '#8fd3ff', '#b3ff7a', '#ff9de2', '#9aa7ff', '#ffd27a', '#6ee7c8', '#f08f5a'][i % 14]; };
    var donut = (function () {
      var C = 2 * Math.PI * 54, off = 0;
      return '<svg viewBox="0 0 140 140" width="150" height="150" style="flex:none">' + gl.slice(0, 14).map(function (g, i) {
        var len = Math.max(0.5, g[1] / gTot * C - 1.5), sg = '<circle cx="70" cy="70" r="54" fill="none" stroke="' + colour(i) + '" stroke-width="18" stroke-dasharray="' + len.toFixed(1) + ' ' + (C - len).toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 70 70)"><title>' + esc(g[0]) + ' ' + gbp0(g[1]) + '</title></circle>';
        off += g[1] / gTot * C; return sg;
      }).join('') + '<text x="70" y="66" text-anchor="middle" style="font:700 15px JetBrains Mono,monospace;fill:#effcff">' + gbp0(mode === 'in' ? tIn : tOut) + '</text><text x="70" y="84" text-anchor="middle" style="font:600 9px JetBrains Mono,monospace;fill:#7f9aa5;letter-spacing:.1em">' + (mode === 'in' ? 'MONEY IN' : 'SPENT') + '</text></svg>';
    })();
    var bars = function (vals, cols, labels) {
      var W = 600, H = 170, pad = 30, max = Math.max.apply(null, [10].concat(vals.flat ? vals.flat() : [].concat.apply([], vals))), bw = (W - pad) / Math.max(1, vals.length), k = vals[0].length;
      var g = vals.map(function (v, i) {
        var x = pad + i * bw;
        return v.map(function (y, j) { var h = Math.max(0, y) / max * (H - 36); return '<rect x="' + (x + bw * 0.12 + j * bw * 0.76 / k) + '" y="' + (H - 20 - h) + '" width="' + (bw * 0.76 / k - 2) + '" height="' + h + '" rx="2" fill="' + cols[j] + '"><title>' + labels[j] + ' ' + gbp(y) + '</title></rect>'; }).join('') +
          (vals.length <= 14 || i % 2 === 0 ? '<text x="' + (x + bw / 2) + '" y="' + (H - 5) + '" text-anchor="middle">' + monthName(ms[i]).split(' ')[0].slice(0, 3) + (ms[i].slice(5) === '01' ? ' ' + ms[i].slice(2, 4) : '') + '</text>' : '');
      }).join('');
      var grid = [0.5, 1].map(function (f) { var y = H - 20 - f * (H - 36); return '<line x1="' + pad + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="rgba(62,232,255,.1)"/><text x="0" y="' + (y + 3) + '">' + (max * f >= 1000 ? (max * f / 1000).toFixed(1) + 'k' : Math.round(max * f)) + '</text>'; }).join('');
      return '<div class="legend">' + labels.map(function (l, j) { return '<span><i style="background:' + cols[j] + '"></i>' + l + '</span>'; }).join('') + '</div><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' + grid + g + '</svg>';
    };
    var seg = function (id, items, val) { return '<div class="tabs">' + items.map(function (x) { return '<button type="button" data-' + id + '="' + x[0] + '" aria-selected="' + (x[0] === val) + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
    return '<div class="wp"><div class="top">' + seg('rp', PERIODS, RP.period) + seg('rm', [['out', 'Spending'], ['in', 'Income'], ['net', 'Net']], RP.mode) + '</div>' +
      '<div class="sum"><div><span>Money in</span><b class="ok">' + gbp0(tIn) + '</b><span>' + gbp0(tIn / nM) + ' / month</span></div><div><span>Money out</span><b>' + gbp0(tOut) + '</b><span>' + gbp0(tOut / nM) + ' / month</span></div><div><span>Kept</span><b class="' + (net >= 0 ? 'ok' : 'bad') + '">' + gbp0(net) + '</b><span>' + (tIn ? Math.round(net / tIn * 100) : 0) + '% of income</span></div><div><span>Repeat payments</span><b>' + gbp0(subT) + '</b><span>' + subs.length + ' per month</span></div></div></div>' +
      (mode === 'net'
        ? '<div class="wp"><div class="lb"><b>Money in vs out</b> · each month</div>' + bars(ser.map(function (x) { return [x.i, x.o]; }), ['#36f1a1', '#3ee8ff'], ['Money in', 'Money out']) +
          '<div class="tw"><table><thead><tr><th>Month</th><th class="n">In</th><th class="n">Out</th><th class="n">Kept</th></tr></thead><tbody>' + ser.slice().reverse().map(function (x) { return '<tr><td>' + monthName(x.m, true) + '</td><td class="n pos">' + gbp(x.i) + '</td><td class="n">' + gbp(x.o) + '</td><td class="n ' + (x.i - x.o >= 0 ? 'ok' : 'bad') + '">' + gbp(x.i - x.o, true) + '</td></tr>'; }).join('') + '</tbody></table></div></div>'
        : '<div class="g2"><div class="wp"><div class="lb"><b>' + (mode === 'in' ? 'Where money comes from' : 'Where money goes') + '</b> · click one to see who</div><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + donut + '<div class="bars" style="flex:1;min-width:240px">' +
          gl.map(function (g, i) { return '<div class="bar" data-rpick="' + esc(g[0]) + '" style="grid-template-columns:minmax(110px,170px) minmax(0,1fr) 120px' + (pick === g[0] ? ';color:var(--jc)' : '') + '"><span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:' + colour(i) + ';margin-right:6px"></i>' + esc(g[0]) + '</span><span class="tr"><span class="fl" style="width:' + (g[1] / gl[0][1] * 100).toFixed(1) + '%;background:' + colour(i) + '"></span></span><span class="v">' + gbp0(g[1]) + ' <span class="dim">' + Math.round(g[1] / gTot * 100) + '%</span></span></div>'; }).join('') +
          '</div></div></div><div class="wp"><div class="lb"><b>' + (pick ? esc(pick) : (mode === 'in' ? 'Top payers' : 'Top shops & bills')) + '</b>' + (pick ? ' · <a href="#" data-rpick="">show all</a>' : '') + '</div><div class="tw"><table><thead><tr><th>Who</th><th class="n">Times</th><th class="n">Total</th><th class="n">Per month</th></tr></thead><tbody>' +
          sl.map(function (x) { return '<tr><td>' + esc(x.n) + '<span class="sub">last ' + day(x.last) + '</span>' + (mode === 'in' ? '<select class="cat" data-itype="' + esc(x.n) + '">' + (D.itypes || []).map(function (t) { return '<option' + (t === x.it ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' : '') + '</td><td class="n">' + x.c + '</td><td class="n">' + gbp(x.t) + '</td><td class="n dim">' + gbp(x.t / nM) + '</td></tr>'; }).join('') + '</tbody></table></div></div></div>' +
          '<div class="wp"><div class="lb"><b>' + (mode === 'in' ? 'Income' : 'Spending') + ' each month</b></div>' + bars(ser.map(function (x) { return [mode === 'in' ? x.i : x.o]; }), [mode === 'in' ? '#36f1a1' : '#3ee8ff'], [mode === 'in' ? 'Money in' : 'Money out']) + '</div>') +
      '<div class="g2"><div class="wp"><div class="lb"><b>Prop firms</b> · what they cost vs what they paid you</div>' + bars(ser.map(function (x) { return [x.po, x.pi]; }), ['#ff7a86', '#36f1a1'], ['Fees & resets', 'Payouts']) +
        '<div class="sum"><div><span>Paid to prop firms</span><b class="bad">' + gbp0(propCost) + '</b></div><div><span>Payouts received</span><b class="ok">' + gbp0(propPay) + '</b></div><div><span>Prop result</span><b class="' + (propPay - propCost >= 0 ? 'ok' : 'bad') + '">' + gbp0(propPay - propCost) + '</b></div></div>' +
        '<p class="note">' + (propCost && !propPay ? 'No payout in this period yet. Every account bought is money out until a payout comes.' : propPay >= propCost ? 'Payouts cover the fees: keep the same number of accounts.' : 'Fees are bigger than payouts: run fewer accounts until a payout lands.') + '</p></div>' +
      '<div class="wp"><div class="lb"><b>MMM business</b> · indicator & course income vs tools</div>' + bars(ser.map(function (x) { return [x.bi, x.bo]; }), ['#36f1a1', '#ffb23e'], ['Sales (Whop, PayPal, Binance)', 'AI, websites, trading tools']) +
        '<div class="sum"><div><span>Sales</span><b class="ok">' + gbp0(bizIn) + '</b></div><div><span>Tools</span><b>' + gbp0(bizCost) + '</b></div><div><span>Business profit</span><b class="' + (bizIn - bizCost >= 0 ? 'ok' : 'bad') + '">' + gbp0(bizIn - bizCost) + '</b></div></div></div></div>' +
      '<div class="g2"><div class="wp"><div class="lb"><b>Habits</b> · which days you spend</div><div class="bars">' + wd.map(function (v, i) { return '<div class="bar" style="grid-template-columns:50px minmax(0,1fr) 90px;cursor:default"><span>' + dn[i] + '</span><span class="tr"><span class="fl" style="width:' + (v / wmax * 100).toFixed(1) + '%"></span></span><span class="v">' + gbp0(v) + '</span></div>'; }).join('') + '</div><p class="note">Average spend per day with spending: ' + gbp(tOut / Math.max(1, Object.keys(days).length)) + '.</p></div>' +
      '<div class="wp"><div class="lb"><b>Biggest payments</b> · this period</div><div class="tw"><table>' + big.map(function (r) { return '<tr><td>' + day(r.d) + '</td><td>' + esc(r.n) + '<span class="sub">' + esc(r.cat) + ' · ' + esc(r.a) + '</span></td><td class="n">' + gbp(r.gbp) + '</td></tr>'; }).join('') + '</table></div></div></div>';
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    text = text.replace(/^﻿/, '');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',' || c === ';' && text.indexOf(',') < 0) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.join('').trim()) rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.join('').trim()) rows.push(row);
    return rows;
  }
  function pickCol(head, res) { for (var i = 0; i < res.length; i++) for (var j = 0; j < head.length; j++) if (res[i].test(head[j])) return j; return -1; }
  function toNum(s) { s = String(s || '').trim(); if (!s) return 0; var neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s) || /\bDR\b/i.test(s); var n = parseFloat(s.replace(/[^0-9.]/g, '')); return isNaN(n) ? 0 : neg ? -n : n; }
  function readCsv(text, cur, flip) {
    var all = parseCSV(text);
    var hi = 0; for (var i = 0; i < Math.min(all.length, 15); i++) if (all[i].some(function (h) { return /date/i.test(h); })) { hi = i; break; }
    var head = all[hi].map(function (h) { return h.trim().toLowerCase(); }), body = all.slice(hi + 1);
    var cD = pickCol(head, [/^(transaction |posted |posting |booking |trans\.? )?date$/, /date/]);
    var cN = pickCol(head, [/^description$/, /^(payee|merchant|name|counter ?party|narrative|transaction description)$/, /description|payee|merchant|narrative|memo/, /name|details|reference/]);
    var cA = pickCol(head, [/^amount$/, /^(amount|value)\b/, /amount/]);
    var cOut = pickCol(head, [/paid out|money out|debit|withdrawal|spent/]);
    var cIn = pickCol(head, [/paid in|money in|credit|deposit|received/]);
    var cC = pickCol(head, [/^currency$/, /currency/]);
    var cCoin = pickCol(head, [/^coin$/, /^asset$/]), cType = pickCol(head, [/^type$/, /operation/]), cStatus = pickCol(head, [/^status$/]);
    if (cD < 0 || (cA < 0 && cOut < 0 && cIn < 0)) throw new Error('Could not find the date and amount columns. Headers found: ' + head.join(', '));
    var dates = body.map(function (r) { return String(r[cD] || '').trim(); }).filter(Boolean);
    var dmy = cur !== 'USD';
    dates.forEach(function (d) { var m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(d); if (m) { if (+m[1] > 12) dmy = true; else if (+m[2] > 12) dmy = false; } });
    function isoDate(s) {
      s = String(s || '').trim(); var m;
      if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
      if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(s))) { var y = m[3].length === 2 ? '20' + m[3] : m[3]; var dd = dmy ? m[1] : m[2], mm = dmy ? m[2] : m[1]; return y + '-' + mm.padStart(2, '0') + '-' + dd.padStart(2, '0'); }
      var t = Date.parse(s); if (!isNaN(t)) { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
      return null;
    }
    return body.map(function (r) {
      var amt = cA >= 0 && String(r[cA] || '').trim() ? toNum(r[cA]) : toNum(r[cIn]) - Math.abs(toNum(r[cOut]));
      if (flip) amt = -amt;
      var cur = cC >= 0 ? String(r[cC] || '').trim().toUpperCase() : (cCoin >= 0 ? String(r[cCoin] || '').trim().toUpperCase() : undefined);
      if (cur && /^(USDT|USDC|BUSD|FDUSD|DAI|TUSD|USDP)$/.test(cur)) cur = 'USD';
      if (cur && !/^[A-Z]{3}$/.test(cur)) return null; // a coin like BTC: no fixed price, skipped
      var nm = cN >= 0 ? String(r[cN] || '').trim() : (cCoin >= 0 ? 'Binance ' + (cType >= 0 ? String(r[cType] || '').trim() + ' ' : '') + String(r[cCoin] || '').trim() : 'Payment');
      if (cStatus >= 0 && /fail|cancel|reject/i.test(String(r[cStatus] || ''))) return null;
      return { date: isoDate(r[cD]), name: nm, amount: Math.round(amt * 100) / 100, cur: cur };
    }).filter(function (x) { return x && x.date && x.amount; });
  }

  /* ---------- bank picker ---------- */
  function bankPicker(preset) {
    var wrap = document.createElement('div'); wrap.className = 'fin-modal';
    wrap.innerHTML = '<div class="box"><button class="x" type="button">close ✕</button><h3>Pick your bank</h3><input placeholder="Search: Barclays, Monzo, HSBC…" autofocus><div class="list"><p>Loading banks…</p></div><p style="margin:0;font-size:12.5px;color:#7f9aa5">You log in on your bank\'s own page or app. This site never sees your password. Access is read only.</p></div>';
    document.body.appendChild(wrap);
    var inp = wrap.querySelector('input'), list = wrap.querySelector('.list');
    var close = function () { wrap.remove(); };
    wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target.closest('.x')) close(); });
    function show() {
      var q = inp.value.trim().toLowerCase();
      list.innerHTML = (BANKS || []).filter(function (b) { return !q || b.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 80).map(function (b) { return '<button type="button" data-n="' + esc(b.name) + '">' + (b.logo ? '<img src="' + esc(b.logo) + '" alt="" loading="lazy">' : '') + '<span>' + esc(b.name) + (b.beta ? ' <small style="color:#ffb23e">beta</small>' : '') + '</span></button>'; }).join('') || '<p>No bank with that name.</p>';
    }
    inp.addEventListener('input', show);
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-n]'); if (!b) return;
      list.innerHTML = '<p>Opening ' + esc(b.dataset.n) + '…</p>';
      api('/fin/bank/start', { aspsp: b.dataset.n, country: bankPicker.cc || 'IE' }).then(function (j) { location.href = j.url; }).catch(function (er) { list.innerHTML = '<p style="color:#ff5d6c">' + esc(er.message) + '</p>'; });
    });
    if (preset) inp.value = preset;
    (BANKS ? Promise.resolve() : api('/fin/banks?country=' + (bankPicker.cc || 'IE')).then(function (j) { BANKS = j.banks; })).then(show).catch(function (er) { list.innerHTML = '<p style="color:#ff5d6c">' + esc(er.message) + '</p>'; });
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var t = e.target, b;
    if ((b = t.closest('[data-gov]'))) { e.preventDefault(); go(b.dataset.gov); return; }
    if ((b = t.closest('[data-rp]'))) { RP.period = b.dataset.rp; draw(); return; }
    if ((b = t.closest('[data-rm]'))) { RP.mode = b.dataset.rm; RP.pick = ''; draw(); return; }
    if ((b = t.closest('[data-rpick]'))) { e.preventDefault(); RP.pick = RP.pick === b.dataset.rpick ? '' : b.dataset.rpick; draw(); return; }
    if ((b = t.closest('[data-exp]')) && !t.closest('[data-gocat].kl')) { var ce = b.dataset.exp; OPEN[ce] = !OPEN[ce]; draw(); return; }
    if ((b = t.closest('[data-gocat]'))) { e.preventDefault(); F = { month: monthKey(new Date()), src: '', cat: b.dataset.gocat, q: '', own: false }; go('tx'); return; }
    if (t.id === 'cBank') { bankPicker(); return; }
    if (t.id === 'cMonzo') { t.disabled = true; api('/fin/monzo/start', {}).then(function (j) { location.href = j.url; }).catch(function (er) { t.disabled = false; toast(er.message, true); }); return; }
    if (t.id === 'cMonzoX') { if (!confirmIt(t, 'Remove Monzo?')) return; api('/fin/monzo/remove', {}).then(boot); return; }
    if ((b = t.closest('[data-rebank]'))) { bankPicker(b.dataset.rebank); return; }
    if ((b = t.closest('[data-unbank]'))) { if (!confirmIt(b, 'Remove this bank? Its saved payments go too.')) return; api('/fin/bank/remove', { id: b.dataset.unbank }).then(boot); return; }
    if ((b = t.closest('[data-unimp]'))) { if (!confirmIt(b, 'Remove this import?')) return; api('/fin/import/remove', { id: b.dataset.unimp }).then(function () { return api('/fin/boot'); }).then(function (j) { D = j; draw(); }); return; }
    if ((b = t.closest('[data-hide]'))) { plan({ hide: { id: b.dataset.hide, on: b.dataset.on === '1' } }); return; }
    if ((b = t.closest('[data-unrule]'))) { plan({ removeRule: b.dataset.unrule }); return; }
    if ((b = t.closest('[data-rdone]'))) { plan({ reminderDone: b.dataset.rdone }).then(function () { toast('Marked as paid.'); }); return; }
    if ((b = t.closest('[data-rdel]'))) { plan({ reminderDelete: b.dataset.rdel }); return; }
    if ((b = t.closest('[data-unplan]'))) { plan({ plannedDelete: b.dataset.unplan }); return; }
    if (t.id === 'fMore') { SHOWN += 300; draw(); return; }
    if (t.id === 'fX') { exportCsv(); return; }
    if (t.id === 'bAvg') { [].forEach.call(document.querySelectorAll('#fin [data-bud]'), function (inp) { var a = avgSpend(inp.dataset.bud, 3); inp.value = a > 0.5 ? Math.ceil(a / 5) * 5 : ''; }); toast('Filled. Trim what you want, then Save budget.'); return; }
    if (t.id === 'bSave') { var bud = {}; [].forEach.call(document.querySelectorAll('#fin [data-bud]'), function (inp) { bud[inp.dataset.bud] = inp.value || 0; }); t.disabled = true; plan({ budgets: bud }).then(function () { toast('Budget saved.'); }).catch(function (er) { toast(er.message, true); }); return; }
    if (t.id === 'gSave') { plan({ income_target: $('gIn').value || 0, savings_target: $('gSv').value || 0 }).then(function () { toast('Goals saved.'); }); return; }
    if (t.id === 'pAdd') { if (!$('pT').value.trim()) return toast('Write what it is.', true); plan({ planned: { title: $('pT').value, amount: $('pA').value, cat: $('pC').value, month: BM } }).then(function () { toast('Added to ' + monthName(BM, true) + '.'); }).catch(function (er) { toast(er.message, true); }); return; }
    if (t.id === 'rAdd') { if (!$('rT').value.trim()) return toast('Write what to remember.', true); plan({ reminder: { title: $('rT').value, date: $('rD').value, amount: $('rA').value, cur: $('rC').value, repeat: $('rR').value } }).then(function () { toast('Reminder added.'); }).catch(function (er) { toast(er.message, true); }); return; }
    if (t.id === 'iGo') { if (!CSV) return; t.disabled = true; api('/fin/import', CSV).then(function (j) { toast(j.added + ' new rows imported.'); CSV = null; return api('/fin/boot'); }).then(function (j) { D = j; draw(); }).catch(function (er) { t.disabled = false; toast(er.message, true); }); return; }
  }
  function confirmIt(b, msg) { if (b.dataset.sure) return true; b.dataset.sure = 1; var old = b.textContent; b.textContent = 'sure?'; b.title = msg; setTimeout(function () { delete b.dataset.sure; b.textContent = old; }, 3500); return false; }
  function onInput(e) { if (e.target.id === 'fQ') { F.q = e.target.value; clearTimeout(onInput.t); onInput.t = setTimeout(function () { var pos = e.target.selectionStart; draw(); var q = $('fQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 250); } }
  function onChange(e) {
    var t = e.target;
    if (t.id === 'fM') { F.month = t.value; SHOWN = 200; draw(); }
    else if (t.id === 'fS') { F.src = t.value; SHOWN = 200; draw(); }
    else if (t.id === 'fC') { F.cat = t.value; SHOWN = 200; draw(); }
    else if (t.id === 'fO') { F.own = t.checked; draw(); }
    else if (t.id === 'bM') { BM = t.value; draw(); }
    else if (t.dataset.catfor) catPop(t);
    else if (t.dataset.itype) plan({ irule: { match: t.dataset.itype, type: t.value } }).then(function () { toast('Saved: every payment from ' + t.dataset.itype + ' is now "' + t.value + '".'); });
    else if (t.id === 'iF' || t.id === 'iFlip' || t.id === 'iC') csvPreview();
  }
  function catPop(sel) {
    var row = D.rows.find(function (r) { return r.id === sel.dataset.catfor; }); if (!row) return;
    var key = merchantKey(row.n) || row.n.toLowerCase();
    var old = document.querySelector('#fin .pop'); if (old) old.remove();
    var r = sel.getBoundingClientRect(), pop = document.createElement('div'); pop.className = 'pop';
    pop.style.left = Math.min(r.left, innerWidth - 330) + 'px'; pop.style.top = Math.min(r.bottom + 6, innerHeight - 150) + 'px';
    pop.innerHTML = '<p>Put <b>' + esc(row.n) + '</b> in <b>' + esc(sel.value) + '</b>.</p><div class="row"><button class="btn pri sm" type="button" data-a="1">Always for "' + esc(key) + '"</button><button class="btn sm" type="button" data-a="0">Only this one</button><button class="btn sm" type="button" data-a="x">Cancel</button></div>';
    $('fin').appendChild(pop);
    pop.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; pop.remove();
      if (b.dataset.a === 'x') { sel.value = row.cat; return; }
      plan({ categorize: { id: row.id, cat: sel.value, always: b.dataset.a === '1', match: key } }).then(function () { toast('Saved.'); });
    });
  }
  function csvPreview() {
    var f = $('iF') && $('iF').files[0], out = $('iPrev'); if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var rows = readCsv(String(rd.result), $('iC').value, $('iFlip').checked);
        var label = $('iL').value.trim() || f.name.replace(/\.csv$/i, '');
        CSV = { label: label, currency: $('iC').value, rows: rows };
        out.innerHTML = '<p class="note">Found <b>' + rows.length + '</b> payments (' + (rows[rows.length - 1] || {}).date + ' → ' + (rows[0] || {}).date + '). Check the signs: spending should be minus.</p><div class="tw"><table>' + rows.slice(0, 5).map(function (r) { return '<tr><td>' + r.date + '</td><td>' + esc(r.name) + '</td><td class="n ' + (r.amount > 0 ? 'pos' : '') + '">' + money(r.amount, r.cur || $('iC').value) + '</td></tr>'; }).join('') + '</table></div><button class="btn pri" type="button" id="iGo" style="margin-top:8px">Import ' + rows.length + ' rows as "' + esc(label) + '"</button>';
      } catch (er) { CSV = null; out.innerHTML = '<p class="note bad">' + esc(er.message) + '</p>'; }
    };
    rd.readAsText(f);
  }
  function exportCsv() {
    var q = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var lines = [['Date', 'Paid to / from', 'Account', 'Category', 'GBP', 'Amount', 'Currency', 'Note'].join(',')].concat(filtered().map(function (r) { return [r.d, r.n, r.a, r.cat, r.gbp, r.amt, r.c, r.x || ''].map(q).join(','); }));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'money-' + today() + '.csv'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  window.MMMFinance = function () {
    if (!BASE) { $('finance').innerHTML = '<div class="wp">Engine address missing in /assets/mmm-config.js.</div>'; return; }
    if (started) { if (D && Date.now() - Math.max.apply(null, [0].concat((D.sources || []).map(function (s) { return s.at || 0; }))) > 10 * 60e3) sync(false); return; }
    started = true; shell();
    var wait = function (n) { if (user()) boot(); else if (n < 60) setTimeout(function () { wait(n + 1); }, 250); else $('finBody').innerHTML = '<div class="wp">Log in first.</div>'; };
    wait(0);
  };
  window.MMMFinanceTest = { readCsv: readCsv, setData: function (d) { D = d; if (!started) { started = true; shell(); } draw(); }, go: go };
})();
