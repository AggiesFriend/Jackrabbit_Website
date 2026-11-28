// Draws the two starfield backgrounds for the main site as SVG.
// Usage: node _tools/starfield.mjs images
// Deterministic (seeded), so re-running gives the same pictures.
// No filters: glows are radial gradients, so the browser paints them cheaply,
// which matters for the hero's fixed (parallax) background.
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2];
const W = 1920, H = 1080;

function rng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const f1 = (n) => Math.round(n * 10) / 10;
const f2 = (n) => Math.round(n * 100) / 100;

// Star colours: mostly white, some blue-white, a few warm.
function starColour(r) {
    const x = r();
    if (x < 0.62) return '#ffffff';
    if (x < 0.84) return '#cfe0ff';
    if (x < 0.95) return '#fff1d6';
    return '#ffd9a8';
}

// Distance from point to the galactic band's centre line (a straight diagonal).
function bandDistance(x, y, band) {
    const { x1, y1, x2, y2 } = band;
    const dx = x2 - x1, dy = y2 - y1;
    return Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / Math.hypot(dx, dy);
}

function stars(r, count, band, bandWidth) {
    const parts = [];
    for (let i = 0; i < count; i++) {
        let x, y;
        if (band && r() < 0.55) {
            // Cluster along the band, denser near its centre line.
            const t = r();
            const off = (r() + r() + r() - 1.5) / 1.5 * bandWidth;
            const { x1, y1, x2, y2 } = band;
            const len = Math.hypot(x2 - x1, y2 - y1);
            x = x1 + (x2 - x1) * t - ((y2 - y1) / len) * off;
            y = y1 + (y2 - y1) * t + ((x2 - x1) / len) * off;
            if (x < 0 || x > W || y < 0 || y > H) { i--; continue; }
        } else {
            x = r() * W;
            y = r() * H;
        }
        const big = r();
        const rad = big < 0.86 ? 0.5 + r() * 0.6 : big < 0.97 ? 1.1 + r() * 0.6 : 1.7 + r() * 0.8;
        const op = 0.35 + r() * 0.65;
        const c = starColour(r);
        parts.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f2(rad)}"${c === '#ffffff' ? '' : ` fill="${c}"`} opacity="${f2(op)}"/>`);
    }
    return parts.join('');
}

// A few bright stars with a soft halo and faint diffraction spikes.
function brightStars(r, n) {
    const parts = [];
    for (let i = 0; i < n; i++) {
        const x = f1(40 + r() * (W - 80)), y = f1(40 + r() * (H - 80));
        const s = 0.7 + r() * 0.8;
        const halo = f1(14 * s), spike = f1(22 * s);
        const grad = r() < 0.7 ? 'haloCool' : 'haloWarm';
        parts.push(
            `<g transform="translate(${x} ${y})">` +
            `<circle r="${halo}" fill="url(#${grad})"/>` +
            `<path d="M-${spike} 0H${spike}M0-${spike}V${spike}" stroke="#ffffff" stroke-width="0.6" opacity="0.35"/>` +
            `<circle r="${f2(1.6 * s)}" fill="#ffffff"/></g>`);
    }
    return parts.join('');
}

const haloDefs =
    `<radialGradient id="haloCool"><stop offset="0" stop-color="#e6efff" stop-opacity="0.9"/>` +
    `<stop offset="0.25" stop-color="#9fbfff" stop-opacity="0.35"/><stop offset="1" stop-color="#9fbfff" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="haloWarm"><stop offset="0" stop-color="#fff3dc" stop-opacity="0.9"/>` +
    `<stop offset="0.25" stop-color="#ffd08a" stop-opacity="0.35"/><stop offset="1" stop-color="#ffd08a" stop-opacity="0"/></radialGradient>`;

// A soft elliptical glow, drawn with a radial gradient stretched by a transform.
function glow(id, cx, cy, rx, ry, rot, colour, opacity) {
    return {
        def: `<radialGradient id="${id}"><stop offset="0" stop-color="${colour}" stop-opacity="${opacity}"/>` +
            `<stop offset="0.45" stop-color="${colour}" stop-opacity="${f2(opacity * 0.45)}"/>` +
            `<stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`,
        use: `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="url(#${id})" transform="translate(${cx} ${cy}) rotate(${rot})"/>`
    };
}

function svg(title, defs, body) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-labelledby="t">\n` +
        `<title id="t">${title}</title>\n<defs>${defs}</defs>\n${body}\n</svg>\n`;
}

// ---- space-background.svg: deep space with a band of the galaxy across it ----
{
    const r = rng(1977);
    const band = { x1: -200, y1: 1020, x2: 2120, y2: 60 };
    const angle = Math.atan2(band.y2 - band.y1, band.x2 - band.x1) * 180 / Math.PI;
    const glows = [
        glow('b1', 960, 540, 1250, 230, f1(angle), '#7d8fd6', 0.30),
        glow('b2', 760, 620, 700, 120, f1(angle), '#c9d4ff', 0.26),
        glow('b3', 1260, 410, 560, 100, f1(angle), '#e8c98f', 0.18),
        glow('n1', 1560, 230, 380, 260, -20, '#8a5fc9', 0.22),
        glow('n2', 300, 860, 420, 240, 15, '#2f7fb8', 0.20),
        glow('n3', 1700, 880, 300, 200, 30, '#b8922e', 0.12)
    ];
    // Dark dust lane down the middle of the band.
    const dust = glow('dust', 1000, 525, 900, 34, f1(angle), '#05070f', 0.55);
    const defs =
        `<linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#05070f"/>` +
        `<stop offset="0.55" stop-color="#0b1124"/><stop offset="1" stop-color="#070a16"/></linearGradient>` +
        haloDefs + glows.map((g) => g.def).join('') + dust.def;
    const body =
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
        glows.map((g) => g.use).join('') + dust.use +
        `<g fill="#ffffff">${stars(r, 1100, band, 210)}</g>` +
        brightStars(r, 14);
    fs.writeFileSync(path.join(out, 'space-background.svg'),
        svg('A starfield with a band of the galaxy across it', defs, body));
}

// ---- stars-background.svg: a quieter field of stars with a faint warm glow ----
{
    const r = rng(2026);
    const glows = [
        glow('g1', 1500, 300, 760, 420, -12, '#3a4f9a', 0.26),
        glow('g2', 380, 820, 640, 360, 10, '#6a4aa8', 0.18),
        glow('g3', 1100, 900, 520, 220, 0, '#b8922e', 0.10)
    ];
    const defs =
        `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a16"/>` +
        `<stop offset="1" stop-color="#0d1328"/></linearGradient>` +
        haloDefs + glows.map((g) => g.def).join('');
    const body =
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
        glows.map((g) => g.use).join('') +
        `<g fill="#ffffff">${stars(r, 750, null, 0)}</g>` +
        brightStars(r, 9);
    fs.writeFileSync(path.join(out, 'stars-background.svg'),
        svg('A quiet field of stars', defs, body));
}

for (const f of ['space-background.svg', 'stars-background.svg']) {
    console.log(f, fs.statSync(path.join(out, f)).size, 'bytes');
}
