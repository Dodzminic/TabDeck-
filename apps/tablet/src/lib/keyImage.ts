import { isKeyImage } from '@tabdeck/protocol';

/** The centred square of a w×h picture, so any photo fills a key without stretching. */
export function centerSquare(w: number, h: number) {
  const side = Math.min(w, h);
  return { sx: Math.round((w - side) / 2), sy: Math.round((h - side) / 2), side };
}

/**
 * Turns any picture the person picks into a small square key image (a WebP data URL, PNG where WebP can't be
 * made). Drawing through a canvas also means only plain pixels are kept, whatever the file was.
 * Returns null when the file isn't a picture the tablet can read.
 */
export async function toKeyImage(file: File): Promise<string | null> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    return null;
  }
  const { sx, sy, side } = centerSquare(bmp.width, bmp.height);
  for (const [size, q] of [[128, 0.85], [96, 0.75], [72, 0.6]] as const) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    if (!g) break;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, sx, sy, side, side, 0, 0, size, size);
    let url = c.toDataURL('image/webp', q);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png');
    if (isKeyImage(url)) {
      bmp.close();
      return url;
    }
  }
  bmp.close();
  return null;
}
