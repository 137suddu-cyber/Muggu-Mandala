import React, { useMemo, useState } from 'react';
import { Bell, Camera, Check, Flame, PenTool } from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';
import { getChallenge, previewDots } from './challenge.js';
import { isReminderOn, reminderSupported, turnReminderOff, turnReminderOn } from './reminder.js';

const IDEAS = ['star', 'lotus', 'knot', 'chariot'];

export default function TodayTab({ dailyStreak, onDraw, onAddPhoto }) {
  const { t, lang } = useLanguage();
  const challenge = getChallenge();
  const dots = useMemo(() => previewDots(challenge), [challenge.id]);
  const [reminderOn, setReminderOn] = useState(isReminderOn);
  const [reminderDenied, setReminderDenied] = useState(false);

  const gridLabel =
    challenge.gridPattern === 'ner'
      ? `${challenge.dotCount}×${challenge.dotCount} ${t('dots')}`
      : `${challenge.dotCount}–1 ${t('dots')}`;
  const dateLabel = new Date().toLocaleDateString(lang === 'en' ? 'en-IN' : `${lang}-IN`, {
    weekday: 'long', day: 'numeric', month: 'long'
  });
  const { currentStreak, bestStreak, postedToday, weekDays } = dailyStreak;

  const toggleReminder = async () => {
    setReminderDenied(false);
    try {
      if (reminderOn) {
        await turnReminderOff();
        setReminderOn(false);
      } else if (await turnReminderOn(t('notifTitle'), t('notifBody'))) {
        setReminderOn(true);
      } else {
        setReminderDenied(true);
      }
    } catch (err) {
      console.error('Reminder failed:', err);
      setReminderDenied(true);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      <section className="bg-gradient-to-br from-[#1b170c] to-[#111114] border border-[#f5c518]/35 rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-zinc-400">{dateLabel}</p>
            <p className="text-xs font-bold text-[#facc15] mt-2">
              {challenge.isSankranti ? t('sankrantiHeading') : t('todayHeading')}
            </p>
            <h2 className="text-2xl font-bold font-serif text-zinc-50 leading-snug">
              {t(`theme_${challenge.theme}`)}
            </h2>
            <p className="text-sm text-zinc-300 mt-1 tabular-nums">{gridLabel}</p>
          </div>
          <svg viewBox="0 0 100 100" className="w-28 h-28 shrink-0" aria-hidden="true">
            {dots.map((d, i) => (
              <circle key={i} cx={d.x} cy={d.y} r="1.9" fill="#facc15" />
            ))}
          </svg>
        </div>
        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => onDraw(challenge)}
            className="min-h-[48px] px-3 py-2 rounded-2xl bg-[#f5c518] hover:bg-[#fde047] text-black text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <PenTool className="w-4 h-4 shrink-0" />
            <span>{t('drawToday')}</span>
          </button>
          <button
            type="button"
            onClick={onAddPhoto}
            className="min-h-[48px] px-3 py-2 rounded-2xl bg-[#18181c] hover:bg-white/10 border border-white/10 text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Camera className="w-4 h-4 shrink-0 text-[#facc15]" />
            <span>{t('addPhoto')}</span>
          </button>
        </div>
      </section>

      <section className="bg-[#111114] border border-white/10 rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Flame className={`w-5 h-5 shrink-0 ${currentStreak ? 'text-[#f5c518]' : 'text-zinc-500'}`} />
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-bold text-zinc-100 tabular-nums">
              {currentStreak ? `${currentStreak} ${t('dayStreak')}` : t('startStreak')}
            </p>
            <p className="text-xs text-zinc-400 tabular-nums">
              {postedToday ? t('postedToday') : t('keepStreakAlive')}
              {bestStreak > 0 && ` · ${t('bestStreak')} ${bestStreak}`}
            </p>
          </div>
        </div>
        <StreakWeek weekDays={weekDays} />
      </section>

      {reminderSupported && (
        <section className="bg-[#111114] border border-white/10 rounded-3xl p-4">
          <button
            type="button"
            role="switch"
            aria-checked={reminderOn}
            onClick={toggleReminder}
            className="w-full min-h-[44px] flex items-center gap-3 text-left"
          >
            <Bell className="w-5 h-5 text-[#facc15] shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-bold text-zinc-100">{t('reminderTitle')}</span>
              <span className="block text-xs text-zinc-400">{t('reminderSub')}</span>
            </span>
            <span className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${reminderOn ? 'bg-[#f5c518]' : 'bg-white/15'}`}>
              <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${reminderOn ? 'translate-x-5' : ''}`} />
            </span>
          </button>
          {reminderDenied && <p className="text-xs text-amber-200 mt-2">{t('reminderDenied')}</p>}
        </section>
      )}

      <section className="space-y-2">
        <div>
          <h3 className="text-sm font-bold text-zinc-100">{t('ideasTitle')}</h3>
          <p className="text-xs text-zinc-400">{t('sampleArt')}</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {IDEAS.map((id) => (
            <figure key={id} className="rounded-2xl overflow-hidden bg-[#111114] border border-white/10">
              <img src={`/assets/samples/${id}.webp`} alt="" loading="lazy" className="w-full aspect-square object-cover" />
              <figcaption className="px-3 py-2 text-xs font-semibold text-zinc-200">{t(`theme_${id}`)}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}

export function StreakWeek({ weekDays }) {
  const { lang } = useLanguage();
  return (
    <div className="grid grid-cols-7 gap-1.5 place-items-center">
      {weekDays.map((day) => (
        <span
          key={day.dateKey}
          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${
            day.completed
              ? 'bg-[#f5c518] text-black'
              : day.isToday
                ? 'border border-dashed border-[#facc15]/75 text-[#facc15]'
                : 'bg-white/[0.06] text-zinc-400'
          }`}
        >
          {day.completed ? (
            <Check className="w-4 h-4 stroke-[3]" />
          ) : (
            new Date(`${day.dateKey}T12:00`).toLocaleDateString(`${lang}-IN`, { weekday: 'narrow' })
          )}
        </span>
      ))}
    </div>
  );
}
