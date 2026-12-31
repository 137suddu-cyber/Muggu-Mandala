import React, { useState, useRef, useEffect } from 'react';
import {
  Trophy,
  ArrowRight,
  ShieldCheck,
  Palette,
  Sparkles,
  Camera,
  PenTool,
  Flame,
  Calendar,
  ChevronDown,
  ChevronRight,
  Check,
  Sun,
  Clock,
  Info,
  X
} from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';
import { CONTEST_TYPES } from '../data/mockData.js';
import TwoPhotoGuide from './TwoPhotoGuide.jsx';

// Minimal custom geometric icons for Muggu rules & judging criteria
function SymmetryIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="10" y1="2.5" x2="10" y2="17.5" strokeDasharray="2 2.2" />
      <polygon points="10,4.5 15.5,10 10,15.5 4.5,10" />
      <circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

function KnotLoopIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="12" height="12" rx="4" transform="rotate(45 10 10)" />
      <circle cx="10" cy="6.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="10" cy="13.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="6.5" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="13.5" cy="10" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const SHOWTIME_SLOTS = [
  { label: '9 AM', hour: 9 },
  { label: '12 PM', hour: 12 },
  { label: '3 PM', hour: 15 },
  { label: '6 PM', hour: 18 }
];

const CONTEST_VISUAL_META = {
  'hourly-sprint': {
    titleKey: 'contestHourlyTitle',
    typeKey: 'typeHourly',
    rules: [
      { icon: Clock, labelKey: 'ruleEveryHour' },
      { icon: Camera, labelKey: 'rulePhotoOrDraw' },
      { icon: Sparkles, labelKey: 'ruleKaleidoOk' }
    ]
  },
  'sankranti-2026': {
    titleKey: 'contestSankranti',
    typeKey: 'typeSankranthi',
    rules: [
      { icon: Camera, labelKey: 'ruleTwoPhotos', shortLabelKey: 'ruleShortPhotos' },
      { icon: PenTool, labelKey: 'ruleDigitalOk', shortLabelKey: 'ruleShortDraw' }
    ]
  },
  'daily-streak': {
    titleKey: 'contestDailyTitle',
    typeKey: 'typeDaily',
    rules: [
      { icon: Sun, labelKey: 'ruleDailyHabit' },
      { icon: Flame, labelKey: 'ruleFeedStreak' },
      { icon: Camera, labelKey: 'rulePhotoOrDraw' }
    ]
  }
};

const formatShortDate = (isoString, lang) => {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleDateString(lang === 'en' ? 'en-US' : `${lang}-IN`, {
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return '';
  }
};

export default function MobileContests({
  contests,
  dailyStreak,
  onSelectContest,
  onEnterContest
}) {
  const { t, lang } = useLanguage();
  const [typeFilter, setTypeFilter] = useState('all');
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const [showJudgingSheet, setShowJudgingSheet] = useState(false);
  const [selectedRuleContestId, setSelectedRuleContestId] = useState(null);
  const typeMenuRef = useRef(null);

  useEffect(() => {
    if (!typeMenuOpen) return;
    const handlePointerDown = (e) => {
      if (typeMenuRef.current && !typeMenuRef.current.contains(e.target)) {
        setTypeMenuOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setTypeMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [typeMenuOpen]);

  useEffect(() => {
    if (!showJudgingSheet && !selectedRuleContestId) return;
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setShowJudgingSheet(false);
        setSelectedRuleContestId(null);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [showJudgingSheet, selectedRuleContestId]);

  const criteria = [
    { icon: SymmetryIcon, label: t('critSymmetry'), pts: '10' },
    { icon: KnotLoopIcon, label: t('critLoops'), pts: '10' },
    { icon: Palette, label: t('critColors'), pts: '10' },
    { icon: Sparkles, label: t('critOriginality'), pts: '10' }
  ];

  const activeTypeOption = CONTEST_TYPES.find(item => item.id === typeFilter) || CONTEST_TYPES[0];
  const allowedContests = contests.filter(c => Boolean(CONTEST_VISUAL_META[c.id]));
  const filteredContests = allowedContests.filter(
    c => typeFilter === 'all' || c.type === typeFilter
  );

  const selectedRuleContest = selectedRuleContestId
    ? allowedContests.find(c => c.id === selectedRuleContestId) || null
    : null;

  const getStatusLabel = (contest) => {
    if (contest.isDailyStreak) return t('statusOngoing');
    if (contest.status === 'Active') return t('statusActive');
    if (contest.status === 'Judging') return t('statusJudging');
    return t('statusCompleted');
  };

  const streakCount = dailyStreak?.currentStreak || 0;
  const postedToday = !!dailyStreak?.postedToday;
  const weekDays = dailyStreak?.weekDays || [];
  const nowHour = new Date().getHours();
  const nextSlotHour = SHOWTIME_SLOTS.find(s => s.hour > nowHour)?.hour ?? 9;

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5">
      {/* Slim Top Controls Row: Heading + Count | Judging Info Button | Category Dropdown */}
      <div className="flex items-center justify-between gap-2 shrink-0 min-h-[36px]">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <h2 className="text-[15px] font-bold font-serif text-zinc-100 truncate">
            {t('navContests')}
          </h2>
          <span className="text-xs font-semibold text-zinc-500 tabular-nums shrink-0">
            {filteredContests.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Judging Info Sheet Trigger */}
          <button
            type="button"
            onClick={() => setShowJudgingSheet(true)}
            aria-label={t('judgingCriteria')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#111114] hover:bg-white/[0.08] border border-white/10 text-[11.5px] font-semibold text-zinc-300 hover:text-[#facc15] transition whitespace-nowrap active:scale-95"
          >
            <Info className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            <span>{t('judgingCriteria')}</span>
          </button>

          {/* Category Dropdown Menu (All / 3-Hourly / Daily / Sankranthi) */}
          <div ref={typeMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setTypeMenuOpen(prev => !prev)}
              aria-expanded={typeMenuOpen}
              aria-haspopup="listbox"
              aria-label={t('contestTypeLabel')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11.5px] font-semibold transition whitespace-nowrap active:scale-95 ${
                typeFilter !== 'all' || typeMenuOpen
                  ? 'bg-[#f5c518]/15 border-[#f5c518]/45 text-[#facc15]'
                  : 'bg-[#111114] border-white/10 text-zinc-200 hover:border-white/20'
              }`}
            >
              {typeFilter === 'hourly' && <Clock className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
              {typeFilter === 'daily' && <Flame className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
              {typeFilter === 'sankranthi' && <Sun className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
              <span className="max-w-[96px] truncate">{t(activeTypeOption.labelKey)}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                  typeMenuOpen ? 'rotate-180 text-[#facc15]' : 'text-zinc-400'
                }`}
              />
            </button>

            {typeMenuOpen && (
              <div
                role="listbox"
                aria-label={t('contestTypeLabel')}
                className="absolute right-0 top-full mt-1.5 z-40 w-44 bg-black/85 backdrop-blur-2xl border border-white/15 rounded-2xl p-1.5 shadow-2xl shadow-black/70 space-y-0.5"
              >
                {CONTEST_TYPES.map(opt => {
                  const isSelected = typeFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setTypeFilter(opt.id);
                        setTypeMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-left transition ${
                        isSelected
                          ? 'bg-[#f5c518]/18 text-[#facc15]'
                          : 'text-zinc-200 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {opt.id === 'hourly' && <Clock className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
                        {opt.id === 'daily' && <Flame className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
                        {opt.id === 'sankranthi' && <Sun className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
                        <span className="truncate">{t(opt.labelKey)}</span>
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Zero-Scroll Flex Stack of Compact Cards */}
      <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
        {filteredContests.map(c => {
          const isActive = c.status === 'Active';
          const isDaily = !!c.isDailyStreak;
          const isHourly = c.id === 'hourly-sprint';
          const hasPrizeTiers = Array.isArray(c.prizeTiers) && c.prizeTiers.length > 0;
          const visualMeta = CONTEST_VISUAL_META[c.id];
          const displayTitle = visualMeta ? t(visualMeta.titleKey) : c.title;
          const typeLabel = visualMeta?.typeKey ? t(visualMeta.typeKey) : '';
          const shortDeadline = formatShortDate(c.deadline, lang);
          const isSingleView = filteredContests.length === 1;

          return (
            <div
              key={c.id}
              role="button"
              tabIndex={0}
              aria-label={`${displayTitle} — ${t('tapForRules')}`}
              onClick={() => setSelectedRuleContestId(c.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedRuleContestId(c.id);
                }
              }}
              className={`rounded-2xl px-3.5 py-2 border transition cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5c518]/60 flex flex-col justify-between gap-1 overflow-hidden ${
                isSingleView ? 'flex-none py-3.5 gap-3' : 'flex-1 min-h-0'
              } ${
                isDaily
                  ? 'bg-gradient-to-br from-[#16130b] via-[#111114] to-[#111114] border-[#f5c518]/35'
                  : 'bg-[#111114] border-white/10 hover:border-[#f5c518]/35'
              }`}
            >
              {/* Row 1: Unboxed Status · Type / Date & Prize / Streak (no total when prizeTiers exist) */}
              <div className="flex items-center justify-between gap-2 text-[11px] shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`font-bold whitespace-nowrap ${
                      isDaily
                        ? 'text-[#facc15]'
                        : isActive
                        ? 'text-emerald-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    {getStatusLabel(c)}
                  </span>
                  {typeLabel && !isDaily && !shortDeadline && (
                    <>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="text-zinc-400 truncate">{t('ruleEveryHour')}</span>
                    </>
                  )}
                  {shortDeadline && (
                    <>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="inline-flex items-center gap-1 text-zinc-400 tabular-nums shrink-0">
                        <Calendar className="w-3 h-3 text-zinc-500 shrink-0" />
                        {shortDeadline}
                      </span>
                    </>
                  )}
                </div>

                {isDaily ? (
                  <span className="font-bold text-[#facc15] flex items-center gap-1 shrink-0 tabular-nums">
                    <Flame className="w-3 h-3 text-[#f5c518] shrink-0" />
                    <span className="truncate max-w-[130px]">
                      {streakCount > 0 ? `${streakCount} ${t('dayStreak')}` : t('keepStreakAlive')}
                    </span>
                  </span>
                ) : hasPrizeTiers ? (
                  <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                ) : (
                  <span className="font-bold text-[#facc15] flex items-center gap-1 shrink-0 tabular-nums">
                    <Trophy className="w-3 h-3 text-[#f5c518] shrink-0" />
                    <span>{c.totalPrize}</span>
                  </span>
                )}
              </div>

              {/* Row 2: Serif Title + Subtle Rules Disclosure Chevron */}
              <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
                <h3 className="text-[14.5px] font-bold font-serif text-zinc-50 leading-[1.4] truncate py-0.5">
                  {displayTitle}
                </h3>
                {!hasPrizeTiers && (
                  <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                )}
              </div>

              {/* Compact Unboxed 1st / 2nd / 3rd Prize Row (No Total) */}
              {hasPrizeTiers && (
                <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold tabular-nums shrink-0">
                  {c.prizeTiers.map((tier, idx) => (
                    <React.Fragment key={tier.rankKey}>
                      {idx > 0 && <span aria-hidden="true" className="text-zinc-600 font-normal">·</span>}
                      <span
                        className={`whitespace-nowrap truncate ${
                          idx === 0
                            ? 'text-[#facc15]'
                            : idx === 1
                            ? 'text-zinc-200'
                            : 'text-amber-400/90'
                        }`}
                      >
                        {t(tier.rankKey)} {tier.amount}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              )}

              {/* Row 3: Compact Inline Schedule / Streak / 4 Mini Visual Rule Icons */}
              {isHourly && (
                <div className="grid grid-cols-4 gap-1.5 shrink-0">
                  {SHOWTIME_SLOTS.map(slot => {
                    const isNext = slot.hour === nextSlotHour;
                    return (
                      <span
                        key={slot.label}
                        className={`text-center text-[10.5px] font-bold py-1 rounded-lg tabular-nums transition ${
                          isNext
                            ? 'bg-[#f5c518] text-black'
                            : 'bg-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {slot.label}
                      </span>
                    );
                  })}
                </div>
              )}

              {isDaily && weekDays.length > 0 && (
                <div className="flex items-center justify-between gap-2 min-w-0 shrink-0">
                  <div className="grid grid-cols-7 gap-1 flex-1 min-w-0 max-w-[230px]">
                    {weekDays.map(day => (
                      <span
                        key={day.dateKey}
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition mx-auto ${
                          day.completed
                            ? 'bg-[#f5c518] text-black'
                            : day.isToday
                            ? 'border border-dashed border-[#facc15]/75 text-[#facc15]'
                            : 'bg-white/[0.06] text-zinc-500'
                        }`}
                      >
                        {day.completed ? <Check className="w-3 h-3 stroke-[3]" /> : day.dayLetter}
                      </span>
                    ))}
                  </div>
                  <span className="text-[10.5px] font-semibold text-zinc-400 text-right leading-[1.45] line-clamp-2 min-w-0 flex-1">
                    {postedToday ? t('postedToday') : t('startStreak')}
                  </span>
                </div>
              )}

              {!isHourly && !isDaily && (
                <div
                  className={`grid gap-1.5 shrink-0 ${
                    (visualMeta?.rules || []).length === 2 ? 'grid-cols-2' : 'grid-cols-4'
                  }`}
                >
                  {(visualMeta?.rules || []).map((rule, idx) => {
                    const RuleIcon = rule.icon;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl bg-white/[0.04]"
                      >
                        <RuleIcon className="w-3.5 h-3.5 text-[#facc15]/90 shrink-0" />
                        <span className="text-[11px] font-semibold text-zinc-300 leading-[1.45] py-0.5 truncate">
                          {t(rule.shortLabelKey || rule.labelKey)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Row 4: Compact Action Buttons (stop propagation so card tap opens rules only) */}
              <div className="flex items-center gap-2 pt-1.5 border-t border-white/[0.08] shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectContest(c.id);
                  }}
                  className="flex-1 min-h-[34px] py-1.5 px-2.5 rounded-xl bg-[#18181c] hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-semibold text-center transition tabular-nums whitespace-nowrap active:scale-[0.98]"
                >
                  {isDaily ? `${t('navFeed')} (${c.entriesCount})` : `${t('entries')} (${c.entriesCount})`}
                </button>
                {isActive && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEnterContest(c.id);
                    }}
                    className="flex-1 min-h-[34px] py-1.5 px-2.5 rounded-xl bg-[#f5c518] hover:bg-[#fde047] text-black text-xs font-bold text-center transition flex items-center justify-center gap-1 active:scale-[0.98] whitespace-nowrap"
                  >
                    <span>{isDaily ? t('postDailyMuggu') : t('enterBtn')}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Judging Criteria Bottom Sheet */}
      {showJudgingSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md"
          onClick={() => setShowJudgingSheet(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('judgingCriteria')}
            className="w-full max-w-md bg-[#0c0c10]/95 backdrop-blur-2xl border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pt-3 shadow-2xl space-y-4 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto sm:hidden" aria-hidden="true" />

            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div className="min-w-0">
                <h3 className="text-base font-bold font-serif text-zinc-50">
                  {t('judgingCriteria')}
                </h3>
                <p className="text-xs text-[#facc15]/90 font-medium flex items-center gap-1 mt-0.5 tabular-nums">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                  <span>{t('blindJury')}</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span>40</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowJudgingSheet(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-zinc-200 shrink-0"
                aria-label={t('closeLabel')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {criteria.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#f5c518]/12 text-[#facc15] flex items-center justify-center shrink-0">
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-zinc-100 truncate">{item.label}</p>
                      <p className="text-[11px] font-semibold text-[#facc15]/85 tabular-nums">
                        {item.pts} pts
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowJudgingSheet(false)}
              className="w-full min-h-[44px] py-2.5 rounded-2xl bg-[#f5c518] hover:bg-[#fde047] text-black text-xs font-bold transition active:scale-[0.98]"
            >
              {t('gotItBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Contest Rules & Details Bottom Sheet */}
      {selectedRuleContest && (() => {
        const c = selectedRuleContest;
        const isDaily = !!c.isDailyStreak;
        const isHourly = c.id === 'hourly-sprint';
        const isActive = c.status === 'Active';
        const visualMeta = CONTEST_VISUAL_META[c.id];
        const displayTitle = visualMeta ? t(visualMeta.titleKey) : c.title;
        const visualRules = visualMeta?.rules || [];
        const shortDeadline = formatShortDate(c.deadline, lang);

        return (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md"
            onClick={() => setSelectedRuleContestId(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={displayTitle}
              className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-[#0c0c10]/95 backdrop-blur-2xl border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pt-3 shadow-2xl space-y-4 animate-in slide-in-from-bottom duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto sm:hidden" aria-hidden="true" />

              {/* Sheet Header */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className={isDaily ? 'font-bold text-[#facc15]' : 'font-bold text-emerald-400'}>
                      {getStatusLabel(c)}
                    </span>
                    {shortDeadline && (
                      <>
                        <span aria-hidden="true" className="text-zinc-600">·</span>
                        <span className="text-zinc-400 tabular-nums">{shortDeadline}</span>
                      </>
                    )}
                    {(!Array.isArray(c.prizeTiers) || c.prizeTiers.length === 0) && (
                      <>
                        <span aria-hidden="true" className="text-zinc-600">·</span>
                        <span className="font-bold text-[#facc15] tabular-nums">
                          {isDaily
                            ? streakCount > 0
                              ? `${streakCount} ${t('dayStreak')}`
                              : t('keepStreakAlive')
                            : c.totalPrize}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-bold font-serif text-zinc-50 leading-snug">
                    {displayTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRuleContestId(null)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-zinc-200 shrink-0"
                  aria-label={t('closeLabel')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 3-Tier Visual Prize Row (No Total) */}
              {Array.isArray(c.prizeTiers) && c.prizeTiers.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {c.prizeTiers.map((tier, idx) => (
                    <div
                      key={tier.rankKey}
                      className={`flex flex-col items-center justify-center text-center rounded-2xl py-2.5 px-1.5 border ${
                        idx === 0
                          ? 'bg-[#f5c518]/12 border-[#f5c518]/35'
                          : 'bg-white/[0.04] border-white/[0.08]'
                      }`}
                    >
                      <span
                        className={`text-[10.5px] font-bold ${
                          idx === 0
                            ? 'text-[#facc15]'
                            : idx === 1
                            ? 'text-zinc-300'
                            : 'text-amber-400/90'
                        }`}
                      >
                        {t(tier.rankKey)}
                      </span>
                      <span className="text-sm font-bold text-zinc-50 tabular-nums mt-0.5">
                        {tier.amount}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Visual 2-Photo Step Guide for Sankranthi */}
              {c.id === 'sankranti-2026' && <TwoPhotoGuide />}

              {/* Full Showtime Schedule for 3-Hourly */}
              {isHourly && (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-1.5">
                    {SHOWTIME_SLOTS.map(slot => {
                      const isNext = slot.hour === nextSlotHour;
                      return (
                        <span
                          key={slot.label}
                          className={`text-center text-xs font-bold py-2 rounded-xl tabular-nums ${
                            isNext
                              ? 'bg-[#f5c518] text-black'
                              : 'bg-white/[0.06] text-zinc-300'
                          }`}
                        >
                          {slot.label}
                        </span>
                      );
                    })}
                  </div>
                  <p className="text-xs text-zinc-400 text-center">
                    {t('judgedFourTimesDaily')}
                  </p>
                </div>
              )}

              {/* Full 7-Day Rolling Streak Bar for Daily */}
              {isDaily && weekDays.length > 0 && (
                <div className="flex flex-col gap-2.5 bg-white/[0.04] border border-white/[0.08] rounded-2xl p-3">
                  <div className="grid grid-cols-7 gap-1.5 place-items-center">
                    {weekDays.map(day => (
                      <span
                        key={day.dateKey}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                          day.completed
                            ? 'bg-[#f5c518] text-black'
                            : day.isToday
                            ? 'border border-dashed border-[#facc15]/75 text-[#facc15]'
                            : 'bg-white/[0.06] text-zinc-500'
                        }`}
                      >
                        {day.completed ? <Check className="w-4 h-4 stroke-[3]" /> : day.dayLetter}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs font-semibold text-zinc-200 text-center pt-2 border-t border-white/[0.08]">
                    {postedToday ? t('postedToday') : t('startStreak')}
                  </p>
                </div>
              )}

              {/* Rules Icon Grid */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-zinc-300">{t('rulesTitle')}</h4>
                <div
                  className={`grid gap-2 ${
                    visualRules.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                  }`}
                >
                  {visualRules.map((rule, idx) => {
                    const RuleIcon = rule.icon;
                    return (
                      <div
                        key={idx}
                        className="flex flex-col items-center justify-center text-center gap-1.5 py-3 px-2 rounded-2xl bg-white/[0.04] border border-white/[0.08]"
                      >
                        <RuleIcon className="w-4.5 h-4.5 text-[#facc15]" />
                        <span className="text-[11px] font-semibold text-zinc-200 leading-tight">
                          {t(rule.labelKey)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Prize / Contest Description */}
              {c.prizeDetails && (
                <p className="text-xs text-zinc-400 leading-relaxed">{c.prizeDetails}</p>
              )}

              {/* Direct Actions */}
              <div className="flex items-center gap-2.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRuleContestId(null);
                    onSelectContest(c.id);
                  }}
                  className="flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl bg-[#18181c] hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-semibold text-center transition tabular-nums whitespace-nowrap"
                >
                  {isDaily ? `${t('navFeed')} (${c.entriesCount})` : `${t('entries')} (${c.entriesCount})`}
                </button>
                {isActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRuleContestId(null);
                      onEnterContest(c.id);
                    }}
                    className="flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl bg-[#f5c518] hover:bg-[#fde047] text-black text-xs font-bold text-center transition flex items-center justify-center gap-1 active:scale-[0.98] whitespace-nowrap"
                  >
                    <span>{isDaily ? t('postDailyMuggu') : t('enterBtn')}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
