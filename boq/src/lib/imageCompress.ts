/**
 * Client-side automatic image compression when an image exceeds maxBytes (default ~3.5 MB).
 * Keeps server 4 MB upload limit happy without rejecting user photos taken on mobile phones.
 */

export async function compressImageIfNeeded(
  file: File,
  maxBytes = 3.5 * 1024 * 1024
): Promise<{ file: File; wasCompressed: boolean }> {
  const isCompressibleImage = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
  if (!isCompressibleImage || file.size <= maxBytes || typeof window === 'undefined') {
    return { file, wasCompressed: false };
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ file, wasCompressed: false });
        return;
      }

      const maxDimCandidates = [1920, 1440, 1080, 800];
      const qualityCandidates = [0.85, 0.72, 0.58];
      let bestBlob: Blob | null = null;

      for (const maxDim of maxDimCandidates) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        for (const q of qualityCandidates) {
          const blob = await new Promise<Blob | null>((res) =>
            canvas.toBlob((b) => res(b), 'image/jpeg', q)
          );
          if (!blob) continue;
          bestBlob = blob;
          if (blob.size <= maxBytes) {
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
            resolve({
              file: new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }),
              wasCompressed: true,
            });
            return;
          }
        }
      }

      if (bestBlob && bestBlob.size < file.size) {
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
        resolve({
          file: new File([bestBlob], `${baseName}.jpg`, { type: 'image/jpeg' }),
          wasCompressed: true,
        });
      } else {
        resolve({ file, wasCompressed: false });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ file, wasCompressed: false });
    };

    img.src = objectUrl;
  });
}
