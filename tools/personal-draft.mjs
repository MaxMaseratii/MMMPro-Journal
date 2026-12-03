#!/usr/bin/env node
/**
 * MMM Personal Strategy · PRIVATE draft page (/admin/personal/) and the "push to members" step.
 *
 *   node tools/personal-draft.mjs pack --key "$PERSONAL_KEY"   members code + personal-src/draft.js -> admin/personal/bundle.enc
 *   node tools/personal-draft.mjs push --key "$PERSONAL_KEY"   draft.js is added to the members page (mmm-personal/bundle.enc)
 *
 * Nothing reaches paying members until "push" is run. personal-src/ is git-ignored (this repo is public).
 */
import { randomBytes, createCipheriv } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'personal-src');
const a = process.argv.slice(2), mode = a[0];
const keyB64 = (a.indexOf('--key') >= 0 ? a[a.indexOf('--key') + 1] : null) || process.env.PERSONAL_KEY;
if (!['pack', 'push'].includes(mode) || !keyB64) { console.error('Usage: personal-draft.mjs pack|push --key "<base64 key>"'); process.exit(1); }
const KEY = Buffer.from(keyB64, 'base64');
if (KEY.length !== 32) { console.error('--key must decode to 32 bytes.'); process.exit(1); }
const enc = (buf) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', KEY, iv); return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]); };
const rest = existsSync(join(SRC, 'bundle.json')) ? JSON.parse(readFileSync(join(SRC, 'bundle.json'), 'utf8')) : {};
const live = readFileSync(join(SRC, 'bundle.js'), 'utf8');
const draftPath = join(SRC, 'draft.js');
const draft = existsSync(draftPath) ? readFileSync(draftPath, 'utf8') : '';
const write = (dir, js) => { mkdirSync(join(ROOT, dir), { recursive: true }); writeFileSync(join(ROOT, dir, 'bundle.enc'), enc(Buffer.from(JSON.stringify({ ...rest, js }), 'utf8'))); console.log(dir + '/bundle.enc  ' + js.length + ' chars'); };
if (mode === 'pack') write('admin/personal', live + '\n' + draft);
else {
  if (!draft.trim()) { console.log('Nothing to push: draft.js is empty.'); process.exit(0); }
  const merged = live + '\n' + draft;
  writeFileSync(join(SRC, 'bundle.js'), merged); writeFileSync(draftPath, '');
  write('mmm-personal', merged); write('admin/personal', merged);
  console.log('Pushed: members now see the draft.');
}
