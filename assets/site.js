/* MMM Trading - shared header, footer and account (log in / register).
 * Every marketing page loads Tailwind (CDN), puts <div id="mmm-header"></div> at the top and
 * <div id="mmm-footer"></div> at the bottom, then loads this file BEFORE i18n.js.
 * Accounts use the same Firebase project as the MMM Pro Journal, so a log-in here is a log-in there.
 */
(function () {
  'use strict';

  var CFG = {
    apiKey: 'AIzaSyDcrEEhcY6kHLQxZ7RQ37KmAcCDPgol0gg',
    authDomain: 'mmm-pro-journal.firebaseapp.com',
    projectId: 'mmm-pro-journal',
    storageBucket: 'mmm-pro-journal.firebasestorage.app',
    messagingSenderId: '46182009652',
    appId: '1:46182009652:web:14574d6cfee75fe483f361'
  };
  var FB_APP = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js';
  var FB_AUTH = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js';
  var FB_FS = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js';

  // The menu lives in /assets/nav.js (shared with the app pages). Fallback copy below.
  var NAV = window.MMM_NAV || [
    ['Indicators', '/indicators/'],
    ['Strategies', [
      ['Strategy Book', '/strategies/', 'Every MMM strategy, tested and ranked'],
      ['Backtests', '/backtests/', 'Full backtest results, market by market'],
      ['Game Plan Builder', '/tools/game-plan/', 'Free - 3 questions, one plan'],
      ['Safe Risk Calculator', '/tools/safe-size/', 'Free - the size your account survives'],
      ['Prop Scale Planner', '/tools/prop-scale/', 'Free - one account into many']
    ]],
    ['Prop Firms', '/prop-firms/'],
    ['Free MMM Mastery & Tools', [
      ['Free MMM Mastery Course', '/journal/?course=1', 'The full MMM method, free'],
      ['Trading Test', '/diagnostic/', 'Check your trading discipline'],
      ['Gamma & News', '/gamma/', 'Daily gamma levels and news calendar']
    ]],
    ['V.I.P', '/vip/']
  ];
  // Max's channels (handle @MaxMaserati)
  var SOCIAL = [
    ['Twitch', 'https://www.twitch.tv/maxmaserati'],
    ['YouTube', 'https://www.youtube.com/@MaxMaseratiModel'],
    ['TikTok', 'https://www.tiktok.com/@maxmaserati'],
    ['X', 'https://x.com/Emaxmaserati'],
    ['Facebook', 'https://www.facebook.com/MaxMaserati']
  ];
  var CROWN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="var(--mmm-gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6"><path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7Zm3 15h14"/></svg>';

  /* ---------- shared style (brand tokens + the few things Tailwind does not cover) ---------- */
  var css = document.createElement('style');
  css.textContent = [
    ':root{--mmm-black:hsl(0,0%,4%);--mmm-dark:hsl(0,0%,9%);--mmm-surface:hsl(0,0%,12%);--mmm-gold:hsl(45,100%,55%);--mmm-gold-light:hsl(45,100%,65%);--mmm-tiffany:hsl(180,70%,55%);--mmm-tiffany-light:hsl(180,80%,65%);--mmm-green:hsl(142,76%,36%);--mmm-red:hsl(0,72%,60%)}',
    '.gold-text{background-image:linear-gradient(90deg,var(--mmm-gold),var(--mmm-gold-light));-webkit-background-clip:text;background-clip:text;color:transparent}',
    '.teal-text{background-image:linear-gradient(90deg,var(--mmm-tiffany),var(--mmm-tiffany-light));-webkit-background-clip:text;background-clip:text;color:transparent}',
    '.crown-badge{background:var(--mmm-black);border:2px solid var(--mmm-tiffany)}',
    '.mmm-nav a.active{color:#000;text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:2px}',
    '#mmm-auth input{background:#0b0b0b;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:11px 12px;width:100%;color:#fff;outline:none}',
    '#mmm-auth input:focus{border-color:var(--mmm-tiffany)}',
    '#mmm-auth select{background:#0b0b0b;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:11px 12px;width:100%;color:#fff;outline:none;color-scheme:dark}',
    '#mmm-auth select:focus{border-color:var(--mmm-tiffany)}',
    '#mmm-auth .tab[aria-selected=true]{background:linear-gradient(90deg,var(--mmm-gold),var(--mmm-gold-light));color:#000}',
    'body.mmm-lock{overflow:hidden}',
    '.grid>*{min-width:0}',
    '.mmm-lang-wrap{align-items:center;gap:4px;color:rgba(0,0,0,.72);padding:6px 4px 6px 8px;border-left:1px solid rgba(0,0,0,.18);margin-left:4px;cursor:pointer}',
    '.mmm-lang-wrap:hover{color:#000}',
    '.mmm-lang-wrap select{appearance:none;-webkit-appearance:none;background:transparent;border:0;font:700 12px/1 Inter,system-ui,sans-serif;letter-spacing:.04em;color:inherit;padding:2px 2px;cursor:pointer;outline:none}',
    '.mmm-lang-wrap select:focus-visible{outline:2px solid #000;outline-offset:2px;border-radius:4px}',
    '.mmm-lang-wrap select option,.mmm-lang-m select option{color:#000;background:#fff}',
    '.mmm-dd{position:relative}',
    '.mmm-dd>button{display:inline-flex;align-items:center;gap:5px;font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;white-space:nowrap}',
    '.mmm-dd>button:hover,.mmm-dd.active>button{color:#000}',
    '.mmm-dd.active>button{text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:2px}',
    '.mmm-dd>button svg{width:12px;height:12px;transition:transform .15s}',
    '.mmm-dd.open>button svg,.mmm-dd:hover>button svg{transform:rotate(180deg)}',
    '.mmm-dd-panel{position:absolute;left:50%;top:100%;transform:translateX(-50%);padding-top:14px;display:none;z-index:60}',
    '.mmm-dd:hover .mmm-dd-panel,.mmm-dd.open .mmm-dd-panel,.mmm-dd:focus-within .mmm-dd-panel{display:block}',
    '.mmm-dd-box{width:300px;background:#0b0b0b;border:1px solid rgba(255,255,255,.12);border-top:2px solid var(--mmm-gold);border-radius:12px;padding:6px;box-shadow:0 18px 40px rgba(0,0,0,.55)}',
    '.mmm-dd-box a{display:block;padding:10px 12px;border-radius:9px;color:#e5e7eb;text-decoration:none}',
    '.mmm-dd-box a:hover,.mmm-dd-box a:focus-visible{background:rgba(255,255,255,.06);color:#fff;outline:none}',
    '.mmm-dd-box a.here{background:hsla(45,100%,55%,.12)}',
    '.mmm-dd-box .t{display:block;font-weight:700;font-size:14px}',
    '.mmm-dd-box a.here .t{color:var(--mmm-gold-light)}',
    '.mmm-dd-box .d{display:block;font-weight:500;font-size:12px;color:#9ca3af;margin-top:2px}',
    '.mmm-m-grp{margin:6px 0 4px;padding:8px 2px 2px;border-top:1px solid rgba(255,255,255,.08);font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--mmm-gold-light)}',
    '.mmm-lang-m select{background:transparent;border:1px solid rgba(255,255,255,.2);border-radius:8px;color:#fff;font:600 13px/1 Inter,system-ui,sans-serif;padding:8px 10px}'
  ].join('\n');
  document.head.appendChild(css);
  if (!document.querySelector('link[href*="premium-site.css"]')) { var pl = document.createElement('link'); pl.rel = 'stylesheet'; pl.href = '/assets/premium-site.css?v=20261205d'; document.head.appendChild(pl); }

  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function here(href) {
    var p = location.pathname.replace(/index\.html$/, '');
    var h = href.split('?')[0];
    if (h === '/gamma/' && p.indexOf('/news/') === 0) return true;
    return h !== '/' && h !== '/journal/' && p.indexOf(h) === 0;
  }

  /* ---------- header ---------- */
  var LANGS = '<option value="en">EN</option><option value="fr">FR</option><option value="es">ES</option><option value="ht">HT</option><option value="ja">JA</option><option value="zh">ZH</option><option value="de">DE</option>';
  var LOGO = '<img src="/logo-icon-192.png" alt="" width="34" height="34">';
  function headerHTML() {
    var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    var LOCK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
    var links = NAV.map(function (n, gi) {
      if (Array.isArray(n[1])) {
        var on = n[1].some(function (c) { return here(c[1]); });
        return '<div class="mmm-dd' + (on ? ' active' : '') + '"><button type="button" aria-expanded="false" aria-controls="mmm-dd-' + gi + '"><span>' + n[0] + '</span>' + CHEV + '</button>' +
          '<div class="mmm-dd-panel" id="mmm-dd-' + gi + '"><div class="mmm-dd-box">' + n[1].map(function (c) {
            return '<a href="' + c[1] + '"' + (here(c[1]) ? ' class="here" aria-current="page"' : '') + '><span class="t">' + c[0] + '</span>' + (c[2] ? '<span class="d">' + c[2] + '</span>' : '') + '</a>';
          }).join('') + '</div></div></div>';
      }
      if (n[1] === '/vip/') return '<a href="/vip/" class="mmh-vip' + (here(n[1]) ? ' active' : '') + '"' + (here(n[1]) ? ' aria-current="page"' : '') + '>' + LOCK + n[0] + '</a>';
      return '<a href="' + n[1] + '"' + (here(n[1]) ? ' class="active" aria-current="page"' : '') + '>' + n[0] + '</a>';
    }).join('');
    var mlinks = NAV.map(function (n) {
      if (Array.isArray(n[1])) {
        return '<div class="mmm-m-grp">' + n[0] + '</div>' + n[1].map(function (c) {
          return '<a href="' + c[1] + '"' + (here(c[1]) ? ' class="here"' : '') + '>' + c[0] + '</a>';
        }).join('');
      }
      return '<a href="' + n[1] + '"' + (here(n[1]) ? ' class="here"' : '') + '>' + n[0] + '</a>';
    }).join('');
    var themed = document.documentElement.hasAttribute('data-theme');
    return '' +
      '<header class="mmh">' +
      '<div class="mmh-in">' +
      '<a href="/" class="mmh-brand" aria-label="MMM Trading home">' + LOGO + '<span>MMM <i>Trading</i></span></a>' +
      '<nav class="mmm-nav mmh-nav" aria-label="Main">' + links + '</nav>' +
      '<div class="mmh-r">' +
      (themed ? '<button type="button" class="mmh-ic" id="mmh-theme" aria-label="Switch light and dark" title="Light / dark"><svg class="i-sun" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="i-moon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg></button>' : '') +
      '<label class="mmm-lang-wrap" title="Language"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg><select id="lang-switch" aria-label="Language">' + LANGS + '</select></label>' +
      '<div id="mmm-acct" class="mmh-acct">' + acctHTML(null) + '</div>' +
      '<button id="mmm-burger" class="mmh-ic mmh-burger" aria-label="Menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
      '</div></div>' +
      '<div id="mmm-mobile" class="mmh-m hidden">' + mlinks +
      '<div id="mmm-acct-m" class="mmh-acct-m"></div>' +
      '<label class="mmm-lang-m"><span>Language</span><select class="mmm-lang" aria-label="Language">' + LANGS + '</select></label></div>' +
      '</header>';
  }

  function acctHTML(user) {
    if (user) {
      var name = esc(user.displayName || (user.email || '').split('@')[0] || 'Account');
      return '<button data-mmm="logout" class="mmh-link" title="Log out ' + name + '">Log out</button>' +
        '<a href="/journal/" class="mmh-cta">Open my journal</a>';
    }
    return '<button data-mmm="login" class="mmh-link">Log in</button>' +
      '<button data-mmm="register" class="mmh-cta">Create free account</button>';
  }

  function acctMobileHTML(user) {
    if (user) {
      return '<a href="/journal/" class="mmh-cta">Open my journal</a><button data-mmm="logout" class="mmh-ghost">Log out</button>';
    }
    return '<button data-mmm="register" class="mmh-cta">Create free account</button><button data-mmm="login" class="mmh-ghost">Log in</button>';
  }

  /* ---------- footer ---------- */
  function footerHTML() {
    var year = new Date().getFullYear();
    function col(title, items) {
      return '<div><h4>' + title + '</h4>' +
        items.map(function (i) { return '<a href="' + i[1] + '"' + (/^https?:/.test(i[1]) ? ' target="_blank" rel="noopener"' : '') + '>' + i[0] + '</a>'; }).join('') + '</div>';
    }
    return '' +
      '<footer class="mmf"><div class="mmf-in">' +
      '<div class="mmf-about"><a href="/" class="mmh-brand">' + LOGO + '<span>MMM <i>Trading</i></span></a>' +
      '<p>Order-flow education, the MMM Pro indicators and a prop-firm journal for ES and NQ futures traders.</p>' +
      '<a href="mailto:infotrade@maxmaserati.com">infotrade@maxmaserati.com</a></div>' +
      col('Learn', [['MMM Mastery', '/journal/?course=1'], ['Indicators', '/indicators/'], ['Strategy book', '/strategies/'], ['Backtests', '/backtests/'], ['Plans', '/whop/']]) +
      col('Free tools', [['Game Plan Builder', '/tools/game-plan/'], ['Journal', '/journal/'], ['Gamma levels', '/gamma/'], ['News calendar', '/news/'], ['Prop firms', '/prop-firms/'], ['Get TradingView', 'https://www.tradingview.com/MaxMaseraticom?aff_id=132997']]) +
      col('Watch live', SOCIAL) +
      '<div class="mmf-legal">' +
      '<p><b>Risk disclosure.</b> Futures and options trading involves substantial risk of loss and is not suitable for every investor. You can lose more than your initial deposit. Only risk capital should be used. Everything on this website, in the training, the indicators and the journal is for education only. It is not financial, investment or trading advice and not a recommendation to buy or sell anything.</p>' +
      '<p><b>Hypothetical results.</b> Hypothetical or simulated performance results have inherent limits. They are prepared with hindsight, do not represent actual trading and do not account for slippage, fees or liquidity. Past performance, real or simulated, is not a guarantee of future results.</p>' +
      '<div class="mmf-end"><span>&copy; ' + year + ' Max Maserati Trading. All rights reserved.</span>' +
      '<span><a href="/legal/#terms">Terms of Use</a><a href="/legal/#risk">Risk Disclosure</a><a href="/legal/#privacy">Privacy</a></span></div>' +
      '</div></div></footer>';
  }

  /* ---------- account modal ---------- */
  function modalHTML() {
    return '' +
      '<div id="mmm-auth" class="fixed inset-0 z-50 hidden items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="mmm-auth-title">' +
      '<div data-mmm="close" class="absolute inset-0 bg-black/75 backdrop-blur-sm"></div>' +
      '<div class="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#111] shadow-2xl p-6 sm:p-7 text-white">' +
      '<button data-mmm="close" class="absolute top-3 right-3 h-9 w-9 rounded-lg hover:bg-white/10 text-gray-400" aria-label="Close">&times;</button>' +
      '<div class="flex items-center gap-3 mb-5"><div class="mmh-logo">' + LOGO + '</div>' +
      '<div><h2 id="mmm-auth-title" class="text-lg font-extrabold">Your MMM account</h2><p class="text-xs text-gray-400">One account for the training, the journal and the free tools.</p></div></div>' +
      '<div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/5 mb-5" role="tablist">' +
      '<button class="tab rounded-lg py-2 text-sm font-bold" role="tab" data-tab="login" aria-selected="true">Log in</button>' +
      '<button class="tab rounded-lg py-2 text-sm font-bold" role="tab" data-tab="register" aria-selected="false">Register</button></div>' +
      '<form id="mmm-auth-form" class="space-y-3" novalidate>' +
      '<div data-only="register"><label class="block text-xs font-semibold text-gray-400 mb-1" for="mmm-name">Name</label><input id="mmm-name" autocomplete="name" placeholder="Your name"></div>' +
      '<div data-only="register"><label class="block text-xs font-semibold text-gray-400 mb-1" for="mmm-country">Country</label><select id="mmm-country" autocomplete="country"><option value="">Choose your country</option></select></div>' +
      '<div><label class="block text-xs font-semibold text-gray-400 mb-1" for="mmm-email">Email</label><input id="mmm-email" type="email" autocomplete="email" placeholder="you@email.com" required></div>' +
      '<div data-hide="reset"><label class="block text-xs font-semibold text-gray-400 mb-1" for="mmm-pass">Password</label><input id="mmm-pass" type="password" autocomplete="current-password" placeholder="At least 6 characters" required></div>' +
      '<label data-only="register" class="flex items-start gap-2 text-xs text-gray-400"><input id="mmm-terms" type="checkbox" style="width:auto;margin-top:2px"> <span>I accept the <a href="/legal/#terms" class="underline hover:text-white" target="_blank">Terms</a>, the <a href="/legal/#risk" class="underline hover:text-white" target="_blank">Risk Disclosure</a> and the <a href="/legal/#privacy" class="underline hover:text-white" target="_blank">Privacy Policy</a>.</span></label>' +
      '<p id="mmm-auth-msg" class="text-sm min-h-[1.25rem]" aria-live="polite"></p>' +
      '<button id="mmm-auth-go" type="submit" class="w-full font-bold text-black py-3 rounded-xl transition hover:brightness-110" style="background:linear-gradient(90deg,var(--mmm-gold),var(--mmm-gold-light));">Log in</button>' +
      '<div class="flex justify-between text-xs text-gray-400 pt-1"><button type="button" data-mmm="reset" class="hover:text-white" data-only="login">Forgot password?</button><button type="button" data-mmm="back" class="hover:text-white hidden">&larr; Back to log in</button><a href="/journal/" class="hover:text-white">Go to the journal &rarr;</a></div>' +
      '</form></div></div>';
  }

  var mode = 'login';
  function setMode(m) {
    mode = m;
    var root = document.getElementById('mmm-auth');
    root.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.tab === (m === 'reset' ? 'login' : m))); });
    root.querySelectorAll('[data-only]').forEach(function (el) { el.style.display = el.dataset.only === m ? '' : 'none'; });
    root.querySelectorAll('[data-hide]').forEach(function (el) { el.style.display = el.dataset.hide === m ? 'none' : ''; });
    root.querySelector('[data-mmm="back"]').classList.toggle('hidden', m !== 'reset');
    document.getElementById('mmm-pass').setAttribute('autocomplete', m === 'register' ? 'new-password' : 'current-password');
    document.getElementById('mmm-auth-go').textContent = m === 'register' ? 'Create my free account' : m === 'reset' ? 'Send reset link' : 'Log in';
    msg('');
    if (m === 'register') fillCountries();
  }
  /* ---------- country list (names in the page language, best guess from the time zone) ---------- */
  var geoPromise = null;
  function geoReady() {
    if (window.MMM_GEO) return Promise.resolve(window.MMM_GEO);
    if (!geoPromise) { geoPromise = loadScript('/assets/mmm-geo.js').then(function () { return window.MMM_GEO; }); geoPromise.catch(function () { geoPromise = null; }); }
    return geoPromise;
  }
  function pageLang() { try { return localStorage.getItem('mmm-language') || 'en'; } catch (e) { return 'en'; } }
  function fillCountries() {
    var sel = document.getElementById('mmm-country');
    if (!sel || sel.dataset.lang === pageLang()) return;
    geoReady().then(function (G) {
      var cur = sel.value || G.guess(), first = sel.options[0];
      sel.innerHTML = G.options(pageLang(), cur);
      sel.insertBefore(first, sel.firstChild);
      sel.value = cur || '';
      sel.dataset.lang = pageLang();
    }).catch(function () { });
  }
  function msg(t, ok) {
    var el = document.getElementById('mmm-auth-msg');
    el.textContent = t;
    el.style.color = ok ? 'var(--mmm-tiffany-light)' : 'var(--mmm-red)';
  }
  function openAuth(m) {
    var root = document.getElementById('mmm-auth');
    setMode(m || 'login');
    root.classList.remove('hidden'); root.classList.add('flex');
    document.body.classList.add('mmm-lock');
    setTimeout(function () { (document.getElementById(m === 'register' ? 'mmm-name' : 'mmm-email')).focus(); }, 30);
    fbReady();
  }
  function closeAuth() {
    var root = document.getElementById('mmm-auth');
    root.classList.add('hidden'); root.classList.remove('flex');
    document.body.classList.remove('mmm-lock');
    if (/^#(login|register)$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  }
  function niceError(e) {
    var c = (e && e.code) || '';
    if (c.indexOf('invalid-credential') >= 0 || c.indexOf('wrong-password') >= 0 || c.indexOf('user-not-found') >= 0) return 'Email or password is not right.';
    if (c.indexOf('email-already-in-use') >= 0) return 'This email already has an account. Log in instead.';
    if (c.indexOf('weak-password') >= 0) return 'Use a password of at least 6 characters.';
    if (c.indexOf('invalid-email') >= 0) return 'This email address is not valid.';
    if (c.indexOf('too-many-requests') >= 0) return 'Too many tries. Wait a minute and try again.';
    if (c.indexOf('network') >= 0) return 'No connection. Check your internet and try again.';
    return (e && e.message ? e.message : 'Something went wrong.').replace('Firebase: ', '');
  }

  /* ---------- Firebase (loaded once, in the background) ---------- */
  var fbPromise = null;
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  function fbReady() {
    if (fbPromise) return fbPromise;
    fbPromise = (window.firebase && window.firebase.auth ? Promise.resolve() : loadScript(FB_APP).then(function () { return loadScript(FB_AUTH); }))
      .then(function () {
        if (!firebase.apps.length) firebase.initializeApp(CFG);
        var a = firebase.auth();
        return a.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(function () { return a; });
      });
    fbPromise.catch(function () { fbPromise = null; });
    return fbPromise;
  }

  function renderAcct(user) {
    var a = document.getElementById('mmm-acct'), m = document.getElementById('mmm-acct-m');
    if (a) a.innerHTML = acctHTML(user);
    if (m) m.innerHTML = acctMobileHTML(user);
  }

  function submit(ev) {
    ev.preventDefault();
    var email = document.getElementById('mmm-email').value.trim();
    var pass = document.getElementById('mmm-pass').value;
    var name = document.getElementById('mmm-name').value.trim();
    var btn = document.getElementById('mmm-auth-go');
    if (!email) { msg('Enter your email.'); return; }
    if (mode !== 'reset' && !pass) { msg('Enter your password.'); return; }
    var country = (document.getElementById('mmm-country') || {}).value || '';
    if (mode === 'register' && !country) { msg('Please choose your country.'); return; }
    if (mode === 'register' && !document.getElementById('mmm-terms').checked) { msg('Please accept the Terms to create an account.'); return; }
    btn.disabled = true; btn.style.opacity = '.6';
    fbReady().then(function (auth) {
      if (mode === 'reset') {
        return auth.sendPasswordResetEmail(email).then(function () { msg('Check your inbox: we sent you a reset link.', true); });
      }
      if (mode === 'register') {
        return auth.createUserWithEmailAndPassword(email, pass).then(function (cred) {
          return (name ? cred.user.updateProfile({ displayName: name }) : Promise.resolve()).then(function () {
            return saveCountry(cred.user, country, 'signup');
          }).then(function () {
            msg('Account created. Opening your journal...', true);
            setTimeout(function () { location.href = '/journal/'; }, 700);
          });
        });
      }
      return auth.signInWithEmailAndPassword(email, pass).then(function () {
        msg('Welcome back.', true);
        setTimeout(closeAuth, 500);
      });
    }).catch(function (e) { msg(niceError(e)); })
      .then(function () { btn.disabled = false; btn.style.opacity = ''; });
  }

  /* ---------- mount ---------- */
  var h = document.getElementById('mmm-header');
  if (h) h.outerHTML = headerHTML();
  var f = document.getElementById('mmm-footer');
  if (f) f.outerHTML = footerHTML();
  document.body.insertAdjacentHTML('beforeend', modalHTML());
  renderAcct(null);

  // menu dropdowns: hover opens on desktop; a click / tap / Enter toggles; outside click or Escape closes
  function ddClose(except) {
    document.querySelectorAll('.mmm-dd.open').forEach(function (d) { if (d !== except) { d.classList.remove('open'); d.querySelector('button').setAttribute('aria-expanded', 'false'); } });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.mmm-dd>button');
    if (b) { var d = b.parentNode, op = !d.classList.contains('open'); ddClose(d); d.classList.toggle('open', op); b.setAttribute('aria-expanded', String(op)); return; }
    if (!e.target.closest('.mmm-dd')) ddClose(null);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { ddClose(null); var f = document.activeElement; if (f && f.closest && f.closest('.mmm-dd')) f.blur(); } });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-mmm],[data-tab],#mmm-burger');
    if (!t) return;
    if (t.id === 'mmm-burger') {
      var mm = document.getElementById('mmm-mobile');
      var open = mm.classList.toggle('hidden') === false;
      t.setAttribute('aria-expanded', String(open));
      return;
    }
    if (t.dataset.tab) { setMode(t.dataset.tab); return; }
    var act = t.dataset.mmm;
    if (act === 'login' || act === 'register') { e.preventDefault(); openAuth(act); }
    else if (act === 'close') closeAuth();
    else if (act === 'reset') setMode('reset');
    else if (act === 'back') setMode('login');
    else if (act === 'logout') fbReady().then(function (a) { return a.signOut(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAuth(); });
  document.getElementById('mmm-auth-form').addEventListener('submit', submit);
  var thb = document.getElementById('mmh-theme');
  if (thb) thb.addEventListener('click', function () { var r = document.documentElement, t = r.dataset.theme === 'dark' ? 'light' : 'dark'; r.dataset.theme = t; try { localStorage.setItem('mmm.theme', t); } catch (e) {} });

  // links like /#register or <a href="#login"> open the account box
  function hashOpen() { if (location.hash === '#login' || location.hash === '#register') openAuth(location.hash.slice(1)); }
  window.addEventListener('hashchange', hashOpen);
  hashOpen();

  /* ---------- shared helpers for other page scripts (Discipline Test) ---------- */
  var curUser = null, fsPromise = null;
  function dbReady() {
    if (fsPromise) return fsPromise;
    fsPromise = fbReady().then(function () { return window.firebase.firestore ? null : loadScript(FB_FS); }).then(function () { return firebase.firestore(); });
    fsPromise.catch(function () { fsPromise = null; });
    return fsPromise;
  }
  window.MMM = { openAuth: openAuth, user: function () { return curUser; }, db: dbReady, auth: fbReady };

  /* ---------- country + device (for the private member list) ---------- */
  function saveCountry(user, cc, src) {
    if (!user || !/^[A-Z]{2}$/.test(cc || '')) return Promise.resolve();
    try { localStorage.setItem('mmm-country-' + user.uid, cc); } catch (e) {}
    return dbReady().then(function (db) {
      return db.collection('users').doc(user.uid).collection('profile').doc('meta').set({ country: cc, countrySrc: src || 'signup', countryTs: Date.now() }, { merge: true });
    }).catch(function () { });
  }
  window.MMM.saveCountry = saveCountry;
  function mailUrlReady() {
    if (window.MMM_TEST_MAIL_URL) return Promise.resolve(window.MMM_TEST_MAIL_URL);
    return loadScript('/assets/mmm-config.js').then(function () { return window.MMM_TEST_MAIL_URL || ''; }).catch(function () { return ''; });
  }
  // once a day per account: tell the member list which device and country this visit came from
  function seenPing(user) {
    if (!user) return;
    var key = 'mmm-seen-site-' + user.uid, today = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(key) === today) return; } catch (e) {}
    var cc = ''; try { cc = localStorage.getItem('mmm-country-' + user.uid) || ''; } catch (e) {}
    Promise.all([mailUrlReady(), geoReady(), user.getIdToken()]).then(function (r) {
      if (!r[0]) return null;
      return fetch(r[0], { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'seen', idToken: r[2], lang: pageLang(), country: cc, dev: r[1].device(), where: 'site' }) }).then(function (x) { return x.json(); });
    }).then(function (j) { if (j && j.ok) { try { localStorage.setItem(key, today); } catch (e) {} } }).catch(function () { });
  }

  /* ---------- floating Discipline Test banner: logged-in traders who never took it ---------- */
  var BANNER_X = 'mmm-dtb-closed';
  function bannerClosed() { try { return sessionStorage.getItem(BANNER_X) === '1'; } catch (e) { return false; } }
  function hideBanner() { var b = document.getElementById('mmm-dtb'); if (b) b.remove(); }
  window.MMM.hideTestBanner = hideBanner;
  function showBanner() {
    if (document.getElementById('mmm-dtb') || bannerClosed()) return;
    var onHome = !!document.getElementById('dt-root');
    var el = document.createElement('aside');
    el.id = 'mmm-dtb'; el.setAttribute('aria-label', 'Discipline Test');
    el.setAttribute('style', 'position:fixed;z-index:60;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));width:min(360px,calc(100vw - 32px));background:#0f1416;color:#eef2f3;border:1px solid hsla(45,100%,55%,.45);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);padding:18px 18px 16px;font-family:Inter,system-ui,sans-serif');
    el.innerHTML = '<button type="button" data-dtb="x" aria-label="Close" style="position:absolute;top:8px;right:8px;width:32px;height:32px;border:0;border-radius:8px;background:transparent;color:#9aa6ab;font:700 20px/1 system-ui;cursor:pointer">&times;</button>' +
      '<p style="margin:0 34px 6px 0;font-weight:800;font-size:16px;line-height:1.3">Why do prop traders fail? <span style="color:hsl(45,100%,60%)">Find your leak.</span></p>' +
      '<p style="margin:0 0 14px;color:#9aa6ab;font-size:13.5px;line-height:1.5">Take the 3-minute Discipline Test. Your result is saved in your journal next to your Trading Test.</p>' +
      '<a data-dtb="go" href="' + (onHome ? '#discipline' : '/#discipline') + '" style="display:inline-block;font-weight:800;font-size:14px;color:#000;background:linear-gradient(90deg,hsl(45,100%,55%),hsl(45,100%,65%));padding:11px 16px;border-radius:10px;text-decoration:none">Take the test</a>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-dtb]'); if (!t) return;
      if (t.dataset.dtb === 'x') { try { sessionStorage.setItem(BANNER_X, '1'); } catch (er) {} hideBanner(); }
      else if (onHome) hideBanner();
    });
  }
  function checkBanner(user) {
    return; // popup removed Dec 2026: the tests stay optional
    if (!user) { hideBanner(); return; }
    var doneKey = 'mmm-dtest-done-' + user.uid;
    try { if (localStorage.getItem(doneKey) === '1') return; } catch (e) {}
    if (bannerClosed()) return;
    dbReady().then(function (db) { return db.collection('users').doc(user.uid).collection('profile').doc('dtest').get(); })
      .then(function (snap) {
        if (snap && snap.exists) { try { localStorage.setItem(doneKey, '1'); } catch (e) {} return; }
        if (curUser && curUser.uid === user.uid) showBanner();
      }).catch(function () { });
  }

  // show the right buttons as soon as Firebase knows who is here
  fbReady().then(function (auth) {
    auth.onAuthStateChanged(function (user) {
      curUser = user || null; renderAcct(user);
      try { document.dispatchEvent(new CustomEvent('mmm:auth', { detail: user || null })); } catch (e) { }
      checkBanner(user);
      if (user) setTimeout(function () { seenPing(user); }, 4000);
    });
  }).catch(function () { });
})();
