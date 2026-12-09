function dimensions(bytes: Uint8Array, mime: string): [number, number] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tag = (offset: number, length: number) => String.fromCharCode(...bytes.subarray(offset, offset + length));
    if (mime === 'image/png' && bytes.length >= 33 && tag(12, 4) === 'IHDR') {
        let offset = 8;
        let ended = false;
        while (offset + 12 <= bytes.length) {
            const length = view.getUint32(offset);
            if (length > bytes.length - offset - 12) throw new Error('Invalid PNG chunk.');
            const kind = tag(offset + 4, 4);
            if (kind === 'acTL') throw new Error('Animated PNG is not supported.');
            if (kind === 'IEND') {
                if (length !== 0 || offset + 12 !== bytes.length) throw new Error('Invalid PNG ending.');
                ended = true;
                break;
            }
            offset += length + 12;
        }
        if (!ended) throw new Error('Incomplete PNG image.');
        return [view.getUint32(16), view.getUint32(20)];
    }
    if (mime === 'image/webp' && bytes.length >= 30) {
        if (view.getUint32(4, true) !== bytes.length - 8) throw new Error('Invalid WebP container.');
        for (let offset = 12; offset < bytes.length;) {
            if (offset + 8 > bytes.length) throw new Error('Invalid WebP chunk.');
            const length = view.getUint32(offset + 4, true);
            const kind = tag(offset, 4);
            if (kind === 'ANIM' || kind === 'ANMF') throw new Error('Animated WebP is not supported.');
            if (length + (length % 2) > bytes.length - offset - 8) throw new Error('Invalid WebP chunk.');
            offset += 8 + length + (length % 2);
        }
        const kind = tag(12, 4);
        if (kind === 'VP8X') {
            if (bytes[20]! & 2) throw new Error('Animated WebP is not supported.');
            return [1 + (bytes[24]! | bytes[25]! << 8 | bytes[26]! << 16), 1 + (bytes[27]! | bytes[28]! << 8 | bytes[29]! << 16)];
        }
        if (kind === 'VP8L' && bytes[20] === 47) {
            const bits = view.getUint32(21, true);
            return [1 + (bits & 16383), 1 + ((bits >>> 14) & 16383)];
        }
        if (kind === 'VP8 ' && bytes[23] === 157 && bytes[24] === 1 && bytes[25] === 42) {
            return [view.getUint16(26, true) & 16383, view.getUint16(28, true) & 16383];
        }
    }
    if (mime === 'image/jpeg') {
        let i = 2;
        while (i + 4 <= bytes.length && bytes[i] === 255) {
            while (bytes[i] === 255) i++;
            const marker = bytes[i++]!;
            if (marker === 217 || marker === 218 || i + 2 > bytes.length) break;
            const length = view.getUint16(i);
            if (length < 2 || i + length > bytes.length) break;
            if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker) && length >= 8) {
                return [view.getUint16(i + 5), view.getUint16(i + 3)];
            }
            i += length;
        }
    }
    throw new Error('Invalid or unsupported image header.');
}

function validateDimensions(width: number, height: number): void {
    if (!width || !height || width > 4096 || height > 4096 || width * height > 8000000) throw new Error('Image must be at most 4096 pixels per side and 8 megapixels.');
}

export async function decodeIllustration(file: File): Promise<HTMLImageElement> {
    if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Choose an image smaller than 5 MiB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v);
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    const mime = png ? 'image/png' : jpeg ? 'image/jpeg' : webp ? 'image/webp' : '';
    if (!mime || (file.type && file.type !== mime)) throw new Error('Only valid PNG, JPEG and WebP images are accepted.');
    validateDimensions(...dimensions(bytes, mime));
    const bitmap = await createImageBitmap(new Blob([file], { type: mime }));
    const canvas = document.createElement('canvas');
    try {
        validateDimensions(bitmap.width, bitmap.height);
        const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Image processing unavailable.');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const image = new Image();
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Image encoding failed.')), 'image/png'));
        const url = URL.createObjectURL(blob);
        try {
            image.src = url;
            await image.decode();
            return image;
        } finally {
            URL.revokeObjectURL(url);
        }
    } finally {
        bitmap.close();
        canvas.width = canvas.height = 1;
    }
}
