// The showcase overview (/effects): the card wall the build prerendered, with
// each card's mini screen brought to life only while it is on screen (the
// docs' animation gallery pattern) — a page of 15 running displays would
// otherwise keep every animation and font busy at once.
import { Display } from '../render/display.js';
import { parseFragment } from '../state/fragment.js';
import { resolveSettings } from '../state/params.js';
import { effectById } from '../simple/effects.js';
import { APP_VERSION } from '../version.js';
import { effectsGalleryMarkup, showcaseDefaults, showcaseFragment } from './showcase-markup.js';
export function mountEffectsGallery(app) {
    document.body.className = 'page-site';
    const page = document.createElement('template');
    page.innerHTML = effectsGalleryMarkup(APP_VERSION);
    app.replaceChildren(page.content);
    const root = app.querySelector('.ep');
    /* A card shows the effect exactly as the detail page starts: its own sample,
       colors, font and motion. With reduced motion the still frame is honest
       enough — the motion is one tap away on the detail page. */
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const settingsOf = (effect) => {
        const s = resolveSettings(parseFragment(showcaseFragment(effect, showcaseDefaults(effect))));
        if (reduce.matches && s.anim !== 'none')
            s.anim = 'none';
        return s;
    };
    const cards = [];
    for (const el of root.querySelectorAll('.ep-card')) {
        const effect = effectById(el.dataset.effect ?? '');
        const thumb = el.querySelector('.ep-card-thumb');
        if (!effect || !thumb)
            continue;
        cards.push({ effect, el, thumb, fallback: thumb.querySelector('.ep-fallback'), display: null });
    }
    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            const card = cards.find((c) => c.el === entry.target);
            if (!card)
                continue;
            if (entry.isIntersecting && !card.display) {
                card.display = new Display(card.thumb);
                card.display.update(settingsOf(card.effect));
                card.fallback?.setAttribute('hidden', '');
            }
            else if (!entry.isIntersecting && card.display) {
                card.display.destroy();
                card.display = null;
                // The static approximation stands back in, so a card never goes blank.
                card.fallback?.removeAttribute('hidden');
            }
        }
    });
    for (const card of cards)
        observer.observe(card.el);
    return {
        destroy() {
            observer.disconnect();
            for (const card of cards)
                card.display?.destroy();
        },
    };
}
