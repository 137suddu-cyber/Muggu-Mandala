import React from 'react';
import { ImageUp, PenTool, ArrowRight } from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';

export default function DrawModeLauncher({ onSelectEdit, onSelectCanvas }) {
  const { t } = useLanguage();

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-2 py-4">
      <div className="w-full max-w-sm space-y-4">
        <button
          type="button"
          onClick={onSelectEdit}
          className="group w-full min-h-[136px] text-left bg-[#111114]/90 hover:bg-[#16161b] border border-white/10 hover:border-[#f5c518]/45 rounded-3xl p-5 transition-all duration-200 active:scale-[0.985] flex flex-col justify-between gap-4 shadow-xl shadow-black/40"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#f5c518]/12 border border-[#f5c518]/30 flex items-center justify-center shrink-0">
              <ImageUp className="w-6 h-6 text-[#facc15]" />
            </div>
            <ArrowRight className="w-5 h-5 text-zinc-500 group-hover:text-[#facc15] group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold font-serif text-zinc-50 tracking-tight">
              {t('drawModeEditTitle')}
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {t('drawModeEditSub')}
            </p>
            <p className="text-[11px] font-medium text-[#facc15]/85 pt-0.5">
              {t('drawModeEditMeta')}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectCanvas}
          className="group w-full min-h-[136px] text-left bg-[#111114]/90 hover:bg-[#16161b] border border-[#f5c518]/30 hover:border-[#f5c518]/65 rounded-3xl p-5 transition-all duration-200 active:scale-[0.985] flex flex-col justify-between gap-4 shadow-xl shadow-black/40"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#f5c518] flex items-center justify-center shrink-0">
              <PenTool className="w-6 h-6 text-black" />
            </div>
            <ArrowRight className="w-5 h-5 text-[#facc15]/75 group-hover:text-[#facc15] group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold font-serif text-zinc-50 tracking-tight">
              {t('drawModeCanvasTitle')}
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {t('drawModeCanvasSub')}
            </p>
            <p className="text-[11px] font-medium text-zinc-300/80 pt-0.5">
              {t('drawModeCanvasMeta')}
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
