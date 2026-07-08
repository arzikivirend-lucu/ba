# NOVA AI

Website AI chat dengan streaming response, analisis gambar (vision), pencarian info real-time (Tavily), dan riwayat percakapan — dibangun dengan Node.js, Express, dan Groq API.

## Fitur
- Chat streaming real-time (Server-Sent Events) dengan animasi mengetik
- Upload gambar untuk dianalisis (model vision Groq)
- Pencarian info terkini (berita, cuaca, harga, dll) via Tavily API
- Selalu tahu tanggal & waktu hari ini secara otomatis
- Highlight otomatis untuk informasi penting dalam jawaban
- Ganti model AI langsung dari dropdown
- Riwayat chat tersimpan di localStorage, dengan tombol hapus per percakapan
- Selalu mulai chat baru setiap website dibuka
- UI dark theme modern dengan animasi glassmorphism

## Cara Menjalankan Lokal

1. Install dependencies:
   ```
   npm install
   ```

2. Salin `.env.example` menjadi `.env`, lalu isi API key:
   ```
   GROQ_API_KEY=gsk_xxxxxxxxxxxx
   TAVILY_API_KEY=tvly-xxxxxxxxxxxx
   ```
   - Groq API key gratis: https://console.groq.com/keys
   - Tavily API key gratis: https://tavily.com

3. Jalankan server:
   ```
   npm start
   ```

4. Buka browser ke `http://localhost:3000`

---

## Push ke GitHub

Jalankan perintah berikut di folder project (lewat Git Bash / terminal):

```bash
# 1. Inisialisasi git (lewati kalau sudah pernah git init)
git init

# 2. Tambahkan semua file (node_modules & .env otomatis diabaikan lewat .gitignore)
git add .

# 3. Commit pertama
git commit -m "Initial commit - NOVA AI"

# 4. Buat repo baru di github.com (lewat browser), JANGAN centang "Add README"
#    lalu ganti URL di bawah ini dengan URL repo kamu

git branch -M main
git remote add origin https://github.com/USERNAME_KAMU/NAMA_REPO.git
git push -u origin main
```

Ganti `USERNAME_KAMU` dan `NAMA_REPO` sesuai repo GitHub yang kamu buat. Kalau diminta login, gunakan Personal Access Token (bukan password akun) — bisa dibuat di GitHub → Settings → Developer settings → Personal access tokens.

Kalau repo sudah pernah dibuat sebelumnya dan sudah ada remote, cukup:
```bash
git add .
git commit -m "Update fitur"
git push
```

---

## Deploy ke Vercel

1. Buka https://vercel.com dan login (bisa pakai akun GitHub)
2. Klik **Add New → Project**
3. Pilih repo GitHub yang barusan di-push
4. Di bagian **Environment Variables**, tambahkan:

   | Key | Value |
   |---|---|
   | `GROQ_API_KEY` | API key Groq kamu |
   | `TAVILY_API_KEY` | API key Tavily kamu |

5. Klik **Deploy** — tunggu sampai selesai
6. Website akan online di `nama-project.vercel.app`

File `vercel.json` di root project sudah disiapkan agar Vercel tahu cara menjalankan `server.js` sebagai serverless function, jadi tidak perlu setting tambahan.

### Update setelah deploy pertama
Setiap kali push ke branch `main` di GitHub, Vercel otomatis re-deploy versi terbaru. Tidak perlu deploy manual lagi.

---

## Struktur Project
```
ai-chat-app/
├── server.js          # Express server + Groq API + Tavily search
├── package.json
├── vercel.json        # Konfigurasi deploy Vercel
├── .gitignore
├── .env.example
└── public/
    ├── index.html     # UI chat (CSS & JS sudah digabung di file ini)
    └── assets/
        └── logo-icon.png
```

## Model yang Digunakan
- Text: `llama-3.3-70b-versatile` (default), `llama-3.1-8b-instant` (cepat)
- Vision (gambar): `meta-llama/llama-4-scout-17b-16e-instruct`

Model otomatis berpindah ke mode vision saat ada gambar yang diunggah, apa pun model teks yang sedang dipilih.
