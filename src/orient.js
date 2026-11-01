const KEY = 'bw-orient';
function bridge() {
    const host = window.BigwordsAndroid;
    return host ?? null;
}
export function normalizeOrient(value) {
    return value === 'portrait' || value === 'landscape' ? value : null;
}
/** Saved choice, or landscape when nothing has been chosen yet. */
export function readOrient() {
    try {
        const native = normalizeOrient(bridge()?.getOrientation?.());
        if (native)
            return native;
    }
    catch {
        // The page is not running inside the Android app.
    }
    try {
        const saved = normalizeOrient(sessionStorage.getItem(KEY));
        if (saved)
            return saved;
    }
    catch {
        // Private browsing can block sessionStorage.
    }
    return 'landscape';
}
/** Remember the choice. The phone stays as the system left it until playback. */
export function saveOrient(value) {
    try {
        sessionStorage.setItem(KEY, value);
    }
    catch {
        // The Android app keeps its own copy when storage is blocked.
    }
    try {
        bridge()?.setOrientation?.(value);
    }
    catch {
        // No Android bridge on a normal browser page.
    }
}
/** Turn the phone to the saved direction. Used only while the sign is playing. */
export function lockPlayback() {
    const value = readOrient();
    try {
        const pending = screen.orientation?.lock?.(value);
        void pending?.catch(() => undefined);
    }
    catch {
        // This browser cannot lock the screen.
    }
}
/** Let the system choose the direction again after playback. */
export function unlockPlayback() {
    try {
        screen.orientation?.unlock?.();
    }
    catch {
        // This browser cannot lock the screen.
    }
}
