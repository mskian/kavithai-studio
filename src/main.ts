import { decodeIllustration } from './upload';
import './style.css';
import { characters, type Character } from './characters';
import { themes } from './themes';
import { clean, wordCount, fitQuote, normalizeLineHeight } from './quote';
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const field = (id: string) => get<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(id);
const canvas = get<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx)
    throw new Error('Canvas unavailable');
const key = 'tamil-kavithai.settings.v1';
const defaults = { message: "தயக்கத்திலேயே\nபாதி வாழ்க்கையைத்\nதொலைப்பதை விட\nதுணிந்து இறங்கித்\nதோற்றுப் பார்ப்பதில் கூட\nஒரு கம்பீரம் இருக்கிறது", character: 'none', width: '80', height: '70', boxStyle: 'border', fitMode: 'auto', theme: 'coral', iconColor: 'match', customIconColor: '#ffffff', font: 'Anek Tamil', size: '52', padding: '46', lineHeight: '1.4', align: 'center', artSize: '25', weight: '600', format: 'square', textOpacity: '100', artOpacity: '100', tx: '0.5', ty: '0.5', ax: '0.5', ay: '0.85' };
const ids = Object.keys(defaults) as (keyof typeof defaults)[];
const tintedIcons = new Map<string, HTMLCanvasElement>();
let customImage: HTMLImageElement | undefined;
let uploadRevision = 0;
const customIds = new WeakMap<HTMLImageElement, number>();
const images = new Map<Character, HTMLImageElement>();
const pending = new Map<Character, Promise<HTMLImageElement>>();
const characterSelect = get<HTMLSelectElement>('character');
for (const [name, url] of Object.entries(characters)) {
    characterSelect.add(new Option(({ bunny: 'Rabbit', bike: 'Motorcycle', parrots: 'Parrot', bicycle: 'Cycling' } as Record<string, string>)[name] ?? name[0]!.toUpperCase() + name.slice(1), name));
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.character = name;
    button.setAttribute('aria-label', characterSelect.options[characterSelect.options.length - 1]!.text);
    button.title = characterSelect.options[characterSelect.options.length - 1]!.text;
    const img = new Image();
    img.src = url;
    img.alt = '';
    img.width = 48;
    img.height = 48;
    button.append(img);
    button.addEventListener('click', () => { characterSelect.value = name; changed(); });
    get('characters').append(button);
}
const themeSelect = get<HTMLSelectElement>('theme');
for (const name of Object.keys(themes))
    themeSelect.add(new Option(name[0]!.toUpperCase() + name.slice(1), name));
function apply(raw: unknown) {
    const data = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    for (const id of ids) {
        const el = field(id);
        const v = data[id];
        el.value = id === 'character' && v === 'chatbot' ? 'robot' : typeof v === 'string' ? v : defaults[id];
        if (id === 'lineHeight') el.value = String(normalizeLineHeight(typeof v === 'string' ? v : defaults.lineHeight));
        if (el instanceof HTMLSelectElement && el.selectedIndex < 0)
            el.value = defaults[id];
        if (['tx', 'ty', 'ax', 'ay'].includes(id))
            el.value = String(Math.max(0, Math.min(1, Number.isFinite(Number(el.value)) && el.value.trim() !== '' ? Number(el.value) : Number(defaults[id]))));
    }
    field('message').value = clean(field('message').value);
}
function restore() {
    try {
        apply(JSON.parse(localStorage.getItem(key) || '{}'));
    }
    catch {
        apply(defaults);
    }
}
function save() {
    try {
        localStorage.setItem(key, JSON.stringify(Object.fromEntries(ids.map(id => [id, id === 'character' && field(id).value === 'custom' ? 'none' : field(id).value]))));
    }
    catch { }
}
function number(id: string, min: number, max: number, fallback: number) {
    const value = field(id).value.trim();
    const n = Number(value);
    return value !== '' && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}
let noticeTimer = 0;

function notify(text: string): void {
  const notice = get<HTMLDivElement>("notice");
  const message = text.trim();

  window.clearTimeout(noticeTimer);
  noticeTimer = 0;

  if (!message) {
    notice.hidden = true;
    notice.textContent = "";
    return;
  }

  notice.textContent = message;
  notice.hidden = false;

  noticeTimer = window.setTimeout(() => {
    notice.hidden = true;
    notice.textContent = "";
    noticeTimer = 0;
  }, 3000);
}

function loadImage(name: Character): Promise<HTMLImageElement> {
    if (name === 'custom') return customImage ? Promise.resolve(customImage) : Promise.reject(new Error('Upload an illustration first'));
    const cached = images.get(name);
    if (cached)
        return Promise.resolve(cached);
    const existing = pending.get(name);
    if (existing)
        return existing;
    const promise = new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        const timer = window.setTimeout(() => { img.onload = img.onerror = null; reject(new Error('Illustration loading timed out')); }, 10000);
        img.onload = () => { clearTimeout(timer); if (!img.naturalWidth || !img.naturalHeight) {
            reject(new Error('Invalid illustration'));
            return;
        } images.set(name, img); resolve(img); };
        img.onerror = () => { clearTimeout(timer); reject(new Error('Illustration unavailable')); };
        img.src = characters[name as keyof typeof characters];
    }).finally(() => pending.delete(name));
    pending.set(name, promise);
    return promise;
}
const loadedFonts = new Set<string>();
const fontPending = new Map<string, Promise<boolean>>();
function loadFont(family: string, weight: string, text: string): Promise<boolean> {
    const spec = `${family === 'Meera Inimai' ? '400' : weight} 48px "${family}"`;
    const sample = Array.from(new Set(Array.from(text + ' தமிழ் கவிதை Aa'))).sort().join('');
    const cacheKey = spec + sample;
    if (loadedFonts.has(cacheKey)) return Promise.resolve(true);
    const existing = fontPending.get(cacheKey);
    if (existing) return existing;
    let timer = 0;
    const promise = Promise.race([
        document.fonts.load(spec, sample).then(faces => faces.length > 0 && faces.every(face => face.status === 'loaded')).catch(() => false),
        new Promise<boolean>(resolve => { timer = window.setTimeout(() => resolve(false), 10000); })
    ]).then(ok => { if (ok) { if (loadedFonts.size >= 64) loadedFonts.clear(); loadedFonts.add(cacheKey); } return ok; }).finally(() => { clearTimeout(timer); fontPending.delete(cacheKey); });
    fontPending.set(cacheKey, promise);
    return promise;
}
async function prepareFont(family: string, weight: string, text: string): Promise<string> {
    if (await loadFont(family, weight, text)) return family;
    if (family !== 'Catamaran' && await loadFont('Catamaran', weight, text)) return 'Catamaran';
    if (await loadFont('Noto Sans Tamil', weight, text)) return 'Noto Sans Tamil';
    throw new Error('Tamil font unavailable');
}
function iconColor(): string | null {
    switch (field('iconColor').value) {
        case 'original': return null;
        case 'white': return '#ffffff';
        case 'custom': {
            const color = field('customIconColor').value;
            return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : '#ffffff';
        }
        default: return palette()[1];
    }
}
function tintIcon(name: Character, image: HTMLImageElement, color: string | null): CanvasImageSource {
    if (color === null)
        return image;
    const cacheKey = `${name}:${name === 'custom' ? customIds.get(image) : 0}:${color}`;
    const cached = tintedIcons.get(cacheKey);
    if (cached) {
        tintedIcons.delete(cacheKey);
        tintedIcons.set(cacheKey, cached);
        return cached;
    }
    const surface = document.createElement('canvas');
    surface.width = image.naturalWidth;
    surface.height = image.naturalHeight;
    const context = surface.getContext('2d');
    if (!context)
        throw new Error('Icon canvas unavailable');
    context.drawImage(image, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = color;
    context.fillRect(0, 0, surface.width, surface.height);
    context.globalCompositeOperation = 'source-over';
    tintedIcons.set(cacheKey, surface);
    if (tintedIcons.size > 24) {
        const oldest = tintedIcons.keys().next().value;
        if (oldest !== undefined) {
            const expired = tintedIcons.get(oldest);
            tintedIcons.delete(oldest);
            if (expired)
                expired.width = expired.height = 1;
        }
    }
    return surface;
}
function settings() {
    const selected = field('character').value;
    return {
        character: (Object.hasOwn(characters, selected) || (selected === 'custom' && customImage) ? selected : 'none') as Character | 'none',
        message: clean(field('message').value),
        family: field('font').value,
        weight: field('weight').value,
        size: number('size', 12, 160, 52),
        pad: number('padding', 0, 120, 46),
        lineHeight: normalizeLineHeight(field('lineHeight').value),
        width: number('width', 25, 100, 80),
        height: number('height', 20, 100, 70),
        boxStyle: field('boxStyle').value,
        fitMode: field('fitMode').value,
        artSize: number('artSize', 20, 75, 25),
        fg: palette()[1],
        iconColor: iconColor(),
        bg: palette()[0],
        format: Object.hasOwn(formats, field('format').value) ? formats[field('format').value]! : formats.square!,
        textOpacity: number('textOpacity', 0, 100, 100) / 100,
        artOpacity: number('artOpacity', 0, 100, 100) / 100,
        tx: position('tx'), ty: position('ty'), ax: position('ax'), ay: position('ay'),
        align: field('align').value
    };
}
const formats: Record<string, readonly [
    number,
    number
]> = { portrait: [1080, 1350], square: [1080, 1080], story: [1080, 1920], og: [1200, 630], banner: [1920, 1080] };
function palette() {
    const name = field('theme').value;
    return Object.hasOwn(themes, name) ? themes[name as keyof typeof themes] : themes.terminal;
}
function position(id: 'tx' | 'ty' | 'ax' | 'ay') {
    const value = field(id).value.trim();
    const n = Number(value);
    return value !== '' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : Number(defaults[id]);
}
type Rect = {
    x: number;
    y: number;
    w: number;
    h: number;
};
let hit: {
    text: Rect;
    art: Rect;
} | undefined;
function draw(target: HTMLCanvasElement, s: ReturnType<typeof settings>, img: HTMLImageElement | null, family: string, preview: boolean) {
    const c = target.getContext('2d', { alpha: false });
    if (!c) throw new Error('Canvas unavailable');
    const [w, h] = s.format;
    const scale = preview ? Math.min(1, 900 / Math.max(w, h)) : 1;
    const pw = Math.round(w * scale), ph = Math.round(h * scale);
    if (target.width !== pw) target.width = pw;
    if (target.height !== ph) target.height = ph;
    c.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = s.bg;
    c.fillRect(0, 0, w, h);
    const margin = Math.min(24, w / 20, h / 20);
    const bw = (w - 2 * margin) * s.width / 100;
    const bh = (h - 2 * margin) * s.height / 100;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const bx = clamp(w * s.tx - bw / 2, margin, w - margin - bw);
    const by = clamp(h * s.ty - bh / 2, margin, h - margin - bh);
    let art = { x: -1, y: -1, w: 0, h: 0 };
    if (img && s.character !== 'none') {
        const ratio = img.naturalWidth / img.naturalHeight;
        const aw = Math.min(w * s.artSize / 100, w - 2 * margin, (h - 2 * margin) * ratio);
        const ah = aw / ratio;
        const ix = clamp(w * s.ax - aw / 2, margin, w - margin - aw);
        const iy = clamp(h * s.ay - ah / 2, margin, h - margin - ah);
        art = { x: ix / w, y: iy / h, w: aw / w, h: ah / h };
    }
    c.globalAlpha = 1;
    if (s.boxStyle !== 'none') {
        c.beginPath();
        c.roundRect(bx, by, bw, bh, Math.min(24, bw / 8, bh / 8));
        c.fillStyle = s.bg;
        c.fill();
        if (s.boxStyle === 'soft') {
            c.fillStyle = s.fg;
            c.globalAlpha = .13;
            c.fill();
            c.globalAlpha = .32;
            c.strokeStyle = s.fg;
            c.lineWidth = 2;
            c.stroke();
        } else {
            c.strokeStyle = s.fg;
            c.lineWidth = 2;
            c.stroke();
        }
        c.globalAlpha = 1;
        if (s.boxStyle === 'cowsay') {
            const bottom = by + bh;
            const top = bottom + 30 > h ? by : bottom;
            const direction = top === by ? -1 : 1;
            const targetX = art.w > 0 ? (art.x + art.w / 2) * w : bx + bw * .25;
            const center = clamp(targetX, bx + 32, bx + bw - 32);
            const tipX = clamp(center + 22, bx + 12, bx + bw - 12);
            const tipY = clamp(top + direction * 30, 2, h - 2);
            c.beginPath();
            c.moveTo(center - 15, top);
            c.lineTo(tipX, tipY);
            c.lineTo(center + 15, top);
            c.closePath();
            c.fillStyle = s.bg;
            c.fill();
            c.beginPath();
            c.moveTo(center - 15, top);
            c.lineTo(tipX, tipY);
            c.lineTo(center + 15, top);
            c.strokeStyle = s.fg;
            c.lineWidth = 3;
            c.stroke();
        }
    }
    const pad = Math.min(s.pad, Math.max(0, (Math.min(bw, bh) - 16) / 2));
    const font = (size: number) => `${family === 'Meera Inimai' ? '400' : s.weight} ${size}px "${family}", Catamaran, "Noto Sans Tamil", sans-serif`;
    const layout = fitQuote(c, s.message, bw - 2 * pad, bh - 2 * pad, s.size, font, s.fitMode === 'auto', s.lineHeight);
    c.save();
    c.beginPath(); c.rect(bx + pad, by + pad, bw - 2 * pad, bh - 2 * pad); c.clip();
    c.globalAlpha = s.textOpacity;
    c.font = font(layout.size);
    c.fillStyle = s.fg;
    c.textBaseline = 'middle';
    c.textAlign = s.align === 'left' ? 'left' : s.align === 'right' ? 'right' : 'center';
    const x = s.align === 'left' ? bx + pad : s.align === 'right' ? bx + bw - pad : bx + bw / 2;
    const y = by + Math.max(pad, (bh - layout.rows.length * layout.step) / 2);
    layout.rows.forEach((line, i) => c.fillText(line, x, y + (i + .5) * layout.step));
    c.restore();
    // Paint the illustration last so box fills and text cannot hide it.
    if (img && s.character !== 'none' && art.w > 0 && art.h > 0) {
        c.save();
        c.globalAlpha = s.artOpacity;
        c.drawImage(tintIcon(s.character, img, s.iconColor), art.x * w, art.y * h, art.w * w, art.h * h);
        c.restore();
    }
    if (preview) hit = { text: { x: bx / w, y: by / h, w: bw / w, h: bh / h }, art };
    return layout;
}
let selected: 'text' | 'art' = 'text';
let drag: {
    id: number;
    dx: number;
    dy: number;
} | undefined;
function point(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
}
function move(x: number, y: number) {
    const r = hit?.[selected];
    if (!r)
        return;
    const [w, h] = settings().format;
    const pad = Math.min(24, w / 20, h / 20);
    const clamp = (v: number, half: number, margin: number) => Math.max(half + margin, Math.min(1 - half - margin, v));
    field(selected === 'text' ? 'tx' : 'ax').value = String(clamp(x, r.w / 2, pad / w));
    field(selected === 'text' ? 'ty' : 'ay').value = String(clamp(y, r.h / 2, pad / h));
    changed();
}
canvas.addEventListener('pointerdown', e => {
    if (!hit || drag || e.button !== 0 || !e.isPrimary)
        return;
    const p = point(e);
    const contains = (r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const onArt = hit.art.w > 0 && hit.art.h > 0 && contains(hit.art);
    const onText = contains(hit.text);
    // Hit-test in reverse paint order; Alt allows selecting the box underneath.
    if (onArt && !(e.altKey && onText))
        selected = 'art';
    else if (onText)
        selected = 'text';
    else
        return;
    const r = hit[selected];
    drag = { id: e.pointerId, dx: p.x - r.x - r.w / 2, dy: p.y - r.y - r.h / 2 };
    try {
        canvas.setPointerCapture(e.pointerId);
    }
    catch {
        drag = undefined;
        return;
    }
    canvas.focus({ preventScroll: true });
});
canvas.addEventListener('pointermove', e => {
    if (drag?.id === e.pointerId) {
        const p = point(e);
        move(p.x - drag.dx, p.y - drag.dy);
    }
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, e => {
        if (drag?.id === (e as PointerEvent).pointerId) {
            drag = undefined;
            save();
        }
    });
canvas.addEventListener('keydown', e => {
    if (!hit || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
        return;
    e.preventDefault();
    const r = hit[selected], d = e.shiftKey ? .025 : .005;
    move(r.x + r.w / 2 + (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0), r.y + r.h / 2 + (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0));
});
get('positions').addEventListener('click', () => {
    for (const id of ['tx', 'ty', 'ax', 'ay'] as const)
        field(id).value = defaults[id];
    changed();
});
let frame = 0;
let revision = 0;
let saveTimer = 0;
let composing = false;
const png = get<HTMLButtonElement>('png');
function schedule() {
    revision++;
    png.disabled = true;
    if (!frame)
        frame = requestAnimationFrame(() => { frame = 0; void render(revision); });
}
async function render(version: number) {
    const s = settings();
    get('customIconColorRow').hidden = field('iconColor').value !== 'custom';
    get('count').textContent = `${wordCount(s.message)}/600 words`;
    for (const id of ['size', 'padding', 'lineHeight', 'width', 'artSize', 'textOpacity', 'artOpacity', 'height'])
        get(id + 'Value').textContent = field(id).value;
    for (const b of get('characters').querySelectorAll('button'))
        b.setAttribute('aria-pressed', String(b.dataset.character === s.character));
    if (wordCount(s.message) > 600) { get('fontStatus').textContent = 'Maximum 600 words. Shorten your kavithai.'; return; }
    get('fontStatus').textContent = 'Preparing preview…';
    try {
        const [img, ready] = await Promise.all([s.character === 'none' ? Promise.resolve(null) : loadImage(s.character), prepareFont(s.family, s.weight, s.message)]);
        if (version !== revision)
            return;
        const layout = draw(canvas, s, img, ready, true);
        get('dimensions').textContent = `${s.format[0]} × ${s.format[1]} PNG`;
        const valid = wordCount(s.message) >= 1 && wordCount(s.message) <= 600;
        get('retryFont').hidden = ready === s.family;
        get('fontStatus').textContent = `${ready === s.family ? ready : 'Selected font unavailable; using ' + ready} · ${!valid ? 'Enter 1–600 words' : !layout.fits ? 'Text exceeds box: enlarge it, reduce font or padding, or use Auto fit' : 'Fitted font: ' + layout.size + ' px'}`;
        png.disabled = exporting || !valid || !layout.fits || ready !== s.family;
    }
    catch {
        if (version === revision) {
            hit = undefined;
            get('fontStatus').textContent = 'Preview failed. Retry font or choose another illustration.';
            get('retryFont').hidden = false;
            notify('Preview failed');
        }
    }
}
function changed() {
    schedule();
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => { saveTimer = 0; save(); }, 250);
}
for (const id of ids)
    field(id).addEventListener('input', () => {
        if (id === 'message') {
            if (composing)
                return;
            const input = get<HTMLTextAreaElement>('message');
            const cleaned = clean(input.value);
            if (cleaned !== input.value) {
                const cursor = clean(input.value.slice(0, input.selectionStart)).length;
                input.value = cleaned;
                input.setSelectionRange(cursor, cursor);
            }
        }
        changed();
    });
for (const id of ids) {
    if (field(id) instanceof HTMLSelectElement) field(id).addEventListener('change', changed);
}
field('message').addEventListener('compositionstart', () => { composing = true; });
field('message').addEventListener('compositionend', () => { composing = false; field('message').value = clean(field('message').value); changed(); });
window.addEventListener('storage', e => {
    if (e.storageArea === localStorage && (e.key === key || e.key === null)) {
        clearTimeout(saveTimer);
        saveTimer = 0;
        if (composing) return;
        const keepCustom = characterSelect.value === "custom" && !!customImage;
        if (e.newValue === null) apply(defaults);
        else {
            try { apply(JSON.parse(e.newValue)); } catch { return; }
        }
        if (keepCustom && e.newValue !== null) characterSelect.value = "custom";
        schedule();
    }
});
window.addEventListener('pagehide', () => {
    if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = 0;
        save();
    }
});
document.fonts.addEventListener('loadingdone', () => { if (!exporting) schedule(); });
get('retryFont').addEventListener('click', () => { loadedFonts.clear(); schedule(); });
get('reset').addEventListener('click', () => { get('removeUpload').click(); apply(defaults); changed(); notify('Settings reset'); });
get('copy').addEventListener('click', async () => {
    try {
        const text = clean(field('message').value);
        if (wordCount(text) < 1 || wordCount(text) > 600) { notify('Enter 1–600 words'); return; }
        await navigator.clipboard.writeText(text);
        notify('Message copied');
    }
    catch {
        notify('Clipboard unavailable');
    }
});
let exporting = false;
png.addEventListener('click', async () => {
    if (exporting)
        return;
    exporting = true;
    png.disabled = true;
    const target = document.createElement('canvas');
    try {
        const s = settings();
        const [img, ready] = await Promise.all([s.character === 'none' ? Promise.resolve(null) : loadImage(s.character), prepareFont(s.family, s.weight, s.message)]);
        if (wordCount(s.message) < 1 || wordCount(s.message) > 600 || ready !== s.family) throw new Error('Invalid text or selected font unavailable');
        if (!draw(target, s, img, ready, false).fits) throw new Error('Kavithai does not fit');
        const blob = await new Promise<Blob>((resolve, reject) => target.toBlob(b => b ? resolve(b) : reject(new Error('PNG encoding failed')), 'image/png'));
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kavithai-${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(16)}.png`;
        document.body.append(a);
        try {
            a.click();
        }
        finally {
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        }
        notify('PNG export ready');
    }
    catch {
        notify('PNG export failed. Please retry.');
    }
    finally {
        target.width = target.height = 1;
        exporting = false;
        schedule();
    }
});
function clearCustomCaches() {
    for (const [key, surface] of tintedIcons) {
        if (key.startsWith('custom:')) {
            surface.width = surface.height = 1;
            tintedIcons.delete(key);
        }
    }

}
const upload = get<HTMLInputElement>('customUpload');
const uploadTrigger = get<HTMLButtonElement>('uploadTrigger');
uploadTrigger.addEventListener('click', () => {
    if (!upload.disabled) upload.click();
});
upload.addEventListener('change', async () => {
    const file = upload.files?.[0];
    upload.value = '';
    if (!file) return;
    const token = ++uploadRevision;
    upload.disabled = true;
    uploadTrigger.disabled = true;
    uploadTrigger.setAttribute('aria-busy', 'true');
    try {
        const image = await decodeIllustration(file);
        if (token !== uploadRevision) return;
        clearCustomCaches();
        customImage = image;
        customIds.set(image, token);
        if (!characterSelect.querySelector('option[value="custom"]')) characterSelect.add(new Option('Custom illustration', 'custom'));
        characterSelect.value = 'custom';
        get('removeUpload').hidden = false;
        changed();
        notify('Custom illustration ready');
    } catch (error) {
        if (token === uploadRevision) notify(error instanceof Error ? error.message : 'Unable to decode image');
    } finally {
        upload.disabled = false;
        uploadTrigger.disabled = false;
        uploadTrigger.removeAttribute('aria-busy');
    }
});
get('removeUpload').addEventListener('click', () => {
    uploadRevision++;
    customImage = undefined;
    clearCustomCaches();
    if (characterSelect.value === 'custom') characterSelect.value = 'none';
    characterSelect.querySelector('option[value="custom"]')?.remove();
    get('removeUpload').hidden = true;
    changed();
});
restore();
schedule();
