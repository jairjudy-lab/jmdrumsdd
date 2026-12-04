export async function compressBlobToDataUrl(
  blob: Blob,
  maxDim = 1400,
  maxChars = 650000
): Promise<{ dataUrl: string; mimeType: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  const ratio = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Canvas indisponível neste navegador.');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.86;
  let mimeType = 'image/webp';
  let dataUrl = canvas.toDataURL(mimeType, quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  while (dataUrl.length > maxChars && quality > 0.35) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  return { dataUrl, mimeType, width, height };
}

export async function fetchUrlAsBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Não foi possível carregar a imagem selecionada.');
  }
  return response.blob();
}

export async function createCompactThumbnail(dataUrl: string, maxDim = 560): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, 190000));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      let out = c.toDataURL('image/webp', 0.8);
      if (!out.startsWith('data:image/webp')) {
        out = c.toDataURL('image/jpeg', 0.8);
      }
      resolve(out.length <= 190000 ? out : c.toDataURL('image/jpeg', 0.55));
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export function extractBase64Payload(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  let mimeType = match[1].toLowerCase();
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    mimeType = 'image/jpeg';
  }
  return { mimeType, data: match[2] };
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}
