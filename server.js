// Sahil Şehri — oyun sayfasını sunar ve Online oyuncuları birbirine bağlar.
// Bir oyuncu "ev sahibi" olur: şehirdeki arabaları ve yayaları o yönetir, herkese o gönderir.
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

// Oyuncunun durumunda izin verilen alanlar
const FIELDS = { x: 'n', z: 'n', y: 'n', a: 'n', p: 'n', b: 'n', h: 'n', ph: 'n', hc: 'n', hp: 'n', c: 's', cc: 's', nm: 's', rd: 's', se: 'n', ws: 'n', pc: 's', ct: 's', fd: 's' };
const MAXLEN = { pc: 200, fd: 200 };
const clean = d => {
  const out = {};
  if (!d || typeof d !== 'object' || Array.isArray(d)) return out;
  for (const k of Object.keys(FIELDS)) {
    if (!(k in d)) continue;
    const v = d[k];
    if (FIELDS[k] === 'n' && typeof v === 'number' && Number.isFinite(v)) out[k] = Math.max(-100000, Math.min(100000, v));
    if (FIELDS[k] === 's' && typeof v === 'string') out[k] = v.replace(/[\u0000-\u001f]/g, '').slice(0, MAXLEN[k] || 24);
  }
  return out;
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 65536 });
const clients = new Map();
let nextId = 1, hostId = 0;

const send = (c, obj) => { if (c.ws.readyState === 1) c.ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
const toOthers = (from, str) => { for (const c of clients.values()) if (c.id !== from && c.ws.readyState === 1) c.ws.send(str); };
// Ev sahibi: en eski bağlı oyuncu. Ayrılırsa sıradaki devralır.
const pickHost = () => {
  const ids = [...clients.keys()].sort((a, b) => a - b);
  const h = ids.length ? ids[0] : 0;
  if (h !== hostId) { hostId = h; const msg = JSON.stringify({ t: 'host', id: hostId }); for (const c of clients.values()) send(c, msg); }
};

wss.on('connection', ws => {
  if (clients.size >= MAX_PLAYERS) { ws.close(1013, 'Oda dolu'); return; }
  const c = { ws, id: nextId++, d: {}, alive: true, win: Date.now(), cnt: { p: 0, e: 0, w: 0, r: 0 } };
  clients.set(c.id, c);
  send(c, { t: 'hi', id: c.id });
  send(c, { t: 'host', id: hostId || c.id });
  pickHost();
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', buf => {
    const now = Date.now();
    if (now - c.win > 1000) { c.win = now; c.cnt = { p: 0, e: 0, w: 0, r: 0 }; }
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'p') { if (++c.cnt.p > 40) return; Object.assign(c.d, clean(m.d)); return; }
    // olaylar (ateş izi, patlama): herkese
    if (m.t === 'e') { if (++c.cnt.e > 20 || !Array.isArray(m.l)) return; toOthers(c.id, JSON.stringify({ t: 'e', from: c.id, l: m.l.slice(0, 40) })); return; }
    // dünya (arabalar, yayalar): sadece ev sahibinden, diğer herkese
    if (m.t === 'w') { if (c.id !== hostId || ++c.cnt.w > 12 || !m.d || typeof m.d !== 'object') return; toOthers(c.id, JSON.stringify({ t: 'w', d: m.d })); return; }
    // istek (arabaya bindim, yayaya çarptım...): sadece ev sahibine
    if (m.t === 'r') { if (++c.cnt.r > 20 || !m.d || typeof m.d !== 'object') return; const h = clients.get(hostId); if (h && h.id !== c.id) send(h, { t: 'r', from: c.id, d: m.d }); return; }
  });
  const bye = () => { if (clients.delete(c.id)) pickHost(); };
  ws.on('close', bye);
  ws.on('error', bye);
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
  pickHost();
}, 30000);

server.listen(PORT, () => console.log(`Sahil Şehri ${PORT} portunda çalışıyor`));
