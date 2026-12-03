// Encrypt the TradingView hub data. Key K is random (kept in /home/claude/.tvkey), and K is wrapped with a key
// derived from the admin master code (PBKDF2-SHA256, 600k rounds). Only the admin login can read the master code.
import { randomBytes, createCipheriv, pbkdf2Sync } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const OUT = '/home/claude/mmmpro-journal/admin/tv/';
mkdirSync(OUT, { recursive: true });
const KP = '/home/claude/.tvkey';
if (!existsSync(KP)) writeFileSync(KP, randomBytes(32).toString('base64'), { mode: 0o600 });
const K = Buffer.from(readFileSync(KP, 'utf8').trim(), 'base64');
const gcm = (key, buf) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv); return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]); };
writeFileSync(OUT + 'vault.enc', gcm(K, readFileSync('/home/claude/tv/hub.json')));
const master = process.env.MMM_MASTER.toUpperCase().replace(/[^A-Z0-9]/g, '');
const salt = randomBytes(16), ITER = 600000;
const W = pbkdf2Sync(master, salt, ITER, 32, 'sha256');
writeFileSync(OUT + 'key.wrap', JSON.stringify({ v: 1, iter: ITER, salt: salt.toString('base64'), k: gcm(W, K).toString('base64') }));
console.log('vault.enc', readFileSync(OUT + 'vault.enc').length, 'bytes · key.wrap written');
