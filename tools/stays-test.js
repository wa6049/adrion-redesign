// Browser test for the accommodation page (Changes 20c to 21). Run: PWEXE=<chrome> node tools/stays-test.js
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.join(__dirname, '../dist'), OUT = path.join(__dirname, '../shots'), FONTS = '/tmp/fontchk/node_modules/@fontsource';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = u.startsWith('/__f/') ? path.join(FONTS, u.slice(5)) : path.join(DIST, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(4181);
const fontCss = `@font-face{font-family:"Marcellus SC";src:url(http://localhost:4181/__f/marcellus-sc/files/marcellus-sc-latin-ext-400-normal.woff2)}@font-face{font-family:"Schibsted Grotesk";src:url(http://localhost:4181/__f/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2)}`;
const ph = (h) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="hsl(${h},18%,36%)"/></svg>`;
const R = []; const ok = (n, c, i = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (i ? ' | ' + i : ''));
const STAYS = require('../content/stays-sample.json');
const capOf = (st) => Math.max(...st.search.units.map((u) => u.maxPersons));
const kindOf = (st) => (st.search.typeId === 'VILLA' ? 'villa' : st.search.units[0].typeId.toLowerCase());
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
    ok(`[${vp}] closing "Check availability" returns to the bar`, (await pg.evaluate(() => scrollY)) < 50 && (await pg.evaluate(() => document.activeElement.id)) === 'sb-where-in');
    await pg.screenshot({ path: `${OUT}/c20c-page-${vp}.png` });
    // phone: bar is one button
    if (vp === 'm') { const vis = await pg.$eval('.sb__fields', (x) => getComputedStyle(x).display); ok('[m] phone bar opened by the closing call', vis !== 'none', vis); }
    else { ok('[d] bar fields visible on desktop', (await pg.$eval('.sb__open', (x) => getComputedStyle(x).display)) === 'none'); }
    // ---------- Change 21: search with dates ----------
    await pg.fill('#sb-in', '2027-06-12'); await pg.fill('#sb-out', '2027-06-19'); await pg.fill('#sb-guests', '4');
    await pg.click('.sb__go'); await pg.waitForTimeout(800);
    const S1 = await pg.evaluate(() => ({ mode: document.querySelector('main').classList.contains('is-results'), artHidden: getComputedStyle(document.querySelector('main article.prose')).display === 'none', barVisible: getComputedStyle(document.querySelector('main form.sb')).display !== 'none', sum: document.querySelector('[data-sum]').textContent, url: location.search, focus: document.activeElement.id, top: Math.round(document.querySelector('#stay-results').getBoundingClientRect().top), count: document.querySelector('[data-count]').textContent }));
    ok(`[${vp}] results view replaces the page text`, S1.mode && S1.artHidden && S1.barVisible, JSON.stringify(S1));
    ok(`[${vp}] results start near the top`, S1.top < (vp === 'd' ? 420 : 300), String(S1.top));
    ok(`[${vp}] summary sentence`, /^Anywhere in Croatia, 12 June to 19 June, 4 guests$/.test(S1.sum), S1.sum);
    ok(`[${vp}] search kept in the address`, /in=2027-06-12/.test(S1.url) && /guests=4/.test(S1.url), S1.url);
    ok(`[${vp}] focus moves to the results heading`, S1.focus === 'sr-sum');
    const fit4 = STAYS.filter((st) => capOf(st) >= 4);
    ok(`[${vp}] party size filters on the units' max persons (${fit4.length} of ${STAYS.length} sleep 4)`, S1.count.startsWith(`${fit4.length} stays fit your search. Showing 24 of ${fit4.length}.`), S1.count);
    ok(`[${vp}] first page is 24 stays`, (await shown(pg)).length === 24);
    // cards: only what the search returns
    const C = await pg.evaluate(() => [...document.querySelectorAll('.sr-card:not([hidden])')].map((c) => ({ id: c.dataset.id, text: c.textContent.replace(/\s+/g, ' ').trim(), old: c.querySelector('[data-po]').textContent, pn: c.querySelector('[data-pn]').textContent })));
    const st0 = STAYS.find((st) => st.search.id === C[0].id);
    const exp0 = Math.min(...st0.search.units.map((u) => u.night)) * 7;
    ok(`[${vp}] card shows name, place, type, sleeps, total for 7 nights`, C[0].text.includes(st0.search.name) && C[0].text.includes(st0.search.location.destination) && C[0].text.includes(`Sleeps ${capOf(st0)}`) && C[0].text.includes(`€${exp0.toLocaleString('en-GB')}`) && /for 7 nights/.test(C[0].text), C[0].text);
    ok(`[${vp}] no invented details on the cards (no amenities, meals, outdoors)`, C.every((c) => !/pool|breakfast|self-catering|sea view|air-con/i.test(c.text)), C.map((c) => c.text).find((t) => /pool|breakfast/i.test(t)) || '');
    const disc = C.find((c) => c.old);
    ok(`[${vp}] a discounted stay shows the old total struck through`, !!disc && STAYS.find((st) => st.search.id === disc.id).search.discount > 0, disc ? disc.text : 'none');
    const multi = C.find((c) => STAYS.find((st) => st.search.id === c.id).search.units.length > 1);
    ok(`[${vp}] a stay with several units is priced "from"`, !!multi && /^from €/.test(multi.pn) && /Units \d/.test(multi.text), multi ? multi.text : 'none');
    // paging, as the partner pages its results
    const moreT = await pg.$eval('[data-more]', (x) => x.textContent);
    ok(`[${vp}] "Show more" offers the rest`, moreT === `Show ${fit4.length - 24} more`, moreT);
    await pg.click('[data-more]'); await pg.waitForTimeout(300);
    ok(`[${vp}] "Show more" loads them and hides itself`, (await shown(pg)).length === fit4.length && (await pg.$eval('[data-more]', (x) => x.hidden)));

    // ---------- the map ----------
    if (vp === 'd') {
      const MK = () => pg.evaluate(() => { const b = document.querySelector('[data-map]').getBoundingClientRect(); return [...document.querySelectorAll('.mp__marks > button')].map((x) => { const r = x.getBoundingClientRect(); return { c: x.classList.contains('mp__c'), n: x.classList.contains('mp__c') ? +x.textContent : 1, t: x.textContent, inView: r.left >= b.left - 2 && r.right <= b.right + 2 && r.top >= b.top - 2 && r.bottom <= b.bottom + 2, aria: x.getAttribute('aria-label') }; }); });
      const m0 = await MK();
      const total = m0.reduce((a, x) => a + x.n, 0);
      ok('[d] map: clusters plus single pins add up to every loaded stay', total === fit4.length && m0.some((x) => x.c) && m0.every((x) => x.inView), `${total} in ${m0.length} markers ${JSON.stringify(m0.filter((x) => !x.inView))}`);
      const pill = m0.find((x) => !x.c);
      ok('[d] single stays show their total price as a pill', !!pill && /^€[\d,]+$/.test(pill.t) && /, €/.test(pill.aria), pill ? `${pill.t} / ${pill.aria}` : 'none');
      ok('[d] clusters are labelled for screen readers', m0.filter((x) => x.c).every((x) => /^\d+ stays here$/.test(x.aria)));
      const vb0 = await pg.$eval('.mp__svg', (x) => +x.getAttribute('viewBox').split(' ')[2]);
      await pg.click('[data-z="in"]'); await pg.waitForTimeout(600);
      const vb1 = await pg.$eval('.mp__svg', (x) => +x.getAttribute('viewBox').split(' ')[2]);
      ok('[d] zoom-in button zooms the map (x2)', Math.abs(vb0 / vb1 - 2) < 0.05, `${vb0} -> ${vb1}`);
      await pg.click('[data-z="fit"]'); await pg.waitForTimeout(600);
      // click the biggest cluster until it splits or lists
      const bigBefore = Math.max(...(await MK()).filter((x) => x.c).map((x) => x.n));
      await pg.evaluate(() => { const cs = [...document.querySelectorAll('.mp__c')].sort((a, b) => +b.textContent - +a.textContent); cs[0].click(); }); await pg.waitForTimeout(700);
      const after = await MK(); const pop = await pg.$eval('.mp__pop', (x) => !x.hidden);
      ok('[d] clicking a cluster zooms in and splits it (or lists stays too close to split)', pop || Math.max(0, ...after.filter((x) => x.c).map((x) => x.n)) < bigBefore, `biggest ${bigBefore} -> ${Math.max(0, ...after.filter((x) => x.c).map((x) => x.n))}, pop ${pop}`);
      // the Hvar town stays sit too close to split: they open as a list
      await pg.evaluate(() => { const b = [...document.querySelectorAll('.mp__c')]; });
      // wheel zoom where the pointer is
      await pg.click('[data-z="fit"]'); await pg.waitForTimeout(600);
      const box = await pg.$eval('[data-map]', (x) => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await pg.mouse.move(box.x, box.y); await pg.mouse.wheel(0, -400); await pg.waitForTimeout(300);
      const vb2 = await pg.$eval('.mp__svg', (x) => +x.getAttribute('viewBox').split(' ')[2]);
      ok('[d] mouse wheel zooms the map', vb2 < vb0 * 0.8, `${vb0} -> ${vb2}`);
      // drag to pan
      const v3 = await pg.$eval('.mp__svg', (x) => x.getAttribute('viewBox').split(' ').map(Number));
      await pg.mouse.move(box.x - 100, box.y + 120); await pg.mouse.down(); await pg.mouse.move(box.x - 40, box.y + 160, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(200);
      const v4 = await pg.$eval('.mp__svg', (x) => x.getAttribute('viewBox').split(' ').map(Number));
      ok('[d] dragging pans the map', v4[0] < v3[0] && v4[1] < v3[1], `${v3.slice(0, 2)} -> ${v4.slice(0, 2)}`);
      await pg.click('[data-z="fit"]'); await pg.waitForTimeout(600);
      // hovering a card lights its marker (a pin, or the cluster it is in)
      const hid = C[3].id;
      await pg.hover(`.sr-card[data-id="${hid}"]`); await pg.waitForTimeout(150);
      ok('[d] hovering a card lights its pin or its cluster', (await pg.$$eval('.mp__marks > button.is-on', (x) => x.length)) === 1);
      await pg.screenshot({ path: `${OUT}/c21-results-${vp}.png` });
      // a pin opens its stay
      const pid = await pg.evaluate(() => { const p = document.querySelector('.mp__p'); p.click(); return document.querySelector('#sr-panel .sr-facts:not([hidden])') && document.querySelector('#sr-panel .sr-facts:not([hidden])').dataset.for; });
      ok('[d] clicking a price pin opens that stay', !!pid);
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
      // too close to split: list them
      await pg.evaluate(() => { history.replaceState(null, '', location.pathname + '?where=island%3AHR_00009&in=2027-06-12&out=2027-06-19&guests=2'); dispatchEvent(new PopStateEvent('popstate', { state: { stays: 1 } })); }); await pg.waitForTimeout(700);
      for (let i = 0; i < 6; i++) { const c = await pg.$('.mp__c'); if (!c || (await pg.$eval('.mp__pop', (x) => !x.hidden))) break; await c.click(); await pg.waitForTimeout(500); }
      const PL = await pg.evaluate(() => ({ pop: !document.querySelector('.mp__pop').hidden, items: [...document.querySelectorAll('.mp__pop-b')].map((b) => b.textContent), h: document.querySelector('.mp__pop-h').textContent }));
      ok('[d] stays too close to split open as a short list', PL.pop && PL.items.length >= 2 && /stays here/.test(PL.h), JSON.stringify(PL));
      if (PL.pop) { await pg.screenshot({ path: `${OUT}/c21-cluster-list-${vp}.png` }); await pg.click('.mp__pop-b'); await pg.waitForTimeout(300); ok('[d] picking from the list opens the stay', !(await pg.$eval('#sr-panel', (x) => x.hidden))); await pg.keyboard.press('Escape'); }
      await pg.evaluate(() => { history.replaceState(null, '', location.pathname + '?in=2027-06-12&out=2027-06-19&guests=4'); dispatchEvent(new PopStateEvent('popstate', { state: { stays: 1 } })); }); await pg.waitForTimeout(500);
    }

    // ---------- type chips and the filters drawer ----------
    await pg.click('[data-chip="villa"]'); await pg.waitForTimeout(200);
    const villas = fit4.filter((st) => kindOf(st) === 'villa').map((st) => st.search.id);
    const sv = await shown(pg);
    ok(`[${vp}] "Villas" chip: only villas (filterObjectType VILLA)`, sv.length === Math.min(24, villas.length) && sv.every((id) => villas.includes(id)) && /type=villa/.test(await pg.evaluate(() => location.search)), `${sv.length}/${villas.length}`);
    await pg.click('[data-chip="villa"]'); await pg.waitForTimeout(150);
    await pg.click('[data-fd-open]'); await pg.waitForTimeout(400);
    const FD = await pg.evaluate(() => { const d = document.getElementById('sr-filters'); const r = d.querySelector('.fd__in').getBoundingClientRect(); return { open: !d.hidden, modal: d.getAttribute('aria-modal'), focusIn: d.contains(document.activeElement), w: Math.round(r.width), bottom: Math.round(innerHeight - r.bottom), parent: d.parentElement.tagName }; });
    ok(`[${vp}] Filters opens a ${vp === 'd' ? 'side' : 'bottom'} sheet with focus inside`, FD.open && FD.modal === 'true' && FD.focusIn && FD.parent === 'BODY' && FD.bottom <= 1, JSON.stringify(FD));
    await pg.click('#sr-filters [data-f="boatMooring"]'); await pg.waitForTimeout(100);
    const moor = fit4.filter((st) => st.filter.boatMooring).map((st) => st.search.id);
    const goT = await pg.$eval('[data-fd-go]', (x) => x.textContent);
    ok(`[${vp}] the drawer counts before you apply ("${goT}")`, goT === (moor.length === 1 ? 'Show 1 stay' : `Show ${moor.length} stays`));
    ok(`[${vp}] nothing changes behind the drawer until you apply`, (await shown(pg)).length === 24);
    if (vp === 'd') await pg.screenshot({ path: `${OUT}/c21-filters-${vp}.png` });
    await pg.click('[data-fd-go]'); await pg.waitForTimeout(300);
    const sm = await shown(pg);
    ok(`[${vp}] "Boat mooring" applied (filterBoatMooring)`, sm.length === moor.length && sm.every((id) => moor.includes(id)), `${sm.length}/${moor.length}`);
    ok(`[${vp}] Filters button shows 1 filter on, and the address keeps it`, (await pg.$eval('.sr-fbtn__n', (x) => !x.hidden && x.textContent)) === '1' && /f=boatMooring/.test(await pg.evaluate(() => location.search)));
    await pg.click('[data-fd-open]'); await pg.waitForTimeout(300);
    await pg.click('#sr-filters [data-f="heating"]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
    ok(`[${vp}] Escape closes the drawer without applying`, (await pg.$eval('#sr-filters', (x) => x.hidden)) && (await shown(pg)).length === moor.length && (await pg.evaluate(() => document.activeElement.matches('[data-fd-open]'))));
    await pg.click('[data-fd-open]'); await pg.waitForTimeout(300);
    await pg.click('#sr-filters [data-fd-clear]'); await pg.click('#sr-filters input[name="fd-rooms"][value="4"]'); await pg.click('#sr-filters input[name="fd-beach"][value="300"]'); await pg.click('[data-fd-go]'); await pg.waitForTimeout(300);
    const rb = fit4.filter((st) => st.filter.roomNumbers >= 4 && st.filter.beachDistance <= 300).map((st) => st.search.id);
    const srb = await shown(pg);
    ok(`[${vp}] bedrooms 4+ and beach within 300 m (filterRoomNumbers, filterBeachDistance)`, srb.length === rb.length && srb.every((id) => rb.includes(id)) && /rooms=4/.test(await pg.evaluate(() => location.search)), `${srb.length}/${rb.length}`);
    await pg.click('[data-fd-open]'); await pg.waitForTimeout(300); await pg.click('#sr-filters [data-fd-clear]'); await pg.click('[data-fd-go]'); await pg.waitForTimeout(300);

    // ---------- the stay panel: what the partner listing gives ----------
    const pickId = STAYS.find((st) => capOf(st) >= 4 && st.search.units.length > 1 && st.listing.services.some((x) => x.type === 'OAS')) || STAYS.find((st) => capOf(st) >= 4 && st.search.units.length > 1);
    const ps = await shown(pg);
    if (!ps.includes(pickId.search.id)) { await pg.click('[data-more]').catch(() => {}); await pg.waitForTimeout(200); }
    await pg.click(`.sr-card[data-id="${pickId.search.id}"] .sr-card__btn`); await pg.waitForTimeout(400);
    const P = await pg.evaluate(() => { const pn = document.getElementById('sr-panel'); const f = pn.querySelector('.sr-facts:not([hidden])'); const txt = (s) => [...f.querySelectorAll(s)].map((x) => x.textContent.replace(/\s+/g, ' ').trim()); return { hidden: pn.hidden, name: f.querySelector('.sr-p__name').textContent, basis: f.querySelector('[data-basis]').textContent, desc: f.querySelector('.sr-p__desc').textContent, has: txt('.sr-p__has li'), heads: txt('.sr-p__h'), cancel: txt('.sr-p__cancel li'), units: txt('.sr-p__units li'), href: pn.querySelector('[data-hold]').href, color: getComputedStyle(pn.querySelector('[data-hold]')).color, lit: document.querySelector(`.sr-card[data-id="${f.dataset.for}"]`).classList.contains('is-on') }; });
    const yes = pickId.listing.attributeGroups.filter((g) => ['UNIT_EQUIPMENT', 'OBJECT_OUTSIDE'].includes(g.id)).flatMap((g) => g.attributes).filter((a) => a.answer === 'Yes').map((a) => a.question);
    ok(`[${vp}] stay panel: name, description and the "from" price for the right unit`, !P.hidden && P.name === pickId.search.name && P.desc === pickId.listing.detailDescription && /^From €[\d,]+ for 7 nights, for the unit that fits your party$/.test(P.basis), P.basis);
    ok(`[${vp}] panel sections follow the partner listing`, ['Units in this property', 'Beds', 'What it has', 'Distances', 'House rules', 'Paid on top', 'Cancellation'].every((h) => P.heads.includes(h)), P.heads.join(' / '));
    ok(`[${vp}] "What it has" lists only what the listing says yes to`, JSON.stringify(P.has) === JSON.stringify(yes), P.has.join(', '));
    ok(`[${vp}] cancellation terms, one line per policy period`, P.cancel.length === pickId.listing.reservationCancellationPolicy.policyPeriods.length && /^Free cancellation until \d+ nights before arrival$/.test(P.cancel[0]), P.cancel.join(' | '));
    ok(`[${vp}] each unit with its own price for the dates`, P.units.length === pickId.search.units.length && P.units.every((u) => /Sleeps \d+ €[\d,]+$/.test(u)), P.units.join(' | '));
    ok(`[${vp}] hold link carries the stay; button dark on gold`, /source=stay/.test(P.href) && P.href.includes(encodeURIComponent(pickId.search.name).replace(/%20/g, '+')) && P.color === 'rgb(20, 20, 20)', P.href);
    const G = async () => pg.evaluate(() => { const f = document.querySelector('#sr-panel .sr-facts:not([hidden])'); return { i: f.querySelector('[data-i]').textContent, n: f.querySelectorAll('.sg__slide').length }; });
    const g0 = await G(); ok(`[${vp}] gallery: outside photos first, then inside`, g0.i === '1' && g0.n >= 3, JSON.stringify(g0));
    if (vp === 'd') {
      const D = await pg.evaluate(() => ({ map: getComputedStyle(document.querySelector('.sr-mapwrap')).display, inSide: document.getElementById('sr-panel').parentElement.classList.contains('sr-side'), top: Math.round(document.getElementById('sr-panel').getBoundingClientRect().top) }));
      ok('[d] open stay replaces the map in the right column', D.map === 'none' && D.inSide && D.top < 500, JSON.stringify(D));
      await pg.click('#sr-panel .sr-facts:not([hidden]) .sg__next'); await pg.waitForTimeout(700);
      ok('[d] next arrow moves to photo 2', (await G()).i === '2');
      await pg.click('#sr-panel .sr-facts:not([hidden]) .sg__thumb[data-to="2"]'); await pg.waitForTimeout(700);
      ok('[d] thumbnail jumps to photo 3', (await G()).i === '3');
      await pg.screenshot({ path: `${OUT}/c21-stay-${vp}.png` });
      await pg.click('#sr-panel [data-back]'); await pg.waitForTimeout(400);
      ok('[d] "Back to the map" brings the map back, markers redrawn', (await pg.evaluate(() => getComputedStyle(document.querySelector('.sr-mapwrap')).display)) !== 'none' && (await pg.$$eval('.mp__marks > button', (x) => x.length)) > 0);
    } else {
      const M = await pg.evaluate(() => { const pn = document.getElementById('sr-panel'); const r = pn.getBoundingClientRect(); const a = pn.querySelector('.sr-p__actions').getBoundingClientRect(); return { pos: getComputedStyle(pn).position, cover: r.top === 0 && Math.round(r.height) >= innerHeight - 1, holdBottom: Math.round(innerHeight - a.bottom), lock: document.documentElement.classList.contains('sr-sheet-open') }; });
      ok('[m] stay opens as a full-screen sheet, hold button fixed at the bottom', M.pos === 'fixed' && M.cover && M.holdBottom <= 1 && M.lock, JSON.stringify(M));
      await pg.screenshot({ path: `${OUT}/c21-sheet-${vp}.png` });
      await pg.evaluate(() => { document.getElementById('sr-panel').scrollTop = 900; }); await pg.waitForTimeout(200);
      await pg.screenshot({ path: `${OUT}/c21-sheet-lower-${vp}.png` });
      await pg.goBack(); await pg.waitForTimeout(500);
      ok('[m] phone Back closes the sheet and stays in the results', await pg.evaluate(() => document.getElementById('sr-panel').hidden && document.querySelector('main').classList.contains('is-results')));
      // map view
      await pg.click('.sr-switch'); await pg.waitForTimeout(700);
      const MV = await pg.evaluate(() => ({ list: getComputedStyle(document.querySelector('.sr-list')).display, strip: [...document.querySelectorAll('.sr-sc')].filter((x) => !x.hidden).length, mapH: Math.round(document.querySelector('[data-map]').getBoundingClientRect().height), marks: document.querySelectorAll('.mp__marks > button').length, label: document.querySelector('.sr-switch').textContent.trim() }));
      ok('[m] map view: list hidden, tall map with markers, strip with the loaded stays', MV.list === 'none' && MV.mapH > 400 && MV.marks > 0 && MV.strip === 24 && /List/.test(MV.label), JSON.stringify(MV));
      await pg.screenshot({ path: `${OUT}/c21-mapview-${vp}.png` });
      const sid = await pg.evaluate(() => [...document.querySelectorAll('.sr-sc')].filter((x) => !x.hidden)[5].dataset.sc);
      await pg.evaluate((id) => { const s = document.querySelector('.sr-strip'); const c = document.querySelector(`[data-sc="${id}"]`); s.scrollTo({ left: c.offsetLeft - (s.clientWidth - c.offsetWidth) / 2, behavior: 'auto' }); }, sid); await pg.waitForTimeout(900);
      ok('[m] swiping the strip lights that stay on the map', (await pg.$$eval('.mp__marks > button.is-on', (x) => x.length)) === 1);
      // pinch to zoom (two touch points)
      const vbA = await pg.$eval('.mp__svg', (x) => +x.getAttribute('viewBox').split(' ')[2]);
      await pg.evaluate(() => { const m = document.querySelector('[data-map]'); const r = m.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const ev = (t, id, x) => m.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: cy, bubbles: true, pointerType: 'touch' })); ev('pointerdown', 11, cx - 40); ev('pointerdown', 12, cx + 40); for (let i = 1; i <= 5; i++) { window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 11, clientX: cx - 40 - i * 16, clientY: cy, pointerType: 'touch' })); window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 12, clientX: cx + 40 + i * 16, clientY: cy, pointerType: 'touch' })); } window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'touch' })); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 12, pointerType: 'touch' })); }); await pg.waitForTimeout(200);
      const vbB = await pg.$eval('.mp__svg', (x) => +x.getAttribute('viewBox').split(' ')[2]);
      ok('[m] pinching zooms the map', vbB < vbA * 0.6, `${vbA} -> ${vbB}`);
      await pg.click('[data-z="fit"]'); await pg.waitForTimeout(600);
      await pg.click('.sr-switch'); await pg.waitForTimeout(300);
    }
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);

    // ---------- Where: type to search ----------
    await pg.click('[data-backpage]'); await pg.waitForTimeout(300);
    if (vp === 'm') await pg.click('.sb__open');
    await pg.click('#sb-where-in'); await pg.waitForTimeout(150);
    const W0 = await pg.evaluate(() => ({ open: !document.querySelector('.cb__pop').hidden, exp: document.querySelector('#sb-where-in').getAttribute('aria-expanded'), n: [...document.querySelectorAll('.cb__o')].filter((o) => !o.hidden).length }));
    ok(`[${vp}] Where opens a list of places (areas, islands, towns)`, W0.open && W0.exp === 'true' && W0.n > 40, JSON.stringify(W0));
    if (vp === 'd') await pg.screenshot({ path: `${OUT}/c21-where-${vp}.png` });
    await pg.fill('#sb-where-in', 'vrbo'); await pg.waitForTimeout(100);
    const W1 = await pg.evaluate(() => [...document.querySelectorAll('.cb__o')].filter((o) => !o.hidden).map((o) => o.textContent));
    ok(`[${vp}] typing narrows the list (accents ignored)`, W1.length === 1 && /Vrboska/.test(W1[0]), W1.join(' / '));
    await pg.keyboard.press('Enter'); await pg.waitForTimeout(100);
    ok(`[${vp}] Enter picks the place`, (await pg.$eval('#sb-where', (x) => x.value)) === 'dest:HR_00378' && (await pg.$eval('#sb-where-in', (x) => x.value)) === 'Vrboska, Hvar');
    await pg.fill('#sb-guests', '2'); await pg.click('.sb__go'); await pg.waitForTimeout(500);
    const vr = STAYS.filter((st) => st.search.location.destinationID === 'HR_00378').map((st) => st.search.id);
    ok(`[${vp}] search by town (filterDestinationId)`, JSON.stringify(await shown(pg)) === JSON.stringify(vr) && /^Vrboska, Hvar,/.test(await pg.$eval('[data-sum]', (x) => x.textContent)));
    if (vp === 'm') await pg.click('.sb__open');
    await pg.fill('#sb-where-in', 'zzzz'); await pg.waitForTimeout(100);
    ok(`[${vp}] no match says so`, await pg.evaluate(() => !document.querySelector('.cb__none').hidden && /No place by that name/.test(document.querySelector('.cb__none').textContent)));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(100);
    ok(`[${vp}] Escape puts the chosen place back`, (await pg.$eval('#sb-where-in', (x) => x.value)) === 'Vrboska, Hvar' && (await pg.$eval('.cb__pop', (x) => x.hidden)));
    await pg.fill('#sb-where-in', 'hvar'); await pg.waitForTimeout(100);
    await pg.evaluate(() => [...document.querySelectorAll('.cb__o')].find((o) => o.dataset.v === 'island:HR_00009').click()); await pg.waitForTimeout(100);
    await pg.click('.sb__go'); await pg.waitForTimeout(500);
    const hv = STAYS.filter((st) => st.area.island === 'HR_00009').map((st) => st.search.id);
    ok(`[${vp}] search by island (filterIslandId): Hvar town, Stari Grad and Vrboska`, JSON.stringify(await shown(pg)) === JSON.stringify(hv), (await shown(pg)).join(','));

    // ---------- browser Back and Forward ----------
    await pg.goBack(); await pg.waitForTimeout(500);
    ok(`[${vp}] browser Back goes to the previous search`, /^Vrboska/.test(await pg.$eval('[data-sum]', (x) => x.textContent)));
    await pg.click('[data-backpage]'); await pg.waitForTimeout(300);
    await pg.goBack(); await pg.waitForTimeout(500);
    ok(`[${vp}] Back from the page returns to the results`, await pg.evaluate(() => document.querySelector('main').classList.contains('is-results')));
    await pg.goForward(); await pg.waitForTimeout(500);
    ok(`[${vp}] Forward returns to the page`, !(await pg.evaluate(() => document.querySelector('main').classList.contains('is-results'))) && (await pg.evaluate(() => location.search)) === '');

    // ---------- a shared link keeps the place, type and filters ----------
    await pg.goto('http://localhost:4181/luxury-accommodation?where=region%3AHR_001&guests=2&type=villa,house&f=pool&rooms=2', { waitUntil: 'load' }); await pg.waitForTimeout(500);
    const ist = STAYS.filter((st) => st.area.region === 'region:HR_001' && ['villa', 'house'].includes(kindOf(st)) && st.filter.pool && st.filter.roomNumbers >= 2).map((st) => st.search.id);
    const SH = await pg.evaluate(() => ({ mode: document.querySelector('main').classList.contains('is-results'), sum: document.querySelector('[data-sum]').textContent, chips: [...document.querySelectorAll('.sr-chip[aria-pressed="true"]')].map((c) => c.dataset.chip), badge: document.querySelector('.sr-fbtn__n').textContent, price: (document.querySelector('.sr-card:not([hidden]) .sr-card__price') || {}).textContent }));
    ok(`[${vp}] shared link restores place, type chips and filters`, SH.mode && /^Istria, any dates, 2 guests$/.test(SH.sum) && JSON.stringify(SH.chips) === '["villa","house","pool"]' && SH.badge === '1' && JSON.stringify(await shown(pg)) === JSON.stringify(ist), JSON.stringify(SH));
    ok(`[${vp}] without dates: no prices, a prompt instead`, ist.length === 0 || /Add dates to see prices/.test(SH.price), SH.price);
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
  const hr = await pg.evaluate(() => ({ sum: document.querySelector('[data-sum]').textContent, price: document.querySelector('.sr-card:not([hidden]) .sr-card__price').textContent, back: document.querySelector('[data-backpage]').textContent, chip: document.querySelector('[data-chip="villa"]').textContent, fb: document.querySelector('[data-fd-open]').textContent.trim(), name: document.querySelector('.sr-card:not([hidden]) .sr-card__name').textContent }));
  ok('[hr] Croatian results view (stay names stay as they are)', /3 gosta$/.test(hr.sum) && /(ukupno|od) .*za 7 noćenja/.test(hr.price) && /Natrag/.test(hr.back) && hr.chip === 'Vile' && /^Filtri/.test(hr.fb) && /^(Villa|House|Apartments|Rooms|Holiday Home|Stone House) /.test(hr.name), JSON.stringify(hr));
  await pg.click('.sr-card:not([hidden]) .sr-card__btn'); await pg.waitForTimeout(300);
  const hrp = await pg.evaluate(() => [...document.querySelectorAll('#sr-panel .sr-facts:not([hidden]) .sr-p__h')].map((x) => x.textContent));
  ok('[hr] stay panel in Croatian', hrp.includes('Kućni red') && hrp.includes('Otkazivanje') || hrp.includes('Kućni red'), hrp.join(' / '));
  console.log(R.join('\n')); console.log(`${R.filter((x) => x.startsWith('PASS')).length}/${R.length} passed`);
  await b.close(); srv.close(); process.exit(R.some((x) => x.startsWith('FAIL')) ? 1 : 0);
})();
