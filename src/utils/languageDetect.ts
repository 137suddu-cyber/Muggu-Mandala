export type AppLanguageCode = 'te' | 'kn' | 'ta' | 'ml' | 'hi' | 'en';

export const SUPPORTED_LANGUAGE_CODES: readonly AppLanguageCode[] = [
  'te',
  'kn',
  'ta',
  'ml',
  'hi',
  'en'
] as const;

const SUPPORTED_SET = new Set<string>(SUPPORTED_LANGUAGE_CODES);

const LOCALE_ALIASES: Record<string, AppLanguageCode> = {
  tel: 'te',
  kan: 'kn',
  tam: 'ta',
  mal: 'ml',
  hin: 'hi',
  eng: 'en'
};

export function normalizeLocaleToLanguage(locale: unknown): AppLanguageCode | null {
  if (!locale || typeof locale !== 'string') return null;
  const cleaned = locale.trim().toLowerCase();
  if (!cleaned) return null;
  const base = cleaned.split(/[-_]/)[0];
  if (SUPPORTED_SET.has(base)) {
    return base as AppLanguageCode;
  }
  if (base in LOCALE_ALIASES) {
    return LOCALE_ALIASES[base];
  }
  return null;
}

export interface LanguageSources {
  languages?: readonly string[] | null;
  language?: string | null;
  intlLocale?: string | null;
}

export function detectDeviceLanguageFromSources(sources: LanguageSources): AppLanguageCode {
  const candidates: string[] = [];
  if (Array.isArray(sources.languages)) {
    for (const item of sources.languages) {
      if (typeof item === 'string') candidates.push(item);
    }
  }
  if (typeof sources.language === 'string') {
    candidates.push(sources.language);
  }
  if (typeof sources.intlLocale === 'string') {
    candidates.push(sources.intlLocale);
  }

  for (const candidate of candidates) {
    const match = normalizeLocaleToLanguage(candidate);
    if (match) return match;
  }
  return 'en';
}

export function detectDeviceLanguage(): AppLanguageCode {
  if (typeof navigator === 'undefined') return 'en';
  let intlLocale: string | null = null;
  try {
    intlLocale = Intl.DateTimeFormat().resolvedOptions().locale || null;
  } catch {
    intlLocale = null;
  }
  return detectDeviceLanguageFromSources({
    languages: navigator.languages,
    language: navigator.language,
    intlLocale
  });
}

export interface ResolvedLanguage {
  lang: AppLanguageCode;
  isManual: boolean;
}

export function resolveInitialLanguage(
  savedValue: string | null | undefined,
  deviceLang: AppLanguageCode
): ResolvedLanguage {
  const normalizedSaved = normalizeLocaleToLanguage(savedValue);
  if (normalizedSaved && normalizedSaved !== deviceLang) {
    return { lang: normalizedSaved, isManual: true };
  }
  return { lang: deviceLang, isManual: false };
}
