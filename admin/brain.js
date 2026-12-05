/* Admin · MiniMax Brain v2. The one page that runs everything.
   - Ask / search bar (also a floating button on every admin tab)
   - Priority matrix (urgent x important), every task editable, add your own
   - Quick section bar, hover notes on every number
   - Money and jars, TradingView timing (real publish dates), who to market to,
     marketing analysis, what the brain learned, questions, the Grok takeover map, tools and workers.
   Data: Money engine (/api/fin/boot, /api/fin/plan, /api/fin/ask) + the Marketing Hub file. */
(function () {
  'use strict';
  var BASE = String(window.MMM_ENGINE_URL || '').replace(/\/+$/, '');
  var HUB = 'https://maxmaseratii.github.io/dashboard-analytics-CRM/data.json';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var gbp = function (n) { return (n < 0 ? '−' : '') + '£' + Math.abs(Math.round(n)).toLocaleString('en-GB'); };
  var D = null, H = null, started = false, AUD = null;
  var UI = { view: 'focus', biz: '', open: '', edit: '', add: false, q: '', ans: null, busy: false, tvAdd: false };
  var JAR0 = '2026-12-01';
  /* Everything personal lives in settings (saved per account), so the page is not hard-wired to one owner. */
  var DEF = { goal: 5500, steps: { '2026-12': 3000, '2027-01': 3500, '2027-02': 4000, '2027-03': 5000 }, taxPct: 20,
    weekly: [{ label: 'Groceries', amt: 100, dow: 6 }],
    expect: [{ label: 'Duval coaching ($500)', d: '2026-12-15', amt: 395 }, { label: 'Duval coaching ($500)', d: '2027-01-15', amt: 395 }],
    dates: [{ label: 'Class launch', d: '2026-12-12', sub: 'Sat 12 Dec' }, { label: 'You take over rent', d: '2027-04-01', sub: '£2,250 a month' }] };
  function cfg() { var c = ((D && D.plan && D.plan.brain) || {}).cfg || {}, o = {}; Object.keys(DEF).forEach(function (k) { o[k] = c[k] == null ? DEF[k] : c[k]; }); return o; }
  var NOT_BIZ = { 'Loans & debts received': 1, 'Remittance to pass on': 1, 'Refunds & cashback': 1 };
  var BIZ = ['Money & bills', 'Kreyòl classes', 'MMM Trading', 'Ayiti P2P', 'TableFifty', 'Personal'];
  var IMP = { 'Money & bills': 1, 'Kreyòl classes': 1, 'MMM Trading': 1 };
  var BCOL = { 'Money & bills': '#f0b341', 'Kreyòl classes': '#4fd39a', 'MMM Trading': '#3ee8ff', 'Ayiti P2P': '#8f6fe0', 'TableFifty': '#f2736a', 'Personal': '#9fb0ba' };
  var QUAD = [
    ['q1', 'Do first', 'Urgent and important. Today.', '#f2736a'],
    ['q2', 'Plan it', 'Important, not urgent. This is where the money is made.', '#4fd39a'],
    ['q3', 'Quick, or let Claude prepare it', 'Urgent but small. 5 minutes each.', '#f0b341'],
    ['q4', 'Later', 'Not urgent, not important. Do last or delete.', '#6f828d']
  ];
  var GROK = [
    ['Weekly content plan + drafts (Sat)', 'MMM growth brain, Monday 08:21', 'Running. Reads Buffer + Whop, writes 7 posts and the emails as drafts.', 'ok'],
    ['Posting and pacing (4 times a day)', 'Buffer queue', 'No bot needed. Approved posts sit in Buffer time slots and go out by themselves.', 'ok'],
    ['Post links readback', 'Monday report email', 'Inside the weekly report.', 'ok'],
    ['Performance check (every 2 days)', 'MiniMax Brain, daily 09:13', 'Running daily: what worked, what to stop, lessons saved on this page.', 'ok'],
    ['Business dashboard (07:30)', 'MiniMax Brain, daily', 'Takes over the CRM data file the first morning Grok stops updating it.', 'wait'],
    ['Edge email series (hourly)', 'Brevo automation', 'Better: Brevo sends parts 1 to 4 by itself the moment someone fills the form. Needs your OK to build.', 'todo'],
    ['Prop firm offers (06:00)', 'Prop offers check, daily 06:33', 'Running. Reads each firm\'s own site and YouTube; without Grok it no longer reads X.', 'ok'],
    ['MMM Data Library (Sat)', 'Data Library task, Saturday 09:48', 'Running.', 'ok'],
    ['Win-backs, failed payments, trial nudges', 'MiniMax Brain, daily', 'Writes each email as a Gmail draft. You press send.', 'ok'],
    ['Comment replies, Discord posts, offer pages, voiceovers', 'On request, in chat', 'Replies and posts are prepared for your tap. Voice: ElevenLabs. Video: Google Flow.', 'ok']
  ];
  var TOOLS = [
    ['Buffer', 'Trial of a paid plan (connected)', 'Decide before the trial ends. The free plan keeps about 3 channels. Your own MMM Social+ already posts to Facebook, Instagram, YouTube, Telegram and Discord for free.'],
    ['Brevo', 'Free plan on the connected account (300 emails a day)', 'The connected account is the free one, named TableFifty. If you pay for another Brevo account, connect that one instead.'],
    ['Gemini / Google Flow', 'Included in your Google Workspace', 'Videos and images at no extra cost. A free Gemini key also powers the instant answers in the Ask box.'],
    ['ElevenLabs', 'Free plan', 'Kreyòl and English voiceovers. Enough to start.'],
    ['Grok', 'Paid, to cancel', 'Every job is mapped below. Cancel when the map shows no red.']
  ];
  var WORKERS = [
    ['MiniMax Brain: daily run', 'every day 09:13'], ['MMM growth brain', 'Monday 08:21'], ['Ayiti P2P + TableFifty growth brain', 'Tuesday 08:17'],
    ['TableFifty daily update', 'every day 07:51'], ['Prop firm offers check', 'every day 06:33'], ['MMM Data Library', 'Saturday 09:48'], ['Money statements reminder', '1st of the month']
  ];
  var CSS = [
    '.bx{display:grid;gap:14px;font-size:13.5px;line-height:1.45;color:var(--body,#c8d3d9);scroll-margin-top:120px}',
    '.bx *{box-sizing:border-box}.bx section{scroll-margin-top:150px}',
    '.bx .card{position:relative;border:1px solid rgb(var(--jc-rgb,62 232 255)/.16);border-radius:12px;padding:16px 18px;background:var(--sheet,linear-gradient(180deg,rgba(18,28,36,.92),rgba(11,18,24,.92)))}',
    '.bx h2{font:600 11.5px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--mute,#7f95a1);margin:0 0 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
    '.bx h2 b{color:var(--hi,#eef6f9)}.bx h2 .cnt{margin-left:auto;font-weight:400;letter-spacing:.04em}',
    '.bx .hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center}',
    '.bx .ask{display:flex;gap:8px;align-items:center;border:1px solid rgb(var(--jc-rgb,62 232 255)/.35);border-radius:999px;padding:6px 8px 6px 16px;background:rgb(var(--jc-rgb,62 232 255)/.05)}',
    '.bx .ask input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:var(--hi,#eef6f9);font:15px system-ui}',
    '.bx button,.bx a.btn{font:600 12px system-ui;border:1px solid var(--rule2,rgba(143,160,170,.3));background:transparent;color:var(--body,#dfe9ee);border-radius:8px;padding:6px 10px;cursor:pointer;text-decoration:none;white-space:nowrap}',
    '.bx button:hover,.bx a.btn:hover{border-color:var(--jc,#3ee8ff);color:var(--jc,#3ee8ff)}',
    '.bx button.pri{background:var(--pri-bg,#3ee8ff);border-color:var(--pri-bg,#3ee8ff);color:var(--pri-fg,#06222b)}.bx button.pri:hover{color:var(--pri-fg,#06222b);filter:brightness(1.1)}',
    '.bx button.gold{background:#f5c518;border-color:#f5c518;color:#231b00}.bx button.gold:hover{color:#231b00}',
    '.bx .nav{position:sticky;top:var(--bx-top,64px);z-index:5;display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px;border:1px solid rgb(var(--jc-rgb,62 232 255)/.16);border-radius:12px;background:var(--sheet,rgba(8,14,19,.94));backdrop-filter:blur(6px)}',
    '.bx .nav a{font:600 11.5px system-ui;color:var(--mute,#9fb0ba);text-decoration:none;padding:5px 10px;border-radius:999px;border:1px solid transparent;cursor:pointer}.bx .nav a:hover{color:var(--jc,#3ee8ff);border-color:rgb(var(--jc-rgb,62 232 255)/.35)}',
    '.bx .nav a{font-size:13px!important;padding:7px 16px!important}.bx .nav a.on{background:var(--pri-bg,#3ee8ff);color:var(--pri-fg,#06222b)!important}.bx .nav a.on i{color:var(--pri-fg,#06222b)}',
    '.bx .vd{padding:20px 22px}.bx .vg{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:22px;align-items:center}@media (max-width:900px){.bx .vg{grid-template-columns:minmax(0,1fr)}}',
    '.bx .vs{font:800 13px ui-monospace,Menlo,monospace;letter-spacing:.22em}.bx .vl{font:600 21px/1.3 system-ui;color:var(--hi,#eef6f9);margin:6px 0 8px}',
    '.bx .va{border-left:3px solid #f5c518;padding:4px 0 4px 16px}.bx .va span{font:11px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#f5c518}.bx .va b{display:block;font:600 16px/1.35 system-ui;color:var(--hi,#eef6f9);margin:4px 0}',
    '.bx .nav a i{font-style:normal;color:#f5c518;margin-left:4px}',
    '.bx .k{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}',
    '.bx .k>div{position:relative;border:1px solid var(--rule2,rgba(143,160,170,.16));border-radius:10px;padding:11px 13px;cursor:help}',
    '.bx .k>div:hover{border-color:rgb(var(--jc-rgb,62 232 255)/.45)}',
    '.bx .k span{display:block;font:11px ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--mute,#7f95a1)}',
    '.bx .k b{display:block;font:600 24px ui-monospace,Menlo,monospace;margin:4px 0;color:var(--hi,#eef6f9)}',
    '.bx .tip{display:none;position:absolute;left:0;top:100%;z-index:9;margin-top:6px;width:min(340px,80vw);padding:10px 12px;border-radius:10px;border:1px solid rgb(var(--jc-rgb,62 232 255)/.4);background:var(--sheet2,#0a1319);color:var(--body,#c8d3d9);font:12.5px/1.45 system-ui;text-transform:none;letter-spacing:0;box-shadow:0 12px 30px rgba(0,0,0,.5)}',
    '.bx .tip b{display:inline;font:600 12.5px system-ui;margin:0}',
    '.bx [data-tip]:hover>.tip{display:block}',
    '.bx .ok{color:var(--win,#4fd39a)!important}.bx .bad{color:var(--loss,#f2736a)!important}.bx .warn{color:var(--amber,#f0b341)!important}.bx .dim{color:var(--mute,#7f95a1)}',
    '.bx .mx{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media (max-width:1000px){.bx .mx,.bx .g2{grid-template-columns:minmax(0,1fr)!important}}',
    '.bx .q{border:1px solid var(--rule2,rgba(143,160,170,.16));border-top:3px solid var(--c);border-radius:10px;padding:12px 14px;min-height:120px;background:rgba(255,255,255,.012)}',
    '.bx .q h3{margin:0;font:700 14px system-ui;color:var(--c)}.bx .q>small{display:block;color:var(--mute,#7f95a1);margin:2px 0 8px}',
    '.bx .t{border-top:1px solid var(--rule2,rgba(143,160,170,.12));padding:8px 0}.bx .t:first-of-type{border-top:0}',
    '.bx .th{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:start;cursor:pointer}',
    '.bx .chk{width:20px;height:20px;border-radius:6px;border:1.5px solid #5d7381;background:transparent;padding:0;margin-top:1px}.bx .chk:hover{background:#4fd39a;border-color:#4fd39a}',
    '.bx .tt{color:var(--hi,#eef6f9);font-weight:600}.bx .meta{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}',
    '.bx .chip{font:600 10.5px ui-monospace,Menlo,monospace;padding:2px 7px;border-radius:999px;border:1px solid var(--rule2,rgba(143,160,170,.25));color:var(--mute,#9fb0ba);white-space:nowrap}',
    '.bx .chip.due{color:#f0b341;border-color:rgba(240,179,65,.4)}.bx .chip.late{color:#f2736a;border-color:rgba(242,115,106,.5)}',
    '.bx .body{margin:8px 0 2px 30px;padding:10px 12px;border-radius:8px;background:rgb(var(--jc-rgb,62 232 255)/.04);white-space:pre-wrap;color:var(--body,#c8d3d9)}',
    '.bx .acts{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 0 30px}',
    '.bx .form{display:grid;gap:8px;margin:8px 0 0 30px;padding:12px;border:1px solid rgb(var(--jc-rgb,62 232 255)/.3);border-radius:10px}',
    '.bx .form.top{margin:0}.bx .form .r{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '.bx input[type=text],.bx input[type=date],.bx select,.bx textarea{background:var(--sheet2,#0a1319);border:1px solid var(--rule2,rgba(143,160,170,.3));color:var(--hi,#eef6f9);border-radius:8px;padding:7px 9px;font:13.5px system-ui;width:100%}',
    '.bx .ask input[type=text]{background:transparent;border:0;padding:0;font-size:15px}',
    '.bx textarea{min-height:90px;resize:vertical}.bx .form .r>*{width:auto;flex:1 1 150px}.bx .form label{display:flex;gap:6px;align-items:center;flex:0 0 auto!important;color:var(--body,#c8d3d9)}',
    '.bx .filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.bx .filters button{border-radius:999px;padding:4px 10px;font-size:11.5px}.bx .filters button.on{background:rgb(var(--jc-rgb,62 232 255)/.14);border-color:var(--jc,#3ee8ff);color:var(--jc,#3ee8ff)}',
    '.bx .g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}',
    '.bx table{width:100%;border-collapse:collapse}.bx td,.bx th{padding:7px 8px;border-bottom:1px solid var(--rule2,rgba(143,160,170,.12));text-align:left;vertical-align:top}.bx th{font:600 10.5px ui-monospace,Menlo,monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--mute,#7f95a1)}',
    '.bx tr:last-child td{border-bottom:0}.bx td.n{text-align:right;font-family:ui-monospace,Menlo,monospace;white-space:nowrap}.bx td small,.bx small{display:block;color:var(--mute,#7f95a1)}',
    '.bx p{margin:6px 0}.bx .links{display:flex;flex-wrap:wrap;gap:8px}',
    '.bx .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}',
    '.bx .res{margin-top:12px;display:grid;gap:12px}.bx .res h4{margin:0 0 4px;font:600 11px ui-monospace,Menlo,monospace;letter-spacing:.1em;text-transform:uppercase;color:#f5c518}',
    '.bx .ansr{padding:12px 14px;border-radius:10px;border:1px solid rgba(245,197,24,.4);background:rgba(245,197,24,.05);white-space:pre-wrap;color:var(--hi,#eef6f9)}',
    '#bxFab{position:fixed;right:18px;bottom:18px;z-index:60;font:700 13px system-ui;padding:11px 16px;border-radius:999px;border:0;background:var(--pri-bg,#3ee8ff);color:var(--pri-fg,#06222b);cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45)}#bxFab:hover{filter:brightness(1.1)}'
  ].join('');

  function user() { return window.MMM && window.MMM.user && window.MMM.user(); }
  function api(path, body) {
    var u = user(); if (!u) return Promise.reject(new Error('Log in first.'));
    return u.getIdToken().then(function (tok) {
      return fetch(BASE + '/api' + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Something went wrong.'); return j; });
  }
  function plan(patch) { return api('/fin/plan', patch).then(function (j) { D.plan = j.plan; draw(); return j; }).catch(function (e) { alert(e.message); }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysTo(d) { return Math.round((Date.parse(d + 'T12:00:00') - Date.parse(today() + 'T12:00:00')) / 864e5); }
  function dlabel(d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function addDays(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }
  function tip(t) { return '<div class="tip">' + t + '</div>'; }

  function load() {
    $('bx').innerHTML = '<div class="bx"><div class="card">Loading the brain…</div></div>';
    Promise.all([api('/fin/boot'), fetch(HUB + '?t=' + Date.now()).then(function (r) { return r.json(); }).catch(function () { return null; })])
      .then(function (a) { D = a[0]; H = a[1]; draw(); })
      .catch(function (e) { $('bx').innerHTML = '<div class="bx"><div class="card"><b>Could not load.</b><p>' + esc(e.message) + '</p><button type="button" id="bxReload">Try again</button></div></div>'; });
  }

  function money() {
    var C = cfg(), now = today().slice(0, 7), biz = 0, jarBase = 0, src = {}, d90 = addDays(today(), -90), in90 = 0;
    (D.rows || []).forEach(function (r) {
      if (r.hidden || r.cat !== 'Income') return;
      if (r.d.slice(0, 7) === now && !NOT_BIZ[r.it]) { biz += r.gbp; var k = r.via || r.it || 'Other'; src[k] = (src[k] || 0) + r.gbp; }
      if (r.d >= d90 && !NOT_BIZ[r.it]) in90 += r.gbp;
      if (r.d >= JAR0 && (r.it === 'Indicator & course sales' || r.it === 'Website build service' || r.it === 'Prop firm payouts')) jarBase += r.gbp;
    });
    var moved = ((D.plan || {}).taxMoved || []).filter(function (x) { return x.d >= JAR0; }).reduce(function (s, x) { return s + x.amt; }, 0);
    var bal = (D.balances || []).filter(function (b) { return b.cur === 'GBP' && b.amt > 0; });
    var t = +(C.steps || {})[now] || +C.goal || 0, tax = (+C.taxPct || 0) / 100, dd = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    var bills = (D.upcoming || []).filter(function (u) { return u.date && daysTo(u.date) <= 14 && u.amt; });
    return { biz: biz, src: src, target: t, pace: t * dd / dim, cash: bal.reduce(function (s, b) { return s + b.amt; }, 0), bal: bal, jarGap: Math.max(0, jarBase * tax - moved), jarBase: jarBase, tax: tax, perDay: in90 / 90, dd: dd, dim: dim, C: C, moved: moved, bills: bills, billsSum: bills.reduce(function (s, u) { return s + (+u.amt || 0); }, 0), debts: D.debts || [] };
  }

  function tasks(M) {
    var T = [], P = D.plan || {};
    (D.upcoming || []).forEach(function (u) { if (u.date && daysTo(u.date) <= 7) T.push({ biz: 'Money & bills', title: u.title + (u.amt ? ' · ' + (u.cur && u.cur !== 'GBP' ? u.amt + ' ' + u.cur : '£' + (+u.amt).toFixed(2)) : ''), due: u.date, go: 'finance', imp: true, key: 'u' + (u.id || u.title) }); });
    if (M.jarGap > 1) T.push({ biz: 'Money & bills', title: 'Move ' + gbp(M.jarGap) + ' to your Wise jar "Tax"', detail: Math.round(M.tax * 100) + '% of the ' + gbp(M.jarBase) + ' of business money received since 1 Dec. Tick the box when you have moved it.', jar: Math.round(M.jarGap), due: today(), imp: false, key: 'jar' });
    (P.cancel || []).forEach(function (c) { if (!c.done) T.push({ biz: 'Money & bills', title: 'Cancel ' + c.name + (c.monthly ? ' (saves £' + (+c.monthly).toFixed(2) + ' a month)' : ''), detail: c.emailed ? 'Email sent ' + c.emailed + '. Tick the box when they confirm.' : c.asked ? 'Claude writes the cancel email as a Gmail draft in the next daily run.' : 'On your cancel list.', cx: c.key, imp: false, key: 'cx' + c.key }); });
    ((P.brain || {}).items || []).forEach(function (x) { if (x.status === 'open' && x.biz !== 'Connect') T.push({ biz: x.biz || 'MMM Trading', title: x.title, detail: x.detail, due: x.due, link: x.link, id: x.id, imp: x.imp == null ? !!IMP[x.biz] : x.imp, key: x.id }); });
    T.forEach(function (t) { var urgent = t.due && daysTo(t.due) <= 1; t.q = urgent ? (t.imp ? 'q1' : 'q3') : (t.imp ? 'q2' : 'q4'); });
    return T;
  }

  function editForm(x, top) {
    x = x || { biz: 'MMM Trading', due: '', imp: true, title: '', detail: '' };
    var imp = x.imp == null ? !!IMP[x.biz] : x.imp;
    return '<div class="form' + (top ? ' top' : '') + '"><input type="text" data-f="title" placeholder="What needs doing?" value="' + esc(x.title || '') + '">' +
      '<textarea data-f="detail" placeholder="Notes (optional)">' + esc(x.detail || '') + '</textarea>' +
      '<div class="r"><select data-f="biz">' + BIZ.concat(x.biz === 'Connect' ? ['Connect'] : []).map(function (b) { return '<option' + (b === x.biz ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select>' +
      '<input type="date" data-f="due" value="' + esc(x.due || '') + '"><label><input type="checkbox" data-f="imp"' + (imp ? ' checked' : '') + '> Important</label></div>' +
      '<div class="r" style="justify-content:flex-end"><button type="button" data-cancel="1" style="flex:0 0 auto">Cancel</button>' + (x.id ? '<button type="button" data-del="' + esc(x.id) + '" style="flex:0 0 auto" class="bad">Delete</button>' : '') + '<button type="button" class="pri" data-save="' + esc(x.id || 'new') + '" style="flex:0 0 auto">Save</button></div></div>';
  }

  function taskHtml(t) {
    var n = t.due ? daysTo(t.due) : null, open = UI.open === t.key, item = t.id ? (((D.plan || {}).brain || {}).items || []).filter(function (x) { return x.id === t.id; })[0] : null;
    var h = '<div class="t"><div class="th" data-open="' + esc(t.key) + '">' +
      (t.id ? '<button type="button" class="chk" title="Mark as done" data-bi="' + esc(t.id) + '" data-st="done"></button>' : t.jar ? '<button type="button" class="chk" title="I moved it" data-jar="' + t.jar + '"></button>' : t.cx ? '<button type="button" class="chk" title="It is cancelled" data-cx="' + esc(t.cx) + '"></button>' : '<span class="chk" style="display:inline-block;opacity:.3"></span>') +
      '<div><div class="tt">' + esc(t.title) + '</div><div class="meta"><span class="chip" style="color:' + (BCOL[t.biz] || '#9fb0ba') + ';border-color:' + (BCOL[t.biz] || '#9fb0ba') + '55">' + esc(t.biz) + '</span>' +
      (t.due ? '<span class="chip ' + (n < 0 ? 'late' : 'due') + '">' + (n < 0 ? Math.abs(n) + ' days late' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : dlabel(t.due)) + '</span>' : '') + (t.detail ? '<span class="chip">' + (open ? 'hide' : 'details') + '</span>' : '') + '</div></div>' +
      '<div>' + (t.go ? '<button type="button" data-go="' + t.go + '">open</button>' : '') + '</div></div>';
    if (UI.edit === t.key && item) return h + editForm(item) + '</div>';
    if (open) h += (t.detail ? '<div class="body">' + esc(t.detail) + '</div>' : '') + '<div class="acts">' +
      (t.detail ? '<button type="button" data-copy="' + esc(t.key) + '">Copy text</button>' : '') + (t.link ? '<a class="btn" href="' + esc(t.link) + '" target="_blank" rel="noopener">Open link</a>' : '') +
      (t.id ? '<button type="button" data-edit="' + esc(t.key) + '">Edit</button><button type="button" data-bi="' + esc(t.id) + '" data-st="skip">Skip</button><button type="button" data-ask-about="' + esc(t.title) + '">Ask about this</button>' : '<span class="dim">This one comes from the Money tab. Change it there.</span>') + '</div>';
    return h + '</div>';
  }

  function launches() {
    var B = (D.plan || {}).brain || {}, L = (B.tv || []).slice();
    if (!L.length && H && H.tradingview) L = (H.tradingview.launches || []).map(function (x) { return { d: x.date, name: (x.names || []).join(', ') }; });
    return L.sort(function (a, b) { return a.d < b.d ? 1 : -1; });
  }
  function tvCard(M) {
    var s = (H && H.tradingview && H.tradingview.summary) || {}, L = launches(), last = L[0], B = (D.plan || {}).brain || {};
    var since = last ? -daysTo(last.d) : null, next = last ? addDays(last.d, 14) : today();
    if (daysTo(next) < 0) next = today();
    while ([2, 3, 4].indexOf(new Date(next + 'T12:00:00').getDay()) < 0) next = addDays(next, 1);
    var behind = M.biz < M.pace;
    return '<section class="card" id="bx-tv"><h2><b>TradingView</b> · when to publish <span class="cnt">' + (B.tvAt ? 'dates checked ' + esc(B.tvAt) : '') + '</span></h2>' +
      '<p>On days you publish a script, visits to your Whop store go up by <b class="ok">' + (s.launch_median_change_pct || 0) + '%</b> (normal days: ' + (s.baseline_median_change_pct || 0) + '%).</p>' +
      '<table><tbody><tr><td>Last published</td><td>' + (last ? '<b>' + esc(last.name) + '</b><small>' + dlabel(last.d) + ' · ' + since + ' days ago</small>' : 'not known') + '</td></tr>' +
      '<tr><td>Next free script</td><td><b class="' + (behind ? 'warn' : '') + '">' + dlabel(next) + '</b><small>One every 14 days, Tuesday to Thursday, before the New York open.' + (behind ? ' Money is ' + gbp(M.pace - M.biz) + ' behind pace: do not skip this one.' : '') + '</small></td></tr>' +
      (daysTo('2026-12-12') >= 0 ? '<tr><td>Class launch boost</td><td><b>Wed 9 or Thu 10 Dec</b><small>Publish 2 to 3 days before an offer opens, so the extra visitors arrive while they can buy.</small></td></tr>' : '') +
      '<tr><td>Recent</td><td>' + L.slice(1, 5).map(function (x) { return esc(x.name) + ' <span class="dim">· ' + dlabel(x.d) + '</span>'; }).join('<br>') + '</td></tr></tbody></table>' +
      (UI.tvAdd ? '<div class="form top" style="margin-top:10px"><div class="r"><input type="text" id="tvName" placeholder="Script name"><input type="date" id="tvDate" value="' + today() + '"><button type="button" class="pri" id="tvSave" style="flex:0 0 auto">Save</button></div></div>' : '<p><button type="button" id="tvAddBtn">I published a script</button> <button type="button" data-go="tv">open TradingView tab</button></p>') + '</section>';
  }

  function audience() {
    var R = (window.MMMRows ? window.MMMRows() : []).filter(function (r) { return r.email && !r.fake; });
    var seg = { ht: [], fr: [], en: [] };
    R.forEach(function (r) {
      var cc = String(r.cc || '').toLowerCase(), lang = String(r.lang || '').toLowerCase();
      if (cc === 'ht' || cc === 'haiti' || lang.indexOf('ht') === 0) seg.ht.push(r); else if (lang.indexOf('fr') === 0) seg.fr.push(r); else seg.en.push(r);
    });
    AUD = seg;
    var row = function (k, label, how) { return '<tr><td><b>' + label + '</b><small>' + how + '</small></td><td class="n">' + seg[k].length + '</td><td><button type="button" data-csv="' + k + '">download</button></td></tr>'; };
    return '<section class="card" id="bx-aud"><h2><b>Who to market to</b> · website members by language</h2>' +
      (R.length ? '<table><tbody>' + row('ht', 'Kreyòl list', 'In Haiti, or browser in Haitian Creole.') + row('fr', 'French speakers', 'Browser in French, outside Haiti. Test Kreyòl first.') + row('en', 'English list', 'Everyone else.') + '</tbody></table>' : '<p>The member list is still loading. Press refresh in a few seconds.</p>') +
      '<small>Haitians abroad with an English browser land in the English list. Add your Gregory / Guy buyers and WhatsApp members to the Kreyòl list by hand. Each list imports into Brevo.</small></section>';
  }

  function search(q) {
    var tok = q.toLowerCase().split(/\s+/).filter(Boolean), hit = function (s) { s = String(s || '').toLowerCase(); return tok.every(function (t) { return s.indexOf(t) >= 0; }); };
    var out = { tasks: [], pay: [], sum: 0, n: 0, members: [], posts: [] };
    if (!tok.length) return out;
    (((D.plan || {}).brain || {}).items || []).forEach(function (x) { if (hit(x.title + ' ' + x.detail + ' ' + x.biz)) out.tasks.push(x); });
    (D.rows || []).forEach(function (r) { if (!r.hidden && hit(r.n + ' ' + (r.x || '') + ' ' + r.a + ' ' + r.cat + ' ' + (r.it || '') + ' ' + (r.via || '') + ' ' + r.d)) { out.n++; out.sum += r.gbp || 0; if (out.pay.length < 12) out.pay.push(r); } });
    (window.MMMRows ? window.MMMRows() : []).forEach(function (r) { if (out.members.length < 8 && hit(r.name + ' ' + r.email + ' ' + r.cc)) out.members.push(r); });
    ((H && H.posts) || []).forEach(function (p) { if (out.posts.length < 6 && hit(p.title + ' ' + (p.short || ''))) out.posts.push(p); });
    return out;
  }
  function resultsHtml() {
    if (!UI.q && !UI.ans && !UI.busy) return '';
    var r = UI.q ? search(UI.q) : { n: 0, tasks: [], members: [], posts: [], pay: [] }, h = '<div class="res">';
    if (UI.busy) h += '<div class="ansr">Thinking…</div>';
    if (UI.ans) h += '<div><h4>Answer</h4><div class="ansr">' + esc(UI.ans) + '</div></div>';
    if (r.n) h += '<div><h4>Payments · ' + r.n + ' found · total ' + gbp(r.sum) + '</h4><table><tbody>' + r.pay.map(function (p) { return '<tr><td style="white-space:nowrap">' + esc(p.d) + '</td><td>' + esc(p.n) + '<small>' + esc(p.cat + (p.it ? ' · ' + p.it : '') + ' · ' + p.a) + '</small></td><td class="n ' + (p.gbp >= 0 ? 'ok' : '') + '">' + gbp(p.gbp) + '</td></tr>'; }).join('') + '</tbody></table>' + (r.n > 12 ? '<small>Showing the newest 12. <a href="#" data-go="finance">Open Money → Transactions</a> for all.</small>' : '') + '</div>';
    if (r.tasks.length) h += '<div><h4>Tasks · ' + r.tasks.length + '</h4>' + r.tasks.slice(0, 8).map(function (x) { return '<div>' + (x.status !== 'open' ? '<span class="dim">[' + x.status + ']</span> ' : '') + '<b>' + esc(x.title) + '</b> <span class="dim">· ' + esc(x.biz) + (x.due ? ' · ' + dlabel(x.due) : '') + '</span></div>'; }).join('') + '</div>';
    if (r.members.length) h += '<div><h4>Members</h4>' + r.members.map(function (m) { return '<div><b>' + esc(m.name || m.email) + '</b> <span class="dim">· ' + esc(m.email) + ' · ' + esc(m.cc) + ' · ' + esc(m.lang) + '</span></div>'; }).join('') + '</div>';
    if (r.posts.length) h += '<div><h4>Posts</h4>' + r.posts.map(function (p) { return '<div><b>' + esc(p.title) + '</b> <span class="dim">· ' + esc(p.when || '') + ' · ' + esc(p.status || '') + '</span>' + (p.youtube ? ' <a href="' + esc(p.youtube) + '" target="_blank" rel="noopener">YouTube</a>' : '') + (p.x ? ' <a href="' + esc(p.x) + '" target="_blank" rel="noopener">X</a>' : '') + '</div>'; }).join('') + '</div>';
    if (UI.q && !r.n && !r.tasks.length && !r.members.length && !r.posts.length && !UI.ans && !UI.busy) h += '<div class="dim">Nothing found for these words. Press "Ask MiniMax" to ask it as a question.</div>';
    return h + '<div><button type="button" id="bxClear">Clear</button></div></div>';
  }

  /* 30-day cash forecast: known bills and weekly spending out, expected payments in. Second line adds income at the usual pace. */
  function forecast(M) {
    var C = M.C, days = [], sure = M.cash, pace = M.cash, t0 = today(), short = null, low = { v: M.cash, d: t0 };
    for (var i = 0; i <= 30; i++) {
      var d = addDays(t0, i), dow = new Date(d + 'T12:00:00').getDay(), ev = [], out = 0, inn = 0;
      (D.upcoming || []).forEach(function (u) { if (!u.date || !u.amt) return; if (u.date === d || (i === 0 && u.date < d)) { out += +u.amt; ev.push('− £' + (+u.amt).toFixed(0) + ' ' + u.title); } });
      (C.weekly || []).forEach(function (w) { if (+w.dow === dow && +w.amt) { out += +w.amt; ev.push('− £' + (+w.amt).toFixed(0) + ' ' + w.label); } });
      (C.expect || []).forEach(function (x) { if (x.d === d && +x.amt) { inn += +x.amt; ev.push('+ £' + (+x.amt).toFixed(0) + ' ' + x.label); } });
      sure += inn - out; pace += inn - out + (i ? M.perDay : 0);
      if (sure < low.v) low = { v: sure, d: d };
      if (sure < 0 && !short) short = { d: d, by: -sure };
      days.push({ d: d, sure: sure, pace: pace, ev: ev, out: out, inn: inn });
    }
    return { days: days, short: short, low: low, end: days[30] };
  }
  function forecastSvg(F) {
    var W = 1000, Hh = 230, L = 56, R = 12, T = 14, Bm = 26, n = F.days.length - 1;
    var vals = [0].concat(F.days.map(function (x) { return x.sure; }), F.days.map(function (x) { return x.pace; })), mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), pad = (mx - mn) * 0.1 || 50; mx += pad; mn -= pad;
    var X = function (i) { return L + i * (W - L - R) / n; }, Y = function (v) { return T + (mx - v) * (Hh - T - Bm) / (mx - mn); };
    var line = function (k) { return F.days.map(function (x, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x[k]).toFixed(1); }).join(' '); };
    var bw = (W - L - R) / n;
    return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" style="width:100%;height:auto;display:block" font-family="ui-monospace,Menlo,monospace" font-size="11">' +
      (mn < 0 ? '<rect x="' + L + '" y="' + Y(0) + '" width="' + (W - L - R) + '" height="' + (Hh - Bm - Y(0)) + '" fill="rgba(242,115,106,.09)"/>' : '') +
      '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#f2736a" stroke-dasharray="4 4" opacity=".7"/><text x="4" y="' + (Y(0) + 4) + '" fill="#f2736a">£0</text>' +
      '<text x="4" y="' + (Y(mx - pad) + 4) + '" style="fill:var(--mute,#7f95a1)">' + gbp(mx - pad) + '</text>' + (mn + pad < -1 ? '<text x="4" y="' + (Y(mn + pad) + 4) + '" style="fill:var(--mute,#7f95a1)">' + gbp(mn + pad) + '</text>' : '') +
      F.days.map(function (x, i) { return (i % 5 === 0 ? '<text x="' + X(i) + '" y="' + (Hh - 8) + '" style="fill:var(--mute,#7f95a1)" text-anchor="middle">' + (i ? new Date(x.d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'today') + '</text>' : ''); }).join('') +
      '<path d="' + line('pace') + '" fill="none" stroke="#4fd39a" stroke-width="2" stroke-dasharray="6 5"/><path d="' + line('sure') + '" fill="none" style="stroke:var(--jc,#3ee8ff)" stroke-width="2.5"/>' +
      F.days.map(function (x, i) { return (x.out ? '<circle cx="' + X(i) + '" cy="' + Y(x.sure) + '" r="4" fill="#f2736a"/>' : '') + (x.inn ? '<circle cx="' + X(i) + '" cy="' + Y(x.sure) + '" r="4" fill="#4fd39a"/>' : ''); }).join('') +
      F.days.map(function (x, i) { return '<rect x="' + (X(i) - bw / 2) + '" y="' + T + '" width="' + bw + '" height="' + (Hh - T - Bm) + '" fill="transparent"><title>' + dlabel(x.d) + '\nKnown money only: ' + gbp(x.sure) + '\nWith usual income: ' + gbp(x.pace) + (x.ev.length ? '\n' + x.ev.join('\n') : '') + '</title></rect>'; }).join('') + '</svg>';
  }
  function cfgForm(C) {
    var now = today().slice(0, 7), months = [now, addDays(now + '-28', 7).slice(0, 7), addDays(now + '-28', 38).slice(0, 7), addDays(now + '-28', 69).slice(0, 7)];
    var rowE = function (x) { return '<div class="r" data-row="expect"><input type="text" data-k="label" placeholder="From who / what" value="' + esc(x.label || '') + '"><input type="date" data-k="d" value="' + esc(x.d || '') + '"><input type="text" data-k="amt" placeholder="£" value="' + esc(x.amt || '') + '" style="flex:0 0 90px"><button type="button" data-rowdel="1" style="flex:0 0 auto">remove</button></div>'; };
    var rowD = function (x) { return '<div class="r" data-row="dates"><input type="text" data-k="label" placeholder="Name" value="' + esc(x.label || '') + '"><input type="date" data-k="d" value="' + esc(x.d || '') + '"><input type="text" data-k="sub" placeholder="Small note" value="' + esc(x.sub || '') + '"><button type="button" data-rowdel="1" style="flex:0 0 auto">remove</button></div>'; };
    var rowW = function (x) { return '<div class="r" data-row="weekly"><input type="text" data-k="label" placeholder="What" value="' + esc(x.label || '') + '"><select data-k="dow">' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(function (n2, i) { return '<option value="' + i + '"' + (+x.dow === i ? ' selected' : '') + '>every ' + n2 + '</option>'; }).join('') + '</select><input type="text" data-k="amt" placeholder="£" value="' + esc(x.amt || '') + '" style="flex:0 0 90px"><button type="button" data-rowdel="1" style="flex:0 0 auto">remove</button></div>'; };
    return '<div class="form top" id="cfgForm"><b>Monthly income targets (£)</b><div class="r">' + months.map(function (m) { return '<label style="flex:1 1 120px!important;display:grid;gap:4px">' + m + '<input type="text" data-step="' + m + '" value="' + esc((C.steps || {})[m] || '') + '" placeholder="' + esc(C.goal) + '"></label>'; }).join('') +
      '<label style="flex:1 1 120px!important;display:grid;gap:4px">Every later month<input type="text" id="cfgGoal" value="' + esc(C.goal) + '"></label><label style="flex:1 1 120px!important;display:grid;gap:4px">Tax jar %<input type="text" id="cfgTax" value="' + esc(C.taxPct) + '"></label></div>' +
      '<b>Money you expect (used by the forecast)</b><div id="cfgExpect">' + (C.expect || []).map(rowE).join('') + '</div><div><button type="button" data-rowadd="expect">+ add expected payment</button></div>' +
      '<b>Weekly spending</b><div id="cfgWeekly">' + (C.weekly || []).map(rowW).join('') + '</div><div><button type="button" data-rowadd="weekly">+ add weekly cost</button></div>' +
      '<b>Key dates (countdowns)</b><div id="cfgDates">' + (C.dates || []).map(rowD).join('') + '</div><div><button type="button" data-rowadd="dates">+ add date</button></div>' +
      '<div class="r" style="justify-content:flex-end"><button type="button" class="pri" id="cfgSave" style="flex:0 0 auto">Save settings</button></div></div>';
  }

  function draw() {
    if (!D) return;
    var M = money(), C = M.C, T = tasks(M), P = D.plan || {}, B = P.brain || {}, F = forecast(M);
    var shown = T.filter(function (t) { return !UI.biz || t.biz === UI.biz; });
    var conn = (B.items || []).filter(function (x) { return x.biz === 'Connect' && x.status === 'open'; });
    var brief = (B.log || [])[0], learn = (B.learn || []).slice(0, 8), asks = (B.asks || []).slice(0, 8);
    var bizList = BIZ.filter(function (b) { return T.some(function (t) { return t.biz === b; }); });
    var kpi = function (label, val, sub, cls, t) { return '<div data-tip="1"><span>' + label + '</span><b class="' + (cls || '') + '">' + val + '</b><span>' + sub + '</span>' + tip(t) + '</div>'; };
    var cd = function (d) { var n = daysTo(d); return n > 0 ? n + ' days' : n === 0 ? 'today' : 'done'; };
    var srcTip = Object.keys(M.src).length ? Object.keys(M.src).map(function (k) { return esc(k) + ': <b>' + gbp(M.src[k]) + '</b>'; }).join('<br>') : 'No business payment yet this month.';
    var moves = H && H.next_moves ? H.next_moves.slice(0, 5) : [], watch = H && H.watchlist ? H.watchlist.filter(function (w) { return w[3] === 'danger' || w[3] === 'warning'; }).slice(0, 4) : [];
    var q1 = T.filter(function (t) { return t.q === 'q1'; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
    // verdict
    var monthEnd = today().slice(0, 8) + String(M.dim).padStart(2, '0'), expM = (C.expect || []).filter(function (x) { return x.d > today() && x.d <= monthEnd; }).reduce(function (s, x) { return s + (+x.amt || 0); }, 0);
    var proj = M.biz + M.perDay * (M.dim - M.dd) + expM, gap = M.target - proj;
    var soon = F.short && daysTo(F.short.d) <= 14, st = soon ? ['CASH SHORT', '#f2736a'] : gap > M.target * 0.15 ? ['OFF TRACK', '#f0b341'] : ['ON TRACK', '#4fd39a'];
    var act = q1.filter(function (t) { return t.biz === 'Kreyòl classes' || t.biz === 'MMM Trading'; })[0] || q1[0] || T.filter(function (t) { return t.q === 'q2'; })[0];
    var line1 = soon ? 'On ' + dlabel(F.short.d) + ' the known bills are ' + gbp(F.short.by) + ' more than the cash you have.' : gap > 0 ? 'At your usual pace this month ends near ' + gbp(proj) + ', which is ' + gbp(gap) + ' under the ' + gbp(M.target) + ' target.' : 'At your usual pace this month ends near ' + gbp(proj) + ', above the ' + gbp(M.target) + ' target.';
    var verdict = '<div class="card vd" style="border-color:' + st[1] + '88"><div class="vg"><div><div class="vs" style="color:' + st[1] + '">' + st[0] + '</div><div class="vl">' + line1 + '</div>' +
      '<div class="dim">Usual pace = ' + gbp(M.perDay) + ' a day (your last 90 days). Lowest cash point in the next 30 days: <b class="' + (F.low.v < 0 ? 'bad' : '') + '">' + gbp(F.low.v) + '</b> on ' + dlabel(F.low.d) + '.</div></div>' +
      '<div class="va"><span>Do this first</span>' + (act ? '<b>' + esc(act.title) + '</b><small>' + esc(act.biz) + (act.due ? ' · ' + (daysTo(act.due) <= 0 ? 'today' : dlabel(act.due)) : '') + '</small>' : '<b>Nothing urgent.</b>') + '</div></div></div>';
    var views = [['focus', 'Focus', q1.length], ['money', 'Money'], ['growth', 'Growth'], ['system', 'System', conn.length + asks.filter(function (a) { return !a.a; }).length]];
    var head = '<div class="card"><div class="hero"><div class="ask"><input id="bxQ" type="text" placeholder="Search anything, or ask: how much did Gregory send in October?" value="' + esc(UI.q) + '" autocomplete="off"><button type="button" id="bxFind">Search</button><button type="button" class="pri" id="bxAsk">Ask MiniMax</button></div><button type="button" class="gold" id="bxAdd">+ Add task</button></div>' +
      (UI.add ? '<div style="margin-top:12px">' + editForm(null, true) + '</div>' : '') + resultsHtml() + '</div>' +
      '<nav class="nav">' + views.map(function (v) { return '<a data-view="' + v[0] + '" class="' + (UI.view === v[0] ? 'on' : '') + '">' + v[1] + (v[2] ? '<i>' + v[2] + '</i>' : '') + '</a>'; }).join('') + '<a id="bxReload" style="margin-left:auto">↻ refresh</a></nav>';
    var kpis = '<div class="card"><div class="k">' +
      kpi('Business money in · this month', gbp(M.biz), 'target ' + gbp(M.target) + ' · ' + (M.biz >= M.pace ? 'on pace' : gbp(M.pace - M.biz) + ' behind pace'), M.biz >= M.pace ? 'ok' : 'bad', '<b>Where it came from</b><br>' + srcTip + '<br><br>Pace = the target spread evenly over the days of the month. Loans, refunds and money you pass on are not counted.') +
      kpi('Cash now', gbp(M.cash), 'all GBP accounts', '', '<b>By account</b><br>' + (M.bal.map(function (b) { return esc(b.name) + ': <b>' + gbp(b.amt) + '</b>'; }).join('<br>') || 'No balance read.')) +
      kpi('Bills · next 14 days', gbp(M.billsSum), M.bills.length + ' to pay', M.billsSum > M.cash ? 'bad' : '', M.bills.map(function (u) { return dlabel(u.date) + ' · ' + esc(u.title) + ': <b>£' + (+u.amt).toFixed(2) + '</b>'; }).join('<br>') || 'Nothing due.') +
      kpi('Tax jar · move now', gbp(M.jarGap), Math.round(M.tax * 100) + '% of business money', M.jarGap > 1 ? 'warn' : 'ok', 'Business money since 1 Dec: <b>' + gbp(M.jarBase) + '</b><br>Share for tax: <b>' + gbp(M.jarBase * M.tax) + '</b><br>Already moved: <b>' + gbp(M.moved) + '</b>') +
      kpi('You owe', gbp(M.debts.reduce(function (s, d) { return s + (+d.balance || 0); }, 0)), M.debts.length + ' debts', 'warn', M.debts.map(function (d) { return esc(d.name) + ': <b>' + gbp(d.balance) + '</b>' + (d.apr ? ' at ' + d.apr + '%' : ''); }).join('<br>') || 'No debt saved.') +
      (C.dates || []).filter(function (x) { return x.d && daysTo(x.d) >= 0; }).slice(0, 3).map(function (x) { return kpi(esc(x.label), cd(x.d), esc(x.sub || dlabel(x.d)), '', dlabel(x.d) + '. Change key dates in System → Settings.'); }).join('') + '</div></div>';
    var fc = '<section class="card"><h2><b>Cash · next 30 days</b> <span class="cnt"><span class="dot" style="background:var(--jc,#3ee8ff)"></span>known money only &nbsp; <span class="dot" style="background:#4fd39a"></span>with income at your usual pace</span></h2>' + forecastSvg(F) +
      '<small>Red dots are bills and weekly spending. Green dots are payments you expect. Hover any day to see what happens. Add expected payments (a class launch, a client) in System → Settings.</small></section>';
    var matrix = '<section class="card" id="bx-now"><h2><b>Priorities</b> · urgent × important <span class="cnt">' + T.length + ' open · click a task to open it</span></h2>' +
      '<div class="filters"><button type="button" data-biz="" class="' + (UI.biz ? '' : 'on') + '">All</button>' + bizList.map(function (b) { return '<button type="button" data-biz="' + esc(b) + '" class="' + (UI.biz === b ? 'on' : '') + '"><span class="dot" style="background:' + BCOL[b] + '"></span>' + esc(b) + ' ' + T.filter(function (t) { return t.biz === b; }).length + '</button>'; }).join('') + '</div>' +
      '<div class="mx">' + QUAD.map(function (qd) {
        var l = shown.filter(function (t) { return t.q === qd[0]; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
        return '<div class="q" style="--c:' + qd[3] + '"><h3>' + qd[1] + ' · ' + l.length + '</h3><small>' + qd[2] + '</small>' + (l.map(taskHtml).join('') || '<div class="dim">Empty.</div>') + '</div>';
      }).join('') + '</div><small style="margin-top:10px">Urgent = due today or tomorrow, or late. Important = it brings money in or stops money leaving. Change either with Edit.</small></section>';
    var briefC = '<section class="card"><h2><b>Latest brief from Claude</b>' + (brief ? ' · ' + dlabel(brief.at) : '') + '</h2>' + (brief ? '<div style="white-space:pre-wrap">' + esc(brief.text) + '</div>' : '<p>The first daily brief arrives after the next 09:13 run.</p>') + '</section>';
    var moneyC = '<section class="card"><h2><b>Bills, jars and debts</b></h2><div class="g2"><div><table><thead><tr><th>Due</th><th>Bill</th><th></th></tr></thead><tbody>' + (M.bills.map(function (u) { return '<tr><td style="white-space:nowrap">' + dlabel(u.date) + '</td><td>' + esc(u.title) + '</td><td class="n">£' + (+u.amt).toFixed(2) + '</td></tr>'; }).join('') || '<tr><td colspan="3" class="dim">Nothing due in 14 days.</td></tr>') + '</tbody></table></div>' +
      '<div><table><tbody><tr><td><b>Tax jar</b><small>' + Math.round(M.tax * 100) + '% of every business payment</small></td><td class="n">' + gbp(M.jarGap) + ' to move</td></tr>' + M.debts.map(function (d) { return '<tr><td><b>' + esc(d.name) + '</b><small>' + (d.apr ? d.apr + '% interest' : '') + '</small></td><td class="n warn">' + gbp(d.balance) + '</td></tr>'; }).join('') + '</tbody></table><p><button type="button" data-go="finance">open the full Money page</button></p></div></div></section>';
    var pipe = H && H.pipeline ? '<section class="card"><h2><b>Sales funnel</b> · MMM Trading <span class="cnt">hover a row for the detail</span></h2><div class="k">' + H.pipeline.slice(0, 8).map(function (r) { return kpi(esc(r[0]), esc(r[1]), '', '', esc(r[2] || '')); }).join('') + '</div></section>' : '';
    var mkt = '<section class="card"><h2><b>Marketing analysis</b> <span class="cnt">' + esc((H && H.updated) || 'no data') + '</span></h2>' + (H ? '<p>' + esc(H.summary || '') + '</p>' : '<p>The marketing data file could not be read.</p>') +
      moves.map(function (m) { return '<div class="t">' + esc(m) + '</div>'; }).join('') + watch.map(function (w) { return '<div class="t"><b class="bad">' + esc(w[2]) + '</b> · ' + esc(w[0]) + '<small>' + esc(w[1]) + '</small></div>'; }).join('') + '<p><button type="button" data-go="crm">open the full CRM</button></p></section>';
    var learnC = '<section class="card"><h2><b>What the brain learned</b></h2>' + (learn.length ? learn.map(function (l) { return '<div class="t">' + esc(l.text) + '<small>' + esc(l.at) + '</small></div>'; }).join('') : '<p>Lessons from each week\'s results appear here.</p>') + '</section>';
    var access = '<section class="card"><h2><b>Give Claude access</b> <span class="cnt">' + conn.length + ' left</span></h2>' + (conn.length ? conn.map(function (x) { return taskHtml({ title: x.title, detail: x.detail, link: x.link, id: x.id, key: x.id, biz: 'Connect' }); }).join('') : '<p class="ok">Everything is connected.</p>') + '</section>';
    var asksC = '<section class="card"><h2><b>Your questions</b> <span class="cnt">ask in the bar at the top</span></h2>' + (asks.length ? asks.map(function (a) { return '<div class="t"><b>' + esc(a.q) + '</b>' + (a.a ? '<div class="body" style="margin-left:0">' + esc(a.a) + '</div>' : '<small class="warn">Waiting. Claude answers in the next daily run (09:13).</small>') + '<small>' + esc(a.at) + (a.by ? ' · answered by ' + esc(a.by) : '') + ' · <a href="#" data-askdel="' + esc(a.id) + '">remove</a></small></div>'; }).join('') : '<p class="dim">No question yet.</p>') + '</section>';
    var grok = '<section class="card"><h2><b>Grok takeover</b> · every job Grok did, and who does it now</h2><table><thead><tr><th>Job</th><th>Now done by</th><th>Status</th></tr></thead><tbody>' + GROK.map(function (g) { return '<tr><td><b>' + g[0] + '</b></td><td>' + g[1] + '</td><td><span class="dot" style="background:' + (g[3] === 'ok' ? '#4fd39a' : g[3] === 'wait' ? '#f0b341' : '#f2736a') + '"></span>' + g[2] + '</td></tr>'; }).join('') + '</tbody></table></section>';
    var tools = '<div class="g2"><section class="card"><h2><b>Tools</b> · what you pay and the free route</h2><table><tbody>' + TOOLS.map(function (t) { return '<tr><td><b>' + t[0] + '</b><small>' + t[1] + '</small></td><td>' + t[2] + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section class="card"><h2><b>Workers</b> · what runs by itself</h2><table><tbody>' + WORKERS.map(function (w) { return '<tr><td><b>' + w[0] + '</b></td><td class="n">' + w[1] + '</td></tr>'; }).join('') + '</tbody></table><small>Workers prepare. Sending, posting, paying and moving money wait for your tap.</small></section></div>';
    var LK = (window.MMMLock && window.MMMLock.state) || null;
    var secure = '<section class="card" style="border-color:' + (LK && LK.enrolled ? 'rgba(79,211,154,.5)' : 'rgba(242,115,106,.6)') + '"><h2><b>Security</b> · authenticator lock</h2>' +
      (!window.MMMLock ? '<p>Reload the page to load the lock.</p>' : !LK ? '<p class="dim">Checking…</p>' : LK.enrolled
        ? '<p><b class="ok">The lock is ON.</b> After your Google login, the engine also asks for a 6-digit code. The pass lasts while an admin tab is open (at most ' + LK.hours + ' hours). Close every admin tab and the next visit asks for a new code.</p><div class="links"><button type="button" id="lkNow">Lock now</button><button type="button" id="lkNew">Move to a new phone</button><input type="text" id="lkOffCode" placeholder="code" style="width:90px"><button type="button" id="lkOff" class="bad">Turn the lock off</button></div>'
        : '<p><b class="bad">The lock is OFF.</b> Today only your Google login protects this page. Turn on the authenticator: 2 minutes, free, works with Google Authenticator.</p><p><button type="button" class="pri" id="lkSetup">Set up the authenticator</button></p>' + (LK.ready ? '' : '<p class="warn">The engine needs HUB_TOKEN set in Render before the lock can be set up.</p>')) +
      '<small>What it locks: everything that goes through the engine (Money, banks, Mail, sending email, Whop control, the Brain). Members, V.I.P codes and Ayiti P2P read the database with your Google login directly, so turn on Google 2-Step Verification for that account too.</small></section>';
    var settings = '<section class="card"><h2><b>Settings</b> · targets, expected money, weekly costs, key dates</h2>' + cfgForm(C) + '</section>';
    var pages = '<section class="card"><h2><b>All pages</b></h2><div class="links">' + [['finance', 'Money'], ['whop', 'Whop'], ['crm', 'CRM'], ['tv', 'TradingView'], ['social', 'MMM Social+'], ['mail', 'Mail'], ['haiti', 'Ayiti P2P'], ['prop', 'Prop firms'], ['strat', 'Personal Strategy'], ['members', 'Members'], ['terminal', 'Backtest Terminal']].map(function (x) { return '<button type="button" data-go="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<a class="btn" href="https://claude.ai/artifact/Ao8njaJiAzF96SgTywspRr" target="_blank" rel="noopener">The plan</a></div></section>';
    var body = UI.view === 'money' ? kpis + fc + moneyC
      : UI.view === 'growth' ? pipe + '<div class="g2">' + tvCard(M) + audience() + '</div><div class="g2">' + mkt + learnC + '</div>'
      : UI.view === 'system' ? secure + '<div class="g2">' + access + asksC + '</div>' + settings + grok + tools + pages
      : verdict + kpis + matrix + '<div class="g2">' + fc + briefC + '</div>';
    var had = document.querySelector('#bx .nav'), sy = had ? window.scrollY : null;
    $('bx').innerHTML = '<div class="bx">' + head + body + '</div>';
    var rail = document.getElementById('atabs'), root = document.querySelector('#bx .bx');
    if (rail && root) { var cs = getComputedStyle(rail); root.style.setProperty('--bx-top', ((cs.position === 'sticky' ? (parseInt(cs.top, 10) || 0) + rail.offsetHeight : 0) + 8) + 'px'); }
    if (sy != null) window.scrollTo(0, sy);
  }

  function csv(k) {
    var rows = (AUD && AUD[k]) || [], q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var text = 'EMAIL,NAME,COUNTRY,LANGUAGE\n' + rows.map(function (r) { return [r.email, r.name, r.cc, r.lang].map(q).join(','); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'mmm-' + ({ ht: 'kreyol', fr: 'french', en: 'english' })[k] + '-list.csv'; a.click();
  }
  function readForm(f) {
    var g = function (k) { return f.querySelector('[data-f="' + k + '"]'); };
    return { title: g('title').value.trim(), detail: g('detail').value.trim(), biz: g('biz').value, due: g('due').value, imp: g('imp').checked };
  }
  function doAsk(q) {
    q = (q || '').trim(); if (!q) return;
    UI.q = ''; UI.ans = null; UI.busy = true; draw();
    api('/fin/ask', { q: q }).then(function (j) {
      UI.busy = false; D.plan.brain = D.plan.brain || {}; if (j.asks) D.plan.brain.asks = j.asks;
      UI.ans = j.answer || ('Saved your question: "' + q + '"\nInstant answers are not switched on yet, so Claude answers it in the next daily run (09:13). The answer will show under "Your questions".' + (j.error ? '\n(' + j.error + ')' : ''));
      draw();
    }).catch(function (e) { UI.busy = false; UI.ans = e.message; draw(); });
  }

  document.addEventListener('click', function (e) {
    var t = e.target, bx = $('bx'); if (!bx || !bx.contains(t)) return;
    var b;
    if ((b = t.closest('[data-save]'))) {
      var f = b.closest('.form'), v = readForm(f); if (!v.title) return alert('Give the task a name.');
      if (b.dataset.save === 'new') { var id = 'me-' + Date.now().toString(36); UI.add = false; plan({ brainLog: { items: [Object.assign({ id: id }, v)] } }).then(function () { return plan({ brainItem: Object.assign({ id: id }, v) }); }); }
      else { UI.edit = ''; plan({ brainItem: Object.assign({ id: b.dataset.save }, v) }); }
    }
    else if ((b = t.closest('[data-del]'))) { if (b.dataset.sure) { UI.edit = ''; plan({ brainItem: { id: b.dataset.del, status: 'delete' } }); } else { b.dataset.sure = 1; b.textContent = 'Press again to delete'; } }
    else if (t.closest('[data-cancel]')) { UI.edit = ''; UI.add = false; draw(); }
    else if ((b = t.closest('[data-rowdel]'))) b.closest('.r').remove();
    else if ((b = t.closest('[data-rowadd]'))) { var k = b.dataset.rowadd, box = $({ expect: 'cfgExpect', weekly: 'cfgWeekly', dates: 'cfgDates' }[k]), first = box.querySelector('.r'), row; if (first) { row = first.cloneNode(true); [].forEach.call(row.querySelectorAll('input'), function (i) { i.value = ''; }); } else { row = document.createElement('div'); row.className = 'r'; row.dataset.row = k; row.innerHTML = '<input type="text" data-k="label" placeholder="Name"><input type="date" data-k="d"><input type="text" data-k="' + (k === 'dates' ? 'sub' : 'amt') + '" placeholder="' + (k === 'dates' ? 'Small note' : '£') + '">' + (k === 'weekly' ? '<input type="text" data-k="dow" placeholder="Day 0-6 (6 = Saturday)">' : '') + '<button type="button" data-rowdel="1" style="flex:0 0 auto">remove</button>'; } box.appendChild(row); }
    else if (t.id === 'cfgSave') {
      var f2 = $('cfgForm'), C2 = { goal: +$('cfgGoal').value || 0, taxPct: +$('cfgTax').value || 0, steps: {}, expect: [], weekly: [], dates: [] };
      [].forEach.call(f2.querySelectorAll('[data-step]'), function (i) { if (+i.value > 0) C2.steps[i.dataset.step] = +i.value; });
      [].forEach.call(f2.querySelectorAll('[data-row]'), function (r) { var o = {}; [].forEach.call(r.querySelectorAll('[data-k]'), function (i) { o[i.dataset.k] = i.dataset.k === 'amt' || i.dataset.k === 'dow' ? +i.value || 0 : i.value.trim(); }); if (o.label) C2[r.dataset.row].push(o); });
      plan({ brainCfg: C2 }).then(function () { b = $('cfgSave'); if (b) b.textContent = 'Saved ✓'; });
    }
    else if (t.closest('.form') && t.id !== 'tvSave') return;
    else if ((b = t.closest('[data-bi]'))) plan({ brainItem: { id: b.dataset.bi, status: b.dataset.st } });
    else if ((b = t.closest('[data-cx]'))) plan({ cancelDone: b.dataset.cx });
    else if ((b = t.closest('[data-jar]'))) plan({ taxMoved: { amt: +b.dataset.jar } });
    else if ((b = t.closest('[data-edit]'))) { UI.edit = b.dataset.edit; draw(); }
    else if ((b = t.closest('[data-copy]'))) { var body = b.closest('.t').querySelector('.body'); if (body && navigator.clipboard) navigator.clipboard.writeText(body.textContent).then(function () { b.textContent = 'Copied ✓'; }); }
    else if ((b = t.closest('[data-ask-about]'))) { UI.q = 'About the task "' + b.dataset.askAbout + '": '; draw(); var i = $('bxQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else if ((b = t.closest('[data-csv]'))) csv(b.dataset.csv);
    else if ((b = t.closest('[data-go]'))) { e.preventDefault(); if (window.MMMPick) window.MMMPick(b.dataset.go); }
    else if ((b = t.closest('[data-jump]'))) { var el = document.getElementById(b.dataset.jump); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if ((b = t.closest('[data-view]'))) { UI.view = b.dataset.view; if (UI.view === 'system' && window.MMMLock) window.MMMLock.status().then(draw).catch(function () {}); draw(); window.scrollTo({ top: 0 }); }
    else if ((b = t.closest('[data-biz]'))) { UI.biz = b.dataset.biz; draw(); }
    else if ((b = t.closest('[data-askdel]'))) { e.preventDefault(); plan({ brainAskDelete: b.dataset.askdel }); }
    else if ((b = t.closest('[data-open]'))) { UI.open = UI.open === b.dataset.open ? '' : b.dataset.open; UI.edit = ''; draw(); }
    else if (t.id === 'lkSetup' || t.id === 'lkNew') window.MMMLock.setup().catch(function (er) { alert(er.message); });
    else if (t.id === 'lkNow') window.MMMLock.lockNow();
    else if (t.id === 'lkOff') window.MMMLock.off($('lkOffCode').value).then(function () { return window.MMMLock.status(); }).then(draw).catch(function (er) { alert(er.message); });
    else if (t.id === 'bxAdd') { UI.add = !UI.add; draw(); }
    else if (t.id === 'bxFind') { UI.q = $('bxQ').value; UI.ans = null; draw(); }
    else if (t.id === 'bxAsk') doAsk($('bxQ').value);
    else if (t.id === 'bxClear') { UI.q = ''; UI.ans = null; draw(); }
    else if (t.id === 'tvAddBtn') { UI.tvAdd = true; draw(); }
    else if (t.id === 'tvSave') { var nm = $('tvName').value.trim(), dt = $('tvDate').value; if (!nm || !dt) return; UI.tvAdd = false; plan({ brainTvAdd: { d: dt, name: nm } }); }
    else if (t.id === 'bxReload') load();
  });
  document.addEventListener('keydown', function (e) {
    if (!e.target || e.target.id !== 'bxQ' || e.key !== 'Enter') return;
    var v = e.target.value;
    if (/\?\s*$/.test(v) || /^(how|what|when|why|who|which|can|should|do|does|is|are|konbyen|kisa|kijan)\b/i.test(v.trim())) doAsk(v);
    else { UI.q = v; UI.ans = null; draw(); var i = $('bxQ'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } }
  });

  /* Ask / Search from any admin tab */
  (function fab() {
    var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    var b = document.createElement('button'); b.id = 'bxFab'; b.type = 'button'; b.textContent = '⌕ Ask / Search'; b.title = 'Ask MiniMax or search every page';
    b.addEventListener('click', function () { if (window.MMMPick) window.MMMPick('brain'); setTimeout(function () { var i = $('bxQ'); if (i) i.focus(); }, 500); });
    document.body.appendChild(b);
    var tabs = document.getElementById('atabs'), sync = function () { b.hidden = !tabs || tabs.hidden; };
    sync(); if (tabs) new MutationObserver(sync).observe(tabs, { attributes: true, attributeFilter: ['hidden'] });
  })();

  window.MMMBrain = function () { if (!started) { started = true; load(); } else if (D) draw(); };
})();
