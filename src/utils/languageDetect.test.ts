import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeLocaleToLanguage,
  detectDeviceLanguageFromSources,
  resolveInitialLanguage
} from './languageDetect';

test('normalizes regional BCP-47 tags and ISO-639-2 aliases', () => {
  assert.equal(normalizeLocaleToLanguage('te-IN'), 'te');
  assert.equal(normalizeLocaleToLanguage('te_IN'), 'te');
  assert.equal(normalizeLocaleToLanguage('tel'), 'te');
  assert.equal(normalizeLocaleToLanguage('kn-IN'), 'kn');
  assert.equal(normalizeLocaleToLanguage('kan-IN'), 'kn');
  assert.equal(normalizeLocaleToLanguage('ta-SG'), 'ta');
  assert.equal(normalizeLocaleToLanguage('tam'), 'ta');
  assert.equal(normalizeLocaleToLanguage('ml-IN'), 'ml');
  assert.equal(normalizeLocaleToLanguage('mal'), 'ml');
  assert.equal(normalizeLocaleToLanguage('hi-IN'), 'hi');
  assert.equal(normalizeLocaleToLanguage('hin'), 'hi');
  assert.equal(normalizeLocaleToLanguage('en-US'), 'en');
  assert.equal(normalizeLocaleToLanguage('fr-FR'), null);
  assert.equal(normalizeLocaleToLanguage(''), null);
});

test('detects first supported device language across navigator.languages, navigator.language, and Intl', () => {
  assert.equal(
    detectDeviceLanguageFromSources({ languages: ['te-IN', 'en-US'], language: 'en-US' }),
    'te'
  );
  assert.equal(
    detectDeviceLanguageFromSources({ languages: ['fr-FR', 'kn-IN', 'en-US'] }),
    'kn'
  );
  assert.equal(
    detectDeviceLanguageFromSources({ languages: [], language: 'ta_IN' }),
    'ta'
  );
  assert.equal(
    detectDeviceLanguageFromSources({ languages: null, language: null, intlLocale: 'ml-IN' }),
    'ml'
  );
  assert.equal(
    detectDeviceLanguageFromSources({ languages: ['de-DE'], language: 'ja-JP', intlLocale: 'fr-CA' }),
    'en'
  );
});

test('resolves device language as default unless a distinct manual override is stored', () => {
  assert.deepEqual(resolveInitialLanguage(null, 'te'), { lang: 'te', isManual: false });
  assert.deepEqual(resolveInitialLanguage('', 'kn'), { lang: 'kn', isManual: false });
  assert.deepEqual(resolveInitialLanguage('invalid', 'ta'), { lang: 'ta', isManual: false });
  // Selecting the same language as device keeps automatic mode active
  assert.deepEqual(resolveInitialLanguage('te', 'te'), { lang: 'te', isManual: false });
  // Distinct saved language stays as explicit manual override
  assert.deepEqual(resolveInitialLanguage('hi', 'te'), { lang: 'hi', isManual: true });
});
