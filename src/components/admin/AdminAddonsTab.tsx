import React, { useState } from 'react';
import { Plus, Pencil, X, Loader2 } from 'lucide-react';
import { SITE_CONFIG } from '../../../shared/siteConfig';
import type { CatalogAddon } from '../../../shared/types';
import { InlineDeleteControl, type ToastNotice } from './AdminHelpers';

interface AdminAddonsTabProps {
  token: string;
  addons: CatalogAddon[];
  usdToIdrRate: number;
  onReload: () => Promise<void>;
  onNotice: (notice: ToastNotice) => void;
  onUnauthorized: () => void;
}

export default function AdminAddonsTab({
  token,
  addons,
  usdToIdrRate,
  onReload,
  onNotice,
  onUnauthorized,
}: AdminAddonsTabProps) {
  const [editing, setEditing] = useState<CatalogAddon | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('50');
  const [sortOrder, setSortOrder] = useState('0');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setPrice('50');
    setSortOrder(String(addons.length));
    setActive(true);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEdit = (addon: CatalogAddon) => {
    setEditing(addon);
    setName(addon.name);
    setDescription(addon.description);
    setPrice(String(addon.price));
    setSortOrder(String(addon.sortOrder));
    setActive(addon.active);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Nama add-on wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/admin/addons/${encodeURIComponent(editing.id)}`
        : '/api/admin/addons';
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          price: Number(price),
          sortOrder: Math.round(Number(sortOrder) || 0),
          active,
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || 'Gagal menyimpan add-on.');
        return;
      }

      setIsModalOpen(false);
      await onReload();
      onNotice({
        type: 'success',
        message: editing ? `Add-on "${name.trim()}" diperbarui.` : `Add-on "${name.trim()}" ditambahkan.`,
      });
    } catch {
      setFormError('Koneksi ke server gagal.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (addon: CatalogAddon) => {
    setBusyId(addon.id);
    try {
      const res = await fetch(`/api/admin/addons/${encodeURIComponent(addon.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !addon.active }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        onNotice({ type: 'error', message: 'Gagal mengubah status add-on.' });
        return;
      }
      await onReload();
      onNotice({
        type: 'success',
        message: `Status "${addon.name}" diubah menjadi ${!addon.active ? 'Aktif' : 'Nonaktif'}.`,
      });
    } catch {
      onNotice({ type: 'error', message: 'Koneksi ke server gagal.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (addon: CatalogAddon) => {
    setBusyId(addon.id);
    try {
      const res = await fetch(`/api/admin/addons/${encodeURIComponent(addon.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        onNotice({ type: 'error', message: 'Gagal menghapus add-on.' });
        return;
      }
      setDeleteConfirmId(null);
      await onReload();
      onNotice({ type: 'success', message: `Add-on "${addon.name}" dihapus.` });
    } catch {
      onNotice({ type: 'error', message: 'Koneksi ke server gagal.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          Opsi peningkatan VIP yang tampil pada modal reservasi paket tour.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
          style={{ backgroundColor: SITE_CONFIG.adminAccentColor }}
        >
          <Plus className="h-4 w-4" />
          Tambah Add-on
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Nama Add-on</th>
                <th className="px-4 py-3">Harga (USD)</th>
                <th className="px-4 py-3">Urutan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {addons.map((addon) => (
                <tr key={addon.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{addon.name}</div>
                    <div className="max-w-md truncate text-xs text-slate-500">{addon.description}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono text-sm font-semibold text-slate-900">${addon.price}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      ≈ Rp {(addon.price * usdToIdrRate).toLocaleString('id-ID')}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{addon.sortOrder}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busyId === addon.id}
                      onClick={() => void handleToggleActive(addon)}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                        addon.active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {addon.active ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(addon)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <InlineDeleteControl
                        confirming={deleteConfirmId === addon.id}
                        busy={busyId === addon.id}
                        onStartConfirm={() => setDeleteConfirmId(addon.id)}
                        onConfirm={() => void handleDelete(addon)}
                        onCancel={() => setDeleteConfirmId(null)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {addons.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">
                    Belum ada add-on.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                {editing ? 'Edit Add-on VIP' : 'Tambah Add-on VIP'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nama Add-on *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Harga (USD) *</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Urutan</label>
                  <input
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Deskripsi</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Tampilkan di modal reservasi
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  style={{ backgroundColor: SITE_CONFIG.adminAccentColor }}
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? 'Simpan Perubahan' : 'Simpan Add-on'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
