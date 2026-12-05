// Browser test for the accommodation page (Change 20c). Run: PWEXE=<chrome> node tools/stays-test.js
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.join(__dirname, '../dist'), OUT = path.join(__dirname, '../shots'), FONTS = '/tmp/fontchk/node_modules/@fontsource';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = u.startsWith('/__f/') ? path.join(FONTS, u.slice(5)) : path.join(DIST, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(4181);
const fontCss = `@font-face{font-family:"Marcellus SC";src:url(http://localhost:4181/__f/marcellus-sc/files/marcellus-sc-latin-ext-400-normal.woff2)}@font-face{font-family:"Schibsted Grotesk";src:url(http://localhost:4181/__f/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2)}`;
const ph = (h) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="hsl(${h},18%,36%)"/></svg>`;
const R = []; const ok = (n, c, i = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (i ? ' | ' + i : ''));
const shown = (pg) => pg.evaluate(() => [...document.querySelectorAll('.sr-card')].filter((c) => !c.hidden).map((c) => c.dataset.id));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PWEXE });
  for (const [vp, w, h] of [['d', 1440, 900], ['m', 390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: vp === 'm' ? 2 : 1 });
    await ctx.route(/^https?:\/\/(?!localhost)/, (r) => { const url = r.request().url(); if (url.includes('fonts.googleapis')) return r.fulfill({ status: 200, contentType: 'text/css', body: fontCss }); if (r.request().resourceType() === 'image') return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: ph(url.includes('lokvar') ? 140 : url.includes('hvar-2') ? 205 : url.length * 7 % 360) }); return r.fulfill({ status: 200, body: '' }); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await pg.goto('http://localhost:4181/luxury-accommodation', { waitUntil: 'load' }); await pg.evaluate(() => { const c = document.querySelector('aside.cookie'); if (c) c.hidden = true; });
    // page state
    const L = await pg.evaluate(() => { const m = document.querySelector('main'); const art = m.querySelector('article.prose'); const pos = (e) => (e ? e.getBoundingClientRect().top + scrollY : -1); return { pics: art.querySelectorAll('img').length, bar: !!m.querySelector('.page-header form.sb'), resultsHidden: m.querySelector('#stay-results').hidden, h2: [...art.querySelectorAll('h2')].map((x) => x.textContent), facts: art.querySelectorAll('.ax-facts').length, keysTop: [...m.querySelectorAll('.sk')].map((k) => Math.round(pos(k))), keysLeft: [...m.querySelectorAll('.sk')].map((k) => Math.round(k.getBoundingClientRect().left)), oldForm: m.querySelectorAll('#ac-where').length }; });
    ok(`[${vp}] availability bar in the header`, L.bar && L.oldForm === 0);
    ok(`[${vp}] results hidden before search`, L.resultsHidden);
    ok(`[${vp}] exactly two pictures in the page text`, L.pics === 2, String(L.pics));
    ok(`[${vp}] original sections kept, no search heading in the text`, JSON.stringify(L.h2) === JSON.stringify(['Selection over volume', 'The two-base model', 'Named-tier hotels', 'Private villas']), L.h2.join(' / '));
    ok(`[${vp}] two fact strips`, L.facts === 2);
    ok(`[${vp}] keys vertical (one above the other)`, L.keysTop[1] > L.keysTop[0] + 200 && Math.abs(L.keysLeft[0] - L.keysLeft[1]) < 4, JSON.stringify(L));
    // crossfade: scroll to coast key
    const coast = await pg.$('.sk[data-key="coast"]'); await coast.scrollIntoViewIfNeeded(); await pg.waitForTimeout(1600);
    const cf = await pg.evaluate(() => ({ on: document.querySelector('.tb__img.is-on').dataset.base, cap: [...document.querySelectorAll('.tb__cap [data-cap]')].find((c) => !c.hidden).dataset.cap, active: document.querySelector('.sk.is-active').dataset.key, turned: document.querySelector('.sk[data-key="coast"] .sk__fob').getAttribute('aria-pressed') }));
    ok(`[${vp}] frame crossfades to the coast picture at the coast key`, cf.on === 'coast' && cf.cap === 'coast' && cf.active === 'coast', JSON.stringify(cf));
    ok(`[${vp}] coast key turns once in view`, cf.turned === 'true');
    if (vp === 'd') await pg.screenshot({ path: `${OUT}/c20c-twobase-${vp}.png` });
    const inland = await pg.$('.sk[data-key="inland"]'); await inland.scrollIntoViewIfNeeded(); await pg.waitForTimeout(1600);
    ok(`[${vp}] back to the inland picture at the inland key`, (await pg.evaluate(() => document.querySelector('.tb__img.is-on').dataset.base)) === 'inland');
    if (vp === 'm') await pg.screenshot({ path: `${OUT}/c20c-twobase-${vp}.png` });
    await pg.click('.sk[data-key="inland"] .sk__fob'); await pg.waitForTimeout(900);
    ok(`[${vp}] key turns on click`, (await pg.$eval('.sk[data-key="inland"] .sk__fob', (x) => x.getAttribute('aria-pressed'))) === 'false');
    // closing call -> bar
    await pg.click('[data-to-bar]'); await pg.waitForTimeout(900);
    ok(`[${vp}] closing "Check availability" returns to the bar`, (await pg.evaluate(() => scrollY)) < 50 && (await pg.evaluate(() => document.activeElement.id)) === 'sb-where');
    await pg.screenshot({ path: `${OUT}/c20c-page-${vp}.png` });
    // phone: bar is one button
    if (vp === 'm') { const vis = await pg.$eval('.sb__fields', (x) => getComputedStyle(x).display); ok('[m] phone bar opened by the closing call', vis !== 'none', vis); }
    else { ok('[d] bar fields visible on desktop', (await pg.$eval('.sb__open', (x) => getComputedStyle(x).display)) === 'none'); }
    // search with dates
    await pg.fill('#sb-in', '2027-06-12'); await pg.fill('#sb-out', '2027-06-19'); await pg.fill('#sb-guests', '4');
    await pg.click('.sb__go'); await pg.waitForTimeout(700);
    const S1 = await pg.evaluate(() => ({ mode: document.querySelector('main').classList.contains('is-results'), artHidden: getComputedStyle(document.querySelector('main article.prose')).display === 'none', h1Hidden: getComputedStyle(document.querySelector('main .page-header h1')).display === 'none', barVisible: getComputedStyle(document.querySelector('main form.sb')).display !== 'none', sum: document.querySelector('[data-sum]').textContent, url: location.search, focus: document.activeElement.id, top: Math.round(document.querySelector('#stay-results').getBoundingClientRect().top), opener: document.querySelector('.sb__open').textContent }));
    ok(`[${vp}] results view replaces the page text`, S1.mode && S1.artHidden && S1.h1Hidden && S1.barVisible, JSON.stringify(S1));
    ok(`[${vp}] results start near the top`, S1.top < (vp === 'd' ? 420 : 300), String(S1.top));
    ok(`[${vp}] summary sentence`, /12 June to 19 June, 4 guests$/.test(S1.sum), S1.sum);
    ok(`[${vp}] search kept in the address`, /in=2027-06-12/.test(S1.url) && /guests=4/.test(S1.url), S1.url);
    ok(`[${vp}] focus moves to the results heading`, S1.focus === 'sr-sum');
    ok(`[${vp}] curated default: villas and houses with a pool`, JSON.stringify(await shown(pg)) === JSON.stringify(['s1', 's2', 's3', 's5', 's7', 's8', 's9']));
    const price = await pg.$eval('.sr-card:not([hidden]) .sr-card__price', (x) => x.textContent);
    ok(`[${vp}] price a night and total for 7 nights`, /€640 a night\s+€4,480 for 7 nights/.test(price), price);
    await pg.click('[data-chip="pets"]'); await pg.waitForTimeout(150);
    ok(`[${vp}] amenity chip (pets)`, JSON.stringify(await shown(pg)) === JSON.stringify(['s2', 's5', 's8']), (await shown(pg)).join(','));
    await pg.click('[data-chip="pets"]'); await pg.click('[data-chip="vh"]'); await pg.waitForTimeout(150);
    ok(`[${vp}] villas-and-houses chip off adds apartments with a pool`, (await shown(pg)).includes('s10'));
    await pg.click('[data-chip="vh"]');
    await pg.click('.sr-card[data-id="s3"] .sr-card__btn'); await pg.waitForTimeout(400);
    const P = await pg.evaluate(() => { const pn = document.getElementById('sr-panel'); const f = pn.querySelector('.sr-facts:not([hidden])'); return { hidden: pn.hidden, name: f && f.querySelector('.sr-p__name').textContent, basis: f && f.querySelector('[data-basis]').textContent, has: f && f.querySelectorAll('dd')[5].textContent, href: pn.querySelector('[data-hold]').href, pin: document.querySelector('[data-pin="s3"]').classList.contains('is-on'), parent: pn.parentElement.className, color: getComputedStyle(pn.querySelector('[data-hold]')).color }; });
    ok(`[${vp}] stay panel with facts`, !P.hidden && P.name === 'Villa on the Makarska riviera' && /€780 a night for the property, €5,460 for 7 nights/.test(P.basis), P.basis);
    ok(`[${vp}] panel lists amenities`, /Pool/.test(P.has), P.has);
    ok(`[${vp}] hold link carries the stay`, /source=stay/.test(P.href) && /Makarska/.test(P.href));
    ok(`[${vp}] hold button text is dark on gold`, P.color === 'rgb(20, 20, 20)', P.color);
    ok(`[${vp}] pin lit`, P.pin);
    // Change 20d: gallery + layout of the open stay
    const G = async () => pg.evaluate(() => { const f = document.querySelector('#sr-panel .sr-facts:not([hidden])'); return { i: f.querySelector('[data-i]').textContent, n: f.querySelectorAll('.sg__slide').length }; });
    const g0 = await G(); ok(`[${vp}] gallery shows photo 1 of 6`, g0.i === '1' && g0.n === 6, JSON.stringify(g0));
    if (vp === 'd') {
      const D = await pg.evaluate(() => ({ map: getComputedStyle(document.querySelector('.sr-mapwrap')).display, inSide: document.getElementById('sr-panel').parentElement.classList.contains('sr-side'), top: Math.round(document.getElementById('sr-panel').getBoundingClientRect().top) }));
      ok('[d] open stay replaces the map in the right column, in view where the map was', D.map === 'none' && D.inSide && D.top < 500, JSON.stringify(D));
      await pg.click('#sr-panel .sr-facts:not([hidden]) .sg__next'); await pg.waitForTimeout(700);
      ok('[d] next arrow moves to photo 2', (await G()).i === '2');
      await pg.click('#sr-panel .sr-facts:not([hidden]) .sg__thumb[data-to="3"]'); await pg.waitForTimeout(700);
      ok('[d] thumbnail jumps to photo 4', (await G()).i === '4');
      await pg.focus('#sr-panel .sr-facts:not([hidden]) .sg__track'); await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(700);
      ok('[d] arrow key moves to photo 5', (await G()).i === '5');
    } else {
      const M = await pg.evaluate(() => { const pn = document.getElementById('sr-panel'); const r = pn.getBoundingClientRect(); const a = pn.querySelector('.sr-p__actions').getBoundingClientRect(); return { pos: getComputedStyle(pn).position, cover: r.top === 0 && Math.round(r.height) >= innerHeight - 1, holdBottom: Math.round(innerHeight - a.bottom), lock: document.documentElement.classList.contains('sr-sheet-open'), sw: getComputedStyle(document.querySelector('.sr-switch')).display }; });
      ok('[m] stay opens as a full-screen sheet with the hold button fixed at the bottom', M.pos === 'fixed' && M.cover && M.holdBottom <= 1 && M.lock && M.sw === 'none', JSON.stringify(M));
      await pg.evaluate(() => { const t = document.querySelector('#sr-panel .sr-facts:not([hidden]) .sg__track'); t.scrollTo({ left: t.clientWidth, behavior: 'auto' }); }); await pg.waitForTimeout(400);
      ok('[m] swiping the gallery moves to photo 2', (await G()).i === '2');
      await pg.goBack(); await pg.waitForTimeout(500);
      const B = await pg.evaluate(() => ({ hidden: document.getElementById('sr-panel').hidden, results: document.querySelector('main').classList.contains('is-results') }));
      ok('[m] phone Back closes the sheet and stays in the results', B.hidden && B.results, JSON.stringify(B));
      await pg.click('.sr-card[data-id="s3"] .sr-card__btn'); await pg.waitForTimeout(400);
    }
    await pg.screenshot({ path: `${OUT}/c20d-results-${vp}.png` });
    
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
    ok(`[${vp}] Escape closes the panel`, await pg.$eval('#sr-panel', (x) => x.hidden));
    if (vp === 'd') {
      await pg.click('.sr-card[data-id="s1"] .sr-card__btn'); await pg.waitForTimeout(300);
      await pg.click('#sr-panel [data-back]'); await pg.waitForTimeout(300);
      ok('[d] "Back to the map" brings the map back', (await pg.evaluate(() => getComputedStyle(document.querySelector('.sr-mapwrap')).display)) !== 'none' && (await pg.$eval('#sr-panel', (x) => x.hidden)));
      await pg.evaluate(() => document.querySelector('[data-pin="s7"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await pg.waitForTimeout(300);
      ok('[d] clicking a pin opens that stay', (await pg.evaluate(() => document.querySelector('#sr-panel .sr-facts:not([hidden])').dataset.for)) === 's7');
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
    } else {
      const sw0 = await pg.evaluate(() => { const b = document.querySelector('.sr-switch'); const r = b.getBoundingClientRect(); return { pos: getComputedStyle(b).position, vis: r.bottom <= innerHeight && r.top > innerHeight - 120, label: b.textContent.trim() }; });
      ok('[m] floating Map switch visible at the bottom', sw0.pos === 'fixed' && sw0.vis && /Map/.test(sw0.label), JSON.stringify(sw0));
      const ckT = await pg.evaluate(async () => { const c = document.querySelector('aside.cookie'); c.hidden = false; await new Promise((r) => setTimeout(r, 120)); const s = document.querySelector('.sr-switch').getBoundingClientRect(), k = c.getBoundingClientRect(); const res = s.bottom <= k.top + 1; c.hidden = true; await new Promise((r) => setTimeout(r, 120)); return res; });
      ok('[m] switch sits above the cookie banner while it is open', ckT);
      await pg.evaluate(() => window.scrollTo(0, 2000)); await pg.waitForTimeout(200);
      ok('[m] switch still visible after scrolling the list', await pg.evaluate(() => { const r = document.querySelector('.sr-switch').getBoundingClientRect(); return r.bottom <= innerHeight && r.top > 0; }));
      await pg.click('.sr-switch'); await pg.waitForTimeout(400);
      const MV = await pg.evaluate(() => ({ list: getComputedStyle(document.querySelector('.sr-list')).display, map: getComputedStyle(document.querySelector('.sr-mapwrap')).display, strip: [...document.querySelectorAll('.sr-sc')].filter((x) => !x.hidden).length, mapH: Math.round(document.querySelector('.sr-map').getBoundingClientRect().height), label: document.querySelector('.sr-switch').textContent.trim() }));
      ok('[m] map view: list hidden, map large, strip with the 7 stays, switch says List', MV.list === 'none' && MV.map !== 'none' && MV.strip === 7 && MV.mapH > 300 && /List/.test(MV.label), JSON.stringify(MV));
      await pg.screenshot({ path: `${OUT}/c20d-mapview-m.png` });
      await pg.evaluate(() => { const s = document.querySelector('.sr-strip'); const c = document.querySelector('[data-sc="s3"]'); s.scrollTo({ left: c.offsetLeft - (s.clientWidth - c.offsetWidth) / 2, behavior: 'auto' }); }); await pg.waitForTimeout(500);
      ok('[m] swiping the strip lights that stay on the map', await pg.evaluate(() => document.querySelector('[data-pin="s3"]').classList.contains('is-on')));
      await pg.evaluate(() => document.querySelector('[data-pin="s8"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await pg.waitForTimeout(800);
      const PS = await pg.evaluate(() => { const s = document.querySelector('.sr-strip').getBoundingClientRect(); const c = document.querySelector('[data-sc="s8"]').getBoundingClientRect(); return { centred: Math.abs((c.left + c.width / 2) - (s.left + s.width / 2)) < 30, on: document.querySelector('[data-sc="s8"]').classList.contains('is-on') }; });
      ok('[m] tapping a pin brings its card into the strip', PS.centred && PS.on, JSON.stringify(PS));
      await pg.click('[data-sc="s8"]'); await pg.waitForTimeout(400);
      ok('[m] tapping a strip card opens the stay sheet', (await pg.evaluate(() => document.querySelector('#sr-panel .sr-facts:not([hidden])').dataset.for)) === 's8');
      await pg.screenshot({ path: `${OUT}/c20d-sheet-m.png` });
      await pg.click('#sr-panel [data-close]'); await pg.waitForTimeout(500);
      ok('[m] close button closes the sheet, back on the map view', (await pg.$eval('#sr-panel', (x) => x.hidden)) && (await pg.evaluate(() => document.querySelector('.sr-grid').classList.contains('is-map'))));
      await pg.click('.sr-switch'); await pg.waitForTimeout(300);
    }
    // browser Back returns to the page, Forward to results
    await pg.goBack(); await pg.waitForTimeout(500);
    ok(`[${vp}] browser Back returns to the page`, !(await pg.evaluate(() => document.querySelector('main').classList.contains('is-results'))) && (await pg.$eval('#stay-results', (x) => x.hidden)));
    await pg.goForward(); await pg.waitForTimeout(500);
    ok(`[${vp}] Forward reopens the results`, await pg.evaluate(() => document.querySelector('main').classList.contains('is-results')));
    await pg.click('[data-backpage]'); await pg.waitForTimeout(400);
    ok(`[${vp}] "Back to Adrion's stays" returns to the page`, !(await pg.evaluate(() => document.querySelector('main').classList.contains('is-results'))) && (await pg.evaluate(() => location.search)) === '');
    // shared link opens straight into results
    await pg.goto('http://localhost:4181/luxury-accommodation?where=region%3AHR_001&guests=2', { waitUntil: 'load' }); await pg.waitForTimeout(400);
    const SH = await pg.evaluate(() => ({ mode: document.querySelector('main').classList.contains('is-results'), sum: document.querySelector('[data-sum]').textContent, price: document.querySelector('.sr-card:not([hidden]) .sr-card__price').textContent }));
    ok(`[${vp}] shared link opens the results (Istria, no dates)`, SH.mode && /any dates, 2 guests/.test(SH.sum) && JSON.stringify(await shown(pg)) === '["s5"]', JSON.stringify(SH));
    ok(`[${vp}] without dates: no prices, a prompt instead`, /Add dates to see prices/.test(SH.price), SH.price);
    // dates check
    await pg.click('[data-backpage]'); if (vp === 'm') await pg.click('.sb__open');
    await pg.fill('#sb-in', '2027-06-12'); await pg.fill('#sb-out', '2027-06-10');
    ok(`[${vp}] departure before arrival rejected`, !(await pg.$eval('#sb-out', (x) => x.checkValidity())));
    ok(`[${vp}] no JS errors`, errs.length === 0, errs.join(' / '));
    await ctx.close();
  }
  // Croatian + reduced motion
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ status: 200, body: '' }));
  const pg = await ctx.newPage(); await pg.goto('http://localhost:4181/hr/luxury-accommodation');
  await (await pg.$('.sk[data-key="coast"]')).scrollIntoViewIfNeeded(); await pg.waitForTimeout(900);
  const rm = await pg.evaluate(() => ({ pressed: [...document.querySelectorAll('.sk__fob')].map((x) => x.getAttribute('aria-pressed')), on: document.querySelector('.tb__img.is-on').dataset.base, tr: getComputedStyle(document.querySelector('.tb__img')).transitionDuration }));
  ok('[reduced motion] keys do not turn by themselves; picture still switches without animation', rm.pressed.every((x) => x === 'false') && rm.on === 'coast' && rm.tr === '0s', JSON.stringify(rm));
  await pg.goto('http://localhost:4181/hr/luxury-accommodation?in=2027-06-12&out=2027-06-19&guests=3'); await pg.waitForTimeout(400);
  const hr = await pg.evaluate(() => ({ sum: document.querySelector('[data-sum]').textContent, price: document.querySelector('.sr-card:not([hidden]) .sr-card__price').textContent, back: document.querySelector('[data-backpage]').textContent, chip: document.querySelector('[data-chip="vh"]').textContent }));
  ok('[hr] Croatian results view', /3 gosta$/.test(hr.sum) && /po noćenju/.test(hr.price) && /Natrag/.test(hr.back) && hr.chip === 'Vile i kuće', JSON.stringify(hr));
  console.log(R.join('\n')); console.log(`${R.filter((x) => x.startsWith('PASS')).length}/${R.length} passed`);
  await b.close(); srv.close(); process.exit(R.some((x) => x.startsWith('FAIL')) ? 1 : 0);
})();
