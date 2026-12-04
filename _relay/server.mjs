// Binance relay (runs on Render in Frankfurt, because Binance refuses US servers).
// It holds no keys. The Money tab engine signs each read-only request itself;
// this relay only passes allowed GET requests on to api.binance.com and returns the answer.
import http from 'node:http';

const ALLOWED = new Set([
  '/api/v3/account',                               // balances
  '/sapi/v1/capital/deposit/hisrec',               // crypto deposits
  '/sapi/v1/capital/withdraw/history',             // withdrawals
  '/sapi/v1/pay/transactions',                     // Binance Pay
  '/sapi/v1/c2c/orderMatch/listUserOrderHistory',  // P2P orders
  '/sapi/v1/fiat/orders',                          // card / bank deposits and withdrawals
  '/api/v3/ticker/price',                          // coin prices
]);

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/health') { res.end('ok'); return; }
  const path = u.pathname.replace(/^\/binance/, '');
  if (req.method !== 'GET' || !ALLOWED.has(path)) { res.writeHead(404); res.end('{"error":"not allowed"}'); return; }
  try {
    const key = req.headers['x-mbx-apikey'];
    const r = await fetch('https://api.binance.com' + path + u.search, { headers: key ? { 'X-MBX-APIKEY': String(key) } : {} });
    res.writeHead(r.status, { 'Content-Type': 'application/json' });
    res.end(await r.text());
  } catch (e) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'relay could not reach Binance: ' + e.message }));
  }
}).listen(process.env.PORT || 10000, () => console.log('binance relay up'));
