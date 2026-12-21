'use client';

/**
 * Compress an image File, Blob, data URL, or HTMLVideoElement frame into WebP
 * (max 400x400px, quality 0.75 by default) so IndexedDB storage and Supabase sync stay fast.
 */
export function compressCanvasToWebP(
  source: HTMLImageElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
  maxSize: number = 400,
  quality: number = 0.75
): string {
  const safeW = sourceWidth || 400;
  const safeH = sourceHeight || 400;

  let targetW = safeW;
  let targetH = safeH;

  if (targetW > maxSize || targetH > maxSize) {
    if (targetW >= targetH) {
      targetH = Math.round((targetH * maxSize) / targetW);
      targetW = maxSize;
    } else {
      targetW = Math.round((targetW * maxSize) / targetH);
      targetH = maxSize;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, targetW);
  canvas.height = Math.max(1, targetH);

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

  // Prefer WebP; fall back to JPEG only if browser lacks WebP encoder
  const webpDataUrl = canvas.toDataURL('image/webp', quality);
  if (webpDataUrl.startsWith('data:image/webp')) {
    return webpDataUrl;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressImageFileToWebP(
  file: File | Blob,
  maxSize: number = 400,
  quality: number = 0.75
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('File read error'));
    reader.readAsDataURL(file);
  });

  return compressDataUrlToWebP(dataUrl, maxSize, quality);
}

export async function compressDataUrlToWebP(
  dataUrl: string,
  maxSize: number = 400,
  quality: number = 0.75
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const compressed = compressCanvasToWebP(
          img,
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
          maxSize,
          quality
        );
        resolve(compressed || dataUrl);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = dataUrl;
  });
}
