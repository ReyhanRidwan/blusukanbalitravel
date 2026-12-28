import React, { useState } from 'react';
import { Plus, Pencil, Search, X, Loader2, FileText } from 'lucide-react';
import { SITE_CONFIG } from '../../../shared/siteConfig';
import type { CatalogArticle } from '../../../shared/types';
import { isValidImageUrlInput, slugifyId } from '../../../shared/urlSafety';
import { InlineDeleteControl, SafeImagePreview, type ToastNotice } from './AdminHelpers';

interface AdminArticlesTabProps {
  token: string;
  articles: CatalogArticle[];
  onReload: () => Promise<void>;
  onNotice: (notice: ToastNotice) => void;
  onUnauthorized: () => void;
}

interface ArticleFormState {
  title: string;
  slug: string;
  category: string;
  author: string;
  coverImage: string;
  excerpt: string;
  content: string;
  publishedAt: string;
  published: boolean;
}

function emptyArticleForm(): ArticleFormState {
  return {
    title: '',
    slug: '',
    category: 'Panduan Wisata',
    author: SITE_CONFIG.brandName,
    coverImage: '',
    excerpt: '',
    content: '',
    publishedAt: new Date().toISOString().slice(0, 10),
    published: true,
  };
}

function articleToForm(a: CatalogArticle): ArticleFormState {
  return {
    title: a.title,
    slug: a.slug,
    category: a.category,
    author: a.author,
    coverImage: a.coverImage,
    excerpt: a.excerpt,
    content: a.content,
    publishedAt: a.publishedAt,
    published: a.published,
  };
}

export default function AdminArticlesTab({
  token,
  articles,
  onReload,
  onNotice,
  onUnauthorized,
}: AdminArticlesTabProps) {
  const [search, setSearch] = useState('');
  const [editingArticle, setEditingArticle] = useState<CatalogArticle | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<ArticleFormState>(() => emptyArticleForm());
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = articles.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      a.slug.toLowerCase().includes(q) ||
      a.author.toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditingArticle(null);
    setForm(emptyArticleForm());
    setSlugTouched(false);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEdit = (article: CatalogArticle) => {
    setEditingArticle(article);
    setForm(articleToForm(article));
    setSlugTouched(true);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.title.trim()) {
      setFormError('Judul artikel wajib diisi.');
      return;
    }
    if (!form.content.trim()) {
      setFormError('Isi artikel wajib diisi.');
      return;
    }
    if (form.coverImage.trim() && !isValidImageUrlInput(form.coverImage)) {
      setFormError('URL gambar sampul tidak valid (gunakan http/https atau path lokal /).');
      return;
    }

    const payload = {
      title: form.title.trim(),
      slug: (form.slug.trim() || slugifyId(form.title, 'artikel')),
      category: form.category.trim() || 'Panduan Wisata',
      author: form.author.trim() || SITE_CONFIG.brandName,
      coverImage: form.coverImage.trim(),
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      publishedAt: form.publishedAt.trim() || new Date().toISOString().slice(0, 10),
      published: form.published,
    };

    setSaving(true);
    try {
      const url = editingArticle
        ? `/api/admin/articles/${encodeURIComponent(editingArticle.id)}`
        : '/api/admin/articles';
      const res = await fetch(url, {
        method: editingArticle ? 'PUT' : 'POST',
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
        setFormError(data.error || 'Gagal menyimpan artikel.');
        return;
      }

      setIsModalOpen(false);
      await onReload();
      onNotice({
        type: 'success',
        message: editingArticle
          ? `Artikel "${payload.title}" berhasil diperbarui.`
          : `Artikel "${payload.title}" berhasil diterbitkan.`,
      });
    } catch {
      setFormError('Koneksi ke server gagal.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (article: CatalogArticle) => {
    setBusyId(article.id);
    try {
      const res = await fetch(`/api/admin/articles/${encodeURIComponent(article.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ published: !article.published }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onNotice({ type: 'error', message: data.error || 'Gagal mengubah status publikasi.' });
        return;
      }
      await onReload();
      onNotice({
        type: 'success',
        message: `Artikel "${article.title}" diubah menjadi ${!article.published ? 'Terbit' : 'Draft'}.`,
      });
    } catch {
      onNotice({ type: 'error', message: 'Koneksi ke server gagal.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (article: CatalogArticle) => {
    setBusyId(article.id);
    try {
      const res = await fetch(`/api/admin/articles/${encodeURIComponent(article.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onNotice({ type: 'error', message: data.error || 'Gagal menghapus artikel.' });
        return;
      }
      setDeleteConfirmId(null);
      await onReload();
      onNotice({ type: 'success', message: `Artikel "${article.title}" berhasil dihapus.` });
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
            placeholder="Cari judul atau kategori artikel..."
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
          Tulis Artikel Baru
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Artikel</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((article) => (
                <tr key={article.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <SafeImagePreview
                        url={article.coverImage}
                        alt={article.title}
                        className="h-11 w-16 shrink-0"
                      />
                      <div className="min-w-0 max-w-sm">
                        <div className="truncate font-medium text-slate-900">{article.title}</div>
                        <div className="truncate font-mono text-[11px] text-slate-400">
                          /{article.slug} · {article.author}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {article.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {article.publishedAt}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busyId === article.id}
                      onClick={() => void handleTogglePublished(article)}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                        article.published
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      {article.published ? 'Terbit' : 'Draft'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(article)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <InlineDeleteControl
                        confirming={deleteConfirmId === article.id}
                        busy={busyId === article.id}
                        onStartConfirm={() => setDeleteConfirmId(article.id)}
                        onConfirm={() => void handleDelete(article)}
                        onCancel={() => setDeleteConfirmId(null)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                    <FileText className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    Belum ada artikel yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingArticle ? `Edit Artikel: ${editingArticle.title}` : 'Tulis Artikel Baru'}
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
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Judul Artikel *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        title: nextTitle,
                        slug: slugTouched ? prev.slug : slugifyId(nextTitle, 'artikel'),
                      }));
                    }}
                    placeholder="Contoh: 7 Tempat Tersembunyi di Ubud yang Wajib Dikunjungi"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Slug URL</label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm({ ...form, slug: e.target.value });
                    }}
                    placeholder="7-tempat-tersembunyi-ubud"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Kategori</label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Panduan Wisata / Tips / Kuliner"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Penulis</label>
                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tanggal Publikasi
                  </label>
                  <input
                    type="date"
                    value={form.publishedAt}
                    onChange={(e) => setForm({ ...form, publishedAt: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  URL Gambar Sampul (opsional)
                </label>
                <div className="flex items-start gap-2">
                  <SafeImagePreview
                    url={form.coverImage || '/bali_ocean_bg_1783528769356.jpg'}
                    alt="Preview sampul artikel"
                    className="h-11 w-16 shrink-0"
                  />
                  <input
                    type="text"
                    value={form.coverImage}
                    onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                    placeholder="https://... atau /gambar.jpg (kosong = default Bali)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-sky-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Ringkasan Singkat (opsional)
                </label>
                <textarea
                  rows={2}
                  value={form.excerpt}
                  onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                  placeholder="Ringkasan pendek yang tampil pada kartu artikel di halaman publik..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Isi Artikel * <span className="font-normal text-slate-400">(pisahkan paragraf dengan Enter 2x)</span>
                </label>
                <textarea
                  rows={8}
                  required
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Tulis artikel lengkap di sini..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-sky-700 focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm({ ...form, published: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Terbitkan artikel ini di website publik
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
                  {editingArticle ? 'Simpan Artikel' : 'Terbitkan Artikel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
