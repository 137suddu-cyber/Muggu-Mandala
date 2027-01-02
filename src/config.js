// Release switches for muggu.

/**
 * Shared feed, voting, jury scoring and prize contests.
 *
 * Keep this OFF until there is a real backend. Without one, every "community"
 * entry, vote and jury score exists only on the user's own phone, and the app
 * would be advertising cash prizes nobody can win. Before turning it on you need:
 * accounts + in-app account deletion, report/block + moderation, accepted terms,
 * published contest rules, and a way to pay winners.
 */
export const COMMUNITY_ENABLED = false;

/** Permanent once the first build is uploaded to Play. Must match capacitor.config.json. */
export const ANDROID_APP_ID = 'app.muggu';

/** Where the QR code and share text send people. */
export const SHARE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_APP_ID}`;

/**
 * Base URL of the deployed server.ts (only needed for AI Cleanup in the Android app).
 * Empty = AI Cleanup is hidden in the Android app; tracing stays fully on-device.
 */
export const API_BASE = import.meta.env.VITE_API_BASE || '';
