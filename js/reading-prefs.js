/* Reading options, part one: loaded (not deferred) in each page's <head>, so
 * the reader's saved colours, font and size are on <html> before first paint
 * and the page never flashes its default look. Part two, the button and panel,
 * is js/reading-options.js. Kept tiny on purpose. */
(function () {
    try {
        var ro = JSON.parse(localStorage.getItem('jackrabbit.reading'));
        if (!ro) return;
        var d = document.documentElement, hex = /^#[0-9a-f]{6}$/i;
        if (hex.test(ro.bg) && hex.test(ro.fg)) {
            d.style.setProperty('--read-bg', ro.bg);
            d.style.setProperty('--read-fg', ro.fg);
            d.setAttribute('data-reading', String(ro.theme));
        }
        if (ro.font && ro.font !== 'default') d.setAttribute('data-reading-font', String(ro.font));
        if (ro.size && ro.size !== 'default') d.setAttribute('data-reading-size', String(ro.size));
    } catch (e) { /* storage unavailable: the default look applies */ }
})();
