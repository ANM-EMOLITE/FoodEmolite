const DEFAULT_MAX_KB = 200;
const DEFAULT_MAX_SIDE = 1280;

export async function compressCanvas(canvas: HTMLCanvasElement, fileName: string, maxSizeKB = DEFAULT_MAX_KB): Promise<File> {
    const toBlob = (quality: number) => new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('toBlob failed')), 'image/webp', quality));

    let quality = 0.9;
    let blob = await toBlob(quality);

    while (blob.size > maxSizeKB * 1024 && quality > 0.2) {
        quality -= 0.08;
        blob = await toBlob(quality);
    }

    return new File([blob], fileName.replace(/\.[^/.]+$/, '') + '.webp', { type: 'image/webp' });
}

export async function compressImage(file: File, maxSizeKB = DEFAULT_MAX_KB, maxSide = DEFAULT_MAX_SIDE): Promise<File> {
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = reject;
            image.src = url;
        });

        const ratio = Math.min(maxSide / img.width, maxSide / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);

        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        return await compressCanvas(canvas, file.name, maxSizeKB);
    } finally {
        URL.revokeObjectURL(url);
    }
}
