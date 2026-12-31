import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';

function HalfwayMugguSvg({ className = 'w-12 h-12' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Dot grid base (always visible so users see the starting dots) */}
      <circle cx="32" cy="14" r="2.2" fill="#71717a" />
      <circle cx="14" cy="32" r="2.2" fill="#71717a" />
      <circle cx="32" cy="32" r="2.6" fill="#a1a1aa" />
      <circle cx="50" cy="32" r="2.2" fill="#71717a" />
      <circle cx="32" cy="50" r="2.2" fill="#71717a" />
      <circle cx="22" cy="22" r="1.8" fill="#52525b" />
      <circle cx="42" cy="22" r="1.8" fill="#52525b" />
      <circle cx="22" cy="42" r="1.8" fill="#52525b" />
      <circle cx="42" cy="42" r="1.8" fill="#52525b" />

      {/* Half-drawn solid top-left stroke */}
      <path
        d="M32 8 C24 8 19 15 19 22 C13 22 8 27 8 32"
        stroke="#facc15"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 8 C38 8 43 13 44 19"
        stroke="#facc15"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Remaining dashed guide (not yet finished) */}
      <path
        d="M8 32 C8 39 14 44 21 44 C22 51 27 56 32 56 C39 56 44 50 44 43 C51 42 56 37 56 32 C56 26 51 20 44 19"
        stroke="#71717a"
        strokeWidth="1.6"
        strokeDasharray="3 4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DoneMugguSvg({ className = 'w-12 h-12' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Subtle warm halo */}
      <circle cx="32" cy="32" r="24" fill="#f5c518" fillOpacity="0.08" />

      {/* Completed golden symmetrical Muggu loop */}
      <path
        d="M32 8 C39 8 44 14 44 21 C51 21 56 26 56 32 C56 39 50 44 43 44 C43 51 38 56 32 56 C25 56 20 50 20 43 C13 43 8 38 8 32 C8 25 14 20 21 20 C21 13 26 8 32 8 Z"
        stroke="#facc15"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon
        points="32,17 47,32 32,47 17,32"
        stroke="#fde047"
        strokeWidth="1.8"
        strokeOpacity="0.8"
      />

      {/* Glowing dots */}
      <circle cx="32" cy="14" r="2.2" fill="#fef08a" />
      <circle cx="14" cy="32" r="2.2" fill="#fef08a" />
      <circle cx="32" cy="32" r="3" fill="#f5c518" />
      <circle cx="50" cy="32" r="2.2" fill="#fef08a" />
      <circle cx="32" cy="50" r="2.2" fill="#fef08a" />
    </svg>
  );
}

export default function TwoPhotoGuide({ compact = false }) {
  const { t } = useLanguage();

  return (
    <div
      className={`rounded-2xl bg-white/[0.04] border border-white/[0.08] ${
        compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      <div className="flex items-center justify-center gap-2.5">
        {/* Step 1: Halfway */}
        <div className="flex-1 flex flex-col items-center text-center gap-1 min-w-0">
          <div
            className={`rounded-xl bg-black/40 flex items-center justify-center ${
              compact ? 'w-12 h-12' : 'w-16 h-16'
            }`}
          >
            <HalfwayMugguSvg className={compact ? 'w-9 h-9' : 'w-12 h-12'} />
          </div>
          <span
            className={`font-bold text-zinc-200 leading-tight truncate max-w-full ${
              compact ? 'text-[10.5px]' : 'text-xs'
            }`}
          >
            1. {t('photoStepHalf')}
          </span>
        </div>

        <ArrowRight
          className={`text-[#facc15]/80 shrink-0 ${compact ? 'w-4 h-4' : 'w-5 h-5'}`}
          aria-hidden="true"
        />

        {/* Step 2: Done */}
        <div className="flex-1 flex flex-col items-center text-center gap-1 min-w-0">
          <div
            className={`rounded-xl bg-[#f5c518]/10 flex items-center justify-center ${
              compact ? 'w-12 h-12' : 'w-16 h-16'
            }`}
          >
            <DoneMugguSvg className={compact ? 'w-9 h-9' : 'w-12 h-12'} />
          </div>
          <span
            className={`font-bold text-[#facc15] leading-tight truncate max-w-full ${
              compact ? 'text-[10.5px]' : 'text-xs'
            }`}
          >
            2. {t('photoStepDone')}
          </span>
        </div>
      </div>

      <p
        className={`text-center text-zinc-300 leading-snug ${
          compact ? 'text-[10.5px]' : 'text-xs'
        }`}
      >
        {t('twoPhotosExplain')}
      </p>

      {!compact && (
        <p className="text-center text-[11px] text-zinc-400 leading-snug">
          {t('twoPhotosDrawNote')}
        </p>
      )}
    </div>
  );
}
