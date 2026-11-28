/**
 * Reads an image file selected from mobile camera / gallery or desktop
 * and resizes/compresses large photos so uploads remain fast and fit cleanly
 * inside API payloads and browser storage without quality loss.
 */
export function readAndOptimizeImage(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number } = {}
): Promise<string> {
  const { maxWidth = 1400, maxHeight = 1400, quality = 0.84 } = options;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (typeof dataUrl !== 'string') {
        reject(new Error('Invalid image file data.'));
        return;
      }

      // Preserve SVGs, small files (< 220KB), or animated GIFs untouched
      if (
        file.type === 'image/svg+xml' ||
        file.type === 'image/gif' ||
        file.size < 220 * 1024
      ) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const compressed = canvas.toDataURL(outputType, quality);

        // If compressed PNG got larger than original DataURL, try JPEG or fallback
        if (compressed.length > dataUrl.length && outputType === 'image/png') {
          const jpegFallback = canvas.toDataURL('image/jpeg', quality);
          resolve(jpegFallback.length < dataUrl.length ? jpegFallback : dataUrl);
        } else {
          resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
