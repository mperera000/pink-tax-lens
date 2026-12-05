import { Alert, Platform } from 'react-native';

export const isWeb = Platform.OS === 'web';

/** Alert.alert does nothing in a browser, so the web build uses window.alert. */
export function notify(title: string, message?: string) {
  if (isWeb) window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

/**
 * Browsers ignore the picker's quality option and phone photos are several MB, which is over the
 * backend's request limit. Redraws the photo at most 1280 px wide as a JPEG and returns its base64.
 */
export async function shrinkForUpload(uri: string, maxSide = 1280): Promise<string | null> {
  if (!isWeb) return null;
  try {
    const img = new window.Image();
    img.src = uri;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.7).split(',')[1] ?? null;
  } catch {
    return null;
  }
}

/** Web share: the system share sheet where the browser has one, otherwise copy the text. */
export async function webShare(text: string, url?: string): Promise<void> {
  const nav = window.navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share) return nav.share({ title: 'Pink Twin', text, url });
  await nav.clipboard.writeText(url ? `${text} ${url}` : text);
  notify('Copied', 'The message is on your clipboard, ready to paste.');
}
