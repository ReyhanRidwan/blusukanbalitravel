import React, { useEffect, useState } from 'react';
import { Database, Loader2, Save, Smartphone } from 'lucide-react';
import { SITE_CONFIG } from '../../../shared/siteConfig';
import type { AppSettings, DbMode } from '../../../shared/types';
import { formatWhatsappDisplay } from '../../../shared/urlSafety';
import type { ToastNotice } from './AdminHelpers';

interface AdminSettingsTabProps {
  token: string;
  settings: AppSettings;
  dbMode: DbMode;
  onReload: () => Promise<void>;
  onNotice: (notice: ToastNotice) => void;
  onUnauthorized: () => void;
}

export default function AdminSettingsTab({
  token,
  settings,
  dbMode,
  onReload,
  onNotice,
  onUnauthorized,
}: AdminSettingsTabProps) {
  const [brandName, setBrandName] = useState(settings.brandName);
  const [adminWhatsapp, setAdminWhatsapp] = useState(settings.adminWhatsapp);
  const [usdToIdrRate, setUsdToIdrRate] = useState(String(settings.usdToIdrRate));
  const [globalDiscountPercent, setGlobalDiscountPercent] = useState(
    String(settings.globalDiscountPercent ?? 0)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBrandName(settings.brandName);
    setAdminWhatsapp(settings.adminWhatsapp);
    setUsdToIdrRate(String(settings.usdToIdrRate));
    setGlobalDiscountPercent(String(settings.globalDiscountPercent ?? 0));
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = adminWhatsapp.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 16) {
      onNotice({ type: 'error', message: 'Nomor WhatsApp harus 8–16 digit angka (contoh: 6285739399365).' });
      return;
    }

    const parsedDiscount = Number(globalDiscountPercent);
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 95) {
      onNotice({ type: 'error', message: 'Diskon global harus antara 0% sampai 95%.' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          brandName: brandName.trim(),
          adminWhatsapp: digits,
          usdToIdrRate: Number(usdToIdrRate),
          globalDiscountPercent: Math.round(parsedDiscount),
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotice({ type: 'error', message: data.error || 'Gagal menyimpan pengaturan.' });
        return;
      }

      await onReload();
      onNotice({
        type: 'success',
        message: 'Pengaturan disimpan dan langsung diterapkan ke website publik.',
      });
    } catch {
      onNotice({ type: 'error', message: 'Koneksi ke server gagal.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Pengaturan Brand & WhatsApp</h3>
        <p className="mt-1 text-xs text-slate-500">
          Perubahan di sini otomatis memperbarui header, footer, dan seluruh tombol Booking ke WhatsApp.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Nama Brand</label>
            <input
              type="text"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nomor WhatsApp Operasional (tanpa + atau spasi)
            </label>
            <div className="relative">
              <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={adminWhatsapp}
                onChange={(e) => setAdminWhatsapp(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="6285739399365"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm font-mono focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              />
            </div>
            {adminWhatsapp.length >= 8 && (
              <p className="mt-1 text-[11px] text-slate-500">
                Tampilan publik: <span className="font-mono font-medium">{formatWhatsappDisplay(adminWhatsapp)}</span>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Kurs Default USD ke IDR
            </label>
            <input
              type="number"
              min={1000}
              max={100000}
              required
              value={usdToIdrRate}
              onChange={(e) => setUsdToIdrRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Diskon Global Default Paket Tour (%)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={95}
                required
                value={globalDiscountPercent}
                onChange={(e) => setGlobalDiscountPercent(e.target.value)}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
              />
              <span className="text-xs text-slate-500">% (0% = nonaktif)</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Berlaku otomatis untuk semua paket tour yang disetel &ldquo;Ikuti diskon global&rdquo;. Paket dengan diskon khusus tetap memakai nilainya masing-masing.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              style={{ backgroundColor: SITE_CONFIG.adminAccentColor }}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Status Penyimpanan
            </h4>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                dbMode === 'd1'
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <Database className="h-3 w-3" />
              {dbMode === 'd1' ? 'Cloudflare D1' : 'Mode Memori'}
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            {dbMode === 'd1'
              ? `Terhubung ke database Cloudflare D1 (${SITE_CONFIG.d1DatabaseName}). Semua perubahan katalog dan pengaturan tersimpan permanen.`
              : `Berjalan tanpa binding BOOKING_DB (preview/dev lokal). Perubahan tersimpan sementara di memori server hingga restart.`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Konfigurasi Worker
          </h4>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Worker</dt>
              <dd className="font-mono font-medium text-slate-900">{SITE_CONFIG.workerName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Database D1</dt>
              <dd className="font-mono font-medium text-slate-900">{SITE_CONFIG.d1DatabaseName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Prefix Booking WA</dt>
              <dd className="font-mono font-medium text-slate-900">{SITE_CONFIG.bookingPrefix}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Modul Aktif</dt>
              <dd className="font-mono text-[11px] text-slate-700">
                {[
                  SITE_CONFIG.modules.tours && 'tours',
                  SITE_CONFIG.modules.rental && 'rental',
                  SITE_CONFIG.modules.addons && 'addons',
                  SITE_CONFIG.modules.articles && 'articles',
                  SITE_CONFIG.modules.bookings && 'bookings',
                  SITE_CONFIG.modules.settings && 'settings',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
