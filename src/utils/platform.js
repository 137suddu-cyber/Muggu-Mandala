import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const isNative = Capacitor.isNativePlatform();

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.readAsDataURL(blob);
  });

const isCancel = (err) => err?.name === 'AbortError' || /cancel/i.test(err?.message || '');

function downloadInBrowser(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Opens the Android share sheet with a real file (WhatsApp, Instagram, Files, Photos...). */
async function shareNative(filename, blob, text) {
  const { uri } = await Filesystem.writeFile({
    path: `share/${filename}`,
    data: await blobToBase64(blob),
    directory: Directory.Cache,
    recursive: true
  });
  await Share.share({ files: [uri], ...(text ? { text } : {}) });
}

export function canShareFiles() {
  if (isNative) return true;
  try {
    return Boolean(navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }));
  } catch {
    return false;
  }
}

/** Returns 'shared' | 'downloaded' | 'cancelled'. Throws if the file could not be handed over. */
export async function shareFile(filename, blob, text = '') {
  try {
    if (isNative) {
      await shareNative(filename, blob, text);
      return 'shared';
    }
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return 'shared';
    }
  } catch (err) {
    if (isCancel(err)) return 'cancelled';
    if (isNative) throw err;
  }
  downloadInBrowser(filename, blob);
  return 'downloaded';
}

/** A WebView ignores <a download>, so on Android "save" goes through the share sheet too. */
export async function saveFile(filename, blob) {
  if (isNative) return shareFile(filename, blob);
  downloadInBrowser(filename, blob);
  return 'downloaded';
}
