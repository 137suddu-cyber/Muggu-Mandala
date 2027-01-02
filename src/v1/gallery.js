import { INITIAL_ENTRIES } from '../data/mockData.js';
import { putImage, getImage, deleteImage } from '../utils/imageStore.js';

const KEY = 'muggu_vedika_entries_v1';
const SAMPLE_IDS = new Set(INITIAL_ENTRIES.map((e) => e.id));

function writeIndex(entries) {
  // Pictures stay in IndexedDB; only the small text index goes in localStorage.
  localStorage.setItem(KEY, JSON.stringify(entries.map(({ imageUrl, ...rest }) => rest)));
}

function readIndex() {
  const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
  return Array.isArray(parsed) ? parsed.filter((e) => e?.id && !SAMPLE_IDS.has(e.id)) : [];
}

/** Loads the user's own muggulu, moving pictures saved by older builds into IndexedDB. */
export async function loadGallery() {
  const stored = readIndex();
  const legacy = stored.filter((e) => typeof e.imageUrl === 'string');
  for (const e of legacy) await putImage(e.id, e.imageUrl);
  const entries = await Promise.all(
    stored.map(async (e) => ({ ...e, imageUrl: e.imageUrl || (await getImage(e.id)) || '' }))
  );
  if (legacy.length) writeIndex(entries);
  return entries;
}

/** Throws if the muggu could not be stored, so the caller never claims a save that didn't happen. */
export async function addToGallery(entry, entries) {
  await putImage(entry.id, entry.imageUrl);
  const next = [entry, ...entries];
  try {
    writeIndex(next);
  } catch (err) {
    await deleteImage(entry.id).catch(() => {});
    throw err;
  }
  navigator.storage?.persist?.().catch(() => {});
  return next;
}

export async function removeFromGallery(id, entries) {
  const next = entries.filter((e) => e.id !== id);
  writeIndex(next);
  await deleteImage(id);
  return next;
}
