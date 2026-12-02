#!/usr/bin/env node
/* MMM V.I.P area - re-encrypt ONE tool, and touch nothing else.
 *
 * Use this instead of vip-build.mjs when you only changed a tool's HTML.
 * vip-build.mjs REWRITES vip/keys.json from the --codes you pass, which wipes any
 * master-code slot you did not list. This script never opens keys.json at all.
 *
 *   node tools/vip-payload.mjs --key BASE64 --src game-plan=/path/to/MMM_Game_Plan_Builder.html
 *
 *   --key   the content key (32 bytes, base64). Same one member codes already hold.
 *           Your master code's Firestore vipCodes doc carries it in the "key" field.
 *   --src   one or more tool=path pairs (repeat --src). Each writes vip/<tool>/payload.json.
 *
 * The source HTML files must stay OUTSIDE this repo. The repo is public.
 */
import { webcrypto as crypto } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const val = name => { const out = []; args.forEach((a, i) => { if (a === name && args[i + 1]) out.push(args[i + 1]); }); return out; };
const srcs = val('--src').map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; });
const keyArg = val('--key')[0];
if (!keyArg || !srcs.length) { console.error('Need --key BASE64 and at least one --src tool=path'); process.exit(1); }

const keyRaw = new Uint8Array(Buffer.from(keyArg, 'base64'));
if (keyRaw.length !== 32) { console.error('--key must be the 32-byte base64 content key'); process.exit(1); }
const contentKey = await crypto.subtle.importKey('raw', keyRaw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
const b64 = u => Buffer.from(u).toString('base64');

for (const [tool, path] of srcs) {
  const html = readFileSync(path);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, contentKey, gzipSync(html, { level: 9 })));
  // read it straight back, so a bad key can never ship
  const back = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, contentKey, ct);
  if (Buffer.from(back).length !== gzipSync(html, { level: 9 }).length) { console.error('round-trip failed, nothing written'); process.exit(1); }
  const dir = join(ROOT, 'vip', tool); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'payload.json'), JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) }) + '\n');
  console.log(`vip/${tool}/payload.json  ${(html.length / 1024).toFixed(0)} KB -> ${(ct.length / 1024).toFixed(0)} KB encrypted  (round-trip OK)`);
}
console.log('vip/keys.json untouched - every existing code still works.');
