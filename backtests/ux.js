/* Backtests desk - easy way in (Dec 2026).
 * Adds: a left menu in plain words, one search box (pages + MMM words), and hover help on short codes.
 * Changes no test, no number. Uses the page's own TABS / PAGES / GLOSS / show().
 */
(function () {
  'use strict';
  if (typeof TABS === 'undefined' || typeof PAGES === 'undefined') return;
  var GROUPS = [
    ['Start', 'New here? Begin with these.', ['start', 'verdicts', 'book']],
    ['Learn the language', 'Words, indicators and how the tests are run.', ['words', 'ind', 'tested', 'readme']],
    ['Check an idea', 'Pick a question, see the numbers.', ['nyopen', 'levels', 'blocks', 'markets', 'edge', 'mmpdlab', 'prop', 'retest']],
    ['Full data, 2022 to 2025', 'Every row of the big test. For deep digging.', ['answers', 'marg', 'es', 'top', 'topt', 'run', 'cmap', 'bmap', 'proof', 'fsum', 'filt', 'g1', 'g5', 'g15', 'g60']]
  ];
  var STAT = [
    ['WR', 'Win rate: how many trades out of 100 hit the target.'],
    ['PF', 'Profit factor: money won divided by money lost. Above 1 = made money.'],
    ['avg RR', 'Average result per trade, counted in stops. +0.20 = one fifth of a stop won per trade.'],
    ['t-score', 'How sure we are it is not luck. 2 or more = probably real. 3 or more = strong.'],
    ['n', 'How many trades (or days) are in the count. Small n = weak proof.'],
    ['1:2 RR', 'The target is 2 times the stop.'],
    ['BC', 'Body close: the candle closed past the previous high or low.'],
    ['NBC', 'No body close: the candle closed inside the previous candle.']
  ];
  var ids = {}; TABS.forEach(function (t) { if (t.id) ids[t.id] = t; });
  function title(id) { return (PAGES[id] && PAGES[id].t) || (ids[id] && ids[id].name) || id; }
  function sum(id) { return (PAGES[id] && PAGES[id].s) || ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var css = document.createElement('style');
  css.textContent = [
    '@media (min-width:1001px){body{padding-left:264px}#tabs{display:none!important}#bxOpen{display:none}}',
    '#bx{position:fixed;left:0;top:0;bottom:0;width:264px;z-index:50;background:#0d0d0d;border-right:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column;font:400 13px/1.4 Inter,system-ui,sans-serif;color:#c2c2c2;-webkit-user-select:none;user-select:none}',
    '#bx .hd{padding:14px 14px 10px;border-bottom:1px solid rgba(255,255,255,.08)}',
    '#bx .home{display:flex;align-items:center;gap:9px;color:#f4f4f4;font-weight:800;font-size:15px;text-decoration:none;margin-bottom:12px}',
    '#bx .home img{width:28px;height:28px;border-radius:8px}',
    '#bx .home i{font-style:normal;font-weight:500;color:#8e8e8e}',
    '#bxq{width:100%;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#070707;color:#f4f4f4;font:500 13px Inter,system-ui,sans-serif;padding:0 12px 0 34px;outline:none;-webkit-user-select:text;user-select:text;background-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23868d98%27 stroke-width=%272%27 stroke-linecap=%27round%27%3E%3Ccircle cx=%2711%27 cy=%2711%27 r=%277%27/%3E%3Cpath d=%27m20 20-3.5-3.5%27/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:11px center}',
    '#bxq:focus{border-color:#d6a35c}',
    '#bx .hint{font-size:11px;color:#8e8e8e;margin-top:6px}',
    '#bx .hint kbd{font:500 10px "JetBrains Mono",monospace;border:1px solid rgba(255,255,255,.18);border-radius:4px;padding:1px 5px}',
    '#bxl{flex:1;overflow:auto;padding:6px 8px 16px}',
    '#bx .g{padding:14px 8px 4px}',
    '#bx .g b{display:block;font:500 10.5px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:#e8c48f}',
    '#bx .g span{display:block;font-size:11.5px;color:#8e8e8e;margin-top:5px}',
    '#bx button.it{display:block;width:100%;text-align:left;background:none;border:0;border-radius:9px;padding:8px 10px;cursor:pointer;color:#dcdcdc;font:500 13.5px/1.3 Inter,system-ui,sans-serif}',
    '#bx button.it small{display:none;font-size:11.5px;line-height:1.4;color:#8e8e8e;font-weight:400;margin-top:3px}',
    '#bx button.it:hover{background:#1a1a1a;color:#fff}',
    '#bx button.it:hover small,#bx.find button.it small{display:block}',
    '#bx button.it.on{background:#1a1a1a;color:#fff;box-shadow:inset 3px 0 0 #d6a35c}',
    '#bx .w{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px 11px;margin:6px 2px;background:#131313;cursor:pointer}',
    '#bx .w:hover{border-color:rgba(255,255,255,.2)}',
    '#bx .w b{color:#f4f4f4;font:600 13px "JetBrains Mono",monospace}',
    '#bx .w i{font-style:normal;color:#e8c48f;font-size:12px;margin-left:6px}',
    '#bx .w p{margin:5px 0 0;font-size:12px;line-height:1.45;color:#c2c2c2}',
    '#bx .none{padding:14px 10px;color:#8e8e8e}',
    '#bx .ft{border-top:1px solid rgba(255,255,255,.08);padding:10px 14px}',
    '#bx .ft button{width:100%;height:34px;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#dcdcdc;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer}',
    '#bx .ft button:hover{border-color:#d6a35c;color:#fff}',
    '#bxk{position:fixed;left:276px;bottom:14px;z-index:51;width:min(430px,calc(100vw - 24px));background:#131313;border:1px solid rgba(255,255,255,.16);border-radius:14px;box-shadow:0 30px 60px -20px rgba(0,0,0,.8);padding:14px 16px;font:400 12.5px/1.5 Inter,system-ui,sans-serif;color:#c2c2c2}',
    '#bxk h4{margin:0 0 8px;color:#f4f4f4;font:700 14px Inter,system-ui,sans-serif}',
    '#bxk dl{margin:0;display:grid;grid-template-columns:70px 1fr;gap:6px 10px}',
    '#bxk dt{font:600 12px "JetBrains Mono",monospace;color:#e8c48f}',
    '#bxk dd{margin:0}',
    '#bxk a{color:#f4f4f4;cursor:pointer;text-decoration:underline;text-underline-offset:3px}',
    '#bxOpen{position:fixed;left:10px;bottom:46px;z-index:49;height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:#131313;color:#f4f4f4;font:700 13px Inter,system-ui,sans-serif;box-shadow:0 12px 30px -10px rgba(0,0,0,.8);cursor:pointer}',
    '[data-bxh]{text-decoration:underline dotted rgba(232,196,143,.7);text-underline-offset:3px;cursor:help}',
    '@media (max-width:1000px){#bx{transform:translateX(-102%);transition:transform .2s;width:min(300px,88vw);box-shadow:0 0 60px rgba(0,0,0,.7)}#bx.open{transform:none}#bxk{left:12px}}',
    '@media print{#bx,#bxk,#bxOpen{display:none}}'
  ].join('\n');
  document.head.appendChild(css);

  var bx = document.createElement('aside'); bx.id = 'bx'; bx.setAttribute('aria-label', 'Pages and search');
  bx.innerHTML = '<div class="hd"><a class="home" href="/"><img src="/logo-icon-192.png" alt=""><span>MMM <i>Backtests</i></span></a>' +
    '<input id="bxq" type="search" placeholder="Find a test, a word, an idea" aria-label="Search pages and MMM words" autocomplete="off">' +
    '<p class="hint">Press <kbd>/</kbd> to search. Try: GMC, stop, 09:30, gold</p></div>' +
    '<div id="bxl"></div><div class="ft"><button type="button" id="bxkb">What do WR, PF, t-score mean?</button></div>';
  document.body.appendChild(bx);
  var open = document.createElement('button'); open.id = 'bxOpen'; open.type = 'button'; open.textContent = 'Pages and search';
  document.body.appendChild(open);
  open.onclick = function () { bx.classList.add('open'); };
  var q = bx.querySelector('#bxq'), list = bx.querySelector('#bxl');

  function item(id) {
    return '<button type="button" class="it' + (typeof cur !== 'undefined' && cur && cur.id === id ? ' on' : '') + '" data-id="' + id + '">' + esc(title(id)) + '<small>' + esc(sum(id)) + '</small></button>';
  }
  function paint() {
    var s = q.value.trim().toLowerCase(), h = '';
    bx.classList.toggle('find', !!s);
    if (!s) {
      GROUPS.forEach(function (g) { h += '<div class="g"><b>' + g[0] + '</b><span>' + g[1] + '</span></div>' + g[2].filter(function (i) { return ids[i]; }).map(item).join(''); });
      var seen = {}; GROUPS.forEach(function (g) { g[2].forEach(function (i) { seen[i] = 1; }); });
      var rest = Object.keys(ids).filter(function (i) { return !seen[i]; });
      if (rest.length) h += '<div class="g"><b>More</b></div>' + rest.map(item).join('');
    } else {
      var pg = Object.keys(ids).filter(function (i) { return (title(i) + ' ' + sum(i) + ' ' + ids[i].name).toLowerCase().indexOf(s) >= 0; });
      var wd = (typeof GLOSS !== 'undefined' ? GLOSS : []).filter(function (g) { return (g[0] + ' ' + g[1]).toLowerCase().indexOf(s) >= 0; });
      if (wd.length < 6 && typeof GLOSS !== 'undefined') GLOSS.forEach(function (g) { if (wd.indexOf(g) < 0 && wd.length < 12 && (g[3] + ' ' + g[4]).toLowerCase().indexOf(s) >= 0) wd.push(g); });
      var wfirst = wd.some(function (g) { return g[0].toLowerCase().split(' / ').some(function (k) { return k.indexOf(s) === 0; }); });
      var ph = pg.length ? '<div class="g"><b>Pages</b></div>' + pg.map(item).join('') : '';
      var wh = wd.length ? '<div class="g"><b>MMM words</b><span>Click a word to see it in the dictionary.</span></div>' + wd.slice(0, 12).map(function (g) {
        return '<div class="w" data-w="' + esc(g[0]) + '"><b>' + esc(g[0]) + '</b><i>' + esc(g[1]) + '</i><p>' + esc(g[3]) + '</p></div>';
      }).join('') : '';
      h = wfirst ? wh + ph : ph + wh;
      if (!pg.length && !wd.length) h = '<p class="none">Nothing found. Try a shorter word, like "stop" or "gap".</p>';
    }
    list.innerHTML = h;
  }
  q.addEventListener('input', paint);
  list.addEventListener('click', function (e) {
    var b = e.target.closest('.it'), w = e.target.closest('.w');
    if (b) { show(b.dataset.id); bx.classList.remove('open'); }
    else if (w) { if (typeof WS !== 'undefined') { WS.q = w.dataset.w.split(' / ')[0]; WS.c = 'all'; } show('words'); bx.classList.remove('open'); }
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
    if (e.key === '/' && !typing) { e.preventDefault(); bx.classList.add('open'); q.focus(); q.select(); }
    else if (e.key === 'Escape') { if (document.getElementById('bxk')) document.getElementById('bxk').remove(); else if (t === q) { q.value = ''; paint(); q.blur(); } bx.classList.remove('open'); }
    else if (e.key === 'Enter' && t === q) { var f = list.querySelector('.it,.w'); if (f) f.click(); }
  });
  document.addEventListener('click', function (e) { if (bx.classList.contains('open') && !e.target.closest('#bx,#bxOpen')) bx.classList.remove('open'); });

  // the short-codes card
  bx.querySelector('#bxkb').onclick = function () {
    var k = document.getElementById('bxk'); if (k) { k.remove(); return; }
    k = document.createElement('div'); k.id = 'bxk';
    k.innerHTML = '<h4>The short codes, in plain words</h4><dl>' + STAT.map(function (s) { return '<dt>' + s[0] + '</dt><dd>' + s[1] + '</dd>'; }).join('') + '</dl><p style="margin:10px 0 0">Every other word is in the <a id="bxkw">MMM dictionary</a>. Green = good, red = bad, on every table.</p>';
    document.body.appendChild(k);
    k.querySelector('#bxkw').onclick = function () { k.remove(); show('words'); };
  };

  // hover help on table headers that are a known short code
  var HELP = {}; STAT.forEach(function (s) { HELP[s[0].toLowerCase()] = s[1]; });
  HELP['t'] = HELP['t-score']; HELP['wr'] = HELP['wr']; HELP['avg rr'] = HELP['avg rr']; HELP['trades'] = HELP['n'];
  if (typeof GLOSS !== 'undefined') GLOSS.forEach(function (g) { g[0].split(' / ').forEach(function (k) { k = k.trim().toLowerCase(); if (k && !HELP[k]) HELP[k] = g[1] + ': ' + g[3]; }); });
  function hints() {
    document.querySelectorAll('#scroll th:not([data-bxh]),#scroll .chip:not([data-bxh])').forEach(function (el) {
      var k = (el.textContent || '').trim().toLowerCase();
      if (k.length < 13 && HELP[k]) { el.setAttribute('data-bxh', '1'); if (!el.title) el.title = HELP[k]; } else el.setAttribute('data-bxh', '');
    });
  }
  var tm = 0; new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(hints, 250); }).observe(document.getElementById('scroll'), { childList: true, subtree: true });

  // keep the menu in step with the page
  var _show = show;
  window.show = show = function (id) { var kk = document.getElementById('bxk'); if (kk) kk.remove(); var r = _show(id); setTimeout(function () { list.querySelectorAll('.it').forEach(function (b) { b.classList.toggle('on', typeof cur !== 'undefined' && cur && b.dataset.id === cur.id); }); }, 0); return r; };
  paint();
})();
