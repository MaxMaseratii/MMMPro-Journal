// MMM Personal Strategy page (maxmaserati.com/mmm-personal/): who may open it.
// The page content is stored ENCRYPTED in the public repo (AES-256-GCM). This route hands the key only to a
// logged-in maxmaserati.com user whose email has a paying Whop membership of:
//   1. "MMM Personal Strategy · Read Access"
//      - Monthly ($10 first month, then $4.99 / 30 days): active or trialing, or past due for at most GRACE_DAYS after
//        the renewal date (5 days to pay). Canceled / expired = locked; joining again costs the $10 again (Whop).
//      - Lifetime ($100 once): always open.
//   2. "MMM Pro" (the indicator, which now carries MMM ONE, edges M1-M7): no extra payment. Paying members open the
//      page (active, or past due inside the same 5-day grace). The free trial does NOT open it: the page opens with
//      the first real payment. Canceled / expired = locked.
// Needs on the engine (Render → Environment): WHOP_API_KEY (already there) and PERSONAL_KEY (the page key, base64).
// Optional: PERSONAL_PRO_PRODUCT_IDS = comma-separated Whop product ids that also open the page (default: MMM Pro).
const BASE = process.env.WHOP_API_BASE || 'https://api.whop.com/api/v1';
const ACCOUNT = process.env.WHOP_ACCOUNT_ID || 'biz_OTKPglmes94RKy';
export const PRODUCT = process.env.PERSONAL_PRODUCT_ID || 'prod_UbCnTuFHcSqmu';
export const PRO_PRODUCTS = String(process.env.PERSONAL_PRO_PRODUCT_IDS ?? 'prod_JcPIxTvG8CHL4')
  .split(',').map((x) => x.trim()).filter((x) => /^prod_[A-Za-z0-9]+$/.test(x));
const GRACE_DAYS = Number(process.env.PERSONAL_GRACE_DAYS || 5);
const DAY = 864e5;
let cache = { at: 0, list: null };

export const personalReady = () => Boolean(process.env.WHOP_API_KEY && process.env.PERSONAL_KEY);
export const personalKey = () => process.env.PERSONAL_KEY;

async function page(product, after) {
  const url = new URL(BASE + '/memberships');
  url.searchParams.set('account_id', ACCOUNT);
  url.searchParams.set('product_id', product);
  url.searchParams.set('first', '100');
  if (after) url.searchParams.set('after', after);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.WHOP_API_KEY}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Whop answered ${res.status}`);
  return res.json();
}

// Every membership of the page product and of MMM Pro. Each one is tagged with the product it belongs to.
async function memberships() {
  if (cache.list && Date.now() - cache.at < 60e3) return cache.list;
  const out = [];
  for (const product of [PRODUCT, ...PRO_PRODUCTS.filter((x) => x !== PRODUCT)]) {
    let after = null;
    for (let i = 0; i < 50; i++) {
      const j = await page(product, after);
      out.push(...(j.data || []).map((m) => ({ ...m, _product: product })));
      if (!j.page_info?.has_next_page) break;
      after = j.page_info.end_cursor;
    }
  }
  cache = { at: Date.now(), list: out };
  return out;
}

const emailOf = (m) => String(m.user?.email || m.email || m.member?.email || '').toLowerCase();
const ts = (v) => (v == null ? NaN : typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v));

// One membership → { open, why, until }
export function judge(m, now = Date.now()) {
  const st = String(m.status || '');
  const end = ts(m.renewal_period_end ?? m.current_period_end);
  // MMM Pro: paying members only. A free trial has not paid yet.
  if (m._product && PRO_PRODUCTS.includes(m._product) && m._product !== PRODUCT) {
    if (st === 'active') return { open: true, why: 'pro', until: Number.isFinite(end) ? end : null };
    if (st === 'past_due' && Number.isFinite(end) && now < end + GRACE_DAYS * DAY) return { open: true, why: 'grace', until: end + GRACE_DAYS * DAY };
    return { open: false, why: st === 'trialing' ? 'pro_trial' : st || 'none', until: null };
  }
  const oneTime = !m.renewal_period_end && !m.current_period_end;
  if (st === 'completed' || (oneTime && (st === 'active' || st === 'completed'))) return { open: true, why: 'lifetime', until: null };
  if (st === 'active' || st === 'trialing') return { open: true, why: m.cancel_at_period_end ? 'canceling' : 'monthly', until: Number.isFinite(end) ? end : null };
  if (st === 'past_due' && Number.isFinite(end) && now < end + GRACE_DAYS * DAY) return { open: true, why: 'grace', until: end + GRACE_DAYS * DAY };
  return { open: false, why: st || 'none', until: null };
}

// The admin center's own admin list lives in the MMM Test Mailer (Apps Script, Script property ADMIN_EMAILS).
// Ask it with the user's own Firebase token, so every admin who can open /admin/ also opens this page without paying.
const MAILER = process.env.MMM_TEST_MAIL_URL || 'https://script.google.com/macros/s/AKfycbxCEhB8tVKIFFIckhz8PyEdd5uOEtCkmtbJAg7wlNJuHOOF6Az4SyqlWDjxqe2qPjeNHQ/exec';
const adminSeen = new Map();
async function mailerAdmin(email, idToken) {
  const hit = adminSeen.get(email);
  if (hit && Date.now() - hit < 6 * 36e5) return true;
  if (!idToken) return false;
  try {
    const res = await fetch(MAILER, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'admin', idToken }), redirect: 'follow', signal: AbortSignal.timeout(45000) });
    const j = await res.json();
    if (j && j.ok) { adminSeen.set(email, Date.now()); return true; }
  } catch { /* the Apps Script did not answer: fall back to the Whop check */ }
  return false;
}

export async function access(email, admins = [], idToken = null) {
  email = String(email || '').toLowerCase();
  if (admins.includes(email) || adminSeen.has(email)) return { open: true, why: 'admin', until: null };
  let mine = [], whopErr = null;
  try { mine = (await memberships()).filter((m) => emailOf(m) === email); } catch (e) { whopErr = e; }
  const best = mine.map((m) => judge(m)).sort((a, b) => Number(b.open) - Number(a.open) || (b.why === 'lifetime') - (a.why === 'lifetime'))[0];
  if (best && best.open) return best;
  if (await mailerAdmin(email, idToken)) return { open: true, why: 'admin', until: null };
  if (whopErr) throw whopErr;
  return best || { open: false, why: 'none', until: null };
}

export function bust() { cache = { at: 0, list: null }; }
