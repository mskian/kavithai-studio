const words = new Intl.Segmenter('ta', { granularity: 'word' });
const clusters = new Intl.Segmenter('ta', { granularity: 'grapheme' });
export const wordCount = (text: string) => Array.from(words.segment(text)).filter(part => part.isWordLike).length;
export function clean(text: string): string {
    return text.slice(0, 24000).replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '');
}
export function normalizeLineHeight(value: unknown): number {
    const n = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN;
    return Number.isFinite(n) ? Math.round(Math.max(1, Math.min(2.5, n)) * 10) / 10 : 1.4;
}
export function fitQuote(c: CanvasRenderingContext2D, text: string, width: number, height: number, maximum: number, font: (size: number) => string, auto = true, lineHeight = 1.4) {
    function layout(size: number) {
        c.font = font(size);
        const rows: string[] = [];
        const step = size * normalizeLineHeight(lineHeight);
        const measure = (line: string) => c.measureText(line).width;
        let overflow = false;
        for (const paragraph of text.split('\n')) {
            let line = '';
            for (const word of paragraph.trim().split(/\s+/u)) {
                const candidate = line ? `${line} ${word}` : word;
                if (measure(candidate) <= width) { line = candidate; continue; }
                if (line) { rows.push(line); line = ''; }
                if (measure(word) <= width) { line = word; continue; }
                for (const { segment } of clusters.segment(word)) {
                    if (line && measure(line + segment) > width) { rows.push(line); line = ''; }
                    if (measure(segment) > width) overflow = true;
                    line += segment;
                }
            }
            rows.push(line);
            if (rows.length * step > height) return { rows, size, step, fits: false };
        }
        return { rows, size, step, fits: !overflow && rows.length * step <= height };
    }
    if (!auto) return layout(Math.max(8, Math.floor(maximum)));
    let low = 8, high = Math.max(8, Math.floor(maximum));
    let best = layout(low);
    if (!best.fits) return best;
    while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const result = layout(mid);
        if (result.fits) { best = result; low = mid + 1; } else high = mid - 1;
    }
    return best;
}
