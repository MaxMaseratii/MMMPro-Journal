// MiniMax OS engine: the server behind maxmaserati.com/admin.
// - /api/*      used by the admin page (Mail tab); needs the admin's Firebase login.
// - /mcp/<HUB_TOKEN>  the Claude custom connector (all mailboxes as tools).
import crypto from 'node:crypto';
import express from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { buildServer } from './tools.js';
import { ACCOUNTS } from './accounts.js';
import * as mail from './mail.js';
import * as ms from './ms.js';
import * as cache from './cache.js';
import * as whop from './whop.js';
import * as personal from './personal.js';
import * as fin from './finance.js';
import { messagePage } from './admin.js';
import * as twofa from './twofa.js';

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = process.env.HUB_TOKEN || '';
const TOKEN_OK = TOKEN.length >= 32;
const PROJECT = process.env.FIREBASE_PROJECT_ID || 'mmm-pro-journal';
const OWNER_EMAILS = ['infotrade@maxmaserati.com'];   // the site owner: always an admin, whatever ADMIN_EMAILS says
const ADMIN_EMAILS = [...new Set([...OWNER_EMAILS, ...(process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)])];
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://www.maxmaserati.com,https://maxmaserati.com').split(',').map((s) => s.trim());
const ADMIN_PAGE = process.env.ADMIN_PAGE_URL || 'https://www.maxmaserati.com/admin/#mail';
if (!TOKEN_OK) console.error('HUB_TOKEN is missing or shorter than 32 characters: the Claude connector (/mcp) is switched off.');

const JWKS = createRemoteJWKSet(new URL(process.env.FIREBASE_JWKS_URL || 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();
const tokenMatches = (t) => TOKEN_OK && crypto.timingSafeEqual(digest(t), digest(TOKEN));

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Logging without secrets: method, first path segment, status.
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const path = (req.originalUrl || '').split('?')[0];
    const seg = path.split('/')[1] || '';
    const shown = seg === 'mcp' || seg === 'oauth' ? `/${seg}/***` : seg === 'api' ? path : path === '/healthz' ? '/healthz' : '/(other)';
    console.log(`${req.method} ${shown} ${res.statusCode} ${Date.now() - start}ms`);
  });
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

const notFound = (_req, res) => res.status(404).type('text/plain').send('Not found');
app.get('/healthz', (_req, res) => res.type('text/plain').send('ok v10'));

// ---------- Claude connector (stateless Streamable HTTP) ----------
const guard = (req, res, next) => (tokenMatches(req.params.token) ? next() : notFound(req, res));
app.post('/mcp/:token', guard, express.json({ limit: '2mb' }), async (req, res) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => {
    transport.close();
    server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error('MCP error:', e?.message);
    if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
  }
});
app.all('/mcp/:token', guard, (_req, res) =>
  res.status(405).set('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null }),
);

// ---------- MMM Personal Strategy page (any logged-in member with a paying Whop membership) ----------
const pub = express.Router();
pub.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
pub.get('/personal/key', async (req, res) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return res.status(401).json({ ok: false, code: 'auth' });
  let email;
  try {
    const { payload } = await jwtVerify(m[1], JWKS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
    email = String(payload.email || '').toLowerCase();
    if (!payload.email_verified && !ADMIN_EMAILS.includes(email)) return res.status(403).json({ ok: false, code: 'unverified', email: payload.email || '' });
  } catch {
    return res.status(401).json({ ok: false, code: 'auth' });
  }
  // Admins / the owner: no Whop check at all. Only the page key is needed.
  if (ADMIN_EMAILS.includes(email)) {
    if (!personal.personalKey()) return res.status(503).json({ ok: false, code: 'nokey', email });
    return res.json({ ok: true, key: personal.personalKey(), why: 'admin', until: null, email });
  }
  if (!personal.personalReady()) return res.status(503).json({ ok: false, code: 'setup' });
  try {
    const a = await personal.access(email, ADMIN_EMAILS, m[1]);
    if (!a.open) return res.status(402).json({ ok: false, code: 'pay', why: a.why, email });
    res.json({ ok: true, key: personal.personalKey(), why: a.why, until: a.until, email });
  } catch {
    res.status(502).json({ ok: false, code: 'whop' });
  }
});
app.use('/pub', pub);

// ---------- Admin page API ----------
const api = express.Router();
api.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-MMM-2FA');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
api.use(async (req, res, next) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return res.status(401).json({ ok: false, code: 'auth', error: 'Log in on the admin page first.' });
  try {
    const { payload } = await jwtVerify(m[1], JWKS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
    const email = String(payload.email || '').toLowerCase();
    if (!ADMIN_EMAILS.includes(email)) return res.status(403).json({ ok: false, code: 'notadmin', email });
    if (!payload.email_verified) return res.status(403).json({ ok: false, code: 'unverified', email });
    req.admin = email;
    req.fin = { uid: String(payload.user_id || payload.sub), token: m[1] };
    next();
  } catch {
    res.status(401).json({ ok: false, code: 'auth', error: 'Login expired. Reload the page.' });
  }
});
const smallJson = express.json({ limit: '1mb' });
const bigJson = express.json({ limit: '35mb' }); // /send carries attachments
api.use((req, res, next) => (req.path === '/send' || req.path === '/fin/import' ? bigJson : smallJson)(req, res, next));

// ---------- Authenticator lock (second step after the Google login) ----------
const pass2 = (req) => req.headers['x-mmm-2fa'] || '';
const lockErr = (res, e) => res.status(400).json({ ok: false, error: mail.cleanError(e) });
api.get('/2fa/status', (req, res) => twofa.status(req.fin, pass2(req)).then((r) => res.json({ ok: true, ...r })).catch((e) => lockErr(res, e)));
api.post('/2fa/setup', (req, res) => twofa.setup(req.fin, pass2(req), req.admin).then((r) => res.json({ ok: true, ...r })).catch((e) => lockErr(res, e)));
api.post('/2fa/verify', (req, res) => twofa.verify(req.fin, req.body?.code).then((r) => res.json({ ok: true, ...r })).catch((e) => lockErr(res, e)));
api.post('/2fa/off', (req, res) => twofa.turnOff(req.fin, pass2(req), req.body?.code).then((r) => res.json({ ok: true, ...r })).catch((e) => lockErr(res, e)));
// Everything below needs the lock open (once the lock has been set up).
api.use(async (req, res, next) => {
  try {
    if (await twofa.allowed(req.fin, pass2(req))) return next();
    res.status(401).json({ ok: false, code: 'twofa', error: 'Locked. Type the 6-digit code from your authenticator app.' });
  } catch (e) { res.status(503).json({ ok: false, code: 'twofa', error: mail.cleanError(e) }); }
});

const run = (fn) => async (req, res) => {
  try {
    res.json({ ok: true, ...(await fn(req)) });
  } catch (e) {
    res.status(400).json({ ok: false, error: mail.cleanError(e) });
  }
};

function setupInfo() {
  const missing = ACCOUNTS.filter((a) => a.secret && !process.env[a.secret]).map((a) => `${a.secret} (app password for ${a.email})`);
  if (ACCOUNTS.some((a) => a.kind === 'outlook') && !ms.msConfigured()) missing.push('MS_CLIENT_ID and MS_CLIENT_SECRET (only for Hotmail)');
  if (!TOKEN_OK) missing.push('HUB_TOKEN (32+ random characters, turns on the Claude connector)');
  return {
    connector_url: TOKEN_OK ? `${ms.publicBase()}/mcp/${TOKEN}` : null,
    hotmail: { configured: ms.msConfigured(), connected: ms.msConnected() },
    missing,
  };
}

// Everything the Mail tab needs to open, in one call, straight from memory.
api.get('/boot', run(async (req) => {
  await cache.ready();
  return { ...cache.snapshot({ account: req.query.account || 'all', unreadOnly: req.query.unread === '1' }), ...setupInfo() };
}));

// "Refresh" button: re-check every inbox now.
api.post('/sync', run(async () => {
  await cache.syncAll(true);
  return { ...cache.snapshot(), ...setupInfo() };
}));

api.get('/overview', run(async () => {
  await cache.ready();
  return { accounts: cache.snapshot().accounts, ...setupInfo() };
}));

api.get('/search', run(async (req) => {
  const q = req.query;
  if (!q.q && (!q.folder || q.folder === 'inbox')) {
    // Plain Inbox view: answer from memory.
    await cache.ready();
    const snap = cache.snapshot({ account: q.account || 'all', unreadOnly: q.unread === '1', limit: Math.min(Number(q.limit) || 80, 200) });
    return { results: [{ account: q.account || 'all', messages: snap.rows }], accounts: snap.accounts, synced_at: snap.synced_at };
  }
  return {
    results: await mail.searchEmails({
      account: q.account || 'all',
      query: q.q || undefined,
      folder: q.folder || 'inbox',
      unread_only: q.unread === '1',
      limit: Math.min(Number(q.limit) || 25, 100),
      before: Number(q.before) || undefined,
    }),
  };
}));

api.get('/read', run(async (req) => {
  const { account, folder } = req.query;
  const uid = Number(req.query.uid);
  const key = cache.readKey(account, folder, uid);
  const hit = cache.getRead(key);
  if (hit) return { message: hit, cached: true };
  const message = await mail.readEmail({ account, folder, uid, includeHtml: true });
  cache.putRead(key, message);
  return { message };
}));

const ACTIONS = {
  trash: mail.trashEmails,
  archive: mail.archiveEmails,
  spam: mail.markSpam,
  read: (a) => mail.markRead({ ...a, read: true }),
  unread: (a) => mail.markRead({ ...a, read: false }),
  star: (a) => mail.starEmails({ ...a, on: true }),
  unstar: (a) => mail.starEmails({ ...a, on: false }),
  inbox: mail.toInbox,
};
api.post('/act', run(async (req) => {
  const { action, account, folder, uids } = req.body || {};
  if (!ACTIONS[action]) throw new Error(`Unknown action "${action}"`);
  const result = await ACTIONS[action]({ account, folder, uids });
  cache.applyAction(result.account || account, result.folder || folder, result.uids || uids, action);
  return { result };
}));

// ---------- Whop control ----------
api.get('/whop/overview', run(async (req) => {
  if (!whop.whopReady()) return { ready: false, account: whop.whopAccount() };
  return { ready: true, ...(await whop.overview(req.query.fresh === '1')) };
}));
api.get('/biz', run(async (req) => ({ biz: await fin.getBiz(req.fin) })));
api.post('/biz', run(async (req) => ({ biz: await fin.setBiz(req.fin, req.body || {}) })));
api.post('/whop/product', run(async (req) => ({ product: await whop.updateProduct(req.body?.id, req.body?.fields || {}) })));
api.post('/whop/promo', run(async (req) => ({ promo: await whop.createPromo(req.body || {}) })));
api.post('/whop/promo/state', run(async (req) => ({ promo: await whop.setPromo(req.body?.id, Boolean(req.body?.on)) })));

// Reply, reply all, forward and new emails. Sent through the account's own Gmail, so it lands in its Sent folder.
api.post('/send', run(async (req) => {
  const b = req.body || {};
  const result = await mail.sendEmail({
    account: b.account, to: b.to, cc: b.cc, bcc: b.bcc, subject: b.subject, body: b.body,
    signature: b.signature || 'general', reply_to: b.reply_to, forward_of: b.forward_of,
    quote: b.quote !== false, attachments: b.attachments || [],
  });
  if (b.reply_to) cache.applyAction(b.account, b.reply_to.folder, [b.reply_to.uid], 'answered');
  return { result };
}));

// Whole Gmail conversation, oldest first.
api.get('/thread', run(async (req) => mail.getThread({ account: req.query.account, thread: req.query.thread })));

// One attachment as a file download.
api.get('/attachment', async (req, res) => {
  try {
    const a = await mail.getAttachment({ account: req.query.account, folder: req.query.folder, uid: Number(req.query.uid), index: Number(req.query.i) });
    res.setHeader('Content-Type', a.type);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(a.name)}`);
    res.send(a.content);
  } catch (e) {
    res.status(400).json({ ok: false, error: mail.cleanError(e) });
  }
});

api.post('/unsubscribe', run(async (req) => ({ result: await mail.unsubscribe(req.body || {}) })));

api.get('/ms/connect', run(async () => {
  if (!ms.msConfigured()) throw new Error('Add MS_CLIENT_ID and MS_CLIENT_SECRET first.');
  return { url: ms.authUrl(ACCOUNTS.find((a) => a.kind === 'outlook')?.email) };
}));

// ---------- Money Center (Finance tab) ----------
const psuOf = (req) => ({ ip: req.ip, ua: req.headers['user-agent'] || '' });
api.get('/fin/boot', run(async (req) => ({ ...(await fin.assemble(req.fin)), syncing: fin.syncing(req.fin) })));
api.post('/fin/sync', run(async (req) => {
  const job = fin.sync(req.fin, { force: Boolean(req.body?.force), psu: psuOf(req), only: req.body?.only });
  // Answer within ~25 s; if banks are slow, the page asks again and gets the rest.
  await Promise.race([job, new Promise((r) => setTimeout(r, 25000))]);
  return { ...(await fin.assemble(req.fin)), syncing: fin.syncing(req.fin) };
}));
api.get('/fin/banks', run(async (req) => ({ banks: await fin.bankList(req.query.country || 'GB') })));
api.post('/fin/bank/start', run(async (req) => fin.bankStart(req.fin, req.body || {})));
api.post('/fin/bank/finish', run(async (req) => {
  const r = await fin.bankFinish(req.fin, req.body || {}, psuOf(req));
  await Promise.race([fin.sync(req.fin, { psu: psuOf(req), only: r.id }), new Promise((x) => setTimeout(x, 25000))]);
  return { connected: r, ...(await fin.assemble(req.fin)) };
}));
// One raw call to Starling, to see why it refuses (status, wait time, message). No token is returned.
api.get('/fin/debug/starling', run(async () => {
  const r = await fetch('https://api.starlingbank.com/api/v2/accounts', { headers: { Authorization: `Bearer ${process.env.STARLING_TOKEN || ''}`, Accept: 'application/json' } });
  const full = await r.text();
  const body = full.slice(0, 400);
  const H = { headers: { Authorization: `Bearer ${process.env.STARLING_TOKEN || ''}`, Accept: 'application/json' } };
  const tests = {};
  try {
    const a = JSON.parse(full).accounts[0];
    const t = async (name, path) => { await new Promise((x) => setTimeout(x, 1200)); const q = await fetch('https://api.starlingbank.com/api/v2' + path, H); tests[name] = [q.status, (await q.text()).slice(0, 160), q.headers.get('retry-after')]; };
    await t('balance', `/accounts/${a.accountUid}/balance`);
    const now = new Date(), d30 = new Date(Date.now() - 30 * 864e5), d120 = new Date(Date.now() - 120 * 864e5), d200 = new Date(Date.now() - 200 * 864e5);
    await t('feed30', `/feed/account/${a.accountUid}/category/${a.defaultCategory}/transactions-between?minTransactionTimestamp=${d30.toISOString()}&maxTransactionTimestamp=${now.toISOString()}`);
    await t('feed200to120', `/feed/account/${a.accountUid}/category/${a.defaultCategory}/transactions-between?minTransactionTimestamp=${d200.toISOString()}&maxTransactionTimestamp=${d120.toISOString()}`);
  } catch (e) { tests.err = String(e.message); }
  return { tests, status: r.status, retry_after: r.headers.get('retry-after'), rate: r.headers.get('x-ratelimit-remaining'), body, token_len: (process.env.STARLING_TOKEN || '').length, token_trimmed: (process.env.STARLING_TOKEN || '') === (process.env.STARLING_TOKEN || '').trim() };
}));
api.get('/fin/debug/paypal', run(async () => {
  const id = process.env.PAYPAL_CLIENT_ID || '', sec = process.env.PAYPAL_SECRET || '';
  const out = {};
  for (const [name, base] of [['live', 'https://api-m.paypal.com'], ['sandbox', 'https://api-m.sandbox.paypal.com']]) {
    const r = await fetch(base + '/v1/oauth2/token', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${id.trim()}:${sec.trim()}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' });
    out[name] = r.status;
  }
  return { ...out, id_len: id.length, secret_len: sec.length, id_trimmed: id === id.trim(), secret_trimmed: sec === sec.trim() };
}));
api.post('/fin/monzo/start', run(async (req) => fin.monzoStart(req.fin)));
api.post('/fin/monzo/finish', run(async (req) => {
  await fin.monzoFinish(req.fin, req.body || {});
  // Monzo gives the full history only in the first 5 minutes after login: fetch it now.
  await Promise.race([fin.sync(req.fin, { only: 'monzo', force: true }).catch(() => {}), new Promise((x) => setTimeout(x, 25000))]);
  return { connected: { bank: 'Monzo', accounts: 1 }, ...(await fin.assemble(req.fin)) };
}));
api.post('/fin/monzo/remove', run(async (req) => fin.monzoRemove(req.fin)));
api.post('/fin/bank/remove', run(async (req) => fin.bankRemove(req.fin, req.body?.id)));
api.post('/fin/plan', run(async (req) => ({ plan: await fin.editPlan(req.fin, req.body || {}) })));
api.post('/fin/ask', run(async (req) => fin.ask(req.fin, req.body?.q)));
api.post('/fin/import', run(async (req) => fin.importRows(req.fin, req.body || {})));
api.post('/fin/import/remove', run(async (req) => fin.removeImport(req.fin, req.body?.id)));

app.use('/api', api);

// Microsoft sends the browser back here after the Hotmail sign-in.
app.get('/oauth/ms/callback', async (req, res) => {
  const { code, state, error, error_description: desc } = req.query;
  if (!state || !ms.checkState(String(state))) return notFound(req, res);
  if (error) return res.status(400).type('html').send(messagePage('Hotmail not connected', String(desc || error), ADMIN_PAGE));
  try {
    await ms.exchangeCode(String(code));
    res.type('html').send(messagePage('Hotmail connected', 'Go back to the admin page.', ADMIN_PAGE));
  } catch (e) {
    res.status(400).type('html').send(messagePage('Hotmail not connected', e.message, ADMIN_PAGE));
  }
});

app.use(notFound);

app.listen(PORT, () => {
  console.log(`MiniMax OS engine listening on ${PORT}`);
  cache.start();
  const missing = ACCOUNTS.filter((a) => a.secret && !process.env[a.secret]).map((a) => a.secret);
  if (missing.length) console.log(`Missing app passwords: ${missing.join(', ')}`);
});
