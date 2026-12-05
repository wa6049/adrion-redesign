#!/usr/bin/env node
/* Adrion static build
   1. Rebuilds every English page of adriondmc.com from the captured server HTML + original CSS
      (an exact replica: same markup, text, classes, stylesheets and photographs).
   2. Applies the visual upgrade layer: gallery page, photo cards, strips, lightbox, route maps,
      content fixes, SEO metadata.
   Usage:  node build/build.js            -> dist/ (photos load from https://www.adriondmc.com)
           IMG_BASE= node build/build.js  -> photos referenced locally (after scripts/fetch-images.sh)
*/
'use strict';
const fs = require('fs');
const path = require('path');
const { parseHTML } = require('linkedom');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const ORIGIN = 'https://www.adriondmc.com';
const { transfersMain } = require('./transfers');
const { customiseMain } = require('./customise');
const { TIER } = require('./catalog');
const { finderMain } = require('./finder');
const IMG_BASE = process.env.IMG_BASE !== undefined ? process.env.IMG_BASE : ORIGIN;
const VERSION = '2026-10-20';
const ASSET_V = require('crypto').createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'assets/enhance.css')) + fs.readFileSync(path.join(ROOT, 'assets/site.js')) + fs.readFileSync(path.join(ROOT, 'assets/transfers.js')) + fs.readFileSync(path.join(ROOT, 'assets/transfers.css')) + fs.readFileSync(path.join(ROOT, 'assets/customise.js')) + fs.readFileSync(path.join(ROOT, 'assets/customise.css')) + fs.readFileSync(path.join(ROOT, 'assets/finder.js')) + fs.readFileSync(path.join(ROOT, 'assets/finder.css')) + fs.readFileSync(path.join(ROOT, 'assets/stays.js')) + fs.readFileSync(path.join(ROOT, 'assets/stays.css'))).digest('hex').slice(0, 10);

// One official phone number across the site (Tomislav, 3 Dec 2026): +385 91 604 6578 replaces +385 99 512 1707
const PHONE = { display: '+385 91 604 6578', tel: '+385916046578' };
const CAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'source/adrion-capture.json'), 'utf8').split('+385 99 512 1707').join(PHONE.display).split('+385995121707').join(PHONE.tel));
const { REGIONS, THEMES, PLACE, MOMENT, NAMED, EXCLUDE, COORDS } = require(path.join(ROOT, 'data/places.js'));
const UNOTES = require(path.join(ROOT, 'data/unsplash-notes.js'));

/* ------------------------------------------------------------------ utils */
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/* Images that 404 on the live site (/media/* returns 404). Mapped to working originals. */
const BROKEN = {
  '/media/a3b32518515d_lg.webp': '/img/regions/istra-kvarner/rovinj-dawn-aerial.webp',
  '/media/10ac9264f7c9_lg.webp': '/img/fleet/e-class-dusk-lake.webp',
  '/media/506c7992721c_lg.webp': '/img/fleet/emtb-bench-valley-view.webp',
};
const fixPath = (p) => BROKEN[p] || p;
const imgUrl = (p) => (!p ? p : /^(https?:|data:)/.test(p) ? p : IMG_BASE + fixPath(p));

/* image dimensions captured from the live files */
const DIMS = {};
fs.readFileSync(path.join(ROOT, 'data/dims.txt'), 'utf8').trim().split('\n').forEach((line) => {
  const [k, w, h] = line.trim().split(/\s+/);
  const p = k.startsWith('p:') ? '/img/places/' + k.slice(2) + '.webp' : k.startsWith('m:') ? '/img/moments/' + k.slice(2) + '.webp' : k;
  DIMS[p] = [+w, +h];
});
const dimOf = (p) => DIMS[fixPath(p)] || null;

/* Unsplash curated set */
const UNSPLASH = [];
fs.readFileSync(path.join(ROOT, 'data/unsplash-raw.txt'), 'utf8').trim().split('\n').forEach((line, i) => {
  const note = UNOTES[i];
  if (!note) return;
  const [, , id, name, user, slug] = line.split('|');
  const [region, theme, caption, h400] = note;
  UNSPLASH.push({ id, name, user, slug, region, theme, caption, w: 400, h: h400 });
});
const uUrl = (id, w, q = 72) => `https://images.unsplash.com/photo-${id}?auto=format&fit=max&w=${w}&q=${q}`;
const utm = 'utm_source=adrion&utm_medium=referral';
const uCredit = (u) => `Photo: <a href="https://unsplash.com/@${esc(u.user)}?${utm}" target="_blank" rel="noopener">${esc(u.name)}</a> on <a href="https://unsplash.com/photos/${esc(u.slug)}?${utm}" target="_blank" rel="noopener">Unsplash</a>`;
const uById = Object.fromEntries(UNSPLASH.map((u) => [u.id, u]));

/* <img> builder for site photos and Unsplash photos */
function img(src, { alt = '', cls = 'ax-img', eager = false, sizes = '(max-width: 760px) 100vw, 50vw' } = {}) {
  if (src.startsWith('u:')) {
    const u = uById[src.slice(2)];
    const h = Math.round((u.h / u.w) * 1200);
    return `<img class="${cls}" src="${uUrl(u.id, 1200)}" srcset="${uUrl(u.id, 480)} 480w, ${uUrl(u.id, 800)} 800w, ${uUrl(u.id, 1200)} 1200w, ${uUrl(u.id, 1800)} 1800w" sizes="${sizes}" width="1200" height="${h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
  }
  const d = dimOf(src);
  const wh = d ? ` width="${d[0]}" height="${d[1]}"` : '';
  return `<img class="${cls}" src="${imgUrl(src)}"${wh} alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}
function fullUrl(src) { return src.startsWith('u:') ? uUrl(src.slice(2), 2200, 80) : imgUrl(src); }

/* ------------------------------------------------------------------ parse every page */
const PAGES = {};
for (const [p, v] of Object.entries(CAP.pages)) {
  const html = '<!doctype html><html><head></head><body>' + v.body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>';
  PAGES[p] = { path: p, head: v.head, document: parseHTML(html).document };
}
const D = (p) => PAGES[p].document;

/* ------------------------------------------------------------------ site model */
const REGION_SLUGS = Object.keys(REGIONS);
const region = {}; // slug -> {groups:[{title,items:[{href,name,price,soon}]}], kicker, blurb}
const journeyRegion = {}; // journey path -> region slug
const journeyGroup = {}; // journey path -> Signature | Multi-day | One-day
for (const slug of REGION_SLUGS) {
  const doc = D('/destinations/' + slug);
  const groups = [...doc.querySelectorAll('section.group')].map((g) => ({
    title: text(g.querySelector('.group-title')),
    items: [...g.querySelectorAll('.journey')].map((a) => ({
      href: a.getAttribute('href'), name: text(a.querySelector('.j-name')), price: text(a.querySelector('.j-price')), soon: a.classList.contains('soon'),
    })),
  }));
  groups.forEach((g) => g.items.forEach((it) => { if (it.href) { journeyRegion[it.href] = slug; journeyGroup[it.href] = g.title; } }));
  region[slug] = { groups, kicker: text(doc.querySelector('.kicker')), blurb: text(doc.querySelector('.blurb')) };
}
const journeys = {};
for (const p of Object.keys(PAGES)) {
  const doc = D(p);
  const title = doc.querySelector('.hero__title') || doc.querySelector('.stage .content h1.title');
  if (!title) continue;
  journeys[p] = {
    path: p,
    title: text(title),
    kicker: text(doc.querySelector('.hero__kicker') || doc.querySelector('.stage .content .kicker')),
    price: text(doc.querySelector('.hero__price') || doc.querySelector('.stage .content .price')),
    slides: [...doc.querySelectorAll('img.slide, .stage img.poster')].map((i) => fixPath(i.getAttribute('src'))),
    dayImgs: [...doc.querySelectorAll('.photos img')].map((i) => fixPath(i.getAttribute('src'))),
    points: [...doc.querySelectorAll('.map-points li')].map((li) => text(li)),
    lede: text(doc.querySelector('.lede')),
    region: journeyRegion[p] || '',
    group: journeyGroup[p] || '',
  };
  const j = journeys[p];
  for (const s of REGION_SLUGS) { const it = region[s].groups.flatMap((g) => g.items).find((i) => i.href === p); if (it) j.cardTitle = it.name; }
  j.emptyHero = j.slides.length === 0;
  if (j.emptyHero) j.slides = [...new Set(j.dayImgs.filter((s) => !/\/moments\//.test(s)))].slice(0, 6);
  if (!j.slides.length) j.slides = j.dayImgs.slice(0, 1);
}
const shortPrice = (j) => { const m = j.price.match(/€[\d,]+/); return m ? 'From ' + m[0] : 'Price on request'; };
const durationOf = (j) => {
  if (j.group === 'One-day') return 'One day';
  const k = j.kicker.toLowerCase();
  const nums = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14 };
  let m = k.match(/(\d+)\s*days?/) || k.match(/(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen)\s+days?/);
  if (m) { const n = nums[m[1]] || +m[1]; return n + ' days'; }
  m = j.title.match(/(\d+)\s*Days?/i);
  if (m) return m[1] + ' days';
  const d = D(j.path).querySelectorAll('.node__day').length;
  return d > 1 ? d + ' days' : j.group;
};

/* alt text already written by the site */
const ALTS = {};
for (const p of Object.keys(PAGES)) D(p).querySelectorAll('img').forEach((i) => {
  const s = fixPath(i.getAttribute('src')); const a = (i.getAttribute('alt') || '').trim();
  if (a && !ALTS[s]) ALTS[s] = a;
});
/* which region an image belongs to, from the journeys that use it */
const IMG_REGIONS = {};
for (const j of Object.values(journeys)) [...j.slides, ...j.dayImgs].forEach((s) => { if (j.region) (IMG_REGIONS[s] = IMG_REGIONS[s] || new Set()).add(j.region); });
/* a generic photo (a table, a yacht, an e-bike) only gets a region if every journey that uses it is in that one region */
const IMG_REGION = Object.fromEntries(Object.entries(IMG_REGIONS).map(([s, set]) => [s, set.size === 1 ? [...set][0] : '']));

/* ------------------------------------------------------------------ gallery data */
function describe(src) {
  if (NAMED[src]) { const [c, r, t] = NAMED[src]; return { caption: ALTS[src] || c, region: r || IMG_REGION[src] || '', theme: t }; }
  let m = src.match(/^\/img\/places\/([a-z-]+?)(?:-\d+)?\.webp$/);
  if (m && PLACE[m[1]]) { const [n, r, t] = PLACE[m[1]]; return { caption: ALTS[src] || n, region: r, theme: t }; }
  m = src.match(/^\/img\/moments\/([a-z]+)(?:-\d+)?\.webp$/);
  if (m && MOMENT[m[1]]) {
    const [c, t] = MOMENT[m[1]]; const r = IMG_REGION[src] || '';
    return { caption: ALTS[src] || (r ? `${c}, ${REGIONS[r].short}` : c), region: r, theme: t };
  }
  return null;
}
const GALLERY = [];
const seen = new Set();
for (const src of Object.keys(DIMS)) {
  if (EXCLUDE.has(src) || seen.has(src)) continue;
  const d = describe(src);
  if (!d) continue;
  seen.add(src);
  GALLERY.push({ src, w: DIMS[src][0], h: DIMS[src][1], ...d, credit: 'Photo: Adrion' });
}
for (const u of UNSPLASH) GALLERY.push({ src: 'u:' + u.id, w: u.w, h: u.h, caption: u.caption, region: u.region, theme: u.theme, credit: uCredit(u) });
/* stable interleave so neighbouring photos differ in place and subject */
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
GALLERY.sort((a, b) => hash(a.src + 'adrion') - hash(b.src + 'adrion'));
const galleryFor = ({ region: r, theme, prefer = [], n = 12, exclude = [] }) => {
  const ex = new Set(exclude.map(fixPath));
  const pool = GALLERY.filter((g) => (!r || g.region === r) && (!theme || [].concat(theme).includes(g.theme)) && !ex.has(g.src));
  const first = prefer.map((p) => pool.find((g) => g.src === p)).filter(Boolean);
  const rest = pool.filter((g) => !first.includes(g));
  // spread themes so a strip is not six photos of the same thing
  const byTheme = {}; rest.forEach((g) => (byTheme[g.theme] = byTheme[g.theme] || []).push(g));
  const mixed = []; let added = true;
  while (added) { added = false; for (const t of Object.keys(byTheme)) { const g = byTheme[t].shift(); if (g) { mixed.push(g); added = true; } } }
  return [...first, ...mixed].slice(0, n);
};

/* ------------------------------------------------------------------ HTML fragments */
function tile(g, { sizes = '(max-width: 760px) 50vw, 25vw', cls = '' } = {}) {
  const reg = g.region ? REGIONS[g.region].short : THEMES[g.theme];
  return `<button type="button" class="ax-tile ${cls}" data-full="${esc(fullUrl(g.src))}" data-caption="${esc(g.caption)}" data-credit="${esc(g.credit)}" aria-label="View photo: ${esc(g.caption)}">`
    + img(g.src, { alt: g.caption, sizes })
    + `<span class="ax-cap" aria-hidden="true"><small>${esc(reg)}</small>${esc(g.caption)}</span></button>`;
}
function mosaic(items, group) {
  return `<ul class="ax-mosaic" data-lb-group="${esc(group)}">` + items.map((g, i) => `<li>${tile(g, { sizes: i % 6 === 0 ? '(max-width: 760px) 100vw, 50vw' : '(max-width: 760px) 50vw, 25vw' })}</li>`).join('') + '</ul>';
}
function strip({ id, kicker, title, lede = '', items, more = '', moreText = 'View the full gallery', cls = '' }) {
  return `<section class="ax-section ax-strip ${cls}" aria-labelledby="${id}"><div class="ax-wrap"><header class="ax-head ax-reveal"><div><span class="ax-kicker">${esc(kicker)}</span><h2 id="${id}">${esc(title)}</h2>${lede ? `<p>${esc(lede)}</p>` : ''}</div>${more ? `<a class="ax-more" href="${more}">${esc(moreText)} <span aria-hidden="true">→</span></a>` : ''}</header><div class="ax-reveal">${mosaic(items, id)}</div></div></section>`;
}
const { staysBlocks } = require('./stays');
const { tierMark } = require('./tiers');
function journeyCard(j, { tall = false } = {}) {
  const r = j.region ? REGIONS[j.region].short : '';
  const t = TIER[j.path] || '';
  return `<li><a class="ax-card${tall ? ' ax-card--tall' : ''}${t ? ' ax-card--' + t : ''}" href="${j.path}"><span class="ax-media ax-card__media">${img(j.slides[0], { alt: '', sizes: '(max-width: 620px) 100vw, (max-width: 900px) 50vw, 33vw' })}${tierMark(t)}</span>`
    + `<span class="ax-card__kicker">${[r, durationOf(j)].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</span><span class="ax-card__title">${esc(j.cardTitle || j.title)}</span>`
    + `<span class="ax-card__meta"><span>${esc(shortPrice(j))}</span><span class="ax-arrow" aria-hidden="true">→</span></span></a></li>`;
}
function figure(src, caption, { wide = false, credit = '' } = {}) {
  const u = src.startsWith('u:') ? uById[src.slice(2)] : null;
  const cr = credit || (u ? uCredit(u) : '');
  return `<figure class="ax-figure${wide ? ' ax-figure--wide' : ''} ax-reveal"><span class="ax-media">${img(src, { alt: caption, sizes: '(max-width: 1080px) 100vw, 1080px' })}</span><figcaption>${esc(caption)}${cr ? ' · ' + cr : ''}</figcaption></figure>`;
}
function frag(doc, html) { const t = doc.createElement('template'); t.innerHTML = html; return t.content; }
function insertAfter(doc, ref, html) { ref.parentNode.insertBefore(frag(doc, html), ref.nextSibling); }
function insertBefore(doc, ref, html) { ref.parentNode.insertBefore(frag(doc, html), ref); }
/* wrap an <h2> and the block after it into a text + photo split */
function split(doc, h2, src, caption, flip) {
  if (!h2) return;
  const body = h2.nextElementSibling;
  const u = src.startsWith('u:') ? uById[src.slice(2)] : null;
  const wrap = frag(doc, `<div class="ax-split${flip ? ' ax-split--flip' : ''} ax-reveal"><figure class="ax-split__media" style="margin:0"><span class="ax-media">${img(src, { alt: caption, sizes: '(max-width: 760px) 100vw, 380px' })}</span>${u ? `<figcaption class="ax-figure" style="margin:10px 0 0;font-size:11.5px;color:var(--ink-3)">${uCredit(u)}</figcaption>` : ''}</figure><div class="ax-split__text"></div></div>`).firstChild;
  h2.parentNode.insertBefore(wrap, h2);
  const t = wrap.querySelector('.ax-split__text');
  t.appendChild(h2);
  if (body && body.tagName !== 'H2') t.appendChild(body);
}

/* ------------------------------------------------------------------ CSS per page */
const CSS_FILES = Object.entries(CAP.css).filter(([u]) => !u.includes('fonts.googleapis.com')).map(([u, c]) => ({
  url: new URL(u).pathname, css: c, hashes: [...new Set(c.match(/svelte-[a-z0-9]+/g) || [])],
}));
// Display type: Marcellus SC (true small caps, Roman inscription lettering) replaces Fraunces; body stays Schibsted Grotesk
const FONT_CSS = Object.keys(CAP.css).find((u) => u.includes('fonts.googleapis.com')).replace('family=Fraunces', 'family=Marcellus+SC&family=Fraunces');
function cssFor(html) {
  return CSS_FILES.filter((f) => !f.hashes.length || f.hashes.some((h) => html.includes(h))).map((f) => f.url);
}

/* ------------------------------------------------------------------ JSON-LD */
const ORG = {
  '@type': 'TravelAgency', '@id': ORIGIN + '/#agency', name: 'Adrion Custom Travel Agency', url: ORIGIN + '/',
  email: 'info@adriondmc.com', telephone: PHONE.display, logo: ORIGIN + '/apple-touch-icon.png',
  address: { '@type': 'PostalAddress', addressLocality: 'Zagreb', addressCountry: 'HR' },
  areaServed: 'Croatia',
  sameAs: ['https://www.instagram.com/adrion.dmc', 'https://www.facebook.com/adrion.dmc', 'https://www.linkedin.com/company/adrion-dmc'],
};
const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ORIGIN + url })) });

/* ------------------------------------------------------------------ shared page transforms */
const NAV_ORDER = ['Destinations', 'Transfers', 'Charters', 'Accommodation', 'Journal', 'Gallery', 'Inquire'];
function common(doc, p) {
  // absolute links to our own origin become root-relative
  doc.querySelectorAll('a[href^="' + ORIGIN + '"]').forEach((a) => a.setAttribute('href', a.getAttribute('href').slice(ORIGIN.length) || '/'));
  // language switch: only EN is rebuilt here, HR/DE point to the live site
  doc.querySelectorAll('.lang a, .overlay__lang a').forEach((a) => {
    const h = a.getAttribute('href') || '';
    if (/^\/(hr|de)(\/|$)/.test(h)) a.setAttribute('href', ORIGIN + h);
    if (/^EN$/i.test(text(a))) a.setAttribute('aria-current', 'true');
    a.setAttribute('lang', text(a).toLowerCase());
  });
  // Gallery in the main nav, mobile overlay and footer
  const navA = doc.querySelector('nav.bar .nav a:last-child');
  if (navA && !doc.querySelector('nav.bar .nav a[href="/gallery"]')) {
    const g = navA.cloneNode(true); g.classList.remove('last'); g.setAttribute('href', '/gallery'); g.textContent = 'Gallery';
    navA.parentNode.insertBefore(g, navA);
  }
  const ovLast = doc.querySelector('.overlay__list li:last-child');
  if (ovLast) { const li = ovLast.cloneNode(true); li.querySelector('a').setAttribute('href', '/gallery'); li.querySelector('a').textContent = 'Gallery'; ovLast.parentNode.insertBefore(li, ovLast); }
  // Customise (Tomislav: a Customisation entry in the main menu), placed after Destinations
  const navDest = doc.querySelector('nav.bar .nav a[href="/destinations"]');
  if (navDest && !doc.querySelector('nav.bar .nav a[href="/customise"]')) {
    const c = navDest.cloneNode(true); c.classList.remove('active'); c.removeAttribute('aria-current'); c.setAttribute('href', '/customise'); c.textContent = 'Customisation';
    navDest.parentNode.insertBefore(c, navDest.nextSibling);
  }
  const ovDest = [...doc.querySelectorAll('.overlay__list li')].find((li) => li.querySelector('a[href="/destinations"]'));
  if (ovDest) { const li = ovDest.cloneNode(true); const a = li.querySelector('a'); a.setAttribute('href', '/customise'); a.textContent = 'Customisation'; ovDest.parentNode.insertBefore(li, ovDest.nextSibling); }
  const footDest = [...doc.querySelectorAll('footer a')].find((a) => a.getAttribute('href') === '/destinations');
  if (footDest) { const c = footDest.cloneNode(true); c.setAttribute('href', '/customise'); c.textContent = 'Customise your journey'; footDest.parentNode.insertBefore(c, footDest.nextSibling); const f = footDest.cloneNode(true); f.setAttribute('href', '/journeys'); f.textContent = 'Journeys and day tours'; footDest.parentNode.insertBefore(f, footDest.nextSibling); }
  const footJournal = [...doc.querySelectorAll('footer a')].find((a) => a.getAttribute('href') === '/journal');
  if (footJournal) { const g = footJournal.cloneNode(true); g.setAttribute('href', '/gallery'); g.textContent = 'Gallery'; footJournal.parentNode.insertBefore(g, footJournal.nextSibling); }
  // footer legal group: all seven legal pages plus cookie settings
  const legalGroup = [...doc.querySelectorAll('footer .group')].find((g) => /Legal/i.test(text(g.querySelector('.group-label'))));
  if (legalGroup) {
    const proto = legalGroup.querySelector('a');
    const cls = proto ? proto.getAttribute('class') || '' : '';
    const label = legalGroup.querySelector('.group-label').outerHTML;
    const names = UI.footer;
    const links = LEGAL_ORDER.map((k, i) => `<a href="/${k}" class="${cls}">${esc(names[i])}</a>`).join(' ');
    legalGroup.innerHTML = label + ' ' + links + ` <a href="/cookies" class="${cls}" data-cookie-settings>${esc(names[7])}</a>`;
  }
  // cookie banner with the approved three choices (Reject optional, Customise, Accept all)
  const ck = doc.querySelector('aside.cookie');
  if (ck) {
    const C = UI.consent;
    const sv = ([...ck.classList].find((c) => c.startsWith('svelte-')) || '');
    ck.setAttribute('aria-label', C[0]);
    ck.innerHTML = `<div class="cookie__inner ${sv}"><div class="ax-ck"><p class="ax-ck__title">${esc(C[0])}</p><p class="cookie__text ${sv}">${esc(C[1])} <a href="/cookies" class="${sv}">${esc(UI.footer[6])}</a></p>`
      + `<div class="ax-ck__opts" hidden><label><input type="checkbox" checked disabled> <span>${esc(C[5])}</span></label><label><input type="checkbox" data-ck="analytics"> <span>${esc(C[6])}</span></label><label><input type="checkbox" data-ck="external"> <span>${esc(C[7])}</span></label></div></div>`
      + `<div class="cookie__actions ${sv}"><button type="button" class="decline ${sv}" data-ck-act="reject">${esc(C[2])}</button><button type="button" class="decline ax-ck__custom ${sv}" data-ck-act="custom">${esc(C[4])}</button><button type="button" class="decline ax-ck__save ${sv}" data-ck-act="save" hidden>${esc(C[8])}</button><button type="button" class="accept ${sv}" data-ck-act="accept">${esc(C[3])}</button></div></div>`;
  }
  // company line under the copyright, from the approved UI texts
  const copyEl = [...doc.querySelectorAll('footer p, footer span, footer div')].find((e) => /^©/.test(text(e)) && !e.querySelector('p, div'));
  if (copyEl && !doc.querySelector('.ax-footline')) copyEl.insertAdjacentHTML('afterend', `<p class="ax-footline">${esc(UI.footerLine)}</p>`);
  // current page marker in nav
  doc.querySelectorAll('nav.bar .nav a, .overlay__list a').forEach((a) => {
    const h = a.getAttribute('href');
    if (h && h !== '/' && (p === h || p.startsWith(h + '/'))) a.setAttribute('aria-current', 'page');
  });
  // menu toggle + overlay semantics
  const tog = doc.querySelector('nav.bar .toggle');
  if (tog) { tog.setAttribute('type', 'button'); tog.setAttribute('aria-label', 'Open menu'); tog.setAttribute('aria-expanded', 'false'); tog.setAttribute('aria-controls', 'site-menu'); }
  const ov = doc.querySelector('.overlay');
  if (ov) { ov.setAttribute('id', 'site-menu'); }
  if (ck) ck.setAttribute('hidden', '');
  doc.querySelectorAll('button:not([type])').forEach((b) => b.setAttribute('type', b.closest('form') ? 'submit' : 'button'));
  // every page gets exactly one <main> landmark (journey pages had none)
  const mc = doc.querySelector('#main-content');
  if (mc && !mc.querySelector('main')) {
    const m = doc.createElement('main');
    m.className = 'ax-main';
    while (mc.firstChild) m.appendChild(mc.firstChild);
    mc.appendChild(m);
  }
  // logo link label
  const mark = doc.querySelector('a.mark');
  if (mark) mark.setAttribute('aria-label', 'Adrion home');
}
/* every photo: rewrite to image host, add dimensions + lazy loading */
function images(doc) {
  const all = [...doc.querySelectorAll('img')];
  all.forEach((im, i) => {
    let s = im.getAttribute('src');
    if (!s || s.startsWith('data:')) return;
    const local = fixPath(s.replace(ORIGIN, ''));
    const d = dimOf(local);
    if (d && !im.getAttribute('width')) { im.setAttribute('width', d[0]); im.setAttribute('height', d[1]); }
    im.setAttribute('src', imgUrl(local));
    if (!im.hasAttribute('decoding')) im.setAttribute('decoding', 'async');
    if (!im.hasAttribute('loading') && !im.hasAttribute('fetchpriority')) im.setAttribute('loading', 'lazy');
  });
  doc.querySelectorAll('[style*="url("]').forEach((el) => {
    el.setAttribute('style', el.getAttribute('style').replace(/url\(\s*'?(\/[^')]+)'?\s*\)/g, (m, u) => `url('${imgUrl(u)}')`));
  });
}
/* hero slideshows: first slide loads immediately, the rest on demand (was 50 images up front) */
function slides(doc, max = 8) {
  doc.querySelectorAll('.slides').forEach((wrap) => {
    const imgs = [...wrap.querySelectorAll('img.slide')];
    imgs.slice(max).forEach((im) => im.remove());
    imgs.slice(0, max).forEach((im, i) => {
      im.setAttribute('alt', '');
      im.removeAttribute('loading');
      if (i === 0) { im.setAttribute('fetchpriority', 'high'); im.classList.add('on'); }
      else { im.setAttribute('data-src', im.getAttribute('src')); im.setAttribute('src', PIXEL); im.classList.remove('on'); }
    });
    wrap.setAttribute('aria-hidden', 'true');
  });
}

/* ------------------------------------------------------------------ page-specific upgrades */
const REGION_IMG = {
  'istra-kvarner': '/img/regions/istra-kvarner/rovinj-dawn-aerial.webp',
  'gorski-kotar-lika': '/img/places/plitvice-4.webp',
  'srednja-dalmacija': '/img/regions/srednja-dalmacija/biokovo-over-makarska.webp',
  'juzna-dalmacija': '/img/places/dubrovnik-above.webp',
  'zagreb-zagorje': '/img/regions/zagreb-zagorje/sljeme-summit-ridges.webp',
  'slavonija-baranja': '/img/places/ilok.webp',
};
const regionCount = (slug) => region[slug].groups.reduce((n, g) => n + g.items.filter((i) => !i.soon).length, 0);

function upgradeHome(doc, ld) {
  const thumbs = {
    '/destinations': ['/img/regions/srednja-dalmacija/biokovo-over-makarska.webp', 'Biokovo above the Makarska Riviera'],
    '/one-day-journeys': ['/img/journeys/cetina/cetina-raft-open-river.webp', 'Rafting on the Cetina'],
    '/fleet': ['/img/fleet/v-class-square-transfer.webp', 'A Mercedes V-Class transfer'],
    '/charter': ['/img/moments/yacht-3.webp', 'A private yacht at anchor'],
    '/luxury-accommodation': ['/img/moments/stay-2.webp', 'A curated stay'],
  };
  doc.querySelectorAll('section.arrange .list a').forEach((a) => {
    const t = thumbs[a.getAttribute('href')];
    if (!t) return;
    a.classList.add('ax-has-thumb');
    a.insertBefore(frag(doc, `<span class="ax-media ax-sthumb">${img(t[0], { alt: '', sizes: '150px' })}</span>`), a.firstChild);
  });
  const where = doc.querySelector('section.where');
  if (where) {
    const lis = [...where.querySelectorAll('.regions .region')];
    const slugs = lis.map((li) => (li.querySelector('a').getAttribute('href') || '').split('/').pop());
    where.insertBefore(frag(doc, '<div class="bgs svelte-14lls96" aria-hidden="true">' + slugs.map((s) => `<img class="bg svelte-14lls96" src="${imgUrl(REGION_IMG[s])}" alt="" loading="lazy" decoding="async">`).join('') + '</div>'), where.firstChild);
    lis.forEach((li, i) => {
      const a = li.querySelector('a');
      a.insertBefore(frag(doc, `<span class="ax-media ax-rmedia">${img(REGION_IMG[slugs[i]], { alt: '', sizes: '(max-width: 560px) 100vw, (max-width: 900px) 50vw, 33vw' })}</span>`), a.firstChild);
      const k = a.querySelector('.region__kicker');
      if (k) k.insertAdjacentHTML('afterend', `<span class="region__soon svelte-14lls96">${regionCount(slugs[i])} journeys</span>`);
    });
    const sig = ['/destinations/northern-central-dalmatia-grand-tour', '/destinations/istria-kvarner-grand-tour', '/destinations/southern-dalmatia-signature-land-and-sea'].map((p) => journeys[p]).filter(Boolean);
    const teaser = galleryFor({ n: 6, prefer: ['/img/places/hvar-3.webp', '/img/journeys/cetina/cetina-rapids-crew.webp', '/img/places/plitvice-falls.webp', '/img/moments/dining-6.webp', '/img/places/dubrovnik-above-2.webp', '/img/moments/yacht-4.webp'] });
    insertAfter(doc, where,
      `<section class="ax-section ax-signature" aria-labelledby="sig-h"><div class="ax-wrap"><header class="ax-head ax-reveal"><div><span class="ax-kicker">Signature and Reserve journeys</span><h2 id="sig-h">Our most complete journeys, start to finish.</h2><p>Each one private, each one shaped around your party. Book as presented or adapt it to your dates and pace.</p></div><a class="ax-more" href="/destinations">All destinations <span aria-hidden="true">→</span></a></header><ul class="ax-cards ax-cards--3 ax-reveal">${sig.map((j) => journeyCard(j, { tall: true })).join('')}</ul></div></section>`
      + strip({ id: 'teaser-h', kicker: 'The gallery', title: 'Croatia, frame by frame.', lede: 'Coast and canyon, island harbours and inland tables: a first look at the places our journeys reach.', items: teaser, more: '/gallery', cls: 'ax-teaser ax-section--rule' }));
  }
  ld.push(ORG, { '@type': 'WebSite', '@id': ORIGIN + '/#website', url: ORIGIN + '/', name: 'Adrion', publisher: { '@id': ORIGIN + '/#agency' }, inLanguage: 'en' });
}

const LOGO_D = (() => { const l = CAP.pages['/'].head.links.find((x) => x.includes('data:image/svg')); return decodeURIComponent(l.match(/href="([^"]+)"/)[1]).match(/ d='([^']+)'/)[1]; })();
/* Homepage intro: the gold Adrion "A" becomes a window onto Biokovo (the mountain Strabo called Adrion)
   and the camera flies through its thickest stroke into the landscape. */
function upgradeHomeIntro(doc, { drone = false } = {}) {
  const intro = doc.querySelector('section.intro');
  if (!intro) return;
  const about = intro.querySelector('.about');
  const aboutHtml = about ? about.outerHTML.replace(/ style="[^"]*"/, '') : '';
  const bg = '/img/regions/srednja-dalmacija/biokovo-over-makarska.webp';
  const html = `<section class="ax-zoom" aria-labelledby="ax-zoom-h" data-focus="386,384" data-center="296,251">
 <div class="ax-zoom__stage">
  ${drone
    ? `<img class="ax-zoom__bg ax-zoom__poster" src="${imgUrl('/hero/frames-1x/f001.webp')}" width="1280" height="710" alt="Drone footage of the Croatian coast at sunset" fetchpriority="high" decoding="async"><canvas class="ax-zoom__bg ax-zoom__canvas" aria-hidden="true" data-frames-1x="${imgUrl('/hero/frames-1x/f{n}.webp')}" data-frames-2x="${imgUrl('/hero/frames-2x/f{n}.webp')}" data-count="241"></canvas>`
    : `<img class="ax-zoom__bg" src="${imgUrl(bg)}" width="2000" height="1334" alt="Mount Biokovo above the Makarska Riviera" fetchpriority="high" decoding="async">`}
  <div class="ax-zoom__veil" aria-hidden="true"></div>
  <svg class="ax-zoom__svg" aria-hidden="true" focusable="false"><defs><mask id="ax-zoom-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect x="0" y="0" width="100%" height="100%" fill="#fff"></rect><g class="ax-zoom__g"><path fill="#000" fill-rule="evenodd" d="${LOGO_D}"></path></g></mask></defs><rect class="ax-zoom__cover" x="0" y="0" width="100%" height="100%" fill="#0a0a0a" mask="url(#ax-zoom-mask)"></rect><g class="ax-zoom__g ax-zoom__gold"><path fill="#d4af37" fill-rule="evenodd" d="${LOGO_D}"></path></g></svg>
  <div class="ax-zoom__open"><span class="ax-zoom__k">Private journeys through Croatia</span><p class="ax-zoom__line">Named for Biokovo, the mountain Strabo called Adrion</p></div>
  <div class="ax-zoom__cue" aria-hidden="true"><span>Scroll to enter</span><i></i></div>
  <div class="hero-type svelte-1lxd2ek ax-zoom__hero"><span class="k svelte-1lxd2ek">${drone ? 'Private journeys through Croatia' : 'Mount Biokovo above the Makarska Riviera'}</span><h1 id="ax-zoom-h" class="svelte-1lxd2ek">We don’t show you Croatia.<br class="svelte-1lxd2ek"><em class="svelte-1lxd2ek">We take you into it.</em></h1></div>
  <div class="ax-zoom__about">${aboutHtml}</div>
 </div>
</section>`;
  intro.outerHTML = html;
}

function upgradeDestinations(doc, ld) {
  const dh = doc.querySelector('main header');
  if (dh && !doc.querySelector('.ax-browse')) dh.insertAdjacentHTML('beforeend', `<p class="ax-browse"><a href="/journeys?type=multi">Multi-day journeys</a><a href="/journeys?type=day">Day tours</a><a href="/journeys">Browse all with filters</a></p>`);

  const stage = doc.querySelector('.stage-map .stage');
  if (stage) {
    const data = {};
    for (const s of REGION_SLUGS) data['/destinations/' + s] = { img: imgUrl(REGION_IMG[s]), name: REGIONS[s].name, kicker: region[s].kicker, count: regionCount(s) + ' journeys' };
    stage.setAttribute('data-regions', JSON.stringify(data));
    stage.innerHTML = `<div class="reveal svelte-6p33tb"><img class="stage-img svelte-6p33tb" src="${PIXEL}" alt=""></div><div class="stage-copy svelte-6p33tb"><span class="s-prompt svelte-6p33tb">Pick a region</span><span class="copy svelte-6p33tb" hidden><span class="rule svelte-6p33tb"></span><span class="s-name svelte-6p33tb"></span><span class="s-kicker svelte-6p33tb"></span><span class="s-count svelte-6p33tb"></span></span></div>`;
  }
  const explorer = doc.querySelector('section.explorer');
  if (explorer) {
    const cards = REGION_SLUGS.map((s, i) => `<li><a class="ax-card ax-region-card" href="/destinations/${s}"><span class="ax-media ax-card__media">${img(REGION_IMG[s], { alt: '', sizes: '(max-width: 620px) 100vw, (max-width: 900px) 50vw, 33vw' })}</span><span class="ax-card__title">${esc(REGIONS[s].name)}</span><span class="ax-card__meta"><span>${esc(region[s].kicker)}</span><span class="ax-arrow" aria-hidden="true">→</span></span><span class="ax-card__kicker">${regionCount(s)} journeys</span></a></li>`).join('');
    insertAfter(doc, explorer, `<section class="ax-regions-grid" aria-labelledby="regions-h"><h2 id="regions-h" class="ax-kicker" style="font-family:var(--font-body);font-variant-caps:normal">Or browse the six regions</h2><ul class="ax-cards ax-cards--3 ax-reveal">${cards}</ul></section>`);
  }
  ld.push(crumbs([['Home', '/'], ['Destinations', '/destinations']]));
}

function upgradeRegion(doc, slug, ld) {
  slides(doc);
  doc.querySelectorAll('.journey.soon').forEach((el) => el.closest('li').remove()); // unfinished products stay off the public site
  doc.querySelectorAll('a.journey').forEach((a) => {
    const j = journeys[a.getAttribute('href')];
    if (!j) return;
    a.classList.add('ax-has-thumb');
    const name = a.querySelector('.j-name');
    const t = frag(doc, `<span class="ax-media ax-jthumb">${img(j.slides[0], { alt: '', sizes: '156px' })}</span><span class="ax-jtext"></span>`);
    a.insertBefore(t, a.firstChild);
    const jt = a.querySelector('.ax-jtext');
    jt.appendChild(name);
    const tr = TIER[j.path];
    jt.insertAdjacentHTML('beforeend', `<span class="ax-jkick">${tierMark(tr, true)}${esc(durationOf(j))}</span>`);
  });
  const foot = doc.querySelector('main .wrap .foot');
  const items = galleryFor({ region: slug, n: 12, prefer: [] });
  if (foot && items.length >= 6) {
    insertBefore(doc, foot, strip({ id: 'region-gallery-h', kicker: 'In pictures', title: REGIONS[slug].name, lede: region[slug].kicker + '.', items: items.slice(0, items.length >= 12 ? 12 : 6), more: '/gallery?region=' + slug, moreText: 'More from this region', cls: 'ax-section--rule ax-bleed' }));
  }
  ld.push(crumbs([['Home', '/'], ['Destinations', '/destinations'], [REGIONS[slug].name, '/destinations/' + slug]]));
}


/* Location photos from Wikimedia Commons named in Tomislav's photo table (Katalog/Fotografije-i-prava.csv), credited as the licence requires */
const COMMONS = {
  cetina: { file: 'Cetina_near_Zadvarje_VP01.jpg', caption: 'The Cetina near Zadvarje', author: 'Vid Pogačnik', lic: 'CC BY-SA 4.0', licUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', ratio: '3 / 2' },
  salona: { file: 'Salona_-_amphitheatre.JPG', caption: 'The amphitheatre of Salona', author: 'Pudelek (Marcin Szala)', lic: 'CC BY-SA 3.0', licUrl: 'https://creativecommons.org/licenses/by-sa/3.0/', ratio: '3 / 2' },
  parenzana: { file: 'Galleria_della_ex_ferrovia_Parenzana,_oggi_ciclabile.jpg', caption: 'A tunnel on the Parenzana, the old railway that is now a cycle path', author: 'Cascafico', lic: 'CC BY-SA 4.0', licUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', ratio: '3 / 4' },
};
const COMMONS_ON = {
  '/destinations/spirit-of-cetina-experience': 'cetina', '/destinations/omis-poljica-cetina-experience': 'cetina',
  '/destinations/split-salona-trogir-experience': 'salona',
  '/destinations/istria-signature-journey': 'parenzana', '/destinations/istria-extended-weekend': 'parenzana', '/destinations/istria-kvarner-grand-tour': 'parenzana',
};
function commonsFigure(key) {
  const c = COMMONS[key];
  const file = encodeURIComponent(c.file);
  const src = (w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=${w}`;
  return `<figure class="ax-commons ax-reveal" style="--r:${c.ratio}"><span class="ax-media"><img class="ax-img" src="${src(1200)}" srcset="${src(800)} 800w, ${src(1200)} 1200w, ${src(1800)} 1800w" sizes="(max-width: 760px) 100vw, 760px" width="1200" height="${c.ratio === '3 / 4' ? 1600 : 800}" alt="${esc(c.caption)}" loading="lazy" decoding="async"></span><figcaption>${esc(c.caption)}. Photo: <a href="https://commons.wikimedia.org/wiki/File:${file}" rel="noopener">${esc(c.author)}</a>, <a href="${c.licUrl}" rel="license noopener">${c.lic}</a>, via Wikimedia Commons</figcaption></figure>`;
}

function upgradeJourney(doc, j, ld) {
  const czCta = doc.querySelector('.cta-wrap a.cta');
  if (czCta) czCta.textContent = j.group === 'One-day' ? UI.cta.Izlet : UI.cta.Putovanje;
  const cmn = COMMONS_ON[j.path] && doc.querySelector('section.itin');
  if (cmn) insertBefore(doc, cmn, commonsFigure(COMMONS_ON[j.path]));
  if (czCta && /€/.test(j.price || '')) czCta.insertAdjacentHTML('afterend', `<a class="ax-czlink" href="/customise?j=${encodeURIComponent(j.path)}">Customise this journey and see the price</a>`);

  const sw = doc.querySelector('header.hero .slides');
  if (sw && j.emptyHero) sw.innerHTML = j.slides.map((s) => `<img class="slide svelte-1ymazjw" src="${s}" alt="">`).join('');
  slides(doc);
  // day photo carousels: labels + alt text for the second photo of each day
  doc.querySelectorAll('li.node').forEach((node) => {
    const title = text(node.querySelector('.node__title'));
    const day = text(node.querySelector('.node__day'));
    node.querySelectorAll('.photos img').forEach((im, k) => { if (!(im.getAttribute('alt') || '').trim()) im.setAttribute('alt', `${title}, ${day.toLowerCase()}${k ? ' (photo ' + (k + 1) + ')' : ''}`); });
    const arrows = node.querySelectorAll('.photos__nav .arrow');
    if (arrows[0]) arrows[0].setAttribute('aria-label', `Previous photo, ${day}`);
    if (arrows[1]) arrows[1].setAttribute('aria-label', `Next photo, ${day}`);
    node.querySelectorAll('.photos__nav .dot').forEach((d, k) => d.setAttribute('aria-label', `Photo ${k + 1}, ${day}`));
  });
  // route map
  const canvas = doc.querySelector('.map-canvas');
  if (canvas) {
    const pts = j.points.map((n) => (COORDS[n] ? { name: n, lat: COORDS[n][0], lng: COORDS[n][1] } : null)).filter(Boolean);
    canvas.setAttribute('data-points', JSON.stringify(pts));
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Route map: ' + j.points.join(', '));
    canvas.insertAdjacentHTML('afterend', `<div class="ax-mapgate" hidden><p>${esc(UI.embed[3])}</p><button type="button">${esc(UI.embed[0])}</button></div>`);
    insertAfter(doc, canvas, `<div class="map-legend svelte-13da2aa" hidden aria-hidden="true"><span class="map-legend__label svelte-13da2aa">${esc(j.title)}</span><span class="map-legend__days svelte-13da2aa">${esc(durationOf(j))}</span><span class="map-legend__summary svelte-13da2aa">${esc(j.points.join(' → '))}</span></div>`);
  }
  // moments from the journey (lightbox over the photographs already on the page)
  const itin = doc.querySelector('section.itin');
  const own = [...new Set([...j.slides, ...j.dayImgs])].map((s) => GALLERY.find((g) => g.src === s)).filter(Boolean);
  if (itin && own.length >= 6) {
    const n = own.length >= 12 ? 12 : 6;
    insertAfter(doc, itin, `<section class="section ax-journey-gallery ax-bleed" aria-labelledby="jg-h"><header class="ax-head ax-reveal"><div><span class="ax-kicker">In pictures</span><h2 id="jg-h" class="section-heading" style="margin:0">Along the way</h2></div><a class="ax-more" href="/gallery${j.region ? '?region=' + j.region : ''}">More photographs <span aria-hidden="true">→</span></a></header><div class="ax-reveal">${mosaic(own.slice(0, n), 'jg')}</div></section>`);
  }
  // related journeys from the same region
  const faq = doc.querySelector('section.faq');
  const related = Object.values(journeys).filter((o) => o.region === j.region && o.path !== j.path && o.slides.length)
    .sort((a, b) => (a.group === j.group ? -1 : 1) - (b.group === j.group ? -1 : 1)).slice(0, 3);
  if (faq && related.length) {
    insertBefore(doc, faq, `<section class="ax-related ax-bleed" aria-labelledby="rel-h"><header class="ax-head"><div><span class="ax-kicker">${esc(REGIONS[j.region].name)}</span><h2 id="rel-h" class="section-heading" style="margin:0">You may also like</h2></div><a class="ax-more" href="/destinations/${j.region}">All journeys in the region <span aria-hidden="true">→</span></a></header><ul class="ax-cards ax-cards--3">${related.map((r) => journeyCard(r)).join('')}</ul></section>`);
  }
  // copy fixes for one-day experiences (text was copied from multi-day journeys)
  if (j.group === 'One-day') {
    doc.querySelectorAll('.includes__item').forEach((li) => {
      li.childNodes.forEach((n) => {
        if (n.nodeType !== 3) return;
        n.textContent = n.textContent.replace('All meals throughout the journey', 'All meals during the day').replace('A detailed day-by-day itinerary, provided on request', 'A detailed itinerary, provided on request');
      });
    });
  }
  // FAQ answer that contradicted the published price
  if (/€/.test(j.price)) doc.querySelectorAll('.faq__answer p').forEach((pEl) => {
    if (pEl.textContent.includes('rather than published as a fixed rate')) pEl.textContent = pEl.textContent.replace('A proposal is prepared for each enquiry rather than published as a fixed rate.', 'The published price is a guide for the group size shown; a proposal is prepared for each enquiry from that starting point.');
  });
  const offerPrice = (j.price.match(/€([\d,]+)/) || [])[1];
  ld.push(crumbs([['Home', '/'], ['Destinations', '/destinations'], ...(j.region ? [[REGIONS[j.region].name, '/destinations/' + j.region]] : []), [j.title, j.path]]));
  ld.push({
    '@type': 'TouristTrip', name: j.title, description: j.lede.slice(0, 300), url: ORIGIN + j.path,
    image: j.slides.slice(0, 3).map((s) => ORIGIN + s), provider: { '@id': ORIGIN + '/#agency' },
    itinerary: { '@type': 'ItemList', itemListElement: j.points.map((n, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Place', name: n } })) },
    ...(offerPrice ? { offers: { '@type': 'Offer', price: offerPrice.replace(/,/g, ''), priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: ORIGIN + j.path } } : {}),
  });
}

function upgradeOneDay(doc) {
  const article = doc.querySelector('main article.prose');
  if (article) article.classList.add('ax-oneday');
  doc.querySelectorAll('main section.group').forEach((g) => {
    const ul = g.querySelector('ul.list');
    const list = [...ul.querySelectorAll('a.journey')].map((a) => journeys[a.getAttribute('href')]).filter(Boolean);
    ul.outerHTML = `<ul class="ax-cards ax-cards--3 ax-reveal">${list.map((j) => journeyCard(j)).join('')}</ul>`;
  });
}

function upgradeFleet(doc) {
  // Fleet per Tomislav, 4 Dec 2026: new 2025 V-Class and E-Class, limousines through a partner, Sprinter on request.
  const vs = [...doc.querySelectorAll('article.vehicle')];
  const status = { 'Mercedes V-Class': 'New 2025 models alongside our own V-Class.', 'Mercedes E-Class': 'New 2025 models.', 'Custom Mercedes Sprinter': 'Available on request.' };
  vs.forEach((v) => { const n = v.querySelector('.vehicle__name'); const st = n && status[text(n)]; if (st) n.insertAdjacentHTML('afterend', `<p class="ax-vstatus">${st}</p>`); });
  const spr = vs.find((v) => /Sprinter/.test(text(v.querySelector('.vehicle__name') || v)));
  if (spr) spr.insertAdjacentHTML('afterend', `<article class="vehicle svelte-zklpma flip"><figure class="vehicle__shot ax-vplate svelte-zklpma" aria-hidden="true"><span>Mercedes-Benz S-Class</span><span>Audi A8</span><span>BMW 7 Series</span></figure> <div class="vehicle__text"><span class="vehicle__idx svelte-zklpma"></span> <h2 class="vehicle__name svelte-zklpma">Luxury limousines</h2><p class="ax-vstatus">Through a partner. On request.</p> <div class="prose vehicle__body svelte-1szor9z"><p>For an arrival where the car is part of the occasion. The S-Class, Audi A8 or BMW 7 Series comes through a partner Adrion works with, with a professional driver. Ask with your date and route and we confirm the car before you commit.</p></div></div></article>`);
  // keep the alternating layout and the running numbers after the insert
  doc.querySelectorAll('article.vehicle').forEach((v, i) => { v.classList.toggle('flip', i % 2 === 1); const idx = v.querySelector('.vehicle__idx'); if (idx) idx.textContent = String(i + 1).padStart(2, '0'); });
  const items = doc.querySelectorAll('.ls-item');
  const pics = [['u:1454452176678-c0437432bba6', 'A motor boat in a hidden island channel'], ['/img/places/hvar-2.webp', 'Hvar harbour'], ['/img/fleet/v-class-square-transfer.webp', 'A Mercedes V-Class at the waterfront']];
  items.forEach((it, i) => { if (pics[i]) it.insertBefore(frag(doc, `<span class="ax-media ax-lsmedia">${img(pics[i][0], { alt: pics[i][1], sizes: '(max-width: 760px) 100vw, 33vw' })}</span>`), it.firstChild); });
  const close = doc.querySelector('.landsea__close');
  if (close) close.insertAdjacentHTML('beforeend', ' <a href="/transfers">How our transfers work →</a>');
}

function upgradeTransfers(doc) {
  const landPaths = [...D('/destinations').querySelectorAll('.map-holder svg path.region')].map((p) => p.getAttribute('d'));
  doc.querySelector('#main-content').innerHTML = transfersMain({ landPaths, img, esc, assetV: ASSET_V });
}

function upgradeCharter(doc) {
  const art = doc.querySelector('main article.prose');
  const lede2 = art && art.querySelector('p.charter-lede + p');
  if (lede2) insertAfter(doc, lede2, figure('/img/moments/yacht-2.webp', 'A private yacht at anchor', { wide: true }));
  const ways = doc.querySelectorAll('.way');
  const wp = [['u:1598841019800-aaa24dba28be', 'A sailing yacht under way'], ['/img/moments/yacht-5.webp', 'Life aboard on a multi-day journey']];
  ways.forEach((w, i) => w.insertBefore(frag(doc, `<span class="ax-media ax-waymedia">${img(wp[i][0], { alt: wp[i][1], sizes: '(max-width: 760px) 100vw, 380px' })}</span>`), w.firstChild));
  const searchH = [...doc.querySelectorAll('main article.prose > h2')].find((h) => /search/i.test(text(h)));
  const water = galleryFor({ theme: 'water', n: 6, prefer: ['/img/moments/yacht-4.webp', 'u:1598841019800-aaa24dba28be', '/img/moments/swim-3.webp', 'u:1603377817563-5ccd33e57d05', '/img/moments/yacht-6.webp', 'u:1454452176678-c0437432bba6'] });
  if (searchH) insertBefore(doc, searchH, `<div class="ax-bleed ax-reveal" style="margin:clamp(40px,6vw,72px) auto">${mosaic(water, 'charter')}</div>`);
  const form = doc.querySelector('form.search');
  if (form) { form.setAttribute('data-bm', '8264'); form.setAttribute('aria-label', 'Search charter availability'); }

  // Tomislav: Signature charters sold separately and as an add-on. Final document: say who the guest books with and pays,
  // list deposit, fuel, crew, berth, cleaning and other charges, and load the partner search only with consent.
  const tw = doc.querySelector('section.twoways');
  if (tw) {
    const h = tw.querySelector('.twoways__title'); if (h) h.textContent = 'Three ways to experience Croatia by sea';
    const grid = tw.querySelector('.twoways__grid');
    const bodyCls = (tw.querySelector('.way__body') || { getAttribute: () => '' }).getAttribute('class') || 'way__body';
    if (grid) grid.insertBefore(frag(doc, `<div class="way ax-way--signature"><span class="ax-media ax-waymedia">${img('/img/moments/yacht-3.webp', { alt: 'A private yacht chosen by Adrion', sizes: '(max-width: 760px) 100vw, 380px' })}${tierMark('signature')}</span><h3 class="way__name">Adrion Signature charter</h3> <p class="${bodyCls}">A boat we choose ourselves, with a crew we know, a route planned around your days and Adrion looking after everything ashore. Book it on its own, or add it to any journey.</p><p class="ax-way__status"><mark class="ax-pending">In preparation</mark> <a href="/inquire?source=charter-signature">Ask about Signature charters</a></p></div>`), grid.firstChild);
    grid.classList.add('ax-ways3');
  }
  const searchH2 = [...doc.querySelectorAll('main article.prose > h2')].find((x) => /search/i.test(text(x)));
  if (searchH2) {
    const P = '<mark class="ax-pending">Pending</mark>';
    const pass = (cls, kind, name, rows, stubLabel, stubAction) => `<article class="ax-pass ${cls}"><div class="ax-pass__main"><p class="ax-pass__top"><span class="ax-pass__brand">Adrion</span><span class="ax-pass__kind">${kind}</span></p><h3 class="ax-pass__name">${name}</h3><dl class="ax-pass__rows">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div><div class="ax-pass__stub"><span class="ax-pass__stublabel">${stubLabel}</span>${stubAction}</div></article>`;
    insertBefore(doc, searchH2.previousElementSibling && searchH2.previousElementSibling.classList.contains('ax-bleed') ? searchH2.previousElementSibling : searchH2, `<section class="ax-whobook ax-reveal" aria-labelledby="whobook-h"><h2 id="whobook-h">Who you book with</h2><p class="ax-whobook__lede">Before you commit, your offer names the provider, Adrion's role and the terms for that boat.</p><div class="ax-passes">`
      + pass('ax-pass--signature', 'Signature', 'Adrion Signature charter', [['Chosen by', 'Adrion, from operators we work with'], ['Provided by', "The boat's operator, named in your offer"], ['Book and pay with', P]], 'Start here', '<a href="/inquire?source=charter-signature">Enquire About a Charter</a>')
      + pass('ax-pass--fleet', 'Live search', 'Any boat from the charter fleet', [['Chosen by', 'You, from the charter fleet'], ['Provided by', 'The charter company that owns the boat, named in each result and offer. The search tool comes from Booking Manager, which is not the provider.'], ['Book and pay with', P]], 'Start here', '<a href="#search-h">Search below</a>')
      + `</div><p class="ax-whobook__offer"><span>Listed in your offer</span> Security deposit and how it is returned, fuel, crew, berths, final cleaning, tourist tax and the APA (advance for fuel, food and harbour fees), wherever they apply</p></section>`);
    if (!searchH2.id) searchH2.id = 'search-h';
  }
  // the three ways are not steps, so no 01 / 02 / 03
  doc.querySelectorAll('section.twoways .way__idx').forEach((el) => el.remove());
  const pbg = doc.querySelector('main .page-bg'); if (pbg) pbg.classList.add('ax-drift');
  if (form) form.insertAdjacentHTML('afterend', `<div class="ax-mapgate ax-bmgate" hidden><p>${esc(UI.embed[3])}</p><button type="button" data-bm-load>${esc(UI.embed[1])}</button><a href="/inquire?source=charter-search">${esc(UI.embed[4])}</a></div>`);
  const note = doc.querySelector('main p.note');
  if (note) note.insertAdjacentHTML('afterend', `<p class="ax-charter-cta"><a class="ax-btn-gold" href="/inquire?source=charter">${esc(UI.cta.Charter)}</a></p>`);
}

function upgradeStays(doc) {
  const h2s = [...doc.querySelectorAll('main article.prose > h2')];
  const find = (re) => h2s.find((h) => re.test(text(h)));
  split(doc, find(/selection/i), '/img/moments/stay-3.webp', 'One of the stays Adrion works with', false);
  const two = find(/two-base/i);
  if (two && two.nextElementSibling) insertAfter(doc, two.nextElementSibling, `<figure class="ax-duo ax-reveal"><span class="ax-media">${img('/img/places/lokvarsko-2.webp', { alt: 'Lokvarsko Lake in Gorski Kotar', sizes: '380px' })}</span><span class="ax-media">${img('/img/places/hvar-2.webp', { alt: 'Hvar harbour at dusk', sizes: '380px' })}</span><figcaption>One base inland, one on the coast.</figcaption></figure>`);
  split(doc, find(/named-tier/i), '/img/moments/stay-4.webp', 'One of the stays Adrion works with', true);
  split(doc, find(/villas/i), '/img/moments/stay-5.webp', 'One of the stays Adrion works with', false);
  const searchH = find(/search/i);
  // Change 20b: the mosaic mixed food and wine shots with the few stay photos (each used several times)
  // and none of them has recorded rights, so it is removed until Tomislav sends stay photos with rights.
  const _unusedStays = () => galleryFor({ theme: ['stays', 'table'], n: 6, prefer: ['/img/moments/stay.webp', '/img/moments/stay-2.webp', '/img/moments/dining-9.webp', '/img/moments/wine-6.webp', '/img/moments/oysters.webp', '/img/moments/truffle-2.webp'] });
  const form = doc.querySelector('form.search');
  // Change 20: the search opens results on the page instead of handing over to the inquiry form.
  if (form) { form.setAttribute('data-stays', ''); form.removeAttribute('data-handoff'); form.setAttribute('aria-label', 'Search available stays'); }
  const results = doc.querySelector('.ac .results');
  if (results) results.remove();
  const { keys, results: sr } = staysBlocks({ img, esc, assetV: ASSET_V });
  const duo = doc.querySelector('main .ax-duo');
  if (duo) insertAfter(doc, duo, keys);
  // Change 20b: hotels and villas get a fact strip in the same words as the keys
  // (Tomislav's document: room type, price basis, meals, mandatory fees). Wording follows the page's own text.
  const strip = (h, rows) => { const p = h && h.parentNode.querySelector('.prose'); if (p) p.insertAdjacentHTML('afterend', `<dl class="ax-facts">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`); };
  const allH = [...doc.querySelectorAll('main h2')];
  strip(allH.find((h) => /named-tier/i.test(text(h))), [['How we choose', 'Five-star and boutique hotels where we know the managers and key staff'], ['Room', 'Named in your offer'], ['Price basis', 'Per room, per night'], ['Meals', 'Stated in your offer'], ['Fees', 'Tourist tax, stated in your offer']]);
  strip(allH.find((h) => /villas/i.test(text(h))), [['How we choose', 'Villas in Dalmatia and Istria that we have seen ourselves'], ['Price basis', 'Per villa, per night or per week'], ['Meals', 'Self-catering; staff and a private chef can be arranged'], ['Fees', 'Tourist tax and any deposit, stated in your offer']]);
  // Change 20b: the search moves up, right after the keys, so the page's action follows its story.
  const ac = doc.querySelector('main .ac');
  const pair = doc.querySelector('main .sk-pair');
  if (ac) insertAfter(doc, ac, sr);
  if (pair && searchH && ac) {
    const srEl = doc.querySelector('#stay-results');
    searchH.id = 'stay-search';
    pair.after(searchH); searchH.after(ac); ac.after(srEl);
  }
  // Change 20b: two clear actions in the page header (no price there: Tomislav's rule for heroes).
  const ph = doc.querySelector('main .page-header');
  if (ph) ph.insertAdjacentHTML('beforeend', `<div class="ax-stayacts"><a class="ax-stayacts__go" href="#stay-search">Search live availability</a><a class="ax-stayacts__ask" href="/inquire?source=stay&amp;brief=Accommodation">Tell us what you need</a></div>`);
}

function upgradeAbout(doc) {
  const art = doc.querySelector('main article.prose');
  if (art) art.insertBefore(frag(doc, figure('/img/regions/srednja-dalmacija/biokovo-over-makarska.webp', 'Mount Biokovo above the Makarska Riviera', { wide: true })), art.firstChild);
  const h2s = [...doc.querySelectorAll('main article.prose > h2')];
  split(doc, h2s.find((h) => /what we do/i.test(text(h))), '/img/moments/dining-6.webp', 'A long table by candlelight', true);
  split(doc, h2s.find((h) => /the name/i.test(text(h))), '/img/places/biokovo-2.webp', 'The Biokovo road above the sea', false);
  split(doc, h2s.find((h) => /where it began/i.test(text(h))), '/img/journeys/cetina/cetina-raft-open-river.webp', 'Rafting the Cetina', true);
}

const ARTICLE = {
  '/journal/when-to-visit-croatia': { cover: '/img/places/hvar-3.webp', alt: 'The Pakleni Islands off Hvar', related: ['/destinations/northern-central-dalmatia-grand-tour', '/destinations/istria-kvarner-grand-tour', '/destinations/adrion-signature-winter-croatia'] },
  '/journal/private-cetina-canyon-guide': { cover: '/img/journeys/cetina/cetina-raft-open-river.webp', alt: 'Rafting on the open Cetina', related: ['/destinations/spirit-of-cetina-experience', '/destinations/omis-poljica-cetina-experience', '/destinations/adventure-dalmatia-journey-5'] },
  '/journal/biokovo-by-ebike': { cover: '/img/places/biokovo-2.webp', alt: 'The Biokovo road above the sea', related: ['/destinations/central-dalmatia-signature-land-and-sea', '/destinations/adventure-dalmatia-journey-5', '/destinations/adventure-dalmatia-journey-3'] },
  '/journal/slavonia-wine-country': { cover: '/img/places/baranja-wine.webp', alt: 'Baranja wine country', related: ['/destinations/slavonia-baranja-wine-culture', '/destinations/royal-slavonia-baranja-tour', '/destinations/slavonia-extended-weekend'] },
};
function upgradeJournal(doc) {
  const list = doc.querySelector('ol.article-list');
  if (list) list.classList.add('ax-grid');
  doc.querySelectorAll('a.article-link').forEach((a) => {
    const c = ARTICLE[a.getAttribute('href')];
    if (c) a.insertBefore(frag(doc, `<span class="ax-media ax-cover">${img(c.cover, { alt: '', sizes: '(max-width: 720px) 100vw, 50vw' })}</span>`), a.firstChild);
  });
}
function upgradeArticle(doc, p, ld) {
  const c = ARTICLE[p];
  const art = doc.querySelector('main article.prose');
  if (c && art) art.insertBefore(frag(doc, figure(c.cover, c.alt, { wide: true })), art.firstChild);
  // duplicate heading ("Frequently asked" + "Questions") -> keep one
  doc.querySelectorAll('.faq-section .faq__heading').forEach((h) => h.remove());
  const rel = c ? c.related.map((r) => journeys[r]).filter(Boolean) : [];
  if (art && rel.length) art.insertAdjacentHTML('beforeend', `<section class="ax-related ax-bleed" aria-labelledby="rel-h"><header class="ax-head"><div><span class="ax-kicker">Travel it with Adrion</span><h2 id="rel-h" style="margin:0">Journeys that go there</h2></div></header><ul class="ax-cards ax-cards--3">${rel.map((r) => journeyCard(r)).join('')}</ul></section>`);
  const h1 = text(doc.querySelector('h1'));
  ld.push(crumbs([['Home', '/'], ['Journal', '/journal'], [h1, p]]));
  ld.push({ '@type': 'Article', headline: h1, image: c ? [ORIGIN + c.cover] : undefined, author: { '@id': ORIGIN + '/#agency' }, publisher: { '@id': ORIGIN + '/#agency' }, datePublished: '2026-06-26', mainEntityOfPage: ORIGIN + p });
}
function upgradeInquire(doc) {
  const form = doc.querySelector('form.enquiry-form');
  if (!form) return;
  form.removeAttribute('method');
  form.setAttribute('aria-describedby', 'ef-status');
  const foot = form.querySelector('.form-footer');
  (foot || form).insertAdjacentHTML('afterend', '<p class="ax-form-status" id="ef-status" role="status" aria-live="polite"></p>');
  form.insertAdjacentHTML('beforeend', `<p class="ax-form-privacy">${esc(UI.contact.replace(/ Read our privacy notice\.$/, ''))} <a href="/privacy">Read our privacy notice.</a></p>`);
  const email = form.querySelector('input[type="email"]');
  if (email) email.setAttribute('autocomplete', 'email');
}

/* ------------------------------------------------------------------ head */
const OG_IMG = {}; // page -> image path
function ogFor(p) {
  if (journeys[p]) return journeys[p].slides[0];
  const m = p.match(/^\/destinations\/([a-z-]+)$/);
  if (m && REGION_IMG[m[1]]) return REGION_IMG[m[1]];
  if (ARTICLE[p]) return ARTICLE[p].cover;
  return OG_IMG[p] || {
    '/': '/hero/poster.webp', '/destinations': '/img/regions/srednja-dalmacija/biokovo-over-makarska.webp', '/fleet': '/img/fleet/v-class-square-transfer.webp',
    '/transfers': '/img/fleet/v-class-square-transfer.webp', '/charter': '/img/moments/yacht-2.webp', '/luxury-accommodation': '/img/moments/stay-3.webp',
    '/about': '/img/regions/srednja-dalmacija/biokovo-over-makarska.webp', '/journal': '/img/canyoning/canyon-pool.webp', '/one-day-journeys': '/img/journeys/cetina/cetina-raft-open-river.webp',
    '/inquire': '/img/split.webp', '/gallery': '/img/places/hvar-3.webp',
  }[p] || '/hero/poster.webp';
}
function head(p, title, metas, links, cssList, ld, extraHead = '') {
  const og = ORIGIN + fixPath(ogFor(p));
  let desc = '';
  const out = [];
  metas.forEach((m) => {
    if (/charset|viewport/.test(m)) return;
    if (/property="og:image"/.test(m)) return;
    if (/name="description"/.test(m)) {
      desc = (m.match(/content="([^"]*)"/) || [])[1] || '';
      const j = journeys[p];
      if (j && /Price on request/i.test(desc) && /€/.test(j.price)) { desc = desc.replace(/Price on request\.?/i, j.price + '.'); m = `<meta name="description" content="${desc}">`; }
    }
    if (/property="og:description"/.test(m) && journeys[p] && /€/.test(journeys[p].price)) m = m.replace(/Price on request\.?/i, journeys[p].price + '.');
    out.push(m);
  });
  out.push(`<meta property="og:image" content="${og}">`, `<meta property="og:image:alt" content="${esc(title)}">`, `<meta name="twitter:image" content="${og}">`, `<meta property="og:site_name" content="Adrion">`);
  const linkTags = links.map((l) => l.replace(/href="(\/[^"]+)"/, (m0, u) => `href="${/^\/(apple-touch-icon|icons|site\.webmanifest)/.test(u) ? IMG_BASE + u : u}"`));
  const ldJson = ld.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld.some((x) => x['@type'] === 'TravelAgency') ? ld : [ORG, ...ld] }).replace(/</g, '\\u003c')}</script>` : '';
  const preImg = IMG_BASE.startsWith('http') ? `<link rel="preconnect" href="${IMG_BASE}">` : '';
  return `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
${out.join('\n')}
${linkTags.join('\n')}
${preImg}<link rel="preconnect" href="https://images.unsplash.com">
<link rel="stylesheet" href="${esc(FONT_CSS)}">
${cssList.map((u) => `<link rel="stylesheet" href="${u}">`).join('\n')}
<link rel="stylesheet" href="/assets/enhance.css?v=${ASSET_V}">
<script>document.documentElement.classList.add('js')</script>
<script defer src="/assets/site.js?v=${ASSET_V}"></script>
${extraHead}${ldJson}
</head>`;
}

/* ------------------------------------------------------------------ gallery page */
/* reel order: open with the strongest frames, then the interleaved set */
const REEL_LEAD = ['/img/places/hvar-3.webp', '/img/journeys/cetina/cetina-rapids-crew.webp', '/img/places/dubrovnik-above-2.webp', '/img/places/plitvice-falls.webp', '/img/regions/istra-kvarner/rovinj-dawn-aerial.webp', '/img/moments/yacht-4.webp', '/img/regions/srednja-dalmacija/biokovo-over-makarska.webp', '/img/moments/dining-6.webp', '/img/places/kornati-2.webp', '/img/regions/zagreb-zagorje/sljeme-summit-ridges.webp', '/img/places/ilok.webp', '/img/places/vis.webp'];
const THEME_NOTE = {
  water: ['Charter the Adriatic', 'Yachts, catamarans and private speedboats', '/charter'],
  stays: ['Where you will stay', 'Villas and hotels we have seen ourselves', '/luxury-accommodation'],
  table: ['At the table', 'Wine, truffles and long regional lunches', '/destinations'],
  active: ['Active days', 'Rafting, canyoning and e-MTB with private guides', '/one-day-journeys'],
  towns: ['Towns & heritage', 'Roman stone and Venetian squares', '/destinations'],
  islands: ['The islands', 'Hvar, Vis, Korčula and the quiet ones', '/destinations'],
  nature: ['Nature & parks', 'Lakes, canyons and mountain balconies', '/destinations'],
};
function regionFacts(slug) {
  const items = region[slug].groups.flatMap((g) => g.items.filter((i) => !i.soon));
  const prices = items.map((i) => +((i.price.match(/€([\d,]+)/) || [])[1] || '0').replace(/,/g, '')).filter(Boolean);
  const from = prices.length ? '€' + Math.min(...prices).toLocaleString('en-US') : '';
  return { count: items.length, from };
}
function galleryMain() {
  const chips = (key, entries) => [['all', 'All'], ...entries].map(([v, l]) => `<button type="button" class="ax-chip" data-filter="${key}" data-value="${v}" aria-pressed="${v === 'all'}">${esc(l)}</button>`).join('');
  const items = GALLERY.map((g) => `<figure class="ax-g-item" data-region="${g.region || 'none'}" data-theme="${g.theme}" style="--ar:${g.w}/${g.h}">${tile(g, { sizes: '(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw' })}</figure>`).join('');
  const photographers = [...new Map(UNSPLASH.map((u) => [u.user, u])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const lead = REEL_LEAD.map((s) => GALLERY.find((g) => g.src === s)).filter(Boolean);
  const reel = [...lead, ...GALLERY.filter((g) => !lead.includes(g))].map((g) => ({
    s: g.src.startsWith('u:') ? uUrl(g.src.slice(2), 1000) : imgUrl(g.src), f: fullUrl(g.src), c: g.caption, r: g.region || '', t: g.theme, cr: g.credit, p: g.h > g.w ? 1 : 0,
  }));
  const regs = Object.fromEntries(REGION_SLUGS.map((s) => { const f = regionFacts(s); return [s, { n: REGIONS[s].name, k: region[s].kicker, c: f.count, from: f.from, h: '/destinations/' + s }]; }));
  const data = JSON.stringify({ items: reel, regions: regs, themes: THEMES, notes: THEME_NOTE }).replace(/</g, '\\u003c');
  const filters = `<div class="ax-filter-row"><span>Region</span>${chips('region', REGION_SLUGS.map((s) => [s, REGIONS[s].short]))}</div><div class="ax-filter-row"><span>Theme</span>${chips('theme', Object.entries(THEMES))}</div>`;
  return `<main class="ax-gallery-page ax-reel-page" data-view="reel"><h1 class="ax-sr">Gallery: Croatia, frame by frame</h1>
<section class="ax-reel" aria-label="Photograph reel">
 <div class="ax-reel__stage">
  <div class="ax-reel__loader" aria-hidden="true"><span class="ax-reel__count">0</span></div>
  <div class="ax-reel__scene">
  <aside class="ax-reel__info" aria-live="polite">
   <p class="ax-reel__title"><span class="ax-roll" data-k="title">Croatia, frame by frame</span></p>
   <dl class="ax-reel__table">
    <div><dt>Region</dt><dd><span class="ax-roll" data-k="region"></span></dd></div>
    <div><dt>Theme</dt><dd><span class="ax-roll" data-k="theme"></span></dd></div>
    <div><dt>Photograph</dt><dd><span class="ax-roll" data-k="credit"></span></dd></div>
   </dl>
  </aside>
  <div class="ax-reel__track" data-lb-group="reel"></div>
  <div class="ax-reel__notes">
   <a class="ax-reel__note" data-k="note1" href="/destinations"><small class="ax-roll" data-k="n1k"></small><span class="ax-roll" data-k="n1"></span></a>
   <a class="ax-reel__note" data-k="note2" href="/inquire"><small class="ax-roll" data-k="n2k"></small><span class="ax-roll" data-k="n2"></span></a>
  </div>
  </div>
  <div class="ax-reel__bar">
   <div class="ax-reel__index"><button type="button" class="ax-reel__indexbtn" aria-expanded="false" aria-controls="ax-index">Index <span aria-hidden="true">⌄</span></button>
    <div class="ax-reel__panel" id="ax-index" hidden role="group" aria-label="Filter photographs">${filters}</div></div>
   <span class="ax-reel__frame" aria-hidden="true"><span class="ax-reel__n">001</span> / <span class="ax-reel__total">${String(reel.length).padStart(3, '0')}</span></span>
   <span class="ax-reel__hint" aria-hidden="true">Scroll or use ← →</span>
   <button type="button" class="ax-reel__viewbtn" data-view-to="grid">Grid view</button>
  </div>
 </div>
 <div class="ax-reel__spacer"></div>
 <script type="application/json" id="ax-reel-data">${data}</script>
</section>
<section class="ax-grid-view" aria-label="All photographs as a grid">
<header class="ax-gallery-hero"><span class="ax-kicker">The Gallery</span><h2 class="ax-grid-title">Croatia, frame by frame</h2><p class="ax-lede">The coast at first light, the canyon from the raft, island harbours and long inland tables. Browse by region or by the kind of day you are dreaming of; every photograph leads somewhere we travel.</p><p style="margin-top:24px"><button type="button" class="ax-btn" data-view-to="reel">Back to the reel</button></p></header>
<div class="ax-filters" role="group" aria-label="Filter photographs">${filters}</div>
<div class="ax-g-meta"><span class="ax-g-count" aria-live="polite">${GALLERY.length} photographs</span><span>Select a photograph to view it full screen</span></div>
<div class="ax-gallery" data-lb-group="gallery">${items}</div>
<p class="ax-g-empty" hidden>No photographs match this combination yet. Try another region or theme.</p>
<div class="ax-g-actions"><button type="button" class="ax-btn ax-g-more">Show more photographs</button></div>
<div class="ax-g-actions"><a class="ax-btn" href="/inquire">Plan a journey</a></div>
<p class="ax-credits">Photographs by Adrion, with additional images from <a href="https://unsplash.com/?${utm}" target="_blank" rel="noopener">Unsplash</a> used under the Unsplash License. With thanks to ${photographers.map((u) => `<a href="https://unsplash.com/@${esc(u.user)}?${utm}" target="_blank" rel="noopener">${esc(u.name)}</a>`).join(', ')}.</p>
</section></main>`;
}


/* ------------------------------------------------------------------ legal pages (from Tomislav's Adrion-web package) */
const LEGAL_ALL = require(path.join(ROOT, 'content/legal-texts.json'));
const LEGAL = LEGAL_ALL.en;
const COMPANY_ALL = require(path.join(ROOT, 'content/company-data.json'));
const UI = require(path.join(ROOT, 'content/ui-text-en.json'));
const LEGAL_ORDER = ['impressum', 'terms', 'cancellation', 'complaints', 'travel-protection', 'privacy', 'cookies'];
const FIELD_LABEL = {
  telefon: 'official phone number', radno_vrijeme: 'contact hours', telefaks: 'fax statement', voditelj: 'travel agency manager',
  uplata_kapitala: 'share capital paid-in statement', ostali_racuni: 'other bank accounts', fotografska_prava: 'photo credits',
  tehnicki_primatelji: 'technical recipients', rokovi_obrade: 'retention periods', medunarodni_prijenosi: 'transfers outside the EEA',
  popis_tehnologija: 'list of technologies on this website',
};
const I18N_FIELD = {
  hr: { telefon: 'službeni telefon', radno_vrijeme: 'radno vrijeme', telefaks: 'izjava o telefaksu', voditelj: 'voditelj poslovnice', uplata_kapitala: 'uplata temeljnog kapitala', ostali_racuni: 'ostali računi', fotografska_prava: 'autori fotografija', tehnicki_primatelji: 'tehnički primatelji', rokovi_obrade: 'rokovi čuvanja', medunarodni_prijenosi: 'prijenosi izvan EGP-a', popis_tehnologija: 'popis tehnologija na webu' },
  de: { telefon: 'offizielle Telefonnummer', radno_vrijeme: 'Erreichbarkeit', telefaks: 'Angabe zum Telefax', voditelj: 'Leitung der Reiseagentur', uplata_kapitala: 'Einzahlung des Stammkapitals', ostali_racuni: 'weitere Bankkonten', fotografska_prava: 'Bildnachweise', tehnicki_primatelji: 'technische Empfänger', rokovi_obrade: 'Speicherfristen', medunarodni_prijenosi: 'Übermittlungen außerhalb des EWR', popis_tehnologija: 'Liste der eingesetzten Technologien' },
};
const PENDING = new Set();
function legalInline(raw) {
  let out = '', last = 0;
  const re = /\[([^\]]+)\]\(([^)]+)\)/g; let m;
  while ((m = re.exec(raw))) {
    out += esc(raw.slice(last, m.index));
    let href = m[2];
    if (href.startsWith('@')) href = '/' + href.slice(1);
    const ext = /^https?:/.test(href);
    out += `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(m[1])}</a>`;
    last = re.lastIndex;
  }
  return out + esc(raw.slice(last));
}
const PENDING_WORD = { en: 'Pending', hr: 'Čeka potvrdu', de: 'Ausstehend' };
function legalBody(key, lang = 'en') {
  const parts = [];
  const COMPANY = COMPANY_ALL[lang];
  for (const [kind, raw] of LEGAL_ALL[lang][key].blocks) {
    let html = legalInline(raw).replace(/\{\{([a-z_]+)\}\}/g, (_, f) => {
      const v = COMPANY[f];
      if (typeof v === 'string') return esc(v.trim());
      PENDING.add(f);
      return `<mark class="ax-pending" title="Waiting for Adrion to confirm this detail">${PENDING_WORD[lang]}: ${esc((lang === 'en' ? FIELD_LABEL : I18N_FIELD[lang])[f] || f)}</mark>`;
    });
    if (!html.replace(/<[^>]+>/g, '').trim()) continue;
    parts.push(kind === 'h' ? `<h2>${html}</h2>` : `<p>${html}</p>`);
  }
  return parts.join('\n');
}
function upgradeLegal(doc, key) {
  const main = doc.querySelector('main.content-page') || doc.querySelector('main');
  const h1 = main.querySelector('h1');
  if (h1) h1.textContent = LEGAL[key].title;
  const kick = main.querySelector('.kicker');
  if (kick) kick.textContent = 'Legal';
  const art = main.querySelector('article.prose');
  art.innerHTML = legalBody(key);
}

/* ------------------------------------------------------------------ assemble */
function render(p, doc, opts = {}) {
  const ld = [];
  const v = CAP.pages[p] || CAP.pages['/fleet'];
  if (opts.main) {
    const mc = doc.querySelector('#main-content');
    mc.innerHTML = opts.main;
  }
  common(doc, opts.as || p);
  if (!opts.main) {
    if (p === '/') { upgradeHome(doc, ld); upgradeHomeIntro(doc, { drone: true }); }
    else if (p === '/destinations') upgradeDestinations(doc, ld);
    else if (/^\/destinations\/[a-z-]+$/.test(p) && REGIONS[p.split('/').pop()]) upgradeRegion(doc, p.split('/').pop(), ld);
    else if (journeys[p]) upgradeJourney(doc, journeys[p], ld);
    else if (p === '/one-day-journeys') upgradeOneDay(doc);
    else if (p === '/fleet') upgradeFleet(doc);
    else if (p === '/transfers') upgradeTransfers(doc);
    else if (p === '/charter') upgradeCharter(doc);
    else if (p === '/luxury-accommodation') upgradeStays(doc);
    else if (p === '/about') upgradeAbout(doc);
    else if (p === '/journal') upgradeJournal(doc);
    else if (p.startsWith('/journal/')) upgradeArticle(doc, p, ld);
    else if (p === '/inquire') upgradeInquire(doc);
    else if (LEGAL[(opts.as || p).slice(1)]) upgradeLegal(doc, (opts.as || p).slice(1));
  }
  images(doc);
  if (opts.ld) ld.push(...opts.ld);
  const bodyHtml = doc.body.innerHTML;
  const lk = (opts.as || p).slice(1);
  const title = opts.title || (LEGAL[lk] ? LEGAL[lk].title + ' — Adrion Custom Travel Agency' : v.head.title);
  let metas = v.head.metas;
  let links = v.head.links;
  if (opts.metas) { metas = opts.metas; links = opts.links; }
  const h = head(opts.as || p, title, metas, links, cssFor(bodyHtml), ld, opts.extraHead || '');
  const attrs = (v.htmlAttrs || []).filter(([k]) => k !== 'lang').map(([k, val]) => ` ${k}="${esc(val)}"`).join('');
  return `<!doctype html>\n<html lang="en"${attrs}>${h}<body>${bodyHtml}</body></html>`;
}

fs.rmSync(OUT, { recursive: true, force: true });
const written = [];
for (const p of Object.keys(PAGES)) {
  const html = render(p, D(p));
  const file = p === '/' ? 'index.html' : p.slice(1) + '/index.html';
  write(path.join(OUT, file), html);
  written.push(p);
}
/* legal pages that the captured site did not have */
for (const key of LEGAL_ORDER) {
  const p = '/' + key;
  if (PAGES[p]) continue;
  const shell = parseHTML('<!doctype html><html><head></head><body>' + CAP.pages['/terms'].body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>').document;
  const title = LEGAL[key].title + ' — Adrion Custom Travel Agency';
  const metas = [`<meta name="description" content="${esc(LEGAL[key].title)}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:url" content="${ORIGIN}${p}">`, '<meta property="og:type" content="website">', '<meta property="og:locale" content="en_US">', '<meta name="theme-color" content="#0a0a0a">'];
  const links = CAP.pages['/terms'].head.links.filter((l) => !/alternate|canonical/.test(l)).concat([`<link rel="canonical" href="${ORIGIN}${p}">`]);
  write(path.join(OUT, key + '/index.html'), render(p, shell, { title, metas, links, as: p }));
  written.push(p);
}
if (PENDING.size) console.log('Legal pages waiting for company data: ' + [...PENDING].join(', '));
/* gallery page: reuse the site shell from a content page */
{
  const shell = parseHTML('<!doctype html><html><head></head><body>' + CAP.pages['/fleet'].body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>').document;
  const title = 'Gallery — Croatia in Photographs — Adrion Custom Travel Agency';
  const desc = 'A photographic journey through Croatia with Adrion: Istria, the Kvarner islands, Plitvice and Velebit, Split, Hvar and Dubrovnik, Zagreb and Slavonia. Filter by region or theme.';
  const metas = [`<meta name="description" content="${esc(desc)}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`, `<meta property="og:url" content="${ORIGIN}/gallery">`, '<meta property="og:type" content="website">', '<meta property="og:locale" content="en_US">', '<meta name="twitter:card" content="summary_large_image">', '<meta name="theme-color" content="#0a0a0a">'];
  const links = CAP.pages['/fleet'].head.links.filter((l) => !/alternate|canonical/.test(l)).concat([`<link rel="canonical" href="${ORIGIN}/gallery">`]);
  const ld = [crumbs([['Home', '/'], ['Gallery', '/gallery']]), { '@type': 'ImageGallery', name: 'Adrion Gallery', url: ORIGIN + '/gallery', about: 'Croatia', image: GALLERY.slice(0, 40).map((g) => ({ '@type': 'ImageObject', contentUrl: fullUrl(g.src), caption: g.caption })) }];
  write(path.join(OUT, 'gallery/index.html'), render('/gallery', shell, { main: galleryMain(), title, metas, links, ld, as: '/gallery' }));
  written.push('/gallery');
}
/* journeys: the finder over every journey and day tour */
{
  const shell = parseHTML('<!doctype html><html><head></head><body>' + CAP.pages['/fleet'].body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>').document;
  const title = 'Journeys and Day Tours in Croatia — Adrion Custom Travel Agency';
  const desc = 'All private Adrion journeys and day tours in Croatia in one place. Filter by region, length, style and interests such as cycling, wine, sailing, adventure and archaeology.';
  const metas = [`<meta name="description" content="${esc(desc)}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`, `<meta property="og:url" content="${ORIGIN}/journeys">`, '<meta property="og:type" content="website">', '<meta property="og:locale" content="en_US">', '<meta name="theme-color" content="#0a0a0a">'];
  const links = CAP.pages['/fleet'].head.links.filter((l) => !/alternate|canonical/.test(l)).concat([`<link rel="canonical" href="${ORIGIN}/journeys">`]);
  const main = finderMain({ journeys, D, durationOf, journeyCard, TIER, REGIONS, esc, img, REGION_IMG }).split('__V__').join(ASSET_V);
  write(path.join(OUT, 'journeys/index.html'), render('/journeys', shell, { main, title, metas, links, ld: [crumbs([['Home', '/'], ['Destinations', '/destinations'], ['Journeys and day tours', '/journeys']])], as: '/journeys' }));
  written.push('/journeys');
}
/* customise: the journey price calculator */
{
  const shell = parseHTML('<!doctype html><html><head></head><body>' + CAP.pages['/fleet'].body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>').document;
  const title = 'Customise Your Journey — Adrion Custom Travel Agency';
  const desc = 'Shape a private Adrion journey: choose Classic, Signature or Reserve, remove activities such as e-bike days, add your own, and see the estimated price change as you go.';
  const metas = [`<meta name="description" content="${esc(desc)}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`, `<meta property="og:url" content="${ORIGIN}/customise">`, '<meta property="og:type" content="website">', '<meta property="og:locale" content="en_US">', '<meta name="theme-color" content="#0a0a0a">'];
  const links = CAP.pages['/fleet'].head.links.filter((l) => !/alternate|canonical/.test(l)).concat([`<link rel="canonical" href="${ORIGIN}/customise">`]);
  const main = customiseMain({ journeys, D, durationOf, text, img, esc, assetV: ASSET_V, regions: REGIONS });
  write(path.join(OUT, 'customise/index.html'), render('/customise', shell, { main, title, metas, links, ld: [crumbs([['Home', '/'], ['Customise', '/customise']])], as: '/customise' }));
  written.push('/customise');
}
/* 404 */
{
  const shell = parseHTML('<!doctype html><html><head></head><body>' + CAP.pages['/fleet'].body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>').document;
  const main = `<main class="ax-gallery-page"><header class="ax-gallery-hero"><span class="ax-kicker">Page not found</span><h1>This path does not lead anywhere</h1><p class="ax-lede">The page may have moved. Start again from the regions, or tell us where you would like to go.</p><p style="margin-top:32px;display:flex;gap:14px;flex-wrap:wrap"><a class="ax-btn" href="/destinations">Destinations</a><a class="ax-btn" href="/inquire">Inquire</a></p></header></main>`;
  write(path.join(OUT, '404.html'), render('/404', shell, { main, title: 'Page not found — Adrion', metas: ['<meta name="robots" content="noindex">'], links: [], as: '/404' }));
}
/* homepage preview with the new intro (live homepage untouched until approved) */
{
  const doc = parseHTML('<!doctype html><html><head></head><body>' + CAP.pages['/'].body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>').document;
  upgradeHomeIntro(doc);
  const metas = CAP.pages['/'].head.metas.concat(['<meta name="robots" content="noindex">']);
  const links = CAP.pages['/'].head.links.filter((l) => !/canonical/.test(l)).concat([`<link rel="canonical" href="${ORIGIN}/">`]);
  const html = render('/', doc, { metas, links, title: 'Preview: new intro — Adrion Custom Travel Agency' });
  write(path.join(OUT, 'home-preview/index.html'), html);
}
{
  const doc = parseHTML('<!doctype html><html><head></head><body>' + CAP.pages['/'].body.replace(/<!--[\s\S]*?-->/g, '') + '</body></html>').document;
  upgradeHomeIntro(doc, { drone: true });
  const metas = CAP.pages['/'].head.metas.concat(['<meta name="robots" content="noindex">']);
  const links = CAP.pages['/'].head.links.filter((l) => !/canonical/.test(l)).concat([`<link rel="canonical" href="${ORIGIN}/">`]);
  write(path.join(OUT, 'home-preview-drone/index.html'), render('/', doc, { metas, links, title: 'Preview: drone intro — Adrion Custom Travel Agency' }));
}
/* CSS + JS assets (original stylesheets kept at their original paths) */
for (const f of CSS_FILES) write(path.join(OUT, f.url), f.css);
for (const f of ['enhance.css', 'site.js', 'transfers.css', 'transfers.js', 'customise.css', 'customise.js', 'finder.css', 'finder.js', 'stays.css', 'stays.js']) fs.copyFileSync(path.join(ROOT, 'assets', f), (fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true }), path.join(OUT, 'assets', f)));
/* sitemap + robots */
write(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${written.map((p) => `<url><loc>${ORIGIN}${p === '/' ? '/' : p}</loc><lastmod>${VERSION}</lastmod>${p === '/gallery' ? GALLERY.slice(0, 200).map((g) => `<image:image><image:loc>${esc(fullUrl(g.src))}</image:loc></image:image>`).join('') : ''}</url>`).join('\n')}\n</urlset>\n`);
write(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`);
/* image manifest (for self-hosting the photographs) */
write(path.join(OUT, 'image-manifest.txt'), Object.keys(DIMS).concat(['/apple-touch-icon.png', '/icons/favicon-32.png', '/site.webmanifest', '/og/default.jpg']).join('\n') + '\n');

console.log(`Built ${written.length} pages + 404 into ${path.relative(process.cwd(), OUT)}/ · gallery: ${GALLERY.length} photographs (${UNSPLASH.length} from Unsplash) · images from ${IMG_BASE || 'local'}`);

/* ------------------------------------------------------------------ Croatian and German versions */
{
  const I18N = require('./i18n');
  const LANGS = ['hr', 'de'];
  const MISSING_PAGE = new Map();
  const dir = path.join(ROOT, 'content/i18n');
  fs.mkdirSync(dir, { recursive: true });
  const fileOf = (p) => path.join(OUT, p === '/' ? 'index.html' : p.slice(1) + '/index.html');
  const pages = written.filter((p) => fs.existsSync(fileOf(p)));
  if (process.argv.includes('--extract')) {
    const count = new Map();
    for (const p of pages) for (const k of I18N.extract(fs.readFileSync(fileOf(p), 'utf8'))) { const e = count.get(k) || { n: 0, pages: new Set() }; e.n++; e.pages.add(p); count.set(k, e); }
    const out = [...count.entries()].map(([k, e]) => ({ k, n: e.n, p: [...e.pages].slice(0, 3) }));
    fs.writeFileSync(path.join(dir, 'source-en.json'), JSON.stringify(out, null, 1));
    console.log('Extracted ' + out.length + ' strings');
  }
  for (const lang of LANGS) {
    const f = path.join(dir, lang + '.json');
    const dict = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
    const missing = new Set();
    for (const p of pages) {
      const before = new Set(missing);
      const key = p.slice(1);
      let html = I18N.translate(fs.readFileSync(fileOf(p), 'utf8'), lang, dict, LEGAL_ALL[lang][key] ? new Set() : missing, p);
      if (LEGAL_ALL[lang][key]) {
        html = html.replace(/(<article class="prose[^"]*">)[\s\S]*?(<\/article>)/, (m, a, b) => a + legalBody(key, lang) + b)
          .replace(/<h1([^>]*)>[\s\S]*?<\/h1>/, (m, a) => `<h1${a}>${esc(LEGAL_ALL[lang][key].title)}</h1>`);
      }
      for (const k of missing) if (!before.has(k) && !MISSING_PAGE.has(k)) MISSING_PAGE.set(k, p);
      html = I18N.languageLinks(html, lang, p);
      write(path.join(OUT, I18N.localPath(lang, p).slice(1), 'index.html'), html);
    }
    fs.writeFileSync(path.join(dir, 'missing-' + lang + '.json'), JSON.stringify([...missing], null, 1));
    if (lang === 'hr') fs.writeFileSync(path.join(dir, 'missing-pages.json'), JSON.stringify(Object.fromEntries([...MISSING_PAGE]), null, 0));
    console.log(`${lang}: ${pages.length} pages, ${missing.size} strings still in English`);
  }
  for (const p of pages) fs.writeFileSync(fileOf(p), I18N.languageLinks(fs.readFileSync(fileOf(p), 'utf8'), 'en', p));
}
