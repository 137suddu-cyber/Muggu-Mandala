import React, { useState } from 'react';
import { Share2, Trash2, X } from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';
import { formatDay } from './GalleryTab.jsx';
import { shareMuggu } from './shareMuggu.js';

export default function MugguDetail({ entry, onDelete, onClose }) {
  const { t, lang } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const attempt = async (action, message) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={entry.title}
        onClick={(e) => e.stopPropagation()}
        className="bg-[#111114] border-t sm:border border-white/15 w-full max-w-md max-h-[92vh] rounded-t-3xl sm:rounded-3xl overflow-y-auto"
      >
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold font-serif text-zinc-50 truncate">{entry.title}</h2>
            <p className="text-xs text-zinc-400">{formatDay(entry.createdAt, lang)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('closeLabel')} className="w-11 h-11 rounded-full bg-white/10 text-zinc-200 flex items-center justify-center shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
        <img src={entry.imageUrl} alt={entry.title} className="w-full aspect-square object-contain bg-black" />
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
          {entry.description && <p className="text-sm text-zinc-300">{entry.description}</p>}
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={() => attempt(() => shareMuggu(entry, t('shareCaption')), t('shareFailed'))}
            className="w-full min-h-[48px] rounded-2xl bg-[#f5c518] text-black text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Share2 className="w-4 h-4" />
            {t('shareBtn')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => window.confirm(t('deleteConfirm')) && attempt(() => onDelete(entry.id), t('saveFailed'))}
            className="w-full min-h-[44px] rounded-2xl text-zinc-400 text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            {t('deleteBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
