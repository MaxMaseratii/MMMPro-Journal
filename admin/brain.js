/* Admin · MiniMax Brain. One page that pulls every business together:
   today's tasks, money and jars, marketing analysis, when to publish on TradingView,
   who to market to (Kreyòl / English) and what Claude needs from Max.
   Reads the Money engine (/api/fin/boot) and the Marketing Hub data file. */
(function () {
  'use strict';
  var BASE = String(window.MMM_ENGINE_URL || '').replace(/\/+$/, '');
  var HUB = 'https://maxmaseratii.github.io/dashboard-analytics-CRM/data.json';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var gbp = function (n) { return (n < 0 ? '−' : '') + '£' + Math.abs(Math.round(n)).toLocaleString('en-GB'); };
  var D = null, H = null, started = false, AUD = null;
  var STEP = { '2026-12': 3000, '2027-01': 3500, '2027-02': 4000, '2027-03': 5000 }, GOAL = 5500, JAR0 = '2026-12-01';
  var NOT_BIZ = { 'Loans & debts received': 1, 'Remittance to pass on': 1, 'Refunds & cashback': 1 };
  var ORDER = ['Money & bills', 'Kreyòl classes', 'MMM Trading', 'Ayiti P2P', 'TableFifty'];
  var WORKERS = [
    ['MiniMax Brain: daily run', 'every day 09:13', 'Money, Whop, cancel emails, posts, marketing analysis. Writes this page.'],
    ['MMM growth brain', 'Monday 08:21', 'Reads Buffer + Whop + TradingView, prepares 7 posts and emails as drafts.'],
    ['Ayiti P2P + TableFifty growth brain', 'Tuesday 08:17', 'Week plan, 5 posts and a video script for each business.'],
    ['TableFifty daily update', 'every day 07:51', 'Affiliates, Stripe, restaurant replies, 5 restaurants to message.'],
    ['Prop firm offers check', 'every day 06:33', 'Updates the offers on maxmaserati.com/prop-firms.'],
    ['MMM Data Library', 'Saturday 09:48', 'Adds the new week of market data for backtests.'],
    ['Money statements reminder', '1st of the month', 'Tells you which statements to import.']
  ];
  var CSS = [
    '.bx{display:grid;gap:16px;font-size:13.5px;line-height:1.45}',
    '.bx .card{border:1px solid var(--rule2,#22303a);border-radius:10px;padding:14px 16px;background:var(--sheet,#0f171d)}',
    '.bx h2{font:600 12px var(--sans,system-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--mute,#8fa0aa);margin:0 0 10px}',
    '.bx h2 b{color:var(--ink,#e8eef1)}',
    '.bx .k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}',
    '.bx .k>div{border:1px solid var(--rule,#1a252d);border-radius:8px;padding:10px 12px}',
    '.bx .k span{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute,#8fa0aa)}',
    '.bx .k b{display:block;font:600 22px var(--mono,ui-monospace);margin:3px 0;color:var(--ink,#e8eef1)}',
    '.bx .ok{color:#4fd39a!important}.bx .bad{color:#f2736a!important}.bx .warn{color:#f0b341!important}',
    '.bx .g2{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:16px}@media (max-width:1050px){.bx .g2{grid-template-columns:minmax(0,1fr)}}',
    '.bx .biz{margin:12px 0 4px;font:600 12px var(--sans,system-ui);color:var(--gold,#e0ad1a);letter-spacing:.05em;text-transform:uppercase}',
    '.bx ul{list-style:none;margin:0;padding:0}.bx li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:8px 0;border-bottom:1px solid var(--rule,#1a252d);align-items:start}',
    '.bx li:last-child{border-bottom:0}.bx li b{color:var(--ink,#e8eef1);font-weight:600}.bx li small,.bx small{display:block;color:var(--mute,#8fa0aa);white-space:pre-wrap}',
    '.bx .due{font:600 11px var(--mono,ui-monospace);padding:2px 6px;border-radius:999px;background:rgba(240,179,65,.13);color:#f0b341;margin-right:6px;white-space:nowrap}',
    '.bx .due.late{background:rgba(242,115,106,.13);color:#f2736a}',
    '.bx button,.bx a.btn{font:600 12px var(--sans,system-ui);border:1px solid var(--rule2,#22303a);background:transparent;color:var(--ink,#e8eef1);border-radius:6px;padding:5px 9px;cursor:pointer;text-decoration:none;white-space:nowrap}',
    '.bx button:hover,.bx a.btn:hover{border-color:var(--teal,#2aa9a9);color:var(--teal,#2aa9a9)}',
    '.bx table{width:100%;border-collapse:collapse}.bx td,.bx th{padding:6px 8px;border-bottom:1px solid var(--rule,#1a252d);text-align:left;vertical-align:top}.bx th{font:600 11px var(--sans,system-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--mute,#8fa0aa)}',
    '.bx td.n{text-align:right;font-family:var(--mono,ui-monospace)}',
    '.bx .links{display:flex;flex-wrap:wrap;gap:8px}.bx p{margin:6px 0;color:#c3cdd2}.bx input{background:transparent;border:1px solid var(--rule2,#22303a);color:var(--ink,#e8eef1);border-radius:6px;padding:5px 8px;width:100px}'
  ].join('');

  function user() { return window.MMM && window.MMM.user && window.MMM.user(); }
  function api(path, body) {
    var u = user(); if (!u) return Promise.reject(new Error('Log in first.'));
    return u.getIdToken().then(function (tok) {
      return fetch(BASE + '/api' + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Something went wrong.'); return j; });
  }
  function plan(patch) { return api('/fin/plan', patch).then(function (j) { D.plan = j.plan; draw(); }).catch(function (e) { alert(e.message); }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysTo(d) { return Math.round((Date.parse(d + 'T12:00:00') - Date.parse(today() + 'T12:00:00')) / 864e5); }
  function dlabel(d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function addDays(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }

  function load() {
    $('bx').innerHTML = '<div class="bx"><div class="card">Loading the brain…</div></div>';
    Promise.all([api('/fin/boot'), fetch(HUB + '?t=' + Date.now()).then(function (r) { return r.json(); }).catch(function () { return null; })])
      .then(function (a) { D = a[0]; H = a[1]; draw(); })
      .catch(function (e) { $('bx').innerHTML = '<div class="bx"><div class="card"><b>Could not load.</b><p>' + esc(e.message) + '</p><button type="button" id="bxRetry">Try again</button></div></div>'; });
  }

  function money() {
    var now = today().slice(0, 7), biz = 0, jarBase = 0;
    (D.rows || []).forEach(function (r) {
      if (r.hidden || r.cat !== 'Income') return;
      if (r.d.slice(0, 7) === now && !NOT_BIZ[r.it]) biz += r.gbp;
      if (r.d >= JAR0 && (r.it === 'Indicator & course sales' || r.it === 'Website build service' || r.it === 'Prop firm payouts')) jarBase += r.gbp;
    });
    var moved = ((D.plan || {}).taxMoved || []).filter(function (x) { return x.d >= JAR0; }).reduce(function (s, x) { return s + x.amt; }, 0);
    var cash = (D.balances || []).reduce(function (s, b) { return s + (b.cur === 'GBP' && b.amt > 0 ? b.amt : 0); }, 0);
    var t = STEP[now] || GOAL, dd = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    return { biz: biz, target: t, pace: t * dd / dim, cash: cash, jarGap: Math.max(0, jarBase * 0.2 - moved), jarBase: jarBase, moved: moved };
  }

  function tasks(M) {
    var T = [], P = D.plan || {};
    (D.upcoming || []).forEach(function (u) { if (u.date && daysTo(u.date) <= 7) T.push({ biz: 'Money & bills', title: u.title + (u.amt ? ' · ' + (u.cur && u.cur !== 'GBP' ? u.amt + ' ' + u.cur : '£' + (+u.amt).toFixed(2)) : ''), due: u.date, go: 'finance' }); });
    if (M.jarGap > 1) T.push({ biz: 'Money & bills', title: 'Move ' + gbp(M.jarGap) + ' to your Wise jar "Tax"', detail: '20% of the ' + gbp(M.jarBase) + ' business money received since 1 Dec.', jar: Math.round(M.jarGap) });
    (P.cancel || []).forEach(function (c) { if (!c.done) T.push({ biz: 'Money & bills', title: 'Cancel ' + c.name + (c.monthly ? ' (saves £' + (+c.monthly).toFixed(2) + ' a month)' : ''), detail: c.emailed ? 'Email sent ' + c.emailed + '. Mark it when they confirm.' : c.asked ? 'Claude writes the cancel email as a Gmail draft in the next daily run.' : 'On your cancel list.', cx: c.key }); });
    ((P.brain || {}).items || []).forEach(function (x) { if (x.status === 'open' && x.biz !== 'Connect') T.push({ biz: x.biz || 'MMM Trading', title: x.title, detail: x.detail, due: x.due, link: x.link, id: x.id }); });
    return T;
  }

  function taskHtml(t) {
    var n = t.due ? daysTo(t.due) : null;
    return '<li><div>' + (t.due ? '<span class="due' + (n < 0 ? ' late' : '') + '">' + (n < 0 ? 'late · ' : n === 0 ? 'today · ' : '') + dlabel(t.due) + '</span>' : '') + '<b>' + esc(t.title) + '</b>' + (t.detail ? '<small>' + esc(t.detail) + '</small>' : '') + (t.link ? '<small><a href="' + esc(t.link) + '" target="_blank" rel="noopener">open</a></small>' : '') + '</div><div>' +
      (t.id ? '<button type="button" data-bi="' + esc(t.id) + '" data-st="done">done</button> <button type="button" data-bi="' + esc(t.id) + '" data-st="skip">skip</button>' : '') +
      (t.cx ? '<button type="button" data-cx="' + esc(t.cx) + '">cancelled</button>' : '') +
      (t.jar ? '<button type="button" data-jar="' + t.jar + '">I moved it</button>' : '') +
      (t.go ? '<button type="button" data-go="' + t.go + '">open</button>' : '') + '</div></li>';
  }

  function tvCard(M) {
    var tv = H && H.tradingview; if (!tv) return '';
    var L = (tv.launches || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }), last = L[0], s = tv.summary || {};
    var since = last ? -daysTo(last.date) : null, next = last ? addDays(last.date, 14) : today();
    if (daysTo(next) < 0) next = today();
    while ([2, 3, 4].indexOf(new Date(next + 'T12:00:00').getDay()) < 0) next = addDays(next, 1); // Tuesday to Thursday only
    var offer = '2026-12-12', pre = addDays(offer, -3);
    var why = M.biz < M.pace ? '<p class="bad"><b>Money is ' + gbp(M.pace - M.biz) + ' behind pace this month.</b> A free script is your fastest lever: publish one now and put the Whop link at the top of the description.</p>' : '<p class="ok">Money is on pace. Keep the 2-week rhythm.</p>';
    return '<div class="card"><h2><b>When to publish on TradingView</b> · your best ad</h2>' +
      '<p>On days you publish a script, visits to your Whop store go up by <b>' + (s.launch_median_change_pct || 0) + '%</b> (normal days: ' + (s.baseline_median_change_pct || 0) + '%). It went up on ' + (s.launch_days_up || 0) + ' of ' + (s.launch_days || 0) + ' launch days.</p>' + why +
      '<table><tbody><tr><td>Last script</td><td>' + (last ? esc((last.names || []).join(', ')) + ' · ' + dlabel(last.date) + ' (' + since + ' days ago)' : 'not known') + '</td></tr>' +
      '<tr><td>Next free script</td><td><b>' + dlabel(next) + '</b> (one every 14 days)</td></tr>' +
      (daysTo(offer) >= 0 ? '<tr><td>Before the class launch</td><td><b>' + dlabel(daysTo(pre) < 0 ? today() : pre) + '</b>: publish 2–3 days before an offer opens, so the visits arrive while people can buy.</td></tr>' : '') +
      '<tr><td>Rule</td><td>Publish Tuesday to Thursday, before the New York open. First line of the description: what it does. Second line: the Whop link.</td></tr></tbody></table></div>';
  }

  function audience() {
    var R = (window.MMMRows ? window.MMMRows() : []).filter(function (r) { return r.email && !r.fake; });
    var seg = { ht: [], fr: [], en: [] };
    R.forEach(function (r) {
      var cc = String(r.cc || '').toLowerCase(), lang = String(r.lang || '').toLowerCase();
      if (cc === 'ht' || cc === 'haiti' || lang.indexOf('ht') === 0) seg.ht.push(r);
      else if (lang.indexOf('fr') === 0) seg.fr.push(r);
      else seg.en.push(r);
    });
    AUD = seg;
    var geo = H && H.geo && (H.geo.groups || [])[0], hv = geo ? (geo.countries || []).filter(function (c) { return /haiti/i.test(c.name); })[0] : null;
    var row = function (k, label, how) { return '<tr><td><b>' + label + '</b><small>' + how + '</small></td><td class="n">' + seg[k].length + '</td><td><button type="button" data-csv="' + k + '">download list</button></td></tr>'; };
    return '<div class="card"><h2><b>Who to market to</b> · website members by language</h2>' +
      (R.length ? '<table><thead><tr><th>List</th><th>People</th><th></th></tr></thead><tbody>' +
        row('ht', 'Kreyòl list', 'Country is Haiti, or the browser language is Haitian Creole. Market in Kreyòl.') +
        row('fr', 'French speakers', 'Browser in French, outside Haiti. Many are diaspora: test Kreyòl first, French second.') +
        row('en', 'English list', 'Everyone else. Market in English.') + '</tbody></table>'
        : '<p>The member list is still loading. Open this tab again in a few seconds.</p>') +
      (geo ? '<p>Site visitors ' + esc(geo.range || '') + ': <b>' + geo.total + '</b> people' + (hv ? ', <b>' + hv.people + ' from Haiti</b>' : '') + '.</p>' : '') +
      '<small>Diaspora Haitians in the US or Canada with an English browser land in the English list. Buyers who paid through Gregory or Guy, and your WhatsApp group, are Kreyòl too: add their emails to the Kreyòl list in Brevo. Each list downloads as a file you can import into Brevo.</small></div>';
  }

  function draw() {
    if (!D) return;
    var M = money(), T = tasks(M), P = D.plan || {}, B = P.brain || {};
    var nowT = T.filter(function (t) { return !t.due || daysTo(t.due) <= 0; }), soon = T.filter(function (t) { return t.due && daysTo(t.due) > 0; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; });
    var group = function (list) {
      var bizs = ORDER.concat(list.map(function (t) { return t.biz; }).filter(function (b, i, a) { return ORDER.indexOf(b) < 0 && a.indexOf(b) === i; }));
      return bizs.map(function (b) { var l = list.filter(function (t) { return t.biz === b; }); return l.length ? '<div class="biz">' + esc(b) + '</div><ul>' + l.map(taskHtml).join('') + '</ul>' : ''; }).join('') || '<p>Nothing here. Good.</p>';
    };
    var conn = (B.items || []).filter(function (x) { return x.biz === 'Connect' && x.status === 'open'; });
    var brief = (B.log || [])[0], learn = (B.learn || []).slice(0, 8);
    var cd = function (label, d, sub) { var n = daysTo(d); return '<div><span>' + label + '</span><b>' + (n > 0 ? n + ' days' : n === 0 ? 'today' : 'done') + '</b><span>' + sub + '</span></div>'; };
    var hubMoves = H && H.next_moves ? H.next_moves.slice(0, 6) : [], watch = H && H.watchlist ? H.watchlist.filter(function (w) { return w[3] === 'danger' || w[3] === 'warning'; }).slice(0, 4) : [];
    $('bx').innerHTML = '<div class="bx">' +
      '<div class="card"><h2><b>Today</b> · ' + dlabel(today()) + '</h2><div class="k">' +
        '<div><span>Business money in this month</span><b class="' + (M.biz >= M.pace ? 'ok' : 'bad') + '">' + gbp(M.biz) + '</b><span>target ' + gbp(M.target) + ' · ' + (M.biz >= M.pace ? 'on pace' : gbp(M.pace - M.biz) + ' behind pace') + '</span></div>' +
        '<div><span>Cash in GBP accounts</span><b>' + gbp(M.cash) + '</b><span>all accounts</span></div>' +
        '<div><span>Tax jar: move now</span><b class="' + (M.jarGap > 1 ? 'warn' : 'ok') + '">' + gbp(M.jarGap) + '</b><span>20% of business money</span></div>' +
        cd('Final class launch', '2026-12-12', 'Sat 12 Dec') + cd('You take over rent', '2027-04-01', '£2,250 a month') +
      '</div></div>' +
      '<div class="g2"><div class="card"><h2><b>Do today</b> · every business, one list (' + nowT.length + ')</h2>' + group(nowT) + '</div>' +
      '<div><div class="card"><h2><b>Latest brief from Claude</b>' + (brief ? ' · ' + dlabel(brief.at) : '') + '</h2>' + (brief ? '<small>' + esc(brief.text) + '</small>' : '<p>The first daily brief arrives after the next 09:13 run.</p>') + '</div>' +
      '<div class="card" style="margin-top:16px"><h2><b>Coming up</b> · next days (' + soon.length + ')</h2>' + (soon.length ? '<ul>' + soon.slice(0, 14).map(function (t) { return taskHtml(Object.assign({}, t, { title: t.title, detail: (t.biz ? t.biz + (t.detail ? ' · ' + t.detail : '') : t.detail) })); }).join('') + '</ul>' : '<p>Nothing planned yet.</p>') + '</div></div></div>' +
      '<div class="card"><h2><b>Give Claude access</b> · connect these so the brain can work without you (' + conn.length + ' left)</h2>' + (conn.length ? '<ul>' + conn.map(function (x) { return taskHtml({ title: x.title, detail: x.detail, link: x.link, id: x.id }); }).join('') + '</ul>' : '<p class="ok">Everything is connected.</p>') + '</div>' +
      '<div class="g2">' + tvCard(M) + audience() + '</div>' +
      '<div class="g2"><div class="card"><h2><b>Marketing analysis</b> · ' + esc((H && H.updated) || 'no data') + '</h2>' + (H ? '<p>' + esc(H.summary || '') + '</p>' : '<p>The marketing data file could not be read.</p>') +
        (hubMoves.length ? '<div class="biz">Next moves</div><ul>' + hubMoves.map(function (m) { return '<li><div>' + esc(m) + '</div><div></div></li>'; }).join('') + '</ul>' : '') +
        (watch.length ? '<div class="biz">Watch list</div><ul>' + watch.map(function (w) { return '<li><div><b>' + esc(w[0]) + '</b><small>' + esc(w[1]) + '</small></div><div><span class="due late">' + esc(w[2]) + '</span></div></li>'; }).join('') + '</ul>' : '') +
        '<p><button type="button" data-go="crm">open the full CRM</button></p></div>' +
      '<div class="card"><h2><b>What the brain learned</b> · it keeps these rules</h2>' + (learn.length ? '<ul>' + learn.map(function (l) { return '<li><div>' + esc(l.text) + '<small>' + esc(l.at) + '</small></div><div></div></li>'; }).join('') + '</ul>' : '<p>Lessons from each week\'s results appear here after the next runs.</p>') + '</div></div>' +
      '<div class="card"><h2><b>Workers</b> · what runs by itself</h2><table><thead><tr><th>Worker</th><th>When</th><th>What it does</th></tr></thead><tbody>' + WORKERS.map(function (w) { return '<tr><td><b>' + w[0] + '</b></td><td>' + w[1] + '</td><td>' + w[2] + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<p>Workers prepare drafts. Sending, posting, paying and moving money always wait for your tap.</p></div>' +
      '<div class="card"><h2><b>Every business</b></h2><div class="links">' + [['finance', 'Money'], ['whop', 'Whop'], ['crm', 'CRM'], ['tv', 'TradingView'], ['social', 'MMM Social+'], ['mail', 'Mail'], ['haiti', 'Ayiti P2P'], ['prop', 'Prop firms'], ['strat', 'Personal Strategy'], ['members', 'Members'], ['terminal', 'Backtest Terminal']].map(function (x) { return '<button type="button" data-go="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
        '<a class="btn" href="https://claude.ai/artifact/Ao8njaJiAzF96SgTywspRr" target="_blank" rel="noopener">The plan (doc)</a><a class="btn" href="https://tablefifty.co.uk" target="_blank" rel="noopener">TableFifty</a><button type="button" id="bxReload">refresh</button></div></div>' +
      '</div>';
  }

  function csv(k) {
    var rows = (AUD && AUD[k]) || [], q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var text = 'EMAIL,NAME,COUNTRY,LANGUAGE\n' + rows.map(function (r) { return [r.email, r.name, r.cc, r.lang].map(q).join(','); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'mmm-' + ({ ht: 'kreyol', fr: 'french', en: 'english' })[k] + '-list.csv'; a.click();
  }

  document.addEventListener('click', function (e) {
    var t = e.target, bx = $('bx'); if (!bx || !bx.contains(t)) return;
    var b;
    if ((b = t.closest('[data-bi]'))) plan({ brainItem: { id: b.dataset.bi, status: b.dataset.st } });
    else if ((b = t.closest('[data-cx]'))) plan({ cancelDone: b.dataset.cx });
    else if ((b = t.closest('[data-jar]'))) plan({ taxMoved: { amt: +b.dataset.jar } });
    else if ((b = t.closest('[data-csv]'))) csv(b.dataset.csv);
    else if ((b = t.closest('[data-go]'))) { if (window.MMMPick) window.MMMPick(b.dataset.go); }
    else if (t.id === 'bxReload' || t.id === 'bxRetry') load();
  });

  window.MMMBrain = function () {
    if (!started) { started = true; var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); load(); }
    else if (D) draw();
  };
})();
