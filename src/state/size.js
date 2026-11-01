const SIZE_RE = /^(\d+(?:\.\d+)?|\.\d+)(px|vh|vw)?$/i;
export function parseSize(s) {
    const m = SIZE_RE.exec(s.trim());
    if (!m)
        return null;
    const value = parseFloat(m[1]);
    if (!(value > 0) || !Number.isFinite(value))
        return null;
    return { value, unit: m[2]?.toLowerCase() ?? 'px' };
}
/** Normalize to pixels using the current viewport dimensions. */
export function sizeToPx(size, viewportW, viewportH) {
    switch (size.unit) {
        case 'vh':
            return (size.value / 100) * viewportH;
        case 'vw':
            return (size.value / 100) * viewportW;
        default:
            return size.value;
    }
}
export function formatSize(size) {
    const n = String(Math.round(size.value * 100) / 100);
    return size.unit === 'px' ? n : n + size.unit;
}
