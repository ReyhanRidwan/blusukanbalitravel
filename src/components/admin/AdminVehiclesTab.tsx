import React, { useState } from 'react';
import { Plus, Pencil, Search, X, Loader2 } from 'lucide-react';
import { SITE_CONFIG } from '../../../shared/siteConfig';
import type { CatalogVehicle } from '../../../shared/types';
import { isValidImageUrlInput } from '../../../shared/urlSafety';
import { InlineDeleteControl, parseLines, SafeImagePreview, type ToastNotice } from './AdminHelpers';

interface AdminVehiclesTabProps {
  token: string;
  vehicles: CatalogVehicle[];
  onReload: () => Promise<void>;
  onNotice: (notice: ToastNotice) => void;
  onUnauthorized: () => void;
}

interface VehicleFormState {
  id: string;
  name: string;
  type: 'car' | 'motorbike';
  image: string;
  passengers: string;
  transmission: string;
  engine: string;
  priceWithDriverPerDay: string;
  priceWithoutDriverPerDay: string;
  description: string;
  featuresText: string;
  sortOrder: string;
  active: boolean;
}

function emptyVehicleForm(nextOrder: number): VehicleFormState {
  return {
    id: '',
    name: '',
    type: 'car',
    image: '',
    passengers: '6',
    transmission: 'Automatic',
    engine: '1,500 cc',
    priceWithDriverPerDay: '500000',
    priceWithoutDriverPerDay: '0',
    description: '',
    featuresText: '',
    sortOrder: String(nextOrder),
    active: true,
  };
}

function vehicleToForm(v: CatalogVehicle): VehicleFormState {
  return {
    id: v.id,
    name: v.name,
    type: v.type,
    image: v.image,
    passengers: v.passengers !== undefined ? String(v.passengers) : '',
    transmission: v.transmission,
    engine: v.engine,
    priceWithDriverPerDay: String(v.priceWithDriverPerDay),
    priceWithoutDriverPerDay: String(v.priceWithoutDriverPerDay),
    description: v.description,
    featuresText: v.features.join('\n'),
    sortOrder: String(v.sortOrder),
    active: v.active,
  };
}

export default function AdminVehiclesTab({
  token,
  vehicles,
  onReload,
  onNotice,
  onUnauthorized,
}: AdminVehiclesTabProps) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CatalogVehicle | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<VehicleFormState>(() => emptyVehicleForm(vehicles.length));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = vehicles.filter((v) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return v.name.toLowerCase().includes(q) || v.transmission.toLowerCase().includes(q) || v.id.toLowerCase().includes(q);
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyVehicleForm(vehicles.length));
    setFormError('');
    setIsModalOpen(true);
  };

  const openEdit = (vehicle: CatalogVehicle) => {
    setEditing(vehicle);
    setForm(vehicleToForm(vehicle));
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.name.trim()) {
      setFormError('Nama kendaraan wajib diisi.');
      return;
    }
    if (!isValidImageUrlInput(form.image)) {
      setFormError('URL gambar tidak valid (gunakan http/https atau path lokal /).');
      return;
    }

    const payload = {
      id: editing ? undefined : form.id.trim() || undefined,
      name: form.name.trim(),
      type: form.type,
      image: form.image.trim(),
      passengers: form.passengers.trim() ? Number(form.passengers) : null,
      transmission: form.transmission.trim(),
      engine: form.engine.trim(),
      priceWithDriverPerDay: Number(form.priceWithDriverPerDay),
      priceWithoutDriverPerDay: Number(form.priceWithoutDriverPerDay || 0),
      description: form.description.trim(),
      features: parseLines(form.featuresText),
      sortOrder: Math.round(Number(form.sortOrder) || 0),
      active: form.active,
    };

    setSaving(true);
    try {
      const url = editing
        ? `/api/admin/vehicles/${encodeURIComponent(editing.id)}`
        : '/api/admin/vehicles';
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || 'Gagal menyimpan kendaraan.');
        return;
      }

      setIsModalOpen(false);
      await onReload();
      onNotice({
        type: 'success',
        message: editing
          ? `Armada "${payload.name}" berhasil diperbarui.`
          : `Armada "${payload.name}" berhasil ditambahkan.`,
      });
    } catch {
      setFormError('Koneksi ke server gagal.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (vehicle: CatalogVehicle) => {
    setBusyId(vehicle.id);
    try {
      const res = await fetch(`/api/admin/vehicles/${encodeURIComponent(vehicle.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !vehicle.active }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onNotice({ type: 'error', message: data.error || 'Gagal mengubah status armada.' });
        return;
      }
      await onReload();
      onNotice({
        type: 'success',
        message: `Status "${vehicle.name}" diubah menjadi ${!vehicle.active ? 'Aktif' : 'Nonaktif'}.`,
      });
    } catch {
      onNotice({ type: 'error', message: 'Koneksi ke server gagal.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (vehicle: CatalogVehicle) => {
    setBusyId(vehicle.id);
    try {
      const res = await fetch(`/api/admin/vehicles/${encodeURIComponent(vehicle.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onNotice({ type: 'error', message: data.error || 'Gagal menghapus armada.' });
        return;
      }
      setDeleteConfirmId(null);
      await onReload();
      onNotice({ type: 'success', message: `Armada "${vehicle.name}" berhasil dihapus.` });
    } catch {
      onNotice({ type: 'error', message: 'Koneksi ke server gagal.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari armada sewa..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-700/15"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
          style={{ backgroundColor: SITE_CONFIG.adminAccentColor }}
        >
          <Plus className="h-4 w-4" />
          Tambah Armada
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Kendaraan</th>
                <th className="px-4 py-3">Spesifikasi</th>
                <th className="px-4 py-3">Lepas Kunci</th>
                <th className="px-4 py-3">Dengan Supir</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((vehicle) => (
                <tr key={vehicle.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <SafeImagePreview url={vehicle.image} alt={vehicle.name} className="h-11 w-14 shrink-0" />
                      <div>
                        <div className="font-medium text-slate-900">{vehicle.name}</div>
                        <div className="text-xs capitalize text-slate-500">
                          {vehicle.type === 'car' ? 'Mobil' : 'Motor'}
                          {vehicle.passengers ? ` · ${vehicle.passengers} kursi` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{vehicle.transmission}</div>
                    <div className="text-slate-400">{vehicle.engine}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {vehicle.priceWithoutDriverPerDay > 0
                      ? `Rp ${vehicle.priceWithoutDriverPerDay.toLocaleString('id-ID')}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                    Rp {vehicle.priceWithDriverPerDay.toLocaleString('id-ID')}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busyId === vehicle.id}
                      onClick={() => void handleToggleActive(vehicle)}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                        vehicle.active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {vehicle.active ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(vehicle)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <InlineDeleteControl
                        confirming={deleteConfirmId === vehicle.id}
                        busy={busyId === vehicle.id}
                        onStartConfirm={() => setDeleteConfirmId(vehicle.id)}
                        onConfirm={() => void handleDelete(vehicle)}
                        onCancel={() => setDeleteConfirmId(null)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    Tidak ada armada ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                {editing ? `Edit Armada: ${editing.name}` : 'Tambah Armada Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Nama Unit *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Jenis</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value === 'motorbike' ? 'motorbike' : 'car' })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  >
                    <option value="car">Mobil</option>
                    <option value="motorbike">Motor</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tarif Dengan Supir / Hari (Rp) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.priceWithDriverPerDay}
                    onChange={(e) => setForm({ ...form, priceWithDriverPerDay: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tarif Lepas Kunci / Hari (Rp, 0 = N/A)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.priceWithoutDriverPerDay}
                    onChange={(e) => setForm({ ...form, priceWithoutDriverPerDay: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Transmisi</label>
                  <input
                    type="text"
                    value={form.transmission}
                    onChange={(e) => setForm({ ...form, transmission: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Mesin</label>
                  <input
                    type="text"
                    value={form.engine}
                    onChange={(e) => setForm({ ...form, engine: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Kapasitas Penumpang</label>
                  <input
                    type="number"
                    min={1}
                    value={form.passengers}
                    onChange={(e) => setForm({ ...form, passengers: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Urutan</label>
                  <input
                    type="number"
                    min={0}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">URL Gambar *</label>
                <div className="flex items-start gap-2">
                  <SafeImagePreview url={form.image} alt="Preview unit" className="h-10 w-14 shrink-0" />
                  <input
                    type="text"
                    required
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="https://... atau /car_innova.jpg"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Deskripsi</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Fitur (1 baris / poin)
                </label>
                <textarea
                  rows={3}
                  value={form.featuresText}
                  onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-sky-700 focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Tampilkan unit ini di website publik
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
                  {editing ? 'Simpan Perubahan' : 'Simpan Armada'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
