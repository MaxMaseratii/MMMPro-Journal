/* Admin · Mail tab — MiniMax OS "Mail Core" v2.
   A full mail client for every inbox: folders, search, conversations, reply, reply all,
   forward with attachments, new email, undo send, drafts, stars, restore, notifications.
   Talks to the MiniMax OS engine (window.MMM_ENGINE_URL in /assets/mmm-config.js) with your
   admin Firebase login; the engine checks that login on every call.
   Speed: the Inbox comes from the engine's memory; other views load each inbox in parallel and
   show results as they arrive; every view is kept on screen and refreshed quietly. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var BASE = String(window.MMM_ENGINE_URL || '').replace(/\/+$/, '');
  var LS_KEY = 'mmm.mail.snapshot.v2', LS_CONTACTS = 'mmm.mail.contacts.v1', LS_DRAFT = 'mmm.mail.draft.';
  var COLORS = { dr: '#3ee8ff', infotrade: '#f5c518', bmb: '#b28cff', misterbme: '#36f1a1' };
  var NAMES = { dr: 'DR', infotrade: 'INFOTRADE', bmb: 'BMB', misterbme: 'MISTERBME' };
  var UNDO_MS = 5000, MAX_UPLOAD = 24 * 1024 * 1024;

  /* Views: inbox views come from the engine's memory; the rest ask Gmail live. */
  var VIEWS = [
    { id: 'all', label: 'Inbox', icon: '▤', boot: true },
    { id: 'unread', label: 'Unread', icon: '●', boot: true, unread: true },
    { id: 'starred', label: 'Starred', icon: '★', folder: 'all', q: 'is:starred' },
    { id: 'sent', label: 'Sent', icon: '➤', folder: 'sent', sent: true },
    { id: 'allmail', label: 'All mail', icon: '≡', folder: 'all' },
    { id: 'spam', label: 'Spam', icon: '⚠', folder: 'spam' },
    { id: 'trash', label: 'Trash', icon: '🗑', folder: 'trash' },
    { sep: 'Smart' },
    { id: 'today', label: 'Today', icon: '◷', folder: 'inbox', q: 'newer_than:1d' },
    { id: 'money', label: 'Money', icon: '$', folder: 'inbox', q: '(payment OR payout OR invoice OR receipt OR refund OR declined OR transaction OR wages OR whop)' },
    { id: 'people', label: 'People', icon: '☺', folder: 'inbox', q: 'category:primary -from:(noreply OR no-reply OR notifications OR donotreply OR mailer-daemon)' },
    { id: 'files', label: 'Attachments', icon: '📎', folder: 'inbox', q: 'has:attachment' },
    { id: 'promos', label: 'Promos', icon: '%', folder: 'inbox', q: 'category:promotions' }
  ];
  var viewOf = function (id) { return VIEWS.filter(function (v) { return v.id === id; })[0] || VIEWS[0]; };


  /* ---------- themes: switch the whole look to fit the mood ---------- */
  var THEMES = [
    { id: 'jarvis', name: 'Jarvis', sw: ['#3ee8ff', '#04080c'], acc: { dr: '#3ee8ff', infotrade: '#f5c518', bmb: '#b28cff', misterbme: '#36f1a1' } },
    { id: 'glass', name: 'Holo Glass', sw: ['#a78bfa', '#22d3ee'], acc: { dr: '#6ee7ff', infotrade: '#fde68a', bmb: '#c4b5fd', misterbme: '#6ee7b7' } },
    { id: 'cyber', name: 'Neon Cyberpunk', sw: ['#ff00aa', '#fcee0a'], font: ['orbitron', 'rajdhani'], acc: { dr: '#00ffd0', infotrade: '#fcee0a', bmb: '#ff00aa', misterbme: '#7dff6b' } },
    { id: 'mission', name: 'Mission Control', sw: ['#ff5a1f', '#0b0b0b'], acc: { dr: '#9ad7ff', infotrade: '#ffb347', bmb: '#c9a7ff', misterbme: '#7be3a6' } },
    { id: 'term', name: 'Hacker Terminal', sw: ['#39ff6a', '#000'], font: ['vt323'], acc: { dr: '#39ff6a', infotrade: '#b6ff4a', bmb: '#7dffb0', misterbme: '#00ff9c' } },
    { id: 'synth', name: 'Synthwave', sw: ['#ff2e88', '#ffb347'], font: ['audiowide'], acc: { dr: '#00e5ff', infotrade: '#ffd23f', bmb: '#ff2e88', misterbme: '#b388ff' } },
    { id: 'tron', name: 'Tron Grid', sw: ['#00e5ff', '#ff8a00'], font: ['orbitron', 'rajdhani'], acc: { dr: '#00e5ff', infotrade: '#ff8a00', bmb: '#7ff3ff', misterbme: '#ffb35c' } },
    { id: 'bento', name: 'Stealth Bento', sw: ['#fafafa', '#3b82f6'], font: ['inter'], acc: { dr: '#60a5fa', infotrade: '#fbbf24', bmb: '#c084fc', misterbme: '#34d399' } }
  ];
  var LS_THEME = 'mmm.mail.theme.v1';
  var THEME = (function () { var t = null; try { t = localStorage.getItem(LS_THEME); } catch (e) {} return THEMES.some(function (x) { return x.id === t; }) ? t : 'jarvis'; })();
  var FONTS = { orbitron: 'orbitron@5/index.css', rajdhani: 'rajdhani@5/600.css', vt323: 'vt323@5/index.css', audiowide: 'audiowide@5/index.css', inter: 'inter@5/index.css' };
  function themeOf(id) { return THEMES.filter(function (t) { return t.id === id; })[0] || THEMES[0]; }
  function loadFonts(t) {
    (t.font || []).forEach(function (f) {
      if (document.getElementById('mxf-' + f)) return;
      var l = document.createElement('link'); l.id = 'mxf-' + f; l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/npm/@fontsource/' + FONTS[f];
      document.head.appendChild(l);
    });
  }
  function setTheme(id, quiet) {
    var t = themeOf(id); THEME = t.id;
    try { localStorage.setItem(LS_THEME, t.id); } catch (e) {}
    loadFonts(t);
    $('mail').setAttribute('data-th', t.id);
    document.body.setAttribute('data-mxth', t.id);
    drawThemes(); drawSide(); drawList();
    if (OPEN && READS[OPEN]) { var m = READS[OPEN]; if ($('mxBody')) showBody(m, 'mxBody', m.html ? 'orig' : 'text'); }
    if (!quiet) toast('THEME · ' + t.name.toUpperCase());
  }
  function drawThemes() {
    var box = $('mxThemes'); if (!box) return;
    box.innerHTML = THEMES.map(function (t, i) {
      return '<button type="button" class="th" data-th="' + t.id + '" aria-pressed="' + (t.id === THEME) + '" title="' + esc(t.name) + ' (T to cycle)"><i style="background:linear-gradient(135deg,' + t.sw[0] + ' 50%,' + t.sw[1] + ' 50%)"></i><span>' + (i + 1) + ' · ' + esc(t.name) + '</span></button>';
    }).join('');
  }

  var started = false, ACC = [], ROWS = [], SEL = {}, OPEN = null, CUR = -1, VIEW = 'all', POD = 'all', QUERY = '';
  var READS = {}, INFLIGHT = {}, LAST_MS = null, SYNCED = null, LIVE = false, VCACHE = {}, LOADID = 0, MORE = true, SEEN = null;
  var CONTACTS = loadJSON(LS_CONTACTS) || {};
  var COMP = null; // the open composer

  var STYLE = [
    '#mail{--jc:#3ee8ff;--jc2:#9ff6ff;--jt:#d8f4fb;--jd:#6f8c98;--jf:#4a6370;--jl:rgba(62,232,255,.16);--jl2:rgba(62,232,255,.32);--jp:rgba(8,20,27,.82);--jok:#36f1a1;--jwarn:#ffb23e;--jbad:#ff5d6c;--gold:#f5c518;',
    'position:relative;display:grid;gap:12px;padding:14px;border-radius:10px;color:var(--jt);',
    'background:radial-gradient(1200px 400px at 15% -10%,rgba(62,232,255,.09),transparent 60%),linear-gradient(rgba(62,232,255,.03) 1px,transparent 1px) 0 0/28px 28px,linear-gradient(90deg,rgba(62,232,255,.03) 1px,transparent 1px) 0 0/28px 28px,#04080c;border:1px solid var(--jl)}',
    '#mail [hidden]{display:none!important}',
    '#mail kbd{font:600 10px var(--mono);color:var(--jc);border:1px solid var(--jl2);border-radius:3px;padding:0 4px}',
    '#mail .lbl{font:600 10.5px/1 var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--jd)}',
    '#mail .pnl{position:relative;background:var(--jp);border:1px solid var(--jl);border-radius:8px}',
    '#mail button{font-family:inherit}',
    '#mail .pnl:before,#mail .pnl:after{content:"";position:absolute;width:14px;height:14px;border:2px solid var(--jc);opacity:.75;pointer-events:none}',
    '#mail .pnl:before{top:-1px;left:-1px;border-right:0;border-bottom:0;border-radius:8px 0 0 0}',
    '#mail .pnl:after{bottom:-1px;right:-1px;border-left:0;border-top:0;border-radius:0 0 8px 0}',
    '#mail .tag{position:absolute;top:-6px;left:18px;padding:0 6px;background:#04080c;z-index:1}',
    '#mail .hud{display:grid;grid-template-columns:170px minmax(0,1fr);gap:18px;align-items:center;padding:18px}',
    '#mail .core{position:relative;width:160px;height:160px}',
    '#mail .core svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}',
    '#mail .spin{transform-origin:80px 80px;animation:mxspin 24s linear infinite}#mail .spin2{transform-origin:80px 80px;animation:mxspin 60s linear infinite reverse}',
    '@keyframes mxspin{to{transform:rotate(360deg)}}',
    '#mail .core .ctr{position:absolute;inset:0;display:grid;place-content:center;text-align:center}',
    '#mail .core .big{font:700 28px/1 var(--mono);color:var(--jc2);text-shadow:0 0 18px rgba(62,232,255,.55)}',
    '#mail .core .sm{font:600 9.5px/1 var(--mono);letter-spacing:.22em;color:var(--jd);margin-top:6px}',
    '#mail h2.ttl{margin:0;font:700 19px/1.1 var(--sans);letter-spacing:.14em;text-transform:uppercase;color:#eafcff}#mail h2.ttl b{color:var(--jc)}',
    '#mail .hud .stat{margin:8px 0 14px}',
    '#mail .dot{animation:mxpulse 2s ease-in-out infinite}@keyframes mxpulse{50%{opacity:.35}}',
    '#mail .cmd{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 12px 12px}',
    '#mail .scan{position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,var(--jc),transparent);opacity:0;pointer-events:none}',
    '#mail .scan.go{animation:mxscan .8s ease-out}@keyframes mxscan{0%{opacity:.9;top:0}100%{opacity:0;top:100%}}',
    '#mail .lhead{padding-top:14px}',
    '@media (max-width:1050px){#mail .hud{grid-template-columns:1fr;justify-items:center;text-align:center}#mail .hud .stat{justify-content:center}#mail .hud>div:last-child{width:100%}}',
    /* top bar */
    '#mail .top{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 12px}',
    '#mail .brand{font:700 14px/1 var(--sans);letter-spacing:.16em;text-transform:uppercase;color:#eafcff;white-space:nowrap}#mail .brand b{color:var(--jc)}',
    '#mail .prompt{flex:1;min-width:220px;display:flex;align-items:center;gap:8px;border:1px solid var(--jl2);border-radius:6px;padding:0 10px;background:rgba(2,8,12,.85)}',
    '#mail .prompt:focus-within{border-color:var(--jc);box-shadow:0 0 0 3px rgba(62,232,255,.12)}',
    '#mail .prompt span{font:700 15px var(--mono);color:var(--jc)}',
    '#mail .prompt input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#eafcff;font:13.5px var(--mono);padding:9px 0}',
    '#mail .prompt input::placeholder{color:var(--jf)}',
    '#mail .stat{display:flex;flex-wrap:wrap;gap:4px 14px;font:600 10.5px var(--mono);letter-spacing:.08em;color:var(--jd)}',
    '#mail .stat i{font-style:normal;color:var(--jt)}#mail .stat .on{color:var(--jok)}#mail .stat .warn{color:var(--jwarn)}#mail .stat .bad{color:var(--jbad)}',
    '#mail .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--jok);box-shadow:0 0 8px var(--jok);margin-right:6px;vertical-align:middle}',
    '#mail .hb{font:600 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--jd);background:transparent;border:1px solid var(--jl);border-radius:5px;padding:7px 10px;cursor:pointer;transition:all .12s;white-space:nowrap}',
    '#mail .hb:hover{color:var(--jt);border-color:var(--jl2);background:rgba(62,232,255,.05)}',
    '#mail .hb kbd{margin-right:6px}#mail .hb.dg:hover{color:var(--jbad);border-color:var(--jbad)}',
    '#mail .hb.pri{color:#02131a;background:var(--jc);border-color:var(--jc);box-shadow:0 0 16px -6px var(--jc)}#mail .hb.pri:hover{background:var(--jc2)}',
    '#mail .hb:disabled{opacity:.5;cursor:wait}',
    /* body grid */
    '#mail .body{display:grid;grid-template-columns:200px minmax(0,1fr) minmax(0,1.35fr);gap:12px;align-items:start}',
    '#mail .side{padding:16px 10px 10px;display:grid;gap:2px;position:sticky;top:10px}',
    '#mail .compose{width:100%;margin-bottom:8px;padding:11px 12px;font-size:12px}',
    '#mail .nav{display:flex;align-items:center;gap:9px;width:100%;text-align:left;background:transparent;border:0;border-radius:5px;color:#a9c6cf;font-size:13px;padding:7px 9px;cursor:pointer}',
    '#mail .nav:hover{background:rgba(62,232,255,.06);color:#eafcff}',
    '#mail .nav[aria-pressed=true]{background:rgba(62,232,255,.13);color:#f3fdff;font-weight:600}',
    '#mail .nav .ic{width:16px;text-align:center;color:var(--jd);font-size:12px}#mail .nav[aria-pressed=true] .ic{color:var(--jc)}',
    '#mail .nav .n{margin-left:auto;font:600 11px var(--mono);color:var(--jd)}#mail .nav[aria-pressed=true] .n{color:var(--jc)}',
    '#mail .sep{margin:12px 9px 4px}',
    '#mail .accs{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}',
    '#mail .pod{--pc:var(--jc);position:relative;overflow:hidden;text-align:left;cursor:pointer;color:var(--jt);background:var(--jp);border:1px solid var(--jl);border-radius:8px;padding:9px 12px;transition:border-color .12s,box-shadow .12s,transform .12s}',
    '#mail .pod:hover{border-color:var(--jl2);transform:translateY(-1px)}',
    '#mail .pod[aria-pressed=true]{border-color:var(--pc);box-shadow:0 0 0 1px var(--pc) inset,0 0 22px -8px var(--pc);background:color-mix(in srgb,var(--pc) 10%,var(--jp))}',
    '#mail .pod .nm{font:700 11px var(--mono);letter-spacing:.14em;color:var(--pc)}',
    '#mail .pod .ad{font-size:11px;color:var(--jd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}',
    '#mail .pod .n{font:700 20px/1.15 var(--mono);margin-top:4px;color:#f1fdff}#mail .pod .n small{font-size:9.5px;color:var(--jd);letter-spacing:.14em;margin-left:6px}',
    '#mail .pod .st{position:absolute;top:10px;right:10px;width:7px;height:7px;border-radius:50%;background:var(--jok);box-shadow:0 0 8px var(--jok)}#mail .pod .st.bad{background:var(--jbad);box-shadow:0 0 8px var(--jbad)}',
    '#mail .pod .bar2{position:absolute;left:0;bottom:0;height:2px;background:var(--pc);box-shadow:0 0 10px var(--pc)}',
    '@media (max-width:560px){#mail .accs{grid-template-columns:1fr 1fr}#mail .pod .ad{display:none}}',
    '#mail .acc{--pc:var(--jc)}#mail .acc .ic{width:8px;height:8px;border-radius:50%;background:var(--pc);box-shadow:0 0 8px var(--pc);margin:0 4px}',
    '#mail .acc.bad .ic{background:var(--jbad);box-shadow:0 0 8px var(--jbad)}#mail .acc .nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#mail .acc[aria-pressed=true]{background:color-mix(in srgb,var(--pc) 16%,transparent)}',
    /* list */
    '#mail .lhead{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid var(--jl);min-height:42px;flex-wrap:wrap}',
    '#mail .lhead .ttl{font:700 12px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:#eafcff}',
    '#mail .lhead .sp{flex:1}',
    '#mail .lhead input[type=checkbox]{-webkit-appearance:none;appearance:none;width:14px;height:14px;border:1px solid var(--jl2);border-radius:3px;cursor:pointer;margin:0}',
    '#mail .lhead input:checked{background:var(--jc);border-color:var(--jc)}',
    '#mail .stream{max-height:calc(100vh - 170px);min-height:320px;overflow:auto;scrollbar-color:var(--jl2) transparent}',
    '#mail .row{--pc:var(--jc);display:grid;grid-template-columns:18px 18px minmax(0,1fr) auto;gap:2px 8px;padding:9px 12px 9px 14px;border-top:1px solid rgba(62,232,255,.07);cursor:pointer;position:relative;transition:background .1s,opacity .18s,transform .18s}',
    '#mail .row:first-child{border-top:0}',
    '#mail .row:before{content:"";position:absolute;left:0;top:8px;bottom:8px;width:2px;border-radius:2px;background:var(--pc);opacity:.45}',
    '#mail .row:hover{background:rgba(62,232,255,.045)}#mail .row.cur{background:rgba(62,232,255,.07)}#mail .row.cur:before{opacity:1;box-shadow:0 0 10px var(--pc)}',
    '#mail .row.on{background:rgba(62,232,255,.12)}#mail .row.out{opacity:0;transform:translateX(24px)}',
    '#mail .row input{margin:2px 0 0;-webkit-appearance:none;appearance:none;width:14px;height:14px;border:1px solid var(--jl2);border-radius:3px;background:rgba(2,8,12,.8);cursor:pointer}',
    '#mail .row input:checked{background:var(--jc);border-color:var(--jc);box-shadow:inset 0 0 0 2px #04080c}',
    '#mail .star{background:none;border:0;padding:0;cursor:pointer;color:var(--jf);font-size:14px;line-height:1;margin-top:1px}#mail .star:hover{color:var(--gold)}#mail .star.on{color:var(--gold);text-shadow:0 0 8px rgba(245,197,24,.6)}',
    '#mail .row .who{font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#b9d4dc}',
    '#mail .row.un .who{color:#f3fdff}#mail .row.un .who:after{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--jc);box-shadow:0 0 8px var(--jc);margin-left:7px;vertical-align:middle}',
    '#mail .row time{font:600 11px var(--mono);color:var(--jd);white-space:nowrap}#mail .row.un time{color:var(--jc)}',
    '#mail .row .sub,#mail .row .sn{grid-column:3/5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#mail .row .sub{font-size:13px;color:#93aeb7}#mail .row.un .sub{color:#e0f4f8;font-weight:600}#mail .row .sn{font-size:12px;color:var(--jf)}',
    '#mail .row .ac{font:700 9.5px var(--mono);letter-spacing:.14em;color:var(--pc);margin-right:7px}',
    '#mail .row .ico{color:var(--jd);font-size:11px;margin-left:5px}',
    '#mail .more{display:block;width:calc(100% - 24px);margin:10px 12px 14px}',
    '#mail .empty{padding:34px 18px;text-align:center;color:var(--jd);font:12.5px var(--mono);letter-spacing:.06em}',
    '#mail .err{color:var(--jbad)}',
    /* reader */
    '#mail .dec{padding:20px 18px 16px;min-height:360px}',
    '#mail .dec h3{margin:2px 0 10px;font:700 19px/1.3 var(--sans);color:#f3fdff;word-break:break-word}',
    '#mail .bar{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px;padding-bottom:12px;border-bottom:1px solid var(--jl)}',
    '#mail .bar .grow{flex:1}',
    '#mail .meta{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 12px;font:12px/1.5 var(--mono);color:#a9c6cf;word-break:break-word}',
    '#mail .meta b{color:var(--jd);font-weight:600;letter-spacing:.12em;font-size:10.5px;padding-top:2px}',
    '#mail .views{display:flex;gap:6px;margin-top:12px;align-items:center}',
    '#mail .chip{font:600 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--jd);background:transparent;border:1px solid var(--jl);border-radius:4px;padding:5px 9px;cursor:pointer}',
    '#mail .chip[aria-pressed=true]{color:#02131a;background:var(--jc);border-color:var(--jc)}',
    '#mail .atts{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}',
    '#mail .att{display:inline-flex;align-items:center;gap:6px;font:12px var(--mono);color:#cfe3e9;background:rgba(62,232,255,.06);border:1px solid var(--jl);border-radius:5px;padding:6px 9px;cursor:pointer;max-width:100%}',
    '#mail .att:hover{border-color:var(--jc);color:#fff}#mail .att span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}#mail .att small{color:var(--jd)}',
    '#mail iframe.orig{width:100%;height:calc(100vh - 360px);min-height:420px;border:1px solid var(--jl);border-radius:6px;background:#fff;margin-top:12px;display:block}',
    '#mail pre.txt{white-space:pre-wrap;word-break:break-word;font:14px/1.65 var(--sans);color:#d6eef4;margin:12px 0 0;max-height:calc(100vh - 360px);overflow:auto}',
    '#mail .quick{display:flex;gap:8px;margin-top:14px}#mail .quick .hb{flex:1;padding:11px}',
    '#mail .back{display:none}',
    /* conversation */
    '#mail .conv{margin-top:6px;display:grid;gap:8px}',
    '#mail .cm{border:1px solid var(--jl);border-radius:6px;background:rgba(2,8,12,.5)}',
    '#mail .cm>.ch{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:9px 12px;cursor:pointer}',
    '#mail .cm .cf{font-weight:600;font-size:13px;color:#e6f7fb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#mail .cm .cs{grid-column:1/3;font-size:12px;color:var(--jf);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#mail .cm .cb{padding:0 12px 12px}#mail .cm.shut .cb{display:none}#mail .cm:not(.shut) .cs{display:none}',
    '#mail .cm iframe.orig{height:460px;min-height:0}',
    '#mail .sk{height:12px;border-radius:3px;background:linear-gradient(90deg,rgba(62,232,255,.05),rgba(62,232,255,.14),rgba(62,232,255,.05));background-size:200% 100%;animation:mxsk 1.2s linear infinite;margin:8px 0}',
    '@keyframes mxsk{to{background-position:-200% 0}}',
    '#mail .warnbox{padding:12px 14px;font-size:13px;color:#cfe3e9}#mail .warnbox ul{margin:6px 0 0;padding-left:18px}#mail .warnbox b{color:var(--jwarn)}',
    '#mail details.conn summary{cursor:pointer;padding:12px 14px;list-style:none}#mail details.conn summary::-webkit-details-marker{display:none}',
    '#mail details.conn .in{padding:0 14px 14px;font-size:13px;color:var(--jd)}',
    '#mail .url{display:flex;gap:8px;margin:8px 0}#mail .url input{flex:1;min-width:0;background:#02080c;color:var(--jt);border:1px solid var(--jl2);border-radius:5px;padding:8px;font:12px var(--mono)}',
    '#mail .keys{font:11px var(--mono);color:var(--jf);letter-spacing:.06em;text-align:center;line-height:2}#mail .keys kbd{color:var(--jd);border-color:var(--jl);margin:0 3px}',
    /* composer (lives on <body> so it floats over everything) */
    '.mxc{--jc:#3ee8ff;--jl:rgba(62,232,255,.18);--jl2:rgba(62,232,255,.34);--jd:#6f8c98;position:fixed;right:22px;bottom:0;z-index:9998;width:min(620px,calc(100vw - 24px));max-height:calc(100vh - 40px);display:flex;flex-direction:column;background:#061017;color:#d8f4fb;border:1px solid var(--jl2);border-bottom:0;border-radius:10px 10px 0 0;box-shadow:0 0 0 1px rgba(0,0,0,.4),0 18px 60px -10px rgba(0,0,0,.8),0 0 40px -18px var(--jc);font:13.5px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}',
    '.mxc.big{right:50%;transform:translateX(50%);width:min(980px,calc(100vw - 24px));height:calc(100vh - 60px);bottom:30px;border-bottom:1px solid var(--jl2);border-radius:10px}',
    '.mxc.min .cbody,.mxc.min .cfoot{display:none}',
    '.mxc [hidden]{display:none!important}',
    '.mxc .chead{display:flex;align-items:center;gap:8px;padding:9px 12px;background:rgba(62,232,255,.08);border-bottom:1px solid var(--jl);border-radius:10px 10px 0 0;cursor:pointer}',
    '.mxc .chead b{flex:1;font:700 12px ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#eafcff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.mxc .ib{background:none;border:0;color:var(--jd);font-size:15px;cursor:pointer;padding:2px 6px;border-radius:4px}.mxc .ib:hover{color:#fff;background:rgba(62,232,255,.1)}',
    '.mxc .cbody{display:flex;flex-direction:column;flex:1;min-height:0;overflow:auto}',
    '.mxc .fl{display:flex;align-items:center;gap:8px;border-bottom:1px solid rgba(62,232,255,.1);padding:0 12px;position:relative}',
    '.mxc .fl label{font:600 10.5px ui-monospace,Menlo,monospace;letter-spacing:.12em;color:var(--jd);text-transform:uppercase;min-width:52px}',
    '.mxc .fl input,.mxc .fl select{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#eafcff;font:inherit;padding:9px 0}',
    '.mxc .fl select{cursor:pointer}.mxc .fl select option{background:#061017}',
    '.mxc .fl .tg{font:600 11px ui-monospace,Menlo,monospace;color:var(--jd);background:none;border:0;cursor:pointer;padding:4px}.mxc .fl .tg:hover{color:var(--jc)}',
    '.mxc textarea{flex:1;min-height:220px;resize:none;background:transparent;border:0;outline:0;color:#eafcff;font:14px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:12px}',
    '.mxc .orighint{margin:0 12px 10px;padding:8px 10px;border-left:2px solid var(--jl2);font-size:12px;color:var(--jd);white-space:pre-wrap;max-height:110px;overflow:auto}',
    '.mxc .files{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 10px}',
    '.mxc .file{display:inline-flex;gap:6px;align-items:center;font:12px ui-monospace,Menlo,monospace;background:rgba(62,232,255,.07);border:1px solid var(--jl);border-radius:5px;padding:4px 8px}',
    '.mxc .file button{background:none;border:0;color:var(--jd);cursor:pointer}.mxc .file button:hover{color:#ff5d6c}',
    '.mxc .cfoot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-top:1px solid var(--jl)}',
    '.mxc .send{font:700 12px ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#02131a;background:var(--jc);border:0;border-radius:6px;padding:10px 18px;cursor:pointer;box-shadow:0 0 18px -6px var(--jc)}.mxc .send:hover{background:#9ff6ff}',
    '.mxc .opt{display:inline-flex;gap:6px;align-items:center;font-size:12px;color:var(--jd);cursor:pointer}',
    '.mxc .cfoot .sp{flex:1}.mxc .msg{font-size:12px;color:#ffb23e}',
    '.mxc.drop{outline:2px dashed var(--jc);outline-offset:-6px}',
    '.mxc .sug{position:absolute;left:72px;right:12px;top:100%;z-index:3;background:#08161e;border:1px solid var(--jl2);border-radius:6px;max-height:220px;overflow:auto;box-shadow:0 10px 30px rgba(0,0,0,.6)}',
    '.mxc .sug div{padding:7px 10px;cursor:pointer;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mxc .sug div small{color:var(--jd);margin-left:6px}',
    '.mxc .sug div.on,.mxc .sug div:hover{background:rgba(62,232,255,.14)}',
    '.mx-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;gap:14px;align-items:center;font:600 12px ui-monospace,Menlo,monospace;letter-spacing:.08em;color:#02131a;background:#3ee8ff;padding:9px 14px;border-radius:6px;box-shadow:0 0 24px -4px #3ee8ff}',
    '.mx-toast.bad{background:#ff5d6c;box-shadow:0 0 24px -4px #ff5d6c}',
    '.mx-toast button{font:700 12px ui-monospace,Menlo,monospace;letter-spacing:.1em;background:#02131a;color:#3ee8ff;border:0;border-radius:4px;padding:5px 10px;cursor:pointer}',
    /* theme picker */
    '#mail .cmd .thbtn{position:relative}',
    '#mail .pnl.cmd,#mail[data-th] .pnl.cmd{position:relative;z-index:20}#mail[data-th=cyber] .pnl.cmd{clip-path:none}',
    '#mail .thmenu{position:absolute;right:0;top:calc(100% + 8px);z-index:30;display:grid;gap:4px;min-width:230px;padding:8px;background:#05090d;border:1px solid var(--jl2);border-radius:8px;box-shadow:0 18px 50px -10px rgba(0,0,0,.8)}',
    '#mail .th{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:6px;padding:7px 9px;color:#cfe3e9;font:600 12px var(--mono);letter-spacing:.06em;cursor:pointer}',
    '#mail .th:hover{background:rgba(255,255,255,.06)}#mail .th[aria-pressed=true]{border-color:var(--jc);color:#fff}',
    '#mail .th i{width:18px;height:18px;border-radius:50%;flex:none;box-shadow:0 0 0 1px rgba(255,255,255,.25)}',

    /* ===== 2 HOLO GLASS ===== */
    '#mail[data-th=glass]{--jc:#a78bfa;--jc2:#c4b5fd;--jt:#eeeaff;--jd:#a59cc9;--jf:#7d75a3;--jl:rgba(255,255,255,.12);--jl2:rgba(255,255,255,.22);--jp:rgba(255,255,255,.06);border-radius:22px;border-color:rgba(255,255,255,.1);background:radial-gradient(900px 500px at 10% 0%,#3b1d8f,transparent 60%),radial-gradient(800px 500px at 95% 20%,#0a6b8f,transparent 55%),radial-gradient(700px 600px at 50% 110%,#8f1d6b,transparent 60%),#07060f;background-attachment:fixed}',
    '#mail[data-th=glass] .pnl{border-radius:20px;backdrop-filter:blur(22px) saturate(160%);-webkit-backdrop-filter:blur(22px) saturate(160%);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 20px 50px -20px rgba(0,0,0,.6)}',
    '#mail[data-th=glass] .pnl:before,#mail[data-th=glass] .pnl:after,#mail[data-th=glass] .tag{display:none}',
    '#mail[data-th=glass] h2.ttl{background:linear-gradient(90deg,#fff,#c4b5fd 50%,#6ee7ff);-webkit-background-clip:text;background-clip:text;color:transparent}',
    '#mail[data-th=glass] .core .big{color:#fff;text-shadow:0 0 18px rgba(167,139,250,.7)}',
    '#mail[data-th=glass] .hb,#mail[data-th=glass] .chip{border-radius:999px;background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.14);color:#ddd6fe}',
    '#mail[data-th=glass] .hb.pri,#mail[data-th=glass] .chip[aria-pressed=true]{background:linear-gradient(135deg,#8b5cf6,#22d3ee);border:0;color:#fff;box-shadow:0 10px 30px -10px #8b5cf6}',
    '#mail[data-th=glass] .hb.pri kbd{color:#fff!important;border-color:#fff!important}',
    '#mail[data-th=glass] .prompt{border-radius:14px;background:rgba(0,0,0,.25);border-color:rgba(255,255,255,.15)}',
    '#mail[data-th=glass] .pod{border-radius:16px}#mail[data-th=glass] .pod[aria-pressed=true]{background:linear-gradient(135deg,rgba(167,139,250,.35),rgba(34,211,238,.18));border-color:rgba(255,255,255,.35);box-shadow:none}',
    '#mail[data-th=glass] .nav{border-radius:10px}#mail[data-th=glass] .nav[aria-pressed=true]{background:rgba(255,255,255,.12)}',
    '#mail[data-th=glass] .row{margin:0 6px;border-radius:12px;border-top-color:rgba(255,255,255,.06)}#mail[data-th=glass] .row:before{display:none}#mail[data-th=glass] .row.cur,#mail[data-th=glass] .row.on{background:rgba(255,255,255,.1)}',
    '#mail[data-th=glass] iframe.orig,#mail[data-th=glass] .cm,#mail[data-th=glass] .att{border-radius:14px}',

    /* ===== 3 NEON CYBERPUNK ===== */
    '#mail[data-th=cyber]{--jc:#ff00aa;--jc2:#ff7ad1;--jt:#ffe6f6;--jd:#b06a99;--jf:#7a4a6b;--jl:rgba(255,0,170,.25);--jl2:rgba(255,0,170,.5);--jp:rgba(18,0,30,.88);--jok:#00ffd0;--sans:"Rajdhani",system-ui,sans-serif;border-color:#ff00aa55;border-radius:0;background:linear-gradient(rgba(255,0,170,.05) 1px,transparent 1px) 0 0/100% 4px,radial-gradient(800px 400px at 80% -10%,rgba(255,0,170,.25),transparent 60%),radial-gradient(600px 400px at 0% 100%,rgba(0,255,200,.15),transparent 60%),#0a0012}',
    '#mail[data-th=cyber] .pnl{border-radius:0;clip-path:polygon(0 0,calc(100% - 18px) 0,100% 18px,100% 100%,18px 100%,0 calc(100% - 18px))}',
    '#mail[data-th=cyber] .pnl:after,#mail[data-th=cyber] .tag{display:none}#mail[data-th=cyber] .pnl:before{width:60px;height:3px;border:0;background:#fcee0a;box-shadow:0 0 12px #fcee0a;border-radius:0;opacity:1}',
    '#mail[data-th=cyber] h2.ttl{font-family:"Orbitron",sans-serif;font-weight:900;color:#fcee0a;text-shadow:3px 0 #ff00aa,-2px 0 #00ffd0;letter-spacing:.12em}#mail[data-th=cyber] h2.ttl b{color:#fcee0a}',
    '#mail[data-th=cyber] .core .big,#mail[data-th=cyber] .pod .n{font-family:"Orbitron",sans-serif;color:#00ffd0;text-shadow:0 0 14px #00ffd0}',
    '#mail[data-th=cyber] .hb,#mail[data-th=cyber] .chip{border-radius:0;border-color:#ff00aa88;color:#ff7ad1;clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px)}',
    '#mail[data-th=cyber] .hb.pri,#mail[data-th=cyber] .chip[aria-pressed=true]{background:#fcee0a;border-color:#fcee0a;color:#000;box-shadow:0 0 20px #fcee0a88}',
    '#mail[data-th=cyber] .bar .hb.pri,#mail[data-th=cyber] .quick .hb:first-child{background:#00ffd0;border-color:#00ffd0;color:#000}',
    '#mail[data-th=cyber] .prompt{border-radius:0;border-color:#00ffd0;background:#000}#mail[data-th=cyber] .prompt span,#mail[data-th=cyber] .prompt input{color:#00ffd0}',
    '#mail[data-th=cyber] .pod{border-radius:0;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%)}#mail[data-th=cyber] .pod[aria-pressed=true]{background:#ff00aa22;box-shadow:inset 0 0 30px #ff00aa44}',
    '#mail[data-th=cyber] .nav{font-family:"Rajdhani";font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;border-radius:0}#mail[data-th=cyber] .nav[aria-pressed=true]{background:linear-gradient(90deg,#ff00aa44,transparent);box-shadow:inset 3px 0 #ff00aa}',
    '#mail[data-th=cyber] .row .who{font-family:"Rajdhani";font-size:16px;text-transform:uppercase}#mail[data-th=cyber] .row.un .who{color:#fcee0a}#mail[data-th=cyber] .row.cur,#mail[data-th=cyber] .row.on{background:linear-gradient(90deg,#00ffd022,transparent)}',
    '#mail[data-th=cyber] .dec h3{font-family:"Orbitron",sans-serif;font-size:17px;text-shadow:0 0 12px #ff00aa}',
    '#mail[data-th=cyber] iframe.orig{border-radius:0;border-color:#00ffd055}',

    /* ===== 4 MISSION CONTROL ===== */
    '#mail[data-th=mission]{--jc:#ff5a1f;--jc2:#ff8a5c;--jt:#e8e8e8;--jd:#8a8a8a;--jf:#5a5a5a;--jl:#1f1f1f;--jl2:#2e2e2e;--jp:#0b0b0b;--jok:#3ddc84;border-radius:4px;border-color:#1a1a1a;background:linear-gradient(#ffffff06 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,#ffffff06 1px,transparent 1px) 0 0/40px 40px,#050505}',
    '#mail[data-th=mission] .pnl{border-radius:4px}#mail[data-th=mission] .pnl:before,#mail[data-th=mission] .pnl:after{display:none}',
    '#mail[data-th=mission] .tag{background:#050505;color:#ff5a1f}',
    '#mail[data-th=mission] h2.ttl{font-weight:500;letter-spacing:.32em;color:#fff}',
    '#mail[data-th=mission] .core .big{color:#fff;font-weight:500;text-shadow:none}#mail[data-th=mission] .core .sm{color:#ff5a1f}',
    '#mail[data-th=mission] .core svg *{filter:none!important}',
    '#mail[data-th=mission] .hb,#mail[data-th=mission] .chip{border-radius:2px;border-color:#2a2a2a;color:#aaa}',
    '#mail[data-th=mission] .hb.pri,#mail[data-th=mission] .chip[aria-pressed=true]{background:#ff5a1f;border-color:#ff5a1f;color:#000;box-shadow:none}',
    '#mail[data-th=mission] .bar .hb.pri{background:#fff;border-color:#fff}',
    '#mail[data-th=mission] .prompt{border-radius:3px;background:#000;border-color:#262626}#mail[data-th=mission] .prompt:focus-within{border-color:#ff5a1f;box-shadow:none}',
    '#mail[data-th=mission] .pod{border-radius:3px;border-top:2px solid var(--pc)}#mail[data-th=mission] .pod[aria-pressed=true]{background:#141414;border-color:#333;border-top-color:var(--pc);box-shadow:none}#mail[data-th=mission] .pod .bar2{box-shadow:none;opacity:.6;height:3px}',
    '#mail[data-th=mission] .nav{border-radius:2px}#mail[data-th=mission] .nav[aria-pressed=true]{background:#161616;box-shadow:inset 2px 0 #ff5a1f}',
    '#mail[data-th=mission] .row:before{display:none}#mail[data-th=mission] .row.cur,#mail[data-th=mission] .row.on{background:#121212;box-shadow:inset 2px 0 #ff5a1f}#mail[data-th=mission] .row.un .who:after{background:#ff5a1f;box-shadow:none;border-radius:0}',
    '#mail[data-th=mission] .dot,#mail[data-th=mission] .row.un time{box-shadow:none}',

    /* ===== 5 HACKER TERMINAL ===== */
    '#mail[data-th=term]{--jc:#39ff6a;--jc2:#8dffaa;--jt:#39ff6a;--jd:#1fbf48;--jf:#168a35;--jl:#1f8f3a;--jl2:#2fc456;--jp:rgba(0,20,6,.7);--jok:#39ff6a;--gold:#b6ff4a;--mono:"VT323",ui-monospace,monospace;--sans:"VT323",ui-monospace,monospace;border-radius:0;border-color:#1f8f3a;background:radial-gradient(ellipse at center,#031a07,#000 75%);text-shadow:0 0 6px rgba(57,255,106,.55)}',
    '#mail[data-th=term] *{font-family:"VT323",ui-monospace,monospace!important;font-size-adjust:.58}',
    '#mail[data-th=term]:after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 1px,transparent 1px 3px)}',
    '#mail[data-th=term] .pnl{border-radius:0}#mail[data-th=term] .pnl:before,#mail[data-th=term] .pnl:after{width:8px;height:8px;border-width:1px;border-radius:0}',
    '#mail[data-th=term] .tag{background:#000}',
    '#mail[data-th=term] h2.ttl{color:#39ff6a}#mail[data-th=term] h2.ttl b{color:#39ff6a}#mail[data-th=term] h2.ttl:after{content:"_";animation:mxblink 1s steps(1) infinite}@keyframes mxblink{50%{opacity:0}}',
    '#mail[data-th=term] .row .who,#mail[data-th=term] .row .sub,#mail[data-th=term] .row.un .who,#mail[data-th=term] .row.un .sub,#mail[data-th=term] .nav,#mail[data-th=term] .dec h3,#mail[data-th=term] .meta,#mail[data-th=term] pre.txt,#mail[data-th=term] .core .big{color:#39ff6a}',
    '#mail[data-th=term] .row.un .who:after{content:"*";width:auto;height:auto;background:none;box-shadow:none;border-radius:0;margin-left:6px}',
    '#mail[data-th=term] .hb,#mail[data-th=term] .chip,#mail[data-th=term] .prompt,#mail[data-th=term] .pod,#mail[data-th=term] .nav,#mail[data-th=term] .att{border-radius:0}',
    '#mail[data-th=term] .hb.pri,#mail[data-th=term] .chip[aria-pressed=true],#mail[data-th=term] .nav[aria-pressed=true],#mail[data-th=term] .pod[aria-pressed=true]{background:#39ff6a;color:#000;text-shadow:none;box-shadow:none}',
    '#mail[data-th=term] .nav[aria-pressed=true] *,#mail[data-th=term] .pod[aria-pressed=true] *{color:#000!important}#mail[data-th=term] .nav[aria-pressed=true]:before{content:">"}',
    '#mail[data-th=term] .prompt{background:#000}#mail[data-th=term] .row:before{display:none}#mail[data-th=term] .row.cur,#mail[data-th=term] .row.on{background:#0a3d16}',
    '#mail[data-th=term] iframe.orig{filter:grayscale(1) sepia(1) hue-rotate(70deg) saturate(3) brightness(.95);border-radius:0}',

    /* ===== 6 SYNTHWAVE ===== */
    '#mail[data-th=synth]{--jc:#ff2e88;--jc2:#ff7ab8;--jt:#fbeaff;--jd:#c69bd6;--jf:#8f6aa3;--jl:rgba(0,229,255,.35);--jl2:#00e5ff;--jp:rgba(20,0,40,.8);--gold:#ffd23f;overflow:hidden;border-color:#ff2e8866;background:linear-gradient(180deg,#120024 0%,#2b0a4a 45%,#ff2e88 85%,#ffb347 100%);background-attachment:fixed}',
    '#mail[data-th=synth]:before{content:"";position:absolute;left:-50%;right:-50%;bottom:-6%;height:45%;background-image:linear-gradient(#ff2e88 2px,transparent 2px),linear-gradient(90deg,#ff2e88 2px,transparent 2px);background-size:60px 60px;transform:perspective(400px) rotateX(65deg);opacity:.4;pointer-events:none}',
    '#mail[data-th=synth]>*{position:relative;z-index:1}',
    '#mail[data-th=synth] .pnl{border:2px solid #ff2e88;border-radius:6px;box-shadow:0 0 0 1px #00e5ff55,0 0 30px -6px #ff2e88,inset 0 0 30px -10px #00e5ff}',
    '#mail[data-th=synth] .pnl:before,#mail[data-th=synth] .pnl:after,#mail[data-th=synth] .tag{display:none}',
    '#mail[data-th=synth] h2.ttl{font-family:"Audiowide",sans-serif;font-weight:400;background:linear-gradient(180deg,#fff 10%,#00e5ff 50%,#ff2e88 90%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 8px #ff2e88)}',
    '#mail[data-th=synth] .core .big,#mail[data-th=synth] .pod .n{font-family:"Audiowide",sans-serif;color:#ffd23f;text-shadow:0 0 14px #ff2e88}',
    '#mail[data-th=synth] .hb,#mail[data-th=synth] .chip{border-color:#00e5ff;color:#00e5ff}',
    '#mail[data-th=synth] .hb.pri,#mail[data-th=synth] .chip[aria-pressed=true]{background:linear-gradient(90deg,#ff2e88,#ffb347);border:0;color:#1a0033;box-shadow:0 0 20px #ff2e88}',
    '#mail[data-th=synth] .prompt{border:2px solid #00e5ff;background:#0b001a}',
    '#mail[data-th=synth] .pod{border-color:#00e5ff88}#mail[data-th=synth] .pod[aria-pressed=true]{background:linear-gradient(180deg,#ff2e8844,#00e5ff22);border-color:#ffd23f;box-shadow:0 0 18px -4px #ffd23f}',
    '#mail[data-th=synth] .nav[aria-pressed=true]{background:linear-gradient(90deg,#ff2e8866,transparent);color:#ffd23f}',
    '#mail[data-th=synth] .row.un .who{color:#ffd23f}#mail[data-th=synth] .row.cur,#mail[data-th=synth] .row.on{background:linear-gradient(90deg,#00e5ff33,transparent)}',
    '#mail[data-th=synth] .dec h3{font-family:"Audiowide",sans-serif;font-weight:400;text-shadow:0 0 10px #ff2e88}',

    /* ===== 7 TRON GRID ===== */
    '#mail[data-th=tron]{--jc:#00e5ff;--jc2:#7ff3ff;--jt:#e8fdff;--jd:#6fa9b5;--jf:#467680;--jl:rgba(0,229,255,.4);--jl2:#00e5ff;--jp:rgba(0,10,16,.92);--gold:#ff8a00;--sans:"Rajdhani",system-ui,sans-serif;border-color:#00e5ff55;background:linear-gradient(#00e5ff0d 1px,transparent 1px) 0 0/50px 50px,linear-gradient(90deg,#00e5ff0d 1px,transparent 1px) 0 0/50px 50px,radial-gradient(1000px 500px at 50% 0%,#003a4a,transparent 70%),#000308}',
    '#mail[data-th=tron] .pnl{border-radius:2px;border-color:#00e5ff;box-shadow:0 0 14px #00e5ff66,inset 0 0 18px #00e5ff22}',
    '#mail[data-th=tron] .pnl:after{display:none}#mail[data-th=tron] .pnl:before{left:30px;top:-1px;width:80px;height:3px;border:0;border-radius:0;background:#ff8a00;box-shadow:0 0 12px #ff8a00;opacity:1}',
    '#mail[data-th=tron] .tag{background:#000308;color:#ff8a00;left:130px}',
    '#mail[data-th=tron] h2.ttl{font-family:"Orbitron",sans-serif;letter-spacing:.3em;text-shadow:0 0 12px #00e5ff}#mail[data-th=tron] h2.ttl b{color:#ff8a00}',
    '#mail[data-th=tron] .core .big,#mail[data-th=tron] .pod .n{font-family:"Orbitron",sans-serif;color:#e8fdff;text-shadow:0 0 14px #00e5ff}',
    '#mail[data-th=tron] .hb,#mail[data-th=tron] .chip{border-radius:0;border-color:#00e5ff88;color:#9ff6ff}',
    '#mail[data-th=tron] .hb.pri,#mail[data-th=tron] .chip[aria-pressed=true]{background:transparent;border:2px solid #ff8a00;color:#ff8a00;box-shadow:0 0 14px #ff8a0088,inset 0 0 10px #ff8a0044}#mail[data-th=tron] .hb.pri kbd{color:#ff8a00!important;border-color:#ff8a00!important}',
    '#mail[data-th=tron] .prompt{border-radius:0;background:#000;box-shadow:inset 0 0 12px #00e5ff33}',
    '#mail[data-th=tron] .pod{border-radius:0}#mail[data-th=tron] .pod[aria-pressed=true]{border-color:#ff8a00;box-shadow:0 0 18px #ff8a00aa,inset 0 0 18px #ff8a0033;background:transparent}',
    '#mail[data-th=tron] .nav{font-family:"Rajdhani";font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;border-radius:0}#mail[data-th=tron] .nav[aria-pressed=true]{background:#00e5ff22;box-shadow:inset 0 -2px #00e5ff}',
    '#mail[data-th=tron] .row .who{font-family:"Rajdhani";font-size:15.5px}#mail[data-th=tron] .row.un .who{color:#7ff3ff}#mail[data-th=tron] .row.cur,#mail[data-th=tron] .row.on{background:#00e5ff14;box-shadow:inset 3px 0 #ff8a00}',
    '#mail[data-th=tron] .dec h3{font-family:"Orbitron",sans-serif;font-size:17px;letter-spacing:.05em}',

    /* ===== 8 STEALTH BENTO ===== */
    '#mail[data-th=bento]{--jc:#fafafa;--jc2:#fff;--jt:#e4e4e7;--jd:#a1a1aa;--jf:#71717a;--jl:#1f1f1f;--jl2:#2e2e2e;--jp:#0a0a0a;--jok:#22c55e;--sans:"Inter",system-ui,sans-serif;border-radius:20px;border-color:#161616;background:radial-gradient(600px 300px at 15% 0%,#1e1b4b55,transparent),radial-gradient(500px 300px at 90% 10%,#06402b44,transparent),#000}',
    '#mail[data-th=bento] .pnl{border-radius:16px;border-color:#232323;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}',
    '#mail[data-th=bento] .pnl:before,#mail[data-th=bento] .pnl:after,#mail[data-th=bento] .tag{display:none}',
    '#mail[data-th=bento] h2.ttl{font-weight:600;letter-spacing:-.01em;text-transform:none;font-size:24px}#mail[data-th=bento] h2.ttl b{color:#a1a1aa;font-weight:500}',
    '#mail[data-th=bento] .core .big{color:#fff;text-shadow:none;font-family:"Inter";font-weight:600;letter-spacing:-.03em}#mail[data-th=bento] .core svg *{filter:none!important}',
    '#mail[data-th=bento] .hb,#mail[data-th=bento] .chip{font-family:"Inter";letter-spacing:0;text-transform:none;font-size:12.5px;border-radius:9px;border-color:#262626;color:#d4d4d8}',
    '#mail[data-th=bento] .hb.pri,#mail[data-th=bento] .chip[aria-pressed=true]{background:#fafafa;border-color:#fafafa;color:#000;box-shadow:none}',
    '#mail[data-th=bento] .prompt{border-radius:10px;background:#000;border-color:#262626}#mail[data-th=bento] .prompt:focus-within{border-color:#52525b;box-shadow:none}',
    '#mail[data-th=bento] .pod{border-radius:12px}#mail[data-th=bento] .pod .n{font-family:"Inter";font-weight:600;letter-spacing:-.02em;font-size:22px}#mail[data-th=bento] .pod[aria-pressed=true]{background:#161616;border-color:#3f3f46;box-shadow:none}#mail[data-th=bento] .pod .bar2{box-shadow:none;opacity:.7}',
    '#mail[data-th=bento] .nav{border-radius:8px;color:#a1a1aa}#mail[data-th=bento] .nav[aria-pressed=true]{background:#1c1c1c;color:#fff}',
    '#mail[data-th=bento] .row{margin:0 6px;border-radius:10px;border-top-color:#171717}#mail[data-th=bento] .row:before{display:none}#mail[data-th=bento] .row.cur,#mail[data-th=bento] .row.on{background:#161616}',
    '#mail[data-th=bento] .row.un .who:after{background:#3b82f6;box-shadow:none}#mail[data-th=bento] .row.un time{color:#60a5fa}',
    '#mail[data-th=bento] .dot{background:#22c55e;box-shadow:none}#mail[data-th=bento] iframe.orig,#mail[data-th=bento] .cm,#mail[data-th=bento] .att{border-radius:12px}',

    /* composer colours follow the theme */
    'body[data-mxth=glass] .mxc{--jc:#a78bfa;background:rgba(24,16,48,.92);backdrop-filter:blur(20px);border-radius:16px 16px 0 0}',
    'body[data-mxth=cyber] .mxc{--jc:#ff00aa;background:#12001e;border-color:#ff00aa88}body[data-mxth=cyber] .mxc .send{background:#fcee0a;color:#000;box-shadow:0 0 18px #fcee0a88}',
    'body[data-mxth=mission] .mxc{--jc:#ff5a1f;background:#0b0b0b;border-color:#2a2a2a;border-radius:4px 4px 0 0;box-shadow:0 18px 60px -10px #000}body[data-mxth=mission] .mxc .chead{background:#141414}',
    'body[data-mxth=term] .mxc{--jc:#39ff6a;background:#000;border-color:#1f8f3a;color:#39ff6a;border-radius:0}body[data-mxth=term] .mxc *{font-family:"VT323",monospace!important;font-size-adjust:.58}body[data-mxth=term] .mxc input,body[data-mxth=term] .mxc textarea{color:#39ff6a}body[data-mxth=term] .mxc .send{color:#000}',
    'body[data-mxth=synth] .mxc{--jc:#ff2e88;background:#1a0033;border-color:#ff2e88;box-shadow:0 0 30px -6px #ff2e88}body[data-mxth=synth] .mxc .send{background:linear-gradient(90deg,#ff2e88,#ffb347);color:#1a0033}',
    'body[data-mxth=tron] .mxc{--jc:#00e5ff;background:#000a10;border-color:#00e5ff;border-radius:2px 2px 0 0;box-shadow:0 0 24px #00e5ff55}body[data-mxth=tron] .mxc .send{background:transparent;border:2px solid #ff8a00;color:#ff8a00;box-shadow:0 0 14px #ff8a0088}',
    'body[data-mxth=bento] .mxc{--jc:#fafafa;background:#0a0a0a;border-color:#262626;border-radius:14px 14px 0 0;box-shadow:0 18px 60px -10px #000}body[data-mxth=bento] .mxc .send{background:#fafafa;color:#000;box-shadow:none}body[data-mxth=bento] .mxc .chead{background:#111}',
    /* responsive */
    '@media (max-width:1250px){#mail .body{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}#mail .side{grid-column:1/-1;position:static;display:flex;flex-wrap:wrap;gap:4px}#mail .side .nav{width:auto}#mail .side .sep,#mail .side .n:empty{display:none}#mail .compose{width:auto;margin:0 6px 0 0}}',
    '@media (max-width:900px){#mail{padding:10px}#mail .body{grid-template-columns:1fr}#mail.reading .lst,#mail.reading .side{display:none}#mail:not(.reading) .dec{display:none}#mail .back{display:inline-block}#mail .keys{display:none}#mail .stream{max-height:none}#mail iframe.orig{height:70vh}.mxc,.mxc.big{right:0;left:0;transform:none;width:100%;height:100%;max-height:100%;bottom:0;border-radius:0}}',
    '@media (prefers-reduced-motion:reduce){#mail *,.mxc{animation:none!important;transition:none!important}}'
  ].join('\n');

  /* ---------- helpers ---------- */
  function loadJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function saveJSON(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function user() { return window.MMM && window.MMM.user && window.MMM.user(); }
  function token() { var u = user(); return u ? u.getIdToken() : Promise.reject(new Error('Log in first.')); }
  function api(path, body) {
    var t0 = performance.now();
    return token().then(function (tok) {
      return fetch(BASE + '/api' + path, {
        method: body ? 'POST' : 'GET',
        headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined
      });
    }).then(function (r) { return r.json().catch(function () { return { ok: false, error: r.status === 413 ? 'Files too big (max 25 MB in total).' : 'The engine answered ' + r.status }; }); })
      .then(function (j) {
        LAST_MS = Math.round(performance.now() - t0);
        if (!j.ok) throw new Error(j.code === 'notadmin' ? 'This login is not an admin email.' : (j.error || 'Something went wrong.'));
        return j;
      });
  }
  function toast(t, opts) {
    opts = opts || {};
    var old = document.querySelector('.mx-toast'); if (old) old.remove();
    var el = document.createElement('div'); el.className = 'mx-toast' + (opts.bad ? ' bad' : '');
    if (!opts.bad && $('mail')) { var ac = getComputedStyle($('mail')).getPropertyValue('--jc').trim(); if (ac) { el.style.background = ac; el.style.boxShadow = '0 0 24px -4px ' + ac; } }
    el.innerHTML = '<span>' + esc(t) + '</span>' + (opts.action ? '<button type="button">' + esc(opts.action) + '</button>' : '');
    if (opts.action) el.querySelector('button').onclick = function () { el.remove(); opts.onAction(); };
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, opts.ms || 2400);
    return el;
  }
  function when(d) {
    if (!d) return '';
    var t = new Date(d), now = new Date();
    if (t.toDateString() === now.toDateString()) return t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return t.toLocaleDateString('en-GB', t.getFullYear() === now.getFullYear() ? { day: '2-digit', month: 'short' } : { day: '2-digit', month: 'short', year: '2-digit' });
  }
  function short(from) { var m = /^"?([^"<]+?)"?\s*</.exec(from || ''); return (m ? m[1] : from || '').trim(); }
  function key(r) { return r.account + '|' + r.folder + '|' + r.uid; }
  function color(id) { var t = themeOf(THEME); return (t.acc && t.acc[id]) || COLORS[id] || (id === 'hotmail' ? '#4aa3ff' : '#3ee8ff'); }
  function accName(id) { return id === 'hotmail' ? 'HOTMAIL' : NAMES[id] || String(id).toUpperCase(); }
  /* Hotmail is forwarded into the misterbme Gmail: its own pod shows only mail sent to the Hotmail address. */
  var HOT_UNREAD = null, HOT_ASKED = false;
  function hotAddr() { var a = ACC.filter(function (x) { return x.id === 'misterbme'; })[0]; return a && a.address ? String(a.address).replace(/@gmail\.com$/i, '@hotmail.com') : ''; }
  function hotQ(q) { return ('to:' + hotAddr() + ' ' + (q || '')).trim(); }
  function hotCount() {
    if (HOT_ASKED || !hotAddr()) return;
    HOT_ASKED = true;
    api('/search?account=misterbme&folder=inbox&q=' + encodeURIComponent(hotQ('is:unread')) + '&limit=1').then(function (j) {
      var r = (j.results || [])[0]; HOT_UNREAD = r && r.total_matches != null ? r.total_matches : 0; drawSide();
    }).catch(function () { HOT_ASKED = false; });
  }
  function loadHot(id, v) {
    var folder = QUERY ? 'all' : (v.folder || 'inbox');
    var q = hotQ([QUERY || v.q || '', !QUERY && v.unread ? 'is:unread' : ''].join(' ').trim());
    return api('/search?account=misterbme&folder=' + encodeURIComponent(folder) + '&q=' + encodeURIComponent(q) + '&limit=40').then(function (j) {
      if (id !== LOADID) return;
      LIVE = true;
      var got = [], errs = [];
      (j.results || []).forEach(function (r) { if (r.error) errs.push(r.error); (r.messages || []).forEach(function (m) { got.push(m); }); });
      setRows(got, errs.length ? '<div class="empty err">' + errs.map(esc).join('<br>') + '</div>' : '');
      ROWS.slice(0, 3).forEach(function (r) { prefetch(key(r)).catch(function () {}); });
    }).catch(function (e) { if (id === LOADID) drawList('<div class="empty err">' + esc(e.message) + '</div>'); });
  }
  function cssEsc(s) { return window.CSS && window.CSS.escape ? window.CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }
  function rowBy(k) { return ROWS.filter(function (r) { return key(r) === k; })[0]; }
  function myAddrs() { return ACC.map(function (a) { return String(a.address || '').toLowerCase(); }); }

  /* "Name <a@b>, c@d" -> [{name, email}] (handles commas inside quoted names) */
  function parseAddrs(s) {
    var out = [], re = /\s*(?:"([^"]*)"|([^,<"]*?))\s*<([^>]+)>|([^\s,<>"]+@[^\s,<>"]+)/g, m;
    s = String(s || '');
    while ((m = re.exec(s))) {
      var email = (m[3] || m[4] || '').trim();
      if (email) out.push({ name: (m[1] || m[2] || '').trim(), email: email });
    }
    return out;
  }
  /* text left over after every address is taken out (should be only commas and spaces) */
  function leftover(s) {
    var rest = String(s || '').replace(/\s*(?:"[^"]*"|[^,<"]*?)\s*<[^>]+@[^>]+>|[^\s,<>"]+@[^\s,<>"]+\.[^\s,<>"]+/g, '').replace(/[\s,;]+/g, ' ').trim();
    return rest;
  }
  function fmtAddr(a) { return a.name && a.name !== a.email ? (/[,;"]/.test(a.name) ? '"' + a.name.replace(/"/g, '') + '"' : a.name) + ' <' + a.email + '>' : a.email; }
  function joinAddrs(list) { return list.map(fmtAddr).join(', '); }
  function learn(str) {
    var mine = myAddrs(), changed = false;
    parseAddrs(str).forEach(function (a) {
      var e = a.email.toLowerCase();
      if (mine.indexOf(e) >= 0 || /no-?reply|donotreply|notifications?@|mailer-daemon/.test(e)) return;
      var c = CONTACTS[e] || (CONTACTS[e] = { n: '', c: 0 });
      if (a.name && !c.n) c.n = a.name;
      c.c++; changed = true;
    });
    if (changed) { clearTimeout(learn.t); learn.t = setTimeout(function () { saveJSON(LS_CONTACTS, CONTACTS); }, 1500); }
  }

  /* ---------- layout ---------- */
  function shell() {
    var st = document.createElement('style'); st.textContent = STYLE; document.head.appendChild(st);
    $('mail').innerHTML =
      '<section class="pnl hud"><span class="tag lbl">// mail core</span>' +
        '<div class="core" id="mxCore"></div>' +
        '<div style="min-width:0;width:100%"><h2 class="ttl">MiniMax OS <b>· Mail</b></h2>' +
        '<div class="stat" id="mxStat"><span>BOOTING…</span></div>' +
        '<nav class="accs" id="mxAccs" aria-label="Inboxes"></nav></div>' +
      '</section>' +
      '<section class="pnl cmd"><span class="tag lbl">// command</span>' +
        '<label class="prompt"><span>›</span><input id="mxQ" type="search" autocomplete="off" spellcheck="false" placeholder="search all mail · from:whop · is:unread · has:attachment · older_than:7d"></label>' +
        '<button type="button" class="hb" id="mxSync" title="Shift+R"><kbd>⇧R</kbd>Sync</button>' +
        '<span class="thbtn"><button type="button" class="hb" id="mxThemeBtn" title="T to cycle themes"><kbd>T</kbd>Theme</button><div class="thmenu" id="mxThemes" hidden></div></span>' +
      '</section>' +
      '<div id="mxWarn"></div>' +
      '<div class="body">' +
        '<div class="pnl side"><span class="tag lbl">// folders</span><nav id="mxSide" style="display:contents"></nav></div>' +
        '<section class="pnl lst"><span class="tag lbl">// inbox stream</span><div class="lhead"><input type="checkbox" id="mxAll" aria-label="Select all"><span class="ttl" id="mxTtl">Inbox</span><span class="sp"></span><span id="mxBulk" hidden style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="lbl" id="mxCount"></span>' +
          '<button type="button" class="hb" data-bulk="read">Read</button><button type="button" class="hb" data-bulk="unread">Unread</button><button type="button" class="hb" data-bulk="star">★</button>' +
          '<button type="button" class="hb" data-bulk="archive">Archive</button><button type="button" class="hb" data-bulk="inbox" id="mxBulkIn">To inbox</button><button type="button" class="hb dg" data-bulk="trash">Trash</button><button type="button" class="hb dg" data-bulk="spam">Spam</button></span>' +
          '<button type="button" class="hb" id="mxReadAll" title="Mark everything in this list as read">✓ All read</button></div>' +
          '<div class="stream" id="mxList"></div></section>' +
        '<section class="pnl dec"><span class="tag lbl">// decoder</span><div class="scan" id="mxScan"></div><div id="mxRead"></div></section>' +
      '</div>' +
      '<details class="pnl conn" id="mxConn"><summary><span class="lbl">// claude link</span> <span style="margin-left:8px;color:var(--jc);font-weight:700">Claude connector</span> <span style="color:var(--jd);font-size:12.5px">— lets Claude read, clean and answer every inbox</span></summary><div class="in" id="mxConnIn"></div></details>' +
      '<div class="keys"><kbd>C</kbd>new <kbd>R</kbd>reply <kbd>A</kbd>reply all <kbd>F</kbd>forward <kbd>/</kbd>search <kbd>J</kbd><kbd>K</kbd>move <kbd>Enter</kbd>open <kbd>X</kbd>select <kbd>S</kbd>star <kbd>E</kbd>archive <kbd>#</kbd>trash <kbd>U</kbd>unread <kbd>⇧R</kbd>sync <kbd>T</kbd>theme <kbd>Esc</kbd>close <kbd>Ctrl</kbd>+<kbd>Enter</kbd>send</div>';
    closeReader(true);

    $('mxQ').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { QUERY = $('mxQ').value.trim(); if (!QUERY) VIEW = 'all'; drawSide(); load(); }
      if (e.key === 'Escape') $('mxQ').blur();
    });
    $('mxQ').addEventListener('search', function () { if (!$('mxQ').value && QUERY) { QUERY = ''; drawSide(); load(); } });
    $('mxSync').onclick = function () { sync(); };
    $('mxThemeBtn').onclick = function (e) { e.stopPropagation(); $('mxThemes').hidden = !$('mxThemes').hidden; };
    $('mxThemes').onclick = function (e) { var b = e.target.closest('[data-th]'); if (b) { setTheme(b.dataset.th); $('mxThemes').hidden = true; } };
    document.addEventListener('click', function (e) { if (!e.target.closest('.thbtn') && $('mxThemes')) $('mxThemes').hidden = true; });
    $('mxAccs').addEventListener('click', function (e) {
      var a = e.target.closest('[data-acc]'); if (!a) return;
      POD = a.dataset.acc === POD ? 'all' : a.dataset.acc;
      SEL = {}; drawSide(); load();
    });
    $('mxSide').addEventListener('click', function (e) {
      if (e.target.closest('#mxCompose')) return compose({ mode: 'new' });
      if (e.target.closest('#mxNotify')) return askNotify();
      var v = e.target.closest('[data-f]'), a = e.target.closest('[data-acc]');
      if (v) { VIEW = v.dataset.f; QUERY = ''; $('mxQ').value = ''; }
      else if (a) POD = a.dataset.acc === POD && a.dataset.acc !== 'all' ? 'all' : a.dataset.acc;
      else return;
      SEL = {}; drawSide(); load();
    });
    $('mxList').addEventListener('click', function (e) {
      if (e.target.closest('#mxMore')) return loadMore();
      var row = e.target.closest('[data-k]'); if (!row) return;
      var k = row.dataset.k;
      if (e.target.closest('input[type=checkbox]')) { toggleSel(k, e.target.checked); return; }
      if (e.target.closest('.star')) { var r = rowBy(k); act(r && r.starred ? 'unstar' : 'star', [k], true); return; }
      CUR = ROWS.findIndex(function (r) { return key(r) === k; });
      open(k);
    });
    $('mxList').addEventListener('mouseover', function (e) { var row = e.target.closest('[data-k]'); if (row) prefetch(row.dataset.k).catch(function () {}); });
    $('mxAll').onchange = function () { SEL = {}; if (this.checked) ROWS.forEach(function (r) { SEL[key(r)] = true; }); drawList(); };
    $('mxBulk').addEventListener('click', function (e) { var b = e.target.closest('[data-bulk]'); if (b) act(b.dataset.bulk, Object.keys(SEL)); });
    $('mxReadAll').onclick = function () { var ks = ROWS.filter(function (r) { return r.unread; }).map(key); if (ks.length) act('read', ks); else toast('NOTHING UNREAD HERE'); };
    document.addEventListener('keydown', keys);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && visible()) load(true); });
  }

  function visible() { var m = $('mail'); return !!(m && !m.hidden && m.offsetParent !== null); }

  /* ---------- sidebar + status ---------- */
  function drawSide() {
    var total = ACC.reduce(function (s, a) { return s + (a.status === 'ok' ? a.inbox_unread || 0 : 0); }, 0);
    var podUnread = POD === 'all' ? total : POD === 'hotmail' ? (HOT_UNREAD || 0) : ((ACC.filter(function (a) { return a.id === POD; })[0] || {}).inbox_unread || 0);
    hotCount();
    var h = '<button type="button" class="hb pri compose" id="mxCompose"><kbd style="color:#02131a;border-color:#02131a">C</kbd>New email</button>';
    VIEWS.forEach(function (v) {
      if (v.sep) { h += '<div class="lbl sep">' + esc(v.sep) + '</div>'; return; }
      var n = (v.id === 'all' || v.id === 'unread') && podUnread ? podUnread.toLocaleString('en-GB') : '';
      h += '<button type="button" class="nav" data-f="' + v.id + '" aria-pressed="' + (!QUERY && VIEW === v.id) + '"><span class="ic">' + v.icon + '</span>' + esc(v.label) + '<span class="n">' + n + '</span></button>';
    });
    if ('Notification' in window && Notification.permission !== 'granted') h += '<button type="button" class="nav" id="mxNotify" style="margin-top:10px"><span class="ic">🔔</span>Alert me on new mail<span class="n"></span></button>';
    $('mxSide').innerHTML = h;
    drawCore(total);
    var max = Math.max.apply(null, ACC.map(function (a) { return a.inbox_unread || 0; }).concat([1]));
    var pod = function (id, name, addr, n, pc, bad, w) {
      return '<button type="button" class="pod" style="--pc:' + pc + '" data-acc="' + esc(id) + '" aria-pressed="' + (POD === id) + '" title="' + esc(addr) + '">' +
        '<span class="st' + (bad ? ' bad' : '') + '"></span><div class="nm">' + esc(name) + '</div><div class="ad">' + esc(addr) + '</div>' +
        '<div class="n">' + n + '<small>UNREAD</small></div><span class="bar2" style="width:' + w + '%"></span></button>';
    };
    $('mxAccs').innerHTML = pod('all', 'ALL INBOXES', ACC.length + ' accounts together', total.toLocaleString('en-GB'), '#d8f4fb', false, 100) +
      ACC.map(function (a) {
        var bad = a.status !== 'ok';
        return pod(a.id, accName(a.id), a.address + (bad ? ' · ' + a.status : ''), bad ? '—' : (a.inbox_unread || 0).toLocaleString('en-GB'), color(a.id), bad, bad ? 0 : Math.max(4, Math.round(100 * (a.inbox_unread || 0) / max)));
      }).join('') +
      (hotAddr() ? pod('hotmail', 'HOTMAIL', hotAddr() + ' · arrives in ' + accName('misterbme'), HOT_UNREAD == null ? '…' : HOT_UNREAD.toLocaleString('en-GB'), color('hotmail'), false, HOT_UNREAD ? Math.max(4, Math.round(100 * HOT_UNREAD / max)) : 0) : '');
    document.title = document.title.replace(/^\(\d[\d,]*\)\s*/, '');
    if (total) document.title = '(' + total.toLocaleString('en-GB') + ') ' + document.title;
  }

  function drawCore(total) {
    var ok = ACC.filter(function (a) { return a.status === 'ok'; });
    var C = 2 * Math.PI * 62, off = 0, segs = '';
    ok.forEach(function (a) {
      var share = total ? (a.inbox_unread || 0) / total : 1 / Math.max(ok.length, 1);
      var len = Math.max(share * C - 4, 2);
      segs += '<circle cx="80" cy="80" r="62" fill="none" stroke="' + color(a.id) + '" stroke-width="7" stroke-dasharray="' + len.toFixed(1) + ' ' + (C - len).toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 80 80)" style="filter:drop-shadow(0 0 5px ' + color(a.id) + ')"/>';
      off += share * C;
    });
    var ticks = '';
    for (var i = 0; i < 60; i++) {
      var g = i * 6 * Math.PI / 180, r1 = 74, r2 = i % 5 ? 77 : 80;
      ticks += '<line x1="' + (80 + r1 * Math.cos(g)).toFixed(1) + '" y1="' + (80 + r1 * Math.sin(g)).toFixed(1) + '" x2="' + (80 + r2 * Math.cos(g)).toFixed(1) + '" y2="' + (80 + r2 * Math.sin(g)).toFixed(1) + '" stroke="rgba(62,232,255,' + (i % 5 ? '.25' : '.6') + ')" stroke-width="1"/>';
    }
    $('mxCore').innerHTML =
      '<svg viewBox="0 0 160 160" aria-hidden="true">' +
        '<g class="spin2">' + ticks + '</g>' +
        '<circle cx="80" cy="80" r="62" fill="none" stroke="rgba(62,232,255,.08)" stroke-width="7"/>' + segs +
        '<g class="spin"><circle cx="80" cy="80" r="50" fill="none" stroke="rgba(62,232,255,.35)" stroke-width="1" stroke-dasharray="3 6"/></g>' +
        '<circle cx="80" cy="80" r="42" fill="rgba(62,232,255,.05)" stroke="rgba(62,232,255,.25)"/>' +
      '</svg><div class="ctr"><div class="big">' + (ok.length ? total.toLocaleString('en-GB') : '—') + '</div><div class="sm">UNREAD</div></div>';
  }

  function drawStat() {
    var ok = ACC.filter(function (a) { return a.status === 'ok'; }).length, n = ACC.length;
    var cls = !n ? 'warn' : ok === n ? 'on' : ok ? 'warn' : 'bad';
    $('mxStat').innerHTML =
      '<span><span class="dot"' + (cls === 'on' ? '' : ' style="background:var(--jwarn);box-shadow:0 0 8px var(--jwarn)"') + '></span>INBOXES <i class="' + cls + '">' + ok + '/' + n + ' ONLINE</i></span>' +
      '<span>SYNC <i>' + (SYNCED ? new Date(SYNCED).toLocaleTimeString('en-GB') : '—') + '</i></span>' +
      '<span>RESPONSE <i>' + (LAST_MS != null ? LAST_MS + ' ms' : '—') + '</i></span>' +
      '<span>SHOWING <i>' + ROWS.length + '</i></span>' +
      (LIVE ? '' : '<span class="warn">LAST VIEW · UPDATING…</span>');
  }

  function drawWarn(j) {
    var w = [];
    ACC.forEach(function (a) { if (/^error/.test(a.status)) w.push('<li>' + esc(a.address) + ': ' + esc(a.status) + '</li>'); });
    (j.missing || []).forEach(function (m) { w.push('<li>Missing on the engine: ' + esc(m) + '</li>'); });
    $('mxWarn').innerHTML = w.length ? '<section class="pnl warnbox"><b>Needs attention</b><ul>' + w.join('') + '</ul></section>' : '';
  }

  function drawConn(j) {
    $('mxConnIn').innerHTML = j.connector_url
      ? '<div class="url"><input readonly id="mxUrl" value="' + esc(j.connector_url) + '"><button type="button" class="hb" id="mxCopy">Copy</button></div><p>Paste it in Claude → Settings → Connectors → Add custom connector. Keep it secret: anyone with this link can use your email.</p>'
      : '<p>Add HUB_TOKEN on the engine to switch the Claude connector on.</p>';
    if ($('mxCopy')) $('mxCopy').onclick = function () { $('mxUrl').select(); try { navigator.clipboard.writeText($('mxUrl').value); } catch (e) {} toast('LINK COPIED'); };
  }

  function useSnapshot(j) {
    if (j.accounts) ACC = j.accounts;
    if (j.synced_at) SYNCED = j.synced_at;
    drawSide(); drawWarn(j); drawConn(j);
  }

  /* ---------- list ---------- */
  function title() {
    var v = viewOf(VIEW);
    return (QUERY ? 'Search: ' + QUERY : v.label) + (POD !== 'all' ? ' · ' + accName(POD) : '');
  }
  function drawList(msg) {
    var v = viewOf(VIEW), sent = !QUERY && v.sent;
    var html = ROWS.map(function (m, i) {
      var k = key(m);
      var who = sent ? 'To: ' + (parseAddrs(m.to).map(function (a) { return a.name || a.email; }).join(', ') || m.to) : short(m.from);
      return '<div class="row' + (m.unread ? ' un' : '') + (OPEN === k ? ' on' : '') + (i === CUR ? ' cur' : '') + '" style="--pc:' + color(m.account) + '" data-k="' + esc(k) + '">' +
        '<input type="checkbox" aria-label="Select"' + (SEL[k] ? ' checked' : '') + '>' +
        '<button type="button" class="star' + (m.starred ? ' on' : '') + '" aria-label="Star">' + (m.starred ? '★' : '☆') + '</button>' +
        '<div class="who"><span class="ac">' + esc(accName(m.account)) + '</span>' + esc(who) + '</div>' +
        '<time>' + (m.answered ? '<span class="ico" title="Replied">↩</span> ' : '') + (m.has_attachments ? '<span class="ico">📎</span> ' : '') + esc(when(m.date)) + '</time>' +
        '<div class="sub">' + esc(m.subject || '(no subject)') + '</div>' +
        (m.snippet ? '<div class="sn">' + esc(m.snippet) + '</div>' : '') + '</div>';
    }).join('');
    var more = ROWS.length && MORE ? '<button type="button" class="hb more" id="mxMore">Load older emails</button>' : '';
    $('mxList').innerHTML = (msg || '') + (html ? html + more : (msg ? '' : '<div class="empty">ALL CLEAR · NOTHING HERE</div>'));
    var n = Object.keys(SEL).length;
    $('mxBulk').hidden = !n; $('mxReadAll').hidden = !!n;
    $('mxCount').textContent = n + ' selected';
    $('mxAll').checked = n > 0 && n === ROWS.length;
    $('mxBulkIn').hidden = !(QUERY || /spam|trash|allmail/.test(VIEW));
    $('mxTtl').textContent = title();
    drawStat();
  }

  function skeleton() {
    var s = '';
    for (var i = 0; i < 8; i++) s += '<div style="padding:10px 16px"><div class="sk" style="width:' + (40 + (i * 13) % 40) + '%"></div><div class="sk" style="width:' + (60 + (i * 7) % 35) + '%"></div></div>';
    $('mxList').innerHTML = s;
  }

  function viewKey() { return VIEW + '|' + POD + '|' + QUERY; }
  function setRows(rows, msg) {
    ROWS = rows;
    rows.forEach(function (r) { learn(r.from); learn(r.to); });
    var keep = {}; ROWS.forEach(function (r) { if (SEL[key(r)]) keep[key(r)] = true; }); SEL = keep;
    if (CUR >= ROWS.length) CUR = ROWS.length - 1;
    VCACHE[viewKey()] = ROWS.slice();
    drawList(msg);
  }

  /* Load the current view. Inbox views: one call, from memory. Others: one call per inbox, shown as each answers. */
  function load(quiet) {
    var id = ++LOADID, v = viewOf(VIEW), vk = viewKey();
    MORE = true;
    if (VCACHE[vk]) { ROWS = VCACHE[vk].slice(); drawList(); }
    else if (!quiet || !ROWS.length) { ROWS = []; skeleton(); }
    if (POD === 'hotmail') return loadHot(id, v);
    if (!QUERY && v.boot) {
      return api('/boot?account=' + encodeURIComponent(POD) + (v.unread ? '&unread=1' : '')).then(function (j) {
        if (id !== LOADID) return;
        LIVE = true; useSnapshot(j);
        notifyNew(j.rows || []);
        setRows(j.rows || []);
        if (POD === 'all' && VIEW === 'all') saveJSON(LS_KEY, { accounts: j.accounts, rows: ROWS, synced_at: j.synced_at, connector_url: j.connector_url, missing: j.missing });
        ROWS.slice(0, 5).forEach(function (r) { prefetch(key(r)).catch(function () {}); });
      }).catch(function (e) { if (id === LOADID) drawList('<div class="empty err">' + esc(e.message) + '</div>'); });
    }
    var targets = POD === 'all' ? ACC.filter(function (a) { return a.status === 'ok'; }).map(function (a) { return a.id; }) : [POD];
    if (!targets.length) targets = ['all'];
    var got = [], errs = [], left = targets.length;
    var folder = QUERY ? 'all' : v.folder, q = QUERY || v.q || '';
    targets.forEach(function (acc) {
      api('/search?account=' + encodeURIComponent(acc) + '&folder=' + encodeURIComponent(folder) + (q ? '&q=' + encodeURIComponent(q) : '') + '&limit=30')
        .then(function (j) {
          (j.results || []).forEach(function (r) { if (r.error) errs.push(accName(r.account) + ': ' + r.error); (r.messages || []).forEach(function (m) { got.push(m); }); });
        }).catch(function (e) { errs.push(accName(acc) + ': ' + e.message); })
        .then(function () {
          if (id !== LOADID) return;
          left--; LIVE = true;
          got.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
          setRows(got.slice(), (errs.length ? '<div class="empty err">' + errs.map(esc).join('<br>') + '</div>' : '') + (left && !got.length ? '<div class="empty">LOADING ' + left + ' INBOX' + (left > 1 ? 'ES' : '') + '…</div>' : ''));
          if (!left) ROWS.slice(0, 3).forEach(function (r) { prefetch(key(r)).catch(function () {}); });
        });
    });
  }

  /* Older emails: ask each inbox for the next page below the oldest one shown. */
  function loadMore() {
    var v = viewOf(VIEW), id = LOADID, btn = $('mxMore');
    if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
    var folder = QUERY ? 'all' : (v.folder || 'inbox'), q = QUERY || v.q || '';
    if (!QUERY && v.unread) q = 'is:unread';
    if (POD === 'hotmail') q = hotQ(q);
    var byAcc = {};
    ROWS.forEach(function (r) { var b = byAcc[r.account]; if (!b || r.uid < b.uid) byAcc[r.account] = { uid: r.uid, folder: r.folder }; });
    var targets = POD === 'all' ? ACC.filter(function (a) { return a.status === 'ok'; }).map(function (a) { return a.id; }) : POD === 'hotmail' ? ['misterbme'] : [POD];
    Promise.all(targets.map(function (acc) {
      var b = byAcc[acc];
      return api('/search?account=' + encodeURIComponent(acc) + '&folder=' + encodeURIComponent(folder) + (q ? '&q=' + encodeURIComponent(q) : '') + '&limit=30' + (b ? '&before=' + b.uid : '')).catch(function () { return { results: [] }; });
    })).then(function (all) {
      if (id !== LOADID) return;
      var have = {}; ROWS.forEach(function (r) { have[key(r)] = true; });
      var add = [];
      all.forEach(function (j) { (j.results || []).forEach(function (r) { (r.messages || []).forEach(function (m) { if (!have[key(m)]) add.push(m); }); }); });
      if (!add.length) { MORE = false; drawList(); toast('NO OLDER EMAILS'); return; }
      add.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      setRows(ROWS.concat(add));
    });
  }

  function sync() {
    $('mxSync').disabled = true; toast('SYNCING ALL INBOXES');
    api('/sync', {}).then(function (j) { useSnapshot(j); VCACHE = {}; return load(true); })
      .catch(function (e) { toast(e.message, { bad: true }); }).then(function () { $('mxSync').disabled = false; });
  }

  /* ---------- new-mail alerts ---------- */
  function askNotify() {
    Notification.requestPermission().then(function (p) { toast(p === 'granted' ? 'ALERTS ON' : 'ALERTS BLOCKED IN THE BROWSER'); drawSide(); });
  }
  function notifyNew(rows) {
    var now = {}; rows.forEach(function (r) { if (r.unread) now[key(r)] = r; });
    if (SEEN && POD === 'all' && VIEW === 'all') {
      var fresh = Object.keys(now).filter(function (k) { return !SEEN[k]; }).map(function (k) { return now[k]; });
      if (fresh.length && 'Notification' in window && Notification.permission === 'granted' && document.hidden) {
        var r = fresh[0];
        try {
          var n = new Notification(fresh.length > 1 ? fresh.length + ' new emails' : short(r.from) + ' · ' + accName(r.account), { body: fresh.length > 1 ? fresh.map(function (x) { return short(x.from) + ': ' + x.subject; }).slice(0, 4).join('\n') : r.subject, tag: 'mmm-mail' });
          n.onclick = function () { window.focus(); if (window.MMMPick) window.MMMPick('mail'); open(key(r)); n.close(); };
        } catch (e) {}
      }
    }
    if (POD === 'all' && VIEW === 'all') { SEEN = SEEN || {}; Object.keys(now).forEach(function (k) { SEEN[k] = true; }); }
  }

  /* ---------- reading ---------- */
  function prefetch(k) {
    if (READS[k]) return Promise.resolve(READS[k]);
    if (INFLIGHT[k]) return INFLIGHT[k];
    var p = k.split('|');
    var job = api('/read?account=' + encodeURIComponent(p[0]) + '&folder=' + encodeURIComponent(p[1]) + '&uid=' + p[2])
      .then(function (j) { READS[k] = j.message; return j.message; });
    INFLIGHT[k] = job;
    job.then(function () { delete INFLIGHT[k]; }, function () { delete INFLIGHT[k]; });
    return job;
  }

  function meta(m, acc) {
    return '<div class="meta">' +
      '<b>FROM</b><span>' + esc(m.from) + '</span>' + (m.to ? '<b>TO</b><span>' + esc(m.to) + '</span>' : '') + (m.cc ? '<b>CC</b><span>' + esc(m.cc) + '</span>' : '') +
      (m.reply_to && m.reply_to !== m.from ? '<b>REPLY TO</b><span>' + esc(m.reply_to) + '</span>' : '') +
      (m.date ? '<b>TIME</b><span>' + esc(new Date(m.date).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })) + '</span>' : '') +
      (acc ? '<b>INBOX</b><span style="color:' + color(acc) + '">' + esc(accName(acc)) + '</span>' : '') + '</div>';
  }

  function attChips(m) {
    var list = (m.attachments || []).filter(function (a) { return a.i != null && !a.inline; });
    if (!list.length) return '';
    return '<div class="atts">' + list.map(function (a) {
      return '<button type="button" class="att" data-att="' + a.i + '" data-acc="' + esc(m.account) + '" data-fo="' + esc(m.folder) + '" data-uid="' + m.uid + '" data-nm="' + esc(a.name) + '">📎 <span>' + esc(a.name) + '</span>' + (a.size_kb != null ? '<small>' + (a.size_kb >= 1024 ? (a.size_kb / 1024).toFixed(1) + ' MB' : a.size_kb + ' KB') + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function bodyHtml(m, id) {
    return (m.html ? '<div class="views"><button type="button" class="chip" data-view="orig" data-b="' + id + '" aria-pressed="true">Original</button><button type="button" class="chip" data-view="text" data-b="' + id + '" aria-pressed="false">Text</button></div>' : '') +
      '<div id="' + id + '"></div>';
  }
  function showBody(m, id, v) {
    var b = $(id); if (!b) return;
    if (v === 'orig' && m.html) {
      var f = document.createElement('iframe');
      f.className = 'orig';
      f.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox'); // no scripts, no forms, no access to this page
      f.setAttribute('referrerpolicy', 'no-referrer');
      f.srcdoc = '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src \'none\'; form-action \'none\'"><base target="_blank"><style>body{margin:12px;font-family:Arial,sans-serif}</style>' + m.html;
      b.innerHTML = ''; b.appendChild(f);
    } else b.innerHTML = '<pre class="txt">' + esc(m.body) + '</pre>';
    [].forEach.call(document.querySelectorAll('#mail [data-b="' + id + '"]'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.view === v)); });
  }

  function toolbar(m, row) {
    var folder = (row || m).folder || '';
    var inInbox = folder === 'INBOX';
    var starred = row ? row.starred : m.starred;
    return '<div class="bar">' +
      '<button type="button" class="hb back" data-one="back">← Back</button>' +
      '<button type="button" class="hb pri" data-one="reply"><kbd style="color:#02131a;border-color:#02131a">R</kbd>Reply</button>' +
      '<button type="button" class="hb" data-one="replyall"><kbd>A</kbd>Reply all</button>' +
      '<button type="button" class="hb" data-one="forward"><kbd>F</kbd>Forward</button>' +
      '<span class="grow"></span>' +
      '<button type="button" class="hb" data-one="' + (starred ? 'unstar' : 'star') + '" title="S">' + (starred ? '★ Starred' : '☆ Star') + '</button>' +
      (inInbox ? '<button type="button" class="hb" data-one="archive"><kbd>E</kbd>Archive</button>' : '<button type="button" class="hb" data-one="inbox">↩ To inbox</button>') +
      '<button type="button" class="hb" data-one="unread"><kbd>U</kbd>Unread</button>' +
      '<button type="button" class="hb dg" data-one="trash"><kbd>#</kbd>Trash</button>' +
      '<button type="button" class="hb dg" data-one="spam">Spam</button>' +
      (m.list_unsubscribe ? '<button type="button" class="hb dg" data-one="unsub">Unsubscribe</button>' : '') +
      '</div>';
  }

  function open(k) {
    OPEN = k;
    $('mail').classList.add('reading');
    var row = rowBy(k);
    drawList();
    var box = $('mxRead'), sc = $('mxScan');
    sc.classList.remove('go'); void sc.offsetWidth; sc.classList.add('go');
    if (!READS[k]) box.innerHTML = (row ? '<h3>' + esc(row.subject || '(no subject)') + '</h3>' + meta(row, row.account) : '') + '<div class="sk" style="width:90%;margin-top:22px"></div><div class="sk" style="width:75%"></div><div class="sk" style="width:82%"></div>';
    prefetch(k).then(function (m) {
      if (OPEN !== k) return;
      if (row && row.thread && !m.thread) m.thread = row.thread;
      box.innerHTML = toolbar(m, row) + '<h3>' + esc(m.subject || '(no subject)') + '</h3>' + meta(m, m.account) + attChips(m) +
        (m.thread && m.account ? '<div class="views"><button type="button" class="chip" id="mxConvBtn">Show full conversation</button></div><div class="conv" id="mxConv"></div>' : '') +
        bodyHtml(m, 'mxBody') +
        '<div class="quick"><button type="button" class="hb" data-one="reply">↩ Reply</button><button type="button" class="hb" data-one="replyall">⇇ Reply all</button><button type="button" class="hb" data-one="forward">↪ Forward</button></div>';
      showBody(m, 'mxBody', m.html ? 'orig' : 'text');
      learn(m.from); learn(m.to); learn(m.cc);
      if ($('mxConvBtn')) $('mxConvBtn').onclick = function () { conversation(m); };
      if (row && row.unread) act('read', [k], true); // opening an email marks it read, like Gmail
    }).catch(function (e) { if (OPEN === k) box.innerHTML = '<div class="bar"><button type="button" class="hb back" data-one="back">← Back</button></div><div class="empty err">' + esc(e.message) + '</div>'; });
  }

  function conversation(m) {
    var btn = $('mxConvBtn'), box = $('mxConv');
    btn.disabled = true; btn.textContent = 'Loading conversation…';
    api('/thread?account=' + encodeURIComponent(m.account) + '&thread=' + encodeURIComponent(m.thread)).then(function (j) {
      var list = j.messages || [];
      if (list.length < 2) { btn.textContent = 'Only this email in the conversation'; return; }
      btn.remove();
      $('mxBody').previousElementSibling && $('mxBody').previousElementSibling.classList.contains('views') && $('mxBody').previousElementSibling.remove();
      $('mxBody').remove();
      box.innerHTML = '<div class="lbl" style="margin:4px 0 2px">' + list.length + ' emails in this conversation</div>' + list.map(function (x, i) {
        var last = i === list.length - 1;
        x.account = j.account;
        return '<div class="cm' + (last ? '' : ' shut') + '" data-ci="' + i + '"><div class="ch"><span class="cf">' + esc(short(x.from)) + '</span><time style="font:600 11px var(--mono);color:var(--jd)">' + esc(when(x.date)) + '</time><span class="cs">' + esc(String(x.body || '').replace(/\s+/g, ' ').slice(0, 140)) + '</span></div>' +
          '<div class="cb">' + meta(x) + attChips(x) + bodyHtml(x, 'mxCb' + i) + '</div></div>';
      }).join('');
      var drawn = {};
      var draw = function (i) { if (!drawn[i]) { drawn[i] = true; showBody(list[i], 'mxCb' + i, list[i].html ? 'orig' : 'text'); } };
      draw(list.length - 1);
      box.onclick = function (e) {
        var h = e.target.closest('.ch'); if (!h) return;
        var c = h.parentNode; c.classList.toggle('shut'); draw(Number(c.dataset.ci));
      };
      box._list = list;
    }).catch(function (e) { btn.disabled = false; btn.textContent = 'Show full conversation'; toast(e.message, { bad: true }); });
  }

  function closeReader(noDraw) {
    OPEN = null;
    $('mail').classList.remove('reading');
    $('mxRead').innerHTML = '<div class="empty" style="padding-top:120px">SELECT AN EMAIL<br><br><kbd>J</kbd> <kbd>K</kbd> TO MOVE · <kbd>ENTER</kbd> TO OPEN · <kbd>C</kbd> NEW EMAIL</div>';
    if (!noDraw) drawList();
  }

  /* one handler for every action button inside the reader */
  function readerClick(e) {
    var att = e.target.closest('[data-att]');
    if (att) return download(att);
    var v = e.target.closest('[data-view]');
    if (v) { var src = v.dataset.b === 'mxBody' ? READS[OPEN] : (($('mxConv') || {})._list || [])[Number(v.dataset.b.slice(4))]; if (src) showBody(src, v.dataset.b, v.dataset.view); return; }
    var b = e.target.closest('[data-one]'); if (!b || !OPEN) return;
    var a = b.dataset.one, k = OPEN;
    if (a === 'back') return closeReader();
    if (a === 'unsub') return unsub(k);
    if (a === 'reply' || a === 'replyall' || a === 'forward') return replyTo(a, k);
    act(a, [k]);
  }

  function download(btn) {
    var nm = btn.dataset.nm;
    toast('DOWNLOADING ' + nm.toUpperCase());
    token().then(function (tok) {
      return fetch(BASE + '/api/attachment?account=' + encodeURIComponent(btn.dataset.acc) + '&folder=' + encodeURIComponent(btn.dataset.fo) + '&uid=' + btn.dataset.uid + '&i=' + btn.dataset.att, { headers: { Authorization: 'Bearer ' + tok } });
    }).then(function (r) {
      if (!r.ok) return r.json().then(function (j) { throw new Error(j.error || 'Download failed'); });
      return r.blob();
    }).then(function (blob) {
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = nm; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
    }).catch(function (e) { toast(e.message, { bad: true }); });
  }

  /* ---------- actions: instant on screen, then confirmed by the engine ---------- */
  function toggleSel(k, on) { if (on) SEL[k] = true; else delete SEL[k]; drawList(); }

  function act(action, keys, silent) {
    if (!keys.length) return;
    var removes = action === 'trash' || action === 'archive' || action === 'spam' || action === 'inbox';
    var before = ROWS.map(function (r) { return Object.assign({}, r); });
    var beforeAcc = ACC.map(function (a) { return Object.assign({}, a); });
    var groups = {};
    keys.forEach(function (k) { var p = k.split('|'); var g = p[0] + '|' + p[1]; (groups[g] = groups[g] || []).push(Number(p[2])); });
    var hit = function (r) { return keys.indexOf(key(r)) >= 0; };
    ACC.forEach(function (a) {
      var d = 0;
      ROWS.forEach(function (r) {
        if (r.account !== a.id || !hit(r) || r.folder !== 'INBOX') return;
        if (r.unread && (removes || action === 'read')) d--;
        if (!r.unread && action === 'unread') d++;
      });
      if (a.inbox_unread != null) a.inbox_unread = Math.max(0, a.inbox_unread + d);
    });
    var finish = function () {
      if (removes) {
        var idx = OPEN ? ROWS.findIndex(function (r) { return key(r) === OPEN; }) : -1;
        ROWS = ROWS.filter(function (r) { return !hit(r); });
        keys.forEach(function (k) { delete READS[k]; delete SEL[k]; });
        if (keys.indexOf(OPEN) >= 0) {
          var next = ROWS[Math.min(Math.max(idx, 0), ROWS.length - 1)];
          if (next && window.innerWidth > 900) { CUR = ROWS.indexOf(next); open(key(next)); } else closeReader(true);
        } else if (CUR >= ROWS.length) CUR = ROWS.length - 1;
      } else {
        ROWS.forEach(function (r) {
          if (!hit(r)) return;
          if (action === 'read' || action === 'unread') r.unread = action === 'unread';
          if (action === 'star' || action === 'unstar') r.starred = action === 'star';
        });
        keys.forEach(function (k) { if (READS[k] && (action === 'star' || action === 'unstar')) READS[k].starred = action === 'star'; });
        if (OPEN && keys.indexOf(OPEN) >= 0 && (action === 'star' || action === 'unstar')) {
          var sb = $('mxRead').querySelector('[data-one=star],[data-one=unstar]');
          if (sb) { sb.dataset.one = action === 'star' ? 'unstar' : 'star'; sb.textContent = action === 'star' ? '★ Starred' : '☆ Star'; }
        }
        if (action === 'unread' && keys.indexOf(OPEN) >= 0) closeReader(true);
      }
      VCACHE = {}; VCACHE[viewKey()] = ROWS.slice();
      drawList(); drawSide();
    };
    if (removes) {
      keys.forEach(function (k) { var el = $('mxList').querySelector('[data-k="' + cssEsc(k) + '"]'); if (el) el.classList.add('out'); });
      setTimeout(finish, 170);
    } else finish();
    if (!silent) toast(({ trash: 'MOVED TO TRASH', archive: 'ARCHIVED', spam: 'MOVED TO SPAM', read: 'MARKED READ', unread: 'MARKED UNREAD', star: 'STARRED', unstar: 'STAR REMOVED', inbox: 'MOVED TO INBOX' }[action] || 'DONE') + (keys.length > 1 ? ' · ' + keys.length : ''));
    Promise.all(Object.keys(groups).map(function (g) { var p = g.split('|'); return api('/act', { action: action, account: p[0], folder: p[1], uids: groups[g] }); }))
      .catch(function (e) { ROWS = before; ACC = beforeAcc; VCACHE = {}; drawList(); drawSide(); toast('UNDONE · ' + e.message, { bad: true }); });
  }

  function unsub(k) {
    var p = k.split('|');
    api('/unsubscribe', { account: p[0], folder: p[1], uid: Number(p[2]) }).then(function (j) {
      var r = j.result || {};
      if (r.done) toast('UNSUBSCRIBED');
      else if (r.link) { toast('OPENING THEIR PAGE'); window.open(r.link, '_blank', 'noopener'); }
      else toast(String(r.note || 'No unsubscribe option').toUpperCase());
    }).catch(function (e) { toast(e.message, { bad: true }); });
  }

  /* ---------- writing: reply, reply all, forward, new ---------- */
  function replyTo(mode, k) {
    var p = k.split('|');
    prefetch(k).then(function (m) {
      var mine = myAddrs(), acc = ACC.filter(function (a) { return a.id === p[0]; })[0] || {};
      var me = String(acc.address || '').toLowerCase();
      var fromList = parseAddrs(m.reply_to || m.from);
      var sentByMe = parseAddrs(m.from).some(function (a) { return mine.indexOf(a.email.toLowerCase()) >= 0; });
      var to = [], cc = [];
      if (mode !== 'forward') {
        to = sentByMe ? parseAddrs(m.to) : fromList;
        if (mode === 'replyall') {
          var seen = {}; to.forEach(function (a) { seen[a.email.toLowerCase()] = true; });
          parseAddrs((sentByMe ? '' : m.to) + ',' + (m.cc || '')).forEach(function (a) {
            var e = a.email.toLowerCase();
            if (seen[e] || e === me || mine.indexOf(e) >= 0) return;
            seen[e] = true; cc.push(a);
          });
        }
      }
      var subj = m.subject || '';
      compose({
        mode: mode, account: p[0], to: joinAddrs(to), cc: joinAddrs(cc),
        subject: mode === 'forward' ? (/^fwd?:/i.test(subj) ? subj : 'Fwd: ' + subj) : (/^re:/i.test(subj) ? subj : 'Re: ' + subj),
        ref: { folder: p[1], uid: Number(p[2]), key: k },
        orig: m
      });
    }).catch(function (e) { toast(e.message, { bad: true }); });
  }

  function okAccounts() { return ACC.filter(function (a) { return a.status === 'ok'; }); }

  function compose(o) {
    if (COMP && COMP.dirty() && !window.confirm('Close the email you are writing? It stays saved as a draft.')) return;
    if (COMP) COMP.close(true);
    o = o || { mode: 'new' };
    var accs = okAccounts();
    if (!accs.length) { toast('NO INBOX IS ONLINE', { bad: true }); return; }
    var account = o.account || (POD === 'hotmail' ? 'misterbme' : POD !== 'all' ? POD : 'infotrade');
    if (!accs.some(function (a) { return a.id === account; })) account = accs[0].id;
    var dkey = LS_DRAFT + (o.ref ? o.mode + '.' + o.ref.key : 'new');
    var draft = loadJSON(dkey);
    var d = draft || { account: account, to: o.to || '', cc: o.cc || '', bcc: '', subject: o.subject || '', body: '', sig: account === 'dr' ? 'general' : 'none', quote: true, fwdAtt: true };
    var files = [];
    var heads = { new: 'New email', reply: 'Reply', replyall: 'Reply all', forward: 'Forward' };
    var el = document.createElement('div');
    el.className = 'mxc';
    el.innerHTML =
      '<div class="chead"><b id="mxcT"></b><button type="button" class="ib" data-c="min" title="Minimise">—</button><button type="button" class="ib" data-c="big" title="Bigger">⤢</button><button type="button" class="ib" data-c="close" title="Close (saved as draft)">✕</button></div>' +
      '<div class="cbody">' +
        '<div class="fl"><label>From</label><select id="mxcFrom">' + accs.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === d.account ? ' selected' : '') + '>' + esc(a.address) + '</option>'; }).join('') + '</select></div>' +
        '<div class="fl"><label>To</label><input id="mxcTo" autocomplete="off" spellcheck="false" value="' + esc(d.to) + '"><button type="button" class="tg" id="mxcCcT">Cc Bcc</button></div>' +
        '<div class="fl" id="mxcCcF"' + (d.cc || d.bcc ? '' : ' hidden') + '><label>Cc</label><input id="mxcCc" autocomplete="off" spellcheck="false" value="' + esc(d.cc) + '"></div>' +
        '<div class="fl" id="mxcBccF"' + (d.cc || d.bcc ? '' : ' hidden') + '><label>Bcc</label><input id="mxcBcc" autocomplete="off" spellcheck="false" value="' + esc(d.bcc) + '"></div>' +
        '<div class="fl"><label>Subject</label><input id="mxcSub" value="' + esc(d.subject) + '"></div>' +
        '<textarea id="mxcBody" placeholder="Write your email…">' + esc(d.body) + '</textarea>' +
        (o.orig ? '<div class="orighint">' + esc((o.mode === 'forward' ? '---------- Forwarded message ----------\nFrom: ' : 'On ' + new Date(o.orig.date).toLocaleString('en-GB') + ', ') + o.orig.from + (o.mode === 'forward' ? '\nSubject: ' + o.orig.subject + '\n\n' : ' wrote:\n') + String(o.orig.body || '').slice(0, 600)) + '</div>' : '') +
        '<div class="files" id="mxcFiles"></div>' +
      '</div>' +
      '<div class="cfoot">' +
        '<button type="button" class="send" id="mxcSend" title="Ctrl+Enter">Send ➤</button>' +
        '<label class="opt" title="Attach files">📎<input type="file" id="mxcFile" multiple hidden> Attach</label>' +
        '<select id="mxcSig" class="opt" style="background:transparent;border:1px solid var(--jl);border-radius:5px;color:#d8f4fb;padding:5px"><option value="general">Sign: Dr. general</option><option value="itl">Sign: Translator</option><option value="none">No signature</option></select>' +
        (o.orig && o.mode !== 'forward' ? '<label class="opt"><input type="checkbox" id="mxcQuote"' + (d.quote ? ' checked' : '') + '> Quote original</label>' : '') +
        (o.mode === 'forward' && (o.orig.attachments || []).some(function (a) { return a.i != null; }) ? '<label class="opt"><input type="checkbox" id="mxcFwdAtt"' + (d.fwdAtt ? ' checked' : '') + '> Keep their files</label>' : '') +
        '<span class="sp"></span><span class="msg" id="mxcMsg">' + (draft ? 'Draft restored' : '') + '</span>' +
        '<button type="button" class="ib" data-c="discard" title="Delete draft">🗑</button>' +
      '</div>';
    document.body.appendChild(el);
    var g = function (id) { return el.querySelector('#' + id); };
    g('mxcSig').value = d.sig;
    var setTitle = function () { g('mxcT').textContent = heads[o.mode] + (g('mxcSub').value ? ' · ' + g('mxcSub').value : ''); };
    setTitle();
    var collect = function () {
      return { account: g('mxcFrom').value, to: g('mxcTo').value, cc: g('mxcCc').value, bcc: g('mxcBcc').value, subject: g('mxcSub').value, body: g('mxcBody').value, sig: g('mxcSig').value, quote: g('mxcQuote') ? g('mxcQuote').checked : true, fwdAtt: g('mxcFwdAtt') ? g('mxcFwdAtt').checked : true };
    };
    var t0 = JSON.stringify(collect());
    var dirty = function () { return JSON.stringify(collect()) !== t0 || files.length > 0; };
    var saveDraft = function () { if (dirty()) { saveJSON(dkey, collect()); g('mxcMsg').textContent = 'Draft saved'; } };
    var st;
    el.addEventListener('input', function (e) { if (e.target.id === 'mxcSub') setTitle(); clearTimeout(st); st = setTimeout(saveDraft, 700); });
    el.addEventListener('change', function () { clearTimeout(st); st = setTimeout(saveDraft, 300); });
    g('mxcCcT').onclick = function () { g('mxcCcF').hidden = !g('mxcCcF').hidden; g('mxcBccF').hidden = g('mxcCcF').hidden; if (!g('mxcCcF').hidden) g('mxcCc').focus(); };
    g('mxcFrom').onchange = function () { if (this.value === 'dr' && g('mxcSig').value === 'none') g('mxcSig').value = 'general'; };

    /* files */
    var drawFiles = function () {
      g('mxcFiles').innerHTML = files.map(function (f, i) { return '<span class="file">📎 ' + esc(f.filename) + ' <small>' + Math.max(1, Math.round(f.size / 1024)) + ' KB</small><button type="button" data-rm="' + i + '">✕</button></span>'; }).join('');
    };
    var addFiles = function (list) {
      [].forEach.call(list, function (file) {
        var total = files.reduce(function (s, f) { return s + f.size; }, 0) + file.size;
        if (total > MAX_UPLOAD) { toast('TOO BIG · MAX 24 MB IN TOTAL', { bad: true }); return; }
        var r = new FileReader();
        r.onload = function () { files.push({ filename: file.name, contentType: file.type || 'application/octet-stream', size: file.size, content: String(r.result).split(',')[1] || '' }); drawFiles(); };
        r.readAsDataURL(file);
      });
    };
    g('mxcFile').onchange = function () { addFiles(this.files); this.value = ''; };
    g('mxcFiles').onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b) { files.splice(Number(b.dataset.rm), 1); drawFiles(); } };
    el.addEventListener('dragover', function (e) { e.preventDefault(); el.classList.add('drop'); });
    el.addEventListener('dragleave', function (e) { if (!el.contains(e.relatedTarget)) el.classList.remove('drop'); });
    el.addEventListener('drop', function (e) { e.preventDefault(); el.classList.remove('drop'); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

    /* address suggestions */
    ['mxcTo', 'mxcCc', 'mxcBcc'].forEach(function (id) { suggest(g(id)); });

    var api_ = {
      close: function (keepDraft) {
        clearTimeout(st);
        if (keepDraft) saveDraft(); else saveJSON(dkey, null);
        el.remove(); if (COMP === api_) COMP = null;
      },
      dirty: dirty
    };
    el.querySelector('.chead').addEventListener('click', function (e) {
      var b = e.target.closest('[data-c]');
      if (!b) { if (el.classList.contains('min')) el.classList.remove('min'); return; }
      var c = b.dataset.c;
      if (c === 'min') el.classList.toggle('min');
      if (c === 'big') { el.classList.toggle('big'); el.classList.remove('min'); }
      if (c === 'close') { api_.close(true); if (dirty()) toast('DRAFT SAVED'); }
    });
    el.querySelector('[data-c=discard]').onclick = function () { if (!dirty() || window.confirm('Delete this draft?')) { api_.close(false); toast('DRAFT DELETED'); } };
    el.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); send(); }
      if (e.key === 'Escape' && !el.querySelector('.sug')) { api_.close(true); }
    });

    /* send with a 5-second undo window */
    var send = function () {
      var c = collect();
      var to = parseAddrs(c.to);
      if (!to.length) { g('mxcMsg').textContent = 'Add at least one email address in To.'; g('mxcTo').focus(); return; }
      var bad = [c.to, c.cc, c.bcc].map(leftover).filter(Boolean);
      if (bad.length) { g('mxcMsg').textContent = 'Not an email address: ' + bad[0]; return; }
      if (!c.subject.trim() && !window.confirm('Send without a subject?')) return;
      if (!c.body.trim() && o.mode !== 'forward' && !window.confirm('Send an empty email?')) return;
      var payload = {
        account: c.account, to: to.map(fmtAddr), cc: parseAddrs(c.cc).map(fmtAddr), bcc: parseAddrs(c.bcc).map(fmtAddr),
        subject: c.subject.trim() || '(no subject)', body: c.body, signature: c.sig,
        attachments: files.map(function (f) { return { filename: f.filename, contentType: f.contentType, content: f.content }; })
      };
      if (o.ref && c.account === (o.ref.key.split('|')[0])) {
        if (o.mode === 'forward') payload.forward_of = { folder: o.ref.folder, uid: o.ref.uid, include_attachments: c.fwdAtt };
        else { payload.reply_to = { folder: o.ref.folder, uid: o.ref.uid }; payload.quote = c.quote; }
      } else if (o.ref && o.orig) {
        // Sending from another inbox: the engine cannot open the original there, so add it as text.
        payload.body += '\n\n' + (o.mode === 'forward' ? '---------- Forwarded message ---------\nFrom: ' + o.orig.from + '\nDate: ' + new Date(o.orig.date).toLocaleString('en-GB') + '\nSubject: ' + o.orig.subject + '\nTo: ' + o.orig.to + '\n\n' + o.orig.body : 'On ' + new Date(o.orig.date).toLocaleString('en-GB') + ', ' + o.orig.from + ' wrote:\n' + String(o.orig.body || '').split('\n').map(function (l) { return '> ' + l; }).join('\n'));
      }
      saveJSON(dkey, c);
      el.style.display = 'none';
      var cancelled = false;
      var timer = setTimeout(function () {
        if (cancelled) return;
        toast('SENDING…', { ms: 20000 });
        api('/send', payload).then(function (j) {
          saveJSON(dkey, null);
          (payload.to.concat(payload.cc, payload.bcc)).forEach(learn);
          el.remove(); if (COMP === api_) COMP = null;
          toast('SENT · ' + (j.result && j.result.accepted ? j.result.accepted.length : to.length) + ' RECIPIENT' + (to.length > 1 ? 'S' : ''));
          if (o.ref && o.mode !== 'forward') { var r = rowBy(o.ref.key); if (r) { r.answered = true; r.unread = false; drawList(); } }
          VCACHE = {};
        }).catch(function (e) {
          el.style.display = ''; g('mxcMsg').textContent = 'Not sent: ' + e.message;
          toast('NOT SENT · ' + e.message, { bad: true, ms: 6000 });
        });
      }, UNDO_MS);
      toast('SENDING IN 5 S', { action: 'Undo', ms: UNDO_MS, onAction: function () { cancelled = true; clearTimeout(timer); el.style.display = ''; g('mxcBody').focus(); toast('SEND CANCELLED'); } });
    };
    g('mxcSend').onclick = send;

    COMP = api_;
    (o.mode === 'new' || o.mode === 'forward' ? (d.to ? g('mxcBody') : g('mxcTo')) : g('mxcBody')).focus();
    if (o.mode !== 'new' && !draft) { var ta = g('mxcBody'); ta.setSelectionRange(0, 0); }
  }

  /* contact suggestions under To / Cc / Bcc */
  function suggest(input) {
    var box = null, items = [], on = 0;
    var close = function () { if (box) { box.remove(); box = null; } };
    var tokenOf = function () { var v = input.value, i = v.lastIndexOf(','); return { head: i >= 0 ? v.slice(0, i + 1) + ' ' : '', q: (i >= 0 ? v.slice(i + 1) : v).trim().toLowerCase() }; };
    var pick = function (i) {
      var t = tokenOf(), c = items[i]; if (!c) return;
      input.value = t.head + fmtAddr({ name: c.n, email: c.e }) + ', ';
      close(); input.focus(); input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    var draw = function () {
      var t = tokenOf();
      if (t.q.length < 1) return close();
      items = Object.keys(CONTACTS).map(function (e) { return { e: e, n: CONTACTS[e].n, c: CONTACTS[e].c }; })
        .filter(function (c) { return c.e.indexOf(t.q) >= 0 || (c.n && c.n.toLowerCase().indexOf(t.q) >= 0); })
        .sort(function (a, b) { return b.c - a.c; }).slice(0, 7);
      if (!items.length) return close();
      on = 0;
      if (!box) { box = document.createElement('div'); box.className = 'sug'; input.parentNode.appendChild(box); box.addEventListener('mousedown', function (e) { var d = e.target.closest('[data-i]'); if (d) { e.preventDefault(); pick(Number(d.dataset.i)); } }); }
      box.innerHTML = items.map(function (c, i) { return '<div data-i="' + i + '" class="' + (i === on ? 'on' : '') + '">' + esc(c.n || c.e) + (c.n ? '<small>' + esc(c.e) + '</small>' : '') + '</div>'; }).join('');
    };
    input.addEventListener('input', draw);
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    input.addEventListener('keydown', function (e) {
      if (!box) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; [].forEach.call(box.children, function (d, i) { d.className = i === on ? 'on' : ''; }); }
      else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(on); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
  }

  /* ---------- keyboard ---------- */
  function keys(e) {
    if (!visible() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') || (document.activeElement && document.activeElement.isContentEditable)) return;
    if (COMP && document.activeElement && document.activeElement.closest && document.activeElement.closest('.mxc')) return;
    var k = e.key;
    var move = function (d) {
      if (!ROWS.length) return;
      CUR = Math.min(ROWS.length - 1, Math.max(0, CUR + d));
      drawList(); prefetch(key(ROWS[CUR])).catch(function () {});
      var el = $('mxList').querySelector('.row.cur'); if (el) el.scrollIntoView({ block: 'nearest' });
    };
    var target = function () { var s = Object.keys(SEL); return s.length ? s : OPEN ? [OPEN] : ROWS[CUR] ? [key(ROWS[CUR])] : []; };
    var one = function () { return OPEN || (ROWS[CUR] ? key(ROWS[CUR]) : null); };
    if (k === '/') { e.preventDefault(); $('mxQ').focus(); }
    else if (k === 'c') { e.preventDefault(); compose({ mode: 'new' }); }
    else if (k === 'j' || k === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (k === 'k' || k === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if ((k === 'Enter' || k === 'o') && ROWS[CUR]) { e.preventDefault(); open(key(ROWS[CUR])); }
    else if (k === 'x' && ROWS[CUR]) { var kk = key(ROWS[CUR]); toggleSel(kk, !SEL[kk]); }
    else if ((k === 'r' || k === 'a' || k === 'f') && one()) { e.preventDefault(); replyTo({ r: 'reply', a: 'replyall', f: 'forward' }[k], one()); }
    else if (k === 's' && one()) { var sr = rowBy(one()); act(sr && sr.starred ? 'unstar' : 'star', [one()]); }
    else if (k === 'e') act('archive', target());
    else if (k === '#' || k === 'Delete') act('trash', target());
    else if (k === 'u') { var t = target(); var r = ROWS.filter(function (x) { return t.indexOf(key(x)) >= 0; })[0]; act(r && r.unread ? 'read' : 'unread', t); }
    else if (k === 'R') sync();
    else if (k === 't') { var ix = THEMES.findIndex(function (t) { return t.id === THEME; }); setTheme(THEMES[(ix + 1) % THEMES.length].id); }
    else if (k === 'Escape') { if (Object.keys(SEL).length) { SEL = {}; drawList(); } else closeReader(); }
  }

  /* ---------- start ---------- */
  window.MMMMail = function () {
    if (!BASE) { $('mail').innerHTML = '<div class="pnl warnbox"><b>The MiniMax OS engine is not connected yet.</b> Put its address in <code>/assets/mmm-config.js</code> (MMM_ENGINE_URL).</div>'; return; }
    if (started) { load(true); return; }
    started = true; shell();
    setTheme(THEME, true);
    $('mxRead').addEventListener('click', readerClick);
    var snap = loadJSON(LS_KEY);
    if (snap && snap.rows) { useSnapshot(snap); ROWS = snap.rows; VCACHE[viewKey()] = ROWS.slice(); drawList(); } else { drawSide(); skeleton(); }
    drawStat();
    load(true);
    var alertsOn = function () { return typeof Notification !== 'undefined' && Notification.permission === 'granted'; };
    setInterval(function () { if ((visible() ? !document.hidden : alertsOn()) && !QUERY && viewOf(VIEW).boot) load(true); }, 20000);
  };
  window.MMMMailCompose = function (o) { compose(o || { mode: 'new' }); };
})();
