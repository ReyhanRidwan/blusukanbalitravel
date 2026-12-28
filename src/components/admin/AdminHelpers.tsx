import React from 'react';
import { CheckCircle2, AlertCircle, ImageOff } from 'lucide-react';
import { sanitizeExternalUrl } from '../../../shared/urlSafety';

export interface ToastNotice {
  type: 'success' | 'error';
  message: string;
}

export function NoticeBanner({ notice, onDismiss }: { notice: ToastNotice | null; onDismiss: () => void }) {
  if (!notice) return null;
  const isSuccess = notice.type === 'success';
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm ${
        isSuccess
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-rose-200 bg-rose-50 text-rose-800'
      }`}
      role="status"
    >
      <div className="flex items-center gap-2">
        {isSuccess ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
        <span>{notice.message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-medium opacity-70 hover:opacity-100 cursor-pointer"
      >
        Tutup
      </button>
    </div>
  );
}

export function SafeImagePreview({
  url,
  alt,
  className = 'h-12 w-16',
}: {
  url: string;
  alt: string;
  className?: string;
}) {
  const safe = sanitizeExternalUrl(url);
  if (!safe) {
    return (
      <div
        className={`flex items-center justify-center rounded border border-slate-200 bg-slate-100 text-slate-400 ${className}`}
        title="URL gambar tidak valid atau diblokir"
      >
        <ImageOff className="h-4 w-4" />
      </div>
    );
  }
  return (
    <img
      src={safe}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={`rounded border border-slate-200 bg-slate-100 object-cover ${className}`}
    />
  );
}

export function InlineDeleteControl({
  confirming,
  busy,
  onStartConfirm,
  onConfirm,
  onCancel,
}: {
  confirming: boolean;
  busy: boolean;
  onStartConfirm: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={onStartConfirm}
        className="rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
      >
        Hapus
      </button>
    );
  }
  return (
    <div className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5">
      <span className="text-[11px] font-medium text-rose-700">Yakin?</span>
      <button
        type="button"
        disabled={busy}
        onClick={onConfirm}
        className="rounded bg-rose-600 px-1.5 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
      >
        Ya
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-white cursor-pointer"
      >
        Batal
      </button>
    </div>
  );
}

export function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}
