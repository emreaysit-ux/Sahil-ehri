# Sahil Şehri — Render'a yükleme

## 1. GitHub'a yükle
1. github.com'da yeni bir depo (repository) aç, örneğin `sahil-sehri`.
2. "Add file → Upload files" ile şunları yükle: `package.json`, `server.js`, `.gitignore`, `README.md` ve `public` klasörü (içinde `index.html`).
   (node_modules klasörünü yükleme, Render kendisi kurar.)

## 2. Render'da Web Service aç
1. render.com → New → **Web Service** → GitHub deposunu seç.
2. Ayarlar:
   - Runtime: **Node**
   - Build Command: `npm install`
   - Start Command: `node server.js`
   - Instance Type: **Starter** ($7/ay — uyumaz, Online hep açık kalır)
3. Create Web Service. Birkaç dakika sonra `https://sahil-sehri-xxxx.onrender.com` gibi bir adres verir.

## 3. Oyna
Adresi aç, "Online adın" kutusuna adını yaz, **Online**'a bas.
Arkadaşın aynı adresi açınca birbirinizi görürsünüz.

## Güncelleme
Oyunu değiştirince GitHub'da `public/index.html` dosyasını yenisiyle değiştir; Render otomatik yeniden yükler.

Not: Free instance 15 dakika boşta kalınca uyur; ilk açılış ~1 dakika sürebilir.
