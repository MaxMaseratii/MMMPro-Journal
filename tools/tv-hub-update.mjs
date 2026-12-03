#!/usr/bin/env node
/**
 * TradingView hub · add one encrypted update (no secret needed: it locks with the PUBLIC key in admin/tv/pub.jwk).
 *   node tools/tv-hub-update.mjs <update.json>
 * update.json = { "updated": "YYYY-MM-DD", "totals": {...optional...}, "scripts": { "<script id>": { ...fields to replace... } },
 *                 "add": [ {...whole new script rows...} ] }
 * Fields you may set per script: boosts, views, comments, open, inbox[], bugs[], fix{file,ver,what[],note,status,code}, code, verdict, test, how, job, does, call, whop.
 * Only the admin page can open it (the private key sits inside the encrypted vault). Writes admin/tv/updates/<stamp>.enc + index.json.
 */
import { randomBytes, createCipheriv, publicEncrypt, createPublicKey, constants } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'admin', 'tv');
const src = process.argv[2];
if (!src) { console.error('Usage: tv-hub-update.mjs <update.json>'); process.exit(1); }
const body = readFileSync(src);
const u = JSON.parse(body.toString('utf8'));
if (!u.updated || (!u.scripts && !u.add)) { console.error('update.json needs "updated" and "scripts" or "add".'); process.exit(1); }
const pub = createPublicKey({ key: JSON.parse(readFileSync(join(DIR, 'pub.jwk'), 'utf8')), format: 'jwk' });
const k = randomBytes(32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv);
const d = Buffer.concat([iv, c.update(body), c.final(), c.getAuthTag()]);
const wk = publicEncrypt({ key: pub, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, k);
const name = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + '.enc';
writeFileSync(join(DIR, 'updates', name), JSON.stringify({ k: wk.toString('base64'), d: d.toString('base64') }));
const ip = join(DIR, 'updates', 'index.json');
const idx = existsSync(ip) ? JSON.parse(readFileSync(ip, 'utf8')) : { files: [] };
idx.files.push(name); idx.updated = u.updated;
writeFileSync(ip, JSON.stringify(idx, null, 1) + '\n');
console.log('wrote admin/tv/updates/' + name + ' (' + idx.files.length + ' updates)');
