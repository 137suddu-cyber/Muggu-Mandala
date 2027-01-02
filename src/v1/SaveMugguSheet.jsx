import React, { useState } from 'react';
import { Camera, X } from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';
import { preparePhoto } from '../utils/imageStore.js';
import { getChallenge } from './challenge.js';

export default function SaveMugguSheet({ image, dotSpec, onSave, onClose }) {
  const { t } = useLanguage();
  const [imageUrl, setImageUrl] = useState(image || '');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      setImageUrl(await preparePhoto(file));
    } catch {
      setError(t('photoFailed'));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave({
        id: `entry-${Date.now()}`,
        title: title.trim() || t(`theme_${getChallenge().theme}`),
        description: note.trim(),
        dotSpec: dotSpec || '',
        imageUrl,
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      console.error('Save failed:', err);
      setError(t('saveFailed'));
      setBusy(false);
    }
  };

  const field = 'w-full min-h-[44px] bg-white/[0.06] border border-white/10 rounded-xl p-3 text-sm text-zinc-100 outline-none focus:border-[#f5c518]';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75" onClick={onClose}>
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="bg-[#111114] border-t sm:border border-white/15 w-full max-w-md max-h-[92vh] rounded-t-3xl sm:rounded-3xl overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold font-serif text-zinc-50">{t('saveTitle')}</h2>
            <p className="text-xs text-zinc-400">{t('savedOnPhone')}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('closeLabel')} className="w-11 h-11 rounded-full bg-white/10 text-zinc-200 flex items-center justify-center shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block cursor-pointer">
          {imageUrl ? (
            <img src={imageUrl} alt="" className="w-full aspect-video object-contain rounded-2xl bg-black border border-white/10" />
          ) : (
            <span className="border-2 border-dashed border-white/20 rounded-2xl p-8 flex flex-col items-center gap-2 text-sm font-bold text-zinc-100">
              <Camera className="w-7 h-7 text-[#facc15]" />
              {t('addPhoto')}
            </span>
          )}
          {!image && <input type="file" accept="image/*" onChange={pickPhoto} className="sr-only" />}
        </label>

        <label className="block text-xs font-medium text-zinc-400 space-y-1">
          <span>{t('titleOptional')}</span>
          <input type="text" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
        </label>
        <label className="block text-xs font-medium text-zinc-400 space-y-1">
          <span>{t('storyNote')}</span>
          <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
        </label>

        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={busy || !imageUrl} className="w-full min-h-[48px] rounded-2xl bg-[#f5c518] text-black text-sm font-bold disabled:opacity-40">
          {t('saveBtn')}
        </button>
      </form>
    </div>
  );
}
