/* MMM SOCIAL+ — your own publisher. No Buffer, no paid middleman.
   Posts go straight to each network's official API from this browser:
     Facebook Pages + Instagram (Meta Graph API, app 1107484722267711)
     YouTube (YouTube Data API v3)   Bluesky (AT Protocol)
     Telegram (Bot API)   Discord (webhooks)
   Everything else: "Copy and open" (text copied, the real network opens).
   Data lives in this browser. Sign-in tokens are kept apart from the data,
   so a backup file never carries them. */
(function (global) {
  'use strict';

  /* ---------- sign-in return (popup lands here) ---------- */
  var REDIRECT = 'https://www.maxmaserati.com/admin/social/index.html';
  (function oauthReturn() {
    try {
      var h = location.hash || '', q = location.search || '';
      if (h.indexOf('access_token=') < 0 && q.indexOf('error=') < 0 && h.indexOf('error=') < 0) return;
      var p = new URLSearchParams(h.replace(/^#/, '') || q.replace(/^\?/, ''));
      if (q.indexOf('error=') >= 0) p = new URLSearchParams(q.replace(/^\?/, ''));
      var msg = { source: 'mmm-oauth', network: (p.get('state') || '').split(':')[0], token: p.get('access_token') || '',
        expires: +(p.get('expires_in') || 0), error: p.get('error_description') || p.get('error_message') || p.get('error') || '' };
      history.replaceState(null, '', location.pathname);
      if (global.opener && global.opener !== global) {
        global.opener.postMessage(msg, location.origin);
        document.documentElement.innerHTML = '<body style="font:16px system-ui;padding:40px;text-align:center">Signed in. You can close this window.</body>';
        setTimeout(function () { global.close(); }, 300);
      } else {
        sessionStorage.setItem('mmm.oauth.back', JSON.stringify(msg));
      }
    } catch (e) {}
  })();

  /* ---------- networks ---------- */
  var E = encodeURIComponent;
  var GRAPH = 'https://graph.facebook.com/v21.0';
  var FB_APP = '1651598680031745';   /* MMM SOCIAL PLUS (Business app: Pages + Instagram). Old login-only app was 1107484722267711 */
  var G_CLIENT = '560374752573-3g9pc65kahk9eqo2774vs0qc3dkfrfvh.apps.googleusercontent.com';   /* MMM SOCIAL PLUS web (Google sign-in for YouTube). Public ID, no secret. */
  var META_SCOPES = 'public_profile,pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_engagement,read_insights,business_management,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights';
  var YT_SCOPES = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl https://www.googleapis.com/auth/youtube.readonly';

  /* direct: how the desk talks to it. 'meta' | 'google' | 'bsky' | 'telegram' | 'discord' | null (copy and open) */
  var NETS = {
    facebook: { name: 'Facebook', domain: 'facebook.com', color: '#1877F2', limit: 63206, tagCap: 3, direct: 'meta', types: ['Post', 'Photo', 'Video', 'Reel'], native: true,
      compose: function (t, l) { return l ? 'https://www.facebook.com/sharer/sharer.php?u=' + E(l) : 'https://www.facebook.com/'; }, inbox: 'https://business.facebook.com/latest/inbox/all', home: 'https://www.facebook.com/' },
    instagram: { name: 'Instagram', domain: 'instagram.com', color: '#E4405F', limit: 2200, tagCap: 8, direct: 'meta', types: ['Post', 'Carousel', 'Reel', 'Story'], needsMedia: true,
      compose: function () { return 'https://www.instagram.com/'; }, inbox: 'https://business.facebook.com/latest/inbox/all', home: 'https://www.instagram.com/' },
    youtube: { name: 'YouTube', domain: 'youtube.com', color: '#FF0000', limit: 5000, tagCap: 3, direct: 'google', types: ['Video', 'Short'], needsFile: true, native: true,
      compose: function () { return 'https://studio.youtube.com/'; }, inbox: 'https://studio.youtube.com/', home: 'https://www.youtube.com/' },
    tiktok: { name: 'TikTok', domain: 'tiktok.com', color: '#111111', limit: 2200, tagCap: 5, direct: null, types: ['Video', 'Photo carousel', 'Story'],
      compose: function () { return 'https://www.tiktok.com/tiktokstudio/upload'; }, inbox: 'https://www.tiktok.com/tiktokstudio/comment', home: 'https://www.tiktok.com/' },
    x: { name: 'X', domain: 'x.com', color: '#111111', limit: 280, tagCap: 2, direct: null, types: ['Post', 'Thread'],
      compose: function (t) { return 'https://x.com/intent/post?text=' + E(t); }, inbox: 'https://x.com/notifications', home: 'https://x.com/' },
    linkedin: { name: 'LinkedIn', domain: 'linkedin.com', color: '#0A66C2', limit: 3000, tagCap: 3, direct: null, types: ['Post', 'Article', 'Document', 'Video'],
      compose: function (t) { return 'https://www.linkedin.com/feed/?shareActive=true&text=' + E(t); }, inbox: 'https://www.linkedin.com/notifications/', home: 'https://www.linkedin.com/' },
    threads: { name: 'Threads', domain: 'threads.net', color: '#111111', limit: 500, tagCap: 1, direct: null, types: ['Post', 'Thread'],
      compose: function (t) { return 'https://www.threads.net/intent/post?text=' + E(t); }, inbox: 'https://www.threads.net/activity', home: 'https://www.threads.net/' },
    bluesky: { name: 'Bluesky', domain: 'bsky.app', color: '#1185FE', limit: 300, tagCap: 2, direct: 'bsky', types: ['Post'],
      compose: function (t) { return 'https://bsky.app/intent/compose?text=' + E(t); }, inbox: 'https://bsky.app/notifications', home: 'https://bsky.app/' },
    pinterest: { name: 'Pinterest', domain: 'pinterest.com', color: '#BD081C', limit: 500, tagCap: 5, direct: null, types: ['Pin', 'Video pin'],
      compose: function (t, l) { return 'https://www.pinterest.com/pin/create/button/?description=' + E(t) + (l ? '&url=' + E(l) : ''); }, inbox: 'https://www.pinterest.com/', home: 'https://www.pinterest.com/' },
    gbp: { name: 'Google Business', domain: 'business.google.com', color: '#4285F4', limit: 1500, tagCap: 0, direct: null, types: ['Update', 'Offer', 'Event'],
      compose: function () { return 'https://business.google.com/'; }, inbox: 'https://business.google.com/', home: 'https://business.google.com/' },
    snapchat: { name: 'Snapchat', domain: 'snapchat.com', color: '#FFFC00', limit: 250, tagCap: 0, direct: null, types: ['Story', 'Spotlight'],
      compose: function () { return 'https://www.snapchat.com/web'; }, inbox: 'https://www.snapchat.com/web', home: 'https://www.snapchat.com/' },
    telegram: { name: 'Telegram', domain: 'telegram.org', color: '#26A5E4', limit: 4096, tagCap: 0, direct: 'telegram', types: ['Message', 'Photo'],
      compose: function (t, l) { return 'https://t.me/share/url?url=' + E(l || '') + '&text=' + E(t); }, inbox: 'https://web.telegram.org/', home: 'https://web.telegram.org/' },
    discord: { name: 'Discord', domain: 'discord.com', color: '#5865F2', limit: 2000, tagCap: 0, direct: 'discord', types: ['Message'],
      compose: function () { return 'https://discord.com/app'; }, inbox: 'https://discord.com/app', home: 'https://discord.com/app' },
    whatsapp: { name: 'WhatsApp', domain: 'whatsapp.com', color: '#25D366', limit: 65536, tagCap: 0, direct: null, types: ['Channel update', 'Status'],
      compose: function (t) { return 'https://wa.me/?text=' + E(t); }, inbox: 'https://web.whatsapp.com/', home: 'https://web.whatsapp.com/' },
    reddit: { name: 'Reddit', domain: 'reddit.com', color: '#FF4500', limit: 40000, tagCap: 0, direct: null, types: ['Text post', 'Link post', 'Image post'],
      compose: function (t, l) { return 'https://www.reddit.com/submit?title=' + E(t.split('\n')[0].slice(0, 300)) + (l ? '&url=' + E(l) : ''); }, inbox: 'https://www.reddit.com/message/inbox/', home: 'https://www.reddit.com/' },
    whop: { name: 'Whop', domain: 'whop.com', color: '#FF6243', limit: 10000, tagCap: 0, direct: null, types: ['Forum post', 'Announcement'],
      compose: function () { return 'https://whop.com/dashboard/'; }, inbox: 'https://whop.com/dashboard/', home: 'https://whop.com/' }
  };
  var LOGIN = { tiktok: 'https://www.tiktok.com/login', x: 'https://x.com/i/flow/login', linkedin: 'https://www.linkedin.com/login', threads: 'https://www.threads.net/login',
    bluesky: 'https://bsky.app/', pinterest: 'https://www.pinterest.com/login/', gbp: 'https://business.google.com/', snapchat: 'https://accounts.snapchat.com/', telegram: 'https://web.telegram.org/',
    discord: 'https://discord.com/login', whatsapp: 'https://web.whatsapp.com/', reddit: 'https://www.reddit.com/login/', whop: 'https://whop.com/login/' };
  var ADNETS = {
    meta: { name: 'Meta Ads', domain: 'facebook.com', color: '#0467DF', manager: 'https://adsmanager.facebook.com/', billing: 'https://business.facebook.com/billing_hub/' },
    youtube: { name: 'YouTube Ads', domain: 'youtube.com', color: '#FF0000', manager: 'https://ads.google.com/', billing: 'https://ads.google.com/aw/billing/summary' },
    tiktok: { name: 'TikTok Ads', domain: 'tiktok.com', color: '#111111', manager: 'https://ads.tiktok.com/', billing: 'https://ads.tiktok.com/' },
    x: { name: 'X Ads', domain: 'x.com', color: '#111111', manager: 'https://ads.x.com/', billing: 'https://ads.x.com/' },
    linkedin: { name: 'LinkedIn Ads', domain: 'linkedin.com', color: '#0A66C2', manager: 'https://www.linkedin.com/campaignmanager/', billing: 'https://www.linkedin.com/campaignmanager/' },
    google: { name: 'Google Ads', domain: 'google.com', color: '#4285F4', manager: 'https://ads.google.com/', billing: 'https://ads.google.com/aw/billing/summary' },
    pinterest: { name: 'Pinterest Ads', domain: 'pinterest.com', color: '#BD081C', manager: 'https://ads.pinterest.com/', billing: 'https://ads.pinterest.com/' },
    snapchat: { name: 'Snapchat Ads', domain: 'snapchat.com', color: '#FFFC00', manager: 'https://ads.snapchat.com/', billing: 'https://ads.snapchat.com/' }
  };
  var OBJECTIVES = ['Awareness', 'Traffic', 'Engagement', 'Leads', 'App installs', 'Sales'];
  var CURRENCIES = ['GBP', 'USD', 'EUR', 'CAD', 'HTG'];
  var SWATCHES = ['#C9A227', '#E2553A', '#1F5FD1', '#0F9D76', '#7A4DE8', '#E0497F', '#F08A24', '#2B9BC9', '#5B6B2E', '#444444'];
  var STATUS = { draft: { t: 'Draft', c: 'var(--st-draft)' }, waiting: { t: 'Needs approval', c: 'var(--st-waiting)' }, scheduled: { t: 'Scheduled', c: 'var(--st-scheduled)' }, sent: { t: 'Sent', c: 'var(--st-sent)' }, error: { t: 'Failed', c: 'var(--bad)' } };

  /* ---------- storage ---------- */
  var KEY = 'mmm.social.plus.v5', TKEY = 'mmm.social.theme', KKEY = 'mmm.social.keys.v1';
  var uid = function () { return Math.random().toString(36).slice(2, 10); };
  function slot(net) { return { id: uid(), net: net, page: '', pageId: '', url: '', avatar: '', login: null, manual: false, auto: { on: false, text: '', since: 0 } }; }
  function seed() {
    function mk(id, name, color, website, nets, tags) { return { id: id, name: name, color: color, website: website, tags: tags, goal: 5, payer: '', accounts: nets.map(slot), ads: {} }; }
    return {
      v: 5, gclient: '', businesses: [
        mk('trading', 'Trading', '#C9A227', 'https://www.maxmaserati.com', ['facebook', 'instagram', 'youtube', 'tiktok', 'x', 'threads', 'linkedin', 'whop'], ['MaxMaserati', 'MMMTrading', 'Futures', 'NQ', 'DayTrading']),
        mk('table', 'Table Fifty', '#E2553A', 'https://tablefifty.co.uk', ['facebook', 'instagram', 'tiktok', 'x', 'threads', 'gbp'], ['TableFifty', 'LondonFood', 'FoodDeals', 'HalfPrice']),
        mk('ayiti', 'Ayiti P2P', '#1F5FD1', 'https://ayitip2p.com', ['facebook', 'instagram', 'tiktok', 'whatsapp', 'telegram', 'x'], ['AyitiP2P', 'Haiti', 'USDT', 'MonCash'])
      ], customs: [], posts: [], adsList: [], payers: [], replied: []
    };
  }
  var S; try { S = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { S = seed(); }
  S.replied = S.replied || []; S.customs = S.customs || []; S.payers = S.payers || []; S.adsList = S.adsList || [];
  var K; try { K = JSON.parse(localStorage.getItem(KKEY)) || {}; } catch (e) { K = {}; }
  function saveKeys() { try { localStorage.setItem(KKEY, JSON.stringify(K)); } catch (e) {} }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} publishCrm(); }
  var theme = 'light'; try { theme = localStorage.getItem(TKEY) || 'light'; } catch (e) {}
  var FILES = {}; /* postId -> File, memory only */

  var ui = { biz: S.businesses[0] && S.businesses[0].id, view: 'week', acc: null, mode: 'organic', week: 0, scope: 'biz', draft: null, tab: null, pending: null };
  var root, side, main, modalEl, toastEl;

  /* ---------- helpers ---------- */
  function $(s) { return root.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u || ''; } }
  function bizById(id) { return S.businesses.find(function (b) { return b.id === id; }); }
  function biz() { return bizById(ui.biz) || S.businesses[0]; }
  function findAcc(id) { for (var i = 0; i < S.businesses.length; i++) { var b = S.businesses[i]; var a = b.accounts.find(function (x) { return x.id === id; }); if (a) return { b: b, a: a }; } return {}; }
  function netOf(key) {
    if (key && key.indexOf('custom:') === 0) {
      var c = S.customs.find(function (c) { return 'custom:' + c.id === key; }) || { name: 'Custom', loginUrl: '' };
      return { name: c.name, domain: host(c.loginUrl), color: '#6B6B6B', limit: 10000, tagCap: 3, types: ['Post'], custom: true, direct: null,
        compose: function () { return c.loginUrl || '#'; }, inbox: c.loginUrl || '#', home: c.loginUrl || '#' };
    }
    return NETS[key] || { name: key, domain: '', color: '#777', types: ['Post'], limit: 10000, tagCap: 0, direct: null, compose: function () { return '#'; }, inbox: '#', home: '#' };
  }
  function inkOn(hex) { var h = String(hex).replace('#', ''); var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#111' : '#fff'; }
  function btnStyle(c) { return 'background:' + c + ';color:' + inkOn(c); }
  function icon(net, cls, ad) {
    var n = ad ? ADNETS[net] : netOf(net); var letter = esc((n.name || '?')[0]); cls = cls || '';
    var tile = '<span class="lt" style="background:' + n.color + ';color:' + inkOn(n.color) + '">' + letter + '</span>';
    if (!n.domain) return '<span class="ic ' + cls + '">' + tile + '</span>';
    return '<span class="ic ' + cls + '"><img src="https://www.google.com/s2/favicons?domain=' + n.domain + '&sz=64" alt="" loading="lazy" data-fb="' + esc(tile) + '"></span>';
  }
  function toast(t) { toastEl.textContent = t; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 3200); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function weekStart(off) { var d = new Date(); d.setHours(0, 0, 0, 0); var wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd + off * 7); return d; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function fmtDay(d) { return d.toLocaleDateString('en-GB', { weekday: 'short' }); }
  function fmtDate(d) { return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function fmtTime(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function toLocalInput(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function postBizIds(p) { var o = []; p.targets.forEach(function (id) { var f = findAcc(id); if (f.b && o.indexOf(f.b.id) < 0) o.push(f.b.id); }); return o; }
  function postColor(p) { var b = bizById(postBizIds(p)[0] || p.biz); return b ? b.color : '#888'; }
  function connected(b) { return b.accounts.filter(function (a) { return a.page; }); }
  function isDirect(a) { var n = netOf(a.net); return !!(n.direct && !a.manual && K[a.id]); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || uid(); }
  function ago(ts) { var s = (Date.now() - new Date(ts)) / 1000; if (s < 3600) return Math.max(1, Math.round(s / 60)) + 'm'; if (s < 86400) return Math.round(s / 3600) + 'h'; return Math.round(s / 86400) + 'd'; }

  /* counted link through /go.html (records the click for the CRM, then opens the real site) */
  function countedLink(link, b, net, postId) {
    if (!link) return '';
    return 'https://www.maxmaserati.com/go.html?b=' + E(b.id) + '&p=' + E(postId || 'draft') + '&n=' + E(net) + '&to=' + E(link);
  }
  function finalText(p, accId, noLink) {
    var f = findAcc(accId); if (!f.a) return '';
    var n = netOf(f.a.net); var t = (p.perAccount ? (p.texts[accId] == null ? '' : p.texts[accId]) : p.text).trim();
    var l = noLink ? '' : countedLink(p.link, f.b, f.a.net, p.id); if (l) t += '\n\n' + l;
    var tags = (p.tags || []).slice(0, n.tagCap); if (tags.length) t += '\n\n' + tags.map(function (x) { return '#' + x; }).join(' ');
    return t;
  }

  /* ---------- API calls ---------- */
  function apiErr(j, fallback) { var e = new Error((j && j.error && (j.error.error_user_msg || j.error.message)) || fallback || 'The network said no.'); e.code = j && j.error && j.error.code; return e; }
  function graph(path, token, params, method, form) {
    var url = GRAPH + path; var opt = { method: method || 'GET' };
    if (form) { form.append('access_token', token); opt.body = form; }
    else {
      var q = new URLSearchParams(params || {}); q.set('access_token', token);
      if ((method || 'GET') === 'GET') url += (url.indexOf('?') < 0 ? '?' : '&') + q.toString(); else opt.body = q;
    }
    return fetch(url, opt).then(function (r) { return r.json(); }).then(function (j) { if (j && j.error) throw apiErr(j); return j; });
  }
  function gapi(url, token, body, method) {
    return fetch(url, { method: method || (body ? 'POST' : 'GET'), headers: Object.assign({ Authorization: 'Bearer ' + token }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json(); }).then(function (j) { if (j && j.error) { var e = new Error(j.error.message || 'Google said no.'); e.code = j.error.code === 401 ? 190 : j.error.code; throw e; } return j; });
  }
  function bskyCall(accId, method, body, retry) {
    var k = K[accId];
    return fetch('https://bsky.social/xrpc/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + k.access }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (x.s === 400 && x.j.error === 'ExpiredToken' && !retry) {
          return fetch('https://bsky.social/xrpc/com.atproto.server.refreshSession', { method: 'POST', headers: { Authorization: 'Bearer ' + k.refresh } })
            .then(function (r) { return r.json(); }).then(function (s) { if (!s.accessJwt) throw new Error('Sign in to Bluesky again.'); k.access = s.accessJwt; k.refresh = s.refreshJwt; saveKeys(); return bskyCall(accId, method, body, true); });
        }
        if (x.s >= 400) throw new Error(x.j.message || 'Bluesky said no.');
        return x.j;
      });
  }
  function counter(key) {
    return fetch('https://abacus.jasoncameron.dev/get/mmm-maserati-crm/' + key, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : { value: 0 }; }).then(function (j) { return j.value || 0; }).catch(function () { return 0; });
  }
  function needLogin(accId) { var f = findAcc(accId); if (f.a) { f.a.expired = true; save(); } }

  /* ---------- publishing engine ---------- */
  function mediaKind(p) {
    var f = FILES[p.id]; if (f) return /^video\//.test(f.type) ? 'video' : 'image';
    var u = (p.media || '').split(/[\s,]+/)[0] || ''; if (!u) return '';
    return /\.(mp4|mov|m4v|webm)(\?|$)/i.test(u) ? 'video' : 'image';
  }
  function canNative(net) { return !!(NETS[net] && NETS[net].native); }
  function publishTarget(p, accId, later) {
    var f = findAcc(accId), a = f.a, net = a.net, tok = K[accId] && K[accId].token;
    var text = finalText(p, accId), type = (p.types && p.types[net]) || netOf(net).types[0];
    var link = countedLink(p.link, f.b, net, p.id), media = (p.media || '').trim(), file = FILES[p.id], kind = mediaKind(p);
    var when = later && p.when ? Math.floor(new Date(p.when).getTime() / 1000) : 0;
    if (net === 'facebook') {
      var sched = when ? { published: 'false', scheduled_publish_time: String(when) } : {};
      if (when && (when - Date.now() / 1000 < 600 || when - Date.now() / 1000 > 29 * 86400)) return Promise.reject(new Error('Facebook schedules between 10 minutes and 29 days ahead.'));
      var done = function (j) { var id = j.post_id || j.id; if (!id) throw new Error('Facebook did not confirm the post.'); return { id: id, url: 'https://www.facebook.com/' + id, scheduled: !!when }; };
      if (file) {
        var fd = new FormData(); fd.append('source', file); fd.append(kind === 'video' ? 'description' : 'caption', text);
        Object.keys(sched).forEach(function (k) { fd.append(k, sched[k]); });
        var base = kind === 'video' ? 'https://graph-video.facebook.com/v21.0' : GRAPH;
        fd.append('access_token', tok);
        return fetch(base + '/' + a.pageId + (kind === 'video' ? '/videos' : '/photos'), { method: 'POST', body: fd }).then(function (r) { return r.json(); }).then(function (j) { if (j.error) throw apiErr(j); return done(j); });
      }
      if (media && kind === 'image') return graph('/' + a.pageId + '/photos', tok, Object.assign({ url: media, caption: text }, sched), 'POST').then(done);
      if (media && kind === 'video') return graph('/' + a.pageId + '/videos', tok, Object.assign({ file_url: media, description: text }, sched), 'POST').then(done);
      return graph('/' + a.pageId + '/feed', tok, Object.assign({ message: text }, link ? { link: link } : {}, sched), 'POST').then(done);
    }
    if (net === 'instagram') {
      var urls = media.split(/[\s,]+/).filter(Boolean);
      if (!urls.length) return Promise.reject(new Error('Instagram needs a photo or video link (https://…).'));
      var ig = a.pageId, cap = finalText(p, accId, true) + (p.link ? '\n\nLink in bio' : '');
      var isVid = function (u) { return /\.(mp4|mov|m4v|webm)(\?|$)/i.test(u); };
      var make = function (u, extra) { return graph('/' + ig + '/media', tok, Object.assign(isVid(u) ? { media_type: type === 'Story' ? 'STORIES' : 'REELS', video_url: u } : (type === 'Story' ? { media_type: 'STORIES', image_url: u } : { image_url: u }), extra || {}), 'POST').then(function (j) { return j.id; }); };
      var wait = function (id, n) {
        return graph('/' + id, tok, { fields: 'status_code' }).then(function (j) {
          if (j.status_code === 'FINISHED' || !j.status_code) return id;
          if (j.status_code === 'ERROR' || n > 40) throw new Error('Instagram could not process the media.');
          return new Promise(function (r) { setTimeout(r, 3000); }).then(function () { return wait(id, n + 1); });
        });
      };
      var container = (type === 'Carousel' && urls.length > 1)
        ? Promise.all(urls.slice(0, 10).map(function (u) { return make(u, { is_carousel_item: 'true' }).then(function (id) { return wait(id, 0); }); }))
          .then(function (kids) { return graph('/' + ig + '/media', tok, { media_type: 'CAROUSEL', children: kids.join(','), caption: cap }, 'POST').then(function (j) { return j.id; }); })
        : make(urls[0], type === 'Story' ? {} : { caption: cap });
      return container.then(function (id) { return wait(id, 0); })
        .then(function (id) { return graph('/' + ig + '/media_publish', tok, { creation_id: id }, 'POST'); })
        .then(function (j) { return graph('/' + j.id, tok, { fields: 'permalink' }).then(function (m) { return { id: j.id, url: m.permalink || 'https://www.instagram.com/' }; }).catch(function () { return { id: j.id, url: 'https://www.instagram.com/' }; }); });
    }
    if (net === 'youtube') {
      if (!file || kind !== 'video') return Promise.reject(new Error('YouTube needs a video file. Attach it and approve again.'));
      var lines = finalText(p, accId).split('\n'); var title = lines[0].slice(0, 95) + (type === 'Short' && lines[0].indexOf('#Shorts') < 0 ? ' #Shorts' : '');
      var status = when ? { privacyStatus: 'private', publishAt: new Date(when * 1000).toISOString(), selfDeclaredMadeForKids: false } : { privacyStatus: 'public', selfDeclaredMadeForKids: false };
      return fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
        method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': file.type, 'X-Upload-Content-Length': String(file.size) },
        body: JSON.stringify({ snippet: { title: title.slice(0, 100), description: lines.slice(1).join('\n').trim().slice(0, 5000), tags: (p.tags || []).slice(0, 15), categoryId: '22' }, status: status })
      }).then(function (r) { if (r.status === 401) { var e = new Error('Sign in to YouTube again.'); e.code = 190; throw e; } if (!r.ok) throw new Error('YouTube refused the upload (' + r.status + ').'); return r.headers.get('Location'); })
        .then(function (loc) { toast('Uploading video to YouTube…'); return fetch(loc, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file }); })
        .then(function (r) { return r.json(); }).then(function (j) { if (j.error) throw new Error(j.error.message); return { id: j.id, url: 'https://www.youtube.com/watch?v=' + j.id, scheduled: !!when }; });
    }
    if (net === 'bluesky') {
      var k = K[accId], enc = new TextEncoder(), facets = [], re = /https?:\/\/[^\s]+/g, m;
      while ((m = re.exec(text))) { var s = enc.encode(text.slice(0, m.index)).length; facets.push({ index: { byteStart: s, byteEnd: s + enc.encode(m[0]).length }, features: [{ $type: 'app.bsky.richtext.facet#link', uri: m[0] }] }); }
      return bskyCall(accId, 'com.atproto.repo.createRecord', { repo: k.did, collection: 'app.bsky.feed.post', record: { $type: 'app.bsky.feed.post', text: text, createdAt: new Date().toISOString(), facets: facets } })
        .then(function (j) { var rk = j.uri.split('/').pop(); return { id: j.uri, url: 'https://bsky.app/profile/' + k.handle + '/post/' + rk }; });
    }
    if (net === 'telegram') {
      var kt = K[accId], photo = media && kind === 'image';
      return fetch('https://api.telegram.org/bot' + kt.token + (photo ? '/sendPhoto' : '/sendMessage'), { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(photo ? { chat_id: kt.chat, photo: media, caption: text.slice(0, 1024) } : { chat_id: kt.chat, text: text }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.description || 'Telegram said no.'); var u = String(kt.chat).charAt(0) === '@' ? 'https://t.me/' + kt.chat.slice(1) + '/' + j.result.message_id : 'https://web.telegram.org/'; return { id: String(j.result.message_id), url: u }; });
    }
    if (net === 'discord') {
      return fetch(K[accId].hook + '?wait=true', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text.slice(0, 2000) }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (!j.id) throw new Error(j.message || 'Discord said no.'); return { id: j.id, url: 'https://discord.com/channels/' + (j.guild_id || '@me') + '/' + j.channel_id + '/' + j.id }; });
    }
    return Promise.reject(new Error('manual'));
  }
  /* run every target that can go now; returns when all tried */
  function runPost(p, later) {
    p.results = p.results || {};
    var jobs = p.targets.map(function (id) {
      var f = findAcc(id); if (!f.a) return Promise.resolve();
      var r = p.results[id] || {}; if (r.state === 'sent' || r.state === 'scheduled') return Promise.resolve();
      if (!isDirect(f.a)) { p.results[id] = { state: 'manual' }; return Promise.resolve(); }
      if (later && !canNative(f.a.net)) { p.results[id] = { state: 'pending' }; return Promise.resolve(); }
      p.results[id] = { state: 'sending' };
      return publishTarget(p, id, later).then(function (res) {
        p.results[id] = { state: res.scheduled ? 'scheduled' : 'sent', id: res.id, url: res.url, at: Date.now() };
      }).catch(function (e) {
        if (e.code === 190) needLogin(id);
        p.results[id] = { state: 'error', err: e.message };
      });
    });
    return Promise.all(jobs).then(function () { settle(p); save(); });
  }
  function settle(p) {
    var st = p.targets.map(function (id) { return (p.results[id] || {}).state; });
    if (st.length && st.every(function (s) { return s === 'sent'; })) p.status = 'sent';
    else if (st.every(function (s) { return s === 'error'; })) p.status = 'error';
    else if (st.every(function (s) { return s === 'sent' || s === 'error'; })) p.status = 'sent';
    else p.status = 'scheduled';
    if (!p.when) p.when = new Date().toISOString();
  }
  /* due posts: send pending direct targets when the desk is open */
  var ticking = false;
  function tick() {
    if (ticking) return; ticking = true;
    var now = Date.now(), jobs = [];
    S.posts.forEach(function (p) {
      if (p.status !== 'scheduled' || !p.when || new Date(p.when).getTime() > now) return;
      var pend = p.targets.filter(function (id) { var r = (p.results || {})[id]; return r && r.state === 'pending'; });
      if (pend.length) { pend.forEach(function (id) { delete p.results[id]; }); jobs.push(runPost(p, false)); }
      else if (p.targets.every(function (id) { var r = (p.results || {})[id]; return r && (r.state === 'sent' || (r.state === 'scheduled' && new Date(p.when) <= now)); })) { p.targets.forEach(function (id) { if (p.results[id].state === 'scheduled') p.results[id].state = 'sent'; }); p.status = 'sent'; save(); }
    });
    Promise.all(jobs).then(function () { ticking = false; if (jobs.length) { toast('Scheduled posts sent.'); if (ui.view !== 'post') renderMain(); } });
  }

  /* ---------- comments inbox + automatic reply ---------- */
  function loadComments(accId) {
    var f = findAcc(accId), a = f.a, tok = K[accId] && K[accId].token;
    if (!a || !tok) return Promise.resolve([]);
    if (a.net === 'facebook') return graph('/' + a.pageId + '/feed', tok, { fields: 'id,message,permalink_url,comments.limit(25).order(reverse_chronological){id,from,message,created_time}', limit: '10' })
      .then(function (j) { var out = []; (j.data || []).forEach(function (post) { ((post.comments || {}).data || []).forEach(function (c) { if (c.from && c.from.id === a.pageId) return; out.push({ id: c.id, who: (c.from && c.from.name) || 'Someone', text: c.message, at: c.created_time, post: (post.message || '').slice(0, 60), link: post.permalink_url }); }); }); return out; });
    if (a.net === 'instagram') return graph('/' + a.pageId + '/media', tok, { fields: 'id,caption,permalink,comments.limit(25){id,username,text,timestamp}', limit: '10' })
      .then(function (j) { var out = []; (j.data || []).forEach(function (m) { ((m.comments || {}).data || []).forEach(function (c) { if (c.username === a.handle) return; out.push({ id: c.id, who: '@' + c.username, text: c.text, at: c.timestamp, post: (m.caption || '').slice(0, 60), link: m.permalink }); }); }); return out; });
    if (a.net === 'youtube') return gapi('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&maxResults=25&order=time&allThreadsRelatedToChannelId=' + a.pageId, tok)
      .then(function (j) { return (j.items || []).map(function (t) { var s = t.snippet.topLevelComment.snippet; return { id: t.snippet.topLevelComment.id, who: s.authorDisplayName, text: s.textOriginal, at: s.publishedAt, post: '', link: 'https://www.youtube.com/watch?v=' + t.snippet.videoId + '&lc=' + t.snippet.topLevelComment.id }; }); });
    return Promise.resolve([]);
  }
  function replyTo(accId, commentId, text) {
    var a = findAcc(accId).a, tok = K[accId].token;
    if (a.net === 'facebook') return graph('/' + commentId + '/comments', tok, { message: text }, 'POST');
    if (a.net === 'instagram') return graph('/' + commentId + '/replies', tok, { message: text }, 'POST');
    if (a.net === 'youtube') return gapi('https://www.googleapis.com/youtube/v3/comments?part=snippet', tok, { snippet: { parentId: commentId, textOriginal: text } });
    return Promise.reject(new Error('Not supported.'));
  }
  function autoReplyRun() {
    S.businesses.forEach(function (b) {
      b.accounts.forEach(function (a) {
        if (!a.auto || !a.auto.on || !a.auto.text || !isDirect(a) || a.expired) return;
        loadComments(a.id).then(function (list) {
          list.forEach(function (c) {
            if (S.replied.indexOf(c.id) >= 0 || new Date(c.at).getTime() < (a.auto.since || 0)) return;
            S.replied.push(c.id); if (S.replied.length > 800) S.replied = S.replied.slice(-800);
            replyTo(a.id, c.id, a.auto.text).catch(function () {});
          });
          save();
        }).catch(function (e) { if (e.code === 190) needLogin(a.id); });
      });
    });
  }

  /* ---------- CRM rows (read by /admin/crm.js) ---------- */
  function publishCrm() {
    var rows = [];
    S.posts.forEach(function (p) {
      p.targets.forEach(function (id) {
        var f = findAcc(id); if (!f.a) return; var r = (p.results || {})[id] || {}; var st = p.stats && p.stats[id] || {};
        rows.push({ id: p.id + ':' + id, biz: f.b.name, site: host(f.b.website), network: f.a.net, name: f.a.page, format: (p.types && p.types[f.a.net]) || netOf(f.a.net).types[0],
          tags: p.tags || [], status: p.status, when: p.when, at: p.updated ? new Date(p.updated).toISOString() : '', url: r.url || '', dest: p.link ? countedLink(p.link, f.b, f.a.net, p.id) : '',
          website: f.b.website, post: p.id, bizId: f.b.id, views: st.views || '', likes: st.likes || '', comments: st.comments || '', clicks: p.clicks || '', text: finalText(p, id, true).slice(0, 280) });
      });
    });
    try { localStorage.setItem('mmm.social.crm.v1', JSON.stringify(rows)); localStorage.setItem('mmm.crm.websites.v1', JSON.stringify(S.businesses.map(function (b) { return { id: b.id, name: b.name, url: b.website }; }))); } catch (e) {}
    try { if (global.parent !== global) global.parent.postMessage({ mmmSocialCrm: rows.length }, location.origin); } catch (e) {}
  }
  function refreshStats(p) {
    p.stats = p.stats || {};
    var jobs = p.targets.map(function (id) {
      var f = findAcc(id), r = (p.results || {})[id]; if (!f.a || !r || r.state !== 'sent' || !r.id || !K[id]) return Promise.resolve();
      var tok = K[id].token;
      if (f.a.net === 'facebook') return graph('/' + r.id, tok, { fields: 'reactions.summary(true).limit(0),comments.summary(true).limit(0),shares' }).then(function (j) { p.stats[id] = { likes: (j.reactions && j.reactions.summary.total_count) || 0, comments: (j.comments && j.comments.summary.total_count) || 0, shares: (j.shares && j.shares.count) || 0 }; }).catch(function () {});
      if (f.a.net === 'instagram') return graph('/' + r.id, tok, { fields: 'like_count,comments_count' }).then(function (j) { p.stats[id] = { likes: j.like_count || 0, comments: j.comments_count || 0 }; }).catch(function () {});
      if (f.a.net === 'youtube') return gapi('https://www.googleapis.com/youtube/v3/videos?part=statistics&id=' + r.id, tok).then(function (j) { var s = (j.items && j.items[0] && j.items[0].statistics) || {}; p.stats[id] = { views: +s.viewCount || 0, likes: +s.likeCount || 0, comments: +s.commentCount || 0 }; }).catch(function () {});
      return Promise.resolve();
    });
    jobs.push(counter('c-' + p.id).then(function (v) { p.clicks = v; }));
    return Promise.all(jobs).then(save);
  }

  /* ---------- render ---------- */
  function render() { root.dataset.theme = theme; renderSide(); renderMain(); }
  function renderSide() {
    var h = '<div class="brand"><span class="logo">S+</span><span>Social+</span><button class="menu-x" data-act="closeside" aria-label="Close">✕</button></div><div class="label">Businesses</div><nav class="bizlist">';
    S.businesses.forEach(function (b) {
      var on = b.id === ui.biz;
      h += '<div class="bizwrap ' + (on ? 'on' : '') + '" style="--c:' + b.color + '"><button class="biz" data-act="biz" data-id="' + b.id + '"><span class="dot"></span><span class="bt"><b>' + esc(b.name) + '</b><small>' + esc(host(b.website)) + '</small></span>' + (on ? '<span class="edit" data-act="editbiz" data-id="' + b.id + '">Edit</span>' : '') + '</button>';
      if (on) {
        h += '<div class="accs">';
        b.accounts.forEach(function (a) {
          var n = netOf(a.net), sel = ui.view === 'account' && ui.acc === a.id;
          var sub = !a.page ? 'Sign in' : a.expired ? 'Sign in again' : a.page;
          h += '<button class="acc ' + (sel ? 'on' : '') + '" data-act="acc" data-id="' + a.id + '">' + icon(a.net) + '<span class="at"><b>' + esc(n.name) + '</b><small class="' + (!a.page || a.expired ? 'signin' : '') + (a.expired ? ' warn' : '') + '">' + esc(sub) + '</small></span>' + (a.page && isDirect(a) && !a.expired ? '<i class="live" title="Posts directly"></i>' : '') + '</button>';
        });
        h += '<button class="addnet" data-act="addnet">+ Add a network</button></div>';
      }
      h += '</div>';
    });
    h += '</nav><div class="sidefoot"><button class="newbiz" data-act="newbiz">+ New business</button><div class="footrow"><label class="switch"><input type="checkbox" id="darkSw" ' + (theme === 'dark' ? 'checked' : '') + '><span class="tr"></span><span>Dark</span></label><button class="ghost sm" data-act="settings">Settings</button></div></div>';
    side.innerHTML = h;
  }
  function header() {
    var b = biz();
    return '<header class="mh"><button class="menu" data-act="openside" aria-label="Menu">☰</button><div class="mt" style="--c:' + b.color + '"><span class="dot"></span><div><h1>' + esc(b.name) + '</h1><a href="' + esc(b.website) + '" target="_blank" rel="noopener">' + esc(host(b.website)) + '</a></div></div>' +
      '<div class="seg"><button class="' + (ui.mode === 'organic' ? 'on' : '') + '" data-act="mode" data-v="organic">Organic</button><button class="' + (ui.mode === 'ads' ? 'on ads' : '') + '" data-act="mode" data-v="ads">Ads</button></div>' +
      '<button class="ghost ' + (ui.view === 'week' && ui.mode === 'organic' ? 'cur' : '') + '" data-act="week">Week</button><button class="ghost ' + (ui.view === 'results' ? 'cur' : '') + '" data-act="results">Results</button>' +
      '<a class="ghost" href="https://www.maxmaserati.com/admin/#crm" target="_top" rel="noopener">CRM</a><button class="primary" data-act="newpost" style="' + btnStyle(b.color) + '">New post</button></header>';
  }
  function renderMain() {
    if (ui.view === 'post') { main.innerHTML = composerHTML(); bindComposer(); return report(); }
    if (ui.mode === 'ads') { main.innerHTML = header() + adsHTML(); return report(); }
    if (ui.view === 'account') { main.innerHTML = header() + accountHTML(); loadAccountLive(); return report(); }
    if (ui.view === 'results') { main.innerHTML = header() + resultsHTML(); return report(); }
    main.innerHTML = header() + weekHTML(); report();
  }
  function report() {
    main.scrollTop = 0;
    if (global.parent === global) return;
    try { global.parent.postMessage({ mmmSocial: 1060 }, location.origin); } catch (e) {}
  }

  /* week */
  function cardHTML(p, showDate) {
    var st = STATUS[p.status] || STATUS.draft, d = p.when ? new Date(p.when) : null, nets = [];
    p.targets.forEach(function (id) { var f = findAcc(id); if (f.a && nets.indexOf(f.a.net) < 0) nets.push(f.a.net); });
    var names = postBizIds(p).map(function (id) { return (bizById(id) || {}).name; }).join(' · ');
    var body = (p.perAccount ? Object.keys(p.texts || {}).map(function (k) { return p.texts[k]; })[0] : p.text) || '(empty)';
    var need = p.status === 'scheduled' && p.targets.some(function (id) { var r = (p.results || {})[id]; return r && r.state === 'manual'; });
    var errs = p.targets.filter(function (id) { var r = (p.results || {})[id]; return r && r.state === 'error'; }).length;
    return '<button class="card" data-act="open" data-id="' + p.id + '" style="--c:' + postColor(p) + '"><div class="ct">' + (d ? '<span class="time">' + (showDate ? fmtDay(d) + ' ' : '') + fmtTime(d) + '</span>' : '') +
      '<span class="nets">' + nets.map(function (n) { return icon(n, 'sm'); }).join('') + '</span><span class="pill" style="--pc:' + st.c + '">' + st.t + '</span></div><p>' + esc(body) + '</p>' +
      '<div class="cb">' + esc(names) + (need ? ' · <b class="hand">send by hand</b>' : '') + (errs ? ' · <b class="bad">' + errs + ' failed</b>' : '') + (p.clicks ? ' · ' + p.clicks + ' clicks' : '') + '</div></button>';
  }
  function weekHTML() {
    var b = biz(), start = weekStart(ui.week), days = [], today = new Date(), i;
    for (i = 0; i < 7; i++) days.push(addDays(start, i));
    var posts = S.posts.filter(function (p) { return ui.scope === 'all' || postBizIds(p).indexOf(b.id) >= 0 || (!p.targets.length && p.biz === b.id); });
    var cnt = { draft: 0, waiting: 0, scheduled: 0, sent: 0 }; posts.forEach(function (p) { if (cnt[p.status] != null) cnt[p.status]++; });
    var end = addDays(start, 7);
    var placed = posts.filter(function (p) { return p.when && (p.status === 'scheduled' || p.status === 'sent' || p.status === 'error'); });
    var thisWeek = placed.filter(function (p) { var d = new Date(p.when); return d >= start && d < end; });
    var waiting = posts.filter(function (p) { return placed.indexOf(p) < 0; });
    var goal = b.goal || 5, done = thisWeek.length;
    var due = posts.filter(function (p) { return p.status === 'scheduled' && new Date(p.when) <= today && p.targets.some(function (id) { var r = (p.results || {})[id]; return r && r.state === 'manual' && !(p.sentTo || []).includes(id); }); });
    var expired = []; S.businesses.forEach(function (x) { x.accounts.forEach(function (a) { if (a.expired) expired.push({ x: x, a: a }); }); });
    var h = '<div class="wrap">';
    if (expired.length) h += '<div class="banner"><span><b>' + esc(netOf(expired[0].a.net).name) + ' · ' + esc(expired[0].a.page) + '</b> needs a quick sign-in before it can post again.</span><button class="primary" data-act="acc" data-id="' + expired[0].a.id + '" data-biz="' + expired[0].x.id + '">Sign in</button></div>';
    if (due.length) h += '<div class="banner"><span><b>' + due.length + ' approved post' + (due.length > 1 ? 's' : '') + '</b> must be sent by hand now.</span><button class="primary" data-act="send" data-id="' + due[0].id + '">Send now</button></div>';
    h += '<div class="weekbar"><button class="nav" data-act="wk" data-v="-1" aria-label="Previous week">‹</button><button class="nav" data-act="wk" data-v="1" aria-label="Next week">›</button><h2>' + fmtDate(start) + ' – ' + fmtDate(addDays(start, 6)) + ' ' + addDays(start, 6).getFullYear() + '</h2>' + (ui.week ? '<button class="ghost sm" data-act="wk" data-v="0">This week</button>' : '') +
      '<select class="in scope" data-act="scope"><option value="biz" ' + (ui.scope === 'biz' ? 'selected' : '') + '>' + esc(b.name) + ' only</option><option value="all" ' + (ui.scope === 'all' ? 'selected' : '') + '>All businesses</option></select><div class="chips">' +
      Object.keys(cnt).map(function (k) { return '<span class="chip"><i style="background:' + STATUS[k].c + '"></i>' + (k === 'waiting' ? 'Approval' : STATUS[k].t) + ' <b>' + cnt[k] + '</b></span>'; }).join('') +
      '<span class="chip goal" style="--c:' + b.color + '">Goal <b>' + done + '/' + goal + '</b><span class="bar"><span style="width:' + Math.min(100, done / goal * 100) + '%"></span></span></span></div></div><div class="weekgrid"><section class="days">';
    days.forEach(function (d) {
      var list = placed.filter(function (p) { return sameDay(new Date(p.when), d); }).sort(function (x, y) { return new Date(x.when) - new Date(y.when); });
      h += '<div class="day ' + (list.length ? '' : 'quiet') + ' ' + (sameDay(d, today) ? 'today' : '') + '"><div class="dh"><b>' + fmtDay(d) + '</b> ' + fmtDate(d) + '</div><div class="dposts">' +
        (list.length ? list.map(function (p) { return cardHTML(p); }).join('') : '<span class="none">Nothing planned</span><button class="link addday" data-act="newpost" data-day="' + d.toISOString() + '">+ Plan a post</button>') + '</div></div>';
    });
    h += '</section><section class="waiting"><h3>Waiting <span class="n">' + waiting.length + '</span></h3><div class="sub">Drafts and posts that need your approval. Nothing is sent before you approve.</div><div class="list">' +
      (waiting.length ? waiting.sort(function (x, y) { return (y.updated || 0) - (x.updated || 0); }).map(function (p) { return cardHTML(p, true); }).join('') : '<div class="empty">Nothing waiting. Click New post to write one.</div>') + '</div></section></div></div>';
    return h;
  }

  /* results */
  function resultsHTML() {
    var b = biz(); var posts = S.posts.filter(function (p) { return (p.status === 'sent' || p.status === 'scheduled') && (ui.scope === 'all' || postBizIds(p).indexOf(b.id) >= 0); }).sort(function (x, y) { return new Date(y.when) - new Date(x.when); });
    var h = '<div class="wrap"><div class="weekbar"><h2>Results</h2><select class="in scope" data-act="scope"><option value="biz" ' + (ui.scope === 'biz' ? 'selected' : '') + '>' + esc(b.name) + ' only</option><option value="all" ' + (ui.scope === 'all' ? 'selected' : '') + '>All businesses</option></select>' +
      '<div class="chips"><span class="chip">Site visits from posts <b id="visits">…</b></span><button class="ghost sm" data-act="refreshall">Refresh numbers</button></div></div>';
    if (!posts.length) return h + '<div class="box"><div class="empty">No sent posts yet. Once a post goes out, its likes, comments, views and link clicks show here and in the CRM.</div></div></div>';
    h += '<div class="box"><table class="rt"><thead><tr><th>Post</th><th>Where</th><th class="r">Views</th><th class="r">Likes</th><th class="r">Comments</th><th class="r">Link clicks</th><th></th></tr></thead><tbody>';
    var rank = posts.slice().sort(function (x, y) { return (y.clicks || 0) - (x.clicks || 0); });
    posts.forEach(function (p) {
      var tot = { views: 0, likes: 0, comments: 0 }; Object.keys(p.stats || {}).forEach(function (k) { var s = p.stats[k]; tot.views += s.views || 0; tot.likes += s.likes || 0; tot.comments += s.comments || 0; });
      var where = p.targets.map(function (id) { var f = findAcc(id), r = (p.results || {})[id] || {}; if (!f.a) return ''; return r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener" title="' + esc(f.a.page) + '">' + icon(f.a.net, 'sm') + '</a>' : icon(f.a.net, 'sm'); }).join('');
      var top = rank[0] === p && p.clicks ? ' <span class="pill" style="--pc:var(--st-sent);margin-left:6px">Top</span>' : '';
      h += '<tr style="--c:' + postColor(p) + '"><td><span class="rdot"></span>' + esc(((p.perAccount ? '' : p.text) || Object.values(p.texts || {})[0] || '').slice(0, 70)) + top + '<br><small>' + fmtDay(new Date(p.when)) + ' ' + fmtDate(new Date(p.when)) + ' ' + fmtTime(new Date(p.when)) + '</small></td><td class="nets">' + where + '</td><td class="r">' + (tot.views || '—') + '</td><td class="r">' + (tot.likes || '—') + '</td><td class="r">' + (tot.comments || '—') + '</td><td class="r"><b>' + (p.clicks || 0) + '</b></td><td><button class="ghost sm" data-act="open" data-id="' + p.id + '">Open</button></td></tr>';
    });
    h += '</tbody></table></div><p class="hint">Link clicks come from the counted link (maxmaserati.com/go.html). Likes, comments and views come from each network\'s own API.</p></div>';
    setTimeout(function () { counter('v-' + b.id).then(function (v) { var el = $('#visits'); if (el) el.textContent = v; }); }, 0);
    return h;
  }

  /* composer */
  function newDraft(dayIso) {
    var b = biz(), when = dayIso ? new Date(dayIso) : null; if (when) when.setHours(9, 30, 0, 0);
    return { id: null, biz: b.id, targets: connected(b).map(function (a) { return a.id; }), text: '', texts: {}, perAccount: false, link: b.website || '', media: '', tags: (b.tags || []).slice(), types: {}, whenMode: when ? 'later' : 'now', when: when ? toLocalInput(when) : '', status: 'draft', ai: false };
  }
  function composerHTML() {
    var d = ui.draft, b = bizById(d.biz) || biz(), color = b.color;
    var any = S.businesses.some(function (x) { return connected(x).length; });
    var to = '<div class="to"><div class="lab">Post to</div>' + (any ? '' : '<div class="empty">No page is connected yet. Click a network on the left under a business and sign in, then come back.</div>');
    S.businesses.forEach(function (x) {
      var c = connected(x); if (!c.length) return;
      to += '<div class="tgroup" style="--c:' + x.color + '"><span class="gn"><i></i>' + esc(x.name) + '</span>' + c.map(function (a) { return '<button class="tchip ' + (d.targets.indexOf(a.id) >= 0 ? 'on' : '') + '" data-act="tgl" data-id="' + a.id + '" title="' + (isDirect(a) ? 'Posts directly' : 'Copy and open') + '">' + icon(a.net, 'sm') + esc(a.page) + (isDirect(a) ? '' : ' <span class="hand">✋</span>') + '</button>'; }).join('') + '</div>';
    });
    to += '</div>';
    var tg = d.targets.map(findAcc).filter(function (x) { return x.a; });
    if (d.perAccount && tg.length && d.targets.indexOf(ui.tab) < 0) ui.tab = d.targets[0];
    var tabs = d.perAccount && tg.length ? '<div class="tabs">' + tg.map(function (x) { return '<button class="tab ' + (ui.tab === x.a.id ? 'on' : '') + '" data-act="tab" data-id="' + x.a.id + '">' + icon(x.a.net, 'sm') + esc(x.a.page) + '</button>'; }).join('') + '</div>' : '';
    var val = d.perAccount ? (d.texts[ui.tab] == null ? d.text : d.texts[ui.tab]) : d.text;
    var nets = []; tg.forEach(function (x) { if (nets.indexOf(x.a.net) < 0) nets.push(x.a.net); });
    var prev = (d.perAccount && ui.tab) ? findAcc(ui.tab) : tg[0];
    var st = STATUS[d.ai && d.status === 'draft' ? 'waiting' : d.status] || STATUS.draft;
    var mediaNeed = nets.filter(function (n) { return NETS[n] && (NETS[n].needsMedia || NETS[n].needsFile); }).map(function (n) { return NETS[n].name; });
    var file = d.id && FILES[d.id] || FILES._draft;
    return '<div class="composer" style="--c:' + color + '"><div class="ctop"><button class="ghost sm" data-act="close">← Back</button><h2>' + (d.id ? 'Edit post' : 'New post') + '</h2><span class="pill" style="--pc:' + st.c + ';margin-left:0">' + st.t + '</span></div>' +
      '<div class="cbody"><div class="write">' + to + tabs + '<textarea id="txt" class="big" placeholder="What do you want to say?">' + esc(val) + '</textarea><div class="wsep"></div>' +
      '<div class="tools"><button class="ghost sm" data-act="ai">✦ AI draft</button><label class="switch small"><input type="checkbox" id="perAcc" ' + (d.perAccount ? 'checked' : '') + '><span class="tr"></span><span>Different text for each page</span></label><div class="counts" id="counts"></div></div><div class="tags" id="tags"></div>' +
      (d.results ? '<div class="secttl">Where it went</div>' + d.targets.map(function (id) { var f = findAcc(id), r = d.results[id] || {}; if (!f.a) return ''; return '<div class="prow">' + icon(f.a.net, 'sm') + '<div class="nm"><b>' + esc(f.a.page) + '</b><small>' + esc(r.state === 'error' ? r.err : r.state === 'manual' ? 'Send by hand' : r.state === 'pending' ? 'Goes out at the set time (keep a desk tab open)' : r.state || '') + '</small></div>' + (r.url ? '<a class="ghost sm" href="' + esc(r.url) + '" target="_blank" rel="noopener">Open ↗</a>' : '') + '</div>'; }).join('') : '') +
      '</div><aside class="opts">' +
      '<div class="opt"><h4>When</h4><div class="radio"><button class="' + (d.whenMode === 'now' ? 'on' : '') + '" data-act="when" data-v="now">Post now</button><button class="' + (d.whenMode === 'later' ? 'on' : '') + '" data-act="when" data-v="later">Schedule</button></div>' + (d.whenMode === 'later' ? '<input type="datetime-local" class="in" id="whenIn" style="margin-top:8px" value="' + esc(d.when) + '">' : '') + '</div>' +
      '<div class="opt"><h4>Photo or video</h4><label class="drop" id="dropZone"><input type="file" id="fileIn" accept="image/*,video/*" hidden><span id="fileName">' + (file ? esc(file.name) + ' · ' + Math.round(file.size / 1048576 * 10) / 10 + ' MB' : 'Drop a file or click') + '</span></label>' +
      '<input class="in" id="mediaIn" style="margin-top:8px" placeholder="…or a public link (https://…jpg / .mp4)" value="' + esc(d.media) + '">' + (mediaNeed.length ? '<div class="mini" style="margin-top:6px">' + mediaNeed.map(function (n) { return n === 'Instagram' ? 'Instagram needs a public photo or video link.' : 'YouTube needs a video file.'; }).join(' ') + '</div>' : '') + '</div>' +
      '<div class="opt"><h4>Type of post</h4>' + (nets.length ? nets.map(function (n) { return '<div class="trow">' + icon(n, 'sm') + '<span class="tn">' + esc(netOf(n).name) + '</span><select class="in" data-type="' + n + '">' + netOf(n).types.map(function (t) { return '<option ' + (d.types[n] === t ? 'selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>'; }).join('') : '<div class="mini">Pick at least one page.</div>') + '</div>' +
      '<div class="opt"><h4>Link</h4><input class="in" id="linkIn" placeholder="https://" value="' + esc(d.link) + '"><div class="mini" id="linkOut" style="margin-top:6px"></div></div>' +
      '<div class="opt"><h4>Preview</h4><div class="preview">' + (prev ? '<div class="ph">' + (prev.a.avatar ? '<img class="av sm" src="' + esc(prev.a.avatar) + '" alt="">' : icon(prev.a.net, 'sm')) + '<div>' + esc(prev.a.page) + '<small>' + esc(netOf(prev.a.net).name) + ' · ' + esc(prev.b.name) + '</small></div></div><p id="prevTxt"></p>' : '<div class="mini">No page picked.</div>') + '</div></div>' +
      '</aside></div><div class="cfoot"><span class="note">Nothing goes out until you approve. ✋ = Copy and open.</span>' + (d.id ? '<button class="ghost danger" data-act="delpost">Delete</button>' : '') +
      '<button class="ghost" data-act="savedraft">Save draft</button><button class="primary" id="goBtn" data-act="approve" style="' + btnStyle(color) + '">' + (d.whenMode === 'later' ? 'Approve and schedule' : 'Approve and post now') + '</button></div></div>';
  }
  function bindComposer() {
    var d = ui.draft, txt = $('#txt'); txt.focus(); txt.setSelectionRange(txt.value.length, txt.value.length);
    txt.addEventListener('input', function () { if (d.perAccount && ui.tab) d.texts[ui.tab] = txt.value; else d.text = txt.value; liveUpdate(); });
    $('#perAcc').addEventListener('change', function (e) { d.perAccount = e.target.checked; if (d.perAccount) { d.targets.forEach(function (id) { if (d.texts[id] == null) d.texts[id] = d.text; }); ui.tab = d.targets[0]; } renderMain(); });
    $('#linkIn').addEventListener('input', function (e) { d.link = e.target.value.trim(); liveUpdate(); });
    $('#mediaIn').addEventListener('input', function (e) { d.media = e.target.value.trim(); });
    var w = $('#whenIn'); if (w) w.addEventListener('change', function (e) { d.when = e.target.value; });
    $$('[data-type]').forEach(function (s) { d.types[s.dataset.type] = s.value; s.addEventListener('change', function () { d.types[s.dataset.type] = s.value; }); });
    var fi = $('#fileIn'), dz = $('#dropZone');
    function take(f) { if (!f) return; FILES[d.id || '_draft'] = f; $('#fileName').textContent = f.name + ' · ' + Math.round(f.size / 1048576 * 10) / 10 + ' MB'; }
    fi.addEventListener('change', function () { take(fi.files[0]); });
    dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', function () { dz.classList.remove('over'); });
    dz.addEventListener('drop', function (e) { e.preventDefault(); dz.classList.remove('over'); take(e.dataTransfer.files[0]); });
    renderTags(); liveUpdate();
  }
  function renderTags() {
    var d = ui.draft;
    $('#tags').innerHTML = d.tags.map(function (t, i) { return '<span class="tag">#' + esc(t) + '<button data-act="rmtag" data-i="' + i + '" aria-label="Remove">×</button></span>'; }).join('') + '<input class="tagin" id="tagIn" placeholder="+ tag"><span class="mini">From the business. Each network gets only what it handles well.</span>';
    $('#tagIn').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); var v = e.target.value.replace(/[#,\s]/g, ''); if (v && d.tags.indexOf(v) < 0) { d.tags.push(v); renderTags(); liveUpdate(); $('#tagIn').focus(); } } });
  }
  function liveUpdate() {
    var d = ui.draft, tg = d.targets.map(findAcc).filter(function (x) { return x.a; }), byNet = {};
    tg.forEach(function (x) { var len = finalText(d, x.a.id).length; byNet[x.a.net] = Math.max(byNet[x.a.net] || 0, len); });
    $('#counts').innerHTML = Object.keys(byNet).map(function (n) { var lim = netOf(n).limit; return '<span class="' + (byNet[n] > lim ? 'over' : '') + '">' + esc(netOf(n).name) + ' ' + byNet[n] + '/' + lim + '</span>'; }).join('');
    var first = tg[0]; $('#linkOut').textContent = d.link && first ? 'Counted link: ' + countedLink(d.link, first.b, first.a.net, d.id || 'new') : '';
    var pv = (d.perAccount && ui.tab) ? ui.tab : first && first.a.id, pt = $('#prevTxt'); if (pt && pv) pt.textContent = finalText(d, pv);
  }
  function commitDraft(status) {
    var d = ui.draft, old = d.id && S.posts.find(function (x) { return x.id === d.id; });
    var p = { id: d.id || uid(), biz: d.biz, targets: d.targets.slice(), text: d.text, texts: Object.assign({}, d.texts), perAccount: d.perAccount, link: d.link, media: d.media, tags: d.tags.slice(), types: Object.assign({}, d.types),
      when: d.whenMode === 'later' && d.when ? new Date(d.when).toISOString() : null, status: status, ai: d.ai, updated: Date.now(), results: old && old.results || null, sentTo: old && old.sentTo || [], clicks: old && old.clicks || 0, stats: old && old.stats || {} };
    if (FILES._draft) { FILES[p.id] = FILES._draft; delete FILES._draft; }
    var i = S.posts.findIndex(function (x) { return x.id === p.id; }); if (i >= 0) S.posts[i] = p; else S.posts.push(p);
    d.id = p.id; save(); return p;
  }
  function approve() {
    var d = ui.draft;
    if (!d.targets.length) return toast('Pick at least one page.');
    var empty = d.targets.find(function (id) { return !(d.perAccount ? (d.texts[id] || '') : d.text).trim(); }); if (empty) return toast('The text is empty for ' + findAcc(empty).a.page + '.');
    var over = d.targets.find(function (id) { return finalText(d, id).length > netOf(findAcc(id).a.net).limit; }); if (over) { var o = findAcc(over).a; return toast('Too long for ' + netOf(o.net).name + ' (' + o.page + ').'); }
    var hasFile = !!(FILES[d.id] || FILES._draft), kindUrl = (d.media || '').trim();
    var bad = d.targets.map(findAcc).find(function (x) { return isDirect(x.a) && ((x.a.net === 'instagram' && !kindUrl) || (x.a.net === 'youtube' && !hasFile)); });
    if (bad) return toast(bad.a.net === 'instagram' ? 'Instagram needs a photo or video link.' : 'YouTube needs a video file.');
    var later = d.whenMode === 'later';
    if (later) { if (!d.when) return toast('Pick a day and time.'); if (new Date(d.when) <= new Date()) return toast('That time has passed. Pick a time in the future.'); }
    var p = commitDraft('scheduled'); p.results = null;
    var btn = $('#goBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
    runPost(p, later).then(function () {
      var r = p.results, ids = Object.keys(r);
      var sent = ids.filter(function (k) { return r[k].state === 'sent'; }).length, sch = ids.filter(function (k) { return r[k].state === 'scheduled' || r[k].state === 'pending'; }).length;
      var man = ids.filter(function (k) { return r[k].state === 'manual'; }), err = ids.filter(function (k) { return r[k].state === 'error'; });
      var msg = []; if (sent) msg.push(sent + ' posted'); if (sch) msg.push(sch + ' scheduled'); if (err.length) msg.push(err.length + ' failed: ' + r[err[0]].err); if (man.length) msg.push(man.length + ' to send by hand');
      toast(msg.join(' · ') || 'Approved.');
      ui.view = 'week'; ui.draft = null; render();
      if (man.length && !later) openSend(p.id);
    });
  }

  function openSend(id) {
    var p = S.posts.find(function (x) { return x.id === id; }); if (!p) return; p.sentTo = p.sentTo || [];
    var rows = p.targets.map(function (tid) {
      var f = findAcc(tid); if (!f.a) return ''; var r = (p.results || {})[tid] || {};
      if (r.state === 'sent' || r.state === 'scheduled') return '<div class="prow">' + icon(f.a.net) + '<div class="nm"><b>' + esc(f.a.page) + '</b><small>' + (r.state === 'sent' ? 'Posted directly' : 'Scheduled on ' + esc(netOf(f.a.net).name)) + '</small></div>' + (r.url ? '<a class="ghost sm" href="' + esc(r.url) + '" target="_blank" rel="noopener">Open ↗</a>' : '') + '</div>';
      var done = p.sentTo.indexOf(tid) >= 0;
      return '<div class="prow">' + icon(f.a.net) + '<div class="nm"><b>' + esc(f.a.page) + '</b><small>' + esc(netOf(f.a.net).name) + ' · ' + esc(f.b.name) + ' · ' + esc((p.types || {})[f.a.net] || netOf(f.a.net).types[0]) + (r.state === 'error' ? ' · ' + esc(r.err) : '') + '</small></div>' +
        '<button class="ghost sm" data-act="copyopen" data-p="' + p.id + '" data-t="' + tid + '">Copy and open</button><label class="switch small"><input type="checkbox" data-sent="' + tid + '" ' + (done ? 'checked' : '') + '><span class="tr"></span><span>Sent</span></label></div>';
    }).join('');
    modal('<div class="mhd"><h3>Send this post</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><p class="hint" style="margin:0 0 10px">For pages marked ✋ the text is copied for you and the real network opens in a new tab. Paste, post, then tick Sent.</p>' + rows + '</div><div class="mft"><button class="primary" data-act="senddone" data-p="' + p.id + '">Done</button></div>', true);
    $$('[data-sent]').forEach(function (c) { c.addEventListener('change', function () { var t = c.dataset.sent; p.sentTo = p.sentTo.filter(function (x) { return x !== t; }); if (c.checked) p.sentTo.push(t); save(); }); });
  }

  /* account */
  function accountHTML() {
    var f = findAcc(ui.acc), a = f.a, b = f.b; if (!a) { ui.view = 'week'; return weekHTML(); }
    var n = netOf(a.net), direct = n.direct;
    var h = '<div class="wrap" style="--c:' + b.color + '"><div class="acchead">' + (a.avatar ? '<img class="av lg" src="' + esc(a.avatar) + '" alt="">' : icon(a.net, 'lg')) + '<div><h2>' + esc(n.name) + '</h2><div class="sub">' + (a.page ? esc(a.page) : 'Not connected') + ' &nbsp;<span class="bchip"><i></i>' + esc(b.name) + '</span>' + (a.page ? (isDirect(a) && !a.expired ? ' <span class="bchip ok">Posts directly</span>' : ' <span class="bchip">Copy and open</span>') : '') + '</div></div></div>';
    if (!a.page || a.expired) {
      var others = []; S.businesses.forEach(function (x) { if (x.id === b.id) return; var y = x.accounts.find(function (z) { return z.net === a.net && z.login; }); if (y) others.push({ x: x, login: y.login }); });
      var big = direct === 'meta' || direct === 'google';
      var label = direct === 'meta' ? 'Continue with Facebook' : direct === 'google' ? 'Continue with Google' : 'Continue with ' + n.name;
      var what = direct === 'meta' ? 'Sign in with Facebook. Your Facebook Pages and the Instagram accounts linked to them appear, and you choose which business each one belongs to.'
        : direct === 'google' ? 'Sign in with Google, then pick the YouTube channel for ' + esc(b.name) + '.'
        : 'One click. ' + esc(n.name) + ' opens so you are signed in, and this page is ready. Posts use Copy and open: the text is copied and ' + esc(n.name) + ' opens ready to paste.';
      h += '<div class="connect">' + icon(a.net, 'lg') + '<h3>' + (a.expired ? 'Sign in again to ' + esc(n.name) : 'Connect ' + esc(n.name) + ' for ' + esc(b.name)) + '</h3><p>' + what + '</p>' +
        '<button class="netbtn" data-act="' + (big ? 'connect' : 'quick') + '" data-fresh="0" style="' + btnStyle(n.color) + '">' + label + '</button><div class="alts">' +
        (big ? '<button class="link" data-act="connect" data-fresh="1">Use a different ' + (direct === 'meta' ? 'Facebook' : 'Google') + ' account</button>' : '') +
        (direct && !big ? '<button class="link" data-act="connect" data-fresh="0">Or post straight from the desk (one-time ' + (direct === 'bsky' ? 'app password' : direct === 'telegram' ? 'bot' : 'webhook') + ')</button>' : '') +
        others.map(function (o) { return '<span class="mini">' + esc(n.name) + ' is also signed in for ' + esc(o.x.name) + ' as ' + esc(o.login.name) + '. Pick "Continue" to choose a page from that login on purpose.</span>'; }).join('') + '</div></div>';
      return h + '</div>';
    }
    var posts = S.posts.filter(function (p) { return p.targets.indexOf(a.id) >= 0; }).sort(function (x, y) { return (y.updated || 0) - (x.updated || 0); }).slice(0, 5);
    var canInbox = isDirect(a) && (a.net === 'facebook' || a.net === 'instagram' || a.net === 'youtube');
    h += '<div class="grid2"><div class="box"><h3>Login</h3><div class="sub">' + (a.manual ? 'Ready. Posts use Copy and open: the text is copied and ' + esc(n.name) + ' opens ready to paste.' : 'Signed in as ' + esc((a.login && a.login.name) || a.page) + '. This login belongs to ' + esc(b.name) + ' only.') + '</div><div class="row">' +
      (a.manual && direct ? '<button class="ghost" data-act="connect" data-fresh="0">Post straight from the desk</button>' : direct ? '<button class="ghost" data-act="connect" data-fresh="1">Switch account</button>' + (direct === 'meta' || direct === 'google' ? '<button class="ghost" data-act="connect" data-fresh="0">Add another page</button>' : '') : '') +
      (a.manual ? '<button class="ghost" data-act="rename">Rename</button>' : '') + '<button class="ghost danger" data-act="disconnect">Disconnect</button></div></div>' +
      '<div class="box"><h3>Open on ' + esc(n.name) + '</h3><div class="sub">Opens the real site in a new tab.</div><div class="row"><a class="ghost" href="' + esc(a.url || n.home) + '" target="_blank" rel="noopener">Open page ↗</a><a class="ghost" href="' + esc(n.inbox) + '" target="_blank" rel="noopener">Open comments ↗</a></div></div>' +
      '<div class="box"><h3>Numbers</h3><div class="sub">' + (isDirect(a) ? 'Live from ' + esc(n.name) + '.' : 'Link clicks from your counted links.') + '</div><div class="stats" id="stats"><div class="stat"><small>Loading</small><b>…</b></div></div></div>' +
      (canInbox ? '<div class="box wide"><h3>Comments</h3><div class="sub">Newest first. Reply here — it posts on ' + esc(n.name) + ' as ' + esc(a.page) + '.</div><div id="inbox"><div class="empty">Loading comments…</div></div></div>' +
        '<div class="box"><h3>Automatic reply</h3><div class="sub">Written once. Each new comment gets it one time, while a desk tab is open.</div><div class="togrow"><label class="switch"><input type="checkbox" id="autoOn" ' + (a.auto.on ? 'checked' : '') + '><span class="tr"></span><span>Reply to new comments</span></label></div><textarea class="in" id="autoTxt" rows="3" placeholder="Thanks! Full details here: ' + esc(b.website) + '">' + esc(a.auto.text) + '</textarea><div class="row" style="margin-top:10px"><button class="primary" data-act="saveauto" style="' + btnStyle(b.color) + '">Save reply</button></div></div>' : '') +
      '<div class="box"><h3>Types you can post</h3><div class="sub">What ' + esc(n.name) + ' allows.</div><div class="row">' + n.types.map(function (t) { return '<span class="chip">' + t + '</span>'; }).join('') + '</div></div>' +
      '<div class="box"><h3>Posts to this page</h3><div class="sub">' + (posts.length ? 'Newest first.' : 'None yet.') + '</div><div class="plist">' + posts.map(function (p) { return cardHTML(p, true); }).join('') + '</div><div class="row" style="margin-top:10px"><button class="primary" data-act="newpost" data-only="' + a.id + '" style="' + btnStyle(b.color) + '">Write for this page</button></div></div></div></div>';
    return h;
  }
  function loadAccountLive() {
    var f = findAcc(ui.acc), a = f.a; if (!a || !a.page || a.expired) return;
    var put = function (pairs) { var el = $('#stats'); if (!el) return; el.innerHTML = pairs.map(function (p) { return '<div class="stat"><small>' + p[0] + '</small><b>' + (p[1] == null ? '—' : Number(p[1]).toLocaleString('en-GB')) + '</b></div>'; }).join(''); };
    var clicks = counter('c-' + f.b.id), visits = counter('v-' + f.b.id), tok = K[a.id] && K[a.id].token, live;
    if (isDirect(a) && a.net === 'facebook') live = graph('/' + a.pageId, tok, { fields: 'followers_count,fan_count' }).then(function (j) { return [['Followers', j.followers_count], ['Page likes', j.fan_count]]; });
    else if (isDirect(a) && a.net === 'instagram') live = graph('/' + a.pageId, tok, { fields: 'followers_count,media_count' }).then(function (j) { return [['Followers', j.followers_count], ['Posts', j.media_count]]; });
    else if (isDirect(a) && a.net === 'youtube') live = gapi('https://www.googleapis.com/youtube/v3/channels?part=statistics&id=' + a.pageId, tok).then(function (j) { var s = (j.items && j.items[0] && j.items[0].statistics) || {}; return [['Subscribers', s.subscriberCount], ['Views', s.viewCount]]; });
    else if (isDirect(a) && a.net === 'bluesky') live = fetch('https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=' + E(K[a.id].did)).then(function (r) { return r.json(); }).then(function (j) { return [['Followers', j.followersCount], ['Posts', j.postsCount]]; });
    else live = Promise.resolve([]);
    Promise.all([live.catch(function (e) { if (e.code === 190) { needLogin(a.id); } return []; }), clicks, visits]).then(function (r) { put(r[0].concat([['Link clicks', r[1]], ['Site visits', r[2]]])); });
    if ($('#inbox')) loadComments(a.id).then(function (list) {
      var el = $('#inbox'); if (!el) return;
      el.innerHTML = list.length ? list.sort(function (x, y) { return new Date(y.at) - new Date(x.at); }).slice(0, 20).map(function (c) {
        return '<div class="cmt"><div class="ch"><b>' + esc(c.who) + '</b><small>' + ago(c.at) + (c.post ? ' · on "' + esc(c.post) + '"' : '') + '</small>' + (c.link ? '<a class="link" href="' + esc(c.link) + '" target="_blank" rel="noopener">Open ↗</a>' : '') + '</div><p>' + esc(c.text) + '</p>' +
          (S.replied.indexOf(c.id) >= 0 ? '<span class="mini">Replied</span>' : '<div class="rrow"><input class="in" placeholder="Write a reply" data-rin="' + esc(c.id) + '"><button class="ghost sm" data-act="reply" data-c="' + esc(c.id) + '">Reply</button></div>') + '</div>';
      }).join('') : '<div class="empty">No comments yet.</div>';
    }).catch(function (e) { var el = $('#inbox'); if (el) el.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; if (e.code === 190) needLogin(a.id); });
  }

  /* connect */
  function connectNet(fresh) {
    var f = findAcc(ui.acc), a = f.a, b = f.b, n = netOf(a.net);
    ui.pending = { accId: a.id, net: a.net, biz: b.id };
    if (n.direct === 'meta') return popup('https://www.facebook.com/v21.0/dialog/oauth?client_id=' + FB_APP + '&redirect_uri=' + E(REDIRECT) + '&response_type=token&display=popup&state=meta:' + uid() + '&scope=' + META_SCOPES + (fresh ? '&auth_type=reauthenticate' : ''));
    if (n.direct === 'google') {
      if (!S.gclient) S.gclient = G_CLIENT;
      if (!S.gclient) return modal('<div class="mhd">' + icon('youtube') + '<h3>One-time YouTube setup</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><p style="margin-top:0">YouTube sign-in needs the MMM SOCIAL+ Google client ID once. After that, connecting is one click for every channel.</p><div class="field"><label>Google client ID</label><input class="in" id="gcl" placeholder="123…apps.googleusercontent.com"></div><p class="hint">Google Cloud → APIs &amp; Services → Credentials → OAuth client (Web). Allowed redirect: ' + REDIRECT + '. Turn on YouTube Data API v3.</p></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="savegcl">Save and continue</button></div>');
      return popup('https://accounts.google.com/o/oauth2/v2/auth?client_id=' + E(S.gclient) + '&redirect_uri=' + E(REDIRECT) + '&response_type=token&include_granted_scopes=true&state=google:' + uid() + '&scope=' + E(YT_SCOPES) + (fresh ? '&prompt=select_account%20consent' : ''));
    }
    if (n.direct === 'bsky') return modal('<div class="mhd">' + icon('bluesky') + '<h3>Sign in to Bluesky</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Handle</label><input class="in" id="bsH" placeholder="maxmaserati.bsky.social"></div><div class="field"><label>App password</label><input class="in" id="bsP" type="password" autocomplete="off" placeholder="xxxx-xxxx-xxxx-xxxx"></div><p class="hint">Bluesky → Settings → Privacy and security → App passwords → Add. It stays in this browser only.</p></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="bskygo">Sign in</button></div>');
    if (n.direct === 'telegram') return modal('<div class="mhd">' + icon('telegram') + '<h3>Connect a Telegram channel</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Bot token</label><input class="in" id="tgT" type="password" autocomplete="off" placeholder="from @BotFather"></div><div class="field"><label>Channel</label><input class="in" id="tgC" placeholder="@ayitip2p"></div><p class="hint">Make the bot an admin of the channel. The token stays in this browser only.</p></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="tggo">Connect</button></div>');
    if (n.direct === 'discord') return modal('<div class="mhd">' + icon('discord') + '<h3>Connect a Discord channel</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Channel webhook link</label><input class="in" id="dcW" placeholder="https://discord.com/api/webhooks/…"></div><p class="hint">Channel → Edit → Integrations → Webhooks → New → Copy link. It stays in this browser only.</p></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="dcgo">Connect</button></div>');
    manualPage();
  }
  function popup(url) {
    var w = global.open(url, 'mmm_social_signin', 'width=560,height=760');
    if (!w) { sessionStorage.setItem('mmm.oauth.pending', JSON.stringify(ui.pending)); location.href = url; }
  }
  global.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.source !== 'mmm-oauth') return;
    onToken(e.data);
  });
  function onToken(d) {
    if (d.error) return modal('<div class="mhd"><h3>Sign-in stopped</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><p style="margin-top:0">' + esc(d.error) + '</p><p class="hint">Nothing was changed. Try again, or use a different account.</p></div><div class="mft"><button class="primary" data-act="connect" data-fresh="1">Try again</button></div>');
    if (!d.token) return;
    var exp = Date.now() + (d.expires ? d.expires * 1000 : 3600e3);
    if (d.network === 'meta') {
      Promise.all([graph('/me', d.token, { fields: 'id,name' }), graph('/me/accounts', d.token, { fields: 'id,name,access_token,link,picture{url},instagram_business_account{id,username,profile_picture_url}', limit: '100' })])
        .then(function (r) {
          var login = { id: r[0].id, name: r[0].name }, pages = [];
          (r[1].data || []).forEach(function (pg) {
            pages.push({ net: 'facebook', id: pg.id, name: pg.name, url: pg.link || 'https://www.facebook.com/' + pg.id, avatar: pg.picture && pg.picture.data && pg.picture.data.url, token: pg.access_token });
            var ig = pg.instagram_business_account; if (ig) pages.push({ net: 'instagram', id: ig.id, name: '@' + ig.username, handle: ig.username, url: 'https://www.instagram.com/' + ig.username, avatar: ig.profile_picture_url, token: pg.access_token });
          });
          pickPages(login, pages, exp);
        }).catch(function (e) { onToken({ error: e.message }); });
    }
    if (d.network === 'google') {
      Promise.all([gapi('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', d.token), fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + d.token } }).then(function (r) { return r.json(); }).catch(function () { return {}; })])
        .then(function (r) {
          var login = { id: r[1].sub || 'google', name: r[1].name || r[1].email || 'Google account' };
          pickPages(login, (r[0].items || []).map(function (c) { return { net: 'youtube', id: c.id, name: c.snippet.title, url: 'https://www.youtube.com/channel/' + c.id, avatar: c.snippet.thumbnails && c.snippet.thumbnails.default && c.snippet.thumbnails.default.url, token: d.token }; }), exp);
        }).catch(function (e) { onToken({ error: e.message }); });
    }
  }
  function pickPages(login, pages, exp) {
    var here = (ui.pending && ui.pending.biz) || ui.biz, want = ui.pending && ui.pending.net;
    if (!pages.length) return modal('<div class="mhd"><h3>No pages on this login</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><p style="margin-top:0">' + esc(login.name) + ' has no page or channel we can post to. When Facebook asks, tick every Page you want, or try a different account.</p></div><div class="mft"><button class="primary" data-act="connect" data-fresh="1">Use a different account</button></div>');
    ui.picked = { login: login, pages: pages, exp: exp };
    var firstWanted = pages.findIndex(function (p) { return p.net === want; });
    var already = function (p) { var hit = null; S.businesses.forEach(function (x) { x.accounts.forEach(function (a) { if (a.net === p.net && a.pageId === p.id) hit = x; }); }); return hit; };
    var opts = function (sel) { return '<option value="">Skip</option>' + S.businesses.map(function (x) { return '<option value="' + x.id + '" ' + (x.id === sel ? 'selected' : '') + '>' + esc(x.name) + '</option>'; }).join(''); };
    modal('<div class="mhd"><h3>Pages on ' + esc(login.name) + '</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><p class="hint" style="margin:0 0 8px">Choose which business each page belongs to. One login can feed many businesses.</p>' +
      pages.map(function (p, i) { var on = already(p); var sel = on ? on.id : (i === firstWanted ? here : ''); return '<div class="prow">' + (p.avatar ? '<img class="av" src="' + esc(p.avatar) + '" alt="">' : icon(p.net)) + '<div class="nm"><b>' + esc(p.name) + '</b><small>' + icon(p.net, 'xs') + ' ' + esc(netOf(p.net).name) + (on ? ' · now on ' + esc(on.name) : '') + '</small></div><select class="in" data-pg="' + i + '">' + opts(sel) + '</select></div>'; }).join('') +
      '</div><div class="mft"><button class="ghost" data-act="connect" data-fresh="1">Use a different account</button><button class="primary" data-act="assign">Save</button></div>', true);
  }
  function assignPages() {
    var d = ui.picked, n = 0;
    $$('[data-pg]').forEach(function (s) {
      var p = d.pages[+s.dataset.pg];
      S.businesses.forEach(function (x) { x.accounts.forEach(function (a) { if (a.net === p.net && a.pageId === p.id && x.id !== s.value) { Object.assign(a, { page: '', pageId: '', url: '', avatar: '', login: null, expired: false }); delete K[a.id]; } }); });
      if (!s.value) return;
      var b = bizById(s.value), a = b.accounts.find(function (x) { return x.net === p.net && x.pageId === p.id; });
      if (!a && ui.pending && ui.pending.biz === b.id) { var pa = findAcc(ui.pending.accId).a; if (pa && pa.net === p.net && (!pa.page || pa.expired || pa.manual)) a = pa; }
      if (!a) a = b.accounts.find(function (x) { return x.net === p.net && (!x.page || x.manual); });
      if (!a) { a = slot(p.net); b.accounts.push(a); }
      Object.assign(a, { page: p.name, pageId: p.id, url: p.url || '', avatar: p.avatar || '', handle: p.handle || '', login: d.login, manual: false, expired: false });
      K[a.id] = { token: p.token, exp: d.exp }; n++;
    });
    saveKeys(); save(); closeModal(); toast(n ? n + ' page' + (n > 1 ? 's' : '') + ' connected.' : 'Nothing was connected.'); render();
  }
  function manualPage() {
    var a = findAcc(ui.acc).a, n = netOf(a.net);
    modal('<div class="mhd">' + icon(a.net) + '<h3>Add the ' + esc(n.name) + ' page</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Page name</label><input class="in" id="mpName" placeholder="e.g. @tablefifty"></div><div class="field"><label>Page address</label><input class="in" id="mpUrl" placeholder="https://"></div><p class="hint">Posts here use Copy and open: the text is copied and ' + esc(n.name) + ' opens ready to paste.</p></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="savemanual">Add page</button></div>');
    setTimeout(function () { var x = $('#mpName'); if (x) x.focus(); }, 30);
  }

  /* ads */
  function adsHTML() {
    var b = biz(), ads = S.adsList.filter(function (x) { return x.biz === b.id; }), payer = S.payers.find(function (p) { return p.id === b.payer; }), today = toLocalInput(new Date()).slice(0, 10);
    var h = '<div class="wrap"><div class="grid2 adsgrid"><div class="box adsband"><h3>New ad for ' + esc(b.name) + '</h3><div class="sub">Paid ads are separate from organic posts. The network charges the budget only after you launch it there.</div><div class="form2">' +
      '<div class="field"><label>Ad name</label><input class="in" id="adName" placeholder="Black Friday — free trial"></div><div class="field"><label>Ad account</label><select class="in" id="adNet">' + Object.keys(ADNETS).map(function (k) { return '<option value="' + k + '">' + ADNETS[k].name + (b.ads[k] ? ' · ' + esc(b.ads[k].name) : '') + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Objective</label><select class="in" id="adObj">' + OBJECTIVES.map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select></div><div class="field"><label>Daily budget</label><div class="dual"><input class="in" id="adBud" type="number" min="1" step="1" placeholder="20"><select class="in" id="adCur">' + CURRENCIES.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="field"><label>Start</label><input class="in" id="adStart" type="date" value="' + today + '"></div><div class="field"><label>End</label><input class="in" id="adEnd" type="date"></div><div class="field"><label>Where</label><input class="in" id="adLoc" placeholder="United Kingdom, Haiti…"></div><div class="field"><label>Age</label><div class="dual"><input class="in" id="adA1" type="number" value="18" min="13" max="65"><input class="in" id="adA2" type="number" value="65" min="13" max="65"></div></div></div>' +
      '<div class="field"><label>Interests</label><input class="in" id="adInt" placeholder="day trading, futures, prop firms"></div><div class="field"><label>Link</label><input class="in" id="adLink" value="' + esc(b.website) + '"></div><div class="field"><label>Ad text</label><textarea class="in" id="adTxt" rows="3"></textarea></div>' +
      '<div class="row"><button class="ghost" data-act="adsave" data-v="draft">Save draft</button><button class="primary spendbtn" data-act="adsave" data-v="go">Approve and launch</button></div></div><div>' +
      '<div class="box adsband" style="margin-bottom:16px"><h3>Ad accounts</h3><div class="sub">Each business keeps its own ad accounts.</div>' + Object.keys(ADNETS).map(function (k) { var v = ADNETS[k]; return '<div class="adacc">' + icon(k, '', true) + '<div class="nm"><b>' + v.name + '</b><small>' + (b.ads[k] ? esc(b.ads[k].name) : 'Not added') + '</small></div>' + (b.ads[k] ? '<a class="ghost sm" href="' + v.manager + '" target="_blank" rel="noopener">Open ↗</a><button class="ghost sm danger" data-act="adoff" data-k="' + k + '">Remove</button>' : '<button class="ghost sm" data-act="adconnect" data-k="' + k + '">Add</button>') + '</div>'; }).join('') + '</div>' +
      '<div class="box billbox"><h3>Who pays for ' + esc(b.name) + '</h3><div class="sub">Only the type and last 4 digits are kept here — never a full card number.</div><select class="in" data-act="payer"><option value="">Nobody chosen yet</option>' + S.payers.map(function (p) { return '<option value="' + p.id + '" ' + (p.id === b.payer ? 'selected' : '') + '>' + esc(p.name) + ' — ' + esc(p.method) + (p.last4 ? ' •••• ' + esc(p.last4) : '') + '</option>'; }).join('') + '</select>' +
      '<div class="row" style="margin-top:10px"><button class="primary billbtn" data-act="addpay">+ Add a way to pay</button></div>' + (payer ? '<p class="hint">Add this ' + esc(payer.method) + ' on each network\'s billing page:</p><div class="row">' + (Object.keys(ADNETS).filter(function (k) { return b.ads[k]; }).map(function (k) { return '<a class="ghost sm" href="' + ADNETS[k].billing + '" target="_blank" rel="noopener">' + ADNETS[k].name + ' billing ↗</a>'; }).join('') || '<span class="mini">Add an ad account first.</span>') + '</div>' : '') + '</div></div></div>' +
      '<div class="box" style="margin-top:16px"><h3>Ads</h3><div class="sub">' + (ads.length ? '' : 'No ads yet for ' + esc(b.name) + '.') + '</div>' + ads.map(function (x) { return '<div class="adrow">' + icon(x.net, 'sm', true) + '<div class="nm"><b>' + esc(x.name || 'Untitled ad') + '</b><br><small>' + esc(x.objective) + ' · ' + esc(x.budget) + ' ' + esc(x.currency) + '/day · ' + esc(x.start) + (x.end ? ' → ' + esc(x.end) : '') + (x.loc ? ' · ' + esc(x.loc) : '') + '</small></div><span class="pill" style="--pc:' + (x.status === 'approved' ? 'var(--spend)' : 'var(--st-draft)') + '">' + (x.status === 'approved' ? 'Approved' : 'Draft') + '</span><button class="ghost sm danger" data-act="addel" data-id="' + x.id + '">Delete</button></div>'; }).join('') + '</div></div>';
    return h;
  }
  function saveAd(go) {
    var b = biz(), v = function (id) { return $('#' + id).value.trim(); };
    var ad = { id: uid(), biz: b.id, net: v('adNet'), name: v('adName'), objective: v('adObj'), budget: v('adBud'), currency: v('adCur'), start: v('adStart'), end: v('adEnd'), loc: v('adLoc'), ageMin: v('adA1'), ageMax: v('adA2'), interests: v('adInt'), link: v('adLink'), text: v('adTxt'), status: 'draft' };
    if (go) {
      if (!ad.budget || +ad.budget <= 0) return toast('Set a daily budget.');
      if (ad.end && ad.end < ad.start) return toast('The end is before the start.');
      if (!b.payer) return toast('Choose who pays for ' + b.name + ' first.');
      ad.status = 'approved';
      try { navigator.clipboard.writeText([ad.name, ad.objective, ad.budget + ' ' + ad.currency + '/day', ad.start + (ad.end ? ' → ' + ad.end : ''), ad.loc, 'Age ' + ad.ageMin + '–' + ad.ageMax, ad.interests, ad.link, ad.text].filter(Boolean).join('\n')); } catch (e) {}
      global.open(ADNETS[ad.net].manager, '_blank', 'noopener');
    }
    S.adsList.push(ad); save(); toast(go ? 'Approved. Details copied — paste them in ' + ADNETS[ad.net].name + ' (opened in a new tab).' : 'Ad saved as draft.'); render();
  }

  /* modals */
  function modal(html, wide) { modalEl.innerHTML = '<div class="mbox ' + (wide ? 'wide' : '') + '" role="dialog">' + html + '</div>'; modalEl.classList.add('open'); }
  function closeModal() { modalEl.classList.remove('open'); modalEl.innerHTML = ''; }
  function bizModal(id) {
    var b = id ? bizById(id) : { name: '', color: SWATCHES[(S.businesses.length + 3) % SWATCHES.length], website: 'https://', tags: [], goal: 5 };
    ui.editColor = b.color;
    modal('<div class="mhd"><h3>' + (id ? 'Edit business' : 'New business') + '</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Name</label><input class="in" id="bName" value="' + esc(b.name) + '" placeholder="My business"></div><div class="field"><label>Website</label><input class="in" id="bWeb" value="' + esc(b.website) + '"><span class="hint">Counted links and CRM tracking follow this address.</span></div>' +
      '<div class="field"><label>Color</label><div class="swatches">' + SWATCHES.map(function (c) { return '<button class="sw ' + (c.toLowerCase() === b.color.toLowerCase() ? 'on' : '') + '" style="background:' + c + '" data-act="sw" data-c="' + c + '" aria-label="' + c + '"></button>'; }).join('') + '<input type="color" id="bColor" value="' + b.color + '"></div></div>' +
      '<div class="field"><label>Tags (comma between)</label><input class="in" id="bTags" value="' + esc((b.tags || []).join(', ')) + '"></div><div class="field"><label>Posts per week goal</label><input class="in" id="bGoal" type="number" min="1" value="' + (b.goal || 5) + '" style="width:110px"></div>' +
      (id ? '<div class="field"><label>Visit tracker for this site</label><input class="in" readonly value="' + esc('<script src="https://www.maxmaserati.com/admin/social/track.js" data-biz="' + id + '"></script>') + '"><span class="hint">Paste once on the site. Visits from posts then show in Results and the CRM.</span></div>' : '') + '</div>' +
      '<div class="mft">' + (id && S.businesses.length > 1 ? '<button class="ghost danger" data-act="delbiz" data-id="' + id + '" style="margin-right:auto">Delete business</button>' : '') + '<button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="savebiz" data-id="' + (id || '') + '">' + (id ? 'Save' : 'Add business') + '</button></div>');
    $('#bColor').addEventListener('input', function (e) { ui.editColor = e.target.value; $$('.sw').forEach(function (s) { s.classList.remove('on'); }); });
    setTimeout(function () { $('#bName').focus(); }, 30);
  }
  function saveBiz(id) {
    var name = $('#bName').value.trim(); if (!name) return toast('Give the business a name.');
    var web = $('#bWeb').value.trim(); if (web && !/^https?:\/\//.test(web)) web = 'https://' + web;
    var data = { name: name, website: web, color: ui.editColor, tags: $('#bTags').value.split(',').map(function (t) { return t.trim().replace(/^#/, ''); }).filter(Boolean), goal: Math.max(1, +$('#bGoal').value || 5) };
    if (id) Object.assign(bizById(id), data);
    else { var nid = slug(name); if (bizById(nid)) nid += uid().slice(0, 3); var b = Object.assign({ id: nid, payer: '', accounts: ['facebook', 'instagram', 'tiktok', 'x'].map(slot), ads: {} }, data); S.businesses.push(b); ui.biz = b.id; ui.view = 'week'; }
    save(); closeModal(); render(); toast(id ? 'Saved.' : name + ' added.');
  }
  function netModal() {
    var b = biz(), have = b.accounts.map(function (a) { return a.net; });
    modal('<div class="mhd"><h3>Add a network to ' + esc(b.name) + '</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="netgrid">' +
      Object.keys(NETS).map(function (k) { return '<button class="netpick" data-act="pickNet" data-k="' + k + '">' + icon(k) + '<span>' + NETS[k].name + (have.indexOf(k) >= 0 ? ' <small>+1</small>' : '') + '<small class="d">' + (NETS[k].direct ? 'Posts directly' : 'Copy and open') + '</small></span></button>'; }).join('') +
      S.customs.map(function (c) { return '<button class="netpick" data-act="pickNet" data-k="custom:' + c.id + '">' + icon('custom:' + c.id) + '<span>' + esc(c.name) + '</span></button>'; }).join('') + '</div>' +
      '<div class="secttl">Any other site</div><div class="form2"><div class="field"><label>Site name</label><input class="in" id="cName" placeholder="e.g. Skool"></div><div class="field"><label>Login address</label><input class="in" id="cLogin" placeholder="https://"></div><div class="field"><label>API address</label><input class="in" id="cApi" placeholder="https://api…"></div><div class="field"><label>API key</label><input class="in" id="cKey" type="password" autocomplete="off"></div></div><p class="hint">The key stays in this browser only. It is never saved on the website.</p></div>' +
      '<div class="mft"><button class="ghost" data-act="mclose">Close</button><button class="primary" data-act="addcustom">Add this site</button></div>', true);
  }
  function settingsModal() {
    modal('<div class="mhd"><h3>Settings</h3><button class="x" data-act="mclose">×</button></div><div class="mbd">' +
      '<div class="field"><label>AI draft key (Anthropic)</label><input class="in" id="sAi" type="password" autocomplete="off" value="' + esc(K._ai || '') + '" placeholder="sk-ant-…"><span class="hint">Stays in this browser. Empty = the built-in quick draft.</span></div>' +
      '<div class="field"><label>Google client ID (YouTube)</label><input class="in" id="sG" value="' + esc(S.gclient || G_CLIENT) + '" placeholder="…apps.googleusercontent.com"></div>' +
      '<div class="secttl">Your data</div><div class="row"><button class="ghost sm" data-act="export">Download backup</button><label class="ghost sm" style="cursor:pointer">Restore backup<input type="file" id="imp" accept=".json" hidden></label></div><p class="hint">Backups never contain sign-in tokens or keys.</p></div>' +
      '<div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="savesettings">Save</button></div>');
    $('#imp').addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return; f.text().then(function (t) { try { var d = JSON.parse(t); if (!d.businesses) throw 0; S = d; save(); ui.biz = S.businesses[0].id; ui.view = 'week'; closeModal(); render(); toast('Backup restored.'); } catch (x) { toast('That file is not a Social+ backup.'); } }); });
  }
  function payModal() {
    ui.pm = 'Card';
    modal('<div class="mhd"><h3>Add a way to pay</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Name</label><input class="in" id="pName" placeholder="e.g. Trading company card"></div><div class="field"><label>Method</label><div class="radio" id="pM">' + ['Google Pay', 'Apple Pay', 'Card'].map(function (m, i) { return '<button class="' + (i === 2 ? 'on' : '') + '" data-act="pm" data-v="' + m + '">' + m + '</button>'; }).join('') + '</div></div><div class="field"><label>Last 4 digits (optional)</label><input class="in" id="pL4" inputmode="numeric" maxlength="4" style="width:110px"></div><p class="hint">The full card is added on each ad network\'s own billing page. This desk never stores it and never charges it.</p></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary billbtn" data-act="savepay">Add</button></div>');
  }

  /* AI draft */
  function aiDraft() {
    var d = ui.draft, b = bizById(d.biz) || biz(), nets = [];
    d.targets.forEach(function (id) { var f = findAcc(id); if (f.a && nets.indexOf(netOf(f.a.net).name) < 0) nets.push(netOf(f.a.net).name); });
    var brief = (d.perAccount ? d.texts[ui.tab] : d.text) || '';
    var put = function (t) { if (d.perAccount && ui.tab) d.texts[ui.tab] = t; else d.text = t; d.ai = true; renderMain(); toast('Draft written. Read it, edit it, then approve.'); };
    if (K._ai) {
      toast('Writing…');
      var minLim = Math.min.apply(null, d.targets.map(function (id) { return netOf(findAcc(id).a.net).limit; }).concat([2200]));
      return fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': K._ai, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 700, messages: [{ role: 'user', content: 'Write one social media post for the business "' + b.name + '" (' + b.website + '). Networks: ' + (nets.join(', ') || 'social media') + '. Keep it under ' + Math.max(120, minLim - 80) + ' characters. Simple words, short punchy lines, a clear hook in the first line, one call to action. No hashtags and no link (they are added later). Brief: ' + (brief.trim() || 'what ' + b.name + ' offers this week') + '. Reply with the post text only.' }] }) })
        .then(function (r) { return r.json(); }).then(function (j) { var t = j.content && j.content[0] && j.content[0].text; if (!t) throw new Error((j.error && j.error.message) || 'No text'); put(t.trim()); })
        .catch(function (e) { toast('AI did not answer: ' + e.message); });
    }
    var topic = brief.trim() || 'what ' + b.name + ' has for you this week';
    put(topic.charAt(0).toUpperCase() + topic.slice(1) + (/[.!?]$/.test(topic) ? '' : '.') + '\n\nHere is why it matters: it saves you time and gets you a better result.\n\nSee it now — link below.');
  }

  /* ---------- events ---------- */
  function confirmDel(btn, msg) { if (btn.dataset.armed) return true; btn.dataset.armed = '1'; var o = btn.textContent; btn.textContent = 'Click again to confirm'; setTimeout(function () { if (btn.isConnected) { btn.textContent = o; delete btn.dataset.armed; } }, 3000); toast(msg); return false; }
  function onClick(e) {
    var t = e.target.closest('[data-act]'); if (!t || !root.contains(t) || t.tagName === 'SELECT') return;
    var act = t.dataset.act, id = t.dataset.id, d = ui.draft, f, p;
    switch (act) {
      case 'biz': if (ui.biz !== id) { ui.biz = id; if (ui.view !== 'post') ui.view = 'week'; ui.acc = null; } else if (ui.view !== 'post') { ui.view = 'week'; ui.acc = null; } side.classList.remove('open'); render(); break;
      case 'editbiz': e.stopPropagation(); bizModal(id); break;
      case 'acc': if (t.dataset.biz) ui.biz = t.dataset.biz; ui.acc = id; ui.view = 'account'; ui.mode = 'organic'; side.classList.remove('open'); render(); break;
      case 'addnet': netModal(); break;
      case 'pickNet': var a = slot(t.dataset.k); biz().accounts.push(a); save(); closeModal(); ui.acc = a.id; ui.view = 'account'; ui.mode = 'organic'; render(); break;
      case 'addcustom': var cn = $('#cName').value.trim(), cl = $('#cLogin').value.trim(); if (!cn || !cl) return toast('Give the site a name and a login address.');
        var c = { id: uid(), name: cn, loginUrl: /^https?:/.test(cl) ? cl : 'https://' + cl, apiUrl: $('#cApi').value.trim() }; S.customs.push(c); if ($('#cKey').value) { K['custom:' + c.id] = { key: $('#cKey').value }; saveKeys(); }
        var ca = slot('custom:' + c.id); biz().accounts.push(ca); save(); closeModal(); ui.view = 'account'; ui.acc = ca.id; render(); toast(cn + ' added. Now add the page.'); break;
      case 'newbiz': bizModal(); break;
      case 'savebiz': saveBiz(id); break;
      case 'delbiz': if (confirmDel(t, 'Delete this business and its pages?')) { S.businesses = S.businesses.filter(function (b) { return b.id !== id; }); ui.biz = S.businesses[0].id; ui.view = 'week'; save(); closeModal(); render(); } break;
      case 'sw': ui.editColor = t.dataset.c; $$('.sw').forEach(function (s) { s.classList.toggle('on', s === t); }); $('#bColor').value = t.dataset.c; break;
      case 'settings': settingsModal(); break;
      case 'savesettings': K._ai = $('#sAi').value.trim(); S.gclient = $('#sG').value.trim(); saveKeys(); save(); closeModal(); toast('Settings saved.'); break;
      case 'savegcl': S.gclient = $('#gcl').value.trim(); if (!S.gclient) return toast('Paste the client ID.'); save(); closeModal(); connectNet(false); break;
      case 'export': var blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }); var ln = document.createElement('a'); ln.href = URL.createObjectURL(blob); ln.download = 'social-plus-backup-' + new Date().toISOString().slice(0, 10) + '.json'; ln.click(); break;
      case 'mclose': closeModal(); break;
      case 'mode': ui.mode = t.dataset.v; if (ui.mode === 'ads' && ui.view !== 'post') ui.view = 'week'; render(); break;
      case 'week': ui.view = 'week'; ui.mode = 'organic'; ui.acc = null; render(); break;
      case 'results': ui.view = 'results'; ui.mode = 'organic'; ui.acc = null; render(); break;
      case 'refreshall': toast('Refreshing…'); Promise.all(S.posts.filter(function (x) { return x.status === 'sent'; }).map(refreshStats)).then(function () { renderMain(); toast('Numbers updated.'); }); break;
      case 'wk': ui.week = t.dataset.v === '0' ? 0 : ui.week + (+t.dataset.v); render(); break;
      case 'newpost': delete FILES._draft; ui.draft = newDraft(t.dataset.day); if (t.dataset.only) ui.draft.targets = [t.dataset.only]; ui.view = 'post'; render(); break;
      case 'open': p = S.posts.find(function (x) { return x.id === id; }); if (!p) break;
        if (p.status === 'sent' || (p.status === 'scheduled' && p.results && p.targets.some(function (k) { return (p.results[k] || {}).state === 'manual'; }))) { openSend(p.id); break; }
        ui.draft = Object.assign(JSON.parse(JSON.stringify(p)), { whenMode: p.when ? 'later' : 'now', when: p.when ? toLocalInput(new Date(p.when)) : '' }); ui.tab = p.targets[0]; ui.view = 'post'; render(); break;
      case 'close': ui.view = 'week'; ui.draft = null; render(); break;
      case 'tgl': d.targets = d.targets.indexOf(id) >= 0 ? d.targets.filter(function (x) { return x !== id; }) : d.targets.concat([id]); if (d.perAccount && d.texts[id] == null) d.texts[id] = d.text; renderMain(); break;
      case 'tab': ui.tab = id; renderMain(); break;
      case 'when': d.whenMode = t.dataset.v; if (t.dataset.v === 'later' && !d.when) { var nx = new Date(Date.now() + 3600e3); nx.setMinutes(0); d.when = toLocalInput(nx); } renderMain(); break;
      case 'rmtag': d.tags.splice(+t.dataset.i, 1); renderTags(); liveUpdate(); break;
      case 'ai': aiDraft(); break;
      case 'savedraft': if (!(d.text.trim() || Object.keys(d.texts).some(function (k) { return (d.texts[k] || '').trim(); }))) return toast('Write something first.'); commitDraft(d.ai ? 'waiting' : 'draft'); toast(d.ai ? 'Saved. It waits for your approval.' : 'Draft saved.'); ui.view = 'week'; ui.draft = null; render(); break;
      case 'approve': approve(); break;
      case 'delpost': if (confirmDel(t, 'Delete this post here? (Already-published posts stay on the networks.)')) { S.posts = S.posts.filter(function (x) { return x.id !== d.id; }); save(); ui.view = 'week'; ui.draft = null; render(); toast('Post deleted.'); } break;
      case 'send': openSend(id); break;
      case 'copyopen': p = S.posts.find(function (x) { return x.id === t.dataset.p; }); f = findAcc(t.dataset.t); var txt = finalText(p, t.dataset.t);
        try { navigator.clipboard.writeText(txt); } catch (x) {} global.open(netOf(f.a.net).compose(txt, countedLink(p.link, f.b, f.a.net, p.id)), '_blank', 'noopener'); toast('Text copied. Paste it, post it, then tick Sent.'); break;
      case 'senddone': p = S.posts.find(function (x) { return x.id === t.dataset.p; });
        p.targets.forEach(function (k) { if (p.sentTo.indexOf(k) >= 0) { p.results = p.results || {}; if (!p.results[k] || p.results[k].state === 'manual' || p.results[k].state === 'error') p.results[k] = { state: 'sent', at: Date.now() }; } });
        if (p.results) settle(p); save(); closeModal(); render(); break;
      case 'connect': closeModal(); connectNet(t.dataset.fresh === '1'); break;
      case 'manual': closeModal(); manualPage(); break;
      case 'quick': f = findAcc(ui.acc); global.open(LOGIN[f.a.net] || netOf(f.a.net).home, '_blank', 'noopener');
        Object.assign(f.a, { page: f.b.name + ' ' + netOf(f.a.net).name, url: netOf(f.a.net).home, manual: true, pageId: 'manual-' + uid(), login: null, expired: false }); save(); render(); toast(netOf(f.a.net).name + ' is ready for ' + f.b.name + '.'); break;
      case 'rename': f = findAcc(ui.acc); modal('<div class="mhd">' + icon(f.a.net) + '<h3>Page name and link</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Name shown in the desk</label><input class="in" id="mpName" value="' + esc(f.a.page) + '"></div><div class="field"><label>Page link (optional)</label><input class="in" id="mpUrl" value="' + esc(f.a.url) + '" placeholder="https://"></div></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary" data-act="savemanual">Save</button></div>'); break;
      case 'savemanual': var nm = $('#mpName').value.trim(); if (!nm) return toast('Give the page a name.'); var url = $('#mpUrl').value.trim(); if (url && !/^https?:/.test(url)) url = 'https://' + url;
        f = findAcc(ui.acc); Object.assign(f.a, { page: nm, url: url, manual: true, pageId: 'manual-' + uid(), login: null, expired: false }); save(); closeModal(); render(); toast(nm + ' added.'); break;
      case 'assign': assignPages(); break;
      case 'bskygo': var hd = $('#bsH').value.trim().replace(/^@/, ''), pw = $('#bsP').value.trim(); if (!hd || !pw) return toast('Fill in both.');
        fetch('https://bsky.social/xrpc/com.atproto.server.createSession', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: hd, password: pw }) }).then(function (r) { return r.json(); }).then(function (s) {
          if (!s.accessJwt) throw new Error(s.message || 'Bluesky said no.'); f = findAcc(ui.acc); K[f.a.id] = { did: s.did, handle: s.handle, access: s.accessJwt, refresh: s.refreshJwt, token: 'bsky' }; saveKeys();
          Object.assign(f.a, { page: '@' + s.handle, pageId: s.did, url: 'https://bsky.app/profile/' + s.handle, login: { id: s.did, name: s.handle }, manual: false, expired: false }); save(); closeModal(); render(); toast('Bluesky connected.');
        }).catch(function (x) { toast(x.message); }); break;
      case 'tggo': var tk = $('#tgT').value.trim(), ch = $('#tgC').value.trim(); if (!tk || !ch) return toast('Fill in both.');
        fetch('https://api.telegram.org/bot' + tk + '/getChat?chat_id=' + E(ch)).then(function (r) { return r.json(); }).then(function (j) {
          if (!j.ok) throw new Error(j.description || 'Telegram said no.'); f = findAcc(ui.acc); K[f.a.id] = { token: tk, chat: ch }; saveKeys();
          Object.assign(f.a, { page: j.result.title || ch, pageId: String(j.result.id), url: j.result.username ? 'https://t.me/' + j.result.username : 'https://web.telegram.org/', login: { id: 'bot', name: 'bot' }, manual: false, expired: false }); save(); closeModal(); render(); toast('Telegram connected.');
        }).catch(function (x) { toast(x.message); }); break;
      case 'dcgo': var hk = $('#dcW').value.trim(); if (!/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(hk)) return toast('That is not a Discord webhook link.');
        fetch(hk).then(function (r) { return r.json(); }).then(function (j) {
          if (!j.id) throw new Error(j.message || 'Discord said no.'); f = findAcc(ui.acc); K[f.a.id] = { hook: hk, token: 'hook' }; saveKeys();
          Object.assign(f.a, { page: '#' + (j.name || 'channel'), pageId: j.channel_id, url: 'https://discord.com/channels/' + j.guild_id + '/' + j.channel_id, login: { id: j.id, name: j.name }, manual: false, expired: false }); save(); closeModal(); render(); toast('Discord connected.');
        }).catch(function (x) { toast(x.message); }); break;
      case 'disconnect': if (confirmDel(t, 'Disconnect this page from the business?')) { f = findAcc(ui.acc); Object.assign(f.a, { page: '', pageId: '', url: '', avatar: '', login: null, manual: false, expired: false }); delete K[f.a.id]; saveKeys(); save(); render(); toast('Disconnected.'); } break;
      case 'saveauto': f = findAcc(ui.acc); var on = $('#autoOn').checked, tx = $('#autoTxt').value.trim(); if (on && !tx) return toast('Write the reply first.');
        f.a.auto = { on: on, text: tx, since: on ? (f.a.auto.on ? f.a.auto.since : Date.now()) : 0 }; save(); toast(on ? 'Automatic reply is on for new comments.' : 'Reply saved.'); break;
      case 'reply': var cid = t.dataset.c, inp = root.querySelector('[data-rin="' + CSS.escape(cid) + '"]'), rt = inp && inp.value.trim(); if (!rt) return toast('Write the reply first.');
        t.disabled = true; replyTo(ui.acc, cid, rt).then(function () { S.replied.push(cid); save(); toast('Reply posted.'); loadAccountLive(); }).catch(function (x) { t.disabled = false; toast(x.message); }); break;
      case 'adsave': saveAd(t.dataset.v === 'go'); break;
      case 'addel': S.adsList = S.adsList.filter(function (x) { return x.id !== id; }); save(); render(); break;
      case 'adconnect': modal('<div class="mhd">' + icon(t.dataset.k, '', true) + '<h3>Add ' + ADNETS[t.dataset.k].name + '</h3><button class="x" data-act="mclose">×</button></div><div class="mbd"><div class="field"><label>Ad account name</label><input class="in" id="adAccName" placeholder="' + esc(biz().name) + ' ads"></div></div><div class="mft"><button class="ghost" data-act="mclose">Cancel</button><button class="primary spendbtn" data-act="adacc" data-k="' + t.dataset.k + '">Add</button></div>'); break;
      case 'adacc': biz().ads[t.dataset.k] = { name: $('#adAccName').value.trim() || biz().name + ' ads' }; save(); closeModal(); render(); break;
      case 'adoff': delete biz().ads[t.dataset.k]; save(); render(); break;
      case 'addpay': payModal(); break;
      case 'pm': ui.pm = t.dataset.v; $$('#pM button').forEach(function (b) { b.classList.toggle('on', b === t); }); break;
      case 'savepay': var pn = $('#pName').value.trim(), l4 = $('#pL4').value.replace(/\D/g, '').slice(-4); if (!pn) return toast('Give it a name.');
        var py = { id: uid(), name: pn, method: ui.pm, last4: l4 }; S.payers.push(py); biz().payer = py.id; save(); closeModal(); render(); toast(pn + ' now pays for ' + biz().name + '.'); break;
      case 'openside': side.classList.add('open'); break;
      case 'closeside': side.classList.remove('open'); break;
    }
  }

  /* ---------- styles ---------- */
  var CSS_TEXT = [
    ':root{--paper:#F4F1EA;--page:#FFFFFF;--ink:#1C1B18;--ink2:#5E5A52;--ink3:#8F8B81;--line:#E5E0D5;--line2:#EFEBE3;--hover:#ECE8DF;--shadow:0 1px 2px rgba(28,27,24,.06),0 4px 16px rgba(28,27,24,.05);--spend:#6D4AFF;--bill:#0F8A6C;--bad:#C2362B;--st-draft:#8A867D;--st-waiting:#C27A0E;--st-scheduled:#2F6FDE;--st-sent:#1E9A5A;--r:12px;font-family:"Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.45;color:var(--ink);background:var(--paper);-webkit-font-smoothing:antialiased}',
    '[data-theme=dark]{--paper:#121110;--page:#1A1917;--ink:#EEEBE4;--ink2:#B4AFA4;--ink3:#86817A;--line:#2D2B27;--line2:#24221F;--hover:#24221E;--shadow:0 1px 2px rgba(0,0,0,.3),0 6px 20px rgba(0,0,0,.25)}',
    '*{box-sizing:border-box}',
    'h1,h2,h3,h4{font-family:inherit;text-transform:none;letter-spacing:normal;color:var(--ink)}',
    'button,input,select,textarea{font:inherit;color:inherit;letter-spacing:normal;text-transform:none}',
    'button{cursor:pointer;border:0;background:none;padding:0}',
    'a{color:inherit}',
    '.app{display:grid;grid-template-columns:288px minmax(0,1fr);height:100vh}',
    '.side{background:var(--page);border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}',
    '.brand{display:flex;align-items:center;gap:10px;padding:20px 20px 14px;font-weight:700;font-size:19px;letter-spacing:-.01em}',
    '.brand .logo{width:30px;height:30px;border-radius:8px;background:var(--ink);color:var(--page);display:grid;place-items:center;font-size:13px;font-weight:800}',
    '.brand .menu-x{margin-left:auto;display:none;font-size:18px;color:var(--ink2)}',
    '.label{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--ink3);padding:8px 20px 6px}',
    '.bizlist{flex:1;overflow:auto;padding:0 10px 10px}',
    '.bizwrap{border-radius:var(--r);margin-bottom:2px}',
    '.bizwrap.on{background:var(--hover)}',
    '.biz{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:10px;border-radius:var(--r);position:relative}',
    '.biz:hover{background:var(--hover)}',
    '.biz .dot{width:12px;height:12px;border-radius:4px;background:var(--c);flex:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 22%,transparent)}',
    '.bt{display:flex;flex-direction:column;min-width:0;flex:1}',
    '.bt b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.bt small{color:var(--ink3);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.bizwrap.on>.biz::before{content:"";position:absolute;left:-10px;top:10px;bottom:10px;width:3px;border-radius:3px;background:var(--c)}',
    '.edit{font-size:12px;color:var(--ink2);padding:3px 8px;border-radius:6px;border:1px solid var(--line)}',
    '.accs{padding:2px 6px 10px}',
    '.acc{display:flex;align-items:center;gap:11px;width:100%;text-align:left;padding:7px 8px;border-radius:10px;position:relative}',
    '.acc:hover{background:var(--page)}',
    '.acc.on{background:color-mix(in srgb,var(--c) 16%,var(--page));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 45%,transparent)}',
    '.acc .live{position:absolute;right:10px;top:50%;width:7px;height:7px;border-radius:50%;background:var(--st-sent);transform:translateY(-50%)}',
    '.at{display:flex;flex-direction:column;min-width:0}',
    '.at b{font-weight:600;font-size:14px}',
    '.at small{font-size:12.5px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}',
    '.at small.signin{color:var(--ink3)}.at small.warn{color:var(--st-waiting);font-weight:600}',
    '.addnet{font-size:13px;color:var(--ink2);padding:8px;border-radius:8px;width:100%;text-align:left}',
    '.addnet:hover{background:var(--page)}',
    '.sidefoot{border-top:1px solid var(--line);padding:12px}',
    '.newbiz{width:100%;padding:11px 12px;border-radius:10px;border:1px dashed var(--line);font-weight:600;text-align:left}',
    '.newbiz:hover{background:var(--hover)}',
    '.footrow{display:flex;align-items:center;justify-content:space-between;margin-top:10px;padding:0 4px}',
    '.ic{width:30px;height:30px;border-radius:8px;background:#fff;border:1px solid var(--line);display:inline-grid;place-items:center;flex:none;overflow:hidden;vertical-align:middle}',
    '.ic img{width:18px;height:18px;display:block}',
    '.ic .lt{width:100%;height:100%;display:grid;place-items:center;font-weight:700;font-size:13px}',
    '.ic.sm{width:22px;height:22px;border-radius:6px}.ic.sm img{width:14px;height:14px}.ic.sm .lt{font-size:10px}',
    '.ic.xs{width:16px;height:16px;border-radius:4px}.ic.xs img{width:11px;height:11px}.ic.xs .lt{font-size:8px}',
    '.ic.lg{width:52px;height:52px;border-radius:14px}.ic.lg img{width:30px;height:30px}.ic.lg .lt{font-size:22px}',
    '.av{width:34px;height:34px;border-radius:50%;object-fit:cover;background:var(--line);flex:none}.av.sm{width:22px;height:22px}.av.lg{width:52px;height:52px}',
    '.switch{display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;color:var(--ink2)}.switch.small{font-size:13px}',
    '.switch input{display:none}',
    '.switch .tr{width:34px;height:20px;border-radius:20px;background:var(--line);position:relative;transition:.2s;flex:none}',
    '.switch .tr::after{content:"";position:absolute;width:16px;height:16px;border-radius:50%;background:#fff;top:2px;left:2px;transition:.2s;box-shadow:0 1px 2px rgba(0,0,0,.2)}',
    '.switch input:checked+.tr{background:var(--ink)}',
    '.switch input:checked+.tr::after{left:16px;background:var(--page)}',
    '.main{overflow:auto;min-width:0}',
    '.mh{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--paper) 92%,transparent);backdrop-filter:blur(8px);display:flex;align-items:center;gap:10px;padding:16px 28px;border-bottom:1px solid var(--line)}',
    '.mh .menu{display:none;font-size:20px;padding:4px 8px}',
    '.mt{display:flex;align-items:center;gap:12px;margin-right:auto;min-width:0}',
    '.mt .dot{width:14px;height:14px;border-radius:5px;background:var(--c);flex:none}',
    '.mt h1{font-size:19px;margin:0;font-weight:700;letter-spacing:-.01em;white-space:nowrap;font-family:inherit;text-transform:none;color:var(--ink)}',
    '.mt a{font-size:13px;color:var(--ink3);text-decoration:none}',
    '.seg{display:flex;background:var(--line2);border:1px solid var(--line);border-radius:10px;padding:3px}',
    '.seg button{padding:6px 14px;border-radius:7px;font-size:14px;font-weight:600;color:var(--ink2)}',
    '.seg button.on{background:var(--page);color:var(--ink);box-shadow:var(--shadow)}',
    '.seg button.on.ads{color:var(--spend)}',
    '.primary{padding:9px 16px;border-radius:10px;font-weight:650;background:var(--ink);color:var(--page);white-space:nowrap}',
    '.primary:hover{filter:brightness(1.06)}.primary:disabled{opacity:.5;cursor:wait}',
    '.ghost{padding:8px 13px;border-radius:10px;border:1px solid var(--line);background:var(--page);font-weight:550;font-size:14px;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}',
    '.ghost:hover{background:var(--hover)}.ghost.cur{border-color:var(--ink2)}',
    '.ghost.sm{padding:5px 10px;font-size:13px}',
    '.link{color:var(--ink2);font-size:13px;text-decoration:underline;text-underline-offset:3px}',
    '.wrap{padding:22px 28px 60px;max-width:1500px}',
    '.weekbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:18px}',
    '.weekbar h2{font-size:17px;margin:0 8px 0 4px;font-weight:650;font-family:inherit;text-transform:none;color:var(--ink);letter-spacing:0}',
    '.nav{width:32px;height:32px;border-radius:9px;border:1px solid var(--line);background:var(--page);font-size:16px}',
    '.chips{display:flex;gap:8px;margin-left:auto;flex-wrap:wrap;align-items:center}',
    '.chip{display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border-radius:999px;background:var(--page);border:1px solid var(--line);font-size:13px;color:var(--ink2)}',
    '.chip b{color:var(--ink);font-weight:700}',
    '.chip i{width:8px;height:8px;border-radius:50%;display:inline-block}',
    '.goal .bar{width:90px;height:6px;border-radius:6px;background:var(--line);overflow:hidden}',
    '.goal .bar span{display:block;height:100%;background:var(--c)}',
    '.scope{width:auto}',
    '.weekgrid{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:22px;align-items:start}',
    '.days{background:var(--page);border:1px solid var(--line);border-radius:16px;overflow:hidden}',
    '.day{display:grid;grid-template-columns:118px minmax(0,1fr);border-top:1px solid var(--line2)}',
    '.day:first-child{border-top:0}',
    '.dh{padding:16px 0 16px 18px;color:var(--ink2);font-size:13px;white-space:nowrap}',
    '.dh b{display:block;font-size:15px;color:var(--ink);font-weight:650}',
    '.day.today .dh::after{content:"Today";display:block;width:fit-content;margin-top:6px;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;background:var(--ink);color:var(--page)}',
    '.dposts{padding:12px 16px 12px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;align-content:start}',
    '.day.quiet .dh{padding:10px 0 10px 18px}',
    '.day.quiet .dh b{display:inline;font-size:14px;font-weight:550;color:var(--ink2)}',
    '.day.quiet .dposts{padding:10px 16px 10px 0;display:flex;align-items:center}',
    '.none{color:var(--ink3);font-size:13px}',
    '.addday{opacity:0;margin-left:10px;font-size:12px}',
    '.day.quiet:hover .addday{opacity:1}',
    '.card{background:var(--page);border:1px solid var(--line);border-radius:12px;padding:12px 14px 12px 16px;text-align:left;position:relative;cursor:pointer;transition:box-shadow .15s,transform .15s;display:block;width:100%}',
    '.card::before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:4px;border-radius:0 4px 4px 0;background:var(--c)}',
    '.card:hover{box-shadow:var(--shadow);transform:translateY(-1px)}',
    '.ct{display:flex;align-items:center;gap:8px;margin-bottom:7px}',
    '.ct .time{font-weight:700;font-size:13px}',
    '.nets{display:flex;gap:3px;flex-wrap:wrap}',
    '.pill{margin-left:auto;font-size:11px;font-weight:700;padding:3px 8px;border-radius:6px;color:var(--pc);background:color-mix(in srgb,var(--pc) 13%,transparent);text-transform:uppercase;letter-spacing:.03em;white-space:nowrap}',
    '.card p{margin:0;font-size:14px;color:var(--ink);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}',
    '.cb{margin-top:8px;font-size:12px;color:var(--ink3)}.hand{color:var(--st-waiting)}.bad{color:var(--bad)}',
    '.waiting{background:var(--page);border:1px solid var(--line);border-radius:16px;padding:16px;position:sticky;top:90px}',
    '.waiting h3{margin:0 0 4px;font-size:15px;display:flex;align-items:center;gap:8px}',
    '.waiting .n{font-size:12px;background:var(--line2);border-radius:6px;padding:1px 7px;color:var(--ink2)}',
    '.sub{font-size:13px;color:var(--ink3);margin-bottom:12px}',
    '.list{display:flex;flex-direction:column;gap:10px}',
    '.empty{color:var(--ink3);font-size:14px;padding:14px 4px}',
    '.banner{display:flex;align-items:center;gap:12px;background:color-mix(in srgb,var(--st-waiting) 12%,var(--page));border:1px solid color-mix(in srgb,var(--st-waiting) 35%,transparent);padding:12px 16px;border-radius:12px;margin-bottom:16px;font-size:14px}',
    '.banner .primary{margin-left:auto}',
    '.composer{display:flex;flex-direction:column;min-height:100vh}',
    '.ctop{display:flex;align-items:center;gap:12px;padding:14px 28px;border-bottom:1px solid var(--line);background:var(--page);position:sticky;top:0;z-index:5}',
    '.ctop h2{font-size:16px;margin:0;font-weight:650;font-family:inherit;text-transform:none;color:var(--ink);letter-spacing:0}',
    '.cbody{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 340px}',
    '.write{padding:26px 40px 30px;max-width:900px;width:100%;margin:0 auto}',
    '.to{margin-bottom:18px}',
    '.lab,.secttl,.opt h4{font-size:12px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:var(--ink3);margin:0 0 8px}',
    '.secttl{margin-top:18px}',
    '.tgroup{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px}',
    '.gn{font-size:12.5px;font-weight:650;color:var(--ink2);display:flex;align-items:center;gap:6px;min-width:96px}',
    '.gn i{width:9px;height:9px;border-radius:3px;background:var(--c)}',
    '.tchip{display:inline-flex;align-items:center;gap:7px;padding:4px 10px 4px 4px;border-radius:999px;border:1px solid var(--line);background:var(--page);font-size:13px;color:var(--ink2)}',
    '.tchip.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 12%,var(--page));color:var(--ink);font-weight:600}',
    '.tchip .ic{border-radius:50%}',
    '.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}',
    '.tab{display:inline-flex;align-items:center;gap:6px;padding:5px 10px 5px 5px;border-radius:9px;font-size:13px;color:var(--ink2);border:1px solid transparent}',
    '.tab.on{background:var(--page);border-color:var(--line);color:var(--ink);font-weight:600;box-shadow:var(--shadow)}',
    '.big{width:100%;min-height:320px;resize:vertical;border:0;outline:0;background:transparent;font-size:21px;line-height:1.55;padding:6px 0;color:var(--ink)}',
    '.big::placeholder{color:var(--ink3)}',
    '.wsep{height:1px;background:var(--line);margin:8px 0 14px}',
    '.tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.counts{display:flex;gap:10px;margin-left:auto;font-size:12.5px;color:var(--ink3);flex-wrap:wrap}',
    '.counts .over{color:var(--bad);font-weight:700}',
    '.tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:14px}',
    '.tag{display:inline-flex;align-items:center;gap:4px;padding:4px 6px 4px 10px;border-radius:8px;background:var(--line2);font-size:13px}',
    '.tag button{width:18px;height:18px;border-radius:5px;color:var(--ink3);font-size:14px;line-height:1}',
    '.tagin{border:1px dashed var(--line);border-radius:8px;padding:4px 10px;font-size:13px;width:120px;background:transparent;outline:0}',
    '.opts{border-left:1px solid var(--line);background:var(--page);padding:22px 22px 30px}',
    '.opt{margin-bottom:22px}',
    '.radio{display:flex;gap:6px}',
    '.radio button{flex:1;padding:8px;border-radius:9px;border:1px solid var(--line);font-size:14px;font-weight:550}',
    '.radio button.on{border-color:var(--ink);background:var(--ink);color:var(--page)}',
    '.field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px}',
    '.field label{font-size:13px;color:var(--ink2);font-weight:550}',
    '.in{width:100%;padding:9px 11px;border-radius:9px;border:1px solid var(--line);background:var(--page);outline:0;font-size:14px;color:var(--ink)}',
    '.in:focus{border-color:var(--ink2)}',
    '.dual{display:flex;gap:6px}.dual .in:last-child{width:96px;flex:none}.dual .in[type=number]{flex:1;width:auto}',
    '.drop{display:flex;align-items:center;justify-content:center;min-height:64px;border:1.5px dashed var(--line);border-radius:10px;font-size:13px;color:var(--ink2);cursor:pointer;text-align:center;padding:10px}',
    '.drop.over,.drop:hover{border-color:var(--ink2);background:var(--hover)}',
    '.trow{display:flex;align-items:center;gap:8px;margin-bottom:7px}',
    '.trow .in{padding:6px 8px;font-size:13px}',
    '.trow .tn{font-size:13px;min-width:74px}',
    '.mini{font-size:12px;color:var(--ink3);word-break:break-all}',
    '.preview{border:1px solid var(--line);border-radius:14px;padding:12px;font-size:13px;background:var(--paper)}',
    '.ph{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-weight:650}',
    '.ph small{display:block;font-weight:400;color:var(--ink3);font-size:11.5px}',
    '.preview p{margin:0;white-space:pre-wrap;color:var(--ink2);max-height:180px;overflow:auto}',
    '.cfoot{position:sticky;bottom:0;display:flex;align-items:center;gap:10px;padding:14px 28px;border-top:1px solid var(--line);background:var(--page);z-index:5}',
    '.cfoot .note{font-size:13px;color:var(--ink3);margin-right:auto}',
    '.danger{color:var(--bad)}',
    '.acchead{display:flex;align-items:center;gap:16px;margin-bottom:22px}',
    '.acchead h2{margin:0;font-size:24px;letter-spacing:-.01em;font-family:inherit;text-transform:none;color:var(--ink)}',
    '.acchead .sub{color:var(--ink2);font-size:14px;margin:0}',
    '.bchip{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:650;padding:3px 9px;border-radius:7px;background:color-mix(in srgb,var(--c,#888) 14%,var(--page));border:1px solid color-mix(in srgb,var(--c,#888) 40%,transparent)}',
    '.bchip.ok{--c:var(--st-sent)}',
    '.bchip i{width:8px;height:8px;border-radius:3px;background:var(--c)}',
    '.grid2{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}',
    '.box{background:var(--page);border:1px solid var(--line);border-radius:16px;padding:18px 20px;min-width:0}',
    '.box.wide{grid-column:span 2}',
    '.box h3{margin:0 0 4px;font-size:15px;font-family:inherit;text-transform:none;color:var(--ink);letter-spacing:0}',
    '.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '.connect{max-width:560px;background:var(--page);border:1px solid var(--line);border-radius:18px;padding:30px;text-align:center}',
    '.connect h3{margin:14px 0 6px;font-size:20px;font-family:inherit;text-transform:none;color:var(--ink)}',
    '.connect p{color:var(--ink2);margin:0 0 20px}',
    '.netbtn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:13px;border-radius:12px;font-weight:650;font-size:15px}',
    '.alts{display:flex;flex-direction:column;gap:8px;margin-top:16px;align-items:center}',
    '.stats{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}',
    '.stat{background:var(--paper);border-radius:10px;padding:10px 12px}',
    '.stat small{display:block;color:var(--ink3);font-size:12px}',
    '.stat b{font-size:20px}',
    '.plist{display:flex;flex-direction:column;gap:8px}',
    '.togrow{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}',
    '.cmt{border-top:1px solid var(--line2);padding:10px 0}.cmt:first-child{border-top:0}',
    '.ch{display:flex;align-items:baseline;gap:8px;font-size:13px}.ch small{color:var(--ink3)}.ch .link{margin-left:auto}',
    '.cmt p{margin:4px 0 8px;font-size:14px}',
    '.rrow{display:flex;gap:6px}.rrow .in{padding:6px 10px;font-size:13px}',
    '.rt{width:100%;border-collapse:collapse;font-size:14px}.rt th{text-align:left;font-size:12px;color:var(--ink3);font-weight:600;padding:8px 6px;border-bottom:1px solid var(--line)}.rt td{padding:10px 6px;border-bottom:1px solid var(--line2);vertical-align:middle}.rt .r{text-align:right}.rt small{color:var(--ink3)}',
    '.rdot{display:inline-block;width:8px;height:8px;border-radius:3px;background:var(--c);margin-right:8px}',
    '.hint{font-size:13px;color:var(--ink3);margin:6px 0 0}',
    '.adsgrid{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}',
    '.adsband{border-left:4px solid var(--spend)}',
    '.adacc,.adrow{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line2);font-size:14px}',
    '.adacc .nm,.adrow .nm{flex:1;min-width:0}',
    '.adacc .nm b{display:block;font-size:14px}',
    '.adacc small,.adrow small{color:var(--ink3);font-size:12px}',
    '.spendbtn{background:var(--spend);color:#fff}',
    '.billbox{border-left:4px solid var(--bill)}',
    '.billbtn{background:var(--bill);color:#fff}',
    '.form2{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}',
    '.modal{position:fixed;inset:0;display:none;place-items:center;background:rgba(20,19,17,.42);z-index:50;padding:20px}',
    '.modal.open{display:grid}',
    '.mbox{background:var(--page);color:var(--ink);border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.25);width:min(560px,100%);max-height:90vh;overflow:auto}',
    '.mbox.wide{width:min(760px,100%)}',
    '.mhd{display:flex;align-items:center;gap:12px;padding:20px 22px 6px}',
    '.mhd h3{margin:0;font-size:18px;font-family:inherit;text-transform:none;color:var(--ink);letter-spacing:0}',
    '.mhd .x{margin-left:auto;font-size:20px;color:var(--ink3);width:32px;height:32px;border-radius:8px}',
    '.mbd{padding:10px 22px 8px}',
    '.mft{display:flex;gap:10px;justify-content:flex-end;padding:14px 22px 20px}',
    '.swatches{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '.sw{width:28px;height:28px;border-radius:8px;border:2px solid transparent}',
    '.sw.on{border-color:var(--ink)}',
    '#bColor{width:40px;height:30px;border:0;background:none;padding:0}',
    '.netgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}',
    '.netpick{display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;border:1px solid var(--line);text-align:left;font-weight:600;font-size:14px}',
    '.netpick small{color:var(--ink3);font-weight:400}.netpick .d{display:block;font-size:11.5px}',
    '.netpick:hover{background:var(--hover)}',
    '.prow{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line2)}',
    '.prow:first-child{border-top:0}',
    '.prow .nm{flex:1;min-width:0}',
    '.prow .nm b{display:block}',
    '.prow .nm small{color:var(--ink3);display:flex;align-items:center;gap:5px}',
    '.prow select{width:170px}',
    '.toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%) translateY(20px);background:var(--ink);color:var(--page);padding:11px 18px;border-radius:12px;font-size:14px;font-weight:550;opacity:0;transition:.25s;z-index:60;pointer-events:none;max-width:90vw}',
    '.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}',
    '@media (max-width:1100px){.weekgrid,.adsgrid{grid-template-columns:minmax(0,1fr)}.waiting{position:static}.cbody{grid-template-columns:minmax(0,1fr)}.opts{border-left:0;border-top:1px solid var(--line)}.box.wide{grid-column:auto}}',
    '@media (max-width:860px){.app{grid-template-columns:minmax(0,1fr)}.side{position:fixed;inset:0 auto 0 0;width:300px;z-index:40;transform:translateX(-102%);transition:.25s;box-shadow:var(--shadow)}.side.open{transform:none}.brand .menu-x,.mh .menu{display:block}.mh{padding:12px 14px;flex-wrap:wrap}.wrap{padding:16px 14px 60px}.write{padding:18px 16px}.day{grid-template-columns:100px minmax(0,1fr)}.dh{padding-left:12px!important}.big{font-size:18px}.form2{grid-template-columns:1fr}.rt th:nth-child(3),.rt td:nth-child(3),.rt th:nth-child(5),.rt td:nth-child(5){display:none}}'
  ].join('\n');
  function scopeCss(css) {
    return css.replace(/(^|[{}])\s*([^{}@]+)\{/g, function (m, close, sel) {
      return close + sel.split(',').map(function (s) {
        s = s.trim(); if (!s || /^(from|to|\d+%)$/.test(s)) return s;
        if (s === ':root') return '.spx';
        if (s.indexOf('[data-theme=dark]') === 0) return '.spx' + s;
        return '.spx ' + s;
      }).join(',') + '{';
    });
  }

  /* ---------- mount ---------- */
  function mount(el) {
    if (!el || el.dataset.mmmSocial) return; el.dataset.mmmSocial = '1';
    var st = document.createElement('style'); st.textContent = scopeCss(CSS_TEXT); document.head.appendChild(st);
    var fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap'; document.head.appendChild(fl);
    el.hidden = false;
    el.innerHTML = '<div class="spx"><div class="app"><aside class="side"></aside><main class="main"></main></div><div class="modal"></div><div class="toast"></div></div>';
    root = el.firstChild; side = root.querySelector('.side'); main = root.querySelector('.main'); modalEl = root.querySelector('.modal'); toastEl = root.querySelector('.toast');
    root.addEventListener('click', onClick);
    root.addEventListener('error', function (e) { var t = e.target; if (t.tagName === 'IMG' && t.dataset.fb) t.parentNode.innerHTML = t.dataset.fb; }, true);
    root.addEventListener('change', function (e) {
      if (e.target.id === 'darkSw') { theme = e.target.checked ? 'dark' : 'light'; root.dataset.theme = theme; try { localStorage.setItem(TKEY, theme); } catch (x) {} }
      if (e.target.dataset.act === 'scope') { ui.scope = e.target.value; renderMain(); }
      if (e.target.dataset.act === 'payer') { biz().payer = e.target.value; save(); renderMain(); }
    });
    root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.rin) { var b = e.target.nextElementSibling; if (b) b.click(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (modalEl.classList.contains('open')) closeModal(); else if (ui.view === 'post') { ui.view = 'week'; ui.draft = null; render(); } } });
    /* expire Meta/Google tokens */
    Object.keys(K).forEach(function (k) { if (K[k] && K[k].exp && K[k].exp < Date.now()) { var f = findAcc(k); if (f.a && !f.a.expired) f.a.expired = true; } });
    render(); publishCrm();
    try { var back = JSON.parse(sessionStorage.getItem('mmm.oauth.back') || 'null'); if (back) { sessionStorage.removeItem('mmm.oauth.back'); ui.pending = JSON.parse(sessionStorage.getItem('mmm.oauth.pending') || 'null'); if (ui.pending) { ui.biz = ui.pending.biz; ui.acc = ui.pending.accId; ui.view = 'account'; render(); } onToken(back); } } catch (e) {}
    setInterval(tick, 30000); setTimeout(tick, 2000);
    setInterval(autoReplyRun, 180000); setTimeout(autoReplyRun, 8000);
    setInterval(function () { if (ui.view === 'week' && !modalEl.classList.contains('open')) renderMain(); }, 60000);
  }
  global.MMMSocialDesk = { mount: mount };
})(window);
