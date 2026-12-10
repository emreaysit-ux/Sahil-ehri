// Sahil Şehri — oyun sayfasını sunar ve Online oyuncuların konumlarını birbirine iletir.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 32;
// index.html 'public' klasöründe ya da ana klasörde olabilir
const PAGE_PATH = [path.join(__dirname, 'public', 'index.html'), path.join(__dirname, 'index.html')].find(p => fs.existsSync(p));
if (!PAGE_PATH) { console.error('index.html bulunamadı! public/index.html ya da index.html yükle.'); process.exit(1); }
const PAGE = fs.readFileSync(PAGE_PATH);

const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200); res.end('ok'); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(PAGE);
});

// Oyuncunun gönderebileceği alanlar ve türleri
const FIELDS = { x: 'n', z: 'n', y: 'n', a: 'n', p: 'n', b: 'n', h: 'n', ph: 'n', hc: 'n', hp: 'n', c: 's', cc: 's', nm: 's', rd: 's', se: 'n' };
const clean = d => {
  const out = {};
  if (!d || typeof d !== 'object' || Array.isArray(d)) return out;
  for (const k of Object.keys(FIELDS)) {
    if (!(k in d)) continue;
    const v = d[k];
    if (FIELDS[k] === 'n' && typeof v === 'number' && Number.isFinite(v)) out[k] = Math.max(-100000, Math.min(100000, v));
    if (FIELDS[k] === 's' && typeof v === 'string') out[k] = v.replace(/[\u0000-\u001f]/g, '').slice(0, 24);
  }
  return out;
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
const clients = new Map();
let nextId = 1;

wss.on('connection', ws => {
  if (clients.size >= MAX_PLAYERS) { ws.close(1013, 'Oda dolu'); return; }
  const c = { ws, id: nextId++, d: {}, alive: true, count: 0, window: Date.now() };
  clients.set(c.id, c);
  ws.send(JSON.stringify({ t: 'hi', id: c.id }));
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', buf => {
    const now = Date.now();
    if (now - c.window > 1000) { c.window = now; c.count = 0; }
    if (++c.count > 40) return; // saniyede en fazla 40 mesaj
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (m && m.t === 'p') Object.assign(c.d, clean(m.d));
  });
  ws.on('close', () => clients.delete(c.id));
  ws.on('error', () => clients.delete(c.id));
});

// Saniyede 10 kez herkesin durumunu herkese gönder
setInterval(() => {
  if (!clients.size) return;
  const msg = JSON.stringify({ t: 'peers', list: [...clients.values()].map(c => ({ id: c.id, d: c.d })) });
  for (const c of clients.values()) if (c.ws.readyState === 1) c.ws.send(msg);
}, 100);

// Kopan bağlantıları temizle
setInterval(() => {
  for (const c of clients.values()) {
    if (!c.alive) { c.ws.terminate(); clients.delete(c.id); continue; }
    c.alive = false; try { c.ws.ping(); } catch {}
  }
}, 30000);

server.listen(PORT, () => console.log(`Sahil Şehri ${PORT} portunda çalışıyor`));
