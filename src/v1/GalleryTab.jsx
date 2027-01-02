import React from 'react';
import { Camera, PenTool, Sparkles } from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';

export const formatDay = (iso, lang) =>
  new Date(iso).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'short' });

export default function GalleryTab({ entries, onSelect, onDraw, onAddPhoto }) {
  const { t, lang } = useLanguage();

  if (entries.length === 0) {
    return (
      <div className="mt-10 bg-[#111114] rounded-3xl p-8 text-center border border-dashed border-white/15 space-y-3">
        <Sparkles className="w-8 h-8 text-[#facc15] mx-auto" />
        <h2 className="text-base font-bold text-zinc-100">{t('emptyGallery')}</h2>
        <p className="text-sm text-zinc-400">{t('emptyGalleryHint')}</p>
        <button type="button" onClick={onDraw} className="w-full min-h-[48px] rounded-2xl bg-[#f5c518] text-black text-sm font-bold flex items-center justify-center gap-2">
          <PenTool className="w-4 h-4" />
          {t('drawToday')}
        </button>
        <button type="button" onClick={onAddPhoto} className="w-full min-h-[48px] rounded-2xl bg-[#18181c] border border-white/10 text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2">
          <Camera className="w-4 h-4 text-[#facc15]" />
          {t('addPhoto')}
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 pb-24">
      {entries.map((entry) => (
        <button
          key={entry.id}
          type="button"
          onClick={() => onSelect(entry)}
          className="text-left bg-[#111114] rounded-2xl overflow-hidden border border-white/10 active:scale-[0.98] transition"
        >
          <img src={entry.imageUrl} alt={entry.title} loading="lazy" className="w-full aspect-square object-cover bg-[#09090b]" />
          <span className="block px-3 pt-2 text-xs font-bold text-zinc-100 truncate">{entry.title}</span>
          <span className="block px-3 pb-2 text-xs text-zinc-400">{formatDay(entry.createdAt, lang)}</span>
        </button>
      ))}
    </div>
  );
}
