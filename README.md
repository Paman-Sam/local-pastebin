# 📋 Local PasteBin

Self-hosted pastebin sederhana dengan Node.js + SQLite. Tidak butuh database eksternal, tidak butuh akun, langsung jalan.

## ✨ Fitur

- Simpan & bagikan code/teks dengan link pendek unik (8 karakter)
- Syntax highlighting untuk 20+ bahasa (powered by highlight.js)
- Opsi expiry: 10 menit, 1 jam, 1 hari, 7 hari, atau selamanya
- Halaman "Raw" untuk akses teks mentah
- Clone paste yang sudah ada
- Halaman recent pastes
- Auto-cleanup paste yang sudah expired
- Ringan — satu file SQLite, zero external services

## 🚀 Cara Menjalankan

### Prasyarat
- Node.js >= 18
- npm

### Install & Jalankan

```bash
git clone https://github.com/username/local-pastebin
cd local-pastebin
npm install
npm start
```

Buka browser ke `http://localhost:3000`

### Development Mode (auto-reload)

```bash
npm run dev
```

### Ubah Port

```bash
PORT=8080 npm start
```

## 📁 Struktur Proyek

```
local-pastebin/
├── src/
│   ├── server.js      # Express server & routes
│   └── db.js          # SQLite setup & prepared statements
├── public/
│   └── style.css      # CSS styling
├── pastes.db          # Database (auto-created)
└── package.json
```

## 🔧 Konfigurasi

Edit `src/server.js` untuk:
- Menambah/hapus bahasa yang didukung → array `LANGUAGES`
- Menambah opsi expiry → objek `EXPIRE_OPTIONS`
- Mengubah jumlah recent pastes → query `recent` di `db.js`

## 🌐 Deploy

### Railway / Render / Fly.io
Langsung push ke GitHub dan connect ke platform pilihan. Pastikan set environment variable `PORT` sesuai kebutuhan.

### VPS dengan PM2

```bash
npm install -g pm2
pm2 start src/server.js --name pastebin
pm2 save && pm2 startup
```

### Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 3000
CMD ["node", "src/server.js"]
```

## 📄 API Endpoints

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | Form buat paste baru |
| POST | `/paste` | Simpan paste, redirect ke hasilnya |
| GET | `/:id` | Lihat paste dengan syntax highlight |
| GET | `/raw/:id` | Lihat paste sebagai plain text |
| GET | `/recent` | Daftar 20 paste terbaru |

## License

MIT
"# local-pastebin" 
