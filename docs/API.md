# REST API Reference — Smart Academic AI

Semua endpoint selain `/api/health`, `/api/auth/login`, dan `/api/auth/demo-session` memerlukan header:
`Authorization: Bearer <JWT_TOKEN>`

## Autentikasi & RBAC
- `POST /api/auth/login` — Login dengan email dan password (`bcryptjs` + `JWT`).
- `POST /api/auth/demo-session` — Memulai sesi demo untuk peran `Administrator`, `Petugas Akademik`, atau `Viewer`.
- `GET /api/auth/me` — Mengambil identitas user aktif.
- `GET /api/auth/users` — Daftar pengguna (khusus `Administrator`).
- `POST /api/auth/users` — Tambah pengguna baru (khusus `Administrator`).

## Data Master
- `GET/POST/PUT/DELETE /api/master/dosen`
- `GET/POST/PUT/DELETE /api/master/kelas`
- `GET/POST/PUT/DELETE /api/master/mata-kuliah`
- `GET/POST/PUT/DELETE /api/master/ruangan`

## Smart Roster
- `GET /api/roster` — Daftar roster aktif dengan filter `kelas_id`, `semester`, `dosen_id`, `hari`, `jenis_jadwal`.
- `POST /api/roster/check-conflict` — Deteksi bentrok ruangan, dosen, dan kelas secara real-time.
- `POST/PUT/DELETE /api/roster` — Kelola roster (`Administrator` & `Petugas Akademik`).
- `POST /api/roster/import-csv` — Import massal roster dari CSV.

## Akademik (Dashboard, Absensi, Pengganti, Progres)
- `GET /api/academic/dashboard` — Ringkasan 9 KPI, grafik, daftar pending, dan jadwal terdekat.
- `GET /api/academic/attendance` — Riwayat absensi dosen & daftar pending konfirmasi.
- `POST /api/academic/attendance/confirm` — Konfirmasi kehadiran + transaksi otomatis `beban_pengganti`.
- `GET /api/academic/replacements` — Ringkasan SKS tertinggal, beban per MK, dan riwayat jadwal pengganti.
- `POST /api/academic/replacements` — Buat jadwal pengganti (validasi maks 4 SKS & bebas konflik).
- `POST /api/academic/replacements/:id/confirm` — Konfirmasi pelaksanaan / pembatalan jadwal pengganti.
- `GET /api/academic/progress` — Progres pertemuan (target 17), pemenuhan SKS, dan beban pengganti.

## Artificial Intelligence
- `GET /api/ai/analytics` — Statistik aktual, status kecukupan data, K-Means, anomali, regresi, log training, dan prediksi.
- `POST /api/ai/train` — Melatih model TensorFlow.js dan menyimpan metrik evaluasi ke `ai_training_logs`.
- `POST /api/ai/reschedule/recommend` — Rekomendasi slot pengganti menggunakan Constraint Solver + Q-Learning.
- `POST /api/ai/assistant/ask` — Tanya jawab akademik berbasis data SQLite aktual menggunakan Gemini (`gemini-4-hydrogen`).
