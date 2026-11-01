/**
 * Copy text to the clipboard and report whether it worked. The async
 * Clipboard API needs a secure context and may be refused, so fall back to the
 * old selection trick, which browsers only allow during a click.
 */
export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    }
    catch {
        // Fall through to the older command.
    }
    try {
        const input = document.createElement('textarea');
        input.value = text;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.append(input);
        input.focus();
        input.select();
        const ok = document.execCommand('copy');
        input.remove();
        return ok;
    }
    catch {
        return false;
    }
}
