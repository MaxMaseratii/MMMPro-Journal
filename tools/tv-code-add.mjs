#!/usr/bin/env node
/**
 * Pine code archive · save one version of one script, ENCRYPTED (this repo is public).
 * It locks with the PUBLIC key in admin/tv/pub.jwk, so no secret is needed to add. Only the admin login can open it.
 *
 *   node tools/tv-code-add.mjs --json <tool-result.json> [--id <TradingView short id>] [--access "open source|protected|invite-only"] [--date YYYY-MM-DD] [--from tradingview]
 *   node tools/tv-code-add.mjs --file <code.pine> --name "<title>" --ver <12.0> [--pub "PUB;…"] [--id <short id>] [--access …] [--date …] [--from project]
 *
 * --json takes the raw answer of the TradingView tool get-pine-script-source ({script_id, name, version, source}).
 * A version whose code is already saved for that script (same fingerprint) is skipped, so running twice is safe.
 * Writes admin/tv/code/<key>/<version>-<fingerprint>.enc and the plain list admin/tv/code/index.json (names, versions, sizes; never code).
 */
import { randomBytes, createCipheriv, publicEncrypt, createPublicKey, createHash, constants } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'admin', 'tv');
const A = {}; for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const die = m => { console.error(m); process.exit(1); };

let code, name = A.name, ver = A.ver, pub = A.pub || '';
if (A.json) {
  const j = JSON.parse(readFileSync(A.json, 'utf8'));
  if (!j.source) die('That JSON has no "source". TradingView did not return the code (access: ' + (j.access || '?') + ').');
  code = j.source; name = name || j.name || j.title; ver = ver || j.version || j.last_version; pub = pub || j.script_id || '';
} else if (A.file) code = readFileSync(A.file, 'utf8');
else die('Usage: tv-code-add.mjs --json <result.json> | --file <code.pine> --name "<title>" --ver <n>   (see the top of this file)');
if (!name || !ver) die('Need --name and --ver.');
code = code.replace(/\r\n/g, '\n');
if (code.trim().length < 40 || !/\/\/\s*@version|indicator\s*\(|strategy\s*\(|library\s*\(/.test(code)) die('This does not look like Pine code. Nothing saved.');

const key = (A.id || pub.replace(/^PUB;/, '') || name).replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 60);
const sha = createHash('sha256').update(code).digest('hex');
const ip = join(DIR, 'code', 'index.json');
const idx = existsSync(ip) ? JSON.parse(readFileSync(ip, 'utf8')) : { note: 'Plain list of the Pine code versions saved in this folder. The code itself is in the .enc files, readable only from the admin login.', updated: '', scripts: [] };
let s = idx.scripts.find(x => x.key === key || (pub && x.pub === pub) || (A.id && x.id === A.id));
if (!s) { s = { key, id: A.id || '', pub, name, access: A.access || '', versions: [] }; idx.scripts.push(s); }
if (A.id && !s.id) s.id = A.id; if (pub && !s.pub) s.pub = pub; if (A.access) s.access = A.access; s.name = name;
if (s.versions.some(v => v.sha === sha)) { console.log('already saved: ' + name + ' v' + ver + ' (same code). Nothing to do.'); process.exit(0); }

const date = A.date || new Date().toISOString().slice(0, 10);
const body = Buffer.from(JSON.stringify({ key: s.key, id: s.id, pub: s.pub, name, ver: String(ver), date, from: A.from || (A.json ? 'tradingview' : 'project'), code }), 'utf8');
const pk = createPublicKey({ key: JSON.parse(readFileSync(join(DIR, 'pub.jwk'), 'utf8')), format: 'jwk' });
const k = randomBytes(32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv);
const d = Buffer.concat([iv, c.update(body), c.final(), c.getAuthTag()]);
const wk = publicEncrypt({ key: pk, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, k);
const f = s.key + '/' + String(ver).replace(/[^A-Za-z0-9._-]+/g, '-') + '-' + sha.slice(0, 8) + '.enc';
mkdirSync(join(DIR, 'code', s.key), { recursive: true });
writeFileSync(join(DIR, 'code', f), JSON.stringify({ k: wk.toString('base64'), d: d.toString('base64') }));
s.versions.push({ v: String(ver), d: date, f, chars: code.length, lines: code.split('\n').length, sha: sha.slice(0, 16), from: A.from || (A.json ? 'tradingview' : 'project') });
s.versions.sort((a, b) => (parseFloat(a.v) || 0) - (parseFloat(b.v) || 0) || a.d.localeCompare(b.d));
idx.updated = new Date().toISOString().slice(0, 10);
idx.scripts.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(ip, JSON.stringify(idx, null, 1) + '\n');
console.log('saved ' + name + ' v' + ver + ' · ' + code.split('\n').length + ' lines · admin/tv/code/' + f);
