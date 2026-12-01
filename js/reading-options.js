/* Reading options: colour scheme, reading font and text size for long reads.
 *
 * Modelled on the accessibility controls in The Jackrabbit Contract game
 * (Jackrabbit_hunt/js/ui/theme.js), and uses the same Irlen / dyslexia-friendly
 * tints. Written to be reused on any page:
 *
 *   - this script adds a floating "Aa" button and its panel to the page;
 *   - the choice is written onto <html> as two custom properties,
 *     --read-bg and --read-fg, plus data-reading, data-reading-font and
 *     data-reading-size attributes;
 *   - each section's own stylesheet decides what those recolour: the reading
 *     areas, never the navbar, the dark heroes or the footer (see the
 *     READING OPTIONS blocks in css/styles.css, trust-us.css and
 *     short-stories.css);
 *   - the choice is kept in localStorage, so it follows the reader from page
 *     to page. js/reading-prefs.js, loaded in each page's <head>, applies it
 *     before first paint, so there is no flash of the default colours.
 *
 *   - readers can also save named presets (colours, font and size together)
 *     and pick them from a drop-down that shows each one in its own style.
 *     Presets live under a key of their own, so js/reading-prefs.js only ever
 *     reads the current choice.
 *
 * Storage can be unavailable (private windows, blocked site data); every read
 * and write is guarded and the page simply falls back to its default look.
 */
(function () {
    'use strict';

    var KEY = 'jackrabbit.reading';
    var PRESETS_KEY = 'jackrabbit.reading.presets';
    var MAX_PRESETS = 20;
    var MAX_NAME = 40;

    // Background / text pairs. The tints are the game's; "Bright yellow" is new.
    var THEMES = [
        { id: 'default',      label: 'Default',       bg: null,      fg: null },
        { id: 'bright-yellow', label: 'Bright yellow', bg: '#fff200', fg: '#1a1400' },
        { id: 'yellow',       label: 'Yellow',        bg: '#f5edb8', fg: '#2c1a00' },
        { id: 'goldenrod',    label: 'Goldenrod',     bg: '#f0d870', fg: '#1e1000' },
        { id: 'peach',        label: 'Peach',         bg: '#f8dfc8', fg: '#281008' },
        { id: 'rose',         label: 'Rose',          bg: '#f0d8d8', fg: '#200a0a' },
        { id: 'green',        label: 'Green',         bg: '#d5edd5', fg: '#0a1e0a' },
        { id: 'aqua',         label: 'Aqua',          bg: '#c8ede8', fg: '#061e1b' },
        { id: 'turquoise',    label: 'Turquoise',     bg: '#c8e8ee', fg: '#051520' },
        { id: 'blue-grey',    label: 'Blue-grey',     bg: '#d0d8e8', fg: '#0a1020' },
        { id: 'purple',       label: 'Purple',        bg: '#e5d8f0', fg: '#150a20' },
        { id: 'grey',         label: 'Grey',          bg: '#e0e0dc', fg: '#0e0e0c' },
        { id: 'dark-soft',    label: 'Dark, low glare', bg: '#1b1d22', fg: '#c4c6c0' },
        { id: 'dark',         label: 'Dark',          bg: '#0c0d10', fg: '#d8d8d2' }
    ];

    var FONTS = [
        { id: 'default',  label: 'Book serif (default)' },
        { id: 'sans',     label: 'Sans serif' },
        { id: 'dyslexic', label: 'Dyslexia-friendly' }
    ];

    var SIZES = [
        { id: 'default', label: 'Standard' },
        { id: 'large',   label: 'Larger' },
        { id: 'xlarge',  label: 'Largest' }
    ];

    // The page's own colours, used for the "Default" swatch and to seed the
    // colour pickers. Read from the page in build(), before any choice applies.
    var PAGE_BG = '#ffffff';
    var PAGE_FG = '#222222';

    function toHex(rgb) {
        var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(rgb || '');
        if (!m) return null;
        return '#' + [m[1], m[2], m[3]].map(function (n) {
            return ('0' + Math.min(255, parseInt(n, 10)).toString(16)).slice(-2);
        }).join('');
    }

    function readPageColours() {
        var root = document.documentElement;
        var saved = {
            reading: root.getAttribute('data-reading'),
            bg: root.style.getPropertyValue('--read-bg'),
            fg: root.style.getPropertyValue('--read-fg')
        };
        root.removeAttribute('data-reading');
        var cs = getComputedStyle(document.body);
        PAGE_BG = toHex(cs.backgroundColor) || PAGE_BG;
        PAGE_FG = toHex(cs.color) || PAGE_FG;
        if (saved.reading) {
            root.setAttribute('data-reading', saved.reading);
            root.style.setProperty('--read-bg', saved.bg);
            root.style.setProperty('--read-fg', saved.fg);
        }
    }

    function findById(list, id) {
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return null;
    }

    function isHex(v) {
        return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
    }

    function load() {
        var prefs = null;
        try { prefs = JSON.parse(localStorage.getItem(KEY)); } catch (e) { prefs = null; }
        if (!prefs || typeof prefs !== 'object') prefs = {};
        return {
            theme: typeof prefs.theme === 'string' ? prefs.theme : 'default',
            bg: isHex(prefs.bg) ? prefs.bg : null,
            fg: isHex(prefs.fg) ? prefs.fg : null,
            font: findById(FONTS, prefs.font) ? prefs.font : 'default',
            size: findById(SIZES, prefs.size) ? prefs.size : 'default'
        };
    }

    function save(prefs) {
        try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* not kept */ }
    }

    // --- Named presets ---

    function cleanName(v) {
        return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) : '';
    }

    function loadPresets() {
        var list = null;
        try { list = JSON.parse(localStorage.getItem(PRESETS_KEY)); } catch (e) { list = null; }
        if (!Array.isArray(list)) return [];
        var out = [];
        list.forEach(function (p) {
            if (!p || typeof p !== 'object') return;
            var name = cleanName(p.name);
            if (!name || out.length >= MAX_PRESETS) return;
            var colours = isHex(p.bg) && isHex(p.fg);
            out.push({
                name: name,
                theme: colours && typeof p.theme === 'string' ? p.theme : 'default',
                bg: colours ? p.bg : null,
                fg: colours ? p.fg : null,
                font: findById(FONTS, p.font) ? p.font : 'default',
                size: findById(SIZES, p.size) ? p.size : 'default'
            });
        });
        return out;
    }

    // Returns false when the browser would not keep them.
    function savePresets(list) {
        try { localStorage.setItem(PRESETS_KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
    }

    function sameLook(a, b) {
        return (a.bg || null) === (b.bg || null) && (a.fg || null) === (b.fg || null) &&
            a.font === b.font && a.size === b.size;
    }

    function describe(p) {
        var theme = findById(THEMES, p.theme);
        var colours = p.bg ? (theme ? theme.label : 'Own colours') : 'Default colours';
        return colours + ' · ' + findById(FONTS, p.font).label.replace(' (default)', '') +
            ' · ' + findById(SIZES, p.size).label;
    }

    var PREVIEW_FONTS = {
        'default': "'Literata', Georgia, serif",
        sans: "'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif",
        dyslexic: "'OpenDyslexic', 'Atkinson Hyperlegible', 'Comic Sans MS', Verdana, system-ui, sans-serif"
    };
    var PREVIEW_SIZES = { 'default': '1rem', large: '1.125rem', xlarge: '1.25rem' };

    // Dress a drop-down row (or its button) in the preset's own look.
    function showcase(node, p) {
        node.style.backgroundColor = p.bg || PAGE_BG;
        node.style.color = p.fg || PAGE_FG;
        node.style.fontFamily = PREVIEW_FONTS[p.font];
        node.style.fontSize = PREVIEW_SIZES[p.size];
    }

    function apply(prefs) {
        var root = document.documentElement;
        if (prefs.bg && prefs.fg) {
            root.style.setProperty('--read-bg', prefs.bg);
            root.style.setProperty('--read-fg', prefs.fg);
            root.setAttribute('data-reading', prefs.theme);
        } else {
            root.style.removeProperty('--read-bg');
            root.style.removeProperty('--read-fg');
            root.removeAttribute('data-reading');
        }
        if (prefs.font !== 'default') root.setAttribute('data-reading-font', prefs.font);
        else root.removeAttribute('data-reading-font');
        if (prefs.size !== 'default') root.setAttribute('data-reading-size', prefs.size);
        else root.removeAttribute('data-reading-size');
    }

    function el(tag, attrs, text) {
        var node = document.createElement(tag);
        if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
        if (text != null) node.textContent = text;
        return node;
    }

    function build() {
        readPageColours();
        var prefs = load();
        apply(prefs);

        var wrap = el('div', { 'class': 'reading-options' });

        var toggle = el('button', {
            type: 'button',
            'class': 'reading-toggle',
            'aria-expanded': 'false',
            'aria-controls': 'reading-panel',
            title: 'Reading options'
        });
        toggle.appendChild(el('span', { 'aria-hidden': 'true', 'class': 'reading-toggle-glyph' }, 'Aa'));
        toggle.appendChild(el('span', { 'class': 'reading-toggle-text' }, 'Reading options'));

        var panel = el('div', {
            id: 'reading-panel',
            'class': 'reading-panel',
            role: 'dialog',
            'aria-label': 'Reading options'
        });
        panel.hidden = true;

        var head = el('div', { 'class': 'reading-panel-head' });
        head.appendChild(el('h2', null, 'Reading options'));
        var close = el('button', { type: 'button', 'class': 'reading-close', 'aria-label': 'Close reading options' }, '×');
        head.appendChild(close);
        panel.appendChild(head);

        // --- Saved presets ---
        // A custom drop-down rather than a <select>, because a native list
        // can't show each option in its own colours, font and size.
        var presets = loadPresets();
        var mine = el('fieldset', { 'class': 'reading-group reading-presets' });
        mine.appendChild(el('legend', { id: 'reading-presets-label' }, 'My presets'));

        var pickRow = el('div', { 'class': 'reading-preset-row' });
        var combo = el('div', { 'class': 'reading-combo' });
        var comboBtn = el('button', {
            type: 'button',
            id: 'reading-preset-button',
            'class': 'reading-combo-button',
            'aria-haspopup': 'listbox',
            'aria-expanded': 'false',
            'aria-controls': 'reading-preset-list',
            'aria-labelledby': 'reading-presets-label reading-preset-button'
        });
        var listbox = el('ul', {
            id: 'reading-preset-list',
            'class': 'reading-combo-list',
            role: 'listbox',
            tabindex: '-1',
            'aria-labelledby': 'reading-presets-label'
        });
        listbox.hidden = true;
        combo.appendChild(comboBtn);
        combo.appendChild(listbox);
        pickRow.appendChild(combo);
        var delBtn = el('button', { type: 'button', 'class': 'reading-preset-delete' }, 'Delete');
        pickRow.appendChild(delBtn);
        mine.appendChild(pickRow);

        var saveRow = el('form', { 'class': 'reading-preset-save' });
        var nameLabel = el('label', { 'for': 'reading-preset-name', 'class': 'reading-visually-hidden' }, 'Name for this preset');
        var nameInput = el('input', {
            type: 'text',
            id: 'reading-preset-name',
            maxlength: String(MAX_NAME),
            placeholder: 'Name this look, e.g. Evening',
            autocomplete: 'off'
        });
        var saveBtn = el('button', { type: 'submit', 'class': 'reading-preset-save-button' }, 'Save');
        saveRow.appendChild(nameLabel);
        saveRow.appendChild(nameInput);
        saveRow.appendChild(saveBtn);
        mine.appendChild(saveRow);
        var status = el('p', { 'class': 'reading-preset-status', role: 'status', 'aria-live': 'polite' });
        mine.appendChild(status);
        panel.appendChild(mine);

        var activeIndex = -1;   // highlighted row while the list is open

        function currentPreset() {
            for (var i = 0; i < presets.length; i++) if (sameLook(presets[i], prefs)) return i;
            return -1;
        }

        function say(text) { status.textContent = text; }

        function renderPresets() {
            var current = currentPreset();
            comboBtn.textContent = '';
            comboBtn.removeAttribute('style');
            if (!presets.length) {
                comboBtn.appendChild(el('span', { 'class': 'reading-combo-name' }, 'No presets saved yet'));
                comboBtn.disabled = true;
            } else if (current < 0) {
                comboBtn.appendChild(el('span', { 'class': 'reading-combo-name' }, 'Choose a preset…'));
                comboBtn.disabled = false;
            } else {
                showcase(comboBtn, presets[current]);
                comboBtn.appendChild(el('span', { 'class': 'reading-combo-name' }, presets[current].name));
                comboBtn.disabled = false;
            }
            comboBtn.appendChild(el('span', { 'class': 'reading-combo-arrow', 'aria-hidden': 'true' }, '▾'));
            delBtn.disabled = current < 0;
            delBtn.setAttribute('aria-label', current < 0 ? 'Delete preset' : 'Delete preset ' + presets[current].name);

            listbox.textContent = '';
            presets.forEach(function (p, i) {
                var li = el('li', {
                    id: 'reading-preset-' + i,
                    role: 'option',
                    'class': 'reading-combo-option',
                    'aria-selected': String(i === current)
                });
                showcase(li, p);
                li.appendChild(el('span', { 'class': 'reading-combo-name' }, p.name));
                li.appendChild(el('span', { 'class': 'reading-combo-meta' }, describe(p)));
                li.addEventListener('click', function () { choose(i); });
                li.addEventListener('pointermove', function () { highlight(i); });
                listbox.appendChild(li);
            });
        }

        function highlight(i) {
            var rows = listbox.children;
            if (!rows.length) return;
            activeIndex = Math.max(0, Math.min(rows.length - 1, i));
            for (var r = 0; r < rows.length; r++) rows[r].classList.toggle('is-active', r === activeIndex);
            listbox.setAttribute('aria-activedescendant', rows[activeIndex].id);
            rows[activeIndex].scrollIntoView({ block: 'nearest' });
        }

        function openList(open) {
            if (open && !presets.length) return;
            listbox.hidden = !open;
            comboBtn.setAttribute('aria-expanded', String(open));
            if (open) {
                var current = currentPreset();
                highlight(current < 0 ? 0 : current);
                listbox.focus();
            } else {
                listbox.removeAttribute('aria-activedescendant');
            }
        }

        function choose(i) {
            var p = presets[i];
            prefs = { theme: p.theme, bg: p.bg, fg: p.fg, font: p.font, size: p.size };
            commit();
            openList(false);
            comboBtn.focus();
            say('“' + p.name + '” applied.');
        }

        comboBtn.addEventListener('click', function () { openList(listbox.hidden); });
        comboBtn.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openList(true); }
        });
        listbox.addEventListener('keydown', function (e) {
            var n = presets.length;
            if (e.key === 'ArrowDown') { e.preventDefault(); highlight(activeIndex + 1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(activeIndex - 1); }
            else if (e.key === 'Home') { e.preventDefault(); highlight(0); }
            else if (e.key === 'End') { e.preventDefault(); highlight(n - 1); }
            else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (activeIndex >= 0) choose(activeIndex); }
            else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); openList(false); comboBtn.focus(); }
            else if (e.key === 'Tab') { openList(false); }
        });

        saveRow.addEventListener('submit', function (e) {
            e.preventDefault();
            var name = cleanName(nameInput.value);
            if (!name) { say('Give the preset a name first.'); nameInput.focus(); return; }
            var look = { name: name, theme: prefs.theme, bg: prefs.bg, fg: prefs.fg, font: prefs.font, size: prefs.size };
            var existing = -1;
            presets.forEach(function (p, i) { if (p.name.toLowerCase() === name.toLowerCase()) existing = i; });
            var next = presets.slice();
            if (existing >= 0) next[existing] = look;
            else if (next.length >= MAX_PRESETS) { say('You can keep up to ' + MAX_PRESETS + ' presets. Delete one to make room.'); return; }
            else next.push(look);
            if (!savePresets(next)) { say('This browser isn’t letting the site save anything, so the preset can’t be kept.'); return; }
            presets = next;
            nameInput.value = '';
            renderPresets();
            say(existing >= 0 ? '“' + name + '” updated.' : '“' + name + '” saved.');
        });

        delBtn.addEventListener('click', function () {
            var i = currentPreset();
            if (i < 0) return;
            var name = presets[i].name;
            var next = presets.slice();
            next.splice(i, 1);
            savePresets(next);
            presets = next;
            renderPresets();
            (presets.length ? comboBtn : nameInput).focus();
            say('“' + name + '” deleted. The page keeps its current look.');
        });

        // --- Colour schemes ---
        var schemes = el('fieldset', { 'class': 'reading-group' });
        schemes.appendChild(el('legend', null, 'Colours'));
        var grid = el('div', { 'class': 'reading-swatches' });
        var swatchButtons = [];
        THEMES.forEach(function (t) {
            var b = el('button', { type: 'button', 'class': 'reading-swatch', 'data-theme': t.id, 'aria-pressed': 'false' });
            var chip = el('span', { 'class': 'reading-chip', 'aria-hidden': 'true' }, 'Aa');
            chip.style.backgroundColor = t.bg || PAGE_BG;
            chip.style.color = t.fg || PAGE_FG;
            b.appendChild(chip);
            b.appendChild(el('span', { 'class': 'reading-swatch-label' }, t.label));
            b.addEventListener('click', function () {
                prefs.theme = t.id;
                prefs.bg = t.bg;
                prefs.fg = t.fg;
                commit();
            });
            swatchButtons.push(b);
            grid.appendChild(b);
        });
        schemes.appendChild(grid);
        panel.appendChild(schemes);

        // --- Own colours ---
        var own = el('fieldset', { 'class': 'reading-group' });
        own.appendChild(el('legend', null, 'Or choose your own'));
        var pickers = el('div', { 'class': 'reading-pickers' });
        function picker(id, label) {
            var row = el('label', { 'class': 'reading-picker', 'for': id });
            var input = el('input', { type: 'color', id: id });
            row.appendChild(input);
            row.appendChild(el('span', null, label));
            pickers.appendChild(row);
            return input;
        }
        var bgInput = picker('reading-bg', 'Background');
        var fgInput = picker('reading-fg', 'Text');
        function onPick() {
            prefs.theme = 'custom';
            prefs.bg = bgInput.value;
            prefs.fg = fgInput.value;
            commit();
        }
        bgInput.addEventListener('input', onPick);
        fgInput.addEventListener('input', onPick);
        own.appendChild(pickers);
        panel.appendChild(own);

        // --- Font and size ---
        function select(id, label, list, key) {
            var row = el('div', { 'class': 'reading-select' });
            row.appendChild(el('label', { 'for': id }, label));
            var s = el('select', { id: id });
            list.forEach(function (o) { s.appendChild(el('option', { value: o.id }, o.label)); });
            s.addEventListener('change', function () { prefs[key] = s.value; commit(); });
            row.appendChild(s);
            panel.appendChild(row);
            return s;
        }
        var fontSel = select('reading-font', 'Font', FONTS, 'font');
        var sizeSel = select('reading-size', 'Text size', SIZES, 'size');

        var reset = el('button', { type: 'button', 'class': 'reading-reset' }, 'Back to the default look');
        reset.addEventListener('click', function () {
            prefs = { theme: 'default', bg: null, fg: null, font: 'default', size: 'default' };
            commit();
        });
        panel.appendChild(reset);

        function refresh() {
            swatchButtons.forEach(function (b) {
                b.setAttribute('aria-pressed', String(b.getAttribute('data-theme') === prefs.theme));
            });
            bgInput.value = prefs.bg || PAGE_BG;
            fgInput.value = prefs.fg || PAGE_FG;
            fontSel.value = prefs.font;
            sizeSel.value = prefs.size;
            renderPresets();
        }

        function commit() {
            apply(prefs);
            save(prefs);
            refresh();
        }

        function setOpen(open) {
            if (!open) openList(false);
            panel.hidden = !open;
            toggle.setAttribute('aria-expanded', String(open));
            if (open) {
                refresh();
                var pressed = panel.querySelector('.reading-swatch[aria-pressed="true"]');
                (pressed || close).focus();
            }
        }

        toggle.addEventListener('click', function () { setOpen(panel.hidden); });
        close.addEventListener('click', function () { setOpen(false); toggle.focus(); });

        // Close on Escape, or a press anywhere outside the panel. pointerdown
        // rather than focusout, so a native colour picker taking focus for a
        // moment doesn't snap the panel shut mid-choice (as in the game).
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !panel.hidden) { setOpen(false); toggle.focus(); }
        });
        document.addEventListener('pointerdown', function (e) {
            if (panel.hidden) return;
            if (!listbox.hidden && !combo.contains(e.target)) openList(false);
            if (wrap.contains(e.target)) return;
            setOpen(false);
        });

        wrap.appendChild(panel);
        wrap.appendChild(toggle);
        document.body.appendChild(wrap);
        document.body.classList.add('has-reading-options');
        refresh();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
    else build();
})();
