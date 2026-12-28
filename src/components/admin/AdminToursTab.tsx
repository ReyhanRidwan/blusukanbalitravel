import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Search,
  X,
  Loader2,
  ArrowUp,
  ArrowDown,
  Trash2,
  Images,
  Tag,
} from 'lucide-react';
import { SITE_CONFIG } from '../../../shared/siteConfig';
import {
  getDiscountedPrice,
  getEffectiveDiscountPercent,
  getTourGalleryImages,
  type CatalogTour,
} from '../../../shared/types';
import { isValidImageUrlInput } from '../../../shared/urlSafety';
import { InlineDeleteControl, parseLines, SafeImagePreview, type ToastNotice } from './AdminHelpers';

interface AdminToursTabProps {
  token: string;
  tours: CatalogTour[];
  usdToIdrRate: number;
  globalDiscountPercent: number;
  onReload: () => Promise<void>;
  onNotice: (notice: ToastNotice) => void;
  onUnauthorized: () => void;
}

interface TourFormState {
  id: string;
  title: string;
  tagline: string;
  shortDesc: string;
  longDesc: string;
  cardImage: string;
  bgImage: string;
  images: string[];
  pricePerPerson: string;
  discountMode: 'global' | 'custom';
  discountPercent: string;
  duration: string;
  location: string;
  difficulty: string;
  rating: string;
  reviewCount: string;
  sortOrder: string;
  active: boolean;
  highlightsText: string;
  inclusionsText: string;
  exclusionsText: string;
}

function emptyTourForm(nextOrder: number): TourFormState {
  return {
    id: '',
    title: '',
    tagline: 'Private Tour',
    shortDesc: '',
    longDesc: '',
    cardImage: '',
    bgImage: '',
    images: [],
    pricePerPerson: '100',
    discountMode: 'global',
    discountPercent: '0',
    duration: 'Full-Day (8 Hours)',
    location: 'Bali',
    difficulty: 'Easy',
    rating: '4.9',
    reviewCount: '0',
    sortOrder: String(nextOrder),
    active: true,
    highlightsText: '',
    inclusionsText: '',
    exclusionsText: '',
  };
}

function tourToForm(t: CatalogTour): TourFormState {
  const hasCustomDiscount =
    typeof t.discountPercent === 'number' && Number.isFinite(t.discountPercent);
  return {
    id: t.id,
    title: t.title,
    tagline: t.tagline,
    shortDesc: t.shortDesc,
    longDesc: t.longDesc,
    cardImage: t.cardImage,
    bgImage: t.bgImage,
    images: getTourGalleryImages(t),
    pricePerPerson: String(t.pricePerPerson),
    discountMode: hasCustomDiscount ? 'custom' : 'global',
    discountPercent: hasCustomDiscount ? String(t.discountPercent) : '0',
    duration: t.duration,
    location: t.location,
    difficulty: t.difficulty,
    rating: String(t.rating),
    reviewCount: String(t.reviewCount),
    sortOrder: String(t.sortOrder),
    active: t.active,
    highlightsText: t.highlights.join('\n'),
    inclusionsText: t.inclusions.join('\n'),
    exclusionsText: t.exclusions.join('\n'),
  };
}

export default function AdminToursTab({
  token,
  tours,
  usdToIdrRate,
  globalDiscountPercent,
  onReload,
  onNotice,
  onUnauthorized,
}: AdminToursTabProps) {
  const [search, setSearch] = useState('');
  const [editingTour, setEditingTour] = useState<CatalogTour | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<TourFormState>(() => emptyTourForm(tours.length));
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = tours.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.location.toLowerCase().includes(q) ||
      t.tagline.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditingTour(null);
    setForm(emptyTourForm(tours.length));
    setNewPhotoUrl('');
    setPhotoError('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEdit = (tour: CatalogTour) => {
    setEditingTour(tour);
    setForm(tourToForm(tour));
    setNewPhotoUrl('');
    setPhotoError('');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleAddPhoto = () => {
    setPhotoError('');
    const candidate = newPhotoUrl.trim();
    if (!candidate) return;
    if (!isValidImageUrlInput(candidate)) {
      setPhotoError('URL foto tidak valid (gunakan http/https atau path lokal /).');
      return;
    }
    if (form.images.includes(candidate)) {
      setPhotoError('URL foto tersebut sudah ada di daftar.');
      return;
    }
    setForm((prev) => {
      const nextImages = [...prev.images, candidate];
      return {
        ...prev,
        images: nextImages,
        cardImage: prev.cardImage.trim() || candidate,
      };
    });
    setNewPhotoUrl('');
  };

  const handleRemovePhoto = (index: number) => {
    setForm((prev) => {
      const nextImages = prev.images.filter((_, i) => i !== index);
      return {
        ...prev,
        images: nextImages,
        cardImage: nextImages[0] ?? prev.cardImage,
      };
    });
  };

  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    setForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.images.length) return prev;
      const nextImages = [...prev.images];
      const [moved] = nextImages.splice(index, 1);
      nextImages.splice(target, 0, moved);
      return {
        ...prev,
        images: nextImages,
        cardImage: nextImages[0] ?? prev.cardImage,
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.title.trim()) {
      setFormError('Judul paket tour wajib diisi.');
      return;
    }

    const cleanImages = form.images.map((u) => u.trim()).filter(Boolean);
    const primaryCard = form.cardImage.trim() || cleanImages[0] || '';
    if (!primaryCard || !isValidImageUrlInput(primaryCard)) {
      setFormError('Minimal 1 URL foto valid diperlukan (gunakan http/https atau path lokal /).');
      return;
    }
    for (const img of cleanImages) {
      if (!isValidImageUrlInput(img)) {
        setFormError('Salah satu URL foto galeri tidak valid.');
        return;
      }
    }
    const finalImages = cleanImages.length > 0 ? cleanImages : [primaryCard];
    if (!finalImages.includes(primaryCard)) {
      finalImages.unshift(primaryCard);
    }

    const bgVal = form.bgImage.trim() || finalImages[0];
    if (!isValidImageUrlInput(bgVal)) {
      setFormError('URL gambar latar tidak valid (gunakan http/https atau path lokal /).');
      return;
    }

    let discountPercent: number | null = null;
    if (form.discountMode === 'custom') {
      const parsed = Number(form.discountPercent);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 95) {
        setFormError('Diskon khusus harus antara 0% sampai 95%.');
        return;
      }
      discountPercent = Math.round(parsed);
    }

    const payload = {
      id: editingTour ? undefined : form.id.trim() || undefined,
      title: form.title.trim(),
      tagline: form.tagline.trim(),
      shortDesc: form.shortDesc.trim(),
      longDesc: form.longDesc.trim() || form.shortDesc.trim(),
      cardImage: finalImages[0],
      bgImage: bgVal,
      images: finalImages,
      pricePerPerson: Number(form.pricePerPerson),
      discountPercent,
      duration: form.duration.trim(),
      location: form.location.trim(),
      difficulty: form.difficulty.trim(),
      rating: Number(form.rating),
      reviewCount: Math.round(Number(form.reviewCount) || 0),
      sortOrder: Math.round(Number(form.sortOrder) || 0),
      active: form.active,
      highlights: parseLines(form.highlightsText),
      inclusions: parseLines(form.inclusionsText),
      exclusions: parseLines(form.exclusionsText),
    };

    setSaving(true);
    try {
      const url = editingTour
        ? `/api/admin/tours/${encodeURIComponent(editingTour.id)}`
        : '/api/admin/tours';
      const res = await fetch(url, {
        method: editingTour ? 'PUT' : 'POST',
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
        setFormError(data.error || 'Gagal menyimpan paket tour.');
        return;
      }

      setIsModalOpen(false);
      await onReload();
      onNotice({
        type: 'success',
        message: editingTour
          ? `Paket "${payload.title}" berhasil diperbarui.`
          : `Paket "${payload.title}" berhasil ditambahkan.`,
      });
    } catch {
      setFormError('Koneksi ke server gagal.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (tour: CatalogTour) => {
    setBusyId(tour.id);
    try {
      const res = await fetch(`/api/admin/tours/${encodeURIComponent(tour.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !tour.active }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onNotice({ type: 'error', message: data.error || 'Gagal mengubah status paket.' });
        return;
      }
      await onReload();
      onNotice({
        type: 'success',
        message: `Status "${tour.title}" diubah menjadi ${!tour.active ? 'Aktif' : 'Nonaktif'}.`,
      });
    } catch {
      onNotice({ type: 'error', message: 'Koneksi ke server gagal.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (tour: CatalogTour) => {
    setBusyId(tour.id);
    try {
      const res = await fetch(`/api/admin/tours/${encodeURIComponent(tour.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onNotice({ type: 'error', message: data.error || 'Gagal menghapus paket.' });
        return;
      }
      setDeleteConfirmId(null);
      await onReload();
      onNotice({ type: 'success', message: `Paket "${tour.title}" berhasil dihapus.` });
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
            placeholder="Cari paket tour..."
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
          Tambah Paket Tour
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Paket</th>
                <th className="px-4 py-3">Lokasi & Durasi</th>
                <th className="px-4 py-3">Harga / Pax</th>
                <th className="px-4 py-3">Urutan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((tour) => {
                const effectiveDiscount = getEffectiveDiscountPercent(tour, globalDiscountPercent);
                const finalPrice = getDiscountedPrice(tour.pricePerPerson, effectiveDiscount);
                const galleryCount = getTourGalleryImages(tour).length;
                const isCustomDiscount = typeof tour.discountPercent === 'number';
                return (
                <tr key={tour.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative shrink-0">
                        <SafeImagePreview url={tour.cardImage} alt={tour.title} className="h-11 w-14" />
                        {galleryCount > 1 && (
                          <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white shadow">
                            {galleryCount}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900">{tour.title}</div>
                        <div className="truncate text-xs text-slate-500">{tour.tagline}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{tour.location}</div>
                    <div className="text-slate-400">{tour.duration}</div>
                  </td>
                  <td className="px-4 py-3">
                    {effectiveDiscount > 0 ? (
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-sm font-semibold text-emerald-700">
                            ${finalPrice}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 line-through">
                            ${tour.pricePerPerson}
                          </span>
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                            -{effectiveDiscount}%
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {isCustomDiscount ? 'Diskon khusus' : 'Diskon global'} · Rp {(finalPrice * usdToIdrRate).toLocaleString('id-ID')}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="font-mono text-sm font-semibold text-slate-900">
                          ${tour.pricePerPerson}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          ≈ Rp {(tour.pricePerPerson * usdToIdrRate).toLocaleString('id-ID')}
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{tour.sortOrder}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busyId === tour.id}
                      onClick={() => void handleToggleActive(tour)}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                        tour.active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {tour.active ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(tour)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <InlineDeleteControl
                        confirming={deleteConfirmId === tour.id}
                        busy={busyId === tour.id}
                        onStartConfirm={() => setDeleteConfirmId(tour.id)}
                        onConfirm={() => void handleDelete(tour)}
                        onCancel={() => setDeleteConfirmId(null)}
                      />
                    </div>
                  </td>
                </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    Tidak ada paket tour ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingTour ? `Edit Paket Tour: ${editingTour.title}` : 'Tambah Paket Tour Baru'}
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
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">Judul Paket *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Tagline</label>
                  <input
                    type="text"
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Harga per Orang (USD) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={form.pricePerPerson}
                    onChange={(e) => setForm({ ...form, pricePerPerson: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Lokasi</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Durasi</label>
                  <input
                    type="text"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Tingkat / Difficulty</label>
                  <input
                    type="text"
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Rating</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step="0.1"
                      value={form.rating}
                      onChange={(e) => setForm({ ...form, rating: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Ulasan</label>
                    <input
                      type="number"
                      min={0}
                      value={form.reviewCount}
                      onChange={(e) => setForm({ ...form, reviewCount: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Urutan</label>
                    <input
                      type="number"
                      min={0}
                      value={form.sortOrder}
                      onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm font-mono focus:border-sky-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Discount Section */}
              {(() => {
                const rawPrice = Number(form.pricePerPerson) || 0;
                const previewPct =
                  form.discountMode === 'global'
                    ? globalDiscountPercent
                    : Math.min(95, Math.max(0, Math.round(Number(form.discountPercent) || 0)));
                const previewFinal = getDiscountedPrice(rawPrice, previewPct);
                return (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <Tag className="h-3.5 w-3.5 text-sky-700" />
                        <span>Diskon Paket Tour</span>
                      </div>
                      <div className="font-mono text-xs">
                        {previewPct > 0 ? (
                          <span className="text-emerald-700 font-semibold">
                            Harga tampil: ${previewFinal}{' '}
                            <span className="text-slate-400 line-through font-normal">${rawPrice}</span>{' '}
                            (-{previewPct}%)
                          </span>
                        ) : (
                          <span className="text-slate-500">Tanpa diskon (${rawPrice})</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="discountMode"
                          checked={form.discountMode === 'global'}
                          onChange={() => setForm({ ...form, discountMode: 'global' })}
                        />
                        <span>Ikuti diskon global ({globalDiscountPercent}%)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="discountMode"
                          checked={form.discountMode === 'custom'}
                          onChange={() => setForm({ ...form, discountMode: 'custom' })}
                        />
                        <span>Atur diskon khusus paket ini</span>
                      </label>
                    </div>

                    {form.discountMode === 'custom' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={95}
                          value={form.discountPercent}
                          onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                          className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono focus:border-sky-700 focus:outline-none"
                        />
                        <span className="text-xs text-slate-500">
                          % (isi 0 jika paket ini tidak ikut diskon global)
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Multi-Photo Gallery Section */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Images className="h-3.5 w-3.5 text-sky-700" />
                    <span>Galeri Foto Slider ({form.images.length} foto)</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Foto pertama = foto utama. Jika &gt; 1, slider otomatis aktif.
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPhotoUrl}
                    onChange={(e) => {
                      setNewPhotoUrl(e.target.value);
                      setPhotoError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPhoto();
                      }
                    }}
                    placeholder="Tempel URL foto (https://... atau /gambar.jpg)"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono focus:border-sky-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddPhoto}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Foto
                  </button>
                </div>
                {photoError && <p className="text-[11px] text-rose-600">{photoError}</p>}

                {form.images.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {form.images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2"
                      >
                        <SafeImagePreview url={url} alt={`Foto ${idx + 1}`} className="h-10 w-14 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-mono text-[11px] text-slate-700">{url}</div>
                          <div className="text-[10px] text-slate-400">
                            {idx === 0 ? 'Foto utama kartu' : `Slide #${idx + 1}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMovePhoto(idx, -1)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                            title="Geser ke atas"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.images.length - 1}
                            onClick={() => handleMovePhoto(idx, 1)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                            title="Geser ke bawah"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                            title="Hapus foto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Belum ada foto ditambahkan. Tambahkan minimal 1 foto di atas.
                  </p>
                )}

                <div className="pt-2 border-t border-slate-200/80">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    URL Gambar Latar Hero (opsional)
                  </label>
                  <div className="flex items-start gap-2">
                    <SafeImagePreview
                      url={form.bgImage || form.images[0] || form.cardImage}
                      alt="Preview latar"
                      className="h-9 w-12 shrink-0"
                    />
                    <input
                      type="text"
                      value={form.bgImage}
                      onChange={(e) => setForm({ ...form, bgImage: e.target.value })}
                      placeholder="Kosongkan untuk samakan foto utama"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono focus:border-sky-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Deskripsi Singkat</label>
                <textarea
                  rows={2}
                  value={form.shortDesc}
                  onChange={(e) => setForm({ ...form, shortDesc: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Deskripsi Lengkap</label>
                <textarea
                  rows={3}
                  value={form.longDesc}
                  onChange={(e) => setForm({ ...form, longDesc: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Highlights (1 baris / poin)
                  </label>
                  <textarea
                    rows={3}
                    value={form.highlightsText}
                    onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-sky-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Inclusions (1 baris / poin)
                  </label>
                  <textarea
                    rows={3}
                    value={form.inclusionsText}
                    onChange={(e) => setForm({ ...form, inclusionsText: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-sky-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Exclusions (1 baris / poin)
                  </label>
                  <textarea
                    rows={3}
                    value={form.exclusionsText}
                    onChange={(e) => setForm({ ...form, exclusionsText: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-sky-700 focus:outline-none"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Tampilkan paket ini di website publik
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
                  {editingTour ? 'Simpan Perubahan' : 'Buat Paket Tour'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
