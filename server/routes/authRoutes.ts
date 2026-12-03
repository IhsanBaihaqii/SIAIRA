import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db/database.ts';
import { authenticateToken, AuthRequest, requireRole, signAuthToken, UserRole } from '../middleware/auth.ts';

const router = Router();

router.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    return;
  }

  const user = db
    .prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as
    | { id: number; name: string; email: string; password_hash: string; role: UserRole }
    | undefined;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Email atau kata sandi salah.' });
    return;
  }

  const payload = { id: user.id, name: user.name, email: user.email, role: user.role };
  const token = signAuthToken(payload);
  res.json({ token, user: payload });
});

router.post('/demo-session', (req, res) => {
  const { role = 'Administrator' } = (req.body || {}) as { role?: UserRole };
  const user = db
    .prepare('SELECT id, name, email, role FROM users WHERE role = ? LIMIT 1')
    .get(role) as { id: number; name: string; email: string; role: UserRole } | undefined;

  if (!user) {
    res.status(404).json({ error: 'Akun demo untuk peran tersebut tidak ditemukan.' });
    return;
  }

  const token = signAuthToken(user);
  res.json({ token, user });
});

router.get('/me', authenticateToken, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.get('/users', authenticateToken, requireRole('Administrator'), (_req, res) => {
  const users = db
    .prepare('SELECT id, name, email, role, created_at FROM users ORDER BY id ASC')
    .all();
  res.json({ data: users });
});

router.post('/users', authenticateToken, requireRole('Administrator'), (req, res) => {
  const { name, email, password, role } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
  };
  if (!name || !email || !password || !role) {
    res.status(400).json({ error: 'Semua field pengguna wajib diisi.' });
    return;
  }
  if (!['Administrator', 'Petugas Akademik', 'Viewer'].includes(role)) {
    res.status(400).json({ error: 'Role tidak valid.' });
    return;
  }
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(name.trim(), email.trim().toLowerCase(), hash, role);
    const created = db
      .prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?')
      .get(result.lastInsertRowid);
    res.status(201).json({ data: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal membuat pengguna.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'Email sudah terdaftar.' : msg });
  }
});

router.delete('/users/:id', authenticateToken, requireRole('Administrator'), (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (req.user?.id === id) {
    res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang aktif.' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ message: 'Pengguna dihapus.' });
});

export default router;
