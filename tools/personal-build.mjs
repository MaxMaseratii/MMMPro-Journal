#!/usr/bin/env node
/**
 * MMM Personal Strategy page · unpack / pack the encrypted content.
 *
 *   node tools/personal-build.mjs unpack --key "$PERSONAL_KEY"
 *   node tools/personal-build.mjs pack   --key "$PERSONAL_KEY"
 *
 * The key is the SAME base64 32-byte key as Render → Environment → PERSONAL_KEY.
 * It never leaves your machine: unpack writes plain files, you (or anyone) edit them, pack puts them back.
 *
 * unpack  mmm-personal/bundle.enc      -> personal-src/bundle.js   (the page code, defines window.MMMOne)
 *                                      -> personal-src/bundle.json (every other key of the bundle, if any)
 *         mmm-personal/img/*.png.enc   -> personal-src/img/*.png
 *
 * pack    personal-src/bundle.js (+ bundle.json) -> mmm-personal/bundle.enc
 *         personal-src/img/*.png                 -> mmm-personal/img/*.png.enc   (only files you changed or added)
 *
 * Format (same as the page): [12-byte random IV][AES-256-GCM ciphertext+tag].
 * --only <a,b>   pack just these image names (without .png). Default: every png in personal-src/img.
 * --no-img       skip images entirely.
 */
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENC = join(ROOT, 'mmm-personal');
const SRC = join(ROOT, 'personal-src');
const a = process.argv.slice(2);
const mode = a[0];
const val = (f) => { const i = a.indexOf(f); return i < 0 ? null : a[i + 1]; };
const has = (f) => a.includes(f);

if (!['unpack', 'pack'].includes(mode)) { console.error('First argument must be unpack or pack. See the top of this file.'); process.exit(1); }
const keyB64 = val('--key') || process.env.PERSONAL_KEY;
if (!keyB64) { console.error('Need --key "<base64 key>" (or PERSONAL_KEY in the environment).'); process.exit(1); }
const KEY = Buffer.from(keyB64, 'base64');
if (KEY.length !== 32) { console.error(`--key must decode to 32 bytes; got ${KEY.length}.`); process.exit(1); }

const dec = (buf) => {
  const iv = buf.subarray(0, 12), tag = buf.subarray(buf.length - 16), body = buf.subarray(12, buf.length - 16);
  const d = createDecipheriv('aes-256-gcm', KEY, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]);
};
const enc = (buf) => {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', KEY, iv);
  return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]);
};

if (mode === 'unpack') {
  let bundle;
  try { bundle = JSON.parse(dec(readFileSync(join(ENC, 'bundle.enc'))).toString('utf8')); }
  catch (e) { console.error('Could not open bundle.enc. Wrong key? (' + e.message + ')'); process.exit(1); }
  mkdirSync(join(SRC, 'img'), { recursive: true });
  const { js = '', ...rest } = bundle;
  writeFileSync(join(SRC, 'bundle.js'), js);
  writeFileSync(join(SRC, 'bundle.json'), JSON.stringify(rest, null, 2) + '\n');
  console.log(`bundle.js   ${js.length} chars`);
  console.log(`bundle.json other keys: ${Object.keys(rest).join(', ') || '(none)'}`);
  if (!has('--no-img')) {
    let ok = 0, bad = 0;
    for (const f of readdirSync(join(ENC, 'img')).filter((x) => x.endsWith('.enc'))) {
      try { writeFileSync(join(SRC, 'img', f.replace(/\.enc$/, '')), dec(readFileSync(join(ENC, 'img', f)))); ok++; }
      catch { console.error('  could not open ' + f); bad++; }
    }
    console.log(`images: ${ok} opened${bad ? `, ${bad} failed` : ''} -> personal-src/img/`);
  }
  console.log('\nEdit personal-src/bundle.js, then: node tools/personal-build.mjs pack --key "..."');
} else {
  if (!existsSync(join(SRC, 'bundle.js'))) { console.error('personal-src/bundle.js is missing. Run unpack first.'); process.exit(1); }
  const rest = existsSync(join(SRC, 'bundle.json')) ? JSON.parse(readFileSync(join(SRC, 'bundle.json'), 'utf8')) : {};
  const js = readFileSync(join(SRC, 'bundle.js'), 'utf8');
  writeFileSync(join(ENC, 'bundle.enc'), enc(Buffer.from(JSON.stringify({ ...rest, js }), 'utf8')));
  console.log(`bundle.enc written (${js.length} chars of page code)`);
  if (!has('--no-img')) {
    const only = val('--only') ? val('--only').split(',').map((s) => s.trim().replace(/\.png$/, '')) : null;
    let n = 0;
    const dir = join(SRC, 'img');
    if (existsSync(dir)) for (const f of readdirSync(dir).filter((x) => x.endsWith('.png'))) {
      if (only && !only.includes(f.replace(/\.png$/, ''))) continue;
      writeFileSync(join(ENC, 'img', f + '.enc'), enc(readFileSync(join(dir, f)))); n++;
    }
    console.log(`images re-encrypted: ${n}`);
  }
  console.log('\nNow: git add -A && git commit -m "personal page update" && git push');
}
