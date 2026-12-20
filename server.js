// سيرفر بسيط بدون أي مكتبات. محتاج Node 18 أو أحدث.
const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE = 'https://fantasy.premierleague.com/api';
const TTL = 5 * 60 * 1000; // كاش ٥ دقايق عشان منضغطش على FPL
const cache = {};

async function getFpl(p) {
  const hit = cache[p];
  if (hit && Date.now() - hit.t < (p.includes('/live/') ? 60000 : TTL)) return hit.d;
  const r = await fetch(BASE + p, { headers: { 'User-Agent': 'Mozilla/5.0 fpl-helper' } });
  if (!r.ok) { const e = new Error('FPL ' + r.status); e.status = r.status; throw e; }
  const d = await r.text();
  cache[p] = { t: Date.now(), d };
  return d;
}

const ROUTES = { '/api/bootstrap': '/bootstrap-static/', '/api/fixtures': '/fixtures/?future=1' };

function fplPath(url) {
  if (ROUTES[url]) return ROUTES[url];
  let m = url.match(/^\/api\/entry\/(\d{1,9})$/);
  if (m) return '/entry/' + m[1] + '/';
  m = url.match(/^\/api\/picks\/(\d{1,9})\/(\d{1,2})$/);
  if (m) return '/entry/' + m[1] + '/event/' + m[2] + '/picks/';
  m = url.match(/^\/api\/live\/(\d{1,2})$/);
  if (m) return '/event/' + m[1] + '/live/';
  m = url.match(/^\/api\/league\/(\d{1,9})$/);
  if (m) return '/leagues-classic/' + m[1] + '/standings/';
  return null;
}

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  const p = fplPath(url);
  if (p) {
    try {
      const body = await getFpl(p);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(body);
    } catch (e) {
      res.writeHead(e.status === 404 ? 404 : 502, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }
  const file = path.join(__dirname, 'public', url === '/' ? 'index.html' : path.basename(url));
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain' });
    res.end(data);
  });
}).listen(process.env.PORT || 3000, () => console.log('شغال على http://localhost:' + (process.env.PORT || 3000)));
