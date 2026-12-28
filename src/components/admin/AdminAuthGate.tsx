import React, { useState } from 'react';
import { Lock, ShieldCheck, ArrowLeft, Database, Loader2 } from 'lucide-react';
import { SITE_CONFIG } from '../../../shared/siteConfig';
import type { AdminAuthStatusResponse, AdminUserInfo, DbMode } from '../../../shared/types';

interface AdminAuthGateProps {
  status: AdminAuthStatusResponse;
  onAuthenticated: (token: string, user: AdminUserInfo, dbMode: DbMode) => void;
  onBackToSite: () => void;
}

export default function AdminAuthGate({
  status,
  onAuthenticated,
  onBackToSite,
}: AdminAuthGateProps) {
  const isSetupMode = !status.setupLocked;

  const [username, setUsername] = useState('admin');
  const [displayName, setDisplayName] = useState('Administrator');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isSetupMode) {
      if (password.length < 8) {
        setError('Password minimal 8 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi password tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = isSetupMode ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const payload = isSetupMode
        ? { username: username.trim(), displayName: displayName.trim() || username.trim(), password }
        : { username: username.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: AdminUserInfo;
        dbMode?: DbMode;
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Autentikasi gagal. Periksa kembali input Anda.');
        return;
      }

      onAuthenticated(data.token, data.user, data.dbMode ?? status.dbMode);
    } catch {
      setError('Tidak dapat terhubung ke server API.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-1.5">
          <div
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: SITE_CONFIG.adminAccentColor }}
          >
            {isSetupMode ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {SITE_CONFIG.brandName}
          </h1>
          <p className="text-xs font-medium uppercase tracking-widest text-slate-500">
            Admin Console · {SITE_CONFIG.adminSubtitle}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {isSetupMode ? 'Klaim Akun Admin Pertama' : 'Login Admin'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isSetupMode
                  ? 'Halaman ini otomatis terkunci setelah akun pertama dibuat.'
                  : status.envPasswordConfigured
                  ? 'Login menggunakan ADMIN_PASSWORD dari environment.'
                  : 'Masukkan kredensial admin untuk mengelola katalog & pengaturan.'}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                status.dbMode === 'd1'
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <Database className="h-3 w-3" />
              {status.dbMode === 'd1' ? 'D1' : 'Memory'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!status.envPasswordConfigured && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="admin"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
                />
              </div>
            )}

            {isSetupMode && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nama Tampilan</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Administrator"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                placeholder={isSetupMode ? 'Minimal 8 karakter' : '••••••••'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              />
            </div>

            {isSetupMode && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Konfirmasi Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Ulangi password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
                />
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
              style={{ backgroundColor: SITE_CONFIG.adminAccentColor }}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSetupMode ? 'Buat Akun Admin & Masuk' : 'Masuk ke Dashboard'}</span>
            </button>
          </form>

          {status.dbMode === 'memory' && (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
              Preview lokal berjalan dalam <strong>mode memori</strong> (belum terhubung ke Cloudflare D1). Data akan reset saat server restart.
            </p>
          )}
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Website
          </button>
        </div>
      </div>
    </div>
  );
}
