function draftKey(id) {
    return `bw-draft:${id}`;
}
function hexOrNull(value) {
    return typeof value === 'string' && /^[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
}
function readRaw(key) {
    try {
        return localStorage.getItem(key) ?? sessionStorage.getItem(key);
    }
    catch {
        return null;
    }
}
export function readDraft(id) {
    const raw = readRaw(draftKey(id));
    if (!raw)
        return null;
    try {
        const data = JSON.parse(raw);
        if (typeof data.text !== 'string')
            return null;
        const size = typeof data.size === 'number' && data.size > 0 ? data.size : null;
        const pace = typeof data.pace === 'number' && data.pace > 0 ? data.pace : null;
        return { text: data.text, size, fg: hexOrNull(data.fg), bg: hexOrNull(data.bg), pace };
    }
    catch {
        return null;
    }
}
export function writeDraft(id, draft) {
    const key = draftKey(id);
    const raw = JSON.stringify(draft);
    try {
        localStorage.setItem(key, raw);
    }
    catch {
        try {
            sessionStorage.setItem(key, raw);
        }
        catch {
            // Private mode can refuse storage. The screen still works for this visit.
        }
    }
}
