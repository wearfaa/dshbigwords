/** Phone layout: a touch screen, a narrow window, or the Android app. */
export function phoneLayout() {
    const native = window.BigwordsAndroid;
    if (native)
        return true;
    return matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 720px)').matches;
}
