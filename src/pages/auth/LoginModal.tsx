import React, { useState } from 'react';
import { Lock, LogIn, ShieldCheck, UserCheck, Eye, X } from 'lucide-react';
import { useAuth, UserRole } from '../../hooks/useAuth';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  allowClose?: boolean;
}

export function LoginModal({ open, onClose, allowClose = true }: LoginModalProps) {
  const { user, login, switchDemoRole } = useAuth();
  const [email, setEmail] = useState('admin@smartacademic.ac.id');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleSwitch = async (role: UserRole) => {
    setError('');
    setSubmitting(true);
    try {
      await switchDemoRole(role);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal beralih peran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Autentikasi & Kontrol Akses
            </h2>
          </div>
          {allowClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-5 px-6 py-5">
          {user && (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              Sesi aktif: <strong className="text-slate-900">{user.name}</strong> ({user.role})
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-medium text-slate-500">
              Akses Cepat Berdasarkan Peran RBAC
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleRoleSwitch('Administrator')}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                  user?.role === 'Administrator'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Admin</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleRoleSwitch('Petugas Akademik')}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                  user?.role === 'Petugas Akademik'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Petugas</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleRoleSwitch('Viewer')}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                  user?.role === 'Viewer'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>Viewer</span>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                <span>{submitting ? 'Memproses...' : 'Masuk dengan Kredensial'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
