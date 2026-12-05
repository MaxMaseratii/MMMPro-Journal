// Second lock for the admin API: a 6-digit authenticator code (TOTP, RFC 6238).
// The secret is stored encrypted (AES-256-GCM, key derived from HUB_TOKEN, which only the server knows),
// so reading the database is not enough to make codes. A correct code gives a short session pass
// that the admin page keeps only while an admin tab is open.
import crypto from 'node:crypto';
import * as fin from './finance.js';

const ROOT = process.env.HUB_TOKEN || '';
const READY = ROOT.length >= 32;
const key = (label) => crypto.createHash('sha256').update(`${ROOT}|mmm-2fa|${label}`).digest();
const SESSION_HOURS = Math.min(24, Math.max(1, Number(process.env.TWOFA_SESSION_HOURS) || 12));
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const toB32 = (buf) => { let bits = '', out = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out; };
const fromB32 = (s) => { let bits = ''; for (const c of String(s).replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v >= 0) bits += v.toString(2).padStart(5, '0'); } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
function codeAt(secret, counter) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', fromB32(secret)).update(msg).digest(), o = h[h.length - 1] & 15;
  return String(((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1e6).padStart(6, '0');
}
const seal = (text) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key('secret'), iv); const ct = Buffer.concat([c.update(text, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64'); };
const open = (b64) => { try { const b = Buffer.from(b64, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key('secret'), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); } catch { return ''; } };

const mem = new Map();   // uid -> { on, secret, pending, last }
const fails = new Map(); // uid -> { n, until }
async function state(ctx) {
  let s = mem.get(ctx.uid);
  if (!s) {
    const doc = await fin.secLoad(ctx);
    s = { on: !!doc.on, secret: doc.secret ? open(doc.secret) : '', pending: doc.pending ? open(doc.pending) : '', last: 0 };
    if (doc.on && !s.secret) throw new Error('The authenticator lock is on but its key cannot be read. Check HUB_TOKEN in Render.');
    mem.set(ctx.uid, s);
  }
  return s;
}
const persist = (ctx, s) => fin.secSave(ctx, { on: s.on, secret: s.secret ? seal(s.secret) : '', pending: s.pending ? seal(s.pending) : '', at: Date.now() });

function pass(uid) {
  const exp = Date.now() + SESSION_HOURS * 36e5, body = `${uid}.${exp}`;
  return { session: `${body}.${crypto.createHmac('sha256', key('session')).update(body).digest('base64url')}`, exp };
}
export function passOk(uid, token) {
  const p = String(token || '').split('.');
  if (p.length !== 3 || p[0] !== uid || !(+p[1] > Date.now())) return false;
  const want = crypto.createHmac('sha256', key('session')).update(`${p[0]}.${p[1]}`).digest('base64url');
  return want.length === p[2].length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(p[2]));
}
function check(s, secret, code) {
  code = String(code || '').replace(/\D/g, '');
  if (code.length !== 6) return false;
  const now = Math.floor(Date.now() / 30000);
  for (const c of [now, now - 1, now + 1]) {
    if (c > s.last && crypto.timingSafeEqual(Buffer.from(codeAt(secret, c)), Buffer.from(code))) { s.last = c; return true; } // each code works once
  }
  return false;
}

export async function status(ctx, token) {
  const s = await state(ctx);
  return { enrolled: s.on, unlocked: !s.on || passOk(ctx.uid, token), hours: SESSION_HOURS, ready: READY };
}
/** Is this request allowed through the lock? */
export async function allowed(ctx, token) { const s = await state(ctx); return !s.on || passOk(ctx.uid, token); }

export async function setup(ctx, token, email) {
  if (!READY) throw new Error('Set HUB_TOKEN (32+ characters) in Render first: it protects the authenticator key.');
  const s = await state(ctx);
  if (s.on && !passOk(ctx.uid, token)) throw new Error('Unlock with your current code first.');
  s.pending = toB32(crypto.randomBytes(20));
  await persist(ctx, s);
  const label = encodeURIComponent(`MiniMax OS:${email || 'admin'}`);
  return { secret: s.pending, uri: `otpauth://totp/${label}?secret=${s.pending}&issuer=MiniMax%20OS&algorithm=SHA1&digits=6&period=30` };
}
export async function verify(ctx, code) {
  const f = fails.get(ctx.uid) || { n: 0, until: 0 };
  if (f.until > Date.now()) throw new Error(`Too many wrong codes. Wait ${Math.ceil((f.until - Date.now()) / 60000)} minutes.`);
  const s = await state(ctx);
  let ok = false, first = false;
  if (s.pending && check(s, s.pending, code)) { s.secret = s.pending; s.pending = ''; s.on = true; ok = first = true; await persist(ctx, s); }
  else if (s.on && check(s, s.secret, code)) ok = true;
  if (!ok) { f.n++; if (f.n >= 5) { f.until = Date.now() + 10 * 60000; f.n = 0; } fails.set(ctx.uid, f); throw new Error('Wrong code. Check the 6 digits in your authenticator app.'); }
  fails.delete(ctx.uid);
  return { ...pass(ctx.uid), first, hours: SESSION_HOURS };
}
export async function turnOff(ctx, token, code) {
  const s = await state(ctx);
  if (!s.on) return { enrolled: false };
  if (!passOk(ctx.uid, token) || !check(s, s.secret, code)) throw new Error('Type a fresh code from your authenticator app to turn the lock off.');
  s.on = false; s.secret = ''; s.pending = '';
  await persist(ctx, s);
  return { enrolled: false };
}
